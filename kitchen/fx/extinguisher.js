import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, box, clamp, cyl, group, mesh, ring, shell, smooth } from './wares.js';

const HALF_PI = Math.PI / 2;
const down = V(0, -1, 0);

// Bake the fittings in each rigid part's frame. Only the hinge, needle, hose
// and lance move relative to the bottle. No material changes during use.
function batch(part) {
  const batches = new Map();
  part.updateMatrixWorld(true);
  const inv = part.matrixWorld.clone().invert();
  part.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count}, (_, i) => i));
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material).push(g);
  });
  part.clear();
  for (const [mat, parts] of batches) {
    mesh(part, mergeGeometries(parts), mat).name = part.name + '_' + mat.name;
  }
}

// Stamped handles. Side profiles in mm, with a rolled edge and finger relief.
function handle(parent, steel, width, points) {
  const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x*.001, y*.001)));
  shape.closePath();
  mesh(parent, new T.ExtrudeGeometry(shape, {
    depth:width, bevelThickness:.0016, bevelSize:.0014, bevelSegments:3
  }), steel, 0, 0, -width/2);
}

function gauge(parent, steel, brass, rubber) {
  const face = group(parent, 0, .217, .033);
  cyl(face, brass, .008, .019, 0, 0, -.014, .008, 6).rotation.x = HALF_PI;
  cyl(face, steel, .0175, .013, 0, 0, 0, .019).rotation.x = HALF_PI;
  const rim = ring(face, steel, .0173, .002, 0, 0, .006);
  rim.rotation.x = 0;
  // Enamel, two pressure sectors and graduations. No lettering or artwork.
  const enamel = new T.MeshStandardMaterial({name:'Dial', vertexColors:true, roughness:.27});
  function sector(inner, outer, start, arc, r,g,b, z) {
    const geometry = new T.RingGeometry(inner, outer, Math.max(3, Math.ceil(12*arc)), 1, start, arc);
    const tint = new T.Color().setRGB(r,g,b,T.SRGBColorSpace);
    const colors = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3), 3);
    for (let i=0; i<colors.count; ++i) colors.setXYZ(i, tint.r, tint.g, tint.b);
    geometry.setAttribute('color', colors);
    mesh(face, geometry, enamel, 0, 0, z);
  }
  sector(0, .016, 0, 2*Math.PI, .93,.92,.84, .0066);
  sector(.0095, .0148, -.68, 4.50, .78,.08,.04, .00675);
  sector(.0095, .0148, .84, 1.64, .05,.55,.29, .00688);
  for (let i=0; i<=20; ++i) {
    sector(i%5 ? .013 : .011, .0148, -.68+i*.225, .036, .09,.08,.07, .007);
  }
  cyl(face, brass, .0022, .0026, 0, 0, .0075, .0022, 20).rotation.x = HALF_PI;
  const needle = new T.Mesh(new T.BoxGeometry(.0013, .016, .00065).translate(0,.005,0), rubber);
  needle.name = 'Gauge_Needle';
  needle.position.set(0, .217, .0406);
  return needle;
}

function bottle(node, steel, brass, rubber) {
  // Spun shoulder, welded seams, a crimped foot and a replaceable rubber boot.
  shell(node, steel, [
    [0,-.274],[.063,-.274],[.072,-.271],[.077,-.262],[.078,-.253],
    [.078,-.249],[.0788,-.247],[.0788,-.245],[.078,-.243],
    [.078,-.18],[.0781,-.087],[.078,.018],[.078,.14],
    [.0789,.142],[.0789,.144],[.078,.146],[.0775,.15],[.076,.154],
    [.073,.159],[.067,.164],[.057,.169],[.043,.174],[.028,.178],
    [.024,.181],[.024,.186],[0,.186]
  ]);
  shell(node, rubber, [
    [0,-.28],[.078,-.28],[.081,-.278],[.081,-.274],[.080,-.272],
    [.079,-.271],[.079,-.259],[.08,-.258],[.08,-.255],[.078,-.254],[0,-.254]
  ]);
  ring(node, steel, .079, .001, -.265);
  cyl(node, rubber, .0235, .003, .187);
  cyl(node, steel, .022, .012, .194, 0, 0, .022, 8);
  cyl(node, brass, .016, .02, .205);
  box(node, steel, .037, .026, .031, 0, .217, 0, .005);
  cyl(node, brass, .007, .014, .235);
  // Valve ferrule at the fixed end of the hose.
  cyl(node, brass, .0123, .018, .217, -.025, 0, .0123, 6).rotation.z = HALF_PI;
  cyl(node, brass, .010, .022, .217, -.044).rotation.z = HALF_PI;
  for (const x of [-.038,-.046,-.053]) {
    ring(node, brass, .010, .00065, .217, x).rotation.set(0,0,HALF_PI);
  }
  handle(node, steel, .021, [
    [11,225],[30,218],[104,205],[114,200],[117,195],[115,191],
    [109,191],[104,195],[97,196],[88,193],[80,198],[73,199],[65,197],
    [56,202],[48,203],[40,201],[30,205],[13,206]
  ]);
  for (const z of [-.012,.012]) box(node, steel, .019, .031, .004, -.009, .23, z, .0015);
  cyl(node, steel, .005, .033, .24, -.01, 0, .005, 24).rotation.x = HALF_PI;
  cyl(node, brass, .003, .034, .24, -.01, 0, .003, 16).rotation.x = HALF_PI;
  // Spring clip holding the stowed nozzle, open on the outside.
  box(node, rubber, .022, .014, .023, -.080, -.175, .012, .003);
  mesh(node, new T.TorusGeometry(.015, .0026, 8, 30, Math.PI*1.26), rubber,
    -.099, -.175, .012).rotation.set(HALF_PI, 0, -Math.PI*.63);
  const needle = gauge(node, steel, brass, rubber);
  batch(node);
  node.add(needle);
  const lever = group(node, -.010, .240, 0, 'Extinguisher_Lever');
  handle(lever, steel, .019, [
    [-4,3],[11,6],[29,16],[94,32],[111,35],[115,33],[115,28],
    [110,26],[92,25],[34,10],[18,1],[3,-4],[-4,-3]
  ]);
  box(lever, rubber, .076, .005, .024, .076, .029, 0, .002).rotation.z = .23;
  batch(lever);
  return {lever, needle};
}

function lance(node, steel, brass, rubber) {
  const tip = group(node, 0,0,0, 'Extinguisher_Nozzle');
  cyl(tip, steel, .010, .019, -.007);
  const grip = [[0,-.093],[.012,-.093],[.015,-.089],[.015,-.084],[.013,-.081]];
  for (let i=0; i<8; ++i) {
    const y = -.078 + .007*i;
    grip.push([.013,y],[.014,y+.001],[.014,y+.003],[.013,y+.004]);
  }
  grip.push([.013,-.020],[.014,-.018],[.014,-.015],[.011,-.012],[0,-.012]);
  shell(tip, rubber, grip);
  cyl(tip, steel, .012, .010, -.097);
  cyl(tip, brass, .010, .005, -.104, 0,0,.010,6);
  shell(tip, brass, [[.005,-.105],[.005,-.113],[.008,-.113],[.009,-.112],[.009,-.106]]);
  cyl(tip, rubber, .005, .001, -.107, 0,0,.005,20);
  batch(tip);
  const muzzle = group(tip, 0, -.113, 0, 'anc_extinguisher_muzzle');
  muzzle.rotation.x = HALF_PI; // muzzle's +Z is the jet axis
  return {tip, muzzle};
}

// A single sweep with a transported frame. Keep both tangents seated in
// their ferrules while the stored loop unrolls into a hanging U.
function hose(node, rubber, tip, budget) {
  const parked = [
    V(-.052,.217,0), V(-.077,.216,0), V(-.110,.196,.018),
    V(-.120,.153,.050), V(-.096,.135,.073), V(-.058,.150,.083),
    V(-.036,.207,.074), V(-.044,.262,.053), V(-.077,.269,.022),
    V(-.098,.213,.012), V(-.099,.062,.012), V(-.099,-.077,.012), V(-.099,-.140,.012)
  ];
  const open = [
    parked[0], parked[1], V(-.121,.198,.011), V(-.140,.129,.024),
    V(-.145,.021,.033), V(-.157,-.073,.022), V(-.184,-.105,-.004),
    V(-.209,-.077,-.030), V(-.214,.006,-.046), V(-.205,.079,-.050),
    V(-.192,.13,-.061), V(), V(-.185,.145,-.120)
  ];
  const path = new T.CatmullRomCurve3(parked.map(p => p.clone()));
  const segments = budget > .5 ? 60 : 48, sides = budget > .5 ? 12 : 9;
  const g = new T.BufferGeometry(), indices = [], circle = [];
  const attr = () => new T.BufferAttribute(new Float32Array((segments+1)*sides*3),3)
    .setUsage(T.DynamicDrawUsage);
  const pos = attr(), normal = attr();
  for (let j=0; j<sides; ++j) {
    const angle = 2*Math.PI*j/sides;
    circle.push([Math.cos(angle), Math.sin(angle)]);
    for (let i=0; i<segments; ++i) {
      const a = i*sides+j, b = i*sides+(j+1)%sides;
      indices.push(a,b,a+sides, b,b+sides,a+sides);
    }
  }
  g.setAttribute('position', pos);
  g.setAttribute('normal', normal);
  g.setIndex(indices);
  mesh(node, g, rubber).name = 'Extinguisher_Hose';
  const spine = Array.from({length:segments+1}, () => V());
  const tangent = V(), u = V(), v = V(), n = V(), axis = V();
  const rotation = new T.Quaternion();
  const slack = [.04,.46,.94,1,.73,.25];
  const bow = V();
  function length() {
    let sum = 0;
    for (let i=1; i<path.points.length; ++i) sum += path.points[i-1].distanceTo(path.points[i]);
    return sum;
  }
  const rest = length();
  return (reach, direction) => {
    const t = smooth(reach);
    tip.position.lerpVectors(parked.at(-1), open.at(-1), t);
    tip.position.x -= .073*Math.sin(t*Math.PI);
    tip.quaternion.identity().slerp(rotation.setFromUnitVectors(down, direction), smooth(reach,.12,.97));
    axis.copy(down).applyQuaternion(tip.quaternion);
    const points = path.points;
    for (let i=0; i<points.length-2; ++i) points[i].lerpVectors(parked[i],open[i],t);
    points.at(-1).copy(tip.position);
    points.at(-2).copy(tip.position).addScaledVector(axis, -.063+.022*t);
    // Put slack into the belly of the loop instead of shortening the hose
    // in the middle of the pickup. The loop clears the tank to the left.
    bow.set(-.85*(1-t), -1, .58*(1-t));
    for (let pass=0; pass<4; ++pass) {
      const sag = (rest-length())*.48;
      for (let i=0; i<slack.length; ++i) points[i+3].addScaledVector(bow, sag*slack[i]);
    }
    for (let i=0; i<=segments; ++i) path.getPoint(i/segments, spine[i]);
    u.set(0,1,0);
    for (let i=0; i<=segments; ++i) {
      if (i===0) tangent.set(-1,0,0);
      else if (i===segments) tangent.copy(axis);
      else tangent.subVectors(spine[i+1],spine[i-1]).normalize();
      v.crossVectors(tangent,u).normalize();
      u.crossVectors(v,tangent);
      const p = spine[i];
      for (let j=0; j<sides; ++j) {
        const [x,y] = circle[j], index = i*sides+j;
        n.copy(u).multiplyScalar(x).addScaledVector(v,y);
        normal.setXYZ(index, n.x,n.y,n.z);
        pos.setXYZ(index, p.x+.008*n.x,p.y+.008*n.y,p.z+.008*n.z);
      }
    }
    pos.needsUpdate = normal.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  };
}

// Centred on the cylinder axis. Foot at -280 mm, gauge towards +Z.
export function buildExtinguisher(k) {
  const node = new T.Group();
  node.name = node.userData.part = 'Extinguisher';
  const envMap = k.nodes?.Kitchen_Esp_FrontSplash?.material?.envMap ?? null;
  function finish(name, r,g,b, metalness, roughness) {
    const color = new T.Color().setRGB(r,g,b,T.SRGBColorSpace);
    return new T.MeshStandardMaterial({name, color, metalness, roughness, envMap:metalness ? envMap : null});
  }
  const steel = finish('Stainless', .89,.90,.92, 1,.125);
  const brass = finish('Brass', .91,.69,.36, 1,.235);
  const rubber = finish('Rubber', .071,.076,.086, 0,.49);
  const {lever,needle} = bottle(node,steel,brass,rubber);
  const {tip,muzzle} = lance(node,steel,brass,rubber);
  const bend = hose(node, rubber, tip, k.fx?.budget?.() ?? 1);
  node.traverse(o => {
    o.layers.set(1);
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });

  let reach = 0, squeeze = 0;
  const local = V(0,0,-1), last = V(), inv = new T.Quaternion();
  bend(0, local);
  function pose(dt, held, pressed, direction, remaining=1) {
    const was = reach;
    reach = clamp(reach + dt*(held ? 3.6 : -4.4));
    squeeze = T.MathUtils.damp(squeeze, held && pressed ? 1 : 0, 32, dt);
    lever.rotation.z = -.274*squeeze;
    needle.rotation.z = T.MathUtils.lerp(2.16, -.26, clamp(remaining));
    if (held && direction) local.copy(direction).applyQuaternion(node.getWorldQuaternion(inv).invert());
    if (reach !== was || (reach && last.distanceToSquared(local) > 1e-12)) {
      bend(reach,local);
      last.copy(local);
    }
  }
  pose(0,false,false,null,1);
  return {node, muzzle, pose};
}

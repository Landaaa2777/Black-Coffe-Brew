import * as T from 'three';
import { Shape, chance, lit, vec } from './coast.js';
import { nudge } from './geometry.js';
import { terraceRail } from './terrace-rail.js';
import { terraceRoof } from './terrace-roof.js';
import { terraceSurfaces } from './terrace-surfaces.js';
import { buildGround, perimeter, STREET, TURF } from './terrace-ground.js';
import { addLookout } from './lookout.js';
import { addEntry } from './buenavista-entry.js';
import { addFacade } from './buenavista-facade.js';
import { addMural } from './buenavista-mural.js';

// Metres, +Z faces the ocean. Keep the four existing table sets and their blockers together.
const tables = [
  [-4.3, 12.3, -5.8, 14.7], [-1.6, 12.6, 2.3, 14.8],
  [4, 12.6, 9.4, 13.4], [6, 11.2, 9.5, 7.4],
];

// Vista exports static objects batched by material. Select the old terrace in those
// batches at load time, retaining the baked UVs on the park, buildings and furniture.
// Once for each file: buildTerrace does it for what is there, render.js for what comes later.
// The flower beds of the park (tools/blender/vista_build.py › Vista_Bed): x, and if it is on the bank.
const beds = [[-8.5,1],[-5.5,1],[7,1],[9.5,.93],[-19.5,0],[20.5,0],[14,0],[-15.5,0]];
const BED = { z: 14.9, y: -.158, out: 2.45, down: -.43, fall: -.45, rx: 1.17, ry: .315, rz: .54 };
const bedZ = x => BED.z+.0009*x*x;
// Their flowers were balls of six faces sunk in the bush, and the bush a smooth dome with corners: blooms
// that lie on the leaves, and sprigs that break its outline. One mesh, drawn once.
function bloom() {
  const r = chance(515), S = new Shape(), sprig = new Shape(), list = [], green = [];
  for (let k=0; k<5; k++) {
    const a=k*1.2566, at=(t,l,y)=>vec(Math.sin(t)*l,y,Math.cos(t)*l);
    S.paint(0xffffff).face([at(a,.008,.012),at(a-.5,.034,.02),at(a,.05,.014),at(a+.5,.034,.02)]);
  }
  S.paint(0xffd070).face([0,1,2,3,4].map(k=>vec(Math.sin(k*1.2566)*.013,.021,Math.cos(k*1.2566)*.013)));
  for (let k=0; k<4; k++) {
    const a=k*1.57+.4, out=vec(Math.sin(a),0,Math.cos(a)), side=vec(Math.cos(a),0,-Math.sin(a));
    const p=(l,y,w)=>out.clone().multiplyScalar(l).addScaledVector(side,w).setY(y);
    sprig.paint(k%2 ? 0xffffff : 0xc8d8b8).face([p(0,-.02,0),p(.05,.035,-.022),p(.1,.05,0),p(.05,.035,.022)].reverse());
  }
  const up=new T.Vector3(0,1,0), n=new T.Vector3(), q=new T.Quaternion(), turn=new T.Quaternion();
  const colours=[[.80,.07,.05],[.95,.62,.06],[.85,.16,.34],[.93,.88,.80]].map(c=>new T.Color(...c));
  for (const [b,[x,bank]] of beds.entries()) for (let k=0; k<190; k++) {
    const flower=k<34, a=r()*6.283, l=Math.sqrt(r())*(flower ? .9 : .985), u=Math.sin(a)*l, v=Math.cos(a)*l, h=Math.sqrt(1-l*l);
    n.set(u/BED.rx,h/BED.ry,v/BED.rz).normalize();
    n.z -= BED.fall*bank*n.y; n.normalize();
    q.setFromUnitVectors(up,n).multiply(turn.setFromAxisAngle(up,r()*6.283));
    const front=bank>0, size=flower ? .75+r()*.6 : .7+r()*.8;
    const m=new T.Matrix4().compose(new T.Vector3(x+u*BED.rx, BED.y+(front ? BED.down : 0)+h*BED.ry+v*BED.rz*BED.fall*bank+(flower ? .012 : 0), bedZ(x)+(front ? BED.out : 0)+v*BED.rz),q,new T.Vector3(size,size,size));
    if (flower) list.push([m,colours[(b+(k%9<7 ? 0 : 1+k%3))%4]]);
    else green.push([m,new T.Color(.05,.13,.025).multiplyScalar(.6+r()*.9)]);
  }
  const material=lit({ sheer:true, name:'ParkBeds' });
  return [[S,list,'Park_Blooms'],[sprig,green,'Park_Sprigs']].map(([shape,all,name])=>{
    const mesh=new T.InstancedMesh(shape.build(),material,all.length);
    all.forEach(([m,c],i)=>{ mesh.setMatrixAt(i,m); mesh.setColorAt(i,c); });
    mesh.name=name; mesh.userData.cafe=true; mesh.userData.backdrop=true; mesh.raycast=()=>{};
    mesh.computeBoundingSphere();
    return mesh;
  });
}

export function adaptVista(scene) {
  let park = null;
  scene.traverse(o => {
    if (/^(Cafe_TerraceStone|Vista_Rail_|Vista_Vista(Awning|Steel|Brass)__LM_Terrace)/.test(o.name)) {
      o.visible = false;
      o.raycast = () => {};
      return;
    }
    if (o.name.startsWith('col_terrace_')) {
      const [x,z,u,v] = tables[Number(o.name.split('_').pop())];
      o.position.set(u-x, TURF+.02, v-z);
      return;
    }
    // The lining of the kitchen window lies in the plane of the plaster round it.
    if (/^Vista_StreetSill__LM_Terrace/.test(o.name) && !o.userData.nudged) {
      o.userData.nudged = true;
      const here = (x,y,z) => x>-3.2 && x<-2.5 && z>-1.75 && z<.55;
      for (const [axis,at,by] of [[2,-1.6,.004],[2,.4,-.004],[1,.9,.004],[1,2.5,-.004]]) nudge(o,axis,at,by,here);
    }
    const kind = /^Vista_Vista(Plaster|Canvas|Iron|Walnut|Hedge|FlowerRed|FlowerYellow)__LM_Terrace/.exec(o.name)?.[1];
    if (!kind) return;
    if (/^Flower/.test(kind)) { o.visible=false; o.raycast=()=>{}; return; }      // bloom() has them
    if (kind === 'Hedge' && !o.userData.beds) { o.userData.beds=true; park=o.parent; }
    const g = o.geometry, pos = g.attributes.position, ix = g.index.array;
    // The fence of the bank goes down 1.55 m between x = 8 and 12: its rails were left level, in mid-air.
    if (kind === 'Iron' && !o.userData.sloped) {
      o.userData.sloped = true;
      for (let i=0; i<pos.count; i++) {
        const x=Math.abs(pos.getX(i)), y=pos.getY(i), z=pos.getZ(i);
        if (x>7.9 && x<12.1 && z>20.3 && z<20.5 && (Math.abs(y+.88)<.03 || Math.abs(y+.43)<.03)) pos.setY(i,y+(x-10)*.3875);
      }
      pos.needsUpdate = true;
    }
    const kept = [], moved = new Map();
    for (let i=0; i<ix.length; i+=3) {
      const a=ix[i], b=ix[i+1], c=ix[i+2];
      const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
      const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
      const z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
      let dx=0, dz=0, dy=0;
      if (kind === 'Plaster' && (z>9 || [a,b,c].every(j=>pos.getY(j)>=3.249))) continue;
      if (kind === 'Hedge' && z<14.2) continue;
      // ...and down onto the bank the park is there (tools/blender/vista_build.py › BANK).
      if (kind === 'Hedge' && Math.abs(x)<11) { dz=BED.out; dy=BED.down; }
      if (kind === 'Canvas' || kind === 'Iron' || kind === 'Walnut') {
        if (z<14.1 && Math.abs(x)<8) {
          if (kind === 'Canvas' && [a,b,c].every(j => Math.abs(pos.getZ(j)-11.9)<.002 || Math.abs(pos.getZ(j)-10.2)<.002)) continue;
          if (kind === 'Iron' && y>1) continue;
          if (kind === 'Walnut' && (y>2.7 || (y>1 && y<1.2 && (z>13.85 || x< -6.1 || x>7.1)))) continue;
          const t = tables.find(([tx,tz]) => Math.hypot(x-tx,z-tz)<1.34);
          if (!t) continue;
          dx=t[2]-t[0]; dz=t[3]-t[1]; dy=TURF+.02;
        }
      }
      kept.push(a,b,c);
      // (The bank falls under them: level, their far side stood in the air.)
      const fall=j=>kind === 'Hedge' ? BED.fall*(Math.abs(x)>9 ? .93 : 1)*(pos.getZ(j)-bedZ(pos.getX(j))) : 0;
      if (dx || dz) for (const j of [a,b,c]) moved.set(j,[dx,dy+fall(j),dz]);
    }
    for (const [j,[dx,dy,dz]] of moved) {
      pos.setX(j,pos.getX(j)+dx);
      pos.setY(j,pos.getY(j)+dy);
      pos.setZ(j,pos.getZ(j)+dz);
    }
    g.setIndex(kept);
    // The parasol rims were exported with the underside's downward
    // normals on both faces. That puts a black AO band across the canvas.
    // The two sides already have distinct vertices in the lightmap.
    if (kind === 'Canvas') g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });
  if (park) park.add(...bloom());
}

export function buildTerrace(scene, loungeMural=false) {
  adaptVista(scene);
  const group = new T.Group();
  group.name = 'Buenavista';
  const m = terraceSurfaces();
  const pt=(x,z)=>new T.Vector2(x,z);
  const rails=[
    terraceRail(group,[pt(-10.6,5),...perimeter.slice(3,-1)],TURF),
    // Open at the back, where the path comes down from the street (tools/blender/street.py).
    terraceRail(group,[pt(-10.6,5),pt(-10.6,2),pt(-9.5,2)],STREET),
    terraceRail(group,[pt(-7.3,2),pt(-6.24,2)],STREET)
  ];
  buildGround(group,m,tables,rails);
  terraceRoof(group);
  addLookout(group);
  addEntry(group,STREET,TURF);
  addFacade(group, scene);
  addMural(group, scene, loungeMural);
  for(const z of [7.05,12.86]){
    const pole = new T.Mesh(new T.BoxGeometry(.07,2.55,.07),m.dark);
    pole.name='col_canopy_'+z;
    pole.position.set(8.1,1.275,z);
    pole.visible=false;
    group.add(pole);
  }

  // Fit overlapping walk rectangles to the rounded corners using the same radii.
  function room(id,x,z,right,front) {
    const node=new T.Object3D();
    node.name='walk_bv_'+id;
    node.userData.rect=[x,-front,right,-z];
    group.add(node);
  }
  room('front',-8,10.34,7.7,16.13);
  room('entry',-10.23,5.98,-6.58,13.9);
  room('street',-10.23,2.37,-6.58,3.52);
  room('menu',-10.23,3.51,-9.31,4.17);
  room('gate',-8.54,3.51,-6.86,6.02);
  room('apron',-8,9.93,-4.75,11);
  room('step',-5.83,9.52,-4.86,10.04);
  room('side',5.75,3.37,8.7,12.8);
  room('east',7.6,5.7,11.03,12.8);
  for(let i=0;i<10;i++){
    const u=(i+1)/11, v=Math.sqrt(1-u*u);
    room('a'+i,-8-2.23*u,13.89,-7.98,13.9+2.23*v);
    room('b'+i,7.68,12.79,7.7+3.33*u,12.8+3.33*v);
    room('c'+i,8.68,5.7-2.33*v,8.7+2.33*u,5.71);
  }
  group.traverse(o=>{
    o.userData.cafe=true;
    if(o.material) o.material.userData.warmed=true;
  });
  scene.add(group);
}


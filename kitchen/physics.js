/* ==========================================================================
   BLACK COFFEE BREW · KITCHEN PHYSICS
   Rapier (Apache-2.0) runs the loose things in the kitchen: cups, glasses,
   jars, the board, the fruit. The room, the cabinets and the shelves are fixed.
   The machines and recipe tools follow the game (kinematic) unless the
   player throws one. Glass and ceramic break when they hit something hard fast
   enough. The game (game.js) decides what the player holds; this file moves the
   rest and reports impacts and breaks.
   ========================================================================== */
import * as THREE from 'three';

const STEP = 1 / 60;
const GRAVITY = -9.81;

// What each loose prop is made of: sound, mass, bounce, and whether it breaks.
const PROP_MATERIAL = {
  Kitchen_BarStool_1:'wood', Kitchen_BarStool_2:'wood', Kitchen_ShelfArt:'wood',
  Kitchen_LatteGlass_1: 'glass', Kitchen_LatteGlass_2: 'glass',
  Kitchen_ShotGlass_1: 'glass', Kitchen_ShotGlass_2: 'glass',
  Kitchen_Chemex: 'glass', Kitchen_BrownSugarJar: 'glass', Kitchen_CinnamonJar: 'glass',
  Kitchen_CappuccinoCup_1: 'ceramic', Kitchen_CappuccinoCup_2: 'ceramic',
  Kitchen_WarmerCup_1: 'ceramic', Kitchen_WarmerCup_2: 'ceramic', Kitchen_WarmerCup_3: 'ceramic', Kitchen_WarmerCup_4: 'ceramic',
  Kitchen_ShelfCup_0: 'ceramic', Kitchen_ShelfCup_1: 'ceramic', Kitchen_SugarBowl: 'ceramic',
  Kitchen_ShelfCanister: 'ceramic', Kitchen_ShelfCanisterLid: 'ceramic',
  Kitchen_CeramicVase: 'pottery', Kitchen_PottedPlant: 'pottery',
  Kitchen_KnockBox: 'metal', Kitchen_MilkPitcher: 'metal', Kitchen_Tamper: 'metal', Kitchen_CocoaTin: 'metal',
  Kitchen_GroundCoffeeCanister: 'metal', Kitchen_MilkThermometer: 'metal', Kitchen_CoffeeSpoons: 'metal',
  Kitchen_WDTTool: 'metal', Kitchen_HandGrinder: 'metal',
  Kitchen_CuttingBoard: 'wood', Kitchen_WoodenBowl: 'wood',
  Kitchen_AeroPress: 'plastic', Kitchen_BaristaTimer: 'plastic', Kitchen_GroupBrush: 'plastic',
  Kitchen_MicrofiberCloth: 'cloth', Kitchen_TampingMat: 'rubber',
  Kitchen_Apple_1: 'fruit', Kitchen_Apple_2: 'fruit', Kitchen_Apple_3: 'fruit',
  Kitchen_OatMilkCarton: 'paper', Kitchen_CoffeeBag: 'paper', Kitchen_FilterBox: 'paper',
};
// The recipe tools: they follow the game, and collide with what is thrown at them.
const TOOL_MATERIAL = {
  Espresso:'metal', Grinder:'metal', Hob:'metal', Kettle_Lid:'metal', Filter_Paper:'paper',
  FrenchPress_Plunger:'metal', MokaPot_Top:'metal', MokaPot_Funnel:'metal', Kitchen_Esp_Saucer:'ceramic',
  BeanJar: 'glass', Portafilter: 'metal', Cup: 'ceramic', DosingCup: 'metal', Kettle: 'metal',
  V60_Dripper: 'ceramic', V60_Server: 'glass', Scale: 'wood', FrenchPress: 'glass', Mug: 'ceramic',
  WaterCarafe: 'glass', MilkBottle: 'glass', SyrupCaramel: 'glass', SyrupVanilla: 'glass', MokaPot: 'metal',
};
// density per m³ of the convex hull (hollow things are lighter than their hull), bounce, friction,
// the impact speed that breaks it (m/s, against something hard), and the sound family.
// breaks: speed (m/s) at which a falling or thrown vessel breaks on a hard surface.
// crush: energy (J) of a blow from something at least three times heavier.
const MATERIALS = {
  glass: { density: 700, bounce: 0.09, friction: 0.55, breaks: 3.3, crush: 0.9, sound: 'glass', hard: true },
  ceramic: { density: 800, bounce: 0.11, friction: 0.6, breaks: 3.6, crush: 1.3, sound: 'ceramic', hard: true },
  pottery: { density: 700, bounce: 0.15, friction: 0.7, breaks: 4.2, crush: 2.0, sound: 'ceramic', hard: true },
  metal: { density: 1300, bounce: 0.15, friction: 0.45, breaks: 0, sound: 'metal', hard: true },
  wood: { density: 600, bounce: 0.21, friction: 0.65, breaks: 0, sound: 'wood', hard: true },
  plastic: { density: 450, bounce: 0.4, friction: 0.55, breaks: 0, sound: 'soft', hard: false },
  rubber: { density: 600, bounce: 0.1, friction: 0.95, breaks: 0, sound: 'soft', hard: false },
  cloth: { density: 120, bounce: 0.0, friction: 0.95, breaks: 0, sound: 'soft', hard: false },
  fruit: { density: 800, bounce: 0.25, friction: 0.7, breaks: 0, sound: 'soft', hard: false },
  paper: { density: 250, bounce: 0.1, friction: 0.8, breaks: 0, sound: 'soft', hard: false },
};

// Tuned dry masses in kg. A hollow vessel's displaced volume is a poor
// predictor of its weight, especially for the machine and the stools.
const DRY_MASS = {
  Espresso:18, Grinder:5, Portafilter:.55, Cup:.18, Mug:.30, WaterCarafe:.40,
  MilkBottle:.31, SyrupCaramel:.32, SyrupVanilla:.32, BeanJar:.35, DosingCup:.085,
  Kettle:.84, Kettle_Lid:.085, V60_Dripper:.33, V60_Server:.29, Filter_Paper:.003,
  FrenchPress:.42, FrenchPress_Plunger:.17, Hob:2.1, Scale:.38,
  MokaPot:.22, MokaPot_Top:.27, MokaPot_Funnel:.055,
  Kitchen_Esp_Saucer:.135, Kitchen_CappuccinoCup:.34, Kitchen_LatteGlass:.235,
  Kitchen_WarmerCup:.12, Kitchen_ShelfCup:.15, Kitchen_ShotGlass:.075,
  Kitchen_BarStool:4.8, Kitchen_KnockBox:.59, Kitchen_Tamper:.38, Kitchen_MilkPitcher:.21,
  Kitchen_MilkThermometer:.045, Kitchen_CoffeeSpoons:.041, Kitchen_PottedPlant:1.65,
  Kitchen_HandGrinder:.47, Kitchen_WoodenBowl:.38, Kitchen_Chemex:.48, Kitchen_Apple:.155,
  Kitchen_OatMilkCarton:.94, Kitchen_CoffeeBag:.26, Kitchen_CuttingBoard:.62,
  Kitchen_GroundCoffeeCanister:.48, Kitchen_CocoaTin:.23, Kitchen_AeroPress:.23,
  Kitchen_BrownSugarJar:.46, Kitchen_CinnamonJar:.29, Kitchen_ShelfCanister:.44,
};
// Liquid name, kg at full level, local bottom and usable height in metres.
const FILL_MASS = {
  Cup:['Cup_Coffee',.09,.014,.052], Mug:['Mug_Coffee',.31,.009,.072],
  WaterCarafe:['WaterCarafe_Water',1,.007,.172], MilkBottle:['MilkBottle_Milk',.52,.006,.148],
  SyrupCaramel:['SyrupCaramel_Liquid',.55,.006,.156], SyrupVanilla:['SyrupVanilla_Liquid',.55,.006,.156],
  V60_Server:['Server_Coffee',.60,.006,.076], FrenchPress:['FrenchPress_Coffee',.90,.007,.159],
  MokaPot:['MokaPot_Water',.20,.006,.043], MokaPot_Top:['MokaPot_Coffee',.16,.01,.075],
};

// Radial sections of the exported meshes, in mm. Each section gives the
// bottom, the thickness of the floor, and successive [height, outer radius]
// pairs. Tapered annular segments leave the entire bore open for other tools.
const SHELLS = {
  Cup:[0,12,35,20,42,76,50], Mug:[0,8,41,94,44], DosingCup:[0,4,24,67,30],
  Kitchen_WarmerCup:[0,5,24,54,32], Kitchen_ShelfCup:[0,7,26,55,34],
  Kitchen_ShotGlass:[0,9,19,56,23], Kitchen_LatteGlass:[0,10,28,128,39],
  Kitchen_CappuccinoCup:[4,6,26,42,44,66,47], Kitchen_MilkPitcher:[0,4,39,95,39],
  FrenchPress:[0,7,50,186,49], V60_Server:[0,6,55,45,55,93,40,120,45],
  V60_Dripper:[0,5,15,88,60], Kitchen_Chemex:[0,6,61,68,62,114,30,132,30,214,68],
  Kettle:[0,15,73,38,73,146,52], Kitchen_KnockBox:[0,6,63,116,64],
  Kitchen_WoodenBowl:[.5,10,69,42,97,62,101], Portafilter:[-22,6,50,18,54],
  MokaPot:[0,6,47,74,47], BeanJar:[0,8,56,168,56],
  WaterCarafe:[0,7,56,145,56,188,44,216,47], MilkBottle:[0,6,39,118,39,165,22,200,22],
  SyrupVanilla:[0,6,36,135,36,175,15,205,16], SyrupCaramel:[0,6,36,135,36,175,15,205,16],
  Kitchen_CinnamonJar:[0,5,38,124,38], Kitchen_BrownSugarJar:[0,5,40,112,40],
};
const UP = new THREE.Vector3(0,1,0), DOWN = new THREE.Vector3(0,-1,0);
const IDENTITY = new THREE.Quaternion();
const familyOf = name => name.replace(/_\d+$/, '');

const LABELS = {
  Kitchen_WDTTool: 'WDT tool', Kitchen_MicrofiberCloth: 'Cloth', Kitchen_ShelfCanisterLid: 'Canister lid',
  Kitchen_ShelfCanister: 'Canister', Kitchen_ShelfCup_0: 'Cup', Kitchen_ShelfCup_1: 'Cup',
  Kitchen_WarmerCup_1: 'Cup', Kitchen_WarmerCup_2: 'Cup', Kitchen_WarmerCup_3: 'Cup', Kitchen_WarmerCup_4: 'Cup',
  Kitchen_Esp_Saucer: 'Saucer', Kitchen_AeroPress: 'AeroPress', Kitchen_PottedPlant: 'Potted plant', Kitchen_GroupBrush: 'Group brush',
};
export function propLabel(name) {
  if (LABELS[name]) return LABELS[name];
  const s = name.replace(/^Kitchen_/, '').replace(/_\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export const PROP_NAMES = Object.keys(PROP_MATERIAL);

const isShadowMesh = (o) => /shadow/i.test(o.name) || o.name.startsWith('FX_');

export async function createPhysics(k, { sound, onBreak, onSettle, isAnimating } = {}) {
  const { default: RAPIER } = await import('@dimforge/rapier3d-compat');
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = STEP;
  world.maxCcdSubsteps = 3;
  world.lengthUnit = 0.1;             // cups and jars: tolerances and sleep thresholds at their scale
  const events = new RAPIER.EventQueue(true);
  // tick counts physics frames; alpha places the drawn pose between the last two
  // fixed steps, so things move smoothly on screens faster than 60 Hz.
  let tick = 0, alpha = 1;
  const frags = new Set();

  const entries = new Map();          // name -> entry
  const byCollider = new Map();       // collider handle -> entry | 'static'
  const ignore = new Set();           // "h1:h2" pairs that overlapped at the start
  const pairKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  k.scene.updateMatrixWorld(true);

  /* ---- The fixed kitchen: every static mesh, as one triangle mesh per object ---- */
  const dynamicRoots = new Set([...PROP_NAMES, ...Object.keys(TOOL_MATERIAL)]);
  const underDynamic = (o) => { for (let p = o; p; p = p.parent) if (dynamicRoots.has(p.name)) return true; return false; };
  const fixedBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  let staticTris = 0;
  k.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || isShadowMesh(o)) return;
    if (!o.layers.isEnabled(0) || underDynamic(o)) return;      // render.js keeps moving parts off layer 0
    if (o.name === 'Kitchen_WindowLightPlane') return;
    const g = o.geometry, pos = g.attributes.position;
    const verts = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      verts[i * 3] = v.x; verts[i * 3 + 1] = v.y; verts[i * 3 + 2] = v.z;
    }
    let idx;
    if (g.index) idx = new Uint32Array(g.index.array);
    else { idx = new Uint32Array(pos.count); for (let i = 0; i < pos.count; i++) idx[i] = i; }
    if (idx.length < 3) return;
    let desc;
    try { desc = RAPIER.ColliderDesc.trimesh(verts, idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES | RAPIER.TriMeshFlags.DELETE_DEGENERATE_TRIANGLES); } catch { desc = null; }
    if (!desc) desc = RAPIER.ColliderDesc.trimesh(verts, idx);
    const friction = /Countertop|IslandTop/.test(o.name) ? .46 : /Floor/.test(o.name) ? .60 : .72;
    const c = world.createCollider(desc.setFriction(friction).setRestitution(.09),fixedBody);
    byCollider.set(c.handle, 'static');
    staticTris += idx.length / 3;
  });
  // Thick slabs under the floor and behind the walls, so nothing tunnels out of the room.
  const room = new THREE.Box3();
  for (const name of ['Kitchen_Room']) if (k.nodes[name]) room.expandByObject(k.nodes[name]);
  if (room.isEmpty()) room.setFromObject(k.scene);
  const T = 0.5, mid = room.getCenter(new THREE.Vector3()), size = room.getSize(new THREE.Vector3());
  for (const [hx, hy, hz, x, y, z] of [
    [size.x, T, size.z, mid.x, room.min.y - T, mid.z],
    [size.x, T, size.z, mid.x, room.max.y + T, mid.z],
    [T, size.y, size.z, room.min.x - T, mid.y, mid.z],
    [T, size.y, size.z, room.max.x + T, mid.y, mid.z],
    [size.x, size.y, T, mid.x, mid.y, room.min.z - T],
    [size.x, size.y, T, mid.x, mid.y, room.max.z + T],
  ]) {
    const c = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.65).setRestitution(.09), fixedBody);
    byCollider.set(c.handle, 'static');
  }

  if(k.nodes.Chiller){
    const p=k.nodes.Chiller.getWorldPosition(new THREE.Vector3());
    const fridge=world.createCollider(RAPIER.ColliderDesc.cuboid(.312,.995,.385)
      .setTranslation(p.x,.995,p.z).setFriction(.47).setRestitution(.09),fixedBody);
    byCollider.set(fridge.handle,'static');
  }
  world.step();                       // builds the query structures for the rays below

  // All parts share one rigid body. Only use the outer envelope for the
  // hand-to-wall sweep, never for contact with another utensil.
  function buildParts(name, node) {
    node.updateWorldMatrix(true,true);
    node.matrixWorld.decompose(v,q,s);
    const toBody = new THREE.Matrix4().compose(v,q,ONE).invert();
    const family = familyOf(name), profile = SHELLS[family];
    const pts = [], parts = [], base = [];
    function cylinder(low,high,radius,lid) {
      const d=RAPIER.ColliderDesc.cylinder((high-low)/2000,radius/1000);
      parts.push({desc:d.setTranslation(0,(high+low)/2000,0),lid});
    }
    function box(x,y,z,w,h,d,pad=false) {
      parts.push({desc:RAPIER.ColliderDesc.cuboid(w/2000,h/2000,d/2000).setTranslation(x/1000,y/1000,z/1000),pad});
    }
    function convex(points,lid) {
      if(points.length<12)return;
      const desc=RAPIER.ColliderDesc.convexHull(new Float32Array(points));
      if(desc)parts.push({desc,lid});
    }
    if(profile){
      const [bottom,floor,r,...levels] = profile;
      const thickness = family==='Portafilter'?9:family==='Kitchen_WoodenBowl'?8:
        /MilkPitcher|DosingCup|Kettle/.test(name)?2.4:/Cup|Mug/.test(name)?4:3.2;
      const count = r>45?16:12;
      cylinder(bottom,bottom+floor,r);
      let y0=bottom+floor,r0=r;
      for(let j=0;j<levels.length;j+=2){
        const y1=levels[j],r1=levels[j+1];
        for(let i=0;i<count;i++){
          const wall=[];
          for(const angle of [i*2*Math.PI/count,(i+1)*2*Math.PI/count]){
            const x=Math.cos(angle)*.001,z=Math.sin(angle)*.001;
            for(const [y,rad] of [[y0,r0],[y1,r1]]){
              wall.push(rad*x,y*.001,rad*z,(rad-thickness)*x,y*.001,(rad-thickness)*z);
            }
          }
          convex(wall);
        }
        y0=y1;r0=r1;
      }
      if(name==='BeanJar')cylinder(154,189,60,'Kitchen_BeanJar_Lid');
      if(name==='WaterCarafe')cylinder(204,224,49);
      if(name==='MilkBottle')cylinder(192,208,24);
      if(name==='V60_Dripper')cylinder(0,5,51);
    } else if(name==='Espresso'){
      box(0,209,-75,266,390,176); // cabinet behind the working space
      box(0,33,81,264,38,214);
      box(0,402,-76,252,6,158);
      for(const side of [-1,1]){
        for(const z of [-135,165])box(side*114,7.5,z,28,15,28,true);
        box(side*92,348,35,51,52,54);
        box(side*122,423,-83,6,8,152);
      }
      for(const z of [-156,-10])box(0,426,z,248,7,6);
    } else if(name==='Grinder'){
      box(0,12,28,152,20,220);
      for(const x of [-62,62])for(const z of [-66,120])box(x,1.5,z,26,3,26,true);
      box(0,109,1,148,178,138);
      cylinder(198,252,67);
      cylinder(242,376,71,'Kitchen_Grinder_HopperGlass');
      cylinder(374,392,75,'Kitchen_Grinder_HopperLid');
      box(0,68,90,48,10,42);
      for(const side of [-1,1])box(side*30,68,130,21,7,68);
    } else if(name==='Kitchen_Esp_Saucer'){
      cylinder(52,56,44);
      // Sloping rim, with a level central seat for the cup.
      for(let i=0;i<16;i++){
        const rim=[];
        for(const a of [i,i+1]){
          const x=.001*Math.cos(a*Math.PI/8),z=.001*Math.sin(a*Math.PI/8);
          rim.push(43*x,.052,43*z,43*x,.056,43*z,64*x,.057,64*z,64*x,.061,64*z);
        }
        convex(rim);
      }
    }
    const split = profile || parts.length || name==='Kitchen_CoffeeSpoons' || name==='Kitchen_MilkThermometer';
    node.traverse(o=>{
      for(let parent=o;parent && parent!==node;parent=parent.parent) if(dynamicRoots.has(parent.name)) return;
      if(!o.isMesh || !o.geometry?.attributes?.position || isShadowMesh(o) || o.userData.liquid_kind ||
         /Rear glass|_Grounds|_Slurry|_Beans|HopperBeans|_Content|_Meniscus|_Coffee$|_Water$|_Milk$|_Liquid$/.test(o.name))return;
      const m=new THREE.Matrix4().multiplyMatrices(toBody,o.matrixWorld), pos=o.geometry.attributes.position;
      const local=[], stride=Math.max(1,Math.floor(pos.count/650));
      const bounds=new THREE.Box3();
      for(let i=0;i<pos.count;i+=stride){
        v.fromBufferAttribute(pos,i).applyMatrix4(m);
        bounds.expandByPoint(v);
        local.push(v.x,v.y,v.z);
      }
      pts.push(...local);
      if(!split)return;
      if(/(Handle|CappHandle)(_[12])?$/.test(o.name) && name!=='Portafilter'){
        // Three short pieces, instead of a solid hull through the finger hole.
        const lo=bounds.min.multiplyScalar(1000),hi=bounds.max.multiplyScalar(1000);
        const mid=lo.clone().lerp(hi,.5), span=hi.clone().sub(lo);
        const t=Math.min(span.x,span.z);
        if(span.x>span.z)box(hi.x-t/2,mid.y,mid.z,t,span.y,span.z);
        else box(mid.x,mid.y,lo.z+t/2,span.x,span.y,t);
        for(const y of [lo.y+t/2,hi.y-t/2])box(mid.x,y,mid.z,span.x,t,span.z);
      } else if(/Esp_(GroupBell|GroupMount|GroupTopNut|SteamWand|WaterWand)|Grinder_(Chute$|WalnutDial|HopperKnob)|Pf_(Ear|Spout|Neck|Handle|EndCap)|KnockBox_Bar|CappSaucer|_HandleMount|_Gooseneck|_Spout$|_Pump|Sugar_Lid|Cinnamon_Lid|Therm_(Probe|Bezel)|Spoon/.test(o.name)){
        convex(local,o.name.endsWith('HopperKnob')?o.name:null);
      }
    });
    if(pts.length<12)return null;
    const envelope=RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
    if(!envelope)return null;
    if(!parts.length)parts.push({desc:envelope});
    // Sample the real bottom rather than the handle's bounding rectangle.
    const upright=node.getWorldQuaternion(new THREE.Quaternion());
    let minY=Infinity, r=0;
    for(let i=0;i<pts.length;i+=3){
      v.fromArray(pts,i);
      r=Math.max(r,v.length());
      minY=Math.min(minY,v.applyQuaternion(upright).y);
    }
    if(profile && name!=='Portafilter'){
      const radius=(/Cappuccino/.test(name)?41:profile[2]*.9)/1000;
      minY=/Cappuccino/.test(name)?0:profile[0]*.001;
      for(let i=0;i<16;i++)base.push(new THREE.Vector3(radius*Math.cos(i*Math.PI/8),minY,radius*Math.sin(i*Math.PI/8)));
    } else {
      for(let i=0;i<pts.length;i+=3){
        v.fromArray(pts,i);
        if(v.clone().applyQuaternion(upright).y<minY+.001 &&
            !base.some(p=>p.distanceToSquared(v)<.000025))base.push(v.clone());
      }
    }
    return {parts,envelope:envelope.shape,base,minY,radius:r,upright,pts:new Float32Array(pts)};
  }

  // Add the contents independently, retaining the shell's inertia tensor.
  // Keep the fill centred in local XZ. Its height follows the liquid level.
  const coffeeBins={BeanJar:.065,Grinder:.31,Portafilter:.006,DosingCup:.023,
    V60_Dripper:.03,FrenchPress:.016,MokaPot_Funnel:-.012};
  function updateMass(e){
    const fill=FILL_MASS[e.name], level=fill?k.fx.liquid.getFill(fill[0]):0;
    const liquid=fill?level*fill[1]:0;
    const coffee=e.name in coffeeBins?k.fx.grind.coffeeKg(e.name):0;
    const kg=liquid+coffee;
    if(Math.abs(e.load-kg)<.00001)return;
    e.load=kg;
    e.mass=e.dry+kg;
    const h=fill?level*fill[3]:.05;
    const y=kg>0?((fill?liquid*(fill[2]+h*.5):0)+coffee*(coffeeBins[e.name]||0))/kg:0;
    const radius=fill?Math.sqrt(fill[1]/(1000*Math.PI*fill[3])):.04;
    const side=kg*(3*radius*radius+h*h)/12;
    e.body.setAdditionalMassProperties(kg,{x:0,y,z:0},{x:side,y:kg*radius*radius*.5,z:side},IDENTITY,false);
    e.body.recomputeMassPropertiesFromColliders();
  }
  function add(name, kind) {
    const node = k.nodes[name];
    if (!node) return;
    const matName = kind === 'prop' ? PROP_MATERIAL[name] : TOOL_MATERIAL[name];
    const mat = MATERIALS[matName];
    const model=buildParts(name,node);
    if(!model)return;
    const {minY,parts}=model;
    const onTray=node.parent===k.nodes.Espresso && name.startsWith('Kitchen_WarmerCup_');
    if (kind === 'prop' && !onTray && node.parent !== k.scene) k.scene.attach(node);
    node.getWorldPosition(v); node.getWorldQuaternion(q);
    // A prop modelled a few millimetres into its counter would sink through it: lift it onto
    // the fixed surface right below (only the room and furniture exist at this point).
    if (kind === 'prop' && !onTray) {
      const hit = world.castRay(new RAPIER.Ray({ x: v.x, y: v.y + 0.08, z: v.z }, { x: 0, y: -1, z: 0 }), 0.3, true, undefined, undefined, undefined, undefined,
        (c) => byCollider.get(c.handle) === 'static');
      if (hit) {
        const surface = v.y + 0.08 - hit.timeOfImpact;
        const want = surface - minY + 0.0008;     // minY is along the body's own up; props stand upright
        if (want > v.y && want - v.y < 0.03) { v.y = want; node.position.y += want - node.getWorldPosition(new THREE.Vector3()).y; }
      }
    }
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(v.x, v.y, v.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setCcdEnabled(true).setLinearDamping(0.08).setAngularDamping(0.3);
    const body = world.createRigidBody(bodyDesc);
    if(parts.length>1)body.setAdditionalSolverIterations(3);
    for(const part of parts){
      const {desc}=part;
      part.offset=new THREE.Vector3().copy(desc.translation);
      const finish=part.pad?MATERIALS.rubber:mat;
      part.collider=world.createCollider(desc.setDensity(mat.density).setFriction(finish.friction).setRestitution(finish.bounce)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
        .setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS),body);
      delete part.desc;
    }
    const raw=parts.reduce((sum,p)=>sum+p.collider.mass(),0);
    const dry=DRY_MASS[familyOf(name)]??Math.max(.01,raw);
    if(raw>0)for(const {collider} of parts)collider.setMass(collider.mass()*dry/raw);
    body.recomputeMassPropertiesFromColliders();
    const e = {
      ...model, name, node, body, collider:parts[0].collider, kind, matName, mat,
      dry,mass:dry,load:0,resting:false,
      mode: kind === 'prop' && !onTray ? 'rest' : 'follow', onTray,
      home: { parent: node.parent, pos: node.position.clone(), quat: node.quaternion.clone(), visible: node.visible },
      shadows: [], guided: false, supports: [], broken: false, lastHit: 0, still: 0, moved: false, settleSent: true,
      prevVel: new THREE.Vector3(), lastPos:v.clone(), lastQuat:q.clone(), moving:false,
      ipT: new THREE.Vector3(), ipR: new THREE.Quaternion(), ipOk: false, hand: null, heldTick: 0,
    };
    node.traverse((o) => { if (o !== node && isShadowMesh(o)) e.shadows.push(o); });
    const sib = k.nodes[`${name}_ContactShadow`];
    if (sib) e.shadows.push(sib);
    entries.set(name, e);
    for(const {collider} of parts)byCollider.set(collider.handle,e);
    updateMass(e);
  }
  for (const name of PROP_NAMES) add(name, 'prop');
  for (const name of Object.keys(TOOL_MATERIAL)) add(name, 'tool');

  // Group contact exceptions by body. One logical pair may now have hundreds of part pairs.
  const hulls = [...entries.values()];
  const boxes = hulls.map((e) => new THREE.Box3().setFromObject(e.node).expandByScalar(0.002));
  for (let i = 0; i < hulls.length; i++) {
    for (let j = i + 1; j < hulls.length; j++) {
      const a = hulls[i], b = hulls[j];
      if (boxes[i].intersectsBox(boxes[j])) ignore.add(pairKey(a.collider.handle, b.collider.handle));
    }
  }
  const initialOverlaps = new Set(ignore);
  function attached(a, b) {
    if (!a?.node || !b?.node) return false;
    for (let o = a.node.parent; o; o = o.parent) if (o === b.node) return true;
    for (let o = b.node.parent; o; o = o.parent) if (o === a.node) return true;
    return false;
  }
  function ignored(a,b){
    return !!(a?.collider && b?.collider && ignore.has(pairKey(a.collider.handle,b.collider.handle)));
  }
  function clearPairs(e){
    if(!ignore.size)return;
    for(const o of entries.values())ignore.delete(pairKey(e.collider.handle,o.collider.handle));
  }
  const hooks = {
    filterContactPair(c1, c2) {
      const a=byCollider.get(c1), b=byCollider.get(c2);
      return ignored(a,b) || attached(a,b)
        ? null : RAPIER.SolverFlags.COMPUTE_IMPULSE;
    },
    filterIntersectionPair() { return true; },
  };

  /* ---- Moving between the game's control and physics ------------------------ */
  const KIN = RAPIER.RigidBodyType.KinematicPositionBased, DYN = RAPIER.RigidBodyType.Dynamic;
  function setPoseFromNode(e) {
    e.node.updateWorldMatrix(true, false);
    e.node.matrixWorld.decompose(v, q, s);
    e.body.setTranslation(v, true);
    e.body.setNextKinematicTranslation(v);
    e.body.setNextKinematicRotation(q);
    e.body.setRotation(q, true);
    e.lastPos.copy(v); e.lastQuat.copy(q);
    e.moving = false;
  }
  // A hand or placement tween can cross several objects in one frame. Remove
  // the hull (including attached tools) from both contacts and scene queries.
  function guided(node) {
    for (let o = node; o && o !== k.scene; o = o.parent) {
      if (o === k.camera || isAnimating?.(o)) return true;
    }
    return false;
  }
  function setGuided(e, value) {
    if (e.guided === value) return;
    e.guided = value;
    if (!value) setPoseFromNode(e); // resume here without sweeping the hand's path
    for(const p of e.parts)p.collider.setEnabled(!value && (!p.lid || k.nodes[p.lid]?.visible!==false));
    if(!value)e.body.recomputeMassPropertiesFromColliders();
    e.prevVel.set(0, 0, 0);
  }
  function hideShadows(e) { for (const o of e.shadows) o.visible = false; }
  // Only wake actual loads. Neighbouring bounding boxes commonly overlap
  // around handles and spouts that do not touch each other.
  function canBePushed(e){
    if(!e || e.broken || e.guided || e.mode==='dynamic' || e.mode==='hand')return false;
    if(e.mode==='rest' || e.resting)return true;
    // Free-standing bottles and cups are still recipe tools, but have no
    // fixed joint. Leave mounted parts and scripted machine motion alone.
    return !e.moving && !dynamicRoots.has(e.node.parent?.name) &&
      /^(BeanJar|MilkBottle|WaterCarafe|SyrupCaramel|SyrupVanilla|Mug|Cup|DosingCup|Portafilter)$/.test(e.name);
  }
  function wake(e, impulse, contact) {
    release(e.name);
    if(contact)e.body.applyImpulseAtPoint(impulse,contact,true);
    else e.body.applyImpulse(impulse,true);
  }
  function initialSupports(){
    const stack=(on,...loads)=>{
      const support=entries.get(on);
      for(const name of loads){
        const e=entries.get(name);
        if(e && support && !attached(e,support))e.supports=[support];
      }
    };
    stack('Kitchen_WoodenBowl','Kitchen_Apple_1','Kitchen_Apple_2','Kitchen_Apple_3');
    stack('Kitchen_ShelfCup_0','Kitchen_ShelfCup_1');
    stack('Kitchen_ShelfCanister','Kitchen_ShelfCanisterLid');
    stack('Kitchen_WarmerCup_1','Kitchen_WarmerCup_2');
    stack('Kitchen_WarmerCup_3','Kitchen_WarmerCup_4');
  }
  initialSupports();
  // The game takes it (in hand, or moving it along a path): the body follows the node.
  function follow(name, lifting = false) {
    const e = entries.get(name);
    if (!e || e.broken) return;
    const wasRest = e.mode === 'rest';
    e.supports = [];
    e.resting = false;
    e.mode = 'follow';
    e.hand = null;
    e.body.setGravityScale(1, false);
    e.body.setBodyType(KIN, true);
    setPoseFromNode(e);
    setGuided(e, lifting || guided(e.node));
    if(lifting){
      clearPairs(e);
      for(const item of assembly(e)){
        if(item.child!==e)setGuided(item.child,true);
      }
    }
    updateMass(e);
    if (wasRest || lifting) hideShadows(e);
  }
  // Scene queries always ignore the hand, mounted parts and transient shards.
  function obstacles(e){
    return c=>{
      const o=byCollider.get(c.handle);
      return o==='static' || !!(o && o!==e && !o.guided && !o.broken && !attached(e,o));
    };
  }
  // Transform mounted tools into the root frame once at pickup. They remain
  // independently selectable, even if picked up again after docking.
  function assembly(e){
    const members=[{child:e,offset:new THREE.Vector3(),rotation:IDENTITY}];
    const origin=e.node.getWorldPosition(new THREE.Vector3());
    const inv=e.node.getWorldQuaternion(new THREE.Quaternion()).invert();
    for(const child of entries.values()){
      if(child.broken)continue;
      for(let p=child.node.parent;p && p!==k.scene;p=p.parent){
        if(p!==e.node)continue;
        const offset=child.node.getWorldPosition(new THREE.Vector3()).sub(origin).applyQuaternion(inv);
        const rotation=child.node.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv);
        members.push({child,offset,rotation});
        break;
      }
    }
    e.members=members;
    return members;
  }
  const isRoom=c=>byCollider.get(c.handle)==='static';
  const aimDelta=new THREE.Vector3(), partAt=new THREE.Vector3();
  const mountAt=new THREE.Vector3(), mountQ=new THREE.Quaternion();
  function limitGrip(name,eye,target,rot){
    const e=entries.get(name);
    if(!e)return target;
    aimDelta.subVectors(target,eye);
    if(aimDelta.lengthSq()<1e-7)return target;
    let fraction=1;
    for(const {child,offset,rotation} of e.members || assembly(e)){
      mountAt.copy(offset).applyQuaternion(rot).add(eye);
      mountQ.multiplyQuaternions(rot,rotation);
      const hit=world.castShape(mountAt,mountQ,aimDelta,child.envelope,.006,fraction,false,
        undefined,undefined,undefined,e.body,isRoom);
      if(hit)fraction=Math.max(0,hit.time_of_impact-.004);
    }
    if(fraction<1)target.copy(eye).addScaledVector(aimDelta,fraction);
    return target;
  }
  function clearAt(e,pos,rot,filter){
    for(const {child,offset,rotation} of e.members || assembly(e)){
      mountAt.copy(offset).applyQuaternion(rot).add(pos);
      mountQ.multiplyQuaternions(rot,rotation);
      for(const part of child.parts){
        if(part.lid && !k.nodes[part.lid]?.visible)continue;
        partAt.copy(part.offset).applyQuaternion(mountQ).add(mountAt);
        if(world.intersectionWithShape(partAt,mountQ,part.collider.shape,
          undefined,undefined,undefined,e.body,filter))return false;
      }
    }
    return true;
  }
  // A release inside another object must not fire it across the room. Slide
  // back along the grip, or leave the object held if the whole path is blocked.
  function releasePoint(name,eye,pos,rot){
    const e=entries.get(name),filter=obstacles(e);
    limitGrip(name,eye,pos,rot);
    const test=pos.clone();
    for(let i=0;i<=14;i++){
      test.lerpVectors(pos,eye,i*.055);
      if(clearAt(e,test,rot,filter))return test;
    }
    return null;
  }
  function bottomAt(e,rot){
    if(Math.abs(e.upright.dot(rot))>.999999)return e.minY;
    let bottom=Infinity;
    for(let i=0;i<e.pts.length;i+=3)bottom=Math.min(bottom,partAt.fromArray(e.pts,i).applyQuaternion(rot).y);
    return bottom;
  }
  // Classify the contacts around the projected centre of mass. A gap of
  // half a turn or more means all support lies on one side of the centre.
  function balanced(e,pos,rot,contacts){
    if(contacts.length<3)return false;
    const centre=new THREE.Vector3().copy(e.body.localCom()).applyQuaternion(rot).add(pos);
    const angles=contacts.map(p=>Math.atan2(p.z-centre.z,p.x-centre.x)).sort((a,b)=>a-b);
    let gap=angles[0]+2*Math.PI-angles.at(-1);
    for(let i=1;i<angles.length;i++)gap=Math.max(gap,angles[i]-angles[i-1]);
    return gap<Math.PI-.01;
  }
  function contactPatch(e,pos,rot,filter){
    const contacts=[],supports=new Set();
    const ray=new RAPIER.Ray(new THREE.Vector3(),DOWN);
    function record(hit,p){
      contacts.push(p);
      const support=byCollider.get(hit.collider.handle);
      if(support && support!=='static')supports.add(support);
    }
    for(const point of e.base){
      ray.origin.copy(point).applyQuaternion(rot).add(pos);
      ray.origin.y+=.0018;
      const hit=world.castRayAndGetNormal(ray,.0035,true,undefined,undefined,undefined,e.body,filter);
      if(hit && hit.normal.y>.94)record(hit,ray.pointAt(hit.timeOfImpact));
    }
    if(!balanced(e,pos,rot,contacts)){
      // A tapered cup may rest on the rim of another, well above its floor.
      for(const part of e.parts){
        partAt.copy(part.offset).applyQuaternion(rot).add(pos);
        // A single circular base may touch every wall of a second cup.
        // Collect every contact, not just the first sector returned by a cast.
        const touching=[];
        partAt.y-=.0015;
        world.intersectionsWithShape(partAt,rot,part.collider.shape,c=>{touching.push(c);return true;},
          undefined,undefined,undefined,e.body,filter);
        partAt.y+=.0015;
        for(const collider of touching){
          const contact=collider.contactShape(part.collider.shape,partAt,rot,.0016);
          if(contact && contact.normal1.y>.06)record({collider},contact.point1);
        }
      }
    }
    return {stable:balanced(e,pos,rot,contacts),supports:[...supports]};
  }
  function placement(name,eye,dir,reach,rotation){
    const e=entries.get(name),filter=obstacles(e);
    const ray=new RAPIER.Ray(eye,dir);
    const hit=world.castRayAndGetNormal(ray,reach,true,undefined,undefined,undefined,e.body,filter);
    if(!hit)return null; // open air
    const surface=byCollider.get(hit.collider.handle);
    const point=new THREE.Vector3().copy(ray.pointAt(hit.timeOfImpact));
    const profile=surface?.name && SHELLS[familyOf(surface.name)];
    const centre=profile && surface.body.translation();
    const rimY=profile && centre.y+profile.at(-2)*.001;
    const nesting=profile && Math.hypot(point.x-centre.x,point.z-centre.z)<profile.at(-1)*.00113 &&
      partAt.copy(UP).applyQuaternion(surface.body.rotation()).y>.995;
    if(hit.normal.y<.20 && !(nesting && point.y>rimY-.006))return {blocked:true};
    let rot=rotation?.clone() || e.upright.clone();
    if(nesting && !rotation){
      // Seat long utensils working end first. User rotation takes precedence.
      if(name==='Kitchen_MilkThermometer')rot.setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
      if(name==='Kitchen_CoffeeSpoons')rot.setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2);
    }
    if(!rotation && name==='Portafilter'){
      // Turn an overhanging handle back onto the worktop, if there is room.
      for(const test of [rot, ...[Math.PI/2,-Math.PI/2,Math.PI].map(yaw=>new THREE.Quaternion().setFromAxisAngle(UP,yaw))]){
        const end=new THREE.Vector3(0,.012,.247).applyQuaternion(test).add(point);
        const under=world.castRay(new RAPIER.Ray(end,DOWN),.014,true,undefined,undefined,undefined,e.body,filter);
        if(under && under.timeOfImpact>.010){rot=test;break;}
      }
      rot.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.102));
    }
    const bottom=bottomAt(e,rot);
    let lift=.012;
    if(nesting){
      point.x=centre.x;point.z=centre.z;
      // A sightline striking the lip must still sweep the full depth.
      point.y=centre.y+profile[0]*.001;
      lift=rimY-point.y+.012;
    }else{
      lift+=Math.min(.15,e.radius*Math.sqrt(Math.max(0,1-hit.normal.y**2))/hit.normal.y);
    }
    const pos=point.clone();
    pos.y+=lift-bottom;
    if(!clearAt(e,pos,rot,filter))return {blocked:true};
    // Sweep each actual part down, so that a side, handle or rim can be the
    // first point of contact. Never lower through an occupied position.
    let floor=null;
    for(const part of e.parts){
      partAt.copy(part.offset).applyQuaternion(rot).add(pos);
      const h=world.castShape(partAt,rot,DOWN,part.collider.shape,0,lift+.006,true,
        undefined,undefined,undefined,e.body,filter);
      if(h && (!floor || h.time_of_impact<floor.time_of_impact))floor=h;
    }
    if(!floor)return {blocked:true};
    pos.y+=.00032-floor.time_of_impact;
    if(!clearAt(e,pos,rot,filter))return {blocked:true};
    return {pos,rot};
  }
  // A resting object stays still only while it has a real support polygon.
  // Re-check at the end of the animation, since its support might have moved.
  function place(name) {
    const e=entries.get(name);
    if(!e || e.broken)return false;
    const pos=e.node.getWorldPosition(new THREE.Vector3()),rot=e.node.getWorldQuaternion(new THREE.Quaternion());
    const filter=obstacles(e);
    if(!clearAt(e,pos,rot,filter))return false;
    clearPairs(e);
    e.hand=null;
    e.body.setGravityScale(1,false);
    e.body.setBodyType(KIN,true);
    setGuided(e,false);
    setPoseFromNode(e);
    const patch=contactPatch(e,pos,rot,filter);
    if(!patch.stable || patch.supports.some(o=>o.mode==='dynamic')){
      release(name);
      return true;
    }
    e.supports=patch.supports;
    e.body.setNextKinematicTranslation(e.lastPos);
    e.body.setNextKinematicRotation(e.lastQuat);
    e.prevVel.set(0,0,0);
    e.mode=e.kind==='prop'?'rest':'follow';
    e.resting=e.moved=e.settleSent=true;
    e.still=0;
    hideShadows(e);
    return true;
  }
  // Let go: the node must already be a child of the scene. vel and spin in world units.
  function release(name, vel = null, spin = null) {
    const e = entries.get(name);
    if (!e || e.broken) return;
    if (e.node.parent !== k.scene) k.scene.attach(e.node);
    e.supports = [];
    e.resting = false;
    setGuided(e, false);
    setPoseFromNode(e);
    e.hand = null; e.ipOk = false;
    e.body.setGravityScale(1, false);
    e.body.setBodyType(DYN, true);
    clearPairs(e);
    updateMass(e);
    e.body.setLinvel(vel ? { x: vel.x, y: vel.y, z: vel.z } : { x: 0, y: 0, z: 0 }, true);
    e.body.setAngvel(spin ? { x: spin.x, y: spin.y, z: spin.z } : { x: 0, y: 0, z: 0 }, true);
    e.body.wakeUp();
    e.mode = 'dynamic';
    e.moved = true; e.settleSent = false; e.still = 0;
    hideShadows(e);
  }
  function revive(name, mode = 'follow') {
    const e = entries.get(name);
    if (!e) return;
    e.broken = false;
    e.body.setEnabled(true);
    e.node.visible = true;
    if (mode === 'follow') follow(name); else release(name);
  }
  /* ---- In hand: a body that collides ------------------------------------------- */
  // While held, an object is a dynamic body without gravity, driven toward the hand
  // with a limited force: it pushes light things, stops against heavy or fixed ones
  // and never passes through them. Assemblies (a machine with its docked parts) and
  // scripted moves (pours, set-downs) keep the previous, non-colliding hand.
  // The hand follows its own motion (feed-forward) and closes the remaining gap:
  // kp and kr in 1/s, soft = share of the velocity change applied per step. Free, it
  // keeps up; in contact it pulls gently, since a hard pull fought every contact and
  // made what is held shake against the counter or a machine.
  const HAND = { vmax: 5, vtouch: 1.5, fmax: 90, wmax: 14, kp: 30, kr: 24, krTouch: 8, soft: 1, softTouch: .5, spinTouch: .25, fTouch: 6, snap: .6 };
  const want = new THREE.Vector3(), dv = new THREE.Vector3(), qe = new THREE.Quaternion();
  const cp = new THREE.Vector3(), cq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  const turnBy = new THREE.Quaternion(), spinBy = new THREE.Vector3();
  // World-frame rotation from a to b as an axis times angle (radians).
  function rotationBetween(a, b, out) {
    turnBy.copy(a).invert().premultiply(b);
    if (turnBy.w < 0) { turnBy.x = -turnBy.x; turnBy.y = -turnBy.y; turnBy.z = -turnBy.z; turnBy.w = -turnBy.w; }
    const sn = Math.hypot(turnBy.x, turnBy.y, turnBy.z);
    if (sn < 1e-7) return out.set(0, 0, 0);
    return out.set(turnBy.x, turnBy.y, turnBy.z).multiplyScalar(2 * Math.atan2(sn, turnBy.w) / sn);
  }
  function hold(name, pos, quat) {
    const e = entries.get(name);
    if (!e || e.broken || e.node.parent !== k.camera || isAnimating?.(e.node)) return false;
    if (e.mode !== 'hand') {
      if (e.mode !== 'follow' || (e.members || assembly(e)).length > 1) return false;
      // Only from a free position: never inside the shelf or the stack it came from.
      e.node.getWorldPosition(cp); e.node.getWorldQuaternion(cq);
      if (!clearAt(e, cp, cq, obstacles(e))) return false;
      setGuided(e, false);
      setPoseFromNode(e);
      e.body.setBodyType(DYN, true);
      e.body.setGravityScale(0, true);
      e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); e.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      updateMass(e);
      e.mode = 'hand';
      e.hand = { pos: pos.clone(), quat: quat.clone(), vel: new THREE.Vector3(), spin: new THREE.Vector3(), t: performance.now() };
      e.ipOk = false; e.moved = true; e.handShow = 0; e.handTouch = false; e.handDraw = null;
    }
    // The hand's own velocity, from one frame to the next, lightly smoothed.
    const now = performance.now(), dt = (now - e.hand.t) / 1000;
    // A jump (X, a new grip, a snap of the view) is not a motion to follow.
    if (dt > .001 && dt < .1) {
      dv.subVectors(pos, e.hand.pos).divideScalar(dt);
      rotationBetween(e.hand.quat, quat, spinBy).divideScalar(dt);
      if (dv.length() > HAND.vmax) dv.set(0, 0, 0);
      if (spinBy.length() > HAND.wmax) spinBy.set(0, 0, 0);
      e.hand.vel.lerp(dv, .5); e.hand.spin.lerp(spinBy, .5);
    } else if (dt >= .1) { e.hand.vel.set(0, 0, 0); e.hand.spin.set(0, 0, 0); }
    e.hand.t = now;
    e.hand.pos.copy(pos); e.hand.quat.copy(quat);
    e.heldTick = tick + 1;
    return true;
  }
  function leaveHand(e) {
    e.mode = 'follow'; e.hand = null;
    e.body.setGravityScale(1, false);
    e.body.setBodyType(KIN, true);
    setPoseFromNode(e);
  }
  function drive(e) {
    const t = e.body.translation(), lv = e.body.linvel(), av = e.body.angvel(), m = Math.max(.05, e.mass);
    want.set(e.hand.pos.x - t.x, e.hand.pos.y - t.y, e.hand.pos.z - t.z);
    // Left far behind (a fast turn past a corner): catch up, if the hand is free.
    if (want.length() > HAND.snap && clearAt(e, e.hand.pos, e.hand.quat, obstacles(e))) {
      e.body.setTranslation(e.hand.pos, true); e.body.setRotation(e.hand.quat, true);
      e.body.setLinvel(e.hand.vel, true); e.body.setAngvel(e.hand.spin, true);
      e.ipOk = false;
      return;
    }
    const touch = e.handTouch;
    // In contact, a hand moves slowly: no flick when it slips past an obstacle. It
    // still pushes with at least fTouch newtons, however light the thing it holds.
    want.multiplyScalar(HAND.kp).add(e.hand.vel).clampLength(0, touch ? HAND.vtouch : HAND.vmax);
    dv.set(want.x - lv.x, want.y - lv.y, want.z - lv.z);
    const gap = dv.length();
    const soft = touch ? Math.min(1, Math.max(HAND.softTouch, HAND.fTouch * STEP / (m * Math.max(gap, 1e-6)))) : HAND.soft;
    dv.multiplyScalar(soft).clampLength(0, HAND.fmax / m * STEP);
    e.body.setLinvel({ x: lv.x + dv.x, y: lv.y + dv.y, z: lv.z + dv.z }, true);
    const r = e.body.rotation();
    rotationBetween(qe.set(r.x, r.y, r.z, r.w), e.hand.quat, spinBy).multiplyScalar(touch ? HAND.krTouch : HAND.kr);
    if (!touch) spinBy.add(e.hand.spin);
    spinBy.clampLength(0, HAND.wmax);
    const turn = touch ? HAND.spinTouch : HAND.soft;
    e.body.setAngvel({ x: av.x + (spinBy.x - av.x) * turn, y: av.y + (spinBy.y - av.y) * turn, z: av.z + (spinBy.z - av.z) * turn }, true);
  }
  // What the held object touches at rest is held kinematically: let it move.
  // A hand never breaks what it pushes or squeezes: only falls, throws and heavy loads do.
  function nudge(e) {
    const touched = new Set();
    let contact = false;
    for (const p of e.parts) {
      if (!p.collider.isEnabled()) continue;
      world.contactPairsWith(p.collider, (c2) => {
        const o = byCollider.get(c2.handle);
        if (!o || o === e) return;
        world.contactPair(p.collider, c2, (m) => {
          if (m.numContacts() < 1) return;
          contact = true;
          if (o === 'static') return;
          o.handTick = tick;
          if (canBePushed(o)) touched.add(o);
        });
      });
    }
    e.handTouch = contact;
    for (const o of touched) release(o.name);
  }
  // Draw a body between its last two fixed steps (alpha), in its parent's frame.
  const ipT = new THREE.Vector3(), ipR = new THREE.Quaternion(), nowR = new THREE.Quaternion();
  function writeNode(e) {
    const t = e.body.translation(), r = e.body.rotation();
    ipT.set(t.x, t.y, t.z); nowR.set(r.x, r.y, r.z, r.w);
    if (e.ipOk) { ipT.lerpVectors(e.ipT, ipT, alpha); ipR.slerpQuaternions(e.ipR, nowR, alpha); } else ipR.copy(nowR);
    const parent = e.node.parent;
    if (!parent || parent === k.scene) { e.node.position.copy(ipT); e.node.quaternion.copy(ipR); return; }
    parent.updateWorldMatrix(true, false);
    e.node.position.copy(ipT); parent.worldToLocal(e.node.position);
    parent.getWorldQuaternion(pq); e.node.quaternion.copy(pq.invert().multiply(ipR));
  }
  // In hand, the body steps at 60 Hz in the room while the view moves every frame:
  // drawn from the body, the object shook in front of the camera when turning.
  // While it touches nothing and keeps up, draw it at the hand itself; when it is
  // stopped or pushed (in contact, or left behind) show the body, blending over ~0.1 s.
  const handQ = new THREE.Quaternion();
  function writeHand(e, dt) {
    const t = e.body.translation(), r = e.body.rotation();
    ipT.set(t.x, t.y, t.z); nowR.set(r.x, r.y, r.z, r.w);
    if (e.ipOk) { ipT.lerpVectors(e.ipT, ipT, alpha); ipR.slerpQuaternions(e.ipR, nowR, alpha); } else ipR.copy(nowR);
    const behind = ipT.distanceTo(e.hand.pos), twist = 2 * Math.acos(Math.min(1, Math.abs(ipR.dot(e.hand.quat))));
    const showing = e.handShow > .5;
    // A free body trails a fast turn or a heavy load a little; only a contact, or
    // being left far behind, shows the body.
    const blocked = e.handTouch || behind > (showing ? .2 : .3) || twist > (showing ? .7 : 1);
    e.handShow += ((blocked ? 1 : 0) - e.handShow) * (1 - Math.exp(-dt * 14));
    if (e.handShow < .002) e.handShow = 0;
    ipT.lerpVectors(e.hand.pos, ipT, e.handShow);
    handQ.copy(ipR); ipR.slerpQuaternions(e.hand.quat, handQ, e.handShow);
    // Against a counter or a machine the solver leaves a sub-millimetre, sub-degree
    // rocking; a 35 ms smoothing hides it. Free in the hand there is nothing to smooth.
    if (!e.handDraw || !e.handShow) e.handDraw = { pos: ipT.clone(), quat: ipR.clone() };
    else {
      const f = 1 - Math.exp(-dt / .035);
      ipT.copy(e.handDraw.pos.lerp(ipT, f)); ipR.copy(e.handDraw.quat.slerp(ipR, f));
    }
    const parent = e.node.parent;
    parent.updateWorldMatrix(true, false);
    e.node.position.copy(ipT); parent.worldToLocal(e.node.position);
    parent.getWorldQuaternion(pq); e.node.quaternion.copy(pq.invert().multiply(ipR));
  }
  function remember(e) {
    const t = e.body.translation(), r = e.body.rotation();
    e.ipT.set(t.x, t.y, t.z); e.ipR.set(r.x, r.y, r.z, r.w); e.ipOk = true;
  }

  function putHome(e) {
    e.supports=[];
    e.resting=false;
    e.hand=null;
    e.body.setGravityScale(1,false);
    e.home.parent.attach(e.node);
    e.node.position.copy(e.home.pos); e.node.quaternion.copy(e.home.quat);
    e.node.visible = e.home.visible;
    e.broken = false; e.moved = false; e.settleSent = true;
    e.body.setEnabled(true);
    setGuided(e, false);
    for (const o of e.shadows) o.visible = true;
    if (e.kind === 'prop' && !e.onTray) {
      if (e.node.parent !== k.scene) k.scene.attach(e.node);
      e.body.setBodyType(KIN, true);
      setPoseFromNode(e);
      e.mode = 'rest';
    } else follow(e.name);
  }
  // Every loose prop back where it started, whole. The tools are the game's to put back.
  function reset() {
    for (const e of entries.values()) if (e.kind === 'prop') putHome(e);
    ignore.clear();
    for (const pair of initialOverlaps) ignore.add(pair);
    initialSupports();
  }

  /* ---- Impacts and breaking --------------------------------------------------- */
  // Fragments are ordinary dynamic bodies colliding with the kitchen and tools.
  // A separate collision group avoids a contact storm inside the unseparated shell.
  const fragmentWorld={
    transporting(name) {
      const e = entries.get(name);
      return e && (e.guided || e.mode === 'dynamic' || e.mode === 'hand' || e.resting);
    },
    // Read-only, for particle effects (loose beans, grounds) that should be pushed
    // and woken by what moves: each awake body or the one in hand, with its centre
    // of mass, a bounding radius and its velocity, in world units.
    movers() {
      const out = [];
      for (const e of entries.values()) {
        if (e.broken || !e.node.visible) continue;
        if (e.mode !== 'hand' && (e.mode !== 'dynamic' || e.body.isSleeping())) continue;
        const c = e.body.worldCom(), lv = e.body.linvel();
        out.push({ name: e.name, centre: new THREE.Vector3(c.x, c.y, c.z), radius: e.radius,
          velocity: new THREE.Vector3(lv.x, lv.y, lv.z), mass: e.mass, held: e.mode === 'hand' });
      }
      return out;
    },
    deflect(origin,delta,ignoreName){
      const length=delta.length();
      if(length<.0001)return null;
      const ray=new RAPIER.Ray(origin,{x:delta.x/length,y:delta.y/length,z:delta.z/length});
      const hit=world.castRayAndGetNormal(ray,length,false,undefined,undefined,undefined,undefined,c=>{
        const other=byCollider.get(c.handle);
        if(other?.guided || (ignoreName && other?.name===ignoreName))return false;
        return other==='static' || other?.name==='Espresso' || other?.name==='Grinder' ||
          other?.name==='Hob' || other?.name.startsWith('Kitchen_BarStool');
      });
      if(!hit)return null;
      return {point:ray.pointAt(hit.timeOfImpact),normal:hit.normal};
    },
    fragment(mesh,velocity,spin,glass){
      const attr=mesh.geometry.attributes.position, pts=[];
      for(let i=0;i<attr.count;i+=Math.max(1,Math.floor(attr.count/96))) pts.push(attr.getX(i),attr.getY(i),attr.getZ(i));
      const half=mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5);
      // Include the extremities even on shards with densely tessellated lips.
      for(const axis of ['x','y','z']){
        let lo=0,hi=0;
        const coord=axis==='x'?0:axis==='y'?1:2;
        for(let i=1;i<attr.count;i++){
          if(attr.getComponent(i,coord)<attr.getComponent(lo,coord))lo=i;
          if(attr.getComponent(i,coord)>attr.getComponent(hi,coord))hi=i;
        }
        for(const i of [lo,hi])pts.push(attr.getX(i),attr.getY(i),attr.getZ(i));
      }
      const shape=RAPIER.ColliderDesc.convexHull(new Float32Array(pts)) ||
        RAPIER.ColliderDesc.cuboid(Math.max(.001,half.x),Math.max(.001,half.y),Math.max(.001,half.z));
      const p=mesh.position;
      const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
        .setLinvel(velocity.x,velocity.y,velocity.z).setAngvel(spin)
        .setLinearDamping(.26).setAngularDamping(1.65).setCcdEnabled(true));
      world.createCollider(shape.setDensity(glass?2200:1750).setFriction(glass?.54:.76)
        .setRestitution(glass?.29:.14).setCollisionGroups(0x00020001),body);
      let quiet=0;
      const rec={body,t:new THREE.Vector3(),r:new THREE.Quaternion(),ok:false};
      frags.add(rec);
      return {sync(dt){
        const bt=body.translation(),br=body.rotation();
        mesh.position.set(bt.x,bt.y,bt.z);mesh.quaternion.set(br.x,br.y,br.z,br.w);
        if(rec.ok && !body.isSleeping()){mesh.position.lerpVectors(rec.t,mesh.position,alpha);mesh.quaternion.slerpQuaternions(rec.r,nowR.copy(mesh.quaternion),alpha);}
        if(body.isSleeping())return;
        const v=body.linvel(),w=body.angvel();
        quiet=Math.hypot(v.x,v.y,v.z)<.024 && Math.hypot(w.x,w.y,w.z)<.78 ? quiet+dt : 0;
        if(quiet>.32)body.sleep();
      },dispose(){frags.delete(rec);world.removeRigidBody(body);}};
    },
  };
  k.fx.shatter?.setPhysics?.(fragmentWorld);
  k.fx.grind?.setPhysics?.(fragmentWorld);
  const breakLog = [];
  function breakIt(e, point, speed, normal, cause = `hit ${speed.toFixed(1)} m/s`) {
    if (e.broken) return;
    breakLog.push(`${e.name}: ${cause}`); if (breakLog.length > 24) breakLog.shift();
    if(e.mode==='dynamic'){
      e.node.position.copy(e.body.translation());e.node.quaternion.copy(e.body.rotation());
      e.node.updateWorldMatrix(true,true);
    }
    // Release independent pieces mounted on the vessel before hiding its shell.
    for (const child of entries.values()) {
      if (child.node.parent === e.node && !child.broken) release(child.name, e.prevVel);
    }
    e.broken = true;
    e.mode = 'off';
    e.body.setEnabled(false);
    e.node.visible = false;
    sound?.shatter(e.mat.sound === 'glass' ? 'glass' : 'ceramic');
    // Codex's effect, when there is one: shards, dust, spilled coffee.
    k.fx?.shatter?.({ object: e.node, name: e.name, point, speed, material: e.matName, velocity:e.prevVel.clone(), normal, physics:fragmentWorld });
    k.fx.grind?.spill?.(e.name,e.prevVel);
    onBreak?.(e.name, { point, speed, material: e.matName, kind: e.kind });
  }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), n = new THREE.Vector3();
  // Only the hopper collider (and the cap it supports) transmits a blow
  // to the glass. The metal motor and the rest of the grinder survive it.
  function hardImpact(me,other,collider,point,normal,speed){
    if(!me||me.matName!=='metal'||!point||me.mode==='hand'||other?.mode==='hand'||
        (other&&!other.mat.hard)||speed<1.8||me.guided||me.broken)return;
    const mass=other?1/(1/me.mass+1/other.mass):me.mass;
    const energy=.5*mass*speed*speed;
    const part=me.parts.find(p=>p.collider.handle===collider.handle);
    const hopper=me.name==='Grinder'&&part?.lid?.includes('Hopper');
    if(energy<(hopper?.68:.46))return;
    // Transform the contact back from Rapier to the interpolated visual pose.
    const inv=new THREE.Quaternion().copy(me.body.rotation()).invert();
    const local=new THREE.Vector3().copy(point).sub(me.body.translation()).applyQuaternion(inv);
    const at=me.node.localToWorld(local);
    const inward=new THREE.Vector3().copy(me.body.worldCom()).sub(point);
    const axis=normal?.clone()||inward.clone().normalize();
    if(axis.dot(inward)<0)axis.negate();
    axis.applyQuaternion(inv).applyQuaternion(me.node.getWorldQuaternion(new THREE.Quaternion()));
    if(hopper){
      const glass=k.nodes.Kitchen_Grinder_HopperGlass;
      if(!glass?.visible)return;
      glass.visible=false;
      k.fx.grind.spill('Grinder_Hopper',me.prevVel);
      k.fx.shatter({object:glass,name:'Grinder_Hopper',point:at,normal:axis,speed,
        material:'glass',velocity:me.prevVel.clone(),physics:fragmentWorld});
      sound?.shatter('glass');
      onBreak?.('Grinder_Hopper',{point:at,speed,material:'glass',kind:'component'});
      return;
    }
    if(tick-(me.lastDent??-100)<9)return;
    if(k.fx.shatter?.dent?.({object:me.node,point:at,normal:axis,energy}))me.lastDent=tick;
  }
  function impact(h1, h2) {
    const a = byCollider.get(h1), b = byCollider.get(h2);
    if (!a || !b || a.guided || b.guided) return;
    const ea = a === 'static' ? null : a, eb = b === 'static' ? null : b;
    pa.copy(ea ? ea.prevVel : n.set(0, 0, 0));
    pb.set(0, 0, 0); if (eb) pb.copy(eb.prevVel);
    const rel = pa.sub(pb);
    let normal = null, contact = null;
    world.contactPair(world.getCollider(h1), world.getCollider(h2), (m) => { const nn = m.normal(); normal = new THREE.Vector3(nn.x, nn.y, nn.z); if(m.numSolverContacts())contact=m.solverContactPoint(0); });
    // Head-on speed, but a hard glancing blow counts too (60 % of the full speed).
    const speed = normal ? Math.max(Math.abs(rel.dot(normal)), rel.length() * 0.6) : rel.length();
    if (speed < 0.5) return;
    const closing=normal?Math.abs(rel.dot(normal)):speed;
    if(contact&&closing>1.8&&(ea?.mode==='dynamic'||eb?.mode==='dynamic')){
      hardImpact(ea,eb,world.getCollider(h1),contact,normal,closing);
      hardImpact(eb,ea,world.getCollider(h2),contact,normal,closing);
    }
    const point = new THREE.Vector3();
    (ea || eb).node.getWorldPosition(point);
    const now = performance.now();
    // Transfer the normal component of momentum at the actual contact.
    // Subtract it from the incident body's rebound against the sleeping base.
    for(const [me,other] of [[ea,eb],[eb,ea]]){
      if(!canBePushed(me) || (other?.mode!=='dynamic' && other?.mode!=='hand'))continue;
      const axis=normal?.clone() || other.prevVel.clone().normalize();
      if(axis.dot(other.prevVel)<0)axis.negate();
      const closing=axis.dot(other.prevVel);
      const impulse=(1+Math.min(me.mat.bounce,other.mat.bounce))*closing/(1/me.mass+1/other.mass);
      if(impulse<.012*me.mass || closing<.18)continue;
      wake(me,axis.clone().multiplyScalar(impulse),contact);
      const target=closing-impulse/other.mass;
      const correction=target-axis.dot(other.body.linvel());
      other.body.applyImpulse(axis.multiplyScalar(correction*other.mass),true);
    }
    for (const [me, other] of [[ea, eb], [eb, ea]]) {
      if (!me || (me.mode !== 'dynamic' && me.mode !== 'hand')) continue;
      if (now - me.lastHit > 90) {
        me.lastHit = now;
        sound?.hit(me.mat.sound, Math.min(1, (speed - 0.4) / 4));
      }
      const otherHard = !other || other.mat.hard;
      if (me.mode !== 'dynamic') continue;
      if (otherHard && speed > MATERIALS.glass.breaks && me.matName === 'metal') {
        k.fx.grind?.spill?.(me.name, me.prevVel);
      }
      if (me.mat.breaks && otherHard && speed > me.mat.breaks) {
        const pos=me.node.getWorldPosition(new THREE.Vector3());
        const at=contact?new THREE.Vector3().copy(contact):pos;
        const outward=normal?.clone();
        if(outward && outward.dot(me.prevVel)>0)outward.negate();
        breakIt(me,at,speed,outward);
      }
    }
    // Crushed: something hard and much heavier lands on (or is knocked into) a vessel.
    // The energy of the blow decides, so a slow heavy load breaks it where a fast
    // light one would not. Whatever the hand pushes or squeezes is spared.
    for (const [me, other] of [[ea, eb], [eb, ea]]) {
      if (!me || !other || me.broken || !me.mat.crush || me.mode === 'hand' || other.mode !== 'dynamic' || !other.mat.hard) continue;
      if (other.mass < me.mass * 3 || tick - (me.handTick ?? -99) < 30) continue;
      const closing = normal ? Math.abs(rel.dot(normal)) : rel.length();
      const energy = .5 * other.mass * closing * closing;
      if (energy < me.mat.crush) continue;
      const outward = normal?.clone();
      if (outward && outward.dot(other.prevVel) < 0) outward.negate();
      breakIt(me, contact ? new THREE.Vector3().copy(contact) : point, Math.max(me.mat.breaks, closing), outward,
        `crushed ${energy.toFixed(1)} J by ${other.name}`);
    }
  }

  // Stopped: hold it where it is (a prop) until something touches it again.
  function settle(e) {
    const supports=new Set();
    let grounded=false;
    const filter=obstacles(e);
    for(const {collider} of e.parts){
      const hit=world.castShape(collider.translation(),collider.rotation(),DOWN,collider.shape,
        0,.0018,true,undefined,undefined,undefined,e.body,filter);
      if(!hit || hit.normal1.y<.15)continue;
      grounded=true;
      const under=byCollider.get(hit.collider.handle);
      if(under && under!=='static')supports.add(under);
    }
    if(!grounded || [...supports].some(o=>o.mode==='dynamic')){
      e.still=0;e.body.wakeUp();return;
    }
    e.supports=[...supports];
    e.resting = true;
    const t = e.body.translation(), r = e.body.rotation();
    e.node.position.set(t.x, t.y, t.z);
    e.node.quaternion.set(r.x, r.y, r.z, r.w);
    e.mode = e.kind === 'prop' ? 'rest' : 'follow';    // a tool stays put until the game moves it
    e.body.setBodyType(KIN, true);
    if (!e.settleSent) { e.settleSent = true; onSettle?.(e.name); }
  }

  /* ---- The loop ----------------------------------------------------------------- */
  // CCD can resolve a thin worktop within the step, before collision events expose
  // a persistent manifold. Sweep the actual hull to recover that first impact.
  function sweepBreak(e) {
    const velocity = e.prevVel, threshold = e.matName==='metal'?2.2:e.mat.breaks;
    if (!threshold || e.mode !== 'dynamic' || velocity.lengthSq() <= threshold * threshold) return;
    let first=null,striking=null;
    const filter=c=>{
      const other=byCollider.get(c.handle);
      return other==='static'||(other?.mat.hard && !other.guided && !attached(e,other) && !ignored(e,other));
    };
    const bodyPos=e.body.translation(),bodyRot=new THREE.Quaternion().copy(e.body.rotation());
    const partPos=new THREE.Vector3();
    for(const {collider,offset} of e.parts){
      if(!collider.isEnabled())continue;
      // Immediately after release the cached collider pose may be one step
      // behind the hand. Reconstruct it from the body's current pose.
      partPos.copy(offset).applyQuaternion(bodyRot).add(bodyPos);
      const hit=world.castShape(partPos,bodyRot,velocity,collider.shape,
        0,STEP,false,undefined,undefined,undefined,e.body,filter);
      if(hit && -velocity.dot(hit.normal1)>threshold && (!first||hit.time_of_impact<first.time_of_impact)){first=hit;striking=collider;}
    }
    if(!first)return;
    const normal=new THREE.Vector3().copy(first.normal1);
    const centre=new THREE.Vector3().copy(e.body.translation()).addScaledVector(velocity,first.time_of_impact);
    const struck=byCollider.get(first.collider.handle);
    const other=struck==='static'?null:struck;
    const speed=-normal.dot(velocity);
    const at=new THREE.Vector3().copy(first.witness1);
    if(other?.matName==='metal')hardImpact(other,e,first.collider,at,normal,speed);
    if(e.matName==='metal'){
      hardImpact(e,other,striking,at.addScaledVector(velocity,-first.time_of_impact),normal,speed);
      return;
    }
    e.body.setTranslation(centre,true);
    breakIt(e,new THREE.Vector3().copy(first.witness1),-normal.dot(velocity),normal);
  }
  const variableLoads=hulls.filter(e=>FILL_MASS[e.name]||e.name in coffeeBins);
  const lids=hulls.flatMap(e=>e.parts.filter(p=>p.lid).map(p=>({e,p})));
  let loadTimer=0, acc = 0;
  function step(dt) {
    tick++;
    acc = Math.min(acc + dt, STEP * 4);
    loadTimer-=dt;
    for(const e of variableLoads){
      if(!e.broken && (FILL_MASS[e.name] || loadTimer<=0))updateMass(e);
    }
    if(loadTimer<=0)loadTimer=.085;
    for(const {e,p} of lids){
      const active=!e.guided && k.nodes[p.lid]?.visible!==false;
      if(p.collider.isEnabled()!==active)p.collider.setEnabled(active);
    }
    // the game's objects: bodies follow their nodes (only when they move, so what rests
    // against them can sleep)
    // The game stopped holding it this frame (set down, put back, a pour): back to its control.
    for (const e of entries.values()) {
      if (e.mode === 'hand' && (e.heldTick !== tick || e.node.parent !== k.camera || isAnimating?.(e.node))) leaveHand(e);
    }
    for (const e of entries.values()) {
      if(e.supports.length && e.supports.some(o=>o.broken || o.mode==='dynamic' || o.mode==='hand' ||
         ((o.guided || o.moving) && (e.node.parent===k.scene || e.node.parent!==o.node.parent)))){
        release(e.name);
      }
      if (e.mode !== 'follow') continue;
      setGuided(e, guided(e.node));
      if (e.guided) continue;
      e.node.updateWorldMatrix(true, false);
      e.node.matrixWorld.decompose(v, q, s);
      e.moving = !(v.distanceToSquared(e.lastPos) < 1e-10 && Math.abs(q.dot(e.lastQuat)) > 0.9999999);
      if (!e.moving) continue;
      e.lastPos.copy(v); e.lastQuat.copy(q);
      e.body.setNextKinematicTranslation(v);
      e.body.setNextKinematicRotation(q);
    }
    let n = 0;
    while (acc >= STEP && n < 3) {
      for (const e of entries.values()) {
        if (e.mode === 'off') continue;
        const lv = e.body.linvel(); e.prevVel.set(lv.x, lv.y, lv.z);
        if (e.mode === 'dynamic' || e.mode === 'hand') remember(e);
        if (e.mode === 'hand') { nudge(e); drive(e); }
      }
      for (const f of frags) {
        if (f.body.isSleeping()) continue;
        const t = f.body.translation(), r = f.body.rotation();
        f.t.set(t.x, t.y, t.z); f.r.set(r.x, r.y, r.z, r.w); f.ok = true;
      }
      for (const e of entries.values()) if (e.mode === 'dynamic') sweepBreak(e);
      world.step(events, hooks);
      events.drainCollisionEvents((h1, h2, started) => { if (started) impact(h1, h2); });
      acc -= STEP; n++;
    }
    alpha = Math.min(1, acc / STEP);
    // physics moves the rest
    for (const e of entries.values()) {
      if(e.resting && e.kind === 'tool') k.fx.shatter?.tip?.(e.name,dt,v.set(0,0,0));
      if (e.mode === 'hand') { writeHand(e, dt); continue; }
      if (e.mode !== 'dynamic') continue;
      if (e.body.isSleeping()) { settle(e); continue; }
      const t = e.body.translation();
      writeNode(e);
      k.fx.shatter?.tip?.(e.name,dt,e.prevVel);
      if (!e.moved) { e.moved = true; hideShadows(e); }
      // Out of the room (it should not happen): back home.
      if (t.y < room.min.y - 1) { putHome(e); onSettle?.(e.name); continue; }
      const lv = e.body.linvel();
      const av = e.body.angvel();
      if (Math.hypot(lv.x, lv.y, lv.z) < 0.03 && Math.hypot(av.x, av.y, av.z) < 0.3) { e.still += dt; if (e.still > 0.5) settle(e); } else e.still = 0;
    }
    // Overlapping pairs that have come apart collide again
    if (ignore.size) {
      for (const key of [...ignore]) {
        const [h1, h2] = key.split(':').map(Number);
        const a = byCollider.get(h1), b = byCollider.get(h2);
        if (!a || !b || a === 'static' || b === 'static') { ignore.delete(key); continue; }
        if (a.mode === 'off' || b.mode === 'off' || a.guided || b.guided) continue;
        if(a.moved || b.moved)ignore.delete(key);
      }
    }
  }

  // Public interface used by game.js and the kitchen test harness.
  return {
    step, follow, hold, place, placement, limitGrip, releasePoint, release, revive, reset, breakIt: (name) => { const e = entries.get(name); if (e) breakIt(e, e.node.getWorldPosition(new THREE.Vector3()), 9); },
    isProp: (name) => entries.get(name)?.kind === 'prop',
    has: (name) => entries.has(name),
    entry: (name) => entries.get(name),
    putHome: (name) => { const e = entries.get(name); if (e) putHome(e); },
    label: propLabel,
    stats: () => ({ props: [...entries.values()].filter((e) => e.kind === 'prop').length, tools: [...entries.values()].filter((e) => e.kind === 'tool').length, staticTris, ignored: ignore.size,
      broken: [...entries.values()].filter((e) => e.broken).map((e) => e.name), breaks: breakLog.slice(),
      awake: [...entries.values()].filter((e) => e.mode === 'dynamic' && !e.body.isSleeping()).map((e) => e.name) }),
    world,
  };
}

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
// The engine takes four short steps inside each of ours while something is loose: at 60 a
// second a thin lid turned a whole radian between two looks at the floor and went into it.
const FINE = 4;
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
  Cup:['Cup_Coffee',.233,.014,.052], Mug:['Mug_Coffee',.319,.009,.072],
  WaterCarafe:['WaterCarafe_Water',1.377,.007,.172], MilkBottle:['MilkBottle_Milk',.54,.006,.148],
  SyrupCaramel:['SyrupCaramel_Liquid',.63,.006,.156], SyrupVanilla:['SyrupVanilla_Liquid',.63,.006,.156],
  V60_Server:['Server_Coffee',.563,.006,.076], FrenchPress:['FrenchPress_Coffee',.982,.007,.159],
  MokaPot:['MokaPot_Water',.21,.006,.043], MokaPot_Top:['MokaPot_Coffee',.209,.01,.075],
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
  Kitchen_WoodenBowl:[.4,10,72,21,90,48,104], Portafilter:[-22,6,50,18,54],
  MokaPot:[0,6,47,74,47], BeanJar:[0,8,56,168,56],
  WaterCarafe:[0,7,56,145,56,188,44,216,47], MilkBottle:[0,6,39,118,39,165,22,200,22],
  SyrupVanilla:[0,6,36,135,36,175,15,205,16], SyrupCaramel:[0,6,36,135,36,175,15,205,16],
  Kitchen_CinnamonJar:[0,5,38,124,38], Kitchen_BrownSugarJar:[0,5,40,112,40],
  IceGlass:[0,8,39,126,41],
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

// extra: more tools built in JavaScript (the brewing kits of brew-lab.js), each
// { name, mat, mass, push, lay, load } with mat a key of MATERIALS and mass in kg. lay: it is
// set down flat (a spoon), not in the pose it has in the kit. load(): kg of what it holds,
// with its middle `rise` metres above the base.
export async function createPhysics(k, { sound, onBreak, onSettle, isAnimating, extra = [] } = {}) {
  const EXTRA = new Map(extra.filter((s) => MATERIALS[s.mat]).map((s) => [s.name, s]));
  const { default: RAPIER } = await import('@dimforge/rapier3d-compat');
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = STEP;
  world.maxCcdSubsteps = 3;
  world.integrationParameters.numSolverIterations = 2;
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

  /* ---- The fixed kitchen: solid boxes, so what sinks in is always pushed back out ---- */
  const dynamicRoots = new Set([...PROP_NAMES, ...Object.keys(TOOL_MATERIAL), ...EXTRA.keys()]);
  const underDynamic = (o) => { for (let p = o; p; p = p.parent) if (dynamicRoots.has(p.name)) return true; return false; };
  const fixedBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  let staticTris = 0;
  const tops = [];                    // level surfaces things land on: the floor, the worktops, the shelf
  const room = new THREE.Box3();
  if (k.nodes.Kitchen_Room) room.expandByObject(k.nodes.Kitchen_Room); else room.setFromObject(k.scene);
  const roomCentre = k.nodes.Kitchen_Floor ? new THREE.Box3().setFromObject(k.nodes.Kitchen_Floor).getCenter(new THREE.Vector3()).setY(1.3) : new THREE.Vector3(0, 1.3, 0);
  // The floor and the walls are sheets with no thickness and the cabinets are hollow skins: as
  // triangles, what crossed the surface in one step stayed inside, trembling, or fell out of
  // the room. A sheet becomes half a metre of wall, and whatever fills its box, a solid box.
  function solid(verts, idx) {
    const box = new THREE.Box3().setFromArray(verts), centre = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(.5);
    const thin = ['x', 'y', 'z'].find((a) => half[a] < .0005);
    if (thin) {
      if (Math.min(Math.abs(centre[thin] - room.min[thin]), Math.abs(centre[thin] - room.max[thin])) < .002) return false;   // the slabs below
      centre[thin] += Math.sign(centre[thin] - roomCentre[thin]) * .5; half[thin] = .5;
    } else {
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      let volume = 0;
      for (let i = 0; i < idx.length; i += 3) volume += a.fromArray(verts, idx[i] * 3).sub(centre).dot(b.fromArray(verts, idx[i + 1] * 3).sub(centre).cross(c.fromArray(verts, idx[i + 2] * 3).sub(centre))) / 6;
      if (Math.abs(volume) < .96 * 8 * half.x * half.y * half.z) return null;
    }
    if (half.x * half.z > .02) tops.push({ x0: centre.x - half.x, x1: centre.x + half.x, z0: centre.z - half.z, z1: centre.z + half.z, y: centre.y + half.y });
    return RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(centre.x, centre.y, centre.z);
  }
  // Only the exposed part of each pocket door collides with loose objects.
  // Registering its initially retracted shape as a thin static wall creates
  // a permanent invisible obstruction at the jamb.
  const sliders = [k.nodes.BuenavistaResidence,k.nodes.Cafe_Storeroom].flatMap(o=>o?.controller?.panels ?? []).map(panel => {
    const c = world.createCollider(RAPIER.ColliderDesc.cuboid(.01,1.09,.035), fixedBody);
    byCollider.set(c.handle,'static');
    c.setEnabled(false);
    return {panel,c,width:0};
  });
  const panelBounds = new THREE.Box3(), halfPanel = new THREE.Vector3(), panelCentre = new THREE.Vector3();
  // The shutters pivot around the hinges that world.js adds to the model.
  // Baking their closed geometry into Rapier leaves a wall when they open.
  const hinged = new Map();
  for (const name of ['Cafe_SwingDoor_0','Cafe_SwingDoor_1','Store_FuseBox_Door','Cafe_Window_Leaf_0','Cafe_Window_Leaf_1']) {
    const part = k.nodes[name];
    if (part) hinged.set(part,part.parent?.name.startsWith('Cafe_Window_Hinge_') ? part.parent : part);
  }
  const swing = [...hinged.values()].map(leaf => {
    const bounds = new THREE.Box3().setFromObject(leaf);
    const centre = leaf.worldToLocal(bounds.getCenter(new THREE.Vector3()));
    const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
    const c = world.createCollider(RAPIER.ColliderDesc.cuboid(half.x,half.y,half.z), fixedBody);
    byCollider.set(c.handle, 'static');
    return {leaf, c, centre, angle:null};
  });
  const extended = !!k.nodes.col_divider;
  // Keep actual carton surfaces for dropped objects only while their pile
  // exists. The player and guests use the floor footprints in world.js.
  const cartons = new Map(), removable = [];
  for (const pile of [k.nodes.Cafe_Mess_1_Boxes,k.nodes.Cafe_Mess_3_Corner]) {
    pile?.traverse(o => { if (o.isMesh) cartons.set(o,pile); });
  }
  k.scene.traverse((o) => {
    // These padded footprints are for walking only. The rendered furniture
    // already has a real surface, 4.5 cm lower on the stockroom desk.
    if (o.userData.slidingPanel || /^col_(store_|Cafe_|sideboard$|lowtable$)/.test(o.name)) return;
    if (!o.isMesh || !o.geometry?.attributes?.position || isShadowMesh(o)) return;
    const pile = cartons.get(o);
    if (hinged.has(o) || (!pile && !o.layers.isEnabled(0)) || underDynamic(o) || o.userData.backdrop) return;
    if (o.name === 'Kitchen_WindowLightPlane') return;
    if (extended && !o.visible && /^Kitchen_(Wall_Front|DoorLeaf|DoorHandle|Baseboard_FrontL)$/.test(o.name)) return;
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
    let desc = solid(verts, idx);
    if (desc === false) return;
    if (!desc) {
      try { desc = RAPIER.ColliderDesc.trimesh(verts, idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES | RAPIER.TriMeshFlags.DELETE_DEGENERATE_TRIANGLES); }
      catch { desc = RAPIER.ColliderDesc.trimesh(verts, idx); }
      staticTris += idx.length / 3;
    }
    const friction = /Countertop|IslandTop/.test(o.name) ? .46 : /Floor/.test(o.name) ? .60 : .72;
    const c = world.createCollider(desc.setFriction(friction).setRestitution(.09),fixedBody);
    byCollider.set(c.handle, 'static');
    if (pile) removable.push({pile,c,enabled:true});
  });
  // Thick slabs under the floor and behind the walls, so nothing tunnels out of the room.
  const T = 0.5, mid = room.getCenter(new THREE.Vector3()), size = room.getSize(new THREE.Vector3());
  // In the full café the old thick safety walls used to run through the
  // storeroom and across both doorways. Bound these slabs to the kitchen.
  // The divider, its header and the moving leaves form the actual front.
  const slabs = extended ? [
    [size.x/2, T, size.z/2, mid.x, room.min.y-T, mid.z],
    [size.x/2, T, size.z/2, mid.x, room.max.y+T, mid.z],
    [.06, size.y/2, size.z/2, room.min.x-.06, mid.y, mid.z],
    [.06, size.y/2, size.z/2, room.max.x+.06, mid.y, mid.z],
    [size.x/2, size.y/2, T, mid.x, mid.y, room.min.z-T],
  ] : [
    [size.x, T, size.z, mid.x, room.min.y - T, mid.z],
    [size.x, T, size.z, mid.x, room.max.y + T, mid.z],
    [T, size.y, size.z, room.min.x - T, mid.y, mid.z],
    [T, size.y, size.z, room.max.x + T, mid.y, mid.z],
    [size.x, size.y, T, mid.x, mid.y, room.min.z - T],
    [size.x, size.y, T, mid.x, mid.y, room.max.z + T],
  ];
  for (const [hx, hy, hz, x, y, z] of slabs) {
    if (y < room.min.y) tops.push({ x0: room.min.x, x1: room.max.x, z0: room.min.z, z1: room.max.z, y: room.min.y });
    const c = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.65).setRestitution(.09), fixedBody);
    byCollider.set(c.handle, 'static');
  }

  if(k.nodes.Chiller){
    // Its bay is open: a glass stands on the tray, under the nozzle (fx/cooler.js). In the frame of
    // the refrigerator, in mm: the middle of each block and its size.
    const node=k.nodes.Chiller,turn=node.getWorldQuaternion(new THREE.Quaternion()),p=new THREE.Vector3();
    for(const [x,y,z,w,h,d] of [
      [0,995,-37.5,770,1990,527],            // what stands behind
      [0,307.5,250,766,615,154],             // the drawer
      [-192,779,255,377,305,122],[-192,1744,255,377,493,122],      // under the bay, and over it
      [-350,1215,255,62,590,122],[-35,1215,255,62,590,122],        // its two sides
      [-192,1395,285,271,192,132],           // the head, with the keys
      [-192,939.5,310,266,29,195],           // the tray
      [189,1305,270,377,1360,112],[31,1326,350,27,765,44],         // the door and its handle
    ]){
      p.set(x/1000,y/1000,z/1000);node.localToWorld(p);
      const c=world.createCollider(RAPIER.ColliderDesc.cuboid(w/2000,h/2000,d/2000).setTranslation(p.x,p.y,p.z).setRotation(turn)
        .setFriction(.47).setRestitution(.09),fixedBody);
      byCollider.set(c.handle,'static');
    }
    const lo=node.localToWorld(new THREE.Vector3(-.325,.954,.2125)),hi=node.localToWorld(new THREE.Vector3(-.059,.954,.4075));
    tops.push({x0:Math.min(lo.x,hi.x),x1:Math.max(lo.x,hi.x),z0:Math.min(lo.z,hi.z),z1:Math.max(lo.z,hi.z),y:lo.y});
  }
  world.step();                       // builds the query structures for the rays below

  // A hull with a thousand vertices touches the floor with one sliver of its base at a time:
  // it lands off centre, spins, sinks on the other side and never stops rocking. Press its
  // ends flat, keep only the points it needs to stay within a millimetre of the real outline
  // and stand each end on four of them: the engine shares a blow badly among more.
  const AROUND = [];
  for (let i = 0; i < 400; i++) {
    const y = 1 - 2 * (i + .5) / 400, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    AROUND.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
  for (const a of [0, 1, 2]) for (const way of [-1, 1]) for (let i = 0; i < 16; i++) {
    const d = [0, 0, 0]; d[a] = way;      // the rim of each end
    d[(a + 1) % 3] = .14 * Math.cos(i * Math.PI / 8); d[(a + 2) % 3] = .14 * Math.sin(i * Math.PI / 8);
    AROUND.push(d);
  }
  // Straight walls are seen edge-on from the sides only: a belt of directions for their width.
  for (let i = 0; i < 64; i++) AROUND.push([Math.cos(i * Math.PI / 32), i % 2 ? .02 : -.02, Math.sin(i * Math.PI / 32)]);
  const SPARSE = AROUND.filter((d, i) => i < 400 && i % 10 === 0);   // for a splinter, forty will do
  // The outermost points of a mesh: enough for its outline, whatever its vertex count.
  function outermost(points, around = AROUND) {
    const at = new Set(), out = [];
    for (const [x, y, z] of around) {
      let best = -Infinity, j = 0;
      for (let i = 0; i < points.length; i += 3) { const d = points[i] * x + points[i + 1] * y + points[i + 2] * z; if (d > best) { best = d; j = i; } }
      at.add(j);
    }
    for (const j of at) out.push(points[j], points[j + 1], points[j + 2]);
    return out;
  }
  function blunt(points) {
    const p = new Float32Array(points), box = new THREE.Box3().setFromArray(p), size = box.getSize(new THREE.Vector3());
    const flat = Math.min(.0012, .06 * Math.min(size.x, size.y, size.z)), lo = box.min.toArray(), hi = box.max.toArray();
    for (let i = 0; i < p.length; i++) { const a = i % 3; if (p[i] - lo[a] < flat) p[i] = lo[a]; else if (hi[a] - p[i] < flat) p[i] = hi[a]; }
    const reach = [], far = [], have = new Array(AROUND.length).fill(-Infinity), out = [];
    for (const [x, y, z] of AROUND) {
      let best = -Infinity, at = 0;
      for (let j = 0; j < p.length; j += 3) { const d = p[j] * x + p[j + 1] * y + p[j + 2] * z; if (d > best) { best = d; at = j; } }
      reach.push(best); far.push(at);
    }
    while (out.length < 180) {
      let worst = out.length < 4 ? -1 : .0008, pick = -1;
      for (let i = 0; i < reach.length; i++) if (reach[i] - have[i] > worst) { worst = reach[i] - have[i]; pick = i; }
      if (pick < 0) break;
      const [x, y, z] = [p[far[pick]], p[far[pick] + 1], p[far[pick] + 2]];
      out.push([x, y, z]);
      for (let i = 0; i < reach.length; i++) have[i] = Math.max(have[i], x * AROUND[i][0] + y * AROUND[i][1] + z * AROUND[i][2]);
    }
    for (const a of [1, 0, 2]) for (const [end, way] of [[lo[a], 1], [hi[a], -1]]) {
      const on = out.filter((o) => Math.abs(o[a] - end) < 1e-6), u = (a + 1) % 3, w = (a + 2) % 3;
      if (on.length <= 4) continue;
      const cu = on.reduce((t, o) => t + o[u], 0) / on.length, cw = on.reduce((t, o) => t + o[w], 0) / on.length;
      const widest = (d) => on.reduce((m, o) => d(o) > d(m) ? o : m), feet = [widest((o) => Math.hypot(o[u] - cu, o[w] - cw))];
      while (feet.length < 4) feet.push(widest((o) => Math.min(...feet.map((f) => Math.hypot(o[u] - f[u], o[w] - f[w])))));
      for (const o of on) if (!feet.includes(o)) o[a] += way * Math.min(.0007, flat * .6 + .0001);
    }
    return new Float32Array(out.flat());
  }
  // All parts share one rigid body. Only use the outer envelope for the
  // hand-to-wall sweep, never for contact with another utensil.
  function buildParts(name, node) {
    node.updateWorldMatrix(true,true);
    node.matrixWorld.decompose(v,q,s);
    const toBody = new THREE.Matrix4().compose(v,q,ONE).invert();
    const family = familyOf(name), profile = SHELLS[family];
    const pts = [], parts = [], base = [], whole = [];
    function cylinder(low,high,radius,lid) {
      // Sixteen sides, standing on four corners of each end (see blunt).
      const ring=[],h=(high-low)/2000,r=radius/1000;
      for(let i=0;i<16;i++){
        const a=(i+.5)*Math.PI/8,x=r*Math.cos(a),z=r*Math.sin(a),y=h-(i%4?Math.min(.0006,h*.2):0);
        ring.push(x,-y,z,x,y,z);
      }
      // Queries ask with a true cylinder: between two prisms the engine's quick test now and
      // then reports contacts that are millimetres away.
      parts.push({desc:RAPIER.ColliderDesc.convexHull(new Float32Array(ring)).setTranslation(0,(high+low)/2000,0),lid,probe:new RAPIER.Cylinder(h,r)});
    }
    function box(x,y,z,w,h,d,pad=false) {
      parts.push({desc:RAPIER.ColliderDesc.cuboid(w/2000,h/2000,d/2000).setTranslation(x/1000,y/1000,z/1000),pad});
    }
    function convex(points,lid) {
      if(points.length<12)return;
      const desc=RAPIER.ColliderDesc.convexHull(points.length>48?blunt(points):new Float32Array(points));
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
    const stool = name.startsWith('Kitchen_BarStool');
    const split = profile || parts.length || stool || name==='Kitchen_CoffeeSpoons' || name==='Kitchen_MilkThermometer';
    node.traverse(o=>{
      for(let parent=o;parent && parent!==node;parent=parent.parent) if(dynamicRoots.has(parent.name)) return;
      if(!o.isMesh || !o.geometry?.attributes?.position || isShadowMesh(o) || o.userData.liquid_kind ||
         /Rear glass|_Grounds|_Slurry|_Beans|HopperBeans|_Content|_Meniscus|_Coffee$|_Water$|_Milk$|_Liquid$/.test(o.name))return;
      const m=new THREE.Matrix4().multiplyMatrices(toBody,o.matrixWorld), pos=o.geometry.attributes.position;
      const local=[], all=[], stride=Math.max(1,Math.floor(pos.count/650));
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(m);
        all.push(v.x,v.y,v.z);
        if(i%stride===0)local.push(v.x,v.y,v.z);
      }
      for(const x of local)pts.push(x);
      for(const x of outermost(all))whole.push(x);
      if(!split)return;
      if(/(Handle|CappHandle)(_[12])?$/.test(o.name) && name!=='Portafilter'){
        // Short pieces along the loop, which leave the finger hole open. Boxes stuck out
        // of the rounded handles by up to 17 mm, and things came to rest on thin air.
        const loop=new THREE.Box3().setFromArray(all),mid=loop.getCenter(new THREE.Vector3()),span=loop.getSize(new THREE.Vector3());
        const u=span.x>span.z?0:2,wide=span.getComponent(u)/2,tall=span.y/2;
        for(let i=0;i<8;i++){
          const piece=[],middle=(i+.5)*Math.PI/4;
          for(let j=0;j<all.length;j+=3){
            const a=Math.atan2((all[j+1]-mid.y)/tall,(all[j+u]-mid.getComponent(u))/wide);
            if(Math.cos(a-middle)>.84)piece.push(all[j],all[j+1],all[j+2]);
          }
          if(piece.length>=36)convex(outermost(piece));
        }
      } else if(name==='Kitchen_WoodenBowl'){
        // The rim is carved higher on one side than its profile says.
        for(let i=0;i<12;i++){
          const lip=[],a=i*Math.PI/6;
          for(let j=0;j<all.length;j+=3)if(all[j+1]>.042 && Math.hypot(all[j],all[j+2])>.082 && Math.cos(Math.atan2(all[j+2],all[j])-a)>.96)lip.push(all[j],all[j+1],all[j+2]);
          if(lip.length>=12)convex(outermost(lip));
          // Below the rim it bulges up to nine millimetres on that side: it went into the floor by as much.
          const side=[];
          for(let j=0;j<all.length;j+=3){
            const y=all[j+1]*1000,r=y<21?72+18*(y-10.4)/10.6:90+14*(y-21)/27;
            if(y>12 && y<46 && Math.hypot(all[j],all[j+2])*1000>r-7 && Math.cos(Math.atan2(all[j+2],all[j])-a)>.96)side.push(all[j],all[j+1],all[j+2]);
          }
          if(side.length>=12)convex(outermost(side));
        }
      } else if(stool){
        // The seat, each leg where it meets the floor, and the footrest, with open air between.
        const seat=[],feet=[];
        for(let j=0;j<all.length;j+=3){
          if(all[j+1]>.6)seat.push(all[j],all[j+1],all[j+2]);
          if(all[j+1]<.02)feet.push(Math.atan2(all[j+2],all[j]));
        }
        convex(outermost(seat));
        for(let i=0;i<4;i++){
          const first=feet[0]+i*Math.PI/2,near=feet.map(a=>Math.atan2(Math.sin(a-first),Math.cos(a-first))).filter(a=>Math.abs(a)<.5);
          if(!near.length)continue;
          const along=first+(Math.min(...near)+Math.max(...near))/2,leg=[];
          for(let j=0;j<all.length;j+=3)if(all[j+1]<.62 && Math.cos(Math.atan2(all[j+2],all[j])-along)>.988)leg.push(all[j],all[j+1],all[j+2]);
          if(leg.length>=12)convex(outermost(leg));
        }
        for(let i=0;i<12;i++){
          const rail=[],a=i*Math.PI/6;
          for(let j=0;j<all.length;j+=3)if(all[j+1]>.12 && all[j+1]<.26 && Math.hypot(all[j],all[j+2])>.19 && Math.cos(Math.atan2(all[j+2],all[j])-a)>.96)rail.push(all[j],all[j+1],all[j+2]);
          if(rail.length>=12)convex(outermost(rail));
        }
      } else if(/Esp_(GroupBell|GroupMount|GroupTopNut|SteamWand|WaterWand)|Grinder_(Chute$|WalnutDial|HopperKnob)|Pf_(Ear|Spout|Neck|Handle|EndCap)|KnockBox_Bar|CappSaucer|_HandleMount|_Gooseneck|_Spout$|_Pump|Sugar_Lid|Cinnamon_Lid|_Label|Therm_(Probe|Bezel)|Spoon/.test(o.name)){
        convex(outermost(all),o.name.endsWith('HopperKnob')?o.name:null);
      }
    });
    if(pts.length<12)return null;
    const outline=outermost(whole);
    for(const x of outline)pts.push(x);
    const envelope=RAPIER.ColliderDesc.convexHull(blunt(outline));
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
    // Corners of the collision shape, for level(): where it dips below a worktop.
    const corners=[];
    for(const {desc} of parts){
      const c=desc.translation,shape=desc.shape;
      if(shape.vertices)for(let i=0;i<shape.vertices.length;i+=3)corners.push(shape.vertices[i]+c.x,shape.vertices[i+1]+c.y,shape.vertices[i+2]+c.z);
      else if(shape.halfExtents)for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])corners.push(c.x+x*shape.halfExtents.x,c.y+y*shape.halfExtents.y,c.z+z*shape.halfExtents.z);
    }
    return {parts,envelope:envelope.shape,skin:new Float32Array(outermost(corners)),base,minY,radius:r,upright,pts:new Float32Array(pts)};
  }

  // Add the contents independently, retaining the shell's inertia tensor.
  // Keep the fill centred in local XZ. Its height follows the liquid level.
  const coffeeBins={BeanJar:.065,Grinder:.31,Portafilter:.006,DosingCup:.023,
    V60_Dripper:.03,FrenchPress:.016,MokaPot_Funnel:-.012};
  function updateMass(e){
    const fill=FILL_MASS[e.name], level=fill?k.fx.liquid.getFill(fill[0]):0;
    const liquid=fill?level*fill[1]:0;
    const coffee=e.name in coffeeBins?k.fx.grind.coffeeKg(e.name):EXTRA.get(e.name)?.load?.()??0;
    const kg=liquid+coffee;
    if(Math.abs(e.load-kg)<.00001)return;
    e.load=kg;
    e.mass=e.dry+kg;
    const h=fill?level*fill[3]:.05;
    const y=kg>0?((fill?liquid*(fill[2]+h*.5):0)+coffee*(coffeeBins[e.name]||EXTRA.get(e.name)?.rise||0))/kg:0;
    const radius=fill?Math.sqrt(fill[1]/(1000*Math.PI*fill[3])):.04;
    const side=kg*(3*radius*radius+h*h)/12;
    e.body.setAdditionalMassProperties(kg,{x:0,y,z:0},{x:side+e.stout.x,y:kg*radius*radius*.5+e.stout.y,z:side+e.stout.z},IDENTITY,false);
    e.body.recomputeMassPropertiesFromColliders();
  }
  function add(name, kind) {
    const node = k.nodes[name];
    if (!node) return;
    const matName = kind === 'prop' ? PROP_MATERIAL[name] : TOOL_MATERIAL[name] ?? EXTRA.get(name)?.mat;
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
    const dry=DRY_MASS[familyOf(name)]??EXTRA.get(name)?.mass??Math.max(.01,raw);
    if(raw>0)for(const {collider} of parts)collider.setMass(collider.mass()*dry/raw);
    body.recomputeMassPropertiesFromColliders();
    const e = {
      ...model, name, node, body, collider:parts[0].collider, kind, matName, mat,
      dry,mass:dry,load:0,stout:new THREE.Vector3(),resting:false,
      mode: kind === 'prop' && !onTray ? 'rest' : 'follow', onTray,
      home: { parent: node.parent, pos: node.position.clone(), quat: node.quaternion.clone(), visible: node.visible },
      shadows: [], guided: false, supports: [], broken: false, lastHit: 0, moved: false, settleSent: true,
      prevVel: new THREE.Vector3(), lastPos:v.clone(), lastQuat:q.clone(), moving:false,
      ipT: new THREE.Vector3(), ipR: new THREE.Quaternion(), ipOk: false, hand: null, heldTick: 0,
      still:0, stillAt:new THREE.Vector3(), stillQ:new THREE.Quaternion(), near:0, nearAt:new THREE.Vector3(), nearQ:new THREE.Quaternion(),
    };
    node.traverse((o) => { if (o !== node && isShadowMesh(o)) e.shadows.push(o); });
    const sib = k.nodes[`${name}_ContactShadow`];
    if (sib) e.shadows.push(sib);
    entries.set(name, e);
    for(const {collider} of parts)byCollider.set(collider.handle,e);
    // A spoon has a hundred times less inertia about its length than across it, and the solver
    // spins it wildly. Give the thin axes a third of the largest.
    const inertia=body.principalInertia(),frame=new THREE.Quaternion().copy(body.principalInertiaLocalFrame()),most=Math.max(inertia.x,inertia.y,inertia.z);
    for(const a of ['x','y','z']){
      const lack=.3*most-inertia[a];if(lack<=0)continue;
      const axis=new THREE.Vector3();axis[a]=1;axis.applyQuaternion(frame);
      e.stout.x+=lack*axis.x*axis.x;e.stout.y+=lack*axis.y*axis.y;e.stout.z+=lack*axis.z*axis.z;
    }
    e.load=-1;updateMass(e);
  }
  for (const name of PROP_NAMES) add(name, 'prop');
  for (const name of Object.keys(TOOL_MATERIAL)) add(name, 'tool');
  for (const name of EXTRA.keys()) add(name, 'tool');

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
  const spared=new Map();             // collider of an ice cube -> the vessel it has just come out of
  const hooks = {
    filterContactPair(c1, c2) {
      const a=byCollider.get(c1), b=byCollider.get(c2);
      if(spared.size){
        const s=spared.get(c1)??spared.get(c2);
        if(s&&(s.from===a||s.from===b))return s.until>tick?null:RAPIER.SolverFlags.COMPUTE_IMPULSE;
      }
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
      (/^(BeanJar|MilkBottle|WaterCarafe|SyrupCaramel|SyrupVanilla|Mug|Cup|DosingCup|Portafilter)$/.test(e.name) ||
       !!EXTRA.get(e.name)?.push);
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
  // Whether a shape really overlaps something. The quick test can be wrong for small solids,
  // so what it finds is also asked for its depth.
  function overlaps(shape,at,rot,e,filter){
    let found=false;
    world.intersectionsWithShape(at,rot,shape,c=>{
      const depth=c.shape.type===RAPIER.ShapeType.TriMesh?-1:c.contactShape(shape,at,rot,0)?.distance??0;
      found=depth<-1e-5;
      return !found;
    },undefined,undefined,undefined,e.body,filter);
    return found;
  }
  function clearAt(e,pos,rot,filter){
    for(const {child,offset,rotation} of e.members || assembly(e)){
      mountAt.copy(offset).applyQuaternion(rot).add(pos);
      mountQ.multiplyQuaternions(rot,rotation);
      for(const part of child.parts){
        if(part.lid && !k.nodes[part.lid]?.visible)continue;
        partAt.copy(part.offset).applyQuaternion(mountQ).add(mountAt);
        if(overlaps(part.probe??part.collider.shape,partAt,mountQ,e,filter))return false;
      }
    }
    return true;
  }
  // Whether what is in hand (with everything mounted on it) would fit in a pose.
  const fits=(name,pos,rot)=>{const e=entries.get(name);return !e||clearAt(e,pos,rot,obstacles(e));};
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
        const touching=[],shape=part.probe??part.collider.shape;
        partAt.y-=.0015;
        world.intersectionsWithShape(partAt,rot,shape,c=>{touching.push(c);return true;},
          undefined,undefined,undefined,e.body,filter);
        partAt.y+=.0015;
        for(const collider of touching){
          const contact=collider.contactShape(shape,partAt,rot,.0016);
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
    if(!rotation && EXTRA.get(name)?.lay)rot.setFromEuler(nesting?new THREE.Euler():new THREE.Euler(-Math.PI/2,0,Math.PI/2));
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
      const h=world.castShape(partAt,rot,DOWN,part.probe??part.collider.shape,0,lift+.006,true,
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
    e.mode = 'dynamic'; e.near = 0;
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
  const HAND = { vmax: 5, vtouch: 1.5, fmax: 90, wmax: 14, kp: 30, kr: 24, krTouch: 8, soft: 1, softTouch: .5, spinTouch: .25, fTouch: 6, press: .05, snap: .6 };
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
      e.hand = { pos: pos.clone(), quat: quat.clone(), vel: new THREE.Vector3(), spin: new THREE.Vector3(), push: new THREE.Vector3(),
        at: pos.clone(), turn: quat.clone(), best: 9, calm: 0, t: performance.now() };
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
  // While it is lit the torch goes where it is aimed and pushes nothing: the solids of the vessels
  // are coarser than what is seen, and it got stuck in the air in front of them.
  function ghost(name,on){
    const e=entries.get(name);if(!e||!!e.ghost===on)return;
    if(!on&&e.mode==='hand'){
      e.node.getWorldPosition(cp);e.node.getWorldQuaternion(cq);
      if(!clearAt(e,cp,cq,obstacles(e)))return;        // still among them: solid again when it is out
    }
    e.ghost=on;for(const p of e.parts)p.collider.setCollisionGroups(on?0:0xffffffff);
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
    // Pressed against something with the hand at rest: once it gets no closer it stays put.
    const h = e.hand;
    if (!touch || h.pos.distanceToSquared(h.at) > 1.6e-5 || Math.abs(h.quat.dot(h.turn)) < .99995) {
      h.calm = 0; h.best = 9; h.at.copy(h.pos); h.turn.copy(h.quat);   // the hand moved
    } else if (want.length() < h.best - .001) { h.best = want.length(); h.calm = 0; }
    else if (++h.calm > 12) {
      e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); e.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }
    // In contact, a hand moves slowly: no flick when it slips past an obstacle. It
    // still pushes with at least fTouch newtons, however light the thing it holds.
    want.multiplyScalar(HAND.kp).add(e.hand.vel).clampLength(0, touch ? HAND.vtouch : HAND.vmax);
    // Against something that will not move it rests with a light press and slides along it.
    // Driving into it every step, with the engine pushing back, made it tremble.
    if (touch) for (let i = 0; i < 3; i++) for (const n of e.walls) {
      const into = want.dot(n);
      if (into < -HAND.press) want.addScaledVector(n, -into - HAND.press);
    }
    // Wedged between two faces it would swing from one to the other: ease the push.
    if (touch) want.copy(e.hand.push.lerp(want, .2)); else e.hand.push.copy(lv);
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
    e.walls = [];   // normals, towards e, of the contacts that will not give way
    for (const p of e.parts) {
      if (!p.collider.isEnabled()) continue;
      world.contactPairsWith(p.collider, (c2) => {
        const o = byCollider.get(c2.handle);
        if (!o || o === e) return;
        world.contactPair(p.collider, c2, (m, flipped) => {
          if (m.numContacts() < 1) return;
          contact = true;
          const push = o !== 'static' && canBePushed(o);
          if (!push && o.mode !== 'dynamic') e.walls.push(new THREE.Vector3().copy(m.normal()).multiplyScalar(flipped ? 1 : -1));
          if (o === 'static') return;
          o.handTick = tick;
          if (push) touched.add(o);
        });
      });
    }
    e.lastTouch = contact ? 6 : Math.max(0, (e.lastTouch || 0) - 1);   // round a corner it loses contact for a step or two
    e.handTouch = e.lastTouch > 0;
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
  // Every loose prop back where it started. What broke stays broken. The tools are the game's to put back.
  function reset() {
    for (const e of entries.values()) if (e.kind === 'prop' && !e.broken) putHome(e);
    ignore.clear();
    for (const pair of initialOverlaps) ignore.add(pair);
    initialSupports();
  }

  /* ---- Impacts and breaking --------------------------------------------------- */
  // Fragments are ordinary dynamic bodies colliding with the kitchen and tools.
  // A separate collision group avoids a contact storm inside the unseparated shell.
  const STOP={x:0,y:0,z:0}, pinned=new Set();
  function unpin(dt) {
    for (const e of entries.values()) {
      if (!(e.mode === 'hand' || (e.mode === 'dynamic' && !e.body.isSleeping()) || (e.mode === 'follow' && e.moving && !e.guided))) continue;
      const c = e.body.translation(), lv = e.body.linvel(), reach = e.radius + .06 + 3 * dt * Math.hypot(lv.x, lv.y, lv.z);
      for (const f of pinned) {
        const t = f.body.translation();
        if (Math.hypot(t.x - c.x, t.y - c.y, t.z - c.z) > reach + f.radius) continue;
        f.pinned = false; pinned.delete(f);
        f.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      }
    }
  }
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
    // Everything here that a blow can break, for its pieces to be cut beforehand.
    breakables(){
      return [...entries.values()].filter(e=>e.mat.breaks && ['glass','ceramic','pottery'].includes(e.matName))
        .map(e=>({object:e.node,glass:e.matName==='glass'}))
        .concat(k.nodes.Kitchen_Grinder_HopperGlass ? {object:k.nodes.Kitchen_Grinder_HopperGlass,glass:true} : []);
    },
    // The outline of a piece: its furthest points all around, as a ready convex mesh.
    hull(mesh){
      const around=outermost(mesh.geometry.attributes.position.array,SPARSE);
      const desc=RAPIER.ColliderDesc.convexHull(new Float32Array(around));
      if(!desc)return null;
      const c=world.createCollider(desc.setSensor(true));
      c.clearShapeCache();                 // ask the engine for the hull it made, not for the points
      const shape=c.shape;
      const out={vertices:shape.vertices.slice(),indices:shape.indices?.slice()};
      world.removeCollider(c,false);
      return out.indices?.length?out:null;
    },
    fragment(mesh,velocity,spin,glass,hull){
      const attr=mesh.geometry.attributes.position;
      const half=mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5);
      const outline=hull?.vertices ?? new Float32Array(outermost(attr.array,SPARSE));
      const shape=(hull && RAPIER.ColliderDesc.convexMesh(hull.vertices,hull.indices)) ||
        RAPIER.ColliderDesc.convexHull(outline) ||
        RAPIER.ColliderDesc.cuboid(Math.max(.001,half.x),Math.max(.001,half.y),Math.max(.001,half.z));
      const p=mesh.position;
      const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(mesh.quaternion)
        .setLinvel(velocity.x,velocity.y,velocity.z).setAngvel(spin)
        .setLinearDamping(.26).setAngularDamping(1.65).setCcdEnabled(true));
      world.createCollider(shape.setDensity(glass?2200:1750).setFriction(glass?.54:.76)
        .setRestitution(glass?.29:.14).setCollisionGroups(0x00020001),body);
      let quiet=0,still=0,busy=0,turns=0,nap=0;
      const spot=new THREE.Vector3(),way=new THREE.Quaternion(),home=new THREE.Vector3(Infinity,0,0);
      const rec={body,t:new THREE.Vector3(),r:new THREE.Quaternion(),ok:false,
        skin:outline,radius:half.length(),comY:p.y,pinned:false};
      frags.add(rec);
      return {awake:()=>!rec.pinned&&!body.isSleeping(),sync(dt){
        const bt=body.translation(),br=body.rotation();
        mesh.position.set(bt.x,bt.y,bt.z);mesh.quaternion.set(br.x,br.y,br.z,br.w);
        if(rec.ok && !body.isSleeping()){mesh.position.lerpVectors(rec.t,mesh.position,alpha);mesh.quaternion.slerpQuaternions(rec.r,nowR.copy(mesh.quaternion),alpha);}
        if(rec.pinned)return;
        // They doze off for an instant between two pushes: only a real rest counts as one.
        if(body.isSleeping()){nap+=dt;if(nap>1){busy=turns=0;home.setX(Infinity);}return;}
        nap=0;
        const v=body.linvel(),w=body.angvel();
        quiet=Math.hypot(v.x,v.y,v.z)<.024 && Math.hypot(w.x,w.y,w.z)<.78 ? quiet+dt : 0;
        // A piece balancing on two corners trembles in place without ever slowing down.
        if(spot.distanceToSquared(bt)>4e-6||Math.abs(way.dot(nowR.set(br.x,br.y,br.z,br.w)))<.9998){
          spot.copy(bt);way.copy(nowR);still=0;
        }else still+=dt;
        if(quiet>.32||still>.6)body.sleep();
        // Pieces caught inside or under a tool are pushed back and forth for ever. One that
        // has been awake for four seconds without getting anywhere is pinned where it is,
        // until something comes near it (see unpin).
        busy+=dt;
        if(busy>2){
          busy=0;
          if(home.distanceToSquared(bt)<.0036&&++turns>1){body.setBodyType(RAPIER.RigidBodyType.Fixed,false);rec.pinned=true;pinned.add(rec);return;}
          home.copy(bt);
        }
        // Squeezed through the floor or a wall by something heavy: back inside.
        if(bt.y<room.min.y-.03||bt.x<room.min.x||bt.x>room.max.x||bt.z<room.min.z||bt.z>room.max.z){
          body.setTranslation({x:THREE.MathUtils.clamp(bt.x,room.min.x+.05,room.max.x-.05),
            y:Math.max(bt.y,room.min.y+.03),z:THREE.MathUtils.clamp(bt.z,room.min.z+.05,room.max.z-.05)},true);
          body.setLinvel(STOP,true);rec.comY=room.min.y+.03;
        }
      },dispose(){frags.delete(rec);pinned.delete(rec);world.removeRigidBody(body);}};
    },
  };
  /* ---- Loose ice (fx/ice.js) ------------------------------------------------------ */
  // A cube, or a piece of a broken one: a small slippery body that runs into the kitchen and what
  // stands in it. `points`: the corners of a piece one metre wide; without them it is a cube with
  // round edges. `from`: the vessel it falls out of, which it does not touch at first.
  // Never put one to sleep by hand: body.sleep() only flags it, and while a neighbour still moves the
  // engine goes on pulling it down and no longer holds it up. In a heap the quiet cubes sank through
  // the floor, level() pulled them out by up to 3 cm, and so on for ever: it trembled. The engine puts
  // a heap to sleep as one, when all of it has stopped.
  const LAG = .0006;                  // metres a cube melts before its body follows
  function ice({ position, quaternion, side, velocity, spin, points = null, from = null }) {
    const sized = (w) => points ? new Float32Array(points.map((x) => x * w)) : null;
    const shaped = (w) => points ? RAPIER.ColliderDesc.convexHull(sized(w)) ?? RAPIER.ColliderDesc.ball(w * .2) : RAPIER.ColliderDesc.roundCuboid(w * .39, w * .39, w * .39, w * .1);
    const corners = (w) => { if (points) return sized(w); const h = w * .47, out = []; for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) out.push(x, y, z); return new Float32Array(out); };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(position.x, position.y, position.z).setRotation(quaternion)
      .setLinvel(velocity.x, velocity.y, velocity.z).setAngvel(spin).setLinearDamping(.3).setAngularDamping(.9).setCcdEnabled(true).setAdditionalSolverIterations(points ? 0 : 4));
    let collider = null, width = side, built = 0;
    const rec = { body, t: new THREE.Vector3(), r: new THREE.Quaternion(), ok: false, skin: null, radius: 0, comY: position.y, pinned: false,
      ice: true, before: new THREE.Vector3(), blow: 0 };
    function build(w) {
      if (collider) { spared.delete(collider.handle); world.removeCollider(collider, true); }
      width = built = w; rec.skin = corners(w); rec.radius = w * .87;
      collider = world.createCollider(shaped(w).setDensity(points ? 917 : 860).setFriction(.13).setRestitution(.2).setCollisionGroups(points ? 0x00080001 : 0x00040005)
        .setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS), body);
    }
    // It is drawn lower than its body by what has melted since that was made: it lies on what it lay on.
    function sunk(q) {
      if (built === width) return 0;
      let low = 0;
      for (let i = 0; i < rec.skin.length; i += 3) low = Math.min(low, v.fromArray(rec.skin, i).applyQuaternion(q).y);
      return -low * (1 - width / built);
    }
    // It is `w` wide now. A new body wakes the whole heap and nudges it, so it is made only now and
    // then, and those the first one wakes take their turn with it; a piece, which holds up no other
    // ice, waits until something wakes it.
    function melt(w) {
      width = w;
      const quiet = body.isSleeping();
      if (points ? quiet || built - w < built * .07 : built - w < (quiet ? LAG : LAG / 3)) return;
      const t = body.translation(), down = sunk(nowR.copy(body.rotation()));
      body.setTranslation({ x: t.x, y: t.y - down, z: t.z }, true); rec.t.y -= down; rec.comY -= down;
      build(w);
    }
    build(side);
    if (from && entries.has(from)) spared.set(collider.handle, { from: entries.get(from), until: tick + 14 });
    frags.add(rec);
    return { body,
      get still() { const v = body.linvel(); return v.x * v.x + v.y * v.y + v.z * v.z < 1e-4; },
      melt,
      // Where it is now, between the last two steps. Returns the speed of the hardest blow since it was asked, in m/s.
      read(pos, quat) {
        const t = body.translation(), r = body.rotation();
        pos.set(t.x, t.y, t.z); quat.set(r.x, r.y, r.z, r.w);
        if (body.isSleeping()) rec.ok = false;
        if (rec.ok) { pos.lerpVectors(rec.t, pos, alpha); quat.slerpQuaternions(rec.r, nowR.copy(quat), alpha); }
        pos.y -= sunk(quat);
        if (t.y < room.min.y - .03 || t.x < room.min.x || t.x > room.max.x || t.z < room.min.z || t.z > room.max.z) {
          body.setTranslation({ x: THREE.MathUtils.clamp(t.x, room.min.x + .05, room.max.x - .05), y: Math.max(t.y, room.min.y + .03), z: THREE.MathUtils.clamp(t.z, room.min.z + .05, room.max.z - .05) }, true);
          body.setLinvel(STOP, true); rec.comY = room.min.y + .03;
        }
        const blow = rec.blow; rec.blow = 0; return blow;
      },
      velocity: (out) => out.copy(body.linvel()), spin: (out) => out.copy(body.angvel()),
      dispose() { spared.delete(collider.handle); frags.delete(rec); world.removeRigidBody(body); } };
  }
  // The inside of a vessel of the counter: its floor and its radius at each height, metres.
  function hollow(name) {
    const profile = SHELLS[familyOf(name)];
    if (!profile || !entries.has(name)) return null;
    const [bottom, floor, r, ...levels] = profile, rows = [[bottom + floor, r]];
    for (let i = 0; i < levels.length; i += 2) rows.push([levels[i], levels[i + 1]]);
    return { base: (bottom + floor) / 1000, radius(y) {
      let i = 1; while (i < rows.length - 1 && rows[i][0] < y * 1000) i++;
      const [y0, r0] = rows[i - 1], [y1, r1] = rows[i];
      return (r0 + (r1 - r0) * THREE.MathUtils.clamp((y * 1000 - y0) / (y1 - y0), 0, 1) - 3.6) / 1000;
    } };
  }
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
    onBreak?.(e.name, { point, speed, material: e.matName, kind: e.kind, velocity: e.prevVel.clone() });
  }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), n = new THREE.Vector3();
  // Burnt away: nothing is left of it but what it held.
  function burnUp(e) {
    if (e.broken) return;
    breakLog.push(`${e.name}: burnt`); if (breakLog.length > 24) breakLog.shift();
    for (const child of entries.values()) if (child.node.parent === e.node && !child.broken) release(child.name, e.prevVel);
    const point = e.node.getWorldPosition(new THREE.Vector3());
    e.broken = true; e.mode = 'off';
    e.body.setEnabled(false); e.node.visible = false;
    for (const o of entries.values()) if (o.mode === 'dynamic') o.body.wakeUp();
    k.fx?.shatter?.({ object: e.node, name: e.name, point, speed: 0, material: 'paper', velocity: e.prevVel.clone() });
    onBreak?.(e.name, { point, speed: 0, material: 'paper', kind: e.kind, burnt: true, velocity: e.prevVel.clone() });
  }
  function breakHopper(me,at,axis,speed){
    const glass=k.nodes.Kitchen_Grinder_HopperGlass;
    if(!glass?.visible)return;
    k.fx.grind.spill('Grinder_Hopper',me.prevVel);
    k.fx.shatter({object:glass,name:'Grinder_Hopper',point:at,normal:axis,speed,
      material:'glass',velocity:me.prevVel.clone(),physics:fragmentWorld});
    glass.visible=false;
    sound?.shatter('glass');
    onBreak?.('Grinder_Hopper',{point:at,speed,material:'glass',kind:'component'});
  }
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
    if(hopper){breakHopper(me,at,axis,speed);return;}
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

  // A corner coming down fast can be below the worktop for a step before the engine pushes it
  // back. Nothing is ever drawn there: lift it out at once.
  function level(e) {
    const t = e.body.translation(), r = e.body.rotation(), centre = e.body.worldCom();
    // Where its centre was a step ago says which side it came from: a flat one falling fast
    // can have its centre through as well.
    const from = Math.max(centre.y, e.comY ?? -Infinity);
    e.comY = centre.y;
    let lift = 0;
    for (const top of tops) {
      if (from < top.y || t.y - e.radius > top.y || t.x + e.radius < top.x0 || t.x - e.radius > top.x1 || t.z + e.radius < top.z0 || t.z - e.radius > top.z1) continue;
      nowR.set(r.x, r.y, r.z, r.w);
      for (let i = 0; i < e.skin.length; i += 3) {
        v.fromArray(e.skin, i).applyQuaternion(nowR).add(t);
        const deep = top.y - v.y;
        if (deep > lift && deep < .06 && v.x > top.x0 + .002 && v.x < top.x1 - .002 && v.z > top.z0 + .002 && v.z < top.z1 - .002) lift = deep;
      }
    }
    if (lift < .0012) return;
    e.body.setTranslation({ x: t.x, y: t.y + lift - .0004, z: t.z }, false);
    e.comY += lift;
    const lv = e.body.linvel();
    if (lv.y < 0) e.body.setLinvel({ x: lv.x, y: 0, z: lv.z }, false);
  }
  // Still: it has not left a 2.5 mm, 2 degree neighbourhood for a moment. What only rocks in
  // place loses its spin (real things roll with resistance, the engine's do not).
  function calm(e) {
    const t = e.body.translation(), r = e.body.rotation();
    nowR.set(r.x, r.y, r.z, r.w);
    const lv = e.body.linvel(), av = e.body.angvel();
    // Slow rolling, spinning and rocking on the spot run down in a second, not in five. The
    // middle of something tall, like a stool, moves faster for the same rocking.
    if (lv.x * lv.x + lv.y * lv.y + lv.z * lv.z < .03 + .16 * e.radius * e.radius && !e.body.isSleeping()) {
      e.body.setLinvel({ x: lv.x * .975, y: lv.y, z: lv.z * .975 }, false);
      e.body.setAngvel({ x: av.x * .96, y: av.y * .96, z: av.z * .96 }, false);
    }
    // Something heavy lying on several of its parts can tremble for ever, and creep along the
    // floor by it. After more than a second within 4 cm and 5 degrees it counts as stopped:
    // what really rolls turns far more than that, and what really slides goes further.
    if (e.nearAt.distanceToSquared(t) > 1.6e-3 || Math.abs(e.nearQ.dot(nowR)) < .99905) {
      e.nearAt.copy(t); e.nearQ.copy(nowR); e.near = 0;
    } else e.near += STEP;
    const tired = e.near > 1.2;
    if (e.stillAt.distanceToSquared(t) > 6.25e-6 || Math.abs(e.stillQ.dot(nowR)) < .99985) {
      e.stillAt.copy(t); e.stillQ.copy(nowR);
      if (!tired) { e.still = 0; return; }
    }
    e.still += STEP;
    if ((e.still < .15 && !tired) || e.body.isSleeping()) return;
    e.body.setLinvel({ x: lv.x * .9, y: lv.y, z: lv.z * .9 }, false);
    e.body.setAngvel({ x: av.x * .82, y: av.y * .82, z: av.z * .82 }, false);
  }
  // Everything loose that touches it, directly or through others: a bowl and its apples come
  // to rest together. One by one, each waited for the other for ever.
  function pile(e) {
    const group = new Set([e]);
    for (const m of group) for (const p of m.parts) {
      if (!p.collider.isEnabled()) continue;
      world.contactPairsWith(p.collider, (c2) => {
        const o = byCollider.get(c2.handle);
        if (!o || o === 'static' || group.has(o) || (o.mode !== 'dynamic' && o.mode !== 'hand')) return;
        world.contactPair(p.collider, c2, (c) => { if (c.numContacts()) group.add(o); });
      });
    }
    return group;
  }
  // Stopped: hold it where it is until something touches it again.
  function settle(e) {
    const group = pile(e);
    for (const m of group) if (m.mode !== 'dynamic' || m.still < .4) return;
    const under = new Map();
    for (const m of group) {
      const supports = new Set(), filter = obstacles(m);
      let grounded = false;
      for (const { collider } of m.parts) {
        if (!collider.isEnabled()) continue;
        const hit = world.castShape(collider.translation(), collider.rotation(), DOWN, collider.shape,
          0, .0018, true, undefined, undefined, undefined, m.body, filter);
        if (!hit || hit.normal1.y < .15) continue;
        grounded = true;
        const o = byCollider.get(hit.collider.handle);
        if (o && o !== 'static') supports.add(o);
      }
      // Wedged with nothing straight below: give it a second before taking its word for it.
      if ((!grounded && m.still < 1.2) || [...supports].some((o) => o.mode === 'dynamic' && !group.has(o))) return;
      under.set(m, supports);
    }
    for (const [m, supports] of under) {
      // Two that lean on each other: only the lower one holds the other up.
      m.supports = [...supports].filter((o) => !(under.get(o)?.has(m) && o.body.translation().y > m.body.translation().y));
      m.resting = true;
      const t = m.body.translation(), r = m.body.rotation();
      m.node.position.set(t.x, t.y, t.z);
      m.node.quaternion.set(r.x, r.y, r.z, r.w);
      m.lastPos.copy(t); m.lastQuat.copy(r);
      m.mode = m.kind === 'prop' ? 'rest' : 'follow';    // a tool stays put until the game moves it
      m.body.setBodyType(KIN, true);
      m.prevVel.set(0, 0, 0);
      if (!m.settleSent) { m.settleSent = true; onSettle?.(m.name); }
    }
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
  const variableLoads=hulls.filter(e=>FILL_MASS[e.name]||e.name in coffeeBins||EXTRA.get(e.name)?.load);
  const lids=hulls.flatMap(e=>e.parts.filter(p=>p.lid).map(p=>({e,p})));
  let loadTimer=0, acc = 0;
  function step(dt) {
    tick++;
    for (const item of removable) {
      if (item.enabled === item.pile.visible) continue;
      item.enabled = item.pile.visible;
      item.c.setEnabled(item.enabled);
    }
    for (const s of swing) {
      if (s.angle === s.leaf.rotation.y) continue;
      s.angle = s.leaf.rotation.y;
      s.c.setTranslationWrtParent(s.leaf.localToWorld(v.copy(s.centre)));
      s.c.setRotationWrtParent(s.leaf.getWorldQuaternion(q));
    }
    for(const slider of sliders){
      const {panel,c}=slider;
      const width=panel.visible ? panel.scale.x : 0;
      if(width===slider.width)continue;
      slider.width=width;
      c.setEnabled(width>0);
      if(!width)continue;
      panelBounds.setFromObject(panel);
      c.setHalfExtents(panelBounds.getSize(halfPanel).multiplyScalar(.5));
      c.setTranslationWrtParent(panelBounds.getCenter(panelCentre));
    }
    acc = Math.min(acc + Math.max(0, dt), STEP * 4);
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
      // What only stands on another piece (the siphon's lamp) comes off when that one is thrown
      // or falls over.
      if (EXTRA.get(e.name)?.loose) {
        const on = entries.get(e.node.parent?.name);
        if (on?.mode === 'dynamic') {
          const r = on.body.rotation(), up = 1 - 2 * (r.x * r.x + r.z * r.z);
          if (up < .84 || on.prevVel.lengthSq() > 5) {
            const at = e.node.getWorldPosition(new THREE.Vector3()), c = on.body.worldCom(), spin = on.body.angvel();
            const vel = new THREE.Vector3(spin.x, spin.y, spin.z).cross(at.sub(c)).add(on.prevVel);
            release(e.name, vel, spin);
            continue;
          }
        }
      }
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
    if (pinned.size) unpin(dt);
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
        if (f.ice) f.before.copy(f.body.linvel());
      }
      let loose = [...frags].some((f) => !f.pinned && !f.body.isSleeping());
      for (const e of entries.values()) if (e.mode === 'dynamic') { loose = true; sweepBreak(e); }
        else if (e.mode === 'hand') loose = true;
      const fine = loose ? FINE : 1;
      world.timestep = STEP / fine;
      for (let j = 0; j < fine; j++) {
        if (j) for (const e of entries.values()) if (e.mode === 'dynamic' || e.mode === 'hand') e.prevVel.copy(e.body.linvel());
        world.step(events, hooks);
        events.drainCollisionEvents((h1, h2, started) => { if (started) impact(h1, h2); });
      }
      for (const e of entries.values()) if (e.mode === 'dynamic') { level(e); calm(e); }
      for (const f of frags) if (!f.pinned && !f.body.isSleeping()) {
        // Ice: how much a blow changed its speed in this step, less what it bounced back with.
        if (f.ice) { const now = f.body.linvel(); f.blow = Math.max(f.blow, Math.hypot(now.x - f.before.x, now.y - f.before.y - GRAVITY * STEP, now.z - f.before.z) / 1.2); }
        level(f);
      }
      acc -= STEP; n++;
    }
    alpha = Math.min(1, acc / STEP);
    // physics moves the rest
    for (const e of entries.values()) {
      // Lying on its side, it goes on running out. The cinnamon only falls while the jar moves.
      if(e.resting && e.name !== 'Kitchen_CinnamonJar') k.fx.shatter?.tip?.(e.name,dt,v.set(0,0,0));
      if (e.mode === 'hand') { writeHand(e, dt); continue; }
      if (e.mode !== 'dynamic') continue;
      const t = e.body.translation();
      writeNode(e);
      k.fx.shatter?.tip?.(e.name,dt,e.prevVel);
      if (!e.moved) { e.moved = true; hideShadows(e); }
      // Out of the room (it should not happen): back home.
      if (t.y < room.min.y - 1) { putHome(e); onSettle?.(e.name); continue; }
      if (n && e.still > .4) settle(e);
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
    step, follow, hold, place, placement, limitGrip, fits, ghost, releasePoint, release, revive, reset, breakIt: (name) => { const e = entries.get(name); if (e) breakIt(e, e.node.getWorldPosition(new THREE.Vector3()), 9); },
    isProp: (name) => entries.get(name)?.kind === 'prop',
    has: (name) => entries.has(name),
    entry: (name) => entries.get(name),
    putHome: (name) => { const e = entries.get(name); if (e) putHome(e); },
    label: propLabel,
    // For fire.js: every body, what a ray meets first (not what is in the hand), glass that cracks
    // where it stands from the heat, and paper that has burnt away.
    bodies: () => [...entries.values()],
    movers: () => fragmentWorld.movers(),
    ray(from, dir, length, skip) {
      const hit = world.castRayAndGetNormal(new RAPIER.Ray(from, dir), length, true, undefined, undefined, undefined, undefined, (c) => {
        const o = byCollider.get(c.handle);
        return o === 'static' || !!(o && !o.broken && !o.guided && o.name !== skip);
      });
      if (!hit) return null;
      const o = byCollider.get(hit.collider.handle), d = hit.timeOfImpact;
      return { point: { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d }, normal: hit.normal, distance: d, entry: o === 'static' ? null : o };
    },
    burnUp: (name) => { const e = entries.get(name); if (e) burnUp(e); },
    crack(name, point) { const e = entries.get(name); if (name === 'Grinder') breakHopper(e, point, UP, 1.6); else if (e?.mat.breaks) breakIt(e, point, 1.6, UP, 'the heat'); },
    stats: () => ({ props: [...entries.values()].filter((e) => e.kind === 'prop').length, tools: [...entries.values()].filter((e) => e.kind === 'tool').length, staticTris, ignored: ignore.size,
      broken: [...entries.values()].filter((e) => e.broken).map((e) => e.name), breaks: breakLog.slice(),
      awake: [...entries.values()].filter((e) => e.mode === 'dynamic' && !e.body.isSleeping()).map((e) => e.name) }),
    // What a blow can break, and the pieces that come off whole when it does.
    breakables: () => fragmentWorld.breakables(),
    apart: () => new Set([...entries.values()].map((e) => e.node)),
    ice, hollow,
    world,
  };
}

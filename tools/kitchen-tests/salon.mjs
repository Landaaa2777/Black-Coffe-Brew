// Run with Node. Use the exported model and actual customer routing code.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { adaptSalon } from '../../kitchen/fx/salon.js';
import { adaptStoreroom } from '../../kitchen/fx/storeroom.js';
import { createRoutes } from '../../kitchen/idle/customers.js';

const file = name => readFile(new URL('../../models/' + name + '.glb', import.meta.url));
const { scene } = await new GLTFLoader().parseAsync((await file('cafe')).buffer, '');
const find = name => scene.getObjectByName(name);
const box = name => new T.Box3().setFromObject(find(name));
const trim = name => /^(seat|col)_Cafe_T4_\d_\d$/.test(name);
const chairs = scene.children.filter(o => trim(o.name) && o.isMesh)
  .map(o => ({ name: o.name, before: box(o.name) }));
assert.equal(chairs.length, 8);
adaptSalon(scene);
adaptStoreroom(scene);
scene.updateMatrixWorld(true);
const seats = scene.children.filter(o => o.name.startsWith('seat_'));
assert.equal(seats.length, 22);
const sheet = box('Cafe_Mess_2_SheetTable'), corner = box('Cafe_Mess_3_Corner');
const point = new T.Vector3();
// The foot rails and the round seats protrude beyond their simplified
// colliders. Measure the rendered stools on both sides of the bar.
const barCover = box('Cafe_Mess_3_SheetBar');
const stools = find('Cafe_Bar_Chair__LM_Salon');
const barPositions = stools.geometry.attributes.position;
const covered = new T.Box3();
for (let i=0;i<barPositions.count;i++) {
  point.fromBufferAttribute(barPositions,i).applyMatrix4(stools.matrixWorld);
  if (point.x<.5) covered.expandByPoint(point);
}
assert.ok(barCover.containsBox(covered),'Bar cover cuts into the four stools');
assert.ok(barCover.max.x < box('col_Cafe_Stool_2').min.x-.4,'Keep the end stools free');
for (const id of ['col_Cafe_T4_1_0','col_Cafe_T4_1_1'])
  assert.ok(sheet.containsBox(box(id)),'Table cover cuts into '+id);
for (const { name, before } of chairs) {
  const seat = find(name.replace('col_', 'seat_'));
  assert.equal(Boolean(seat), Boolean(find(name)), name + ' has a mismatched anchor');
  const bounds = seat ? box(name) : before;
  // Check drawn triangles, not unused positions left over in a merged batch.
  for (const [kind, triangles] of [['WalnutVeneer', 392], ['SeatFabricOlive', 216]]) {
    const g = find('Cafe_' + kind + '__LM_Salon').geometry;
    const hits = g.index.array.filter(i => bounds.containsPoint(point.fromBufferAttribute(g.attributes.position, i)));
    assert.equal(hits.length / 3, seat ? triangles : 0, name + ' ' + kind);
  }
  if (!seat) continue;
  const center = bounds.getCenter(point);
  assert.ok(Math.hypot(center.x - seat.position.x, center.z - seat.position.z) < 1e-5);
  assert.equal(sheet.containsPoint(seat.position), name.includes('_T4_1_'));
  assert.ok(!corner.intersectsBox(bounds));
}
assert.ok(!corner.intersectsBox(box('col_sideboard')));
const first = box('col_Cafe_T4_0'), second = box('col_Cafe_T4_1');
assert.ok(box('col_Cafe_T4_1_1').min.z - first.max.z >= 1, 'cross aisle');
assert.ok(second.min.x - box('col_bar').max.x >= 1.2, 'bar');
// Include the parts projecting in front of the wall at hip height.
const walnut = find('Cafe_WalnutVeneer__LM_Salon');
const edge = (y,z) => new T.Raycaster(new T.Vector3(4.55,y,z), new T.Vector3(1,0,0), 0, 1)
  .intersectObject(walnut, false)[0].point.x;
const chairBack = box('col_Cafe_T4_0_3');
for (const t of [.02, .5, .98]) {
  const at = b => T.MathUtils.lerp(b.min.z, b.max.z, t);
  assert.ok(edge(.970,at(chairBack)) - chairBack.max.x >= 1, 'chair rail');
  assert.ok(edge(.930,at(second)) - second.max.x >= 1.45, 'window sill');
}
assert.ok(first.min.z - 2 >= 1.4, 'store exit');

// Trace routes every 2 cm against the full, padded furniture. Only the
// customer's own seat is allowed on entering or leaving it, never a table.
const obstacles = scene.children.filter(o => o.name.startsWith('col_'))
  .map(o => ({ name: o.name, bounds: box(o.name).expandByScalar(.2 - 1e-6) }));
// The stool belongs to Beto. The player can cross the door, make the
// turn between the desk and the crates and get to the fuse panel.
const clerk = find('anc_beto');
assert.ok(clerk.userData.seated && box('col_store_stool').containsPoint(clerk.position));
assert.ok(box('col_store_crates').min.x > 5.8 && box('col_store_parcels').min.x > 4.9);
const [left,,right] = find('walk_storedoor').userData.rect;
assert.ok(Math.abs(right-left-.58)<1e-5,'Doorway after player radius');
const shelf = find('Cafe_StoreSteel__LM_Store');
const wood = find('Cafe_KitchenWood__LM_Store');
const facing = new T.Raycaster(new T.Vector3(3.55,.74,1.85), new T.Vector3(0,0,-1));
assert.ok(Math.abs(facing.intersectObject(wood,false)[0].distance-2.52)<.001);
assert.ok(shelf.geometry.attributes.uv1);
for (const b of obstacles.filter(b=>b.name.startsWith('col_store_'))) {
  assert.ok(!b.bounds.intersectsBox(new T.Box3(new T.Vector3(2.96,.1,-.43),new T.Vector3(4.69,.2,1.57))),b.name);
  assert.ok(!b.bounds.intersectsBox(new T.Box3(new T.Vector3(3,.1,-.36),new T.Vector3(6.82,.2,.96))),b.name);
  assert.ok(!b.bounds.intersectsBox(new T.Box3(new T.Vector3(5.7,.1,-2.39),new T.Vector3(6.82,.2,.96))),b.name);
}
const floors = scene.children.filter(o => o.name.startsWith('walk_')).map(o => o.userData.rect);
const xz = o => [o.position.x, o.position.z];
const door = xz(find('anc_door_main')), pass = xz(find('anc_pass'));
let trips = 0;
function verify(routes, start, target, ownSeat) {
  let [x, z] = start;
  for (const [u, v] of routes.path(start, target)) {
    const steps = Math.ceil(Math.hypot(u - x, v - z) / .02);
    for (let i = 1; i <= steps; i++) {
      point.set(x + (u - x) * i / steps, .4, z + (v - z) * i / steps);
      assert.ok(floors.some(([a, b, c, d]) => point.x >= a && point.x <= c && point.z >= -d && point.z <= -b));
      const hit = obstacles.find(o => o.name !== ownSeat && o.bounds.containsPoint(point));
      assert.ok(!hit, start + ' to ' + target + ' crossed ' + hit?.name);
    }
    x = u; z = v;
  }
  assert.deepEqual([x, z], target);
  trips++;
}
function service(stacks = []) {
  const clutter = stacks.map(name => {
    const bounds = box(name).expandByScalar(name.includes('Sheet') ? .32 : .25);
    const { min, max } = bounds;
    obstacles.push({ name, bounds: bounds.clone().expandByScalar(-1e-6) });
    return { minX:min.x, minZ:min.z, maxX:max.x, maxZ:max.z };
  });
  const routes = createRoutes(scene, clutter);
  for (const seat of seats) {
    const at = xz(seat);
    if (clutter.some(r=>at[0]>=r.minX && at[0]<=r.maxX && at[1]>=r.minZ && at[1]<=r.maxZ)) continue;
    const beside = routes.approach(...at);
    const own = seat.name.replace('seat_', 'col_').replace(/(Sofa_[ab])_\d$/, '$1');
    assert.ok(beside && routes.free(...beside), seat.name);
    assert.ok(routes.canSit(seat.position, ...beside), seat.name + ' reachable to sit');
    verify(routes, door, at, own);
    verify(routes, at, door, own);
    for (const dx of [0, -1, .9]) {
      const home = [pass[0] + dx, pass[1]];
      verify(routes, home, beside);
      verify(routes, beside, home);
    }
  }
  obstacles.splice(obstacles.length - stacks.length);
}
function allStates() {
  const temporary = ['1_Boxes','3_Corner','1_SheetA','1_SheetB','2_SheetTable','3_SheetBar']
    .map(s=>'Cafe_Mess_'+s);
  for (let mask=0; mask < (1<<temporary.length); mask++)
    service(temporary.filter((_,i)=>mask & (1<<i)));
}
allStates();
// The grid origin shifts when the street arrives. Read just its walk
// rectangles from the GLB manifest, without loading textures or WebGL.
const vista = await file('vista');
const { nodes } = JSON.parse(vista.subarray(20, 20 + vista.readUInt32LE(12)));
for (const { name, extras } of nodes.filter(o => o.name?.startsWith('walk_'))) {
  const o = new T.Object3D(); o.name = name; o.userData.rect = extras.rect; scene.add(o);
}
allStates();
console.log(`OK: ${seats.length} seats, ${trips} customer and waiter routes before/after street loading.`);

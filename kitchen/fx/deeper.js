/* ==========================================================================
   BLACK COFFEE BREW · A DEEPER KITCHEN
   The model (models/kitchen.glb) is 4 m deep, and with the counter that divides it from
   the dining room there was no way between that counter and the island: its stools closed
   it. The building has a metre and a half of nothing behind the kitchen, so the kitchen
   goes back into it and the dining room keeps every centimetre: all the furniture moves
   BACK metres from the dining room, as one piece and with its baked light, and the floor,
   the ceiling and the walls are cut across and the gap between the halves is filled.

   Whatever has its place in the kitchen written down adds BACK to it. What takes its place
   from the model (most of it) needs nothing. The window and the front stay where they were.
   ========================================================================== */
import * as THREE from 'three';

export const BACK = 0.9;      // m

// Where each sheet of the room is cut (its z in the model), in a strip with even light: the
// counters, the window and the corners keep the shadows that were baked beside them.
const CUTS = {
  Kitchen_Floor: 1.66, Kitchen_Ceiling: 1.6, Kitchen_Wall_Right: 1.66, Kitchen_Baseboard_Right: 1.66,
  Kitchen_Wall_Left_Bottom: 1.6, Kitchen_Baseboard_Left: 1.6, Kitchen_Wall_Left_BackPier: -1.63, Kitchen_Wall_Left_Top: -1.63,
};
const STAYS = /^Kitchen_(Wall_Front|Wall_Left_FrontPier|Baseboard_Front[LR]|Door|Window)$/;

// The sheet in two halves, the one behind `cut` moved back, and the strip between them: the
// pattern of the wood goes on through the strip, its light is that of the line of the cut.
function divide(mesh, cut) {
  mesh.updateWorldMatrix(true, false);
  const from = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, names = Object.keys(from.attributes);
  const world = mesh.matrixWorld, home = world.clone().invert(), out = Object.fromEntries(names.map((n) => [n, []]));
  const size = Object.fromEntries(names.map((n) => [n, from.attributes[n].itemSize]));
  const read = (i) => {
    const v = {};
    for (const n of names) { const a = from.attributes[n]; v[n] = Array.from({ length: size[n] }, (_, c) => a.getComponent(i, c)); }
    v.at = new THREE.Vector3().fromArray(v.position).applyMatrix4(world);
    return v;
  };
  const between = (a, b) => {
    const t = (cut - a.at.z) / (b.at.z - a.at.z), v = { at: a.at.clone().lerp(b.at, t) };
    for (const n of names) v[n] = a[n].map((x, c) => x + (b[n][c] - x) * t);
    return v;
  };
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < from.attributes.position.count; i += 3) {
    const tri = [read(i), read(i + 1), read(i + 2)];
    // How much the picture moves for each metre of depth, in the plane of this triangle.
    e1.subVectors(tri[1].at, tri[0].at); e2.subVectors(tri[2].at, tri[0].at);
    const a = e1.dot(e1), b = e1.dot(e2), c = e2.dot(e2), det = a * c - b * b;
    const s = det > 1e-14 ? (c * e1.z - b * e2.z) / det : 0, t = det > 1e-14 ? (a * e2.z - b * e1.z) / det : 0;
    const slide = size.uv ? [0, 1].map((n) => s * (tri[1].uv[n] - tri[0].uv[n]) + t * (tri[2].uv[n] - tri[0].uv[n])) : null;
    const back = (v) => ({ ...v, at: v.at.clone().setZ(v.at.z - BACK), ...(slide ? { uv: v.uv.map((x, n) => x - slide[n] * BACK) } : {}) });
    const front = [], rear = [], line = [];
    for (let n = 0; n < 3; n += 1) {
      const p = tri[n], q = tri[(n + 1) % 3], ahead = p.at.z >= cut;
      (ahead ? front : rear).push(p);
      if (ahead !== q.at.z >= cut) { const m = between(p, q); front.push(m); rear.push(m); line.push([m, ahead]); }
    }
    const put = (poly) => {
      for (let n = 1; n < poly.length - 1; n += 1) for (const v of [poly[0], poly[n], poly[n + 1]]) {
        const local = v.at.clone().applyMatrix4(home);
        for (const name of names) out[name].push(...(name === 'position' ? local.toArray() : v[name]));
      }
    };
    put(front);
    put(rear.map(back));
    if (line.length === 2) {
      // The edge as the front half goes along it; the strip goes along it the other way.
      const leaves = line.find(([, ahead]) => ahead)[0], enters = line.find(([, ahead]) => !ahead)[0];
      put([enters, leaves, back(leaves), back(enters)]);
    }
  }
  const made = new THREE.BufferGeometry();
  for (const n of names) made.setAttribute(n, new THREE.Float32BufferAttribute(out[n], size[n]));
  mesh.geometry = made;
}

// Before anything else is hung in the scene: what it finds under the kitchen's own root is the kitchen.
export function deepen(kitchen) {
  kitchen.updateMatrixWorld(true);
  const room = kitchen.getObjectByName('Kitchen_Room');
  for (const o of kitchen.children) if (o !== room) o.position.z -= BACK;
  if (!room) return;
  for (const o of room.children) {
    const cut = CUTS[o.name];
    if (cut !== undefined) { o.traverse((m) => { if (m.isMesh) divide(m, cut); }); continue; }
    if (!STAYS.test(o.name)) o.position.z -= BACK;
  }
  // The sliver between the top of the counter under the window and the wall: from the end of the sill to the end of the counter.
  const sliver = kitchen.getObjectByName('Kitchen_BrewBar_L_TopFiller');
  if (sliver) {
    kitchen.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sliver), sill = 0.38, share = (box.max.z - sill) / (box.max.z - box.min.z);
    if (share > 0 && share < 1) { const end = box.max.z - sliver.getWorldPosition(new THREE.Vector3()).z; sliver.scale.z *= share; sliver.position.z += end * (1 - share); }
  }
  kitchen.updateMatrixWorld(true);
}

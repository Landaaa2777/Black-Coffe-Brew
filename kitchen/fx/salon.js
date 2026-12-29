import * as T from 'three';

// Offsets are in metres, on the static batches in cafe.glb. Keep the UVs
// and baked lighting. Fit the wood into the plaster, with the trim in
// front of the rail rather than on the same plane as its varnish.
function fitJoinery(root) {
  const batch = name => root.getObjectByName('Cafe_' + name)?.geometry.attributes.position;
  const wall = batch('ClayPlaster__LM_Salon');
  if (wall) for (let i = 0; i < wall.count; i++) {
    const z = wall.getZ(i), y = wall.getY(i);
    if (wall.getX(i) < 5.199 || Math.abs(Math.abs(z-6.2)-1) > .001) continue;
    wall.setZ(i, z + (z < 6.2 ? -.009 : .009));
    if (Math.abs(y-.95) < .001) wall.setY(i,.942);
    if (Math.abs(y-2.35) < .001) wall.setY(i,2.358);
  }
  const seats = root.children.filter(o=>/^seat_Cafe_T[24]_/.test(o.name));
  const trim = batch('WalnutVeneer__LM_Salon');
  if (trim) for (let i = 0; i < trim.count; i++) {
    const x = trim.getX(i), y = trim.getY(i), z = trim.getZ(i);
    // End the two front legs inside each seat frame. The leg caps and
    // the narrow strip around the cushion used to share the same height.
    if (Math.abs(y-.44)<.0001) {
      for (const s of seats) {
        const dx=x-s.position.x, dz=z-s.position.z, [u,v]=s.userData.face;
        if (Math.abs(dx)>.22 || Math.abs(dz)>.22) continue;
        const front=dx*u-dz*v;
        if (front>.148 && front<.1915) trim.setY(i,.436);
        break;
      }
    }
    // The two long chair rails end against the cross rail at the back.
    if ((x < -4.14 || x > 5.14) && z < 2.01 && z > 1.99 && y > .949 && y < .991)
      trim.setZ(i, z+.05);
    if (x < 5.10 || z < 5.1 || z > 7.3 || y < .89 || y > 2.42) continue;
    const lining = (x > 5.198 && x < 5.206) || x > 5.38;
    if (lining) {
      if (x < 5.21) trim.setX(i,x+.006);
      if (Math.abs(y-.95)<.005) trim.setY(i,y+.006);
      if (Math.abs(y-2.35)<.005) trim.setY(i,y-.006);
    } else {
      if (x < 5.16) trim.setX(i,x-.006);
      if (y < 1) trim.setY(i,y+.005);
    }
  }
}

// The two square tables in cafe.glb keep their original names for regulars,
// films and orders. Seat people across the first and along the second. This
// leaves a through aisle from the bar to the shutters and a clear store exit.
export function adaptSalon(root) {
  const find = name => root.getObjectByName(name);
  const wood = find('Cafe_WalnutVeneer__LM_Salon'), fabric = find('Cafe_SeatFabricOlive__LM_Salon');
  if (!wood || !fabric) return;
  // The opaque backing made both shutters read as a black slab on the
  // terrace. The real slats occlude the view and open on their own hinges.
  find('Cafe_Window_Back')?.removeFromParent();
  fitJoinery(root);
  const chairs = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const id = `Cafe_T4_${row}_${i}`;
      const seat = find('seat_' + id), box = find('col_' + id);
      if (!seat || !box) return;
      const [x, y] = seat.userData.face;
      const keep = row === 0 ? x !== 0 : y !== 0;
      // Tuck the chair 8 cm towards the tabletop. The back, upholstery,
      // seat anchor and solid footprint all move by exactly the same amount.
      const offset = keep ? new T.Vector3(x, 0, -y).multiplyScalar(.08) : null;
      chairs.push({ seat, box, bounds: new T.Box3().setFromObject(box), offset });
    }
  }

  // Blender batches static geometry by material. The chair solids enclose
  // complete, disjoint pieces in these two batches. Keep both original UV
  // channels, including the baked lightmap, without splitting draw calls.
  const point = new T.Vector3();
  for (const { geometry } of [wood, fabric]) {
    const pos = geometry.attributes.position, remove = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i);
      const chair = chairs.find(c => c.bounds.containsPoint(point));
      if (!chair) continue;
      if (!chair.offset) remove[i] = 1;
      else {
        point.add(chair.offset);
        pos.setXYZ(i, point.x, point.y, point.z);
      }
    }
    const index = geometry.index.array, kept = [];
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2];
      if (!remove[a] || !remove[b] || !remove[c]) kept.push(a, b, c);
    }
    geometry.setIndex(kept);
  }
  for (const { seat, box, offset } of chairs) {
    if (offset) { seat.position.add(offset); box.position.add(offset); }
    else { seat.removeFromParent(); box.removeFromParent(); }
  }

  // The first-day cloth is draped over these boxes by idle/world.js.
  // Keep their exported names and dimensions in Y for saved cleanup tasks.
  function fitCover(name, width, depth, shift = 0) {
    const sheet = find(name);
    if (!sheet) return;
    const bounds = new T.Box3().setFromObject(sheet);
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    sheet.scale.set(width / size.x, 1, depth / size.z);
    sheet.position.copy(center).sub(center.multiply(sheet.scale));
    sheet.position.x += shift;
  }
  fitCover('Cafe_Mess_2_SheetTable', 1, 1.90);
  // The four covered stools extend to x = .254, beyond their colliders.
  // Extend just the right end of the sheet, leaving both end stools free.
  fitCover('Cafe_Mess_3_SheetBar', 1.82, 1.94, .085);
  // Leave a strip behind the middle stool even before the boxes are cleared.
  const boxes = find('Cafe_Mess_1_Boxes');
  if (boxes) boxes.position.z -= .55;
  // Stack the loose boxes and bucket against the sideboard, clear of the aisle.
  find('Cafe_Mess_3_Corner')?.position.add(new T.Vector3(.08, 0, -1.5));
}

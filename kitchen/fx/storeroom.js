import * as T from 'three';
import { pocketDoors } from './pocket-doors.js';
import { omit } from './geometry.js';

// The leaf, knob and trim are baked into separate material batches.
export function adaptStoreroom(root, grain) {
  const batch = name => root.getObjectByName('Cafe_' + name);
  const wood = batch('KitchenWood__LM_Store'), knob = batch('Brass__LM_Store');
  const wall = batch('ClayPlaster__LM_Salon'), trim = batch('WalnutVeneer__LM_Salon');
  const base = batch('KitchenWood__LM_Salon'), passage = root.getObjectByName('walk_storedoor');
  if (!wood || !knob || !wall || !trim || !base || !passage) return;
  // The rack posts project 5 mm past the shelf edges. Without this
  // setback the shelf fronts shimmer across every upright.
  const rack = batch('StoreSteel__LM_Store')?.geometry.attributes.position;
  if (rack) for (let i=0; i<rack.count; i++) {
    const x=rack.getX(i), y=rack.getY(i), z=rack.getZ(i);
    if (x<7 || y<.24 || y>2.1) continue;
    rack.setX(i,x+(x<7.3 ? .005 : -.005));
    rack.setZ(i,z+(z<0 ? .005 : -.005));
  }
  omit(wood, (x,y,z) => x>3.52 && x<3.58 && z>1.04 && z<1.84 && y<2.07);
  omit(knob, (x,y,z) => x>3.48 && x<3.55 && z>1.12 && z<1.18 && y>.97 && y<1.03);
  omit(trim, (x,y,z) => x>2.669 && x<3.571 && z>1.829 && z<2.031 && y<2.131);

  // Gain 18 cm towards the sideboard. Recess the plaster behind the
  // lining on all three edges so no visible surfaces share a plane.
  const a = 2.72, b = 3.70, h = 2.08, z = 1.925;
  const p = wall.geometry.attributes.position;
  for (let i = 0; i < p.count; ++i) {
    const x = p.getX(i);
    if (p.getZ(i)<1.849 || p.getZ(i)>2.001) continue;
    if (Math.abs(x-a)<.001) p.setX(i, a-.012);
    else if (Math.abs(x-3.52)<.001) p.setX(i, b+.012);
    else continue;
    if (Math.abs(p.getY(i)-h)<.001) p.setY(i, h+.012);
  }
  for (const mesh of [base,trim]) {
    const pos = mesh.geometry.attributes.position;
    for (let i=0; i<pos.count; ++i) {
      const x = pos.getX(i);
      if (Math.abs(x-3.57)<.005 && pos.getZ(i)>1.999 && pos.getZ(i)<2.051 && pos.getY(i)<1)
        pos.setX(i,x+.18);
    }
  }
  const group = new T.Group();
  group.name = 'Cafe_Storeroom';
  root.add(group);
  const frame = new T.Shape();
  frame.moveTo(a-.05,0);
  frame.lineTo(a,0); frame.lineTo(a,h); frame.lineTo(b,h); frame.lineTo(b,0);
  frame.lineTo(b+.05,0); frame.lineTo(b+.05,h+.055); frame.lineTo(a-.05,h+.055);
  frame.closePath();
  const casing = new T.Mesh(new T.ExtrudeGeometry(frame, {depth:.194, bevelThickness:.003,
    bevelSize:.003, bevelSegments:1}),new T.MeshBasicMaterial({color:0x472c22}));
  casing.position.set(0,.004,z-.097);
  group.add(casing);
  // A pocket door leaves the landing free on both sides, even next to
  // the crates. Starts open so the fuse box is reachable on the first day.
  group.controller = pocketDoors(group,[{a,b,z,dir:1}],{
    height:2.07, inset:0, grain, teal:0x3b5551, oak:grain ? 0xd7b99e : 0x885738, walnut:0x40281c, gold:0xdca553
  });
  group.traverse(o=>{ if (o.material) o.material.userData.warmed=true; });
  passage.userData.rect = [a+.20,-2.7,b-.20,-1.3];
}

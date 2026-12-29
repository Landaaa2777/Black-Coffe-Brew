import * as T from 'three';
import { pocketDoors } from './pocket-doors.js';
import { omit } from './geometry.js';

// Fit the sliding panel inside the original salon partition.
export function adaptStoreroom(root, grain) {
  const batch = name => root.getObjectByName('Cafe_' + name);
  const wall = batch('ClayPlaster__LM_Salon'), trim = batch('WalnutVeneer__LM_Salon');
  const base = batch('KitchenWood__LM_Salon'), passage = root.getObjectByName('walk_storedoor');
  if (!wall || !trim || !base || !passage) return;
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

// One small print for all thirty-five sacks. The original warm and pale
// tints stay on their materials. No separate meshes for labels or seams.
export function finishSacks(scene) {
  const bags = ['StoreBurlap','StoreBurlapPale'].map(name=>scene.getObjectByName('Cafe_'+name+'__LM_Store'));
  if (!bags.every(o=>o?.isMesh)) return;
  const canvas = document.createElement('canvas');
  canvas.width=512; canvas.height=256;
  const g=canvas.getContext('2d');
  g.fillStyle='#fff5e4'; g.fillRect(0,0,512,256);
  g.fillStyle='#204f45';
  for (const x of [70,419]) {
    g.fillRect(x,0,20,256);
    g.fillRect(x-8,0,4,256);
    g.fillRect(x+24,0,4,256);
  }
  g.save();
  g.translate(256,122); g.rotate(.55);
  g.fillStyle='#62382a';
  g.beginPath(); g.ellipse(0,0,39,55,0,0,Math.PI*2); g.fill();
  g.beginPath(); g.moveTo(0,-56); g.bezierCurveTo(-29,0,26,2,0,56);
  g.strokeStyle='#fff5e4'; g.lineWidth=8; g.stroke();
  g.restore();
  g.strokeStyle='#643b24'; g.lineWidth=3;
  g.setLineDash([7,5]);
  for (const y of [28,225]) { g.beginPath(); g.moveTo(0,y); g.lineTo(512,y); g.stroke(); }
  g.fillStyle='#512d1730';
  for (let y=0; y<256; y+=4) g.fillRect(0,y,512,1);
  for (let x=0; x<512; x+=3) g.fillRect(x,0,1,256);
  const jute = new T.CanvasTexture(canvas);
  jute.colorSpace=T.SRGBColorSpace;
  for (const bag of bags) {
    bag.material.map=jute;
    bag.material.needsUpdate=true;
  }
}

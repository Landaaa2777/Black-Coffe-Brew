import * as T from 'three';
import { pocketDoors } from './pocket-doors.js';
import { nudge, omit } from './geometry.js';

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
  // The ends of the partition share a plane with the kitchen's walls.
  for (const s of [-1,1]) nudge(wall,0,s*2.5,s*.003,(x,y,z)=>z>1.849 && z<2.001);
  finishShell(batch('ClayPlaster__LM_Store'));
  const back = batch('StoreBoardInside__LM_Store');
  if (back) for (const [axis,at,by] of [[0,6,.002],[0,6.6,-.002],[1,1,.002],[1,1.8,-.002]]) nudge(back,axis,at,by);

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
  // Half of this wall is lit with the salon and half with the storeroom. A batten covers the joint.
  const batten = new T.Mesh(new T.BoxGeometry(.05,2.6,.016), casing.material);
  batten.position.set(5.2,1.3,1.843);
  group.add(batten);
  // A pocket door leaves the landing free on both sides, even next to
  // the crates. Starts open so the fuse box is reachable on the first day.
  group.controller = pocketDoors(group,[{a,b,z,dir:1}],{
    height:2.07, inset:0, grain, teal:0x3b5551, oak:grain ? 0xd7b99e : 0x885738, walnut:0x40281c, gold:0xdca553
  });
  group.traverse(o=>{ if (o.material) o.material.userData.warmed=true; });
  passage.userData.rect = [a+.20,-2.7,b-.20,-1.3];
}

// The outside of the storeroom. The rim of its ceiling lies in the plane of the east wall and left its own
// shade baked on it. The south end of that wall was baked in the dark, and the light spilled along the corner.
function finishShell(mesh) {
  if (!mesh) return;
  const g = mesh.geometry, p = g.attributes.position, uv = g.attributes.uv1, ix = g.index.array, keep = [];
  for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i],ix[i+1],ix[i+2]];
    const flat = (axis,at) => t.every(j => Math.abs(p.getComponent(j,axis)-at)<.002);
    // Only on the east: on the other sides the rim is all there is between the wall and the roof.
    if (flat(0,7.75) && t.every(j => p.getY(j)>2.59)) continue;
    keep.push(...t);
    if (!uv) continue;
    const up = j => p.getY(j)/3.25;
    if (flat(2,2) && t.every(j => p.getX(j)>7.59)) for (const j of t) uv.setXY(j,.5345,.4144+.1275*up(j));
    // On the north the rim and the end of the wall were baked in the dark too: they take the light of that wall.
    if (flat(2,-3.55) && (t.every(j => p.getY(j)>2.59) || t.every(j => p.getX(j)>7.59))) for (const j of t) uv.setXY(j,.46,.88);
    if (flat(0,7.75)) for (const j of t) {
      if (p.getZ(j)>1.99) uv.setY(j,.5385);
      if (p.getY(j)>3.2) uv.setX(j,.0345);           // the light just under the shade of the rim
    }
  }
  g.setIndex(keep);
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

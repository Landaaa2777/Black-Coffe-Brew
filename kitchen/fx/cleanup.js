import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Permanent IDs in world.js refer to these four piles in order. Keep their
// placement independent of customer seating, including the six sofa slots.
export const debrisSites = [[-2.53,3.15],[-2.42,6.23],[-1.04,8.45],[2.42,8.74]];

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width=width; c.height=height;
  return c.getContext('2d');
}

function coloredMap(g) {
  const texture = new T.CanvasTexture(g.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// Preserve the five original bevelled cartons and their material batches.
// Local face coordinates follow the placements in tools/blender/cafe_build.py.
export function finishCartons(scene) {
  const ink = canvas(512,256);
  ink.fillStyle='#ead2ab'; ink.fillRect(0,0,512,256);
  let seed=247;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<12000;i++) {
    ink.fillStyle=i%2 ? '#6c401922' : '#fffff034';
    ink.fillRect(rnd()*512,rnd()*256,1+rnd()*2,1);
  }
  // Left tile is the lid. On the sides the tape ends just below the fold.
  for(const [x,h] of [[128,256],[384,44]]) {
    ink.fillStyle='#ac834b99'; ink.fillRect(x-17,0,34,h);
    ink.fillStyle='#f7d28f88'; ink.fillRect(x-14,0,3,h);
    ink.fillStyle='#805430aa'; ink.fillRect(x-1,0,2,h);
  }
  ink.strokeStyle='#755435'; ink.lineWidth=2;
  ink.strokeRect(277,132,71,86);
  ink.fillStyle='#f1e6cd'; ink.fillRect(411,58,76,49);
  ink.fillStyle='#65452d';
  for(const x of [300,325]){
    ink.fillRect(x-3,159,6,42);
    ink.beginPath(); ink.moveTo(x,143); ink.lineTo(x-11,163); ink.lineTo(x+11,163); ink.fill();
  }
  ink.fillRect(289,203,47,4);
  for(let x=419;x<477;x+=3) ink.fillRect(x,69,rnd()*2+.4,20);
  ink.fillRect(419,94,31,2);
  const paper=coloredMap(ink);
  function wrap(name,cartons) {
    const box=scene.getObjectByName(name);
    if (!box?.isMesh || !['MessCardboard','StoreCardboard__LM_Store'].includes(box.material.name)) return;
    const {position:p,normal:n,uv}=box.geometry.attributes;
    for (let i=0; i<p.count; i++) {
      for(const [cx,cz,w,d,base,h,deg] of cartons) {
        const x=p.getX(i)-cx,z=p.getZ(i)-cz,y=p.getY(i)-base;
        const a=deg*Math.PI/180, s=Math.sin(a), c=Math.cos(a);
        const u=(x*c-z*s)/w+.5, v=(x*s+z*c)/d+.5;
        if (y<-.001 || y>h+.001 || u<-.001 || u>1.001 || v<-.001 || v>1.001) continue;
        // The top and bottom of stacked cartons occupy the same height.
        if (y>h-.001 && n.getY(i)<0) continue;
        const face=n.getX(i)*s+n.getZ(i)*c;
        const t=Math.abs(face)>.7 ? (face>0?u:1-u) : (n.getX(i)>0?1-v:v);
        if (Math.abs(n.getY(i))>.7) uv.setXY(i,.004+.492*u,.01+.98*v);
        else uv.setXY(i,.504+.492*t,.01+.98*y/h);
        break;
      }
    }
    uv.needsUpdate=true;
    box.material.map=paper;
    box.material.needsUpdate=true;
  }
  wrap('Cafe_Mess_1_Boxes',[[-.2,4.35,.6,.5,0,.42,14],[-.2,4.35,.44,.4,.42,.36,-9],[.45,4.275,.5,.45,0,.36,-20]]);
  wrap('Cafe_Mess_3_Corner_1',[[4.625,4.6,.65,.6,0,.5,6],[4.65,4.625,.5,.45,.5,.4,-12]]);
  const parcels = [[5.43,1.5,.45,.4,0,.30,0],[5.43,1.5,.30,.4,.30,.24,0]];
  for (let k=0; k<3; k++) for (let i=0; i<7; i++) {
    if ((k+i)%3===0) parcels.push([7.33,[1.25,.6,-.1,-.75,-1.4,-2,-2.55][i],.38,.4,.28+.6*k,.26+.1*((k+i)%2),0]);
  }
  wrap('Cafe_StoreCardboard__LM_Store',parcels);
  // The exported bucket was a solid, capped cylinder. Turn the lip back
  // into the interior and keep it in a single draw with its wire handle.
  const bucket=scene.getObjectByName('Cafe_Mess_3_Corner_2');
  if (bucket?.material?.name==='MessBucket') {
    const profile=[[0,0],[.16,0],[.19,.29],[.194,.298],[.19,.305],[.18,.30],[.152,.015],[0,.015]];
    const body=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24);
    const wire=new T.TorusGeometry(.19,.006,6,24,Math.PI).rotateX(.93).translate(0,.27,0);
    bucket.geometry=mergeGeometries([body,wire]).translate(4,0,4.4);
  }
}

// One ground decal and one opaque batch per interaction. The bottom of
// each rotated piece rests on the parquet, not on the centre of its box.
export function debris(kind) {
  const group = new T.Group(), parts = [], g = canvas(192,192);
  const [x,z] = debrisSites[kind];
  group.position.set(x,0,z);
  let seed = 17+kind*101;
  const random = () => (seed = seed*16807%2147483647)/2147483647;
  const size = 1.24;
  g.translate(96,96);
  g.scale(192/size,192/size);
  function stain(x,z,w,d,angle,color) {
    g.save();
    g.translate(x,z); g.rotate(-angle); g.scale(w,d);
    const b = g.createRadialGradient(0,0,.14,0,0,1);
    b.addColorStop(0,color); b.addColorStop(1,'rgba(78,56,34,0)');
    g.fillStyle=b; g.fillRect(-1,-1,2,2); g.restore();
  }
  for (let i=0;i<48;i++) {
    const a=random()*Math.PI*2, r=random()*.4;
    stain(r*Math.cos(a),r*Math.sin(a),.055+random()*.14,.04+random()*.1,a,'rgba(196,176,143,.22)');
  }
  function put(geo,color,x,z,angle) {
    geo.computeBoundingBox();
    const bounds = geo.boundingBox, w=bounds.max.x-bounds.min.x, d=bounds.max.z-bounds.min.z;
    stain(x,z,w*.66+.025,d*.68+.024,angle,'rgba(29,15,6,.76)');
    geo.rotateY(angle).translate(x,.001-bounds.min.y,z);
    const tint = new T.Color(color), p = geo.attributes.position;
    const colors = new T.BufferAttribute(new Float32Array(3*p.count),3);
    for(let i=0;i<p.count;i++) colors.setXYZ(i,tint.r,tint.g,tint.b);
    geo.setAttribute('color',colors);
    parts.push(geo);
  }
  const plank = (w,h,d,...args) => put(new T.BoxGeometry(w,h,d),...args);
  if (kind===1) {
    // A seat, a back rail, two slats and broken legs.
    plank(.33,.046,.33,0x5a381f,-.13,-.04,.24);
    plank(.35,.055,.076,0x462918,.04,.26,.08);
    plank(.36,.04,.04,0x744a2a,.18,-.05,1.33);
    plank(.31,.04,.04,0x54331c,.31,-.02,1.7);
    plank(.21,.036,.04,0x986a41,-.38,.04,1.49);
    plank(.18,.036,.04,0x774727,.02,-.31,.55);
  } else if (kind===2) {
    plank(.84,.026,.104,0x906644,0,0,.46);
    plank(.61,.022,.095,0x69503a,.08,.19,.29);
    plank(.38,.03,.075,0xb08056,-.17,-.15,.72);
    plank(.15,.016,.03,0x7d5836,-.34,.33,-.24);
  } else {
    const cup = kind===3;
    if (cup) {
      // A chipped cup on its side with a broken arc of handle.
      put(new T.CylinderGeometry(.058,.044,.11,16,1,true,.56,5.45).rotateX(1.45),0xece1ce,0,0,.37);
      put(new T.TorusGeometry(.034,.008,6,14,4.3).rotateX(Math.PI/2),0xdfcfb9,-.145,.02,-.4);
    }
    // Leave gaps between the pieces. Vary distance and size so the fall
    // reads as one accident instead of a ring around the interaction point.
    const used = cup ? [[0,0,.09],[-.145,.02,.047]] : [];
    for (let i=0,attempt=0;i<15 && attempt<160;attempt++) {
      const a=random()*Math.PI*2, r=.035+.36*random();
      const px=r*Math.cos(a), pz=.86*r*Math.sin(a);
      const w=(cup ? .017 : .029)*(1+random()*1.12), h=cup ? .007 : .016+random()*.03;
      if (used.some(([x,z,radius]) => Math.hypot(x-px,z-pz)<radius+1.17*w)) continue;
      used.push([px,pz,w*1.17]);
      const piece = new T.CylinderGeometry(w*.75,w,h,3+i%4);
      piece.scale(1.16,1,.74);
      put(piece,cup?[0xf3ead9,0xd5c6b4,0xe7d9c4][i%3]:[0xb8a889,0xcfc4ac,0xa89c87][i%3],px,pz,a+random());
      i++;
    }
  }
  const pieces = new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({
    vertexColors:true,roughness:kind===3 ? .49 : .96,side:kind===3 ? T.DoubleSide : T.FrontSide
  }));
  const dust = new T.Mesh(new T.PlaneGeometry(size,size), new T.MeshBasicMaterial({
    map:coloredMap(g),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
  dust.rotation.x=-Math.PI/2;
  dust.position.y=.0008;
  group.add(pieces,dust);
  return group;
}

// The original newspapers form a single mesh spanning the entrance. Keep
// one save flag, but let the player aim at any visible sheet. Leave pane
// #2 clear so removing the crossed boards actually reveals the shore.
export function coverPanes(node) {
  const g=canvas(256,352);
  g.fillStyle='#dbcfad'; g.fillRect(0,0,256,352);
  g.fillStyle='#594e3b'; g.font='bold 37px Georgia'; g.textAlign='center';
  g.fillText('El Puerto',128,43);
  g.fillRect(12,53,232,4);
  g.fillStyle='#897a61'; g.fillRect(12,66,148,90);
  g.fillStyle='#dacdb0';
  g.beginPath(); g.moveTo(42,132); g.lineTo(90,75); g.lineTo(90,132); g.fill();
  g.fillRect(37,137,88,5);
  for(let col=0;col<3;col++) for(let j=0;j<46;j++) {
    if (col<2 && j<16) continue;
    g.fillStyle=j%8===0?'#514634':'#84755a';
    g.fillRect(12+col*79,66+j*6,j%8===7?44:71,j%8===0?4:2);
  }
  const points=[], sheets=[];
  for(const centre of [-3.45,-1.95,2.65,4.3]) for(const side of [-1,1]) {
    const at=new T.Vector3(centre+side*.304,1.45+side*.2,10.056);
    // Two printed faces in one draw. Back-face culling keeps the headline
    // readable from the terrace without a second, reversed copy bleeding through.
    for (const angle of [0,Math.PI]) {
      const page = new T.PlaneGeometry(.532,.733).rotateY(angle).rotateZ(side*.064);
      sheets.push(page.translate(at.x,at.y,at.z));
    }
    points.push(at);
  }
  node.geometry=mergeGeometries(sheets);
  node.material=new T.MeshStandardMaterial({map:coloredMap(g),roughness:1});
  return points;
}

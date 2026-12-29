import {buildResidence,inResidence} from './residence.js';
import {castSets,setsClear} from './deck-sets.js';
import * as T from 'three';

// +Z faces the sea. The first and last corners are the two posts at the
// stair foot. The open end is the only place to change floors.
const left = -6.19, right = -4.5, foot = 9.52, top = 3.68;
const lift = 3.36, count = 20, rise = lift/count, run = (foot-top)/count;
const outline = [
  [left,foot], [left,1.88], [-2.68,1.88], [-.54,3.04], [1.36,3.04],
  [1.36,1.92], [3.55,1.92], [3.55,3.48], [5.21,4.92], [5.21,8.26],
  [4.24,10.01], [-3.33,10.01], [-4.21,8.74], [-4.21,top], [right,top], [right,foot],
];
const deck = [[left,top], ...outline.slice(1,-1)];
const margin = .36;
const between = (a,b,t) => a+(b-a)*t;
const clamp = t => Math.min(1,Math.max(0,t));

// The same perimeter defines the coping, railings and player clearance.
// Do not use the dining room's furniture blockers on the storey above it.
export function onDeck(x,z) {
  if(x<left+margin || x>5.21-margin || z>foot || z<1.88+margin) return false;
  let inside = false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [a,b]=outline[j], [c,d]=outline[i];
    if((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
    if(i===0) continue;
    const u=c-a, v=d-b;
    const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v));
    if((x-a-u*t)**2+(z-b-v*t)**2<margin*margin) return false;
  }
  return inside;
}

// The storey as the player walks it: the private rooms, and the deck
// around its bistro sets.
export function onLookout(x,z) {
  return inResidence(x,z) || (onDeck(x,z) && setsClear(x,z));
}

// Interpolate over the stair noses so the head doesn't jump at every riser.
export function lookoutHeight(x,z) {
  return x<=right ? lift*clamp((foot-z)/(foot-top)) : lift;
}
// Middle of the first riser, where customers and staff change floors.
export const lookoutFoot=[(left+right)/2,foot];

export function lookoutStep(upstairs,z0,x,z) {
  if (upstairs) {
    if(z>=foot && z0<foot && x>=left+margin && x<=right-margin) return 'exit';
    return onLookout(x,z) ? 'stay' : 'blocked';
  }
  if(z0>=foot && z<foot && x>=left+margin && x<=right-margin) return 'enter';
  return 'ground';
}

// Bake the woodwork onto the two receiving planes at load time. The upper
// rail casts a softer shadow than the feet. Max coverage keeps the middle
// of each X from getting a double dose of shade.
const deckWidth=1536, deckHeight=1152, ppm=128; // 12 × 9 m, including the seaward coping
const stairWidth=384, rowSize=96, stairHeight=count*rowSize+32;
const stairScale=180, fold=4+run*stairScale;
const stairShadowWidth=Math.ceil((right-left)*ppm);
const sun=new T.Vector3(-.45,.8,.55).normalize();

function shadowField(x0,z0,width,height,slope) {
  const field=new Uint8ClampedArray(width*height);
  const base=slope ? 0 : lift;
  function project([x,y,z]) {
    const t=(y-base-slope*(foot-z))/(sun.y+slope*sun.z);
    return [(x-t*sun.x-x0)*ppm,(z-t*sun.z-z0)*ppm,Math.max(0,t*sun.y)];
  }
  function stroke([x,z,h],[a,b,k],radius,blur,strength) {
    const u=a-x,v=b-z,len=u*u+v*v || 1;
    const pad=(radius+blur+.057*Math.max(h,k))*ppm;
    const x1=Math.max(0,Math.floor(Math.min(x,a)-pad)), x2=Math.min(width,Math.max(x,a)+pad);
    const z1=Math.max(0,Math.floor(Math.min(z,b)-pad)), z2=Math.min(height,Math.max(z,b)+pad);
    for(let j=z1;j<z2;j++) for(let i=x1;i<x2;i++){
      const dx=i+.5-x,dz=j+.5-z,t=clamp((dx*u+dz*v)/len);
      const dist=Math.sqrt((dx-u*t)**2+(dz-v*t)**2)/ppm;
      const soft=blur+.057*between(h,k,t);
      const f=clamp(.5+(radius-dist)/(2*soft));
      const id=j*width+i;
      field[id]=Math.max(field[id],strength*f*f*(3-2*f));
    }
  }
  return {
    cast(start,end,h,w,curb) {
      const a=project(start), b=project(end);
      if(curb){ // Ambient contact along the concrete curb.
        stroke(a,b,.105,.22,36);
        stroke(a,b,.096,.047,68);
      }
      stroke(a,b,.5*Math.max(h,w),.009,49);
    },
    field
  };
}

// A small seeded noise lattice supplies the broad curing marks, sand and
// chipped edges. Coordinates below are in texels, never sampled at runtime.
function concreteNoise(seed) {
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:65536},()=>random()*2-1);
  function noise(x,y) {
    const i=x|0,j=y|0,a=(j&255)*256,b=((j+1)&255)*256;
    const l=i&255,r=(i+1)&255;
    return between(between(grid[a+l],grid[a+r],x-i),between(grid[b+l],grid[b+r],x-i),y-j);
  }
  return {random,noise};
}

function finish(pixels,width,height) {
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),width,height);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  return map;
}

function deckFinish(shadow) {
  const {random,noise}=concreteNoise(5261);
  const pixels=new Uint8ClampedArray(deckWidth*deckHeight*4);
  // Large, lightly floated panels. A narrow recessed joint has two different
  // bevels facing the sun, with small losses of aggregate along the lips.
  const panels=Float32Array.from({length:12*12},()=>random()*10-5);
  for(let y=0,p=0;y<deckHeight;y++) for(let x=0;x<deckWidth;x++,p++){
    const u=(x+57)%192+.5,v=(y+21)%144+.5;
    const dx=Math.min(u,192-u),dy=Math.min(v,144-v);
    const panel=panels[Math.floor((x+57)/192)+12*Math.floor((y+21)/144)];
    const cloud=noise(x/93,y/86), sand=noise(x/3.7,y/3.7);
    const patch=noise(x/27,y/19), grain=random()-.5;
    const d=Math.min(dx,dy)+sand*.42+grain*.49-Math.max(0,sand-.5)*3;
    const bevel=dx<dy ? u<96 : v>72;
    const lip=Math.max(0,1-Math.abs(d-1.27))*(bevel?16:-13);
    const joint=clamp(1.12-d)*53+clamp(1-d/4)*6;
    const wear=clamp((patch+.5*sand+.25*grain-1)*5);
    const aggregate=grain<-.48 ? -19 : grain>.483 ? 16 : 0;
    const tone=171+panel+cloud*15+patch*8+noise(x/10,y/8)*5+sand*5
      +grain*15+aggregate+lip-joint-wear*24;
    const shade=shadow[p];
    pixels[4*p]=tone+3+cloud*3-shade;
    pixels[4*p+1]=tone-.91*shade;
    pixels[4*p+2]=tone-5-cloud*4-.76*shade;
    pixels[4*p+3]=255;
  }
  return new T.MeshBasicMaterial({map:finish(pixels,deckWidth,deckHeight)});
}

// Unwrap each tread and its riser as one strip, folded over the painted nose.
// Gutters between strips keep the turquoise from bleeding into the next step.
function stairFinish(shadow) {
  const {random,noise}=concreteNoise(5262);
  const pixels=new Uint8ClampedArray(stairWidth*stairHeight*4);
  pixels.fill(255); // White swatch at the bottom for the vertex-lit timbers.
  for(let i=0,p=0;i<count;i++){
    const tint=random()*9-4.5;
    for(let j=0;j<rowSize;j++) {
      const dist=(j+.5-fold)/stairScale;
      const z=foot-i*run+Math.min(0,dist);
      const row=Math.max(0,Math.floor((z-top)*ppm));
      for(let x=0;x<stairWidth;x++,p++){
        const y=i*rowSize+j;
        const side=Math.min(x,stairWidth-1-x)/stairWidth*(right-left);
        const centre=clamp((side-.15)*2);
        const shade=shadow[row*stairShadowWidth+Math.floor(x/stairWidth*(right-left)*ppm)];
        const grain=random()-.5, sand=noise(x/3,y/3), stain=noise(x/37,y/20);
        const edge=Math.abs(dist);
        const dirt=clamp(1-side/.19)*36+clamp(1-(dist+run)/.044)*39
          +clamp(1-Math.abs(dist-.041)/.037)*29;
        const tone=174+tint+stain*12+sand*9+grain*23+noise(x/11,y/8)*6
          +centre*5-dirt-shade*.8+(edge<.006?12:0);
        const chip=noise(x/6,y/3)*.61+grain*.48+stain*.29+centre*.21;
        const paint=clamp((dist+.065)*stairScale+grain+.5)*clamp((.04-dist)*stairScale+.5)
          *clamp((.96-chip-.42*clamp(1-edge/.018))*5);
        pixels[4*p]=tone+5-108*paint;
        pixels[4*p+1]=tone+14*paint;
        pixels[4*p+2]=tone-7+19*paint;
        pixels[4*p+3]=255;
      }
    }
  }
  return finish(pixels,stairWidth,stairHeight);
}

export function addLookout(group) {
  const deckShadow=shadowField(-6.4,1.5,deckWidth,deckHeight,0);
  const stairShadow=shadowField(left,top,stairShadowWidth,Math.ceil((foot-top)*ppm),rise/run);
  const stone = new T.ShapeGeometry(new T.Shape(deck.map(([x,z])=>new T.Vector2(x,-z))));
  stone.rotateX(-Math.PI/2);
  const {position,uv}=stone.attributes;
  for(let i=0;i<uv.count;i++) uv.setXY(i,(position.getX(i)+6.4)/12,(position.getZ(i)-1.5)/9);
  // All straight members are baked into a single indexed, vertex-lit mesh.
  const cube=new T.BoxGeometry(), verts=[], colors=[], coords=[], ix=[];
  const tint=new T.Color(), point=new T.Vector3(), normal=new T.Vector3();
  const along=new T.Vector3(), across=new T.Vector3(), vertical=new T.Vector3();
  const basis=new T.Matrix4();
  let step=-1;
  function beam(start,end,h,w,color,shade=1){
    along.fromArray(end).sub(point.fromArray(start));
    const len=along.length();
    along.normalize();
    across.set(-along.z,0,along.x);
    if(across.lengthSq()<.0001) across.set(0,0,1);
    across.normalize();
    vertical.crossVectors(across,along);
    basis.makeBasis(along,vertical,across);
    const base=verts.length/3;
    const {position,normal:n}=cube.attributes;
    tint.setHex(color);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i);
      point.set((point.x+.5)*len,point.y*h,point.z*w).applyMatrix4(basis);
      verts.push(start[0]+point.x,start[1]+point.y,start[2]+point.z);
      normal.fromBufferAttribute(n,i).transformDirection(basis);
      const k=shade*(.55+.2*normal.y+.43*Math.max(0,sun.dot(normal)));
      if(step>=0 && (normal.y>.5 || normal.z>.5)){
        const x=start[0]+point.x, y=start[1]+point.y, z=start[2]+point.z;
        const offset=normal.y>.5 ? z-(foot-step*run) : (step+1)*rise-y;
        coords.push(clamp((x-left)/(right-left)),(step*rowSize+fold+offset*stairScale)/stairHeight);
        colors.push(k,k,k);
      } else {
        coords.push(.5,1-16/stairHeight);
        colors.push(tint.r*k,tint.g*k,tint.b*k);
      }
    }
    for(const i of cube.index.array) ix.push(i+base);
  }
  const bar=(a,b,y,z,h,w,color)=>beam([a,y,z],[b,y,z],h,w,color);
  const red=0xa9553f, walnut=0x75382c, cap=0xc57456, concrete=0xc4bfb7;
  // The roof under the offset viewing platform is covered with green sheet metal.
  bar(-4.38,5.38,3.276,6,.046,8.33,0x317862);
  for(let i=0;i<94;i++){
    const x=-4.34+i*.104;
    beam([x,3.303,1.84],[x,3.303,10.16],.018,.021,0x48997d);
  }
  bar(left,-4.32,lift-.136,(top+1.88)/2,.265,top-1.88,0x9b9486);
  bar(left,-4.32,lift-.13,2.06,.23,.38,0x83776c);
  bar(left,-4.32,1.53,1.94,3.06,.09,0xbd8b5e);
  // Solid, slightly projecting noses in the characteristic turquoise.
  for(let i=0;i<count;i++){
    step=i;
    const z=foot-i*run, h=(i+1)*rise;
    bar(left,right,h-rise/2-.006,z-run/2,rise+.01,run,0x958a7d);
    bar(left-.012,right+.012,h-.018,z-run/2,.036,run+.01,i%2?0xc2bab0:0xbcb5ae);
    bar(left-.014,right+.014,h-.019,z-.028,.041,.075,0x4db9b8);
    bar(left,right,h-.003,z-run+.018,.007,.036,0x80796d);
  }
  step=-1;
  for(const x of [left,right]){
    beam([x,.04,foot+.08],[x,lift+.05,top-.08],.33,.18,0xaeaaa1);
    beam([x,-.12,foot],[x,lift-.12,top],.095,.19,0x76675a);
    // Support the street side at the jambs, leaving the menu and hatch clear.
    for(const z of [2.12,x===left ? 4.74 : 3.52,5.46,7.52]){
      const y=lookoutHeight(x,z);
      beam([x,0,z],[x,y-.1,z],.15,.15,walnut);
      beam([x,0,z],[x,.24,z],.22,.22,concrete);
    }
  }
  const rail=(x,z,a,b,from,to,bays)=>{
    const nx=(z-b)/Math.hypot(a-x,b-z), nz=(a-x)/Math.hypot(a-x,b-z);
    const at=(t,h,d=0)=>[between(x,a,t)+nx*d,between(from,to,t)+h,between(z,b,t)+nz*d];
    const shadows=from===to ? deckShadow : stairShadow;
    function timber(a,b,h,w,color,shade,curb=false){
      beam(a,b,h,w,color,shade);
      shadows.cast(a,b,h,w,curb);
    }
    timber(at(0,1.05),at(1,1.05),.084,.157,cap);
    timber(at(0,.146),at(1,.146),.085,.095,walnut);
    if(from===to) timber(at(0,.002),at(1,.002),.129,.195,concrete,1,true);
    for(let i=0;i<=bays;i++){
      const u=i/bays,v=(i+1)/bays;
      if(i<bays || to===0){
        timber(at(u,.03),at(u,1.02),.115,.115,red);
        timber(at(u,.013),at(u,.12),.15,.15,0x63352b);
      }
      if(i===bays) break;
      timber(at(u,.18,.023),at(v,1,.023),.078,.045,red,1+.05*Math.sin(i));
      timber(at(v,.18,-.023),at(u,1,-.023),.078,.045,red,.9);
    }
  };
  rail(left,foot,left,top,0,lift,5);
  for(let i=1;i<deck.length;i++){
    const [x,z]=deck[i-1],[a,b]=deck[i];
    if(i===2) {
      // Only the short return beyond the study wall needs a railing.
      rail(-3.1,z,a,b,lift,lift,1);
      continue;
    }
    rail(x,z,a,b,lift,lift,Math.max(1,Math.round(Math.hypot(a-x,b-z)/1.43)));
  }
  rail(right,top,right,foot,lift,0,5);
  castSets(deckShadow,lift);
  const floor = new T.Mesh(stone,deckFinish(deckShadow.field));
  floor.name='Lookout_Paving';
  floor.position.y=lift;
  group.add(floor);

  cube.dispose();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  g.setIndex(ix);
  g.computeVertexNormals();
  const frame=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,map:stairFinish(stairShadow.field)}));
  frame.name='Lookout_Stairs';
  group.add(frame);
  buildResidence(group);
}


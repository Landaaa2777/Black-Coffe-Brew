import * as T from 'three';

// Heights are measured from the café threshold. The same contours drive
// geometry, edge detailing, contact shadows and player eye height.
export const TURF = -.056, WALK = .002, TERRACE = .056, STREET = .285;
const first = 5.3, tread = .49, drop = (STREET-WALK)/3;
const cx = 5.34, cz = 10, radius = 3.32;
const pt = (x,z) => new T.Vector2(x,z);
const rect = (a,b,c,d) => [pt(a,b),pt(c,b),pt(c,d),pt(a,d)];
const arc = (x,z,r,start,end,n) => Array.from({length:n+1},(_,i)=>{
  const a=start+(end-start)*i/n;
  return pt(x+r*Math.cos(a),z+r*Math.sin(a));
});
const pi = Math.PI;
export const perimeter = [pt(-4.2,10),pt(-4.2,2),pt(-10.6,2),
  ...arc(-8,13.9,2.6,pi,pi/2,10),
  ...arc(7.7,12.8,3.7,pi/2,0,14),
  ...arc(8.7,5.7,2.7,0,-pi/2,10),pt(5.2,3),pt(5.2,10)];

function walkOutline(w) {
  return [pt(-8.8-w,5),pt(-6.6+w,5),pt(-6.6+w,8.86-w),
    pt(-6.22+w,9.52),pt(-4.5,9.52),pt(-4.5,10),pt(cx,10),
    pt(cx,12.45+w),pt(-6.5-w,12.45+w),pt(-8.8-w,10.15+w)];
}
const brick = walkOutline(0), rim = walkOutline(.078);
const sectors=90;
const patio = r=>arc(cx,cz,r,pi,-pi/2,sectors);
const terrace = [...patio(radius),pt(cx,cz)];
const entry = rect(-10.6,2,-6.24,5.08);

function inside(points,x,z) {
  let hit = false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i], b=points[j];
    if((a.y>z)!==(b.y>z) && x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x) hit=!hit;
  }
  return hit;
}

// The street behind the café (tools/blender/street.py): its pavement and the square are at the
// height of the turf; a path of five broad steps comes down from the gate's landing to it.
const BEND = .0009, PATH = [-9.35,-7.45], STEP = 1.9;
export function streetHeight(x,z) {
  if(z <= -7.5+BEND*x*x) return TURF;
  if(x>=PATH[0]-.2 && x<=PATH[1]+.2) return STREET-Math.min(6,Math.floor((2-z)/STEP)+1)*(STREET-TURF)/6;
  return x<-19 ? TURF : 0;
}

export function terraceHeight(x,z) {
  // Behind the building, the street; the dining room and the kitchen are level.
  if(z<2 && (x<-4.6 || z<-7)) return streetHeight(x,z);
  if(z<2 || (z<10 && x>=-4.49 && x<=5.34)) return 0;
  if(x<=-6.24 && z<=5.08) return STREET;
  if(x>=-8.88 && x<=-6.52 && z<first+2*tread) {
    return STREET-drop*T.MathUtils.clamp(.5+(z-first)/tread,0,3);
  }
  if((z>=cz || x>=cx) && (x-cx)**2+(z-cz)**2<=radius*radius) return TERRACE;
  return inside(rim,x,z) ? WALK : TURF;
}

// Bake a single linear occlusion texture for the fixed exterior. Project
// the railing crosspieces and posts in the same direction as on the roof.
function bakeShade(tables,rails) {
  const canvas=document.createElement('canvas');
  canvas.width=2048; canvas.height=1280;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.scale(80,80);
  ctx.translate(12,-2);
  ctx.lineJoin='round';
  ctx.lineCap='round';
  function line(path,width,alpha,closed=false) {
    ctx.beginPath();
    for(const p of path)ctx.lineTo(p.x,p.y);
    if(closed)ctx.closePath();
    ctx.strokeStyle='rgba(0,0,0,'+alpha+')';
    ctx.lineWidth=width;
    ctx.stroke();
  }
  function spot(x,z,w,h,alpha) {
    ctx.beginPath();
    ctx.ellipse(x,z,w,h,0,0,2*pi);
    ctx.fillStyle='rgba(0,0,0,'+alpha+')';
    ctx.fill();
  }
  // Draw each layer sharply before blurring the complete silhouettes.
  const layer=document.createElement('canvas');
  layer.width=canvas.width;layer.height=canvas.height;
  const brush=layer.getContext('2d');
  brush.scale(80,80);
  brush.translate(12,-2);
  function composite(blur,opacity) {
    ctx.save();
    ctx.resetTransform();
    ctx.filter='blur('+blur+'px)';
    ctx.globalAlpha=opacity;
    ctx.drawImage(layer,0,0);
    ctx.restore();
    brush.clearRect(-12,2,25.6,16);
  }
  brush.fillRect(-4.5,9.9,9.9,1.15);
  brush.fillRect(5.35,6.56,3.26,5.94);
  brush.fillRect(-6.4,2,2.1,7.65);
  for(const [,,x,z] of tables) {
    brush.beginPath();
    for(let i=0;i<8;i++) brush.lineTo(x+.66+1.24*Math.cos(i*pi/4),z-.74+1.18*Math.sin(i*pi/4));
    brush.fill();
  }
  composite(11,.30);
  function segment(x,z,u,v,width) {
    brush.beginPath();brush.moveTo(x,z);brush.lineTo(u,v);
    brush.lineWidth=width;brush.stroke();
  }
  for(const path of rails) for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=.41,dz=-.69;
    segment(a.x,a.y,a.x+dx,a.y+dz,.11);
    segment(a.x+dx,a.y+dz,b.x+dx,b.y+dz,.095);
    if(a.distanceTo(b)>.4){
      segment(a.x+dx,a.y+dz,b.x,b.y,.058);
      segment(b.x+dx,b.y+dz,a.x,a.y,.058);
    }
  }
  for(const z of [7.05,12.86]) segment(8.1,z,9.12,z-1.73,.07);
  segment(-9.49,5.115,-8.2,3.04,.07);
  brush.beginPath();brush.ellipse(-8.2,3.04,.45,.33,.3,0,2*pi);brush.fill();
  composite(3.6,.28);
  ctx.filter='blur(6px)';
  line(rim,.19,.35,true);
  line(terrace,.23,.46,true);
  line(perimeter,.44,.34,true);
  line([pt(-4.42,8),pt(-4.42,10.2),pt(5.43,10.2),pt(5.43,3)],.36,.57);
  for(const [,,x,z] of tables) spot(x,z,.57,.53,.18);
  ctx.fillStyle='rgba(0,0,0,.32)';
  ctx.fillRect(-10.6,4.82,1.84,.7);
  ctx.fillRect(-6.65,1.97,.66,4.4);
  ctx.fillRect(-6.28,9.42,1.96,.2);
  ctx.fillRect(-10.04,4.56,.87,.34);
  ctx.fillRect(-9.02,3.9,.17,1.2);
  ctx.fillRect(-6.56,3.9,.15,1.2);
  ctx.filter='blur(1.8px)';
  line(rim,.046,.49,true);
  line(terrace,.056,.59,true);
  for(let i=0;i<3;i++)line([pt(-8.88,first+i*tread),pt(-6.52,first+i*tread)],.072,.46);
  for(const z of [7.05,12.86]) spot(8.1,z,.088,.088,.66);
  for(const path of rails) for(const p of path) spot(p.x,p.y,.12,.12,.5);
  for(const [,,x,z] of tables) {
    spot(x,z,.245,.245,.63);
    for(const a of [35,215]){
      const u=x+.68*Math.cos(a*pi/180),v=z-.68*Math.sin(a*pi/180);
      spot(u,v,.26,.22,.24);
      for(let j=0;j<4;j++)spot(u+.14*Math.cos(pi*(j+.5)/2),v+.14*Math.sin(pi*(j+.5)/2),.043,.043,.59);
    }
  }
  const shade=new T.CanvasTexture(canvas);
  shade.flipY=false;
  shade.channel=1;
  return shade;
}

// Batch horizontal faces, bevels and risers by finish. Top UVs are in world
// metres, vertical faces unwrap along the edge; the light map stays in XZ.
export function buildGround(group,m,tables,rails) {
  const shade=bakeShade(tables,rails);
  const batches=new Map();
  function batch(key) {
    if(!batches.has(key))batches.set(key,{pos:[],uv:[],uv1:[],rgb:[],ix:[]});
    return batches.get(key);
  }
  function vertex(g,p,h,light,u=p.x,v=p.y) {
    g.pos.push(p.x,h,p.y);
    g.uv.push(u,v);
    g.uv1.push((p.x+12)/25.6,(p.y-2)/16);
    g.rgb.push(light,light,light);
  }
  function flat(key,poly,h,light=1){
    const g=batch(key), start=g.pos.length/3;
    const faces=T.ShapeUtils.triangulateShape(poly,[]);
    for(const p of poly) vertex(g,p,h,light);
    for(const [a,b,c] of faces)g.ix.push(start+a,start+c,start+b);
  }
  function band(key,a,b,y0,y1,light=1,radial=false) {
    const g=batch(key);
    for(let i=1;i<a.length;i++){
      const poly=[a[i-1],a[i],b[i],b[i-1]];
      const start=g.pos.length/3;
      for(let j=0;j<4;j++){
        const p=poly[j],h=j<2?y0:y1;
        if(radial){
          // Unroll the concrete strip so its 20 joints lie along radii.
          const n=(j===1 || j===2) ? i : i-1;
          vertex(g,p,h,light,n*16/sectors,Math.hypot(p.x-cx,p.y-cz)-radius+.56);
        } else vertex(g,p,h,light);
      }
      if(T.ShapeUtils.isClockWise(poly))g.ix.push(start,start+1,start+2,start,start+2,start+3);
      else g.ix.push(start,start+2,start+1,start,start+3,start+2);
    }
  }
  function wall(key,poly,y0,y1,light=.76){
    const g=batch(key), reverse=T.ShapeUtils.isClockWise(poly);
    let u=0;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length], len=a.distanceTo(b);
      const start=g.pos.length/3;
      vertex(g,a,y0,light*.58,u,y0);vertex(g,b,y0,light*.58,u+len,y0);
      vertex(g,b,y1,light,u+len,y1);vertex(g,a,y1,light,u,y1);
      if(reverse)g.ix.push(start,start+1,start+2,start,start+2,start+3);
      else g.ix.push(start,start+2,start+1,start,start+3,start+2);
      u+=len;
    }
  }
  flat('grass',perimeter,TURF);
  wall('concrete',perimeter,TURF-.62,TURF,.46);
  flat('brick',brick,WALK);
  band('yellow',brick,walkOutline(.069),WALK,WALK);
  band('yellow',walkOutline(.069),rim,WALK,WALK-.009,1.17);
  wall('yellow',rim,TURF,WALK-.009);

  // The rounded charcoal patio has a broad cement collar, then a yellow lip.
  flat('dark',[...patio(radius-.274),pt(cx,cz)],TERRACE);
  band('concrete',patio(radius-.274),patio(radius-.262),TERRACE,TERRACE-.004,.57,true);
  band('concrete',patio(radius-.262),patio(radius-.076),TERRACE-.004,TERRACE,.73,true);
  band('yellow',patio(radius-.076),patio(radius-.01),TERRACE,TERRACE);
  band('yellow',patio(radius-.01),patio(radius),TERRACE,TERRACE-.01,1.2);
  wall('yellow',terrace,TURF,TERRACE-.01);
  // Raised landing and three distinct treads with a painted return on the nose.
  flat('concrete',entry,STREET);
  wall('concrete',entry,TURF,STREET);
  for(let i=0;i<3;i++){
    const end=first+i*tread, start=i===0?5.08:end-tread;
    const step=rect(-8.88,start,-6.52,end),h=STREET-i*drop;
    flat('concrete',rect(-8.88,start,-6.52,end-.079),h);
    flat('blue',rect(-8.88,end-.079,-6.52,end-.008),h);
    band('blue',step.slice(2).map(p=>pt(p.x,end-.008)),step.slice(2),h,h-.008,1.22);
    wall('blue',step,h-.026,h-.008);
    wall('concrete',step,TURF,h-.026);
  }
  const names={brick:'Brick',grass:'Turf',dark:'Patio',concrete:'Paving',blue:'Nosing',yellow:'Edge'};
  for(const [key,g] of batches){
    const geo=new T.BufferGeometry();
    for(const [attr,data,n] of [['position',g.pos,3],['color',g.rgb,3],['uv',g.uv,2],['uv1',g.uv1,2]]){
      geo.setAttribute(attr,new T.Float32BufferAttribute(data,n));
    }
    geo.setIndex(g.ix);
    geo.computeVertexNormals();
    const mat=m[key];
    mat.vertexColors=true;
    mat.aoMap=shade;
    const mesh=new T.Mesh(geo,mat);
    mesh.name='Terrace_'+names[key];
    group.add(mesh);
  }
  turfEdges(group,shade);
}

// Short tufts at the cut edge are visible across the step, where a flat
// normal map alone cannot change the silhouette. Keep them out of raycasts.
function turfEdges(group,shade) {
  let seed=74816;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pos=[],rgb=[],uv=[];
  for(const poly of [perimeter,rim,terrace]) {
    const outward=(poly!==perimeter)!==T.ShapeUtils.isClockWise(poly) ? 1:-1;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      const len=a.distanceTo(b), dx=(b.x-a.x)/len,dz=(b.y-a.y)/len;
      for(let u=0;u<len;u+=.003+rand()*.005){
        const d=(.004+.085*rand()**2)*outward;
        const x=a.x+u*dx+d*dz,z=a.y+u*dz-d*dx;
        if(terraceHeight(x,z)!==TURF || !inside(perimeter,x,z)) continue;
        const h=.008+.011*rand(), r=rand()*.56+.6;
        const w=.002+rand()*.002,lean=rand()*.008-.002;
        pos.push(x-w,TURF-.001,z-w*.6,x+w,TURF-.001,z+w*.6,x+lean,TURF+h,z-.003);
        rgb.push(.034*r,.056*r,.012*r,.048*r,.07*r,.016*r,.27*r,.39*r,.079*r);
        for(let n=0;n<3;n++)uv.push((x+12)/25.6,(z-2)/16);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv1',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,aoMap:shade}));
  mesh.name='Terrace_Tufts';
  mesh.raycast=()=>{};
  group.add(mesh);
}


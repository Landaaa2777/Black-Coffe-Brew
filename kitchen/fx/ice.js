import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {V,clamp,finish,drink,cyl,ring,shell,group} from './wares.js';
import {column} from './level.js';
import {PURE,mixture,copyMix,stirIn,makeLook,lookOf,showLook} from './blend.js';

// Ice (turn 41): freezer cubes that float in a glass, slide out of it when it is tipped or too
// full, fall, and break on a hard floor. All of them are drawn together, whole or in pieces.
// The optical core, fine fissures and bubbles move with the crystal. `whole` is the place in the
// cube the ice comes from, also for a piece of it. Reuse the existing HDR scene copy rather than
// a transmission pass.
function crystal(pass){
  const m=finish(0xd4f0f5,0,.086,{transparent:true,opacity:.88,depthWrite:true,ior:1.31,
    clearcoat:.95,clearcoatRoughness:.07,envMapIntensity:1.45});
  m.onBeforeCompile=s=>{
    s.uniforms.iceMap={value:pass.glass.source.texture};
    s.uniforms.screenSize={value:pass.glass.viewport};
    s.vertexShader='attribute vec3 whole;varying vec3 crystalP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncrystalP=whole;');
    s.fragmentShader='varying vec3 crystalP; uniform vec2 screenSize; uniform sampler2D iceMap;\n'+s.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 p=crystalP;
        vec3 nudge=sin(13.*p.yzx+sin(p.zxy*24.))*.018+sin(p.zxy*63.)*.004;
        normal=normalize(normal+nudge);
      `).replace('#include <opaque_fragment>',`
        vec3 ray=normalize(vViewPosition);
        float mu=abs(dot(normal,ray));
        vec3 bent=refract(-ray,normal,.7634);
        vec2 offset=(bent.xy+ray.xy)*.036/max(.17,vViewPosition.z);
        vec2 uvIce=gl_FragCoord.xy/screenSize;
        vec3 refracted=texture2D(iceMap,clamp(uvIce+offset,.002,.998)).rgb;
        vec3 edge=abs(p);
        float rim=smoothstep(.28,.51,max(min(edge.x,edge.y),max(min(edge.y,edge.z),min(edge.z,edge.x))));
        float vein=abs(p.y+p.z*.33+p.x*.41+.037*sin(p.x*23.)+.015*sin(p.z*46.));
        float fissure=(1.-smoothstep(.0008,.009,vein))*smoothstep(.12,.38,p.x+.1);
        float fresnel=.018+.982*pow(1.-mu,4.);
        // Where it broke it is white, with fine cracks.
        float inside=1.-smoothstep(.36,.435,max(edge.x,max(edge.y,edge.z)));
        float frost=min(.86,.045+.18*rim+.62*fissure+inside*(.34+.16*sin(p.x*17.+sin(p.y*21.+p.z*9.)*2.6)*sin(p.z*15.+sin(p.x*26.+p.y*11.)*2.2)));
        vec3 dir=inverseTransformDirection(reflect(-ray,normal),viewMatrix);
        float softbox=smoothstep(.94,.995,abs(dir.x*.78+dir.z*.625))*smoothstep(-.4,.1,dir.y);
        float strip=smoothstep(.93,.985,abs(dir.y+.1*dir.x));
        float dark=smoothstep(.013,.115,abs(dir.y+.26*dir.z+.17));
        float facet=smoothstep(.23,.39,abs(p.x+.4*sin(3.*p.z))+abs(p.y)*.24);
        refracted*=mix(vec3(.19,.31,.43),vec3(.49,.66,.78),mix(facet,dark,.43));
        refracted+=vec3(.41,.64,.76)*(softbox+.65*strip);
        fresnel=min(.96,fresnel+rim*.34);
        vec3 light=vec3(.71,.86,.95);
        vec3 clear=mix(refracted*vec3(.82,.985,1.04),light,frost);
        outgoingLight=mix(clear,outgoingLight,.06+.26*fresnel)+totalSpecular*1.65
          +vec3(.7,.87,1.)*pow(1.-mu,9.)*.75;
        diffuseColor.a=clamp(.65+.24*rim+.44*fresnel+.38*fissure+.3*inside,.3,1.);
        #include <opaque_fragment>
      `);
  };
  m.customProgramCacheKey=()=>'kitchen-ice';
  return m;
}

const MOST=32, BROKEN=16, BITS=7, CRUMBS=140;       // cubes, broken ones, pieces of each, splinters
const BREAKS=2.75;                                  // m/s: a fall of 40 cm onto something hard
const HOLD=.06, KNOCK=.2;                            // m/s: in a vessel, slower than this ice rubs on what it leans on, and does not bounce
const GRAMS=.917*9.2e5;                             // of a cube one metre wide, with its rounded edges
const displacement=c=>c.side**3*9.2e5;
const rnd=(a,b)=>a+(b-a)*Math.random();

// The cube cut into pieces, each the part of it nearest to one of a few scattered points: they fit
// together exactly, as the pieces of something that broke do.
function pieces(){
  let seed=29;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const seeds=[];
  for(let tries=0;seeds.length<BITS&&tries<400;tries++){
    const p=V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.92);
    if(seeds.every(q=>q.distanceTo(p)>.34-tries*.0006))seeds.push(p);
  }
  const H=.485,corner=(x,y,z)=>V(x*H,y*H,z*H);
  const box=[[1,0],[1,1],[1,2],[-1,0],[-1,1],[-1,2]].map(([way,axis])=>{
    const out=[];
    for(const [u,w] of way>0?[[-1,-1],[1,-1],[1,1],[-1,1]]:[[-1,-1],[-1,1],[1,1],[1,-1]]){const c=[0,0,0];c[axis]=way;c[(axis+1)%3]=u;c[(axis+2)%3]=w;out.push(corner(...c));}
    return out;
  });
  return seeds.map(own=>{
    let faces=box.map(f=>f.map(p=>p.clone()));
    for(const other of seeds){
      if(other===own)continue;
      const normal=other.clone().sub(own).normalize(),at=normal.dot(own.clone().add(other).multiplyScalar(.5)),kept=[],cut=[];
      for(const face of faces){
        const poly=[];
        face.forEach((p,i)=>{
          const q=face[(i+1)%face.length],a=normal.dot(p)-at,b=normal.dot(q)-at;
          if(a<=0)poly.push(p);
          if(a*b<0){const x=p.clone().lerp(q,a/(a-b));poly.push(x);cut.push(x);}
        });
        if(poly.length>2)kept.push(poly);
      }
      if(cut.length>2){
        const mid=cut.reduce((s,p)=>s.add(p),V()).divideScalar(cut.length),u=cut[0].clone().sub(mid).normalize(),w=normal.clone().cross(u);
        const turn=p=>{const d=p.clone().sub(mid);return Math.atan2(d.dot(w),d.dot(u));};
        kept.push([...cut].sort((a,b)=>turn(a)-turn(b)));
      }
      faces=kept;
    }
    const all=faces.flat(),centre=all.reduce((s,p)=>s.add(p),V()).divideScalar(all.length),position=[],normal=[],whole=[];
    let volume=0;
    const n=V(),e=V();
    for(const face of faces)for(let i=1;i+1<face.length;i++){
      const [a,b,c]=[face[0],face[i],face[i+1]];
      n.subVectors(b,a).cross(e.subVectors(c,a));
      const six=n.dot(e.subVectors(a,centre));if(n.lengthSq()<1e-12)continue;
      volume+=Math.abs(six)/6;n.normalize();if(six<0)n.negate();
      for(const p of six<0?[a,c,b]:[a,b,c]){
        e.subVectors(p,centre).multiplyScalar(.985);
        position.push(e.x,e.y,e.z);normal.push(n.x,n.y,n.z);whole.push(p.x,p.y,p.z);
      }
    }
    const geo=new T.BufferGeometry();
    for(const [name,list] of [['position',position],['normal',normal],['whole',whole]])geo.setAttribute(name,new T.Float32BufferAttribute(list,3));
    return {geo,centre,volume,points:position};
  });
}

// `reach()`: what the ice needs from the rest of the kitchen, handed over once it is ready:
// { phys, vessels(), below(point), rain(point, ml): water that drips from it }.
export function createIce(parent,pass,sound,budget,camera){
  let reach=null;
  const m=crystal(pass);
  const cores=finish(0xe9f6fd,0,.38,{transparent:true,opacity:.18,depthWrite:false});
  const pearl=finish(0xfcffff,.1,.2,{transparent:true,opacity:.66,depthWrite:false});
  const geo=new RoundedBoxGeometry(1,1,1,5,.127),pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const f=.997+.009*Math.sin(9*x+11*z+5*y)+.004*Math.cos(23*z-8*x);
    pos.setXYZ(i,x*f,y*f-.056*Math.max(0,y)*(1-clamp((x*x+z*z)*5)),z*f);
  }
  geo.computeVertexNormals();geo.setAttribute('whole',pos.clone());
  const tmp=new T.Object3D(),matrix=new T.Matrix4(),size=V(),none=new T.Matrix4().makeScale(0,0,0);
  const core=new T.IcosahedronGeometry(.31,1).scale(.87,.97,.72).translate(0,-.045,.03);
  const bubbles=mergeGeometries(Array.from({length:17},(_,j)=>{
    const a=j*8.41+1.06,r=.09+.18*Math.sin(17.4*a),s=.009+.016*(.5+.5*Math.cos(a*7));
    return new T.SphereGeometry(1,5,4).scale(s,s*1.6,s).translate(Math.sin(a)*r,Math.cos(a*15)*.26,Math.cos(a)*r);
  }));
  const batch=(name,g,material,count,order)=>{
    const o=new T.InstancedMesh(g,material,count);
    o.name=name;o.layers.set(1);o.renderOrder=order;o.frustumCulled=false;o.raycast=()=>{};
    o.setMatrixAt(0,none);o.count=1;o.visible=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.userData.liquid_kind='ice';parent.add(o);return o;
  };
  const cubesDrawn=batch('Ice cubes',geo,m,MOST,7),coresDrawn=batch('Ice cores',core,cores,MOST,8),bubblesDrawn=batch('Ice bubbles',bubbles,pearl,MOST,8);
  const cuts=pieces(),solid=cuts.reduce((s,c)=>s+c.volume,0),bitsDrawn=cuts.map((c,i)=>batch('Ice piece '+i,c.geo,m,BROKEN,7));
  const splinter=new T.OctahedronGeometry(1).scale(1,.42,.66);splinter.computeVertexNormals();splinter.setAttribute('whole',splinter.attributes.position.clone());
  const crumbsDrawn=batch('Ice splinters',splinter,m,CRUMBS,7);
  for(const o of [cubesDrawn,...bitsDrawn,crumbsDrawn]){o.userData.refracts=true;pass.sources.push(o);}

  const cubes=[],bits=[],crumbs=[],tubs=new Map();
  const dv=V(),sep=V(),axis=V(),here=V(),deltaQ=new T.Quaternion(),nodeQ=new T.Quaternion(),at=V(),way=V(),turnQ=new T.Quaternion();
  let clock=0,silent=0;

  /* ---- In a vessel ----------------------------------------------------------------- */
  // A vessel with ice in it: { node, name, base: height of its floor, top: of its rim, radius(y),
  //   x, z: its axis, all in its own frame; sea(up): how high the liquid stands over the middle of
  //   the floor, along the vertical, or null; melt(g); settle(ml under the surface); heavy, held }
  function tub(t){
    Object.assign(t,{x:0,z:0,cubes:[],up:V(0,1,0),accel:V(),speed:V(),last:V(),tracked:false,...t});
    tubs.set(t.node,t);return t;
  }
  function tubOf(r){
    if(tubs.has(r.body))return tubs.get(r.body);
    const mouth=r.body.worldToLocal(r.mouth(at)),inside=reach.phys.hollow(r.name),depth=r.depth??.08,flat=V();
    let owed=0;
    return tub({node:r.body,name:r.name,receiver:r,x:mouth.x,z:mouth.z,top:mouth.y,base:Math.min(inside?.base??mouth.y-depth,mouth.y-.02),
      radius:inside?.radius??(()=>r.radius),
      sea(up){
        if(r.ml()<1)return null;
        if(r.jet.to)reach.surface(r.jet.to,flat);else r.jet.at.getWorldPosition(flat);
        r.body.worldToLocal(flat);flat.x-=this.x;flat.y-=this.base;flat.z-=this.z;return flat.dot(up);
      },
      melt(g){owed+=g;if(owed>.06){r.add(owed,'water');owed=0;}}});
  }
  const seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
  function bump(t,v){
    if(v<.34||silent>0)return;
    silent=.065;t.jolt?.(v);sound.hit('glass',clamp(v*.29,.07,.57));
  }
  // Half of the room a rounded cube takes along a direction: its inset box and the radius of its edges.
  const half=(c,x,y,z)=>{axis.set(x,y,z).applyQuaternion(deltaQ.copy(c.q).invert());return (.127+.373*(Math.abs(axis.x)+Math.abs(axis.y)+Math.abs(axis.z)))*c.side;};
  function solve(t,dt){
    // Archimedes, water drag, moving wall impulses and latent heat, in SI units.
    const {cubes:list,up,accel,base,top}=t,h=t.sea(up);
    let disp=0;
    for(let i=list.length-1;i>=0;i--){
      const c=list[i],{p,v,spin}=c;
      (c.was??=V()).copy(p);c.leans=false;
      const sub=c.sub=h===null?0:clamp(.5+(h-(p.x*up.x+(p.y-base)*up.y+p.z*up.z))/c.side);
      if(sub>.05&&!c.wet){c.wet=true;t.plunge?.(c);}
      disp+=sub*displacement(c);
      const melt=Math.min(c.mass,(.023+sub*.046*(t.warmth?.()??12))*dt);
      t.melt(melt);c.mass-=melt;
      if(c.mass<=.05){t.melt(c.mass);drop(c);list.splice(i,1);continue;}
      c.side=Math.cbrt(c.mass/GRAMS);
      v.addScaledVector(up,dt*9.81*(sub/.917-1));
      v.addScaledVector(accel,-dt);v.multiplyScalar(Math.exp(-dt*(.1+sub*9)));
      spin.multiplyScalar(Math.exp(-dt*(.32+sub*4)));
      p.addScaledVector(v,dt);
      const w=spin.length();
      if(w>.0005)c.q.premultiply(deltaQ.setFromAxisAngle(axis.copy(spin).normalize(),w*dt)).normalize();
    }
    t.settle?.(disp);
    for(let pass=0;pass<4;pass++)for(let i=0;i<list.length;i++){
      const a=list[i],{p,v,spin}=a;
      for(let j=0;j<i;j++){
        const b=list[j],len=sep.subVectors(p,b.p).length(),overlap=.552*(a.side+b.side)-len;
        if(overlap<=0||!len)continue;
        sep.divideScalar(len);
        const f=b.mass/(a.mass+b.mass);
        p.addScaledVector(sep,overlap*f);b.p.addScaledVector(sep,-overlap*(1-f));
        a.falling=false;a.leans=b.leans=true;
        const s=dv.subVectors(v,b.v).dot(sep);
        if(s<0){
          const back=s<-KNOCK?1.26:1;
          v.addScaledVector(sep,-back*s*f);b.v.addScaledVector(sep,back*s*(1-f));
          if(back>1){spin.addScaledVector(axis.crossVectors(sep,dv),1.7);bump(t,-s);}
        }
      }
      const radial=Math.hypot(p.x,p.z),reachOut=radial>1e-6?half(a,p.x/radial,0,p.z/radial):0;
      if(p.y<top){
        a.falling=false;
        const limit=t.radius(p.y)-reachOut-.025*a.side;
        // Too narrow for it further down: there it rests on the sloping wall.
        if(limit<0){p.y+=Math.min(.004,-limit);p.x*=.8;p.z*=.8;if(v.dot(up)<0)v.multiplyScalar(.6);}
        else if(radial>limit){
          sep.set(p.x,0,p.z).divideScalar(radial);p.addScaledVector(sep,limit-radial);a.leans=true;
          const s=v.dot(sep);
          if(s>KNOCK){v.addScaledVector(sep,-1.31*s);spin.y+=s*4;bump(t,s);}
          else if(s>0)v.addScaledVector(sep,-s);
        }
      }else if(radial>1e-6){
        // Above the rim it can lie on the edge, and roll over it.
        const ring=t.radius(top)+.0025;
        sep.set(p.x*(1-ring/radial),p.y-top,p.z*(1-ring/radial));
        const len=sep.length(),deep=.545*a.side-len;
        if(deep>0&&len>1e-6){
          sep.divideScalar(len);p.addScaledVector(sep,deep);
          const s=v.dot(sep);if(s<0){v.addScaledVector(sep,-1.2*s);bump(t,-s);}
          a.falling=false;a.leans=true;
        }
      }
      const floor=base+half(a,0,1,0);
      if(p.y<floor){
        p.y=floor;a.leans=true;
        if(v.y<0){bump(t,-v.y);v.y*=v.y<-KNOCK?-.23:0;v.x*=.78;v.z*=.78;spin.multiplyScalar(.74);}
      }
    }
    // What leans on something stops turning, and rubs: out of the water, in a vessel that stands
    // upright, it takes more than a crawl to move it. Without that a full glass shuffled for ever.
    const rub=HOLD*dt*clamp((up.y-.94)*20);
    for(const c of list)if(c.leans){
      c.spin.multiplyScalar(Math.exp(-dt*14));
      const crawl=rub*(1-c.sub),gone=dv.subVectors(c.p,c.was).length();
      if(gone<crawl){const f=gone<.2*crawl?0:gone/crawl;c.p.copy(c.was).addScaledVector(dv,f);c.v.multiplyScalar(f);}
    }
    // Over the rim: it is on its own.
    for(let i=list.length-1;i>=0;i--){
      const c=list[i],{p}=c;
      if(p.y>top&&(Math.hypot(p.x,p.z)>t.radius(top)+.0035||!c.falling&&p.y>top+.8*c.side)){list.splice(i,1);loosen(c,t);}
    }
  }
  // Where the vessel is and how it moves. What is carried is carried with care.
  function track(t,dt){
    t.node.updateWorldMatrix(true,false);
    const e=t.node.matrixWorld.elements;
    t.up.set(e[1],e[5],e[9]).normalize();
    here.setFromMatrixPosition(t.node.matrixWorld);
    if(!t.tracked){t.last.copy(here);t.tracked=true;t.speed.set(0,0,0);}
    dv.subVectors(here,t.last).divideScalar(dt);
    t.accel.subVectors(dv,t.speed).divideScalar(dt);
    if(t.held?.()??t.node.parent===camera){t.accel.y=0;t.accel.clampLength(0,3.2);}
    else t.accel.clampLength(0,30);
    t.speed.copy(dv);t.last.copy(here);
    t.accel.applyQuaternion(nodeQ.setFromRotationMatrix(matrix.extractRotation(t.node.matrixWorld)).invert());
  }

  /* ---- On its own ------------------------------------------------------------------- */
  // From the frame of the vessel to the world.
  function outside(c,t){
    t.node.updateWorldMatrix(true,false);
    nodeQ.setFromRotationMatrix(matrix.extractRotation(t.node.matrixWorld));
    c.p.x+=t.x;c.p.z+=t.z;t.node.localToWorld(c.p);
    c.q.premultiply(nodeQ);c.v.applyQuaternion(nodeQ).addScaledVector(t.speed,1);c.spin.applyQuaternion(nodeQ);
  }
  function loosen(c,t){
    if(t){outside(c,t);c.left=t;c.since=.35;}
    c.tub=null;c.wet=false;
    if(!reach?.phys){drop(c);return;}
    c.v.clampLength(0,9);
    c.body=reach.phys.ice({position:c.p,quaternion:c.q,side:c.side,velocity:c.v,spin:c.spin.clampLength(0,30),from:t?.name});
  }
  const drop=c=>{c.body?.dispose();c.body=null;const i=cubes.indexOf(c);if(i>=0)cubes.splice(i,1);};
  // Into the vessel whose mouth it falls through.
  function caught(c){
    for(const r of reach.vessels()){
      if(r.radius<.019||r.open&&!r.open()||!seen(r.body))continue;
      const e=r.body.matrixWorld.elements;if(e[5]<.6)continue;
      sep.subVectors(c.p,r.mouth(at));axis.set(e[4],e[5],e[6]).normalize();
      const over=sep.dot(axis),aside=Math.sqrt(Math.max(0,sep.lengthSq()-over*over));
      if(over>.6*c.side||over<-(r.depth??.08)||aside>r.radius-.3*c.side)continue;
      if(c.since>0&&c.left?.node===r.body)continue;
      c.body.velocity(way);if(way.dot(axis)>.25)continue;
      const t=tubOf(r);
      c.body.velocity(c.v);c.body.spin(c.spin);c.body.dispose();c.body=null;
      into(t,c);return true;
    }
    return false;
  }
  // From the world to the frame of the vessel.
  function into(t,c){
    t.node.updateWorldMatrix(true,false);
    nodeQ.setFromRotationMatrix(matrix.extractRotation(t.node.matrixWorld)).invert();
    t.node.worldToLocal(c.p);c.p.x-=t.x;c.p.z-=t.z;
    c.v.sub(t.speed).applyQuaternion(nodeQ);c.spin.applyQuaternion(nodeQ);c.q.premultiply(nodeQ);
    c.tub=t;c.falling=c.p.y>t.top;c.wet=false;t.cubes.push(c);
  }
  // It hit something hard: its pieces fly apart, and splinters with them.
  function smash(c,blow){
    c.body.velocity(way);
    while(bits.length>=(BROKEN-1)*BITS){reach.rain(bits[0].p,bits[0].mass);melted(bits[0]);}
    const slots=bitsDrawn.map((_,i)=>bits.filter(b=>b.kind===i).length);
    cuts.forEach((cut,kind)=>{
      if(slots[kind]>=BROKEN)return;
      const p=cut.centre.clone().multiplyScalar(c.side).applyQuaternion(c.q),v=p.clone().setY(0);
      if(v.lengthSq()<1e-9)v.set(rnd(-1,1),0,rnd(-1,1));
      v.normalize().multiplyScalar(rnd(.1,.42)*Math.min(5,blow));v.y=rnd(.04,.24)*Math.min(5,blow);
      v.addScaledVector(way,.35);p.add(c.p);p.y+=.002;
      const b={kind,p,q:c.q.clone(),side:c.side,mass:c.mass*cut.volume/solid,share:cut.volume/solid,owed:0};
      b.body=reach.phys.ice({position:p,quaternion:c.q,side:c.side,velocity:v,spin:V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(6*blow),points:cut.points});
      bits.push(b);
    });
    const floor=c.p.y-c.side*.5,count=Math.round(22*budget());
    for(let i=0;i<count;i++){
      if(crumbs.length>=CRUMBS)crumbs.shift();
      const a=rnd(0,6.283),out=rnd(.2,.62)*Math.min(5,blow);
      crumbs.push({p:c.p.clone().add(V(Math.cos(a)*.008,rnd(-.008,.004),Math.sin(a)*.008)),v:V(Math.cos(a)*out,rnd(.1,.42)*Math.min(5,blow),Math.sin(a)*out),
        q:new T.Quaternion().setFromEuler(new T.Euler(rnd(0,6),rnd(0,6),0)),spin:V(rnd(-20,20),rnd(-20,20),rnd(-20,20)),size:rnd(.0005,.0021),floor,life:rnd(9,22)});
    }
    sound.ice?.(Math.min(1,blow/4.4),true);
    drop(c);
  }
  const melted=b=>{b.body.dispose();bits.splice(bits.indexOf(b),1);};
  // Ice lying about turns to water, slowly, and leaves it where it lies.
  function thaw(c,dt,share=1,haste=1){
    const g=Math.min(c.mass,.014*haste*Math.pow(c.mass,2/3)*dt);
    c.mass-=g;c.owed=(c.owed||0)+g;
    c.side=Math.cbrt(c.mass/(GRAMS*share));
    if(c.owed>.07){reach.rain(way.copy(c.p).setY(c.p.y-Math.min(.35*c.side,.008)),c.owed);c.owed=0;}
    c.body.melt(c.side);
    return c.mass>.12;
  }

  /* ---- Every frame ------------------------------------------------------------------- */
  const order=[];
  function draw(){
    camera.getWorldPosition(here);order.length=0;
    for(const c of cubes){
      matrix.compose(c.p,c.q,size.setScalar(c.side));
      if(c.tub){tmp.position.set(c.tub.x,0,c.tub.z);tmp.quaternion.identity();tmp.scale.setScalar(1);tmp.updateMatrix();matrix.premultiply(tmp.matrix).premultiply(c.tub.node.matrixWorld);}
      (c.world??=new T.Matrix4()).copy(matrix);
      c.far=here.distanceToSquared(at.setFromMatrixPosition(matrix));order.push(c);
    }
    order.sort((a,b)=>b.far-a.far);
    order.forEach((c,i)=>{for(const o of [cubesDrawn,coresDrawn,bubblesDrawn])o.setMatrixAt(i,c.world);});
    for(const o of [cubesDrawn,coresDrawn,bubblesDrawn]){o.count=order.length;o.visible=order.length>0;if(o.visible)o.instanceMatrix.needsUpdate=true;}
    for(const o of bitsDrawn)o.count=0;
    for(const b of bits){const o=bitsDrawn[b.kind];o.setMatrixAt(o.count++,matrix.compose(b.p,b.q,size.setScalar(b.side)));}
    for(const o of bitsDrawn){o.visible=o.count>0;if(o.visible)o.instanceMatrix.needsUpdate=true;}
    crumbs.forEach((c,i)=>crumbsDrawn.setMatrixAt(i,matrix.compose(c.p,c.q,size.setScalar(c.size*Math.min(1,c.life/4)))));
    crumbsDrawn.count=crumbs.length;crumbsDrawn.visible=crumbs.length>0;if(crumbsDrawn.visible)crumbsDrawn.instanceMatrix.needsUpdate=true;
  }
  function update(dt){
    if(!dt)return;
    clock+=dt;silent-=dt;
    for(const t of tubs.values()){
      // Broken, or burnt away: what was in it goes on by itself.
      if(!seen(t.node)){for(const c of t.cubes.splice(0)){c.v.add(V(rnd(-.3,.3),rnd(0,.25),rnd(-.3,.3)));loosen(c,t);}t.tracked=false;continue;}
      const iced=t.cubes.length>0;
      if(iced||t.iced)t.receiver?.tank?.iced?.(t.iced=iced);
      if(!iced&&!t.awake?.()){t.tracked=false;continue;}
      track(t,dt);
      const n=Math.ceil(dt*180);
      for(let i=0;i<n;i++)solve(t,dt/n);
    }
    for(let i=cubes.length-1;i>=0;i--){
      const c=cubes[i];if(!c?.body)continue;
      c.since-=dt;
      const blow=c.body.read(c.p,c.q);
      if(blow>BREAKS){smash(c,blow);continue;}
      if(blow>.45&&silent<=0){silent=.05;sound.ice?.(Math.min(1,blow/3.5),false);}
      // One that has lain still for a while is in no mouth (it cannot go back at once into the one it left).
      c.rest=c.body.still?(c.rest??0)+dt:0;
      if(c.rest<.6&&caught(c))continue;
      if(!thaw(c,dt)){reach.rain(c.p,c.mass+c.owed);drop(c);}
    }
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i],blow=b.body.read(b.p,b.q);
      if(blow>.9&&silent<=0){silent=.05;sound.ice?.(.25*Math.min(1,blow/3),false);}
      // With a great many about, the oldest melt in seconds, to make room.
      if(!thaw(b,dt,b.share,i<bits.length-(BROKEN-5)*BITS?25:1)){reach.rain(b.p,b.mass+b.owed);melted(b);}
    }
    for(let i=crumbs.length-1;i>=0;i--){
      const c=crumbs[i];c.life-=dt;
      if(c.life<=0){crumbs.splice(i,1);continue;}
      if(c.lies)continue;
      c.v.y-=9.81*dt;c.p.addScaledVector(c.v,dt);
      const w=c.spin.length();if(w>.01)c.q.premultiply(deltaQ.setFromAxisAngle(axis.copy(c.spin).divideScalar(w),w*dt)).normalize();
      if(c.p.y<c.floor+c.size*.5&&c.v.y<0){
        c.p.y=c.floor+c.size*.5;c.v.y*=-.24;c.v.x*=.55;c.v.z*=.55;c.spin.multiplyScalar(.5);
        if(c.v.lengthSq()<.02)c.lies=true;
      }
    }
    if(cubes.length||cubesDrawn.visible||bits.length||bitsDrawn[0].visible||crumbs.length||crumbsDrawn.visible)draw();
  }
  // A new cube at a place of the world. With all of them in use, the one that has been lying about
  // the longest makes room. Null when all are in glasses.
  function make(point){
    if(cubes.length>=MOST){const old=cubes.find(c=>c.body);if(!old)return null;reach.rain(old.p,old.mass);drop(old);}
    const a=clock*17+cubes.length*2.4,c={p:point.clone(),v:V(.061*Math.cos(a),-.31,.065*Math.sin(a)),q:new T.Quaternion().setFromEuler(new T.Euler(a*.7,a,.22)),
      spin:V(4+Math.sin(a)*4,3*Math.cos(a),7*Math.sin(a)),side:.024+.0025*Math.random(),since:0,tub:null,body:null,owed:0,world:null};
    c.p.x+=.005*Math.sin(a);c.p.z+=.005*Math.cos(a);
    c.mass=c.side**3*GRAMS;cubes.push(c);return c;
  }
  return {tub,update,
    connect(api){reach=api;},
    // One that falls from the dispenser: into the open vessel under it, or onto the tray.
    fall(point){
      const c=make(point);if(!c)return false;
      const r=reach?.below(point);
      if(r)into(tubOf(r),c);else loosen(c,null);
      return true;
    },
    // Straight into a vessel, from above it.
    put(t){
      const c=make(t.node.localToWorld(at.set(t.x,t.top+.11,t.z)));if(!c)return false;
      into(t,c);return true;
    },
    // What is in a vessel, or without one all the ice there is.
    clear(node){
      if(!node){for(const t of tubs.values())t.cubes.length=0;for(const c of [...cubes])drop(c);for(const b of [...bits])melted(b);crumbs.length=0;return;}
      const t=tubs.get(node);if(t){for(const c of t.cubes.splice(0))drop(c);t.tracked=false;}
    },
    grams:node=>(tubs.get(node)?.cubes??[]).reduce((s,c)=>s+c.mass,0),
    // For the tests: every cube with where it is, the pieces of the broken ones, and their water still to come (g).
    list:()=>cubes.map(c=>({in:c.tub?.name??null,at:c.tub?c.tub.node.localToWorld(c.p.clone().add(V(c.tub.x,0,c.tub.z))).toArray():c.p.toArray(),side:c.side,mass:c.mass})),
    stats:()=>({cubes:cubes.length,loose:cubes.filter(c=>c.body).length,pieces:bits.length,splinters:crumbs.length,
      grams:cubes.reduce((s,c)=>s+c.mass+(c.owed||0),0)+bits.reduce((s,b)=>s+b.mass+b.owed,0),awake:[...cubes,...bits].filter(c=>c.body&&!c.body.still).length}),
    pieces:()=>bits.map(b=>({at:b.p.toArray(),mass:b.mass}))};
}

/* ---- The tumbler of the dispenser ----------------------------------------------------- */
const base=.008, radius=.037, height=.126, BRIM=height-.0012;
const mlPerM=Math.PI*radius**2*1e6;
export const tumbler=column(()=>radius,height-base);   // what the glass holds, from its floor up

export function iceGlass(parent,M,ice,sound,budget){
  const cup=group(parent,0,0,0,'IceGlass');
  const pane=M.glass.clone();pane.onBeforeCompile=M.glass.onBeforeCompile;pane.opacity=.064;pane.envMapIntensity=1.96;
  const wall=shell(cup,pane,[[0,0],[.036,0],[.039,.004],[.041,height],[.038,height],[.036,base],[0,base]]);
  wall.renderOrder=12;
  ring(cup,M.rim,.0395,.00124,height).renderOrder=13;
  ring(cup,M.rim,.037,.0026,.004).renderOrder=13;
  // Keep the submerged part visible through the tumbler. The liquid blends
  // after the ice, so the top cannot erase submerged faces in the depth buffer.
  // Once it is dark or milky it hides the floor and the far wall of the glass (see update).
  const wet=drink();wet.depthWrite=false;
  const water=cyl(cup,wet,.0365,1,0,0,0,.0377);
  water.renderOrder=9;
  const surface=ring(cup,M.rim,.0366,.00095,.005);surface.renderOrder=10;
  const top=cyl(cup,M.water,.0368,.00033,0);top.renderOrder=10;
  const wave=ring(cup,M.rim,1,.035,.05);wave.renderOrder=11;wave.visible=false;wave.scale.setScalar(.004);
  let age=1;
  const lid=group(cup,0,base);
  const tip=group(cup,.037,height);
  const tmp=new T.Object3D();
  // Condensation on the outside of a cold tumbler.
  const dew=new T.InstancedMesh(new T.SphereGeometry(1,7,5),M.rim,108);
  dew.layers.set(1);dew.renderOrder=14;cup.add(dew);
  for(let i=0;i<108;i++){
    const a=i*2.4,h=.013+.085*(.5+.5*Math.sin(i*34.394)),r=.039+.002*h/height;
    tmp.position.set(Math.sin(a)*r,h,Math.cos(a)*r);
    tmp.scale.setScalar(.00031+.00052*(.5+.5*Math.sin(i*531)));tmp.scale.y*=1.28;tmp.updateMatrix();dew.setMatrixAt(i,tmp.matrix);
  }
  // Neither what it holds nor the dew is part of the glass: they do not break, burn or stop anything.
  for(const o of [water,surface,top,wave,dew])o.userData.liquid_kind='water';
  const mix=mixture(),look=makeLook();
  let swirl=0,ml=0,temp=4,level=base,clock=0,shake=0,frost=0,over=0,disp=0,spill=null;
  const tub=ice.tub({node:cup,name:'IceGlass',base,top:height,radius:()=>radius,warmth:()=>temp,awake:()=>ml>0,
    sea(up){
      if(ml<=0)return null;
      return up.y>.9996?level-base:tumbler.surface(tumbler.volume(level-base),Math.sqrt(Math.max(0,1-up.y*up.y)),up.y);
    },
    melt(g){ml+=g;temp=Math.max(0,temp-g*(79.8+temp)/Math.max(ml,1));},
    settle(d){disp=d;stand();},
    plunge(c){shake=1;age=0;wave.position.x=c.p.x*.25;wave.position.z=c.p.z*.25;},
    jolt(v){shake=Math.min(1,shake+v*.41);}});
  const {accel}=tub;
  // How high it stands, with the ice in it. What does not fit goes over the rim.
  function stand(){
    level=base+(ml+disp)/mlPerM;
    if(level<=BRIM)return;
    const out=Math.min(ml,(level-BRIM)*mlPerM);
    ml-=out;over+=out;level=base+(ml+disp)/mlPerM;
  }
  function reset(){
    ml=clock=shake=frost=swirl=over=disp=0;copyMix(mix,PURE.water);age=1;wave.visible=false;level=base;temp=4;
    water.visible=top.visible=surface.visible=dew.visible=false;
    ice.clear(cup);lid.position.y=base;
  }
  function add(amount,kind='water',temperature=4,from=PURE[kind]||PURE.water){
    amount=Math.min(amount,Math.max(0,mlPerM*(BRIM-level)));
    if(amount<=0)return 0;
    temp=(temp*ml+temperature*amount)/(ml+amount);
    swirl=Math.min(1,swirl+Math.min(1,stirIn(mix,ml,from,amount))*amount/(ml+amount)*5);
    ml+=amount;level+=amount/mlPerM;
    shake=Math.min(1,shake+amount*.024);
    return amount;
  }
  // `amount` goes in and as much runs over: what comes out is a little of everything that was there.
  function rinse(amount,from){swirl=Math.min(1,swirl+.2);stirIn(mix,ml,from,amount);return copyMix({},mix);}
  function update(dt){
    if(!dt)return;
    clock+=dt;
    if(!tub.cubes.length)disp=0;
    if(!ml&&!tub.cubes.length){lid.position.y=level=base;water.visible=top.visible=surface.visible=wave.visible=false;return;}
    stand();
    if(over>.01){const all=over;over=0;spill?.(all,copyMix({},mix));}
    shake*=Math.exp(-dt*2.75);
    const h=Math.max(.0001,level-base);
    water.visible=top.visible=surface.visible=ml>.05&&h>.00045;
    water.scale.y=h;water.position.y=base+h*.5;
    // Tipped, the water stays level.
    const m=cup.matrixWorld.elements,cos=m[5];
    wet.uniforms.cut.value=1e9;
    if(cos<.9996&&h>.00045){
      water.scale.y=height-base-.001;water.position.y=base+.5*water.scale.y;
      wet.uniforms.cut.value=m[13]+base*cos+tumbler.surface(tumbler.volume(h),Math.sqrt(1-cos*cos),cos);
      top.visible=surface.visible=false;
    }
    top.position.y=surface.position.y=lid.position.y=level;
    top.rotation.z=surface.rotation.z=.064*shake*Math.sin(23*clock)+.009*clamp(accel.x,-10,10);
    age+=dt;wave.visible=age<.27&&water.visible;
    if(wave.visible){wave.position.y=level+.00085;wave.scale.setScalar(.004+.091*age);}
    swirl*=Math.exp(-dt*.62);
    showLook(wet.uniforms,lookOf(mix,look));
    wet.uniforms.fxSwirl.value=swirl;wet.uniforms.fxClock.value=clock;
    top.visible=top.visible&&mix.coffee+look.cloud<.08;
    wet.depthWrite=mix.coffee+look.cloud>.3;
    if(cos<.9996)wave.visible=false;
    if(temp<10)frost=clamp(frost+.14*dt);
    dew.visible=frost>0;dew.count=Math.round(frost*108*budget());
  }
  reset();
  return {cup,lid,tip,reset,drop:()=>ice.put(tub),add,rinse,update,mix,tub,
    // `f(ml, mix)`: what goes over the rim when the ice pushes it up.
    onSpill(f){spill=f;},
    drain(amount){ml*=clamp(1-amount/(ml||1));if(ml<.001){ml=0;copyMix(mix,PURE.water);}level=base+(ml+disp)/mlPerM;if(!ml)water.visible=surface.visible=top.visible=false;},
    stats(){const {cubes}=tub;return {ml,coffee:ml*Math.min(1,mix.coffee),temp,level,ice:cubes.length,grams:cubes.reduce((v,c)=>v+c.mass,0),heights:cubes.map(c=>c.p.y)};}};
}

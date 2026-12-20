import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {V,clamp,mesh,finish,drink,cyl,ring,shell,group} from './wares.js';
import {column} from './level.js';
import {PURE,mixture,copyMix,stirIn,makeLook,lookOf,showLook} from './blend.js';

// 27 mm freezer cubes. The optical core, fine fissures and bubbles move with
// the crystal. Reuse the existing HDR scene copy rather than a transmission pass.
function crystal(pass){
  const m=finish(0xd4f0f5,0,.086,{transparent:true,opacity:.88,depthWrite:true,ior:1.31,
    clearcoat:.95,clearcoatRoughness:.07,envMapIntensity:1.45});
  m.onBeforeCompile=s=>{
    s.uniforms.iceMap={value:pass.glass.source.texture};
    s.uniforms.screenSize={value:pass.glass.viewport};
    s.vertexShader='varying vec3 crystalP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncrystalP=position;');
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
        float frost=.045+.18*rim+.62*fissure;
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
        diffuseColor.a=clamp(.65+.24*rim+.44*fresnel+.38*fissure,.3,1.);
        #include <opaque_fragment>
      `);
  };
  return m;
}
const base=.008, radius=.037, height=.126;
const mlPerM=Math.PI*radius**2*1e6;
const displacement=c=>c.side**3*9.2e5;
export const tumbler=column(()=>radius,height-base);   // what the glass holds, from its floor up

export function iceGlass(parent,M,pass,sound,budget){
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
  const wave=ring(cup,M.rim,1,.035,.05);wave.renderOrder=11;wave.visible=false;
  let age=1;
  const lid=group(cup,0,base);
  const tip=group(cup,.037,height);
  const m=crystal(pass);
  const cores=finish(0xe9f6fd,0,.38,{transparent:true,opacity:.18,depthWrite:false});
  const pearl=finish(0xfcffff,.1,.2,{transparent:true,opacity:.66,depthWrite:false});
  const geo=new RoundedBoxGeometry(1,1,1,5,.127);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const f=.997+.009*Math.sin(9*x+11*z+5*y)+.004*Math.cos(23*z-8*x);
    pos.setXYZ(i,x*f,y*f-.056*Math.max(0,y)*(1-clamp((x*x+z*z)*5)),z*f);
  }
  geo.computeVertexNormals();
  const tmp=new T.Object3D();
  const all=Array.from({length:10},(_,i)=>{
    const o=mesh(cup,geo,m);o.visible=false;o.renderOrder=7;
    pass.sources.push(o);
    const core=mesh(o,new T.IcosahedronGeometry(.31,1),cores,0,-.045,.03);
    core.scale.set(.87,.97,.72);core.renderOrder=8;
    const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,5,4),pearl,17);
    bubbles.layers.set(1);bubbles.renderOrder=8;o.add(bubbles);
    for(let j=0;j<17;j++){
      const a=j*8.41+i*1.06,r=.09+.18*Math.sin(17.4*a);
      tmp.position.set(Math.sin(a)*r,Math.cos(a*15)*.26,Math.cos(a)*r);
      tmp.scale.setScalar(.009+.016*(.5+.5*Math.cos(a*7)));tmp.scale.y*=1.6;
      tmp.updateMatrix();bubbles.setMatrixAt(j,tmp.matrix);
    }
    return {o,bubbles,v:V(),spin:V(),p:o.position};
  });
  // Condensation on the outside of a cold tumbler.
  const dew=new T.InstancedMesh(new T.SphereGeometry(1,7,5),M.rim,108);
  dew.layers.set(1);dew.renderOrder=14;cup.add(dew);
  for(let i=0;i<108;i++){
    const a=i*2.4,h=.013+.085*(.5+.5*Math.sin(i*34.394)),r=.039+.002*h/height;
    tmp.position.set(Math.sin(a)*r,h,Math.cos(a)*r);
    tmp.scale.setScalar(.00031+.00052*(.5+.5*Math.sin(i*531)));tmp.scale.y*=1.28;tmp.updateMatrix();dew.setMatrixAt(i,tmp.matrix);
  }
  const cubes=[],here=V(),dv=V(),sep=V(),last=V(),speed=V(),accel=V(),axis=V(),deltaQ=new T.Quaternion();
  const mix=mixture(),look=makeLook();
  let swirl=0;
  let ml=0,temp=4,level=base,clock=0,tracked=false,shake=0,silent=0;
  let frost=0;
  function reset(){
    ml=clock=shake=frost=swirl=0;copyMix(mix,PURE.water);age=1;wave.visible=false;level=base;temp=4;tracked=false;
    water.visible=top.visible=surface.visible=dew.visible=false;
    for(const c of cubes)c.o.visible=false;
    cubes.length=0;lid.position.y=base;speed.set(0,0,0);
  }
  function drop(){
    const c=all.find(c=>!c.o.visible);
    if(!c || ml+cubes.reduce((v,x)=>v+displacement(x),0)>420)return false;
    const a=cubes.length*2.4+.3;
    c.side=.024+.0025*Math.random();c.mass=displacement(c)*.917;
    c.p.set(.005*Math.sin(a),.236,.005*Math.cos(a));
    c.v.set(.061*Math.cos(a),-.31,.065*Math.sin(a));
    c.spin.set(4+Math.sin(a)*4,3*Math.cos(a),7*Math.sin(a));
    c.o.rotation.set(a*.7,a,.22);c.o.scale.setScalar(c.side);c.o.visible=true;c.wet=false;
    c.bubbles.count=Math.ceil(17*budget());cubes.push(c);return true;
  }
  function add(amount,kind='water',temperature=4,from=PURE[kind]||PURE.water){
    amount=Math.min(amount,Math.max(0,mlPerM*(height-.006-level)));
    if(amount<=0)return 0;
    temp=(temp*ml+temperature*amount)/(ml+amount);
    swirl=Math.min(1,swirl+Math.min(1,stirIn(mix,ml,from,amount))*amount/(ml+amount)*5);
    ml+=amount;
    shake=Math.min(1,shake+amount*.024);
    return amount;
  }
  function bump(v){
    if(v<.34||silent>0)return;
    silent=.065;shake=Math.min(1,shake+v*.41);
    sound.hit('glass',clamp(v*.29,.07,.57));
  }
  function solve(dt){
    // Archimedes, water drag, moving wall impulses and latent heat, in SI units.
    let disp=0;
    for(let i=cubes.length-1;i>=0;i--){
      const c=cubes[i],{p,v,spin}=c;
      const sub=ml>0?clamp(.5+(level-p.y)/c.side):0;
      if(sub>.05&&!c.wet){c.wet=true;shake=1;age=0;wave.position.x=p.x*.25;wave.position.z=p.z*.25;}
      disp+=sub*displacement(c);
      const melt=Math.min(c.mass,(.023+sub*.046*temp)*dt);
      ml+=melt;
      temp=Math.max(0,temp-melt*(79.8+temp)/Math.max(ml,1));
      c.mass-=melt;
      if(c.mass<=.001){c.o.visible=false;cubes.splice(i,1);continue;}
      c.side=Math.cbrt(c.mass/(.917*9.2e5));c.o.scale.setScalar(c.side);
      v.y+=dt*9.81*(sub/.917-1);
      v.addScaledVector(accel,-dt);v.multiplyScalar(Math.exp(-dt*(.1+sub*9)));
      spin.multiplyScalar(Math.exp(-dt*(.32+sub*4)));
      p.addScaledVector(v,dt);
      const w=spin.length();
      if(w>.0005)c.o.quaternion.premultiply(deltaQ.setFromAxisAngle(axis.copy(spin).normalize(),w*dt));
    }
    level=base+(ml+disp)/mlPerM;
    for(let pass=0;pass<4;pass++)for(let i=0;i<cubes.length;i++){
      const a=cubes[i],{p,v,spin}=a;
      for(let j=0;j<i;j++){
        const b=cubes[j],len=sep.subVectors(p,b.p).length(),overlap=.552*(a.side+b.side)-len;
        if(overlap<=0 || !len)continue;
        sep.divideScalar(len);
        const f=b.mass/(a.mass+b.mass);
        p.addScaledVector(sep,overlap*f);b.p.addScaledVector(sep,-overlap*(1-f));
        const s=dv.subVectors(v,b.v).dot(sep);
        if(s<0){
          v.addScaledVector(sep,-1.26*s*f);b.v.addScaledVector(sep,1.26*s*(1-f));
          spin.addScaledVector(axis.crossVectors(sep,dv),1.7);bump(-s);
        }
      }
      const radial=Math.hypot(p.x,p.z);
      // A rounded cube's support along a direction is its inset box
      // projection plus its corner radius. Project in the cube frame.
      deltaQ.copy(a.o.quaternion).invert();
      axis.set(p.x,0,p.z).normalize().applyQuaternion(deltaQ);
      const side=.127+.373*(Math.abs(axis.x)+Math.abs(axis.y)+Math.abs(axis.z));
      const limit=radius-(side+.025)*a.side;
      if(radial>limit){
        sep.set(p.x,0,p.z).divideScalar(radial);p.addScaledVector(sep,limit-radial);
        const s=v.dot(sep);
        if(s>0){v.addScaledVector(sep,-1.31*s);spin.y+=s*4;bump(s);}
      }
      axis.set(0,1,0).applyQuaternion(deltaQ);
      const floor=base+(.127+.373*(Math.abs(axis.x)+Math.abs(axis.y)+Math.abs(axis.z)))*a.side;
      if(p.y<floor){
        p.y=floor;
        if(v.y<0){bump(-v.y);v.y*=-.23;v.x*=.78;v.z*=.78;spin.multiplyScalar(.74);}
      }
    }
  }

  function update(dt){
    if(!dt)return;
    clock+=dt;silent-=dt;
    // In the world: the glass can also be in the player's hand.
    cup.updateWorldMatrix(true,false);here.setFromMatrixPosition(cup.matrixWorld);
    if(!tracked){last.copy(here);tracked=true;}
    dv.subVectors(here,last).divideScalar(dt);
    accel.subVectors(dv,speed).divideScalar(dt).clampLength(0,10);
    accel.y=0;speed.copy(dv);last.copy(here);
    if(!ml&&!cubes.length)return;
    const n=Math.ceil(dt*180);
    for(let i=0;i<n;i++)solve(dt/n);
    shake*=Math.exp(-dt*2.75);
    const h=Math.max(.0001,level-base);
    water.visible=top.visible=surface.visible=h>.00045;
    water.scale.y=h;water.position.y=base+h*.5;
    // Tipped in the hand, the water stays level.
    const m=cup.matrixWorld.elements,cos=m[5];
    wet.uniforms.cut.value=1e9;
    if(cos<.9996&&h>.00045){
      water.scale.y=height-base-.001;water.position.y=base+.5*water.scale.y;
      wet.uniforms.cut.value=m[13]+base*cos+tumbler.surface(tumbler.volume(h),Math.sqrt(1-cos*cos),cos);
      top.visible=surface.visible=false;
    }
    top.position.y=surface.position.y=lid.position.y=level;
    top.rotation.z=surface.rotation.z=.064*shake*Math.sin(23*clock)+.009*accel.x;
    age+=dt;wave.visible=age<.27;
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
  return {cup,lid,tip,reset,drop,add,update,
    mix,
    drain(amount){ml*=clamp(1-amount/(ml||1));if(ml<.001){ml=0;copyMix(mix,PURE.water);level=base;water.visible=surface.visible=top.visible=false;}},
    stats(){return {ml,coffee:ml*Math.min(1,mix.coffee),temp,level,ice:cubes.length,grams:cubes.reduce((v,c)=>v+c.mass,0),heights:cubes.map(c=>c.p.y)};}};
}

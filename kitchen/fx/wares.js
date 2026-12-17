// Reusable shapes for the removable brewing equipment. Dimensions in metres.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V=(...p)=>new T.Vector3(...p);
export const clamp=(x,min=0,max=1)=>T.MathUtils.clamp(x,min,max);
export const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
export function group(parent,x=0,y=0,z=0,name=''){
  const o=new T.Group();o.position.set(x,y,z);o.name=name;o.layers.set(1);parent.add(o);return o;
}
export function mesh(parent,g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);
  o.layers.set(1);o.position.set(x,y,z);parent.add(o);
  return o;
}
export function box(p,m,w,h,d,x=0,y=0,z=0,r=0){
  return mesh(p,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,x,y,z);
}
export function cyl(p,m,r,h,y,x=0,z=0,top=r,n=48){
  return mesh(p,new T.CylinderGeometry(top,r,h,n),m,x,y,z);
}
export function ring(p,m,r,t,y,x=0,z=0){
  const o=mesh(p,new T.TorusGeometry(r,t,8,56),m,x,y,z);o.rotation.x=Math.PI/2;return o;
}
export function shell(p,m,profile,x=0,y=0,z=0){
  return mesh(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64),m,x,y,z);
}
export function pipe(p,m,r,points){
  const curve=new T.CatmullRomCurve3(points.map(v=>V(...v)));
  return mesh(p,new T.TubeGeometry(curve,Math.max(8,points.length*5),r,12),m);
}
export function label(p,text,w,h,x,y,z,fg='#f8e5bf',bg='#242729'){
  const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);
  const ctx=c.getContext('2d'),map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const write=words=>{
    ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;
    ctx.font='bold '+Math.round(c.height*.54)+'px Arial';ctx.fillText(words,256,c.height*.53,470);
    map.needsUpdate=true;
  };
  write(text);
  const o=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  o.userData.write=write;           // the same label in another language
  return o;
}
export function finish(color,metalness=0,roughness=.32,extra={}){
  return new T.MeshPhysicalMaterial({color,metalness,roughness,...extra});
}
// Beer–Lambert tint and a narrow Fresnel highlight for a single liquid boundary.
// Draw before the glass walls so overlapping, transparent shells retain colour.
export function drink(){
  return new T.ShaderMaterial({transparent:true,depthWrite:true,
    uniforms:{strength:{value:0}},
    vertexShader:`
      varying vec3 N; varying vec3 E; varying vec3 local;
      void main(){
        local=position;
        vec4 p=modelViewMatrix*vec4(position,1.);
        E=-p.xyz; N=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N; varying vec3 E; varying vec3 local;
      uniform float strength;
      void main(){
        vec3 n=normalize(N);
        float mu=clamp(dot(normalize(E),n),0.,1.);
        float fresnel=pow(1.-mu,4.);
        vec3 d=reflect(-normalize(E),n);
        float sparkle=smoothstep(.965,.995,dot(d,normalize(vec3(-.4,.72,.48))));
        float band=smoothstep(.935,1.,abs(d.x))*.15;
        float density=clamp(.98-.8*local.y,.1,1.);
        vec3 coffee=exp(-vec3(2.74,4.39,6.4)*density);
        vec3 base=mix(vec3(.27,.47,.54),coffee,sqrt(strength));
        vec3 rgb=base+vec3(.85,.92,1.)*(.18*fresnel+sparkle*.68+band);
        gl_FragColor=vec4(rgb,clamp(.18+.81*strength+.16*fresnel,.1,.997));
      }`});
}

export function palette(){
  const glass=finish(0xd2e4df,0,.057,{transparent:true,opacity:.14,depthWrite:false,clearcoat:1,envMapIntensity:1.65,side:T.DoubleSide});
  glass.forceSinglePass=true;
  glass.opacity=.082;
  // Window and counter reflections on the walls of thin, blown vessels.
  glass.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float incidence=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float windowPane=smoothstep(.91,.936,abs(reflected.x+.13*reflected.z))*
        (1.-smoothstep(.98,.99,abs(reflected.x+.13*reflected.z)))*
        smoothstep(-.2,.12,reflected.y);
      float rim=pow(1.-incidence,3.);
      float horizon=1.-smoothstep(.03,.24,abs(reflected.y+.1));
      outgoingLight=mix(outgoingLight*.46,vec3(.028,.019,.012),horizon*.88)+
        vec3(1.,.97,.91)*windowPane*.87+totalSpecular*.43;
      diffuseColor.a=clamp(diffuseColor.a+.42*rim+.26*windowPane+.065*horizon,0.,.82);
      #include <opaque_fragment>
    `);
  };
  const rim=glass.clone();rim.opacity=.28;rim.onBeforeCompile=glass.onBeforeCompile;
  const metal=finish(0xe1dcd4,.95,.205,{clearcoat:.3,envMapIntensity:1.25});
  const wood=finish(0x864321,.03,.44,{clearcoat:.21});
  wood.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 woodP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwoodP=position;');
    s.fragmentShader='varying vec3 woodP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float grain=sin(woodP.z*1100.+woodP.y*30.+sin(woodP.x*78.+woodP.z*230.)*3.);
      diffuseColor.rgb*=.91+.13*grain+.06*cos(woodP.z*2970.+grain);
    `);
  };
  return {glass,rim,metal,wood,copper:finish(0xcb784b,.84,.235),brass:finish(0xe9b879,.91,.19),
    black:finish(0x262526,.23,.36),enamel:finish(0xece1d2,.08,.225,{clearcoat:.7}),
    paper:finish(0xeee1c6,0,.91,{side:T.DoubleSide}),rubber:finish(0x211c1a,.01,.62),
    coffee:finish(0x451a09,0,.135,{clearcoat:1}),water:finish(0xbad4da,0,.095,{transparent:true,opacity:.29,clearcoat:1,depthWrite:false})};
}
// Small soft contact shadow for the equipment that wasn't present at bake time.
export function shade(p,w,d,x=0,y=.001,z=0){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.021,.012,.006,.46*(1.-smoothstep(.28,1.,length(v))));}'});
  const o=mesh(p,new T.PlaneGeometry(w,d),m,x,y,z);o.rotation.x=-Math.PI/2;o.raycast=()=>{};return o;
}

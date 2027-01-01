// Reusable shapes for the removable brewing equipment. Dimensions in metres.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DRINK_GLSL, drinkUniforms } from './blend.js';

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
// In a tipped vessel the liquid stays level: `cut` is the height of its surface in the world.
// What is above it is left out, and the far wall seen through the cut is shaded as the surface.
export function drink(){
  return new T.ShaderMaterial({transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...drinkUniforms(),cut:{value:1e9}},
    vertexShader:`
      varying vec3 N; varying vec3 E; varying vec3 local; varying float worldY; varying float edge;
      void main(){
        local=position; edge=normal.y>.9?length(2.*uv-1.):0.; worldY=(modelMatrix*vec4(position,1.)).y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        E=-p.xyz; N=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:DRINK_GLSL+`
      varying vec3 N; varying vec3 E; varying vec3 local; varying float worldY; varying float edge;
      uniform float cut;
      void main(){
        if(worldY>cut||(!gl_FrontFacing&&cut>1e8))discard;
        vec3 n=gl_FrontFacing?normalize(N):normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
        float mu=clamp(dot(normalize(E),n),0.,1.);
        float fresnel=pow(1.-mu,4.);
        vec3 d=reflect(-normalize(E),n);
        float sparkle=smoothstep(.965,.995,dot(d,normalize(vec3(-.4,.72,.48))));
        float band=smoothstep(.935,1.,abs(d.x))*.15;
        float density=clamp(.98-.8*local.y,.1,1.);
        // The cylinder is one metre high before it is scaled: worldY keeps the streaks their size.
        vec4 c=inkDrink(.092*density*(1.-.8*pow(clamp(edge,.001,1.),16.)),inkStreaks(vec3(local.x,worldY,local.z)),vec3(.27,.47,.54),.18+.16*fresnel,vec3(.60,.55,.48),vec3(.90,.83,.75),vec3(1.25));
        // Seen from above, the window lies on the still surface.
        float sheen=gl_FrontFacing&&abs(local.y)<.499?0.:.045*pow(max(0.,dot(d,normalize(vec3(-.3,.80,.52)))),5.);
        gl_FragColor=vec4(c.rgb+mix(vec3(.85,.92,1.),vec3(.8,.7,.6),c.a)*(.18*fresnel+sparkle*.68+band*(1.-.6*c.a))+vec3(1.,.95,.88)*sheen,min(c.a,.997));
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
  const M={glass,rim,metal,wood,copper:finish(0xcb784b,.84,.235),brass:finish(0xe9b879,.91,.19),
    black:finish(0x262526,.23,.36),enamel:finish(0xece1d2,.08,.225,{clearcoat:.7}),
    paper:finish(0xeee1c6,0,.91,{side:T.DoubleSide}),rubber:finish(0x211c1a,.01,.62),
    coffee:finish(0x451a09,0,.135,{clearcoat:1}),water:finish(0xbad4da,0,.095,{transparent:true,opacity:.29,clearcoat:1,depthWrite:false})};
  // Named for fracture.js: when glass breaks, its steel, walnut, brass, bakelite,
  // rubber and copper fittings come away whole instead of shattering with it.
  const names={glass:'Kit glass',rim:'Kit glass rim',metal:'Kit steel',wood:'Kit walnut',copper:'Kit copper',
    brass:'Kit brass',black:'Kit bakelite',enamel:'Kit enamel',paper:'Kit paper',rubber:'Kit rubber',
    coffee:'Kit coffee',water:'Kit water'};
  for(const [key,name] of Object.entries(names))M[key].name=name;
  return M;
}
// A point on the cubic Bézier a→d with handles b and c, at t in 0..1.
export function curve(out,a,b,c,d,t){
  const s=1-t;
  return out.set(0,0,0).addScaledVector(a,s*s*s).addScaledVector(b,3*s*s*t)
    .addScaledVector(c,3*s*t*t).addScaledVector(d,t*t*t);
}
// The same round the foot of a brewing kit: darkest where the piece meets the counter and gone `spread` metres
// further out. w and d are the foot's width and depth; `corner`, the radius of its corners (half of w: a disc).
export function footShade(p,w,d,corner=w/2,strength=.8,spread=.048,x=0,y=.001,z=0){
  const half=new T.Vector2(w/2,d/2);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{foot:{value:new T.Vector4(half.x,half.y,corner,spread)},strength:{value:strength}},
    vertexShader:'uniform vec4 foot;varying vec2 v; void main(){v=(uv*2.-1.)*(foot.xy+foot.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec4 foot;uniform float strength;varying vec2 v;
      void main(){
        float away=max(0.,length(max(abs(v)-foot.xy+foot.z,0.))-foot.z)/foot.w, fade=max(0.,1.-away);
        gl_FragColor=vec4(.021,.012,.006,strength*fade*fade);
      }`});
  const o=mesh(p,new T.PlaneGeometry(w+2*spread,d+2*spread),m,x,y,z);o.rotation.x=-Math.PI/2;o.raycast=()=>{};return o;
}
// Small soft contact shadow for the equipment that wasn't present at bake time.
export function shade(p,w,d,x=0,y=.001,z=0){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.021,.012,.006,.46*(1.-smoothstep(.28,1.,length(v))));}'});
  const o=mesh(p,new T.PlaneGeometry(w,d),m,x,y,z);o.rotation.x=-Math.PI/2;o.raycast=()=>{};return o;
}

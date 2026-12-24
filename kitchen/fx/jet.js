import { Pass } from 'three/addons/postprocessing/Pass.js';
import * as THREE from 'three';

// Falling water. A jet is a sequence of Lagrangian samples, youngest first. Each one carries the flux
// it left the mouth with, how far its waves have grown (`swell`) and where it stands in them (`phase`,
// radians): so everything seen on the jet travels with the water. A thread gathers into drops, sooner
// the thinner it is (Rayleigh and Plateau): crests swell, necks close, and what follows falls as drops.
const sides=12, tau=2*Math.PI, {clamp,lerp,smoothstep}=THREE.MathUtils;
const round=(f,k=1)=>Float32Array.from({length:sides+1},(_,i)=>f(k*i*tau/sides));
const cosine=round(Math.cos), sine=round(Math.sin), cosine3=round(Math.cos,3), sine3=round(Math.sin,3);
const TENSION=7.2e-5;                      // of water, over its density: m³/s²
const PART=1.9;                            // swell at which a crest is a drop of its own
const RINGS=220, TIP=[0,.06,.26,.6,1.1];   // cross-sections in a jet; those of a loose end, in radii
// How readily each liquid parts into drops. Syrup falls as one thread.
const LOOSE={water:1,coffee:.9,milk:.45,caramel:0,vanilla:0};
// Half the width of what it runs out of, where that is a spout. The rest pour over a rim.
const MOUTHS={anc_pour_spout:.0038,Kettle:.0038,anc_press_spout:.006,anc_moka_spout:.0055,MokaPot_Coffee:.0055,
  SyrupCaramel:.0027,SyrupVanilla:.0027,ColdNozzle:.013};
export const mouthOf=name=>MOUTHS[name]??.0075;
const hash=n=>{const s=Math.sin(n*127.1+3.7)*43758.5453;return s-Math.floor(s);};
// Three waves that never line up again: irregular, smooth, within -1 and 1.
export const drift=t=>.5*Math.sin(t*17.3)+.31*Math.sin(t*41.9+1.3)+.19*Math.sin(t*73.1+4.1);

// Radians a second of the waves leaving the mouth: a thread parts every nine radii or so, and a trickle
// lets go one drop at a time.
export function beat(flux,clock){
  const thread=.29/Math.sqrt(flux),drip=flux/8e-8;
  return tau*(1+.42*drift(clock*2.3))*thread*drip/Math.hypot(thread,drip);
}
// How rough a jet is, by its flux: a thin one is smooth as glass, a strong one ropy.
const churn=flux=>clamp(.5*Math.log10(flux/8e-6),0,1);
export function leave(s,flux,phase,clock,oval){
  s.flux=flux;s.phase=phase;s.turn=0;s.oval=oval;
  s.swell=(.01+.09*churn(flux))*(1+.8*drift(clock*1.9))+.88*(1-smoothstep(flux,8e-7,3.4e-6));
}
// The same water a moment later. `mouth` keeps the start of the jet inside the spout.
export function ripen(s,dt,speed,mouth,kind){
  s.r=Math.min(mouth,Math.sqrt(s.flux/(Math.PI*Math.max(.16,speed))));
  const pace=Math.sqrt(TENSION/s.r**3),loose=LOOSE[kind]??1;
  s.turn+=2.45*pace*dt;
  if(s.swell<1)s.swell=Math.min(1,s.swell*Math.exp((loose?.27*loose:-.2)*pace*dt));
  else s.swell+=.55*pace*loose*dt;
}

// One drop, stretched along its way, written straight into the next place of an instanced mesh.
export function layDrop(mesh,x,y,z,dx,dy,dz,across,along){
  const m=mesh.instanceMatrix.array,o=16*mesh.count++,d=Math.hypot(dx,dy,dz);
  if(d>1e-6){dx/=d;dy/=d;dz/=d;}else dy=1;
  let px=dy,py=-dx;const l=Math.hypot(px,py);
  if(l>.02){px/=l;py/=l;}else{px=1;py=0;}
  m[o]=px*across;m[o+1]=py*across;m[o+2]=m[o+3]=0;
  m[o+4]=dx*along;m[o+5]=dy*along;m[o+6]=dz*along;m[o+7]=0;
  m[o+8]=py*dz*across;m[o+9]=-px*dz*across;m[o+10]=(px*dy-py*dx)*across;m[o+11]=0;
  m[o+12]=x;m[o+13]=y;m[o+14]=z;m[o+15]=1;
}

let weave=null;                            // the triangles, the same for every jet
function triangles(){
  if(weave)return weave;
  const ix=new Uint16Array((RINGS-1)*sides*6);let n=0;
  for(let i=0;i<RINGS-1;i++)for(let j=0;j<sides;j++){
    const a=i*(sides+1)+j,b=a+sides+1;
    ix[n++]=a;ix[n++]=a+1;ix[n++]=b;ix[n++]=a+1;ix[n++]=b+1;ix[n++]=b;
  }
  return weave=new THREE.BufferAttribute(ix,1);
}
// `drops()` gives the instanced mesh for what has parted, or nothing when it is full.
export function jetSkin(group,name,material,drops){
  const geometry=new THREE.BufferGeometry(),count=RINGS*(sides+1);
  const attr=n=>new THREE.BufferAttribute(new Float32Array(n*count),n).setUsage(THREE.DynamicDrawUsage);
  const pos=attr(3),norm=attr(3),uv=attr(2),flow=attr(2);
  geometry.setAttribute('position',pos);geometry.setAttribute('normal',norm);geometry.setAttribute('uv',uv);geometry.setAttribute('flow',flow);
  geometry.setIndex(triangles());
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;mesh.frustumCulled=mesh.visible=false;mesh.renderOrder=4;
  mesh.layers.mask=group.layers.mask;mesh.raycast=()=>{};
  group.add(mesh);
  const across=new THREE.Vector3(0,0,1);   // the wide side of the lip
  const X=new Float32Array(RINGS),Y=X.slice(),Z=X.slice(),R=X.slice(),O=X.slice(),C=X.slice(),W=X.slice(),E=X.slice();
  let n=0,path,seg=0,part=0;
  // Finds where a phase is on the path, walking down it.
  function find(phase){
    const last=path.length-2;
    while(seg<last&&path[seg+1].phase>phase)seg++;
    const a=path[seg],b=path[seg+1];
    part=clamp((a.phase-phase)/(a.phase-b.phase||1),0,1);
  }
  const at=key=>path[seg][key]+(path[seg+1][key]-path[seg][key])*part;
  const place=axis=>path[seg].pos[axis]+(path[seg+1].pos[axis]-path[seg].pos[axis])*part;
  // Metres of jet to a radian of its waves, at one end.
  const reach=(a,b)=>Math.max(1e-6,a.pos.distanceTo(b.pos)/Math.max(1e-4,Math.abs(a.phase-b.phase)));
  let top,end,open,impact,above,below;
  function ring(phase,closed){
    if(n>=RINGS)return;
    find(phase);
    const swell=Math.min(PART,at('swell')),d=phase-tau*Math.round(phase/tau),turn=at('turn'),base=at('r');
    let r=0;
    if(!closed){
      if(swell<=1)r=Math.sqrt(Math.max(0,1+swell*Math.cos(d)));
      else{
        // Past the pinch the crest draws in, with the same volume, towards a drop.
        const q=(swell-1)/(PART-1),w=1-.5*q,x=Math.abs(d)/(Math.PI*w);
        if(x<1)r=lerp(Math.SQRT2*Math.cos(x*Math.PI/2),Math.sqrt(1.5/w)*Math.sqrt(1-x*x),q);
      }
      r*=base;
      // In a piece shorter than its two ends, one reaches past the other.
      const up=Math.max(0,(top-phase)*above),down=Math.max(0,(phase-end)*below);
      // It clings to the lip, and where it is cut off or leads the way it ends round.
      if(open)r=Math.max(r*(1+.24*Math.exp(-up/base)),.62*path[0].r*Math.exp(-up/(1.1*path[0].r)));
      else{const c=1.1*base;if(up<c)r*=Math.sqrt(1-(1-up/c)**2);}
      if(!impact){const c=1.25*base;r*=1+.34*Math.exp(-(((down-1.4*base)/(1.7*base))**2));if(down<c)r*=Math.sqrt(1-(1-down/c)**2);}
    }
    X[n]=place('x');Y[n]=place('y');Z[n]=place('z');R[n]=r;
    O[n]=Math.sqrt(1+at('oval')*Math.cos(turn)*Math.exp(-.09*turn));C[n]=phase/tau;
    // A strong jet comes out rough and ropy, and gets rougher on the way.
    const rough=churn(at('flux'))*Math.min(1,.3+3.5*at('age'));
    W[n]=Math.min(1,.02+swell+.75*rough);E[n]=.05*Math.min(1,swell)+.085*rough;n++;
  }
  function parted(k,swell){
    const mesh=drops?.();if(!mesh)return;
    const a=path[seg],b=path[seg+1],time=tau*(b.age-a.age)/(a.phase-b.phase||1);
    const r=Math.cbrt(.2387*at('flux')*time);if(!(r>1e-4))return;
    let dx=b.pos.x-a.pos.x,dy=b.pos.y-a.pos.y,dz=b.pos.z-a.pos.z;
    const span=Math.hypot(dx,dy,dz)||1,speed=span/Math.max(1e-4,b.age-a.age),late=swell-PART,h=hash(k),g=hash(k+.37);
    dx/=span;dy/=span;dz/=span;
    // It rings between long and flat, and strays from the line it came in.
    const e=Math.max(.8,1+(clamp(.25*speed*time/r,.9,2.2)-1)*Math.exp(-.55*late)*Math.cos(1.6*late)+.08*Math.sin(late*1.7+h*6)/(1+.1*late));
    const off=r*Math.min(2.4,.15*late),slip=(g-.5)*.5*speed*time*Math.min(1,late*.2),c=Math.cos(h*tau),s=Math.sin(h*tau);
    const x=place('x')+c*off+dx*slip,y=place('y')+dy*slip,z=place('z')+s*off+dz*slip;
    layDrop(mesh,x,y,z,dx,dy,dz,r/Math.sqrt(e),r*e);
    // The neck leaves a small one behind.
    if(g>.42&&drops()){const t=.5*speed*time,m=r*(.2+.22*h);layDrop(mesh,x-dx*t-s*off*.6,y-dy*t,z-dz*t+c*off*.6,dx,dy,dz,m,m);}
  }
  function begin(){n=0;}
  // One unbroken run of samples. `starts`: its top is at the mouth; `lands`: its foot is on a surface.
  function add(samples,starts,lands){
    const last=samples.length-1;
    if(last<1)return;
    path=samples;seg=0;open=starts;impact=lands;top=samples[0].phase;end=samples[last].phase;
    if(top-end<1e-3)return;
    above=reach(samples[0],samples[1]);below=reach(samples[last-1],samples[last]);
    if(n&&n<RINGS-1){X[n]=X[n-1];Y[n]=Y[n-1];Z[n]=Z[n-1];R[n]=0;O[n]=1;C[n]=0;E[n]=0;W[n++]=0;}
    if(n)ring(top,true);
    const first=Math.round(top/tau),final=Math.round(end/tau);
    let tip=top+1;
    if(!open)for(const t of TIP){tip=top-t*samples[0].r/above;if(tip>end)ring(tip);}
    const stop=impact?end:end+TIP.at(-1)*samples[last].r/below;
    for(let k=first;k>=final;k--){
      const from=Math.min(top,(k+.5)*tau),to=Math.max(end,(k-.5)*tau),was=seg;
      if(to>=from)continue;
      find(clamp(k*tau,end,top));
      const swell=at('swell');
      if(swell>=PART){seg=was;ring(from,true);find(clamp(k*tau,end,top));parted(k,swell);ring(to,true);continue;}
      seg=was;
      const m=k===first||swell>.5?9:swell>.16?6:4;
      for(let j=0;j<m;j++){const phase=from+(to-from)*j/m;if(phase<tip&&phase>stop)ring(phase);}
    }
    if(impact)ring(end);
    else if(at('swell')<PART)for(let i=TIP.length-1;i>=0;i--)ring(end+TIP[i]*samples[last].r/below);
  }
  function finish(){
    mesh.visible=n>1;
    if(!mesh.visible)return;
    const p=pos.array,q=norm.array,t=uv.array,f=flow.array;
    let ux=across.x,uy=across.y,uz=across.z,tx=0,ty=-1,tz=0,o=0,w=0;
    for(let i=0;i<n;i++){
      const a=i?i-1:0,b=i<n-1?i+1:i;
      const dx=X[b]-X[a],dy=Y[b]-Y[a],dz=Z[b]-Z[a],l=Math.hypot(dx,dy,dz);
      if(l>1e-6){tx=dx/l;ty=dy/l;tz=dz/l;}
      // Parallel transport prevents the profile from flipping on a bend.
      let d=tx*ux+ty*uy+tz*uz;
      if(Math.abs(d)>.985){ux=1;uy=uz=0;d=tx;}
      ux-=tx*d;uy-=ty*d;uz-=tz*d;d=1/(Math.hypot(ux,uy,uz)||1);ux*=d;uy*=d;uz*=d;
      const vx=ty*uz-tz*uy,vy=tz*ux-tx*uz,vz=tx*uy-ty*ux;
      const r=R[i],wide=O[i],thin=1/wide,slope=clamp((R[b]-R[a])/Math.max(1e-5,l),-5,5),along=1-i/(n-1);
      const twist=C[i]*8.3+1.9*Math.sin(C[i]*2.1),c3=E[i]*Math.cos(twist),s3=E[i]*Math.sin(twist);
      for(let j=0;j<=sides;j++){
        const c=cosine[j],s=sine[j],lump=1+cosine3[j]*c3-sine3[j]*s3,lean=3*(sine3[j]*c3+cosine3[j]*s3),e=c*wide*r*lump,g=s*thin*r*lump;
        p[o]=X[i]+ux*e+vx*g;p[o+1]=Y[i]+uy*e+vy*g;p[o+2]=Z[i]+uz*e+vz*g;
        const nx=c*thin-s*lean,ny=s*wide+c*lean,k=1/Math.sqrt(nx*nx+ny*ny+slope*slope);
        q[o]=(ux*nx+vx*ny-tx*slope)*k;q[o+1]=(uy*nx+vy*ny-ty*slope)*k;q[o+2]=(uz*nx+vz*ny-tz*slope)*k;
        t[w]=j/sides;t[w+1]=along;f[w]=C[i];f[w+1]=W[i];
        o+=3;w+=2;
      }
    }
    geometry.setDrawRange(0,(n-1)*sides*6);
    for(const [a,l] of [[pos,o],[norm,o],[uv,w],[flow,w]]){a.clearUpdateRanges();a.addUpdateRange(0,l);a.needsUpdate=true;}
  }
  return {mesh,across,begin,add,finish};
}

// Where a jet goes in: the surface climbs it a little and rings run out from it. The harder it hits,
// the higher; never twice the same.
const FOOT=[1.02,1.5,2.3,3.3,4.6],RISE=[.95,.34,.1,.12,0],VEIL=[.95,.8,.42,.2,0],SPOKES=20;
export function jetFoot(group,name,material){
  const geometry=new THREE.BufferGeometry(),count=FOOT.length*(SPOKES+1),ix=[];
  const pos=new THREE.BufferAttribute(new Float32Array(3*count),3).setUsage(THREE.DynamicDrawUsage),norm=pos.clone().setUsage(THREE.DynamicDrawUsage),flow=new THREE.BufferAttribute(new Float32Array(2*count),2).setUsage(THREE.DynamicDrawUsage);
  const uv=new Float32Array(2*count);
  for(let i=0;i<FOOT.length;i++)for(let j=0;j<=SPOKES;j++){
    const a=i*(SPOKES+1)+j,b=a+SPOKES+1;uv[2*a]=j/SPOKES;uv[2*a+1]=i/(FOOT.length-1);
    if(i<FOOT.length-1&&j<SPOKES)ix.push(a,a+1,b,a+1,b+1,b);
  }
  geometry.setAttribute('position',pos);geometry.setAttribute('normal',norm);geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setAttribute('flow',flow);geometry.setIndex(ix);
  const mesh=new THREE.Mesh(geometry,material),up=new THREE.Vector3(0,1,0),h=new Float32Array(FOOT.length);
  mesh.name=name;mesh.frustumCulled=mesh.visible=false;mesh.renderOrder=4;mesh.layers.mask=group.layers.mask;mesh.raycast=()=>{};
  group.add(mesh);
  // `left`: how much of the splash is still there. Clear water fades into the surface; the rest stop short.
  function draw(point,normal,r,power,clock,left=1){
    const clear=mesh.material.userData.water,f=flow.array;
    geometry.setDrawRange(0,(clear?FOOT.length-1:2)*SPOKES*6);
    if(clear){for(let i=0,o=0;i<FOOT.length;i++)for(let j=0;j<=SPOKES;j++){f[o++]=-1;f[o++]=VEIL[i]*Math.min(1,left);}flow.needsUpdate=true;}
    mesh.visible=true;mesh.position.copy(point);mesh.quaternion.setFromUnitVectors(up,normal);
    const p=pos.array,q=norm.array;let o=0;
    for(let j=0;j<=SPOKES;j++){
      const a=j*tau/SPOKES,c=Math.cos(a),s=Math.sin(a);
      // The rim of the splash leans about, a few lobes at a time.
      const lobe=1+.3*Math.sin(3*a+clock*7.3)+.22*Math.sin(5*a-clock*11.9)+.3*drift(clock*.9);
      for(let i=0;i<FOOT.length;i++)
        h[i]=RISE[i]*r*power*lobe+(i&&i<4?.075*r*power*(1+Math.sin(2.1*FOOT[i]-clock*41)):0);
      for(let i=0;i<FOOT.length;i++){
        const b=Math.min(i+1,FOOT.length-1),d=Math.max(0,i-1),slope=(h[b]-h[d])/((FOOT[b]-FOOT[d])*r),l=1/Math.hypot(slope,1),x=FOOT[i]*r*(1+.05*(lobe-1));
        o=3*(i*(SPOKES+1)+j);
        p[o]=c*x;p[o+1]=.0002+h[i];p[o+2]=s*x;q[o]=-slope*c*l;q[o+1]=l;q[o+2]=-slope*s*l;
      }
    }
    pos.needsUpdate=norm.needsUpdate=true;
  }
  return {mesh,draw};
}

// Reuse the glass pass HDR copy target twice on pouring frames. First it
// holds the static kitchen for refraction in the dynamic layer. The glass
// pass then refreshes it with the props and water before drawing the walls.
export class WaterRefraction extends Pass {
  constructor(glass){
    super();
    this.needsSwap=false;
    this.glass=glass;
    this.material=waterOptics(glass);
    this.bead=waterOptics(glass,.3);        // a drop: too small to mirror a window from side to side
    this.sources=[];
  }
  render(renderer,write,read){
    if(!this.sources.some(o=>o.visible&&(o.material===this.material||o.userData.refracts)))return;
    const {copy,source,viewport}=this.glass;
    viewport.set(read.width,read.height);
    copy.material.map=read.texture;
    renderer.setRenderTarget(source);
    copy.render(renderer);
  }
  dispose(){this.material.dispose();this.bead.dispose();}
}

function waterOptics(glass,gleam=1){
  const mat=new THREE.MeshPhysicalMaterial({
    color:0xdcecf1,roughness:.042,ior:1.333,
    transparent:true,opacity:.78,depthWrite:false,envMapIntensity:1.22
  });
  mat.onBeforeCompile=shader=>{
    shader.uniforms.waterBackdrop={value:glass.source.texture};
    shader.uniforms.waterSize={value:glass.viewport};shader.uniforms.gleam={value:gleam};
    // `flow` is where the water stands in the waves of its jet, so the folds of the surface fall with it.
    // Drops do not have it; the foot of a jet has -1 and how much of it shows.
    shader.vertexShader='attribute vec2 flow;varying vec2 waterUV,waterFlow;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n waterUV=uv;waterFlow=flow;');
    shader.fragmentShader='uniform sampler2D waterBackdrop;uniform vec2 waterSize;uniform float gleam;varying vec2 waterUV,waterFlow;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float foot=step(waterFlow.x,-.5),run=max(0.,waterFlow.x)*2.3+step(waterFlow.y,.001)*waterUV.y*4.,rough=min(1.,waterFlow.y)*(1.-foot);
      float helix=6.283*waterUV.x+run*.9+.8*sin(run*.37);
      float fold=(.03+.06*rough)*sin(helix)+(.012+.05*rough)*sin(helix*2.+run*3.1);
      float chop=(.02+.13*rough)*sin(run*5.3+1.7*sin(helix+run))*step(.001,rough);
      normal=normalize(normal+fold*normalize(dFdx(vViewPosition)+1e-6)+chop*normalize(dFdy(vViewPosition)+1e-6));
    `).replace('#include <opaque_fragment>',`
      float incidence=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      vec3 sky=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float horizon=smoothstep(-.22,.35,sky.y);
      float card=smoothstep(.82,.985,-sky.x);
      float grazing=pow(1.-incidence,3.);
      vec3 eye=-normalize(vViewPosition);
      vec3 through=refract(eye,normal,1./1.333);
      vec2 bend=(through.xy-eye.xy)*vec2(waterSize.y/waterSize.x,1.)*.44;
      vec2 hitUV=clamp(gl_FragCoord.xy/waterSize+bend,.002,.998);
      vec2 aa=vec2(1.5/waterSize.x,0.);
      vec3 bg=.5*texture2D(waterBackdrop,hitUV).rgb+
        .25*(texture2D(waterBackdrop,hitUV-aa).rgb+texture2D(waterBackdrop,hitUV+aa).rgb);
      float fresnel=.0204+.9796*pow(1.-incidence,5.);
      outgoingLight=bg*vec3(.91,.965,.978)*(1.-fresnel)*mix(.48,1.09,horizon)+totalSpecular*1.65;
      float key=1.-smoothstep(.025,.115+min(.17,fwidth(sky.x)),abs(sky.x+.65));
      float edge=1.-smoothstep(.03,.14,abs(incidence-.35));
      outgoingLight+=vec3(1.,.982,.95)*(.031*(1.-foot)+gleam*(1.-.8*foot)*(.48*grazing+.97*card+.81*key+.38*edge));
      diffuseColor.a=(.71+.26*grazing)*mix(1.,waterFlow.y,foot);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>'kitchen-water';
  mat.userData.water=true;
  return mat;
}

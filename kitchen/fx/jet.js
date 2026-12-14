import { Pass } from 'three/addons/postprocessing/Pass.js';
import * as THREE from 'three';

// Tubular free surface swept along a sequence of Lagrangian samples.
// Each sample carries the radius implied by its own flux and speed.
const sides=12, tau=2*Math.PI;
const circle=Array.from({length:sides+1},(_,i)=>[Math.cos(i*tau/sides),Math.sin(i*tau/sides)]);
export function jetSkin(group,name,material,capacity=84){
  const geometry=new THREE.BufferGeometry(),count=capacity*(sides+1),ix=[];
  const attr=n=>new THREE.BufferAttribute(new Float32Array(n*count),n).setUsage(THREE.DynamicDrawUsage);
  const pos=attr(3),norm=attr(3),uv=attr(2);
  geometry.setAttribute('position',pos);geometry.setAttribute('normal',norm);geometry.setAttribute('uv',uv);
  for(let i=0;i<capacity-1;i++)for(let j=0;j<sides;j++){
    const a=i*(sides+1)+j,b=a+sides+1;
    ix.push(a,a+1,b,a+1,b+1,b);
  }
  geometry.setIndex(ix);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;mesh.frustumCulled=mesh.visible=false;mesh.renderOrder=4;
  mesh.layers.mask=group.layers.mask;mesh.raycast=()=>{};
  group.add(mesh);
  const t=new THREE.Vector3(),u=t.clone(),v=t.clone(),n=t.clone();
  function draw(samples,open,impact){
    const length=Math.min(capacity,samples.length);
    mesh.visible=length>1;
    if(!mesh.visible)return;
    u.set(0,0,1);
    for(let i=0;i<length;i++){
      const sample=samples[i],a=samples[Math.max(0,i-1)],b=samples[Math.min(length-1,i+1)];
      t.subVectors(b.pos,a.pos).normalize();
      if(Math.abs(t.dot(u))>.985)u.set(1,0,0);
      // Parallel transport prevents the profile from flipping on a bend.
      u.addScaledVector(t,-t.dot(u)).normalize();
      v.crossVectors(t,u);
      const phase=sample.phase, oval=.095*Math.sin(phase*.43);
      const aspect=1+oval, radius=sample.r*(1+.045*Math.sin(phase)+.021*Math.sin(2.36*phase));
      const cap=(i===0&&!open)||(i===length-1&&!impact);
      const taper=cap?.08:1;
      const slope=THREE.MathUtils.clamp((b.r-a.r)/Math.max(.001,a.pos.distanceTo(b.pos)),-.42,.42);
      for(let j=0;j<=sides;j++){
        const [x,y]=circle[j],index=i*(sides+1)+j;
        n.copy(u).multiplyScalar(x*aspect).addScaledVector(v,y/aspect).multiplyScalar(radius*taper).add(sample.pos);
        pos.setXYZ(index,n.x,n.y,n.z);
        n.copy(u).multiplyScalar(x/aspect).addScaledVector(v,y*aspect).addScaledVector(t,cap?(i===0?-1:1):.069*Math.cos(phase)-slope).normalize();
        norm.setXYZ(index,n.x,n.y,n.z);
        uv.setXY(index,j/sides,1-i/(length-1));
      }
    }
    geometry.setDrawRange(0,(length-1)*sides*6);
    pos.needsUpdate=norm.needsUpdate=uv.needsUpdate=true;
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
    this.sources=[];
  }
  render(renderer,write,read){
    if(!this.sources.some(o=>o.visible&&(o.material===this.material||o.parent?.name==='IceGlass')))return;
    const {copy,source,viewport}=this.glass;
    viewport.set(read.width,read.height);
    copy.material.map=read.texture;
    renderer.setRenderTarget(source);
    copy.render(renderer);
  }
  dispose(){this.material.dispose();}
}

function waterOptics(glass){
  const mat=new THREE.MeshPhysicalMaterial({
    color:0xdcecf1,roughness:.042,ior:1.333,
    transparent:true,opacity:.78,depthWrite:false,envMapIntensity:1.22
  });
  mat.onBeforeCompile=shader=>{
    shader.uniforms.waterBackdrop={value:glass.source.texture};
    shader.uniforms.waterSize={value:glass.viewport};
    shader.vertexShader='varying vec2 waterUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n waterUV=uv;');
    shader.fragmentShader='uniform sampler2D waterBackdrop;uniform vec2 waterSize;varying vec2 waterUV;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float helix=6.283*waterUV.x+waterUV.y*19.;
      float fold=.054*sin(helix)+.028*sin(helix*2.7+waterUV.y*13.);
      normal=normalize(normal+fold*normalize(dFdx(vViewPosition)+1e-6));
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
      outgoingLight+=vec3(1.,.982,.95)*(.031+.48*grazing+.97*card+.81*key+.38*edge);
      diffuseColor.a=.71+.26*grazing;
      #include <opaque_fragment>`);
  };
  return mat;
}

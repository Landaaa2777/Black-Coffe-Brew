import {BACK} from './deeper.js';
import * as THREE from 'three';

// Coordinates of the clear opening, in metres. Projecting back along the
// sun vector keeps the patches of sun, airborne dust and shafts registered.
const opening = `
  uniform sampler2D aperture;
  uniform float sunUp;
  vec2 windowUV(vec3 p) {
    return (p.zy + (p.x+2.62)*vec2(.47,.335)-vec2(-1.57,.95))/vec2(1.89,1.48);
  }
  float throughWindow(vec3 p) {
    // Only in the kitchen (behind its back wall is the street), and only while the sun is up.
    return sunUp*textureLod(aperture,windowUV(p),0.).r*smoothstep(-2.66,-2.49,p.x)*smoothstep(-2.46,-2.38,p.z);
  }`;

// The window now faces a covered patio. Soft light from its opening replaces
// the narrow stripes of direct sun that used to fall through this window.
// Project onto the facing wall at x=-3.10 (residence.js) once at load time.
function makeAperture(covered){
  const n=128, values=new Uint8Array(n*n);
  const smooth=(x,a,b)=>THREE.MathUtils.smoothstep(x,a,b);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/(n-1), y=j/(n-1);
    const frame=smooth(Math.min(x,1-x),0,.09)*smooth(Math.min(y,1-y),0,.12);
    let light=.48+.36*y;
    if(covered){
      const z=-1.57+1.89*x+.48*.47, h=.95+1.48*y+.48*.335;
      const reveal=smooth(Math.min(z+1.6,.4-z,h-.975,2.36-h),0,.29);
      const posts=smooth(Math.min(Math.abs(z+.86),Math.abs(z+.14)),0,.19);
      light*=reveal*(.42+.21*posts);
    }
    values[j*n+i]=Math.round(255*frame*light);
  }
  const t=new THREE.DataTexture(values,n,n,THREE.RedFormat);
  t.minFilter=t.magFilter=THREE.LinearFilter;
  t.needsUpdate=true;
  return t;
}

function dust(context,aperture,time,sunUp){
  const {fxGroup,DYNAMIC_LAYER}=context;
  const count=950, points=new Float32Array(count*3);
  let seed=1931;
  for(let i=0;i<points.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    points[i]=seed/4294967296;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(points,3));
  const mat=new THREE.ShaderMaterial({
    uniforms:{aperture,time,sunUp,screenHeight:{value:900}},
    transparent:true,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:opening+`
      uniform float time,screenHeight;
      varying float energy;
      void main(){
        vec3 p=vec3(-2.53+4.6*position.x,.95+1.48*position.y,-1.57+1.89*position.z);
        p.yz-=(p.x+2.62)*vec2(.335,.47);
        float phase=position.y*173.+position.x*47.;
        float t=time*(.27+.35*position.z)+phase;
        p+=vec3(.073*sin(t),.064*cos(t*.77),.045*sin(t*1.13));
        vec4 view=modelViewMatrix*vec4(p,1.);
        float z=-view.z;
        float size=.00136*screenHeight*projectionMatrix[1][1]/max(.12,z);
        gl_PointSize=clamp(size,1.35,4.);
        float fade=smoothstep(.26,.62,z)*(1.-smoothstep(2.6,5.,z));
        energy=throughWindow(p)*fade*min(1.,size)*(.63+.41*cos(phase+t));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying float energy;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(3.9,3.48,2.72,energy*max(0.,1.-dot(q,q)));
      }`
  });
  const motes=new THREE.Points(geo,mat);
  motes.name='Window_Dust';
  motes.layers.set(DYNAMIC_LAYER);
  motes.raycast=()=>{};
  fxGroup.add(motes);
  return motes;
}

// Visibility from outside, independent of the player's camera. The caster
// meshes share geometry with the model, but have no lighting, glass or FX.
export class Daylight {
  constructor(camera,gtao,context) {
    const sun=this.sun=new THREE.OrthographicCamera(-1.42,1.42,1.42,-1.42,.02,7);
    sun.position.set(-2.62,1.69,-.625);
    sun.lookAt(sun.position.clone().add(new THREE.Vector3(1,-.335,-.47)));
    sun.updateMatrixWorld();
    const depth=new THREE.DepthTexture(1,1);
    depth.compareFunction=THREE.LessEqualCompare;
    depth.minFilter=depth.magFilter=THREE.LinearFilter;
    this.shadow=new THREE.WebGLRenderTarget(1,1,{depthTexture:depth});
    this.casters=new THREE.Scene();
    this.mat=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
    this.entries=[];
    const seen=new Set();
    for(const obj of Object.values(context.nodes)){
      // The rest of the building and the vista are outside this window cone.
      // The moving gliders and swinging doors would invalidate it every frame.
      if(!obj.isMesh||obj.isInstancedMesh||obj.userData.cafe||seen.has(obj)||obj.material.transparent||
          obj.material.transmission>0||/WindowLightPlane|ContactShadow|Wall_|Floor|Ceiling|Backsplash|Emissive/.test(obj.name)) continue;
      seen.add(obj);
      const proxy=new THREE.Mesh(obj.geometry,this.mat);
      proxy.matrixAutoUpdate=false;
      proxy.matrixWorldAutoUpdate=false;
      this.casters.add(proxy);
      this.entries.push({obj,proxy});
    }
    const aperture={value:makeAperture(!!context.nodes.BuenavistaResidence)};
    this.time={value:0};
    this.sunUp={value:1};
    this.motes=dust(context,aperture,this.time,this.sunUp);
    this.uniforms={
      sunUp:this.sunUp, aperture, baked:{value:context.lightmapsLoaded}, daylightVisible:{value:true},
      shadowTex:{value:depth},
      worldFromCamera:{value:camera.matrixWorld}, invProj:{value:camera.projectionMatrixInverse},
      toSun:{value:new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)},
      depthTex:{value:gtao.depthTexture}, normalTex:{value:gtao.normalTexture},
      samples:{value:16}, texel:{value:1/1024}
    };
    this.frustum=new THREE.Frustum();
    this.viewProjection=new THREE.Matrix4();
    this.bounds=new THREE.Box3(new THREE.Vector3(-2.66,0,-2.46-BACK),new THREE.Vector3(2.69,2.44,.35));
    this.motes.geometry.boundingSphere=this.bounds.getBoundingSphere(new THREE.Sphere());
  }
  inView(camera){
    this.viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const visible=this.sunUp.value>0 && this.frustum.setFromProjectionMatrix(this.viewProjection).intersectsBox(this.bounds);
    this.uniforms.daylightVisible.value=visible;
    return visible;
  }
  setQuality(preset,mobile) {
    const budget=preset.particleBudget;
    const full=budget>.8;
    this.motes.geometry.setDrawRange(0,Math.floor((mobile?520:950)*budget));
    this.uniforms.samples.value=full?(mobile?12:18):preset.useGTAO?8:4;
    const size=full?(mobile?768:1280):preset.useGTAO?640:384;
    this.shadow.setSize(size,size);
    this.uniforms.texel.value=1/size;
    this.dirty=true;
  }
  renderShadow(renderer,height) {
    this.motes.material.uniforms.screenHeight.value=height;
    for(const {obj,proxy} of this.entries){
      let visible=true;
      for(let p=obj;p;p=p.parent)if(!p.visible){visible=false;break;}
      if(proxy.visible!==visible){proxy.visible=visible;this.dirty=true;}
      if(proxy.geometry!==obj.geometry){proxy.geometry=obj.geometry;this.dirty=true;}
      if(visible&&!proxy.matrixWorld.equals(obj.matrixWorld)){
        proxy.matrixWorld.copy(obj.matrixWorld);
        this.dirty=true;
      }
    }
    if(!this.dirty)return;
    renderer.setRenderTarget(this.shadow);
    renderer.clear();
    renderer.render(this.casters,this.sun);
    this.dirty=false;
  }
  dispose(){
    this.motes.removeFromParent();
    this.motes.geometry.dispose();
    this.motes.material.dispose();
    this.shadow.dispose();
    this.mat.dispose();
    this.uniforms.aperture.value.dispose();
  }
}

const common=opening+`
  uniform highp sampler2DShadow shadowTex;
  uniform sampler2D depthTex,normalTex;
  uniform mat4 worldFromCamera,invProj,toSun;
  uniform int samples;
  uniform float texel;
  const vec3 towardSun=normalize(vec3(-1.,.335,.47));
  vec3 worldPoint(vec2 uv){
    vec4 v=invProj*vec4(uv*2.-1.,texture2D(depthTex,uv).r*2.-1.,1.);
    return (worldFromCamera*vec4(v.xyz/v.w,1.)).xyz;
  }
  vec3 sunCoord(vec3 p){
    return .5+.5*(toSun*vec4(p,1.)).xyz;
  }`;

export const shafts=common+`
  varying vec2 vUv;
  void main(){
    vec3 eye=worldFromCamera[3].xyz, surface=worldPoint(vUv), ray=surface-eye;
    // Intersect the eye-to-surface segment with the beam in window space.
    // A sky pixel can be hundreds of metres away. None of that extra path
    // should brighten this room or spread four samples over the landscape.
    vec4 start=vec4(windowUV(eye),eye.xz);
    vec4 delta=vec4(windowUV(surface),surface.xz)-start;
    vec4 inv=1./mix(vec4(1.e-6),delta,greaterThan(abs(delta),vec4(1.e-6)));
    vec4 a=(vec4(0.,0.,-2.66,${(-2.46-BACK).toFixed(2)})-start)*inv;
    vec4 b=(vec4(1.,1.,2.69,.35)-start)*inv;
    vec4 lo=min(a,b), hi=max(a,b);
    float enter=max(0.,max(max(lo.x,lo.y),max(lo.z,lo.w)));
    float leave=min(1.,min(min(hi.x,hi.y),min(hi.z,hi.w)));
    if(leave<=enter){gl_FragColor=vec4(0.);return;}
    // Fixed midpoints keep the pattern locked to the volume as the view moves.
    float stride=(leave-enter)/float(samples);
    vec3 stepRay=ray*stride;
    vec3 p=eye+ray*(enter+.5*stride);
    vec3 sc=sunCoord(p),ds=.5*mat3(toSun)*stepRay;
    float integral=0.;
    for(int i=0;i<18;i++){
      if(i>=samples)break;
      float transmission=throughWindow(p);
      integral+=transmission*(.26+1.26*transmission)*texture(shadowTex,sc);
      p+=stepRay;sc+=ds;
    }
    // Forward scattering is strongest facing the source. Integrate only
    // to the first visible surface, so objects occlude the beam.
    float dist=length(ray);
    float mu=dot(ray,towardSun)/max(.001,dist);
    float phase=.048/pow(1.29-1.07*mu,1.45);
    gl_FragColor=vec4(integral*dist*stride*phase,dist*leave,0.,1.);
  }`;

export const sunlight=common+`
  uniform sampler2D air;
  uniform bool baked,daylightVisible;
  float visibleSun(vec3 p,vec3 n){
    float light=throughWindow(p);
    if(light<.001)return 0.;
    vec3 sc=sunCoord(p+n*(texel*4.2));
    sc.z-=texel*.85;
    if(samples<10)return light*texture(shadowTex,sc);
    vec2 d=vec2(.86,.38)*texel;
    vec2 e=vec2(d.y,-d.x);
    return .25*light*(texture(shadowTex,sc+vec3(d,0.))+texture(shadowTex,sc-vec3(d,0.))
                     +texture(shadowTex,sc+vec3(e,0.))+texture(shadowTex,sc-vec3(e,0.)));
  }

  // Diffuse return from the three largest nearby reflectors. Distances in
  // metres and the facing term keep the walnut tint out of upward normals.
  // Only between the walls of the kitchen: the sky, the street and the next rooms got the tint of its tiles,
  // cut off along one straight line.
  vec3 irradiance(vec3 p,vec3 n){
    if(abs(p.x)>2.75||p.z<${(-2.1-BACK).toFixed(2)}||p.z>2.1||p.y>3.2)return vec3(0.);
    p.z+=${BACK.toFixed(2)};              // the counter and the tiles, from where they were (deeper.js)
    float bench=1.-smoothstep(.0,.86,abs(p.y-.92));
    bench*=smoothstep(1.14,1.53,-p.z)*max(0.,.34-.66*n.y);
    float tile=(1.-smoothstep(0.,.87,p.z+1.98))*max(0.,.36-.64*n.z);
    float walnut=(1.-smoothstep(0.,.93,abs(p.z+1.42)))*(1.-smoothstep(.65,1.21,p.y));
    walnut*=max(0.,.32-.68*n.z);
    return bench*vec3(.37,.235,.126)+tile*vec3(.18,.164,.138)+walnut*vec3(.31,.131,.043);
  }
  vec3 daylight(vec2 uv,vec3 color,float conductor){
    vec3 p=worldPoint(uv);
    vec3 n=normalize(mat3(worldFromCamera)*(texture2D(normalTex,uv).xyz*2.-1.));
    float scattering=0.,direct=0.;
    if(daylightVisible){
      vec2 fog=texture2D(air,uv).rg;
      float path=distance(worldFromCamera[3].xyz,p);
      scattering=fog.r*min(1.,path/max(.02,fog.g))*smoothstep(.12,1.38,path);
      // Limit veiling glare to light-rich paths, especially in close views.
      scattering*=smoothstep(.012,.087,scattering)*mix(.17,.86,smoothstep(1.1,3.4,path));
      direct=visibleSun(p,n)*max(0.,dot(n,towardSun));
    }
    vec3 light=vec3(.628,.677,.762)+irradiance(p,n)+direct*vec3(2.78,2.26,1.79);
    // Restore broad corner occlusion when the Cycles maps are absent.
    if(!baked){
      float reveal=1.-smoothstep(-2.5,-2.46,p.x);
      float edge=1.-smoothstep(0.,.39,min(2.7-p.y,2.+p.z));
      float fronts=(1.-smoothstep(.02,.11,abs(p.z+1.42)))*(1.-smoothstep(.34,.9,p.y));
      light*=1.-.22*reveal-.13*edge-.23*fronts;
    }
    // Conductors reflect the window in their environment and panel camera.
    // Diffuse modulation here would paint the same sun onto the steel twice.
    light=mix(light,vec3(.84,.858,.88)+vec3(.33,.29,.23)*direct,conductor);
    // The luminous pane itself isn't a diffuse receiver.
    float pane=1.-smoothstep(-2.73,-2.72,p.x);
    // Only the kitchen window recess. The terrace and sea also extend past x=-2.73.
    // Nor does it reach the wall next door, at x=-3.1, or the floor above.
    pane*=smoothstep(-3.,-2.95,p.x)*(1.-smoothstep(2.5,2.6,p.y))*(1.-smoothstep(1.9,2.2,abs(p.z)));
    vec2 coord=windowUV(p)-.5;
    light=mix(light,vec3(1.06,1.14,1.28)*max(.2,.97+.95*coord.y-.49*dot(coord,coord)),pane);
    return color*light*exp(-.21*scattering)+scattering*vec3(1.24,1.026,.716);
  }`;

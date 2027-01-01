import { Daylight, shafts, sunlight } from './daylight.js';
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const quadVertex = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function screenQuad(uniforms, fragmentShader) {
  return new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms, vertexShader:quadVertex, fragmentShader, depthWrite:false, depthTest:false, blending:THREE.NoBlending,
  }));
}

// Low quality already has the full scene depth used for the hour of day.
// Reconstruct view normals in one pass rather than drawing the whole room
// again. Choose the nearer neighbour on each axis at silhouette edges.
// Keep the resulting depth for next frame's soft flame intersections.
const depthNormals = `
  varying vec2 vUv;
  uniform sampler2D imageDepth;
  uniform mat4 inverseProjection;
  uniform vec2 pixel;
  vec3 at(vec2 uv, float z){
    vec4 v=inverseProjection*vec4(uv*2.-1.,z*2.-1.,1.);
    return v.xyz/v.w;
  }
  vec3 tangent(vec2 stepUV, vec3 center){
    float a=texture2D(imageDepth,vUv-stepUV).r, b=texture2D(imageDepth,vUv+stepUV).r;
    vec3 f=at(vUv+stepUV,b)-center, r=center-at(vUv-stepUV,a);
    return abs(f.z)<abs(r.z)?f:r;
  }
  void main(){
    float depth=texture2D(imageDepth,vUv).r;
    vec3 center=at(vUv,depth);
    vec3 n=cross(tangent(vec2(pixel.x,0.),center),tangent(vec2(0.,pixel.y),center));
    n*=inversesqrt(max(dot(n,n),1.e-24));
    gl_FragColor=vec4(n*.5+.5,1.);
    gl_FragDepth=depth;
  }`;

// Screen-space micro-reflections on the kitchen tools fade to their
// environment lighting before their masks fall below a few pixels.
const reflectionReach = 6;
const traceShader = `
  varying vec2 vUv;
  uniform sampler2D sceneDepth, sceneNormals, sceneColor, mask, surfaceDepth;
  uniform mat4 projection, inverseProjection;
  uniform vec2 pixel;
  uniform int steps;
  vec3 reconstruct(vec2 uv,float depth) {
    vec4 p=inverseProjection*vec4(2.*uv-1.,2.*depth-1.,1.);
    return p.xyz/p.w;
  }
  vec3 unpackNormal(vec2 p) {
    vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
    n.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),p))*clamp(-n.z,0.,1.);
    return normalize(n);
  }
  void main() {
    gl_FragColor=vec4(0.);
    vec4 m=texture2D(mask,vUv);
    if(m.a<.008 || m.a>.8) return;
    vec3 P=reconstruct(vUv,texture2D(surfaceDepth,vUv).x);
    vec3 sceneP=reconstruct(vUv,texture2D(sceneDepth,vUv).x);
    if(sceneP.z-P.z>max(.0025,-P.z*.0025)) return;
    vec3 N=unpackNormal(m.rg*2.-1.), V=normalize(P);
    vec3 R=reflect(V,N);
    float bias=max(.0015,-P.z*.002), travel=bias, stride=max(.0025,-P.z*.0045);
    vec3 origin=P+N*bias;
    float previous=0., previousGap=-1.;
    for(int i=0;i<36;i++) {
      if(i>=steps) break;
      previous=travel; travel+=stride; stride*=1.115;
      vec3 q=origin+R*travel;
      vec4 clip=projection*vec4(q,1.);
      if(clip.w<=0.) break;
      vec2 uv=.5+.5*clip.xy/clip.w;
      if(any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999)))) break;
      float depth=texture2D(sceneDepth,uv).x;
      float gap=reconstruct(uv,depth).z-q.z;
      bool crossed = previousGap < 0. && gap >= 0.;
      previousGap=gap;
      if(!crossed || gap>.008+stride*1.1 || travel<bias*4.) continue;
      for(int j=0;j<3;j++) {
        float mid=.5*(previous+travel);
        vec3 sampleP=origin+R*mid;
        vec4 proj=projection*vec4(sampleP,1.);
        vec2 hit=.5+.5*proj.xy/proj.w;
        if(reconstruct(hit,texture2D(sceneDepth,hit).x).z>sampleP.z) {travel=mid;uv=hit;}
        else previous=mid;
      }
      vec2 border=min(uv,1.-uv);
      float fade=smoothstep(0.,.055,min(border.x,border.y))*smoothstep(.002,.017,distance(vUv,uv));
      vec3 hitNormal=normalize(texture2D(sceneNormals,uv).xyz*2.-1.);
      fade*=smoothstep(.02,.45,-dot(hitNormal,R))*(1.-smoothstep(.65,1.4,travel));
      float facing=max(0.,dot(-V,N));
      float weight=m.a*fade*(.22+.53*pow(1.-facing,2.))*(1.-.7*m.b);
      vec2 blur=pixel*min(8.,m.b*(1.+18.*travel));
      vec3 bounce=.50*texture2D(sceneColor,uv).rgb+.125*(
        texture2D(sceneColor,uv+blur).rgb+texture2D(sceneColor,uv-blur).rgb+
        texture2D(sceneColor,uv+vec2(blur.x,-blur.y)).rgb+texture2D(sceneColor,uv+vec2(-blur.x,blur.y)).rgb);
      gl_FragColor=vec4(weight*bounce,weight);
      break;
    }
  }`;

// Linear radiance in RGBA16F through the entire lens chain. The final
// OutputPass performs AgX and the only conversion to display colour.
const combineShader=sunlight+`
  varying vec2 vUv;
  uniform sampler2D sceneColor,bounce,mask,surfaceDepth;
  uniform vec2 pixel;
  uniform bool reflections;
  float away(float z){ vec4 v=invProj*vec4(0.,0.,z*2.-1.,1.); return -v.z/v.w; }
  void main() {
    vec4 base=texture2D(sceneColor,vUv);
    float conductor=0.;
    if(reflections){
      float m=texture2D(mask,vUv).a;
      // In metres: told by the raw depth, at four metres a stool shone through the sheet thrown over it.
      float there=away(texture2D(depthTex,vUv).r), gap=away(texture2D(surfaceDepth,vUv).r)-there, allow=max(.004,.0035*there);
      float nearby=1.-smoothstep(4.,${reflectionReach.toFixed(1)},distance(worldPoint(vUv),worldFromCamera[3].xyz));
      conductor=nearby*smoothstep(.47,.53,m)*(1.-smoothstep(allow,2.*allow,gap));
      vec2 soft=pixel*2.5;
      vec4 refl=.40*texture2D(bounce,vUv)+.15*(texture2D(bounce,vUv+soft)+texture2D(bounce,vUv-soft)
          +texture2D(bounce,vUv+vec2(-soft.x,soft.y))+texture2D(bounce,vUv+vec2(soft.x,-soft.y)));
      base.rgb=mix(base.rgb,base.rgb*(1.-refl.a)+refl.rgb,nearby);
    }
    // A flame holds a little less than no blue: AgX would turn its orange into peach (firesim.js).
    gl_FragColor=vec4(daylight(vUv,max(vec3(-.12*max(0.,base.r)),base.rgb),conductor),base.a);
  }`;

// Four bilinear taps keep bright thin speculars in the mip pyramid.
const reduceShader=`
  varying vec2 vUv;
  uniform sampler2D radiance;
  uniform vec2 offset;
  void main(){
    vec2 d=offset, e=vec2(d.x,-d.y);
    vec3 light=texture2D(radiance,vUv+d).rgb+texture2D(radiance,vUv-d).rgb+
               texture2D(radiance,vUv+e).rgb+texture2D(radiance,vUv-e).rgb;
    gl_FragColor=vec4(clamp(light*.25,vec3(0.),vec3(64.)),1.);
  }`;

// Log-average metering and asymmetric adaptation stay on the GPU. Clamp
// the EV range to keep the room stable when a dark prop fills the view.
const meterShader=`
  uniform sampler2D pyramid,previous;
  uniform float elapsed;
  void main(){
    float logY=0.;
    for(int i=0;i<48;i++){
      vec2 uv=(vec2(i%8,i/8)+.5)/vec2(8.,6.);
      vec3 c=textureLod(pyramid,uv,3.).rgb;
      logY+=log2(clamp(dot(c,vec3(.2126,.7152,.0722)),.033,6.));
    }
    float ev=clamp(-.29*(logY/48.+.34),-.36,.32);
    float old=texelFetch(previous,ivec2(0),0).r;
    float response=ev<old?2.6:1.25;
    float adapted=mix(old,ev,1.-exp(-elapsed*response));
    gl_FragColor=vec4(adapted,0.,0.,1.);
  }`;

const lensShader=`
  varying vec2 vUv;
  uniform sampler2D radiance,pyramid,exposure;
  uniform float radius;
  void main(){
    vec4 source=texture2D(radiance,vUv);
    // A normalized scattering kernel redistributes light, without
    // thresholding away dim surfaces or adding energy to white walls.
    vec3 bloom=.48*textureLod(pyramid,vUv,radius).rgb+
               .32*textureLod(pyramid,vUv,radius+1.65).rgb+
               .20*textureLod(pyramid,vUv,radius+3.25).rgb;
    float lit=smoothstep(.014,.31,dot(source.rgb,vec3(.2126,.7152,.0722)));
    float ev=texelFetch(exposure,ivec2(0),0).r;
    vec3 c=mix(source.rgb,bloom,mix(.008,.043,lit))*exp2(min(ev,0.)+max(ev,0.)*lit);
    float y=dot(c,vec3(.2126,.7152,.0722));
    float lift=smoothstep(-4.15,.77,log2(.001+y));
    c*=mix(.56,1.15,lift);
    c*=mix(vec3(.965,.984,1.05),vec3(1.012,1.002,.99),lift);
    vec2 field=vUv-.5;
    c*=1.-.35*dot(field,field);
    gl_FragColor=vec4(c,source.a);
  }`;

const hdrTarget=(opts={})=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,...opts});

// The mask is independent of the beauty materials. Only reflecting surfaces
// write it; GTAO's scene depth rejects anything hidden by an opaque foreground.
export class KitchenLookPass extends Pass {
  constructor(scene,camera,gtao,context) {
    super();
    this.camera=camera;
    this.proxies=new THREE.Scene();
    this.entries=[];
    this.sphere=new THREE.Sphere();
    this.eye=new THREE.Vector3();
    this.clip=new THREE.Matrix4();
    this.frustum=new THREE.Frustum();
    const materials=new Map();
    scene.traverse(o=>{
      if(!o.isMesh || Array.isArray(o.material)) return;
      const m=o.material;
      const glass=m.transmission===1 && m.name==='Borosilicate_2mm';
      // The hob's glass lies a millimetre over its steel: left out, the steel's reflection was traced from under the
      // glass and came out in teeth.
      const metal=m.metalness>.5, counter=o.name==='Kitchen_Countertop'||o.name==='Kitchen_Hob_GlassTop', liquid=o.name.endsWith('_MeniscusCap');
      if(!(glass||metal||counter||liquid)) return;
      // The front has its own reflection camera but still needs a metal mask.
      const strength=o.name==='Kitchen_Esp_FrontSplash' ? 1 : glass ? .23 : metal ? .54 : counter ? .27 : .45;
      const roughness=Math.min(.9,m.roughness??.22), key=strength+'/'+roughness;
      if(!materials.has(key)) materials.set(key,new THREE.ShaderMaterial({
        uniforms:{roughness:{value:roughness}, strength:{value:strength}},
        vertexShader:`varying vec3 n; void main(){n=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 n; uniform float roughness,strength;
          void main(){vec3 v=normalize(n);v/=abs(v.x)+abs(v.y)+abs(v.z);
          vec2 oct=v.z>=0.?v.xy:(1.-abs(v.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),v.xy));
          gl_FragColor=vec4(oct*.5+.5,roughness,strength);}`,
      }));
      const proxy=new THREE.Mesh(o.geometry,materials.get(key));
      proxy.matrixAutoUpdate=false;
      proxy.matrixWorldAutoUpdate=false;
      proxy.frustumCulled=o.frustumCulled;
      this.proxies.add(proxy);
      this.entries.push({object:o,proxy});
    });
    this.materials=materials;
    this.mask=new THREE.WebGLRenderTarget(1,1,{
      minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthTexture:new THREE.DepthTexture(1,1),
    });
    this.bounce=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
    this.pixel={value:new THREE.Vector2(1,1)};
    this.image={value:null};
    this.depthNormals=screenQuad({imageDepth:{value:context.sceneDepth},
      inverseProjection:{value:camera.projectionMatrixInverse},pixel:this.pixel},depthNormals);
    Object.assign(this.depthNormals.material,{depthTest:true,depthWrite:true,depthFunc:THREE.AlwaysDepth});
    this.trace=screenQuad({
      sceneColor:this.image, sceneNormals:{value:gtao.normalTexture}, sceneDepth:{value:gtao.depthTexture}, mask:{value:this.mask.texture},
      surfaceDepth:{value:this.mask.depthTexture}, projection:{value:camera.projectionMatrix},
      inverseProjection:{value:camera.projectionMatrixInverse}, pixel:this.pixel, steps:{value:32},
    },traceShader);
    this.gtao=gtao;
    this.day=new Daylight(camera,gtao,context);
    this.air=hdrTarget({format:THREE.RGFormat});
    this.lit=hdrTarget();
    this.pyramid=hdrTarget({minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true});
    this.exposure=[hdrTarget(),hdrTarget()];
    const radiance={value:this.lit.texture}, pyramid={value:this.pyramid.texture};
    this.volume=screenQuad(this.day.uniforms,shafts);
    this.compose=screenQuad({...this.day.uniforms,mask:{value:this.mask.texture},
      surfaceDepth:{value:this.mask.depthTexture},air:{value:this.air.texture},sceneColor:this.image,
      reflections:{value:true},bounce:{value:this.bounce.texture},pixel:this.pixel},combineShader);
    this.reduce=screenQuad({radiance,offset:{value:new THREE.Vector2()}},reduceShader);
    this.meter=screenQuad({pyramid,previous:{value:null},elapsed:{value:0}},meterShader);
    this.lens=screenQuad({pyramid,radiance,exposure:{value:null},radius:{value:1}},lensShader);
    this.dt=0;
    this.clear=new THREE.Color();
    this.scale=.5;
    this.size=new THREE.Vector2(1,1);
  }
  update(dt){
    this.dt=Math.min(.1,this.dt+dt);
    this.day.time.value+=dt;
  }
  setQuality(preset,mobile) {
    this.reflections=preset.useGTAO;
    this.compose.material.uniforms.reflections.value=this.reflections;
    this.day.setQuality(preset,mobile);
    this.scale=(mobile ? .41 : .52)*preset.particleBudget;
    this.trace.material.uniforms.steps.value=preset.particleBudget>.8?36:26;
    this.setSize(this.size.x,this.size.y);
  }
  setSize(w,h) {
    this.size.set(w,h);
    this.pixel.value.set(1/w,1/h);
    const width=Math.max(1,Math.round(w*this.scale)), height=Math.max(1,Math.round(h*this.scale));
    this.mask.setSize(width,height);
    this.bounce.setSize(width,height);
    this.air.setSize(width,height);
    this.initDepth=true;
    this.lit.setSize(w,h);
    const divisor=this.scale>.4?3:4;
    this.pyramid.setSize(Math.ceil(w/divisor),Math.ceil(h/divisor));
    this.reduce.material.uniforms.offset.value.set(.25*divisor/w,.25*divisor/h);
    this.lens.material.uniforms.radius.value=Math.max(0,Math.log2(Math.min(w,h)/(125*divisor)));
  }
  renderReflections(renderer) {
    const camera=this.camera, eye=this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let any=false;
    for(const {object,proxy} of this.entries) {
      proxy.geometry=object.geometry;
      proxy.visible=true;
      for(let p=object;p;p=p.parent) if(!p.visible){proxy.visible=false;break;}
      if(!proxy.visible) continue;
      if(object.frustumCulled) {
        if(!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
        const sphere=this.sphere.copy(object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
        if(!this.frustum.intersectsSphere(sphere) || sphere.distanceToPoint(eye)>reflectionReach) {
          proxy.visible=false;
          continue;
        }
      }
      proxy.matrixWorld.copy(object.matrixWorld);
      any=true;
    }
    if(!any) return false;
    renderer.setRenderTarget(this.mask);
    renderer.clear();
    renderer.render(this.proxies,this.camera);
    renderer.setRenderTarget(this.bounce);
    this.trace.render(renderer);
    return true;
  }
  render(renderer,write,read) {
    renderer.getClearColor(this.clear);
    const alpha=renderer.getClearAlpha(), auto=renderer.autoClear;
    renderer.autoClear=false;
    try {
      renderer.setClearColor(0,0);
      this.image.value=read.texture;
      // The composition shader still binds both depth samplers when a pass
      // is skipped. Allocate them at the new size before that first bind or
      // a quality switch can leave a stale attachment in the framebuffer.
      if(this.initDepth){
        renderer.initRenderTarget(this.mask);
        renderer.initRenderTarget(this.day.shadow);
        this.initDepth=false;
      }
      this.compose.material.uniforms.reflections.value=this.reflections && this.renderReflections(renderer);
      if(!this.reflections) {
        renderer.setRenderTarget(this.gtao.normalRenderTarget);
        this.depthNormals.render(renderer);
      }
      if(this.day.inView(this.camera)){
        this.day.renderShadow(renderer,read.height);
        renderer.setRenderTarget(this.air);
        this.volume.render(renderer);
      }
      renderer.setRenderTarget(this.lit);
      this.compose.render(renderer);
      renderer.setRenderTarget(this.pyramid);
      this.reduce.render(renderer);
      const [current,previous]=this.exposure;
      this.meter.material.uniforms.previous.value=previous.texture;
      this.meter.material.uniforms.elapsed.value=this.dt;
      this.dt=0;
      renderer.setRenderTarget(current);
      this.meter.render(renderer);
      this.lens.material.uniforms.exposure.value=current.texture;
      this.exposure.reverse();
      renderer.setRenderTarget(write);
      this.lens.render(renderer);
    } finally {
      renderer.setClearColor(this.clear,alpha);
      renderer.autoClear=auto;
    }
  }
  dispose() {
    this.day.dispose();
    for(const rt of [this.mask,this.bounce,this.air,this.lit,this.pyramid,...this.exposure])rt.dispose();
    for(const m of this.materials.values()) m.dispose();
    for(const q of [this.depthNormals,this.trace,this.volume,this.compose,this.reduce,this.meter,this.lens]){
      q.material.dispose();q.dispose();
    }
  }
}

// The lens stage on its own, for a scene with none of the kitchen's daylight or
// reflections (the tower): the same scattering, metering and curve. `shadows` is how
// dark the curve leaves the darkest parts; the kitchen's own is .56.
// As the last pass it also tone-maps and encodes for the screen (the two chunks at the
// end of its shader do nothing into a target), so no OutputPass is needed after it.
export class LensPass extends Pass {
  constructor(shadows=.56) {
    super();
    this.lit={value:null};
    this.pyramid=hdrTarget({minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true});
    this.exposure=[hdrTarget(),hdrTarget()];
    const pyramid={value:this.pyramid.texture};
    this.reduce=screenQuad({radiance:this.lit,offset:{value:new THREE.Vector2()}},reduceShader);
    this.meter=screenQuad({pyramid,previous:{value:null},elapsed:{value:0}},meterShader);
    this.lens=screenQuad({pyramid,radiance:this.lit,exposure:{value:null},radius:{value:1},shadows:{value:shadows}},
      lensShader.replace('uniform float radius;','uniform float radius,shadows;').replace('mix(.56,1.15,lift)','mix(shadows,1.15,lift)')
        .replace('gl_FragColor=vec4(c,source.a);','gl_FragColor=vec4(c,source.a);\n    #include <tonemapping_fragment>\n    #include <colorspace_fragment>'));
    this.dt=0;
  }
  update(dt){ this.dt=Math.min(.1,this.dt+dt); }
  setSize(w,h) {
    const divisor=3;
    this.pyramid.setSize(Math.ceil(w/divisor),Math.ceil(h/divisor));
    this.reduce.material.uniforms.offset.value.set(.25*divisor/w,.25*divisor/h);
    this.lens.material.uniforms.radius.value=Math.max(0,Math.log2(Math.min(w,h)/(125*divisor)));
  }
  render(renderer,write,read) {
    this.lit.value=read.texture;
    renderer.setRenderTarget(this.pyramid);
    this.reduce.render(renderer);
    const [current,previous]=this.exposure;
    this.meter.material.uniforms.previous.value=previous.texture;
    this.meter.material.uniforms.elapsed.value=this.dt;
    this.dt=0;
    renderer.setRenderTarget(current);
    this.meter.render(renderer);
    this.lens.material.uniforms.exposure.value=current.texture;
    this.exposure.reverse();
    renderer.setRenderTarget(this.renderToScreen?null:write);
    this.lens.render(renderer);
  }
  dispose() {
    for(const rt of [this.pyramid,...this.exposure])rt.dispose();
    for(const q of [this.reduce,this.meter,this.lens]){q.material.dispose();q.dispose();}
  }
}

// Soften each footprint independently as the object lifts off the counter.
// Piggyback on its existing shadow receiver, without another draw or light.
export function installContactPenumbra(scene,nodes) {
  const receiver=scene.getObjectByName('FX_CounterDynamicShadowReceiver');
  if(!receiver) return ()=>{};
  const objects=[['Cup',.046],['Mug',.050],['Kettle',.078],['FrenchPress',.057],
    ['V60_Server',.061],['DosingCup',.036],['MokaPot',.062],['BeanJar',.057],
    ['WaterCarafe',.065],['MilkBottle',.048],['SyrupCaramel',.044],['SyrupVanilla',.044],
    ['Kitchen_MilkPitcher',.051],['Kitchen_Tamper',.034],['Kitchen_GroundCoffeeCanister',.055],
    ['Scale',.095],['Kitchen_PottedPlant',.079],['Grinder',.104],['Espresso',.158]]
    .filter(([name])=>nodes[name]).map(([name,r])=>({root:nodes[name],r}));
  const footprints=objects.map(()=>new THREE.Vector4()), p=new THREE.Vector3();
  receiver.material.onBeforeCompile=shader=>{
    shader.uniforms.footprints={value:footprints};
    shader.vertexShader='varying vec2 contactXZ;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n contactXZ=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader='varying vec2 contactXZ; uniform vec4 footprints['+objects.length+'];\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
      float contact=0.;
      for(int i=0;i<${objects.length};i++){
        vec4 f=footprints[i];
        vec2 d=(contactXZ-f.xy)/f.z;
        float machine=smoothstep(.085,.135,f.z);
        vec2 base=d*vec2(.96,1.-.24*machine);
        vec2 penumbra=(d+vec2(1.03,.28))*vec2(.73,.87);
        float wide=exp(-.74*dot(penumbra,penumbra));
        float tight=exp(-1.32*dot(base,base));
        contact=max(contact,f.w*(.67*wide+.76*tight));
      }
      gl_FragColor.a=1.-(1.-gl_FragColor.a*.54)*(1.-min(.83,contact));
      #include <tonemapping_fragment>`);
  };
  const projected=nodes.Kitchen_Backsplash?.material?.userData.silhouettes;
  const casters=[nodes.Espresso,nodes.Grinder,nodes.Kitchen_PottedPlant];
  return ()=>{
    // Soft fall-off on the wall behind tall appliances. As a machine moves
    // away from the backsplash the occluded solid angle drops quickly.
    if(projected)for(let i=0;i<casters.length;i++){
      const root=casters[i];
      if(!root?.visible){projected[i].set(0,0,0);continue;}
      root.getWorldPosition(p);
      const gap=Math.max(.01,p.z+2);
      const occlusion=(i===0?.47:.34)*Math.exp(-4.4*Math.max(0,gap-.35));
      projected[i].set(p.x-.81*gap,p.y+.235-.21*gap,occlusion);
    }
    for(let i=0;i<objects.length;i++){
      const {root,r}=objects[i];
      root.getWorldPosition(p);
      const h=Math.max(0,p.y-receiver.position.y);
      let visible=true;
      for(let o=root;o;o=o.parent)if(!o.visible){visible=false;break;}
      footprints[i].set(p.x-.28*h,p.z-.17*h,r+.31*h,visible ? (r>.085?.92:.68)*Math.exp(-h*15) : 0);
    }
  };
}

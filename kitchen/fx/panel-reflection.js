import * as THREE from 'three';

// A small, off-axis camera behind the splash panel sees the back of the
// brew group, the wands and the cup. The normal scene probe still supplies
// everything outside the machine. No recursion or full kitchen redraw.
export function createPanelReflection(renderer, nodes, camera, room, fxGroup) {
  const panel=nodes.Kitchen_Esp_FrontSplash;
  if (!panel?.isMesh) return {update(){},setQuality(){}};
  panel.geometry.computeBoundingBox();
  const bounds=panel.geometry.boundingBox, size=bounds.getSize(new THREE.Vector3());
  const mirror=new THREE.PerspectiveCamera(), reflected=new THREE.Scene();
  reflected.environment=room;
  const skylight=new THREE.HemisphereLight(0xfff6e9,0xe2bd97,1.25);
  const key=new THREE.DirectionalLight(0xfff7ed,1.55);
  key.position.set(1.4,2,1);
  reflected.add(skylight,key);
  const buffer=new THREE.WebGLRenderTarget(384,560,{
    type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,
  });
  const entries=[];
  const include=/^(Kitchen_Esp_(Group|Steam|Water|Wand|Valve|Knob|Walnut|Grate|Drip|Saucer)|Kitchen_Pf_|Kitchen_Cup_|Kitchen_Mug_|Espresso_Button|FX_EspressoStream_)/;
  for (const object of [...Object.values(nodes),...fxGroup.children]) {
    if (!object.isMesh || !include.test(object.name) || /Shadow/.test(object.name)) continue;
    const proxy=new THREE.Mesh(object.geometry,object.material);
    proxy.frustumCulled=object.frustumCulled;
    proxy.matrixAutoUpdate=false;
    proxy.matrixWorldAutoUpdate=false;
    reflected.add(proxy);
    entries.push({object,proxy});
  }
  const mirrorWeight={value:0}, mirrorBlur={value:1};
  const material=panel.material;
  const finish=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'brushed-panel-mirror';
  material.onBeforeCompile=shader=>{
    finish(shader);
    shader.uniforms.nearReflection={value:buffer.texture};
    shader.uniforms.panelWeight=mirrorWeight;
    shader.uniforms.panelBlur=mirrorBlur;
    shader.uniforms.panelScale={value:new THREE.Vector2(-1/size.x,1/size.y)};
    shader.fragmentShader='uniform sampler2D nearReflection; uniform float panelWeight,panelBlur; uniform vec2 panelScale;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 panelUV=.5+vFinishPos.xy*panelScale;
      vec4 nearHit=textureLod(nearReflection,panelUV,panelBlur+brush*5.);
      // The clear regions are transparent black, so filtered edges are
      // already premultiplied. Preserve a little of the underlying steel.
      float reflectance=panelWeight*smoothstep(.15,.72,abs(dot(normal,normalize(vViewPosition))));
      outgoingLight=outgoingLight*(1.-nearHit.a*reflectance)+nearHit.rgb*reflectance*.71;
      #include <opaque_fragment>`);
  };

  const eye=new THREE.Vector3(), oldEye=new THREE.Vector3(Infinity,0,0);
  const flip=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
  const color=new THREE.Color(), frustum=new THREE.Frustum(), clip=new THREE.Matrix4();
  let enabled=true,dirty=true;
  function setQuality(preset,mobile) {
    enabled=preset.useGTAO;
    const w=mobile||preset.particleBudget<.9?192:384;
    buffer.setSize(w,Math.round(w*size.y/size.x));
    mirrorBlur.value=Math.log2(w/192)+1.54;
    dirty=true;
  }
  function update() {
    mirrorWeight.value=0;
    if (!enabled || !nodes.Espresso.visible || !panel.visible) return;
    panel.updateWorldMatrix(true,false);
    camera.updateWorldMatrix(true,false);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!frustum.setFromProjectionMatrix(clip).intersectsObject(panel))return;
    panel.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    const distance=eye.z-bounds.max.z;
    if(distance<.032 || eye.length()>2.85)return;
    mirrorWeight.value=.77*(1-THREE.MathUtils.smoothstep(eye.length(),2.15,2.85));
    // Only the eye position relative to the metal matters, not the direction
    // the player is looking. Reuse the texture when only the view rotates.
    if(oldEye.distanceToSquared(eye)>.0000002) dirty=true;
    for (const {object,proxy} of entries) {
      let visible=true;
      for(let o=object;o;o=o.parent)if(!o.visible){visible=false;break;}
      if(visible!==proxy.visible){proxy.visible=visible;dirty=true;}
      if(!visible)continue;
      object.updateWorldMatrix(true,false);
      if(!proxy.matrixWorld.equals(object.matrixWorld)){
        proxy.matrixWorld.copy(object.matrixWorld);
        dirty=true;
      }
    }
    if(!dirty)return;
    oldEye.copy(eye);
    mirror.position.copy(eye);
    mirror.position.z=2*bounds.max.z-eye.z;
    mirror.position.applyMatrix4(panel.matrixWorld);
    panel.getWorldQuaternion(mirror.quaternion).multiply(flip);
    mirror.near=distance;
    mirror.far=distance+1.8;
    mirror.projectionMatrix.makePerspective(eye.x-bounds.max.x,eye.x-bounds.min.x,
      bounds.max.y-eye.y,bounds.min.y-eye.y,mirror.near,mirror.far);
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    mirror.updateMatrixWorld();
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(color);
    try {
      renderer.setRenderTarget(buffer);
      renderer.setClearColor(0,0);
      renderer.render(reflected,mirror);
      dirty=false;
    } finally {
      renderer.setRenderTarget(target);
      renderer.setClearColor(color,alpha);
    }
  }
  return {update,setQuality};
}


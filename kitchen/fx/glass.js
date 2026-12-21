import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const GLASS_LAYER = 3;

// One seamless material atlas for the kitchen glass. RG stores surface slopes,
// B the roughness left by handling, and A the slow variation in wall thickness.
// Original procedural texels produced by this function: CC0-1.0.
function glassFinish(){
  const size=256,data=new Uint8Array(size*size*4);
  let state=4817;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const stamps=Array.from({length:4},()=>[random(),.16+.7*random(),random()*5]);
  const marks=new Float32Array(size*size);
  for(let k=0;k<100;k++){
    const x=random()*size,y=random()*size,dx=random()-.5,dy=random()-.5,length=2+random()*18;
    for(let j=0;j<length;j++)marks[((Math.floor(y+dy*j)+size)%size)*size+(Math.floor(x+dx*j)+size)%size]+=.17*(1-j/length);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,i=y*size+x,a=u*Math.PI*2;
    const warp=Math.sin(a*3+v*13+.7*Math.sin(a+v*5)),fold=Math.cos(a*5-v*17+.5*warp);
    let smudge=0;
    for(const [cx,cy,turn] of stamps){
      let dx=u-cx;dx-=Math.round(dx);
      const dy=v-cy,r=Math.hypot(dx*13+dy*2,dy*8);
      if(r<1)smudge+=(1-r*r)*(.54+.46*Math.cos(52*r+turn+.6*Math.sin(dy*32)));
    }
    const scratch=Math.min(1,marks[i]),dust=random()>.988?random()*.4:0;
    data[4*i]=128+Math.round(66*warp+22*fold+scratch*30);
    data[4*i+1]=128+Math.round(56*fold-19*warp);
    data[4*i+2]=Math.min(255,Math.round(18+155*smudge+100*scratch+150*dust+9*random()));
    data[4*i+3]=128+Math.round(65*warp+28*fold);
  }
  const tex=new THREE.DataTexture(data,size,size);
  tex.wrapS=THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Average neighbouring face normals across UV seams, keeping separate normals
// at creases. A micrometre key keeps the inside and outside of thin glass apart.
function smoothWall(geometry, flatBase) {
  const result = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  result.computeBoundingBox();
  const floor = result.boundingBox.min.y;
  const pos = result.attributes.position;
  const faces = [], neighbours = new Map(), corners = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos,i);
    b.fromBufferAttribute(pos,i+1);
    c.fromBufferAttribute(pos,i+2);
    const onFloor = flatBase && Math.max(a.y,b.y,c.y) <= floor + 1e-7;
    const normal = new THREE.Vector3().crossVectors(b.sub(a),c.sub(a)).normalize();
    faces.push(normal);
    for (let j = i; j < i+3; j++) {
      const key = [pos.getX(j),pos.getY(j),pos.getZ(j)].map(x=>Math.round(x*1e6)).join(',') + (onFloor ? '/base' : '');
      if (!neighbours.has(key)) neighbours.set(key,[]);
      const near = neighbours.get(key);
      near.push(normal);
      corners.push(near);
    }
  }
  const normals = result.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const face = faces[Math.floor(i/3)];
    a.set(0,0,0);
    for (const n of corners[i]) if (face.dot(n) >= .5) a.add(n);
    if (a.lengthSq() === 0) continue;
    a.normalize();
    normals.setXYZ(i,a.x,a.y,a.z);
  }
  return result;
}

export class GlassPass extends Pass {
  constructor(scene,camera,environment,planes) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = false;
    this.source = new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
    this.copy = new FullScreenQuad(new THREE.MeshBasicMaterial({depthTest:false,depthWrite:false,toneMapped:false}));
    this.scale = 1;
    this.size = new THREE.Vector2(1,1);
    const viewport = new THREE.Vector2();
    this.viewport = viewport;
    const front = new THREE.MeshPhysicalMaterial({
      name:'Borosilicate_2mm', color:0xffffff, roughness:.016, transmission:1, ior:1.47,
      thickness:.0024, attenuationColor:0xf9fff9, attenuationDistance:1.3,
      dispersion:.018, envMap:environment, envMapIntensity:1.02, side:THREE.FrontSide,
    });
    front.onBeforeCompile = shader => {
      shader.uniforms.kitchenImage = {value:this.source.texture};
      shader.uniforms.glassViewport = {value:viewport};
      shader.fragmentShader = 'uniform sampler2D kitchenImage; uniform vec2 glassViewport;\n'+shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <transmission_fragment>',`
        material.transmissionAlpha = 1.;
        vec3 eyeRay = -normalize(vViewPosition);
        vec3 inside = refract(eyeRay,normal,1./ior);
        float facing = clamp(abs(dot(-eyeRay,normal)),.09,1.);
        vec2 offset = (inside.xy-eyeRay.xy)*thickness*projectionMatrix[1][1]/
                      (max(.08,vViewPosition.z)*sqrt(facing));
        offset.x *= glassViewport.y/glassViewport.x;
        vec2 uv = gl_FragCoord.xy/glassViewport;
        vec2 bend = uv+offset;
        vec3 bg = vec3(texture2D(kitchenImage,bend+offset*dispersion).r,
                       texture2D(kitchenImage,bend).g,texture2D(kitchenImage,bend-offset*dispersion).b);
        // The far wall returns part of the studio light as well. At grazing
        // angles the extra path through the rim attenuates warm background light.
        // Unpolarised dielectric Fresnel. The second interface returns
        // light again, while the wall transmits the remaining energy.
        float cosT=sqrt(max(0.,1.-(1.-facing*facing)/(ior*ior)));
        float rs=(facing-ior*cosT)/(facing+ior*cosT);
        float rp=(ior*facing-cosT)/(ior*facing+cosT);
        float surface=.5*(rs*rs+rp*rp);
        float fresnel = 2.*surface/(1.+surface);
        float pathLength = (1.-facing)*(1.-facing);
        bg *= 1.-vec3(.39,.32,.31)*pathLength;
        // Resolve the thin diffuser at the edge of the cylindrical wall even
        // when the filtered environment is wider than the highlight.
        vec3 glint = inverseTransformDirection(reflect(eyeRay,normal),viewMatrix);
        float strip = dot(glint,vec3(.32,0.,.9474));
        float aaStrip = clamp(fwidth(strip),.001,.26);
        float stripShape = 1.-smoothstep(.026,.066+aaStrip,abs(strip-.018));
        float falloff = smoothstep(.3,.75,-glint.x)*(1.-smoothstep(.28,.75,abs(glint.y-.12)));
        float schlick=.036+.964*pow(1.-facing,5.);
        totalSpecular *= 1.17*mix(1.,surface/schlick,.77);
        totalSpecular += vec3(1.,.98,.945)*stripShape*falloff*(.86+.78*pathLength)*(.075/(.075+aaStrip));
        totalDiffuse = bg*(1.-fresnel);
      `);
    };
    // The moulded shoulders change curvature over a few millimetres. Resolve the
    // narrow reflected strip light there even when the GLB has only two rings per fold.
    const serverWall = front.clone();
    serverWall.customProgramCacheKey = () => 'moulded-server-glass';
    serverWall.onBeforeCompile = shader => {
      front.onBeforeCompile(shader);
      shader.vertexShader = 'varying vec3 wallPoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n wallPoint = position;');
      shader.fragmentShader = 'varying vec3 wallPoint;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
          float dist = min(min(abs(wallPoint.y-.022),abs(wallPoint.y-.044)),
                           min(abs(wallPoint.y-.068),abs(wallPoint.y-.1175)));
          float ridge = exp(-pow(dist/max(.0013,fwidth(wallPoint.y)),2.));
          vec3 refl = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float card = smoothstep(.46,.92,dot(refl,normalize(vec3(-.85,.48,.41))));
          outgoingLight += vec3(1.,.98,.93)*(.04+.68*card)*ridge*(.28+.72*sqrt(1.-facing));
          #include <opaque_fragment>`);
    };
    // With drink against it, the inner face of the wall hardly reflects any more: glass and water
    // bend light almost alike. Without this the coffee looked milky through its own jug.
    const wetted = (base,plane,key) => {
      const m = base.clone(), dry = base.onBeforeCompile;
      m.customProgramCacheKey = () => key;
      m.onBeforeCompile = shader => {
        dry(shader);
        shader.uniforms.drinkPlane = {value:plane};
        shader.fragmentShader = 'uniform vec4 drinkPlane;\n'+shader.fragmentShader.replace('totalDiffuse = bg*(1.-fresnel);',`
          float drinkDepth = dot(drinkPlane,vec4(vWorldPosition,1.));
          float wet = smoothstep(-.0005,.0005,drinkDepth);
          totalSpecular *= 1.-.62*wet; fresnel *= 1.-.5*wet;
          totalDiffuse = bg*(1.-fresnel);`);
      };
      return m;
    };
    const server = wetted(serverWall,planes.Server_Coffee,'moulded-server-glass'), press = wetted(front,planes.FrenchPress_Coffee,'press-glass');
    this.rearWalls = [];
    this.finish = glassFinish();
    const textured = front.clone();
    textured.customProgramCacheKey=()=>'handled-blown-glass';
    textured.onBeforeCompile=shader=>{
      front.onBeforeCompile(shader);
      shader.uniforms.finishMap={value:this.finish};
      shader.vertexShader='attribute vec3 vesselCoord; varying vec3 jarCoord; varying vec3 jarTangent;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n jarCoord=vesselCoord; jarTangent=normalMatrix*vec3(-vesselCoord.z,0.,vesselCoord.x);');
      shader.fragmentShader='uniform sampler2D finishMap; varying vec3 jarCoord; varying vec3 jarTangent;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          vec2 wallUV=vec2(atan(jarCoord.z,jarCoord.x+.000001)*.15915494+.5,clamp(jarCoord.y,0.,1.));
          vec4 finish=texture2D(finishMap,wallUV);
          roughnessFactor+=finish.b*.51+.013*abs(finish.a-.5);`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec3 tangent=jarTangent-normal*dot(normal,jarTangent);
          tangent*=inversesqrt(max(.0001,dot(tangent,tangent)));
          normal=normalize(normal+.15*((finish.r-.5)*tangent+(finish.g-.5)*cross(tangent,normal)));`)
        .replace('totalDiffuse = bg*(1.-fresnel);',`
          float handling=pow(finish.b,1.35)*(.055+.11*(1.-facing));
          totalDiffuse=mix(bg,vec3(.66,.64,.59),handling)*(1.-fresnel);`)
        .replace('offset.x *= glassViewport.y/glassViewport.x;',`
          float foot=1.-smoothstep(.025,.12,wallUV.y);
          float lip=smoothstep(.91,.99,wallUV.y);
          offset*=1.+(finish.a-.5)*.95+foot*1.65+lip*.65;
          offset.x *= glassViewport.y/glassViewport.x;`);
    };
    // Reuse the scene copy. A ray entering water traverses a much longer
    // chord than a ray crossing just the glass. Fade at grazing incidence
    // to avoid sampling objects outside the carafe near the silhouette.
    const carafe = textured.clone();
    carafe.customProgramCacheKey = () => 'water-carafe';
    carafe.onBeforeCompile = shader => {
      textured.onBeforeCompile(shader);
      shader.uniforms.waterPlane = {value:planes.WaterCarafe_Water};
      shader.fragmentShader = 'uniform vec4 waterPlane;\n'+shader.fragmentShader
        .replace('vec2 bend = uv+offset;',`
          float depth = dot(waterPlane,vec4(vWorldPosition,1.));
          float aa = max(.00045,fwidth(depth));
          float wet = smoothstep(-aa,aa,depth);
          float line = 1.-smoothstep(.0002,.00085+aa,abs(depth));
          vec3 throughWater = refract(eyeRay,normal,1./1.333);
          float path = .041 * facing * wet;
          vec2 travel = (throughWater.xy-eyeRay.xy)*path*projectionMatrix[1][1]/max(.08,vViewPosition.z);
          travel.x *= glassViewport.y/glassViewport.x;
          vec2 bend = uv+offset+travel;`)
        .replace('float handling=',`
          bg *= mix(vec3(1.),vec3(.84,.95,.985),wet);
          bg += line*(.055+.27*(1.-facing)) + wet*foot*vec3(.045,.069,.074);
          float handling=`);
    };
    const rear = new THREE.MeshPhysicalMaterial({
      name:'Borosilicate_RearReflection',color:0x070908,roughness:.025,ior:1.47,
      transparent:true,opacity:.14,depthWrite:false,side:THREE.BackSide,envMap:environment,
    });
    rear.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        diffuseColor.a = .014+.26*edge;
        #include <opaque_fragment>`);
    };
    const vessels=[];
    scene.traverse(o=>{if(o.isMesh && /^BorosilicateGlass/.test(o.material?.name)) vessels.push(o);});
    for (const o of vessels) {
      o.geometry = smoothWall(o.geometry, o.name === 'Kitchen_V60Server_Glass');
      const back = new THREE.Mesh(o.geometry,rear);
      back.name = 'Rear glass reflection';
      back.layers.mask = o.layers.mask;
      back.renderOrder=6;
      back.raycast=()=>{};
      o.add(back);
      this.rearWalls.push(back);
      const handled=/BeanJar|BrownSugar|Cinnamon|Syrup|MilkBottle|WaterCarafe|LatteGlass|ShotGlass/i.test(o.name);
      if(handled){
        const geo=o.geometry,box=geo.boundingBox,size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
        const pos=geo.attributes.position,coords=new Float32Array(pos.count*3);
        for(let i=0;i<pos.count;i++){
          coords[i*3]=(pos.getX(i)-center.x)/Math.max(.001,size.x);
          coords[i*3+1]=(pos.getY(i)-box.min.y)/Math.max(.001,size.y);
          coords[i*3+2]=(pos.getZ(i)-center.z)/Math.max(.001,size.z);
        }
        geo.setAttribute('vesselCoord',new THREE.BufferAttribute(coords,3));
      }
      o.material = o.name.includes('V60Server_Glass') ? server : o.name.includes('FrenchPress_Glass') ? press :
        o.name.includes('WaterCarafe_Glass') ? carafe : handled ? textured : front;
      o.layers.set(GLASS_LAYER);
      o.castShadow=false;
    }
  }
  setQuality(budget,mobile) {
    this.scale = (mobile ? .78 : 1)*(.58+.42*budget);
    this.setSize(this.size.x,this.size.y);
  }
  setSize(w,h) {
    this.size.set(w,h);
    this.source.setSize(Math.max(1,Math.round(w*this.scale)),Math.max(1,Math.round(h*this.scale)));
  }
  render(renderer,write,read) {
    const {camera,scene} = this;
    this.viewport.set(read.width,read.height);
    this.copy.material.map = read.texture;
    renderer.setRenderTarget(this.source);
    this.copy.render(renderer);
    const mask=camera.layers.mask, bg=scene.background, auto=renderer.autoClear;
    camera.layers.set(GLASS_LAYER);
    scene.background=null;
    renderer.autoClear=false;
    renderer.setRenderTarget(read);
    try { renderer.render(this.view??scene,camera); }
    finally {camera.layers.mask=mask;scene.background=bg;renderer.autoClear=auto;}
  }
  dispose(){this.copy.material.dispose();this.copy.dispose();this.source.dispose();this.finish.dispose();}
}

export function createCaustics(THREE,nodes,fxGroup,liquid) {
  const anchors = [['V60_Server','Server_Coffee',.052],['FrenchPress','FrenchPress_Coffee',.043],
    ['WaterCarafe','WaterCarafe_Water',.05],['MilkBottle','MilkBottle_Milk',.034],
    ['SyrupCaramel','SyrupCaramel_Liquid',.031],['SyrupVanilla','SyrupVanilla_Liquid',.031],['BeanJar',null,.045]];
  const geo = new THREE.PlaneGeometry(1,1);
  const pos = new THREE.Vector3(), normal=new THREE.Vector3();
  const items=[];
  for(const [key,name,r] of anchors) {
    const root=nodes[key];if(!root)continue;
    root.getWorldPosition(pos);
    const mat = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false, uniforms:{tint:{value:new THREE.Color()},lift:{value:1},shift:{value:0}},
      vertexShader:'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float lift,shift;
        void main(){vec2 p=v-vec2(.09+shift,.04);float r=length(p*vec2(.99,1.14));
        float fold=exp(-pow(abs(r-.65)/.095,2.))*smoothstep(-.35,.5,p.x+.5*p.y);
        float soft=.08*exp(-5.*r*r);gl_FragColor=vec4(mix(vec3(.19,.13,.09),tint,fold),lift*(soft+.27*fold));}`
    });
    const mesh=new THREE.Mesh(geo,mat);
    mesh.rotation.x=-Math.PI/2;mesh.scale.setScalar(r*2.85);mesh.renderOrder=2;
    fxGroup.add(mesh);items.push({root,name,mesh,mat,base:pos.y});
  }
  return () => {for(const it of items){
    it.root.getWorldPosition(pos);
    const height=Math.abs(pos.y-it.base);
    it.mesh.visible=height<.09 && it.root.visible;
    if(!it.mesh.visible)continue;
    it.mesh.position.set(pos.x,it.base+.0006,pos.z);
    it.mat.uniforms.lift.value=Math.exp(-height*43);
    const fill=it.name?liquid.getFill(it.name):0;
    it.mat.uniforms.tint.value.setRGB(1,.98-.31*fill,.91-.64*fill,THREE.SRGBColorSpace);
    if(it.name)it.mat.uniforms.shift.value=.09*liquid.getSurfaceNormal(it.name,normal).x;
  }};
}

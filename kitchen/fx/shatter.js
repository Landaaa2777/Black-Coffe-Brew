import { breath } from './breath.js';
import { createFracture } from './fracture.js';
import { createSpill } from './spill.js';
import { createDents } from './dents.js';
import * as THREE from 'three';

const MAX_PARTICLES = 640;          // in the air at once, of each kind
const MAX_DUST = 120;
const MAX_LAID = 4096;              // on the ground, where they stay
const range = (a,b) => a + Math.random()*(b-a);

function dustMaterial() {
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
     vertexShader:`attribute float density; attribute float glass; varying float opacity; varying float silica; varying vec2 p;
      void main(){p=uv*2.-1.; opacity=density; silica=glass;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p; varying float opacity; varying float silica;
      float hash(vec2 q){return fract(sin(dot(q,vec2(43.7,238.3)))*43758.5453);}
      float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
      float d=length(p+.11*vec2(sin(4.*p.y),cos(5.*p.x)));
      float haze=.30*opacity*(.22+.78*noise(4.*p)) * pow(max(0.,1.-d*d),1.6);
       gl_FragColor=vec4(mix(vec3(.64,.48,.32),vec3(.83,.90,.89),silica),haze);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}

function leafGeometry() {
  const geo=new THREE.BufferGeometry();
  // A shallow central fold catches light as the leaf flutters. The tip curls
  // down, and the two halves differ slightly in colour.
  const pos=[], rgb=[], indices=[];
  const mid=new THREE.Color(0xb1bb69), blade=new THREE.Color(0x629047);
  for(let k=0;k<=10;k++) {
    const t=k/10, width=.46*Math.pow(Math.sin(Math.PI*t),.84)+.002;
    const z=2*t-1, y=.18*Math.sin(Math.PI*t)-.19*t*t, bend=.15*t*t;
    for(const f of [-1,-.045,0,.045,1]) {
      pos.push(bend+f*width, y-.4*Math.abs(f)*width+.035*f*z, z);
      const color=f===0 ? mid : blade;
      rgb.push(color.r,color.g,color.b);
    }
    if(k<10) for(let j=0;j<4;j++) {
      const a=k*5+j;
      indices.push(a,a+5,a+1,a+1,a+5,a+6);
    }
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createShatterFx({fxGroup,nodes,camera,getPreset,environment,liquidFx,powder,waterPass}) {
  const surfaces=['Kitchen_OpenShelf','Kitchen_Countertop','Kitchen_BrewBar_L_Top','Kitchen_BrewBar_R_Top','Kitchen_IslandTop','Kitchen_Floor']
    .filter(name=>nodes[name]).map(name=>new THREE.Box3().setFromObject(nodes[name]))
    .sort((a,b)=>b.max.y-a.max.y);
  const floor=nodes.Kitchen_Floor ? new THREE.Box3().setFromObject(nodes.Kitchen_Floor) : null;
  function support(x,y,z) {
    return surfaces.find(b=>x>=b.min.x && x<=b.max.x && z>=b.min.z && z<=b.max.z && y>=b.max.y-.012);
  }
  const group=new THREE.Group();
  group.name='Shatter FX';
  fxGroup.add(group);
  const batches=[], laid=new Map();
  function batch(label,geo,mat) {
    const mesh=new THREE.InstancedMesh(geo,mat,MAX_PARTICLES);
    mesh.name=label;
    mesh.castShadow=!mat.transparent;
    mesh.count=0;
    mesh.visible=false;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const dents=createDents(getPreset);
  const fracture=createFracture({group,getPreset,environment});
  let physics;
  const spill=createSpill({group,nodes,getPreset,liquidFx,environment,waterPass});
  const dust=batch('Ceramic dust',new THREE.PlaneGeometry(2,2),dustMaterial());
  const density=new THREE.InstancedBufferAttribute(new Float32Array(MAX_PARTICLES),1);
  density.setUsage(THREE.DynamicDrawUsage);
  dust.geometry.setAttribute('density',density);
  const silica=new THREE.InstancedBufferAttribute(new Float32Array(MAX_PARTICLES),1);
  dust.geometry.setAttribute('glass',silica.setUsage(THREE.DynamicDrawUsage));
  const soil=batch('Soil',new THREE.DodecahedronGeometry(1),new THREE.MeshStandardMaterial({color:0x503529,roughness:.99,flatShading:true}));
  // Tiny chips carry the fast part of the fracture without another set of
  // rigid bodies. The larger pieces remain attached to the Rapier simulation.
  const splinters=batch('Glass splinters',new THREE.OctahedronGeometry(1),new THREE.MeshPhysicalMaterial({
    envMap:environment,envMapIntensity:1.7,transparent:true,depthWrite:false,
    roughness:.06,clearcoat:1,opacity:.52,flatShading:true,
  }));
  const chips=batch('Ceramic chips',new THREE.DodecahedronGeometry(1),new THREE.MeshStandardMaterial({
    roughness:.76,flatShading:true,color:0xeadac2,
  }));
  const leaves=batch('Leaves',leafGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.60,side:THREE.DoubleSide}));
  // Chips, splinters, soil and leaves that have landed stay where they are. They are written
  // once and never touched again, so a floor full of them costs four draw calls.
  for(const mesh of [soil,splinters,chips,leaves]){
    const floorMesh=new THREE.InstancedMesh(mesh.geometry,mesh.material,MAX_LAID);
    floorMesh.name=mesh.name+' on the ground';
    floorMesh.castShadow=false;floorMesh.frustumCulled=false;
    floorMesh.count=0;floorMesh.visible=false;floorMesh.userData.next=0;
    group.add(floorMesh);laid.set(mesh,floorMesh);
  }
  function lay(p){
    const mesh=laid.get(p.mesh),i=mesh.userData.next++%MAX_LAID;
    place(p,p.radius);
    mesh.setMatrixAt(i,dummy.matrix);
    mesh.count=Math.min(MAX_LAID,mesh.userData.next);mesh.visible=true;
    mesh.instanceMatrix.addUpdateRange(i*16,16);mesh.instanceMatrix.needsUpdate=true;
  }
  function place(p,r){
    dummy.position.copy(p.pos);
    if(p.mesh===dust)dummy.quaternion.copy(billboard);else dummy.rotation.copy(p.rot);
    dummy.scale.set(r*p.aspect,p.mesh===splinters?r*.22:p.mesh===chips?r*.6:r,r);
    dummy.updateMatrix();
  }
  const particles=[], dummy=new THREE.Object3D(), box=new THREE.Box3(), size=new THREE.Vector3();
  const billboard=new THREE.Quaternion();
  let airborneDust=0;

  function emit(mesh,point,radius,power) {
    const a=range(0,2*Math.PI), horizontal=power*range(.22,1);
    const p={
      mesh, pos:point.clone(), vel:new THREE.Vector3(Math.cos(a)*horizontal,range(.24,1)*power,Math.sin(a)*horizontal),
      rot:new THREE.Euler(range(-1,1),a,range(-1,1)),spin:range(-11,11),radius,
      aspect:range(.65,1.15),age:0,life:8,rest:false,
    };
    if(mesh===dust?airborneDust>=MAX_DUST*getPreset().particleBudget:particles.length>=MAX_PARTICLES)return p;
    if(mesh===dust)airborneDust++;
    particles.push(p);
    return p;
  }
  // Compile the same layer, lights and linear HDR output used at impact.
  // Use stand-ins so no fragment, drop or grain has to enter the simulation.
  async function precompile(renderer,scene){
    const target=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});
    const stage=new THREE.Scene(),eye=camera.clone(false);
    eye.position.set(0,0,2);
    eye.quaternion.identity();
    eye.layers.mask=fxGroup.layers.mask;
    stage.environment=scene.environment;
    for(const light of scene.children){
      if(!light.isLight||!light.visible||!eye.layers.test(light.layers))continue;
      const clone=light.clone();
      if(clone.shadow)clone.shadow.mapSize.set(16,16);
      stage.add(clone);
    }
    const representatives=new THREE.BoxGeometry();
    // A box only has six material groups. Give every variant a real draw,
    // including glass without its light map and the newly exposed edges.
    for(const m of fracture.warmMaterials(nodes))stage.add(new THREE.Mesh(representatives,m));
    fxGroup.traverse(o=>{
      if(batches.includes(o))return;
      if(!o.isMesh||!(o.parent===group||/beans|granular|airborne coffee/i.test(o.name)))return;
      const proxy=o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry,o.material,1) :
        new THREE.Mesh(o.geometry.attributes.position ? o.geometry : representatives,o.material);
      if(o.isInstancedMesh && /beans/i.test(o.name))proxy.setColorAt(0,new THREE.Color(0xffffff));
      proxy.castShadow=o.castShadow;
      stage.add(proxy);
    });
    // Instance matrices belong to the mesh, not to its shared geometry.
    // Borrow the real batches before gameplay to upload their buffers too.
    for(const batch of batches){
      stage.add(batch);batch.visible=true;batch.count=1;
    }
    for(const obj of stage.children){
      if(!obj.isMesh)continue;
      obj.layers.mask=eye.layers.mask;
      obj.frustumCulled=false;
    }
    const saved=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      await renderer.compileAsync(stage,eye);
      // On ANGLE the driver can still defer pipeline setup until the first draw.
      renderer.render(stage,eye);
    } finally {
      renderer.setRenderTarget(saved);
      for(const batch of batches){
        batch.visible=false;batch.count=0;group.add(batch);
      }
      for(const obj of stage.children){
        if(obj.isInstancedMesh)obj.dispose();
        if(obj.isLight)obj.shadow?.dispose();
      }
      stage.clear();
      representatives.dispose();
      target.dispose();
    }
  }
  // Dust and fluid respond immediately. During a burst, clip at most one
  // shell per frame and reserve the shared rigid body budget for all hits.
  const pending=[];
  let clipped=false;
  function shatter(hit) {
    const {object,name,point,speed,material}=hit;
    if(!object || !point)return;
    // Paper that has burnt away: only what was in it is left.
    if(material==='paper'){spill.release(hit);return;}
    const shell={...hit,point:point.clone(),physics:hit.physics??physics,stain:shatter.stain?.(object)};
    if(clipped||pending.length)pending.push(shell);
    else { fracture.breakShell(shell);clipped=true; }
    spill.release(hit);powder.shatter(hit);
    const budget=getPreset().particleBudget;
    const count=n=>Math.max(1,Math.round(n*budget));
    const power=THREE.MathUtils.clamp(speed*.17,.63,2.2);
    const span=object ? box.setFromObject(object).getSize(size).length() : .17;
    const scale=THREE.MathUtils.clamp(span/.19,.55,1.65);
    const fresh=point.clone();
    const ground=support(point.x,point.y+.05,point.z);
    fresh.y=Math.max(point.y,ground?.max.y??0)+.013*scale;
    for(let i=0;i<count(8);i++) {
      const p=emit(dust,fresh,range(.017,.031)*scale,power*.39);
      p.glass=material==='glass';
      p.life=range(.32,.69);
    }
    const glass=material==='glass',face=hit.normal;
    for(let i=0;i<count((glass?17:9)*power);i++){
      const p=emit(glass?splinters:chips,fresh,range(.0011,.0035)*scale,power*range(.7,1.6));
      p.spin*=3;
      p.aspect=glass?range(1.15,2.35):range(.7,1.3);
      if(hit.velocity)p.vel.addScaledVector(hit.velocity,.09);
      if(face && p.vel.dot(face)<0)p.vel.addScaledVector(face,-1.45*p.vel.dot(face));
    }
    if(material==='pottery' && name==='Kitchen_PottedPlant') {
      for(let i=0;i<count(24);i++) {
        const p=emit(soil,fresh,range(.002,.009)*scale,power*.72);
        p.pos.y+=range(.012,.055);
      }
      for(let i=0;i<count(8);i++) {
        const p=emit(leaves,fresh,range(.011,.029)*scale,power*.64);
        p.pos.y+=range(.045,.12);
      }
    }
  }

  function advance(p,dt) {
    const oldY=p.pos.y;
    if(p.mesh===dust) {
      p.vel.multiplyScalar(Math.exp(-4*dt));
      p.vel.y+=.26*dt;
    } else if(p.mesh===leaves) {
      p.vel.x+=Math.sin(9*p.age+p.spin)*dt*.61;
      p.vel.y=Math.max(-.72,p.vel.y-3.5*dt);
    } else p.vel.y-=9.81*dt;
    p.pos.addScaledVector(p.vel,dt);
    if(p.mesh===dust) return;
    if(floor) {
      for(const axis of ['x','z']){
        const inside=THREE.MathUtils.clamp(p.pos[axis],floor.min[axis]+.01,floor.max[axis]-.01);
        if(inside!==p.pos[axis]) { p.pos[axis]=inside;p.vel[axis]*=-.35; }
      }
    }
    p.rot.x+=p.spin*dt;
    p.rot.z+=p.spin*.7*dt;
    const surface=support(p.pos.x,oldY,p.pos.z);
    const y=(surface?.max.y??0)+p.radius*(p.mesh===soil || p.mesh===chips ? .65 : .24);
    if(p.pos.y>y || p.vel.y>0) return;
    p.pos.y=y;
    const glass=p.mesh===splinters;
    p.vel.y*=glass?-.38:-.26;
    const friction=glass?.72:.54;
    p.vel.x*=friction; p.vel.z*=friction; p.spin*=.58;
    if(p.vel.y<.19) {
      p.rest=true;
      p.rot.x=p.rot.z=0;
    }
  }

  function update(dt) {
    if(!clipped&&pending.length)fracture.breakShell(pending.shift(),true);
    clipped=false;
    fracture.update(dt);
    spill.update(dt);
    if(!particles.length) return;
    camera.getWorldQuaternion(billboard);
    for(const b of batches) b.count=0;
    for(let i=particles.length-1;i>=0;i--) {
      const p=particles[i];
      p.age+=dt;
      if(p.mesh===dust && p.age>=p.life) { particles.splice(i,1);airborneDust--;continue; }
      const steps=Math.ceil(dt/.0167);
      for(let j=0;j<steps && !p.rest;j++) advance(p,dt/steps);
      if(p.rest || (p.mesh!==dust && p.age>=p.life)) { lay(p);particles.splice(i,1);continue; }
      const t=p.age/p.life;
      let r=p.radius;

      if(p.mesh===dust) {
        r*=.6+1.65*t;
        density.setX(dust.count,1-t*t);
        silica.setX(dust.count,p.glass?1:0);
      }
      place(p,r);
      p.mesh.setMatrixAt(p.mesh.count++,dummy.matrix);
    }
    if(dust.count) {density.needsUpdate=true;silica.needsUpdate=true;}
    for(const b of batches) {
      b.visible=b.count>0;
      if(b.visible) b.instanceMatrix.needsUpdate=true;
    }
  }
  shatter.reset=()=>{
    pending.length=0;clipped=false;
    dents.reset();fracture.reset();spill.reset();powder.reset();
    particles.length=0;airborneDust=0;
    for(const b of laid.values()) { b.count=0;b.visible=false;b.userData.next=0; }
    for(const b of batches) { b.count=0;b.visible=false; }
  };
  shatter.dent=dents.dent;
  shatter.tip=(name,dt,velocity)=>{
    if(name==='Kitchen_CinnamonJar')powder.tip(name,dt,velocity);
    else spill.tip(name,dt,velocity);
  };
  shatter.stream=spill.stream;
  shatter.setFoam=spill.setFoam;
  shatter.films=spill.films;           // what runs over the rim of a full vessel (film.js)
  shatter.puddles=spill.puddles;shatter.aloft=spill.aloft;
  // Spilled alcohol and the drops in the air: fire.js burns them.
  shatter.alcohol=spill.alcohol;shatter.drops=spill.drops;
  shatter.setVessels=spill.setVessels;
  shatter.setPhysics=world=>{physics=world;spill.setPhysics(world);};
  // Cut everything that can break, a few at a time, and hand each batch of new pieces to
  // `upload`, which draws them once out of sight.
  // `onProgress` is told how far it has gone, from 0 to 1. Gives back how many were cut, and
  // which took the longest, for whoever is timing the loading.
  shatter.prepare=async(list,apart,upload,onProgress)=>{
    let batch=[],since=performance.now(),done_=0,most=0,worst='';
    for(const {object,glass} of list){
      const t=performance.now();
      batch.push(...fracture.prepare(object,glass,physics,apart));
      const took=performance.now()-t;
      if(took>most){most=took;worst=object.name;}
      done_+=1;
      if(performance.now()-since<30)continue;
      upload?.(batch);batch=[];
      onProgress?.(done_/list.length);
      await breath();
      since=performance.now();
    }
    if(batch.length)upload?.(batch);
    onProgress?.(1);
    return {count:list.length,most,worst};
  };
  shatter.stats=()=>({...fracture.stats(),laid:[...laid.values()].reduce((n,m)=>n+m.count,0),air:particles.length});
  return {shatter,update,precompile};
}

import { jetSkin, jetFoot, layDrop, mouthOf, beat, leave, ripen, drift } from './jet.js';
import * as THREE from 'three';
import { createPuddles } from './puddle.js';
import { createFilms } from './film.js';
import { PURE, mixture, stirIn, kindOf, makeLook, lookOf } from './blend.js';

// Liquid, kind and m³ when full. Since turn 27 the volumes are the real ones of the meshes,
// so that what leaves one vessel is what arrives in the next (kitchen/pouring.js).
export const vessels={
  WaterCarafe:['WaterCarafe_Water','water',.001377],MilkBottle:['MilkBottle_Milk','milk',.000524],
  SyrupCaramel:['SyrupCaramel_Liquid','caramel',.000484],SyrupVanilla:['SyrupVanilla_Liquid','vanilla',.000484],
  Cup:['Cup_Coffee','coffee',.000233],Mug:['Mug_Coffee','coffee',.000319],
  V60_Server:['Server_Coffee','coffee',.000563],FrenchPress:['FrenchPress_Coffee','coffee',.000982],
  MokaPot:['MokaPot_Coffee','coffee',.000209],
};
export const MOKA_BASE=['MokaPot_Water','water',.00021];
const liquids={
  water:[0x263733,.38],coffee:[0x421a09,.92],milk:[0xfff1d9,1],caramel:[0xb06a20,.85],vanilla:[0xe0b75e,.76],
};
const GLOW={milk:.17,caramel:.55,vanilla:.4};
const gravity=9.81;
// Told where each drop lands (point, m³, mixture, burning): fire.js puts out what gets wet.
export const splashes={land:null,cross:null};
const V=()=>new THREE.Vector3(), BEADS=720;

export function createSpill({group,nodes,getPreset,liquidFx,environment,waterPass}){
  const levels=['Kitchen_Floor','Kitchen_IslandTop','Kitchen_Countertop','Kitchen_OpenShelf','Kitchen_BrewBar_L_Top','Kitchen_BrewBar_R_Top']
    .filter(n=>nodes[n]).map(n=>new THREE.Box3().setFromObject(nodes[n])).sort((a,b)=>b.max.y-a.max.y);
  const floor=levels.at(-1);
  // The drip tray under the dispenser of the refrigerator (cooler.js): water lies between its bars and
  // runs off where it stands out. It goes in before the floor, whatever its height.
  const tray=new THREE.Box3(new THREE.Vector3(1.7725,.925,-.505),new THREE.Vector3(1.954,.9516,-.239));
  tray.walled=(dx,dz,x)=>dx>0||dz!==0&&x>1.862;
  if(floor)levels.splice(-1,0,tray);
  const jetTime={value:0};
  const batches={}, drops=[], dummy=new THREE.Object3D(), tmp=V(), pending=new Map();
  const travel=V(), previous=V(), wallNormal=V(), flat=V().set(0,1,0), still=V();
  let physics,foam;
  const water = mix => !mix || !(mix.alcohol || mix.coffee || mix.milk || mix.caramel || mix.vanilla);
  let clock=0, elapsed=0;
  const edges=[], puddles=createPuddles({group,levels,environment,onEdge:overEdge});
  function support(p,ceiling){
    return levels.findIndex(b=>b.max.y<=ceiling+.002 && b.min.x<=p.x && b.max.x>=p.x && b.min.z<=p.z && b.max.z>=p.z);
  }
  for(const [kind,[color,opacity]] of Object.entries(liquids)){
    // Drops of water bend what is behind them, as the jet does.
    const mat=kind==='water'?waterPass.bead:new THREE.MeshPhysicalMaterial({color,roughness:kind==='milk'?.26:.105,clearcoat:.8,ior:1.333,
      transparent:opacity<1,opacity,envMap:environment,envMapIntensity:{water:.9,milk:1.25,caramel:.8,vanilla:.9}[kind]??.41,depthWrite:opacity===1});
    // Light goes through a thin jet of milk or syrup and comes back with its colour.
    if(GLOW[kind]){mat.emissive.set(color);mat.emissiveIntensity=GLOW[kind];}
    const beads=new THREE.InstancedMesh(new THREE.SphereGeometry(1,9,6),mat,BEADS);
    beads.name=kind+' airborne';beads.frustumCulled=false;beads.count=0;beads.visible=false;
    const running=(kind==='water'?waterPass.material:mat).clone();
    running.onBeforeCompile=shader=>{
      (kind==='water'?waterPass.material:mat).onBeforeCompile(shader);
      shader.uniforms.jetTime=jetTime;
      shader.vertexShader='uniform float jetTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float fall=clamp(.5-position.y,0.,1.);
        float ripple=sin(fall*20.-jetTime*34.+instanceMatrix[3].x*122.);
        transformed.xz*=1.+.29*fall*fall*ripple;
        transformed.x+=.85*sqrt(fall);`);
    };
    running.customProgramCacheKey=()=>'edge stream '+(kind==='water');
    const threads=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,12,24,true),running,32);
    threads.name=kind+' edge streams';threads.frustumCulled=false;threads.visible=false;threads.count=0;
    const pendantGeo=new THREE.SphereGeometry(1,12,12);
    const lathe=pendantGeo.attributes.position;
    for(let i=0;i<lathe.count;i++){
      const y=lathe.getY(i),neck=1-.68*THREE.MathUtils.smoothstep(y,-.2,.93);
      lathe.setXYZ(i,lathe.getX(i)*neck,y,lathe.getZ(i)*neck);
    }
    pendantGeo.computeVertexNormals();
    const pendants=new THREE.InstancedMesh(pendantGeo,mat,32);
    pendants.name=kind+' pendant drops';pendants.frustumCulled=false;pendants.visible=false;pendants.count=0;
    const jet=threads.geometry.attributes.position;
    for(let i=0;i<jet.count;i++){
      const t=.5-jet.getY(i);
      const width=(1-.55*t)*(1-.75*t*t*(.5+.5*Math.cos(30*t)));
      jet.setXYZ(i,jet.getX(i)*width,jet.getY(i),jet.getZ(i)*width);
    }
    threads.geometry.computeVertexNormals();
    group.add(beads,threads,pendants);
    // The tube of a free pour is made when one starts. This stands in for it while the kitchen
    // loads, so that its shader is ready (shatter.js precompile) and the first spill does not stall.
    const ready=new THREE.Mesh(pendantGeo,mat);
    ready.name=kind+' jet stand-in';ready.visible=false;ready.raycast=()=>{};group.add(ready);
    batches[kind]={beads,threads,pendants};
    if(kind==='water'){for(const o of [beads,threads,pendants])o.userData.refracts=true;waterPass.sources.push(beads,threads,pendants);}
  }
  const REST=2.2;                                                       // s a bead looks for the edge
  // `mix`: what it is made of (fx/blend.js). That gives the puddle its colour.
  function drop(kind,pos,vel,vol,mix,splash=true){
    if(vol<=0)return;
    if(drops.length>=Math.floor(170*getPreset().particleBudget)){
      // Coalesce parcels of the same fluid when the spray budget is exhausted.
      const fuel=mix?.alcohol>.5,peer=drops.find(p=>p.kind===kind&&(p.mix.alcohol>.5)===fuel);
      if(peer){stirIn(peer.mix,peer.vol*1e6,mix||PURE[kind],vol*1e6);peer.vol+=vol;return;}
      const old=drops.shift(),s=support(old.pos,old.pos.y);
      puddles.land(s<0?levels.length-1:s,old.pos,old.vol,old.mix,old.vel,old.lit);
    }
    const p={kind,pos:pos.clone(),vel:vel.clone(),vol,mix:mixture(mix||PURE[kind]),splash,age:0,phase:Math.random()*3,lit:false};
    drops.push(p);return p;
  }
  const films=createFilms({group,levels,environment,glass:waterPass.glass,liquidFx,
    land(s,pos,vol,mix,vel){
      puddles.land(s,pos,vol,mix,vel);splashes.land?.(pos,vol,mix,false);
      if(foam?.active()&&water(mix))foam.wash(pos,pos,vol*1e6);
    },
    drop(kind,pos,vel,vol,mix,source){const p=drop(kind,pos,vel,vol,mix);if(p)p.source=source;}});
  // The kitchen's open vessels, whatever they are, and the ones that run out by the rules of
  // kitchen/pouring.js, which hands them over once the game is ready:
  // { list(), leak(name,dt,velocity), burst(name), shut(name) }.
  let others=null;
  const owner=Object.fromEntries([...Object.entries(vessels).map(([name,[id]])=>[id,name]),[MOKA_BASE[0],'MokaPot']]);
  const tipsHere=new Set(['Cup','Mug','V60_Server','FrenchPress','MokaPot']);
  // Broken with something in it: it bursts where the liquid was.
  function burst(name,velocity){
    films.burst(name);
    for(const c of others?.burst(name)||[]){
      if(c.mix.alcohol>.5){scatter(c,velocity);c.empty();continue;}
      const count=Math.max(6,Math.ceil(72*getPreset().particleBudget*Math.sqrt(c.ml/500)));
      for(let i=0;i<count;i++){
        const a=Math.random()*2*Math.PI,v=V().set(Math.cos(a)*.24,Math.random()*.32,Math.sin(a)*.24);
        if(velocity)v.addScaledVector(velocity,.32);
        drop(c.kind,c.at(V()),v,c.ml*1e-6/count,c.mix);
      }
      c.empty();
    }
  }
  // The lamp's alcohol goes on the way the lamp was going and flies apart, the harder the blow the
  // further, in drops of every size. fire.js sets fire to them if there is a flame about.
  function scatter(c,velocity){
    const count=Math.max(14,Math.round(58*getPreset().particleBudget)),hit=Math.min(6,velocity?.length()??1),v=V(),at=V();
    const share=Array.from({length:count},()=>.12+Math.random()**2.4),all=share.reduce((a,b)=>a+b,0);
    for(const s of share){
      const a=Math.random()*2*Math.PI,kick=(.22+.24*hit)*Math.sqrt(Math.random())*(1.25-.6*s);
      v.set(Math.cos(a)*kick,.25+(.12+.22*hit)*Math.random()*(1.3-.7*s),Math.sin(a)*kick);
      if(velocity){v.x+=velocity.x*.3;v.z+=velocity.z*.3;}
      c.at(at).y+=.012;
      drop(c.kind,at,v,c.ml*1e-6*s/all,c.mix);
    }
  }
  function release({name,velocity}){
    const spec=vessels[name];if(!spec)return burst(name,velocity);
    films.burst(name);
    const [id,base,capacity]=spec,m=nodes[id],fill=liquidFx.getFill(id),kind=liquidFx.content(id)||base,mix={...liquidFx.mixture(id)};
    if(!m || fill<=0)return;
    m.updateWorldMatrix(true,false);
    const attr=m.geometry.attributes.position;
    m.geometry.computeBoundingBox();
    const bb=m.geometry.boundingBox;
    const count=Math.max(8,Math.ceil(72*getPreset().particleBudget*Math.sqrt(fill)));
    // Sample sections of the actual lathed liquid volume, in its current pose.
    const rings=new Map();
    for(let i=0;i<attr.count;i++){
      const y=attr.getY(i),r=Math.hypot(attr.getX(i),attr.getZ(i));
      rings.set(y,Math.max(rings.get(y)||0,r));
    }
    const profile=[...rings].sort((a,b)=>a[0]-b[0]),cloud=[];
    const normal=liquidFx.getSurfaceNormal(id,V()),maxRadius=Math.max(...rings.values());
    // Sections are weighted by area. Keep the lowest fraction in the gravity
    // frame, including for a bottle that reaches the counter on its side.
    for(let i=0;i<384;i++){
      const y=THREE.MathUtils.lerp(bb.min.y,bb.max.y,(i+.5)/384);
      let j=1;while(j<profile.length-1 && profile[j][0]<y)j++;
      const a=profile[j-1],b=profile[j]||a;
      const section=THREE.MathUtils.lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]||1));
      if(i && Math.random()*maxRadius*maxRadius>section*section)continue;
      const r=section*Math.sqrt(Math.random());
      const angle=Math.random()*2*Math.PI,offset=V().set(r*Math.cos(angle),y,r*Math.sin(angle));
      const p=m.localToWorld(offset);
      cloud.push({p,angle,height:normal.dot(p)});
    }
    cloud.sort((a,b)=>a.height-b.height);
    const volume=capacity*fill+(pending.get(id)||0);
    for(let i=0;i<count;i++){
      const {p,angle}=cloud[Math.floor((i+Math.random())/count*fill*cloud.length)];
      const v=V().set(Math.cos(angle)*.24,Math.random()*.32,Math.sin(angle)*.24);
      if(velocity)v.addScaledVector(velocity,.32);
      drop(kind,p,v,volume/count,mix);
    }
    liquidFx.setFill(id,0);
    pending.delete(id);
  }
  function tip(name,dt,velocity){
    if(!tipsHere.has(name)&&name!=='MokaPot_Top'&&others)return others.leak(name,dt,velocity);
    if(name==='MokaPot' && nodes.MokaPot_Top?.parent!==nodes.MokaPot && liquidFx.getFill('MokaPot_Water')>0)
      drain(MOKA_BASE,dt,velocity);
    const spec=name==='MokaPot_Top'?vessels.MokaPot:vessels[name];if(!spec || dt<=0)return;
    if(name==='MokaPot' && !nodes.MokaPot.getObjectByName('MokaPot_Coffee'))return;
    drain(spec,dt,velocity);
  }
  const clearJet=waterPass.material;
  const STATE=['age','r','flux','phase','swell','turn','oval'];
  const end=()=>({pos:V(),normal:V().set(0,1,0),age:0,r:0,flux:0,phase:0,swell:0,turn:0,oval:0,at:-10,fall:0,speed:0,was:{}});
  const lanes=new Map(),side=V(),down=V(),orientation=new THREE.Quaternion();
  // One entry for each vessel of others.list(): its mouth and its surface in the world, this frame.
  const entries=new Map(),mouths=[];
  function drain(spec,dt,velocity){
    const [id,base,capacity]=spec,fill=liquidFx.getFill(id),m=nodes[id];
    if(!m||fill<=0||dt<=0)return;
    const kind=liquidFx.content(id)||base,mix={...liquidFx.mixture(id)};
    m.updateWorldMatrix(true,false);
    const bb=m.geometry.boundingBox;
    down.set(0,-1,0).applyQuaternion(m.getWorldQuaternion(orientation).invert());
    const cos=-down.y,sine=Math.hypot(down.x,down.z);
    const mouth=liquidFx.bottleLip(id,cos,sine);
    const radius=mouth?.radius??bb.max.x,height=bb.max.y-bb.min.y;
    const retained=mouth?.retained??(cos<=0?0:THREE.MathUtils.clamp(1-radius*sine/(height*cos),0,1));
    const excess=fill-retained;
    if(excess<=.0001)return;
    // Torricelli speed at the lip and a wetted aperture that shrinks to
    // a trickle as the hydraulic head tends to zero.
    const viscous=kind==='caramel'||kind==='vanilla';
    const speed=Math.sqrt(2*gravity*height*excess);
    const flowRadius=Math.min(radius*.23,viscous?.003:.0067)*Math.min(1,.28+2.2*excess);
    const flux=Math.PI*flowRadius**2*speed*(viscous?.29:.79);
    const amount=Math.min(excess*capacity,flux*dt);
    liquidFx.setFill(id,Math.max(0,fill-amount/capacity));
    if(!gathered(id,amount,flux,amount>=excess*capacity))return;
    const lip=V().set(radius*down.x/(sine||1),bb.max.y,radius*down.z/(sine||1));
    // The carafe mesh ends below the rim of the glass neck.
    if(id==='WaterCarafe_Water')lip.y=.207;
    lip.applyMatrix4(m.matrixWorld);
    const jet=V().set(0,1,0).applyQuaternion(orientation.invert());
    jet.y=Math.min(0,jet.y)-.13;
    jet.normalize().multiplyScalar(Math.min(.48,speed*.32)).addScaledVector(tmp.copy(velocity).clampLength(0,5),.78);
    emit(id,kind,lip,jet,flux,true,mix);
  }
  // Small amounts wait until they make a parcel.
  let parcelVolume=0;
  function gathered(id,amount,flux,all=false){
    parcelVolume=(pending.get(id)||0)+amount;
    const interval=1/(46+54*getPreset().particleBudget);
    if(parcelVolume<Math.max(6e-8,flux*interval)&&!all){pending.set(id,parcelVolume);return false;}
    pending.delete(id);return true;
  }
  // What runs out of a spout with nothing under it, or over the rim of a full vessel: m³ in
  // this step, from a point and with a velocity in the world. The cups below can catch it.
  // `last`: nothing more will come, so what is waiting goes with it.
  function stream(id,kind,point,velocity,amount,dt,catchable=true,mix,last=false){
    if(amount<=0||dt<=0)return;
    const flux=amount/dt;
    if(gathered(id,amount,flux,last))emit(id,kind,point,velocity,flux,catchable,mix);
  }
  // The skin of a jet, with the colour of what it carries. One of each per lane: they share
  // their shader with the drops, so nothing is compiled.
  const tint=makeLook(),weak=new THREE.Color().setRGB(.46,.2,.06);
  function skin(lane,kind,mix=PURE[kind]){
    if(kind==='water')return clearJet;
    const cloudy=kind==='milk'||kind==='coffee'&&mix.milk>.06,name=cloudy?'milk':kind,plain=batches[name].beads.material;
    const mat=lane.skins[name]??=plain.clone();
    mat.color.copy(plain.color);
    if(cloudy&&mix.coffee>.01)mat.color.setRGB(...lookOf(mix,tint).tone);
    else if(name==='coffee')mat.color.lerpColors(weak,plain.color,Math.min(1,mix.coffee));
    mat.emissive.copy(mat.color);
    return mat;
  }
  function emit(id,kind,lip,jet,flux,catchable=true,mix){
    if(kind==='water'&&foam?.active()&&water(mix)&&catchable)
      foam.aimWater(owner[id]||id,lip,jet);
    const parcel=drop(kind,lip,jet,parcelVolume,mix);
    if(parcel)parcel.source=catchable?owner[id]||id:null;
    if(flux<1.2e-6)return;
    let lane=lanes.get(id);
    if(!lane){
      const water=kind==='water'?clearJet:batches[kind].beads.material;
      lane={kind,tube:jetSkin(group,'Free pour '+id,water,()=>{const m=batches[lane.kind].beads;return m.count<BEADS?m:null;}),
        ring:jetFoot(group,'Spill foot '+id,water),lip:end(),foot:end(),samples:[],last:-10,skins:{},
        mouth:mouthOf(id),seed:60*Math.random(),phase:0,landed:0,surge:0,running:false,kept:0,drips:0};
      lanes.set(id,lane);waterPass.sources.push(lane.tube.mesh,lane.ring.mesh);
    }
    const since=elapsed-lane.last,clock=lane.seed+elapsed,oval=lane.mouth<.007||id==='ColdNozzle'?.14:.5;
    lane.kind=kind;lane.tube.mesh.material=lane.ring.mesh.material=skin(lane,kind,mix);
    if(since>.3)lane.tube.across.set(-jet.z,0,jet.x+1e-6).normalize();
    lane.phase+=beat(flux,clock)*Math.min(.05,since);
    lane.last=elapsed;lane.flux=flux;lane.speed=jet.length();lane.oval=oval;lane.lip.pos.copy(lip);
    // How long the jet stays open after a parcel: until the next one is due.
    lane.gap=1.7*Math.max(parcelVolume/flux,1/60);
    // With the air full of drops the parcel joins another one; the jet still starts at the mouth.
    if(!parcel)return;
    if(id==='ColdNozzle'&&lane.kept<LEFT){const some=Math.min(LEFT-lane.kept,parcel.vol*.2);parcel.vol-=some;lane.kept+=some;lane.mix=parcel.mix;lane.source=parcel.source;}
    parcel.lane=lane;leave(parcel,flux,lane.phase,clock,oval);
    // It wanders a little, more the further it falls.
    parcel.vel.x+=.012*drift(clock*.6+11);parcel.vel.z+=.012*drift(clock*.6+23);
  }
  // Where a parcel of a jet went in: the jet reaches as far as there.
  // `deep`: how far it had gone through the surface when the frame caught it.
  function lands(p,normal,deep){
    const lane=p.lane;if(!lane)return;
    const f=lane.foot;
    f.pos.copy(p.pos);f.normal.copy(normal);f.at=elapsed;f.speed=p.vel.length();f.fall=p.age-deep/Math.max(.2,-p.vel.dot(normal));
    for(const key of STATE)f[key]=f.was[key]=p[key];
  }
  function prepareReceivers(dt){
    mouths.length=0;
    for(const r of others?.list()||[]){
      let m=entries.get(r.name);
      if(!m)entries.set(r.name,m={name:r.name,cooldown:0,rim:V(),axis:V(),plane:V(),up:V()});
      m.r=r;m.radius=r.radius;m.id=r.jet.to;m.cooldown-=dt;
      let shown=true;
      for(let o=r.body;o;o=o.parent)shown&&=o.visible;
      if(!shown||r.open&&!r.open()||others.shut(r.name))continue;
      r.mouth(m.rim);
      m.axis.set(0,1,0).transformDirection(r.body.matrixWorld);
      if(m.axis.y<.67)continue;
      if(m.id){liquidFx.getSurfaceWorldPosition(m.id,m.plane);liquidFx.getSurfaceNormal(m.id,m.up);}
      else{r.jet.at.getWorldPosition(m.plane);m.up.set(0,1,0);}
      mouths.push(m);
    }
  }
  // Sweep the trajectory across the rim before testing the liquid plane.
  // A bead passing the side of a mug cannot enter it through the wall.
  function receive(p){
    if(!p.source||p.vel.y>=0)return false;
    for(const entry of mouths){
      if(entry.name===p.source||(p.inside&&p.inside!==entry))continue;
      if(p.inside&&p.pos.distanceToSquared(entry.plane)>.24**2){p.inside=null;continue;}
      const height=side.subVectors(p.pos,entry.rim).dot(entry.axis);
      if(!p.inside){
        if(height>0)continue;
        const before=tmp.subVectors(previous,entry.rim).dot(entry.axis);
        if(before<0)continue;
        tmp.lerp(side,before/Math.max(.000001,before-height));
        if(tmp.lengthSq()-tmp.dot(entry.axis)**2>entry.radius**2)continue;
        p.inside=entry;
      }
      side.addScaledVector(entry.axis,-height);
      const radial=side.length();
      if(radial>entry.radius){
        p.pos.addScaledVector(side,.96*entry.radius/radial-1);
        p.vel.x*=.3;p.vel.z*=.3;
      }
      const distance=tmp.subVectors(p.pos,entry.plane).dot(entry.up);
      if(distance>.0005)return false;
      p.pos.addScaledVector(entry.up,-distance);
      lands(p,entry.up,-distance);
      if(p.splash&&p.vol>3e-7&&entry.cooldown<=0&&drops.length+3<Math.floor(170*getPreset().particleBudget)){
        // Redirect part of the incoming volume upwards. These droplets must
        // return through the same free surface before they count as filled.
        for(let j=0,way=6.283*Math.random();j<2;j++){
          const portion=p.vol*(.003+.018*Math.random()**2),a=way+(Math.random()-.2+j)*2.4,out=.03+.11*Math.random();
          const v=V().set(out*Math.cos(a),Math.min(.6,-p.vel.y*(.1+.24*Math.random())),out*Math.sin(a));
          const rebound=drop(p.kind,p.pos,v,portion,p.mix,false);
          rebound.source=p.source;rebound.inside=entry;
          p.vol-=portion;
        }
      }
      const taken=entry.r.add(p.vol*1e6,p.kind,p.mix)*1e-6;
      if(taken>0 && entry.cooldown<=0){
        entry.cooldown=.035+.07*Math.random();
        if(entry.id)liquidFx.splash(entry.id,Math.min(1.2,(.2+.36*Math.random())*p.vel.length()),p.pos);
      }
      p.vol-=taken;
      if(p.vol>1e-12)films.pour(entry.r,p.vol*1e6,p.mix);      // it runs over the rim
      return true;
    }
    return false;
  }
  function drawLanes(dt){
    for(const lane of lanes.values()){
      const {tube,ring,lip,foot,samples:path}=lane;
      const open=elapsed-lane.last<Math.max(lane.gap,1.7*dt),wet=elapsed-foot.at<.08;
      let starts=open;
      tube.begin();path.length=0;
      if(!open&&lane.running)close(lane);
      lane.running=open;if(!open&&lane.kept>0)dribble(lane,dt);
      if(open){
        const clock=lane.seed+elapsed;
        leave(lip,lane.flux,lane.phase+beat(lane.flux,clock)*(elapsed-lane.last),clock,lane.oval);
        ripen(lip,0,lane.speed,lane.mouth,lane.kind);path.push(lip);
      }
      for(let i=drops.length-1;i>=0;i--){
        const p=drops[i];
        if(p.lane!==lane)continue;
        const near=path.at(-1);p.linked=false;
        if(near&&(near===lip?p.pos.distanceToSquared(lip.pos)>.15**2:p.age-near.age>.08)){run(lane,starts,false);starts=false;}
        path.push(p);
      }
      let whole=false;
      if(path.length&&wet){
        // The water going in now left the mouth between the last parcel in the air and the one that
        // landed before it.
        const p=path.at(-1),old=foot.was.age+elapsed-foot.at,f=Math.max(.02,(foot.fall-p.age)/(old-p.age||1));
        if(old>p.age&&f<=1){for(const key of STATE)foot[key]=p[key]+((key==='age'?old:foot.was[key])-p[key])*f;path.push(foot);}
        whole=foot.swell<1;
      }
      run(lane,starts,wet);tube.finish();
      // The splash at the foot: steady while the jet is whole, then drop by drop.
      const crest=Math.floor(foot.phase/6.2832+.5);
      lane.surge*=Math.exp(-dt*17);
      if(wet){if(whole)lane.surge+=(1-lane.surge)*Math.min(1,dt*30);else if(crest!==lane.landed)lane.surge=1.15;}
      lane.landed=crest;
      ring.mesh.visible=lane.surge>.05;
      if(ring.mesh.visible)ring.draw(foot.pos,foot.normal,Math.min(.009,foot.r*(whole?1:1.4))*(1+.6*Math.max(0,1-lane.surge)),lane.surge*Math.min(1.3,.3+.32*foot.speed),lane.seed+elapsed,lane.surge);
    }
  }
  // The supply stops: the last of the jet comes out thin, and parts into drops. This is only how it
  // is drawn; the parcels keep what they hold.
  function close(lane){
    let first=null;
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i];if(p.lane!==lane)continue;
      first??=p.age;
      const w=(p.age-first)/.07;if(w>=1)break;
      p.flux*=.16+.84*w*w;p.swell=Math.max(p.swell,.7*(1-w));
    }
    lane.drips=0;lane.wait=.02+.03*Math.random();
  }
  // A tap keeps back a little of what runs through it, and lets go of it at the end, each drop later
  // than the one before.
  const LEFT=.24e-6,SHARES=[.6,1];
  function dribble(lane,dt){
    if((lane.wait-=dt)>0)return;
    const vol=lane.kept*SHARES[lane.drips++],p=drop(lane.kind,lane.lip.pos,still.set(0,-.05,0),vol,lane.mix);
    lane.kept=lane.drips<SHARES.length?lane.kept-vol:0;lane.wait=.07+.04*Math.random();
    if(p)p.source=lane.source;
  }
  function run({tube,samples},starts,lands){
    tube.add(samples,starts,lands);
    for(const p of samples)p.linked=samples.length>1;
    samples.length=0;
  }
  // What reaches the edge of a counter gathers there. Wet cells side by side feed the same
  // contact line until surface tension pins a second outlet.
  function overEdge(s,dx,dz,x,z,vol,mix,lit){
    const bounds=levels[s],at=dx?z:x,side=[s,dx,dz].join('/');
    let edge=edges.find(e=>e.side===side && Math.abs(at-e.along)<e.width);
    if(!edge){
      const u=at+(Math.random()-.5)*.016;
      edge={side,along:u,width:.022+Math.random()*.041,dx,dz,
        pos:V().set(dx?(dx>0?bounds.max.x+.0025:bounds.min.x-.0025):u,bounds.max.y,dz?(dz>0?bounds.max.z+.0025:bounds.min.z-.0025):u),
        mix:mixture(mix),vol:0,rate:0,feed:0,age:0,threshold:(.22+Math.random()*.57)*1e-6,neck:0};
      edges.push(edge);
    }
    stirIn(edge.mix,edge.vol*1e6,mix,vol*1e6);
    edge.kind=kindOf(edge.mix);edge.vol+=vol;edge.feed+=vol;
    if(lit)edge.hot=elapsed;
  }
  function drawEdges(dt){
    const max=Math.floor(32*getPreset().particleBudget);
    for(const b of Object.values(batches))b.threads.count=b.pendants.count=0;
    for(const edge of edges){
      const {threads:mesh,pendants:bulbs}=batches[edge.kind];
      edge.age+=dt;
      const smooth=1-Math.exp(-dt/.10);
      edge.rate+=(edge.feed/Math.max(dt,.0001)-edge.rate)*smooth;edge.feed=0;
      const jet=edge.rate>1.2e-5 && edge.vol>4e-8;
      const fluxRadius=Math.min(.005,Math.sqrt(edge.rate/(.85*Math.PI)));
      const length=jet?Math.min(.075,fluxRadius*(7+2*Math.sin(elapsed*23+edge.along*51))):0;
      if(jet && mesh.count<max){
        dummy.position.copy(edge.pos);dummy.position.y-=length*.5;
        dummy.rotation.y=Math.atan2(-edge.dz,edge.dx);
        dummy.scale.set(fluxRadius*.72,length,fluxRadius);dummy.updateMatrix();dummy.rotation.y=0;
        mesh.setMatrixAt(mesh.count++,dummy.matrix);
      }
      if(edge.vol<1e-9)continue;
      const r=Math.cbrt(.2387*edge.vol);
      const fill=Math.min(1.8,edge.vol/edge.threshold);
      if(fill>=1 || jet)edge.neck+=dt/(jet?.017:.047);
      const stretch=1+.65*fill+Math.min(.8,edge.neck);
      if(!jet && bulbs.count<max){
        dummy.position.copy(edge.pos);dummy.position.y-=r*stretch*.84;
        dummy.scale.set(r/Math.sqrt(stretch),r*stretch,r/Math.sqrt(stretch));dummy.updateMatrix();
        bulbs.setMatrixAt(bulbs.count++,dummy.matrix);
      }
      if(edge.neck>=1){
        const mass=edge.vol*(.78+Math.random()*.15),pos=edge.pos.clone();
        pos.y-=jet?length+r:1.6*r*stretch;
        pos.x+=edge.dx*fluxRadius*.65;pos.z+=edge.dz*fluxRadius*.65;
        const push=.025+Math.random()*.12;
        const bead=drop(edge.kind,pos,V().set(edge.dx*push+(Math.random()-.5)*.03,
          jet?-Math.sqrt(2*gravity*length):-.05,edge.dz*push+(Math.random()-.5)*.03),mass,edge.mix);
        // Off the edge of a burning puddle it drips burning.
        if(elapsed-(edge.hot??-9)<.6&&edge.mix.alcohol>.5&&bead)bead.lit=true;
        edge.vol-=mass;edge.neck=0;edge.age=0;
        edge.threshold=(.22+Math.random()*.57)*1e-6;
      }
    }
    for(const b of Object.values(batches))for(const m of [b.threads,b.pendants]){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true;}
  }
  // Deflection does not include loose paper and most wooden tools. Let the heat
  // model see the travelled segment up to the first obstacle. A parcel can give
  // up its cooling capacity only once, even if it slides for many frames.
  function contact(p,end,deflected=false){
    // Rinsing is independent of heat: the last ember can already be out.
    // Count a parcel only once, including its secondary droplets.
    if(!p.rinsed && p.kind==='water' && foam?.active() && water(p.mix))
      p.rinsed=foam.wash(previous,end,p.vol*1e6);
    if(p.cooled)return;
    if(splashes.cross?.(previous,end,p)){p.cooled=true;return;}
    if(deflected&&splashes.land?.(end,p.vol*.5,p.mix,p.lit))p.cooled=true;
  }
  function update(dt){
    elapsed+=dt;jetTime.value=elapsed;
    for(const b of Object.values(batches))b.beads.count=0;
    if(drops.length)prepareReceivers(dt);
    const limit=Math.floor(170*getPreset().particleBudget);
    while(drops.length>limit){
      const p=drops.pop(),q=drop(p.kind,p.pos,p.vel,p.vol,p.mix,p.splash);if(q)q.lit=p.lit;
    }
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i],old=p.pos.y;
      p.age+=dt;previous.copy(p.pos);
      travel.copy(p.vel).multiplyScalar(dt);travel.y-=.5*gravity*dt*dt;
      p.pos.add(travel);p.vel.y-=gravity*dt;
      if(p.lane)ripen(p,dt,p.vel.length(),p.lane.mouth,p.kind);
      if(receive(p)){drops.splice(i,1);continue;}
      p.pos.x=THREE.MathUtils.clamp(p.pos.x,floor.min.x+.005,floor.max.x-.005);
      p.pos.z=THREE.MathUtils.clamp(p.pos.z,floor.min.z+.005,floor.max.z-.005);
      const s=support(p.pos,old+.008),ground=levels[s]?.max.y??floor.max.y;
      const hit=p.rests>REST?null:physics?.deflect(previous,travel,p.source==='FrenchPress'?'FrenchPress':null);
      if(hit && (Math.abs(hit.normal.y)<.7 || hit.point.y>ground+.006)){
        wallNormal.copy(hit.normal);
        const incoming=p.vel.dot(wallNormal);
        if(incoming<0){
          p.pos.copy(hit.point).addScaledVector(wallNormal,.0008);
          contact(p,p.pos,true);
          p.vel.addScaledVector(wallNormal,-incoming).multiplyScalar(.91);
          lands(p,wallNormal,0);p.lane=null;     // the jet ends where it hits; what runs on is drops
          // On top of a stool or a machine it runs on, turning where something stands in its way,
          // until it finds the edge. Shut in by a rail, it goes down through the slots.
          if(wallNormal.y>.7){
            p.rests=(p.rests||0)+dt;
            p.way??=p.vel.x**2+p.vel.z**2>.0004?Math.atan2(p.vel.z,p.vel.x):Math.random()*2*Math.PI;
            if(p.vel.x**2+p.vel.z**2<.025){p.vel.x=.16*Math.cos(p.way);p.vel.z=.16*Math.sin(p.way);}
          }else if(p.rests)p.way=Math.atan2(wallNormal.z,wallNormal.x)+(Math.random()-.5)*2.6;
          continue;
        }
      }
      if(p.pos.y<=ground+.001 && p.vel.y<0){
        drops.splice(i,1);
        if(p.lane){const deep=Math.max(0,ground-p.pos.y);p.pos.y=ground+.0005;lands(p,flat,deep);}
        // An object crossed just before landing also spends the spray's share.
        contact(p,tmp.copy(p.pos).setY(ground));
        let spray=0;
        if(p.splash && -p.vel.y>1 && p.vol>4e-8){
          p.pos.y=ground+.005;
          // Unequal droplets: a few large ones close by, small ones further out.
          const count=p.vol>3e-7?4:2,share=Array.from({length:count},()=>.12+Math.random()**3),total=share.reduce((a,b)=>a+b,0);
          for(let j=0;j<count;j++){
            const angle=(j+Math.random())*2*Math.PI/count,kick=(.12+Math.random()*.6)*(1.35-.6*share[j]),bit=.12*p.vol*share[j]/total;
            if(bit<3e-9)continue;
            spray+=bit;
            const bead=drop(p.kind,p.pos,V().set(kick*Math.cos(angle),-p.vel.y*(.10+Math.random()*.16),kick*Math.sin(angle)),bit,p.mix,false);
            if(bead){bead.lit=p.lit;bead.cooled=p.cooled;bead.rinsed=p.rinsed;}
          }
        }
        puddles.land(s<0?levels.length-1:s,p.pos,p.vol-spray,p.mix,p.vel,p.lit);
        if(!p.cooled)splashes.land?.(tmp.copy(p.pos).setY(ground),p.vol-spray,p.mix,p.lit);
      }else contact(p,p.pos);
    }
    films.update(dt);
    clock+=dt;
    if(clock>=1/(getPreset().particleBudget>.8?25:16)){
      puddles.update(clock);
      clock=0;
    }
    if(lanes.size)drawLanes(dt);
    for(const p of drops){
      if(p.lane&&p.linked)continue;
      // Water falls apart into drops of a few millimetres: a parcel is drawn as several, of unequal
      // size, that draw away from each other as they fall, each ringing between long and flat.
      const mesh=batches[p.kind].beads,n=Math.min(7,Math.ceil(p.vol/7e-8)),apart=Math.min(1.5,.35+p.age*3),speed=p.vel.length(),long=Math.min(.2,speed*.03);
      let rest=p.vol;
      for(let j=0;j<n&&mesh.count<BEADS;j++){
        const h=Math.sin(p.phase*91.7+j*37.1)*43758.5,a=h-Math.floor(h),b=Math.sin(h)*.5+.5,part=j===n-1?rest:Math.min(rest,p.vol/n*(.2+1.7*a*a+.2*b));rest-=part;
        const r=Math.cbrt(.2387*part);if(r<1e-4)continue;
        const e=1+long+.4*Math.exp(-p.age*7)*Math.cos(p.age*.024/Math.sqrt(r**3)+p.phase+j*2.1);
        const t=j?(j-(n-1)/2+(b-.5)*1.5)*.009*apart/Math.max(.35,speed):0,q=j?.012*apart*(.4+.9*b):0;
        layDrop(mesh,p.pos.x+p.vel.x*t+(a-.5)*q,p.pos.y+p.vel.y*t,p.pos.z+p.vel.z*t+(b-.5)*q,p.vel.x,p.vel.y,p.vel.z,r/Math.sqrt(e),r*e);
      }
    }
    drawEdges(dt);
    for(const b of Object.values(batches)){b.beads.visible=b.beads.count>0;if(b.beads.visible)b.beads.instanceMatrix.needsUpdate=true;}
  }
  return {release,tip,stream,films,update,puddles:puddles.measure,setFoam(value){foam=value;},
    // What is on its way, ml: in the air, hanging from an edge, or waiting at a lip.
    aloft:()=>1e6*(drops.reduce((a,p)=>a+p.vol,0)+edges.reduce((a,e)=>a+e.vol,0)+[...pending.values()].reduce((a,v)=>a+v,0)+[...lanes.values()].reduce((a,l)=>a+l.kept,0)),
    alcohol:puddles.alcohol,drops,setPhysics(world){physics=world;},setVessels(api){others=api;},reset(){
    for(const lane of lanes.values()){lane.tube.mesh.visible=lane.ring.mesh.visible=false;lane.last=lane.foot.at=-10;lane.surge=lane.kept=0;lane.running=false;}
    drops.length=0;pending.clear();films.reset();edges.length=0;puddles.reset();clock=0;elapsed=0;
    for(const b of Object.values(batches)){b.pendants.count=0;b.pendants.visible=false;b.threads.visible=false;b.threads.count=0;b.beads.visible=false;b.beads.count=0;}
  }};
}

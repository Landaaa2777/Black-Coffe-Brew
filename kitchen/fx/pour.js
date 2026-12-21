import { createCoffeeStreamMaterial, createImpactCrown } from './coffee-stream.js';
import { jetSkin } from './jet.js';
import { PURE, makeLook, lookOf } from './blend.js';

const gravity=9.81;
export function createPourFx({THREE,nodes,fxGroup,fxShown,fxTopOf,liquidFx,getPreset,steamFx,waterPass}){
  const V=()=>new THREE.Vector3(), up=V().set(0,1,0);
  const water=waterPass.material,coffee=createCoffeeStreamMaterial();
  const milk=new THREE.MeshPhysicalMaterial({color:0xfff5e3,roughness:.24});
  const jet=jetSkin(fxGroup,'Pour ribbon',water);
  const tint=makeLook(),milkColor=milk.color.clone();
  const crown=createImpactCrown(), crema=crown.material;
  crown.name='Pour splash';
  const syrups={caramel:new THREE.MeshPhysicalMaterial({color:0xb06a20,roughness:.11,clearcoat:.8}),
    vanilla:new THREE.MeshPhysicalMaterial({color:0xe0b75e,roughness:.11,clearcoat:.8})};
  const clear=new THREE.MeshPhysicalMaterial({color:0xc9e5ee,transparent:true,opacity:.48,
    roughness:.062,depthWrite:false,side:THREE.DoubleSide,ior:1.333});
  fxGroup.add(crown);
  const beadGeo=new THREE.SphereGeometry(1,10,7);
  const beads=new THREE.InstancedMesh(beadGeo,water,52);
  beads.name='Pour spray';beads.frustumCulled=beads.visible=false;beads.count=0;
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);fxGroup.add(beads);
  waterPass.sources.push(jet.mesh,beads);
  const dummy=new THREE.Object3D();
  const lip=V(),last=V(),aim=V(),launch=V(),motion=V(),normal=V(),hit=V(),tmp=V();
  const sample=()=>({pos:V(),v:V(),age:0,r:0,phase:0,flux:0});
  const pool=Array.from({length:84},sample),line=[],spray=[];
  const nozzle=sample();
  let chilled=false, landing=null,spout,target,custom,kind,flow,active=false,tracked=false,time=0,acc=0,credit=0,cool=0,ending=0;
  const limit=()=>Math.floor(52*getPreset().particleBudget);

  function resolve(){
    normal.copy(up);
    if(target && liquidFx.getSurfaceWorldPosition(target,aim)){
      liquidFx.getSurfaceNormal(target,normal);
    }else if(custom?.isVector3)aim.copy(custom);
    else if(custom?.isObject3D)custom.getWorldPosition(aim);
    else if(nodes.V60_Slurry && fxShown(nodes.V60_Slurry))fxTopOf(nodes.V60_Slurry,aim);
    else if(nodes.V60_Grounds && fxShown(nodes.V60_Grounds))fxTopOf(nodes.V60_Grounds,aim);
    else {nodes.V60_Dripper.getWorldPosition(aim);aim.y+=.032;}
  }
  function emit(p,v,r,fall=false){
    if(spray.length>=limit())return;
    spray.push({pos:p.clone(),v:v.clone(),r,fall,age:0});
  }
  function contact(point,speed,small=false){
    if(landing){const fn=landing;landing=null;fn();}
    if(cool>0&&!small)return;
    const power=Math.min(1.4,speed*.48*Math.sqrt(flow));
    if(target)liquidFx.splash(target,small?.15:.23+.43*power,point);
    if(small)return;
    cool=(.046+Math.random()*.032)/getPreset().particleBudget;
    const count=Math.ceil((1+power*3)*getPreset().particleBudget);
    for(let i=0;i<count;i++){
      const a=6.283*(i+Math.random())/count,r=(.045+.145*Math.random())*power;
      tmp.set(Math.cos(a)*r,(.14+.34*Math.random())*power,Math.sin(a)*r);
      emit(point,tmp,.00045+.00083*Math.random());
    }
  }
  function drawSpray(dt){
    beads.count=0;
    if(spray.length>limit())spray.length=limit();
    for(let i=spray.length-1;i>=0;i--){
      const p=spray[i];
      p.age+=dt;p.pos.addScaledVector(p.v,dt);p.pos.y-=.5*gravity*dt*dt;p.v.y-=gravity*dt;
      if((p.v.y<0&&tmp.subVectors(p.pos,aim).dot(normal)<=0)||p.age>1){
        if(p.fall&&p.age<1)contact(p.pos,p.v.length(),true);
        spray.splice(i,1);continue;
      }
      const aspect=1+Math.min(1.5,.54*p.v.length())+.14*Math.sin(115*p.age);
      dummy.position.copy(p.pos);
      dummy.quaternion.setFromUnitVectors(up,tmp.copy(p.v).normalize());
      dummy.scale.set(p.r/Math.sqrt(aspect),p.r*aspect,p.r/Math.sqrt(aspect));
      dummy.updateMatrix();beads.setMatrixAt(beads.count++,dummy.matrix);
    }
    beads.visible=beads.count>0;if(beads.visible)beads.instanceMatrix.needsUpdate=true;
  }
  function start(arg=null,rate=1){
    reset();
    const opt=arg&&!arg.isVector3&&!arg.isObject3D?arg:null;
    target=opt?.to&&nodes[opt.to]?opt.to:null;
    custom=opt?opt.at:arg;
    spout=opt?.from?.isObject3D?opt.from:nodes[opt?.from]||nodes.anc_pour_spout;
    kind=opt?.kind||'water';chilled=!!opt?.cold;
    flow=THREE.MathUtils.clamp(Number(opt?.flow??rate)||1,.1,2);
    // What it carries gives its colour: weak coffee runs amber, coffee with milk runs beige.
    const mix=opt?.mix||PURE[kind]||PURE.water,cloudy=kind==='milk'||kind==='coffee'&&mix.milk>.06;
    coffee.strength.value=Math.min(1.5,mix.coffee);
    if(cloudy&&mix.coffee>.01)milk.color.setRGB(...lookOf(mix,tint).tone);else milk.color.copy(milkColor);
    jet.mesh.material=beads.material=cloudy?milk:kind==='coffee'?coffee.material:syrups[kind]||water;
    crown.material=kind==='coffee'?crema:clear;
    active=!!spout;
  }
  // The hand that pours tips the vessel more or less: the jet thickens or thins with it.
  function setFlow(value){flow=THREE.MathUtils.clamp(value,.1,2);}
  function stop(){
    if(!active)return;
    active=false;
    ending=flow>=.38?.073:0;
  }
  function reset(){
    while(line.length)pool.push(line.pop());
    spray.length=0;beads.count=0;
    active=tracked=jet.mesh.visible=crown.visible=beads.visible=false;
    landing=null;ending=acc=credit=time=cool=0;
  }
  function update(dt){
    // The last drop may land on the frame the jet runs dry: take its splash away too.
    if(!active&&!ending&&!line.length&&!spray.length){crown.visible=false;return;}
    time+=dt;coffee.time.value=time;cool-=dt;
    resolve();
    spout.getWorldPosition(lip);
    if(!tracked)last.copy(lip);
    tracked=true;
    motion.subVectors(lip,last).divideScalar(dt).clampLength(0,.65);
    // Aim only when emitting, and at the centre: the launch speed that lands there. Already
    // airborne water never follows a moving lip.
    const waterJet=kind==='water';
    const vy=(waterJet?-.095:-.15)+motion.y*.35;
    const flight=(vy+Math.sqrt(vy*vy+2*gravity*Math.max(.002,lip.y-aim.y)))/gravity;
    launch.subVectors(aim,lip);
    if(!target&&!custom){
      launch.x+=.014*Math.cos(3.4*time);launch.z+=.014*Math.sin(3.4*time);
    }
    launch.y=0;
    launch.divideScalar(flight).clampLength(0,.34);
    launch.addScaledVector(motion,.55);launch.y=vy;
    const budget=getPreset().particleBudget;
    const interval=1/(budget>.8?180:budget>.5?128:90);
    const flux=(waterJet?1.18e-5:8.8e-6)*flow*(1+.042*Math.sin(23*time)+.026*Math.sin(53*time));
    const open=active&&flow>=.38;
    // A fixed release cadence keeps a short pour identical at 30 and 144 Hz.
    if(open||ending){
      acc+=dt;
      while(acc>=interval){
        acc-=interval;
        const gate=open?THREE.MathUtils.smoothstep(time-acc,0,.055):Math.max(0,(ending-dt+acc)/.073);
        if(gate<.06)continue;
        const p=pool.pop()||line.pop();
        p.pos.lerpVectors(last,lip,1-acc/dt);
        p.v.copy(launch);p.age=0;p.phase=(time-acc)*93;p.flux=flux*gate;
        p.delay=dt-acc;line.unshift(p);
      }
      if(ending){
        ending=Math.max(0,ending-dt);
        if(!ending)emit(lip,launch,.00175,true);
      }
    }else if(active){
      credit+=dt*(4+flow*29);
      while(credit>=1){credit--;emit(lip,launch,.00135+flow*.002,true);}
    }
    last.copy(lip);
    let crossed=false,impactSpeed=0;
    for(let i=0;i<line.length;i++){
      const p=line[i],step=Math.max(0,dt-p.delay);
      p.delay=0;p.age+=step;
      p.pos.addScaledVector(p.v,step);p.pos.y-=.5*gravity*step*step;p.v.y-=gravity*step;
      const speed=p.v.length();
      p.r=Math.sqrt(p.flux/(Math.PI*Math.max(.18,speed)));
      const dist=tmp.subVectors(p.pos,aim).dot(normal);
      if(dist<=0||p.age>.55){
        if(dist<=0&&p.age<=.55){
          const prior=i?line[i-1].pos:lip;
          const before=tmp.subVectors(prior,aim).dot(normal);
          hit.lerpVectors(prior,p.pos,THREE.MathUtils.clamp(before/(before-dist||1),0,1));
          p.pos.copy(hit);impactSpeed=speed;crossed=true;
        }
        while(line.length>i+(crossed?1:0))pool.push(line.pop());
        break;
      }
    }
    // Keep the nozzle watertight at sub-step frame rates.
    if(open&&line.length&&line[0].pos.distanceToSquared(lip)>1e-9){
      nozzle.pos.copy(lip);nozzle.r=line[0].r;nozzle.phase=time*93;
      line.unshift(nozzle);
    }
    jet.draw(line,open,crossed);
    if(line[0]===nozzle)line.shift();
    crown.visible=crossed;
    if(crossed){
      crown.position.copy(hit);crown.quaternion.setFromUnitVectors(up,normal);
      crown.rotateY(time*2.18);
      const r=Math.min(1.5,.53+.25*impactSpeed)*Math.sqrt(flow);
      crown.scale.set(r,r*(.84+.26*Math.sin(time*48)),r);
      contact(hit,impactSpeed);
      if(!chilled&&kind!=='milk')steamFx?.mist(hit,dt,flow);
      if(line.length===1)pool.push(line.pop());
    }
    if(!open&&!ending&&line.length===1){
      const p=line.pop();emit(p.pos,p.v,p.r,true);pool.push(p);
    }
    drawSpray(dt);
  }
  return {start,stop,setFlow,reset,update,onLanding(fn){landing=fn;}};
}

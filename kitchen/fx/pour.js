import { createCoffeeStreamMaterial } from './coffee-stream.js';
import { jetSkin, jetFoot, layDrop, mouthOf, beat, leave, ripen, drift } from './jet.js';
import { PURE, makeLook, lookOf } from './blend.js';

const gravity=9.81, tau=2*Math.PI, DROPS=160, TAIL=.15;    // s the last of the water takes to leave the mouth
const LAST={milk:1,caramel:0,vanilla:0}, PARTS=['age','r','flux','phase','swell','turn','oval'];
export function createPourFx({THREE,nodes,fxGroup,fxShown,fxTopOf,liquidFx,getPreset,steamFx,waterPass}){
  const V=()=>new THREE.Vector3(), up=V().set(0,1,0);
  // A drop of coffee is as deep as the jet is wide: it lets less light through than its thin edges say.
  const water=waterPass.material,coffee=createCoffeeStreamMaterial(),drops=createCoffeeStreamMaterial();
  const milk=new THREE.MeshPhysicalMaterial({color:0xfff5e3,roughness:.24});
  const tint=makeLook(),milkColor=milk.color.clone();
  const crema=new THREE.MeshPhysicalMaterial({color:0x8f5526,roughness:.19,side:THREE.DoubleSide,transparent:true,opacity:.6,depthWrite:false});
  const foot=jetFoot(fxGroup,'Pour splash',water),crown=foot.mesh;
  const syrups={caramel:new THREE.MeshPhysicalMaterial({color:0xb06a20,roughness:.11,clearcoat:.8}),
    vanilla:new THREE.MeshPhysicalMaterial({color:0xe0b75e,roughness:.11,clearcoat:.8})};
  const beads=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,7),water,DROPS);
  beads.name='Pour spray';beads.frustumCulled=beads.visible=false;beads.count=0;
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);fxGroup.add(beads);
  const jet=jetSkin(fxGroup,'Pour ribbon',water,()=>beads.count<DROPS?beads:null);
  waterPass.sources.push(jet.mesh,beads,crown);
  const lip=V(),last=V(),aim=V(),launch=V(),motion=V(),normal=V(),hit=V(),tmp=V();
  const sample=()=>({pos:V(),v:V(),age:0,delay:0,r:0,flux:0,phase:0,swell:0,turn:0,oval:0});
  const pool=Array.from({length:96},sample),line=[],spray=[],idle=[];
  const nozzle=sample();
  let chilled=false,landing=null,spout,target,custom,kind,flow,mouth=.0075,oval=0,active=false,tracked=false,time=0,acc=0,cool=0,ending=0;
  // Where the waves leaving the mouth stand, the last crest that went in, how much of its splash is left,
  // and the drops still hanging from the spout once the pour is over.
  let phase=0,seed=0,landed=0,surge=0,drips=0,wait=0;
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
    const q=idle.pop()||{pos:V(),v:V()};
    q.pos.copy(p);q.v.copy(v);q.r=r;q.fall=fall;q.age=0;q.born=Math.random()*6;spray.push(q);
  }
  // `weight`: how much of it comes down at once, 1 for the average.
  function contact(point,speed,weight,small=false){
    if(landing){const fn=landing;landing=null;fn();}
    if(cool>0&&!small)return;
    const power=Math.min(1.4,speed*.48*Math.sqrt(flow))*weight;
    if(target)liquidFx.splash(target,small?.08+.12*weight:.12+.5*power,point);
    if(small)return;
    const budget=getPreset().particleBudget;
    cool=(.022+.085*Math.random())/budget;
    const count=Math.floor((.3+power*3.1)*budget+Math.random()),way=6.283*Math.random();
    for(let i=0;i<count;i++){
      // Thrown to one side more than to the other: many small ones, a large one now and then.
      const a=way+(Math.random()+Math.random()-1)*3.4,k=Math.random(),r=(.04+.17*Math.random())*power;
      tmp.set(Math.cos(a)*r,(.12+.4*Math.random())*power*(1.15-.4*k*k),Math.sin(a)*r);
      emit(point,tmp,.0004+.0011*k*k*k);
    }
  }
  function drawSpray(dt){
    if(spray.length>limit())spray.length=limit();
    for(let i=spray.length-1;i>=0;i--){
      const p=spray[i];
      p.age+=dt;p.pos.addScaledVector(p.v,dt);p.pos.y-=.5*gravity*dt*dt;p.v.y-=gravity*dt;
      if((p.v.y<0&&tmp.subVectors(p.pos,aim).dot(normal)<=0)||p.age>1){
        if(p.fall&&p.age<1)contact(p.pos,p.v.length(),.6+.8*Math.random(),true);
        spray.splice(i,1);idle.push(p);continue;
      }
      if(beads.count>=DROPS)continue;
      // A drop rings between long and flat, the smaller the quicker, and settles.
      const e=1+.34*Math.exp(-7*p.age)*Math.cos(p.age*.024/Math.sqrt(p.r**3)+p.born)+Math.min(.2,.05*p.v.length());
      layDrop(beads,p.pos.x,p.pos.y,p.pos.z,p.v.x,p.v.y,p.v.z,p.r/Math.sqrt(e),p.r*e);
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
    coffee.strength.value=Math.min(1.5,mix.coffee);drops.strength.value=1.8*coffee.strength.value;
    if(cloudy&&mix.coffee>.01)milk.color.setRGB(...lookOf(mix,tint).tone);else milk.color.copy(milkColor);
    const skin=cloudy?milk:kind==='coffee'?coffee.material:syrups[kind]||water;
    jet.mesh.material=skin;beads.material=skin===water?waterPass.bead:skin===coffee.material?drops.material:skin;beads.userData.refracts=skin===water;
    crown.material=skin===coffee.material?crema:skin;
    active=!!spout;seed=60*Math.random();
    // A spout gives a round jet; over a rim it comes out wide, and swings between wide and deep.
    mouth=mouthOf(spout?.name==='Pour lip'?spout.parent?.name:spout?.name);oval=mouth<.007?.14:.5;
  }
  // The hand that pours tips the vessel more or less: the jet thickens or thins with it.
  function setFlow(value){flow=THREE.MathUtils.clamp(value,.1,2);}
  function stop(){
    if(!active)return;
    active=false;ending=TAIL;
    drips=LAST[kind]??2;wait=.04+.08*Math.random();
  }
  function reset(){
    while(line.length)pool.push(line.pop());
    while(spray.length)idle.push(spray.pop());
    beads.count=0;
    active=tracked=jet.mesh.visible=crown.visible=beads.visible=false;
    landing=null;ending=acc=time=cool=phase=landed=surge=drips=0;
  }
  function update(dt){
    // The last drop may land on the frame the jet runs dry: take its splash away too.
    if(!active&&!ending&&!line.length&&!spray.length&&!drips){crown.visible=false;return;}
    time+=dt;coffee.time.value=time;cool-=dt;
    resolve();
    spout.getWorldPosition(lip);
    if(!tracked)last.copy(lip);
    motion.subVectors(lip,last).divideScalar(dt).clampLength(0,.65);
    // Aim only when emitting, and at the centre: the launch speed that lands there. Already
    // airborne water never follows a moving lip.
    const waterJet=kind==='water',open=active||ending>0;
    const vy=(waterJet?-.07-.06*flow:-.12-.04*flow)+motion.y*.35;
    const flight=(vy+Math.sqrt(vy*vy+2*gravity*Math.max(.002,lip.y-aim.y)))/gravity;
    launch.subVectors(aim,lip);
    if(!target&&!custom){
      launch.x+=.014*Math.cos(3.4*time);launch.z+=.014*Math.sin(3.4*time);
    }
    launch.y=0;
    launch.divideScalar(flight).clampLength(0,.34);
    if(!tracked)jet.across.set(-launch.z,0,launch.x+1e-6).normalize();
    tracked=true;
    launch.addScaledVector(motion,.55);launch.y=vy;
    const budget=getPreset().particleBudget;
    const interval=1/(budget>.8?180:budget>.5?128:90);
    const full=(waterJet?1.18e-5:8.8e-6)*flow**1.25;
    beads.count=0;
    // A fixed release cadence keeps a short pour identical at 30 and 144 Hz.
    if(open){
      acc+=dt;
      while(acc>=interval){
        acc-=interval;
        // It starts and ends as a trickle, slower as it runs out.
        const born=time-acc,left=active?1:(ending-dt+acc)/TAIL;
        if(left<=.02)continue;
        const flux=full*(active?.25+.75*THREE.MathUtils.smoothstep(born,0,.05):left**1.7)*(1+.13*drift(seed+born*1.2));
        const p=pool.pop()||line.pop();
        p.pos.lerpVectors(last,lip,1-acc/dt);
        // No two parts of the stream leave quite the same way: it wanders a little, more the further it falls.
        p.v.copy(launch).multiplyScalar(active?1:.55+.45*left);
        p.v.x+=.011*drift(seed+11+born*.6);p.v.z+=.011*drift(seed+23+born*.6);
        phase+=beat(flux,seed+born)*interval;
        leave(p,flux,phase,seed+born,oval);p.age=0;
        p.delay=dt-acc;line.unshift(p);
      }
      if(ending)ending=Math.max(0,ending-dt);
    }else if(drips&&(wait-=dt)<=0){
      // The last drops gather at the lip, each one later than the one before.
      if(Math.hypot(lip.x-aim.x,lip.z-aim.z)>.04||lip.y<aim.y+.01)drips=0;
      else{tmp.copy(motion).multiplyScalar(.4);tmp.y-=.06;emit(lip,tmp,.0017+.0009*Math.random(),true);drips--;wait=.13+.2*Math.random();}
    }
    last.copy(lip);
    // Keep the nozzle watertight at sub-step frame rates.
    if(open&&line.length){
      const flux=line[0].flux;
      nozzle.pos.copy(lip);nozzle.v.copy(line[0].v);nozzle.age=0;
      leave(nozzle,flux,phase+beat(flux,seed+time)*Math.max(1e-5,acc),seed+time,oval);
      ripen(nozzle,0,launch.length(),mouth,kind);
    }
    let crossed=false,speed=0,end=null;
    for(let i=0;i<line.length;i++){
      const p=line[i],step=Math.max(0,dt-p.delay);
      p.delay=0;p.age+=step;
      p.pos.addScaledVector(p.v,step);p.pos.y-=.5*gravity*step*step;p.v.y-=gravity*step;
      speed=p.v.length();ripen(p,step,speed,mouth,kind);
      const dist=tmp.subVectors(p.pos,aim).dot(normal);
      if(dist<=0||p.age>.55){
        const prior=i?line[i-1]:open?nozzle:null;
        if(dist<=0&&p.age<=.55&&prior){
          const before=tmp.subVectors(prior.pos,aim).dot(normal),f=THREE.MathUtils.clamp(before/(before-dist||1),0,1);
          // From here on this sample is the water that is going in now.
          p.pos.lerpVectors(prior.pos,p.pos,f);hit.copy(p.pos);
          for(const key of PARTS)p[key]=prior[key]+(p[key]-prior[key])*f;
          crossed=true;end=p;
        }
        while(line.length>i+(crossed?1:0))pool.push(line.pop());
        break;
      }
    }
    if(open&&line.length)line.unshift(nozzle);
    jet.begin();jet.add(line,open,crossed);jet.finish();
    if(line[0]===nozzle)line.shift();
    surge*=Math.exp(-dt*17);
    if(crossed){
      // While the jet is whole it goes in without a break. Once parted, drop by drop.
      const crest=Math.floor(end.phase/tau+.5),whole=end.swell<1;
      if(whole){surge+=(1-surge)*Math.min(1,dt*30);if(cool<=0||landing)contact(hit,speed,.3+1.5*Math.random()**2);}
      else if(crest!==landed){surge=1.15;contact(hit,speed,.75+.8*Math.random());}
      landed=crest;
      if(!chilled&&kind!=='milk')steamFx?.mist(hit,dt,flow);
      foot.draw(hit,normal,Math.min(.0055,end.r*(whole?1:1.4))*(1+.8*Math.max(0,1-surge)),surge*Math.min(1.5,.35+.42*speed),seed+time,surge);
      if(line.length===1)pool.push(line.pop());
    }
    crown.visible=crossed;
    if(!open&&line.length===1){
      const p=line.pop();emit(p.pos,p.v,Math.max(.001,p.r),true);pool.push(p);
    }
    drawSpray(dt);
  }
  return {start,stop,setFlow,reset,update,onLanding(fn){landing=fn;}};
}

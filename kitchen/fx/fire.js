import * as THREE from 'three';
import {BACK} from './deeper.js';
import {createBurn,WOOD,METAL,GLASS,PAPER} from './burn.js';
import {createFlames} from './flames.js';
import {SIMS} from './firesim.js';
import {createWind} from './wind.js';
import {buildTorch,AIM} from './torch.js';
import {createSight} from './sight.js';
import {splashes} from './spill.js';
import {PURE} from './blend.js';

// Fire. burn.js keeps the heat of every surface and flames.js draws; this file is what goes on in
// the air between them: how tall a flame is for what is burning, where the wind leans it, what
// it heats, soots and cracks, the alcohol of the siphon's lamp, the torch, sparks, smoke, light.
const RELEASE=190;                                 // kW per square metre of burning wood
const TICK=.1;                                     // s between two steps of heat
const ETHANOL={burn:.0185e-3,energy:21.2};         // m/s of depth that burns away; kJ per ml
const DRY=1.7e-4;                                  // metres: a thinner film of alcohol no longer keeps the wood under it cool
const BURNS=.45;                                   // with less alcohol than this in it, the liquid does not burn
const WATER_RADIUS=.115,FOAM_RADIUS=.18;           // m, from actual contact, not the crosshair
const GROUPS=110,BEADS=64;                         // flames of things that lie or stand, and of drops in the air
const LIFE=.36,PUSH=9;                             // s that the gas of a flame one metre tall burns; how hard it leaves the wood
const LAMP='Kit_Siphon_Lamp',STAND='Kit_Siphon_Pot';
const TORCH={spot:[-1.80,.92,-1.30-BACK],yaw:-.5,reach:.2,peak:3.6e5};
const clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp,step=THREE.MathUtils.smoothstep;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const noise=(t,s)=>.5+.25*Math.sin(t*1.3+s*7)+.15*Math.sin(t*3.1+s*13)+.1*Math.sin(t*7.7+s*5);

export function createFire(k,{lab,M,sound,onLit}){
  const effects=k.scene.getObjectByName('Kitchen_FX_Group');
  const torch=buildTorch(k.scene,M,TORCH.spot,TORCH.yaw);k.nodes.Torch=torch.node;
  const wind=createWind(k),burn=createBurn(k),flames=createFlames(k,effects),sim=flames.sim;
  let phys=null,clock=0,due=0,bucket=.17;
  const fires=new Map(),flashes=[],beads=[],landed=[],puffs=[],sparks=[],log={lit:0,cracked:[],spilled:0,doused:0};
  let pools=[];                                    // the cells of spilled alcohol (puddle.js), as of the last step
  const p=V(),q=V(),a=V(),air=V(),up=V(0,1,0),tmp=V(),inv=new THREE.Quaternion();
  const budget=()=>k.fx.budget?.()??1;

  /* ---- Setting up ------------------------------------------------------------ */
  // After the physics: every body gets its own cells, the rest of the kitchen is one piece.
  function prepare(physics){
    phys=physics;
    const bodies=new Map((phys?.bodies()??[]).map(e=>[e.node,e]));
    burn.prepare(o=>{
      let inFx=false;
      for(let n=o;n;n=n.parent){
        if(bodies.has(n))return bodies.get(n);
        // The stations of the café are scenery, but a flame marks them too (not the coffee that fills them).
        if(/^Station_/.test(n.name))return o.userData.full?undefined:{name:n.name,node:n};
        if(n===k.nodes.Chiller||n.name==='Cafe_Stations')return null;
        if(n===effects)inFx=true;
      }
      return inFx?undefined:null;
    });
    burn.locate();sight.prepare();
    if(k.fx.shatter)k.fx.shatter.stain=burn.stain;
  }

  /* ---- The size of a flame ------------------------------------------------------ */
  // Heskestad: how high a fire of Q kilowatts burns over a bed D metres across.
  const height=(Q,D)=>clamp(.235*Math.pow(Q,.4)-1.02*D,.045,1.5);
  // How fast the hot gas rises, m/s: the wind has to bend that.
  const rise=Q=>Math.max(.55,1.9*Math.pow(Math.max(Q,.02),.2));

  // Burning cells side by side make one flame. Each keeps its name between two steps, so it grows
  // and dies instead of blinking.
  const cells={grid:[],s:[],fire:[]};                // every burning cell and the flame it is part of
  const looseFires=[];
  function gather(){
    cells.grid.length=cells.s.length=cells.fire.length=0;
    looseFires.length=0;
    for(const f of fires.values()){f.Q=0;f.n=0;f.sum.set(0,0,0);f.dir.set(0,0,0);f.blue=0;f.fed=0;}
    const take=(g,key,x,y,z,nx,ny,nz,Q,area,blue)=>{
      let f=fires.get(key);
      if(!f){f={key,g,Q:0,n:0,sum:V(),dir:V(),at:V(),out:V(0,1,0),pos:V(),base:V(),was:V(),vel:V(),lean:V(),seed:Math.random()*9+.05,power:0,tall:.03,wide:.04,area:0,blue:0,fed:0,clean:blue,new:true};fires.set(key,f);}
      f.Q+=Q;f.n++;f.fed+=area;f.blue+=Q*blue;f.sum.x+=x*Q;f.sum.y+=y*Q;f.sum.z+=z*Q;f.dir.x+=nx;f.dir.y+=ny;f.dir.z+=nz;return f;
    };
    for(const g of burn.grids){
      if(!g.burning)continue;
      if(g.node)looseFires.push(g);
      const size=g.node?.12:bucket;
      for(const s of g.hot){
        if(g.state[s]!==1)continue;
        const i=s*3,x=g.pos[i],y=g.pos[i+1],z=g.pos[i+2],fuel=g.fuel[s],vigour=Math.min(1,.25+(1-fuel)*7)*Math.min(1,fuel*3.2);
        const key=g.id*1e7+((Math.floor(x/size)+64)*216+(Math.floor(y/size)+20))*216+Math.floor(z/size)+64;
        cells.grid.push(g);cells.s.push(s);cells.fire[cells.s.length-1]=take(g,key,x,y,z,g.normal[i],g.normal[i+1],g.normal[i+2],RELEASE*g.area*vigour*(g.kind[s]===PAPER?.3:1),g.area,0);
      }
    }
    const area=k.fx.shatter?.alcohol?.area??0;
    for(const c of pools){
      if(!c.lit)continue;
      const key=-1-((Math.floor(c.x/.1)+64)*216+Math.floor(c.y/.13)+20)*216-Math.floor(c.z/.1)-64;
      c.fire=take(null,key,c.x,c.y+.002,c.z,0,1,0,ETHANOL.burn*area*1e6*ETHANOL.energy*Math.min(1,.3+c.deep*4e3),area,1);
    }
    for(const f of fires.values()){
      if(!f.Q)continue;
      f.at.copy(f.sum).multiplyScalar(1/f.Q);f.clean=f.blue/f.Q;f.area=f.fed;
      if(f.dir.lengthSq()>1e-4)f.out.copy(f.dir).normalize();
    }
    const live=[...fires.values()].filter(f=>f.Q>0);
    // Too many small ones: join them into bigger ones.
    bucket=live.length>GROUPS*.8?Math.min(.42,bucket*1.25):live.length<GROUPS*.3?Math.max(.17,bucket*.9):bucket;
    // Neighbouring flames feed each other and stand taller together.
    for(const f of live){
      let shared=f.Q;
      for(const o of live)if(o!==f&&o.pos.distanceToSquared(f.pos)<.12)shared+=.3*o.Q;
      f.want=shared;
    }
  }
  function placeFlames(dt){
    for(const [key,f] of fires){
      const on=f.Q>0,D=Math.sqrt(4*Math.max(f.area,2e-4)/Math.PI);
      f.power+=((on?1:0)-f.power)*(1-Math.exp(-dt*(on?f.clean>.5?9:3.4:4.6)));       // alcohol flares up at once
      if(!on&&f.power<.03){fires.delete(key);continue;}
      const {g}=f;
      if(g?.node){
        if(g.owner?.broken||!g.node.visible){fires.delete(key);continue;}
        g.node.updateWorldMatrix(true,false);f.pos.copy(f.at).applyMatrix4(g.node.matrixWorld);a.copy(f.out).transformDirection(g.node.matrixWorld);
      }else{f.base.lerp(f.at,f.new?1:1-Math.exp(-dt*4));f.pos.copy(f.base);a.copy(f.out);}
      if(f.new){f.new=false;f.was.copy(f.pos);}
      // Its own movement is a wind too: thrown, it trails behind.
      if(dt>0)f.vel.lerp(tmp.subVectors(f.pos,f.was).multiplyScalar(1/dt).clampLength(0,9),1-Math.exp(-dt*16));
      f.was.copy(f.pos);
      const puff=1+.13*Math.sin(clock*6.283*1.5/Math.sqrt(Math.max(D,.03))+f.seed*9)+.14*(noise(clock*2.2,f.seed)-.5);
      const tall=height(f.want||.05,D)*puff*(f.clean>.5?.8:1);
      f.tall+=(tall-f.tall)*(1-Math.exp(-dt*7));f.wide+=(D-f.wide)*(1-Math.exp(-dt*3));
      wind.at(tmp.copy(f.pos).setY(f.pos.y+f.tall*.5),air);if(g?.node)air.sub(f.vel);
      const w=rise(f.want||.05);
      tmp.set(air.x/w,0,air.z/w).multiplyScalar(f.tall).clampLength(0,f.tall*1.7);
      f.lean.lerp(tmp,1-Math.exp(-dt*7));
      // Out of the wood, up along the front of it.
      f.pos.addScaledVector(a,.012+.028*Math.min(1,f.wide*5));
      if(a.y<-.4)f.pos.addScaledVector(up,-.02);
    }
  }
  // The gas itself is worked out by firesim.js in up to three boxes of cells. Which flames share a
  // box: those close together, so that the cells stay small.
  let drawn=[],sorted=0;
  const volume=b=>(b.hi[0]-b.lo[0]+.1)*(b.hi[1]-b.lo[1]+.12)*(b.hi[2]-b.lo[2]+.1);
  const join=(m,n)=>({lo:m.lo.map((v,i)=>Math.min(v,n.lo[i])),hi:m.hi.map((v,i)=>Math.max(v,n.hi[i])),of:[...m.of,...n.of]});
  const around3=f=>{const r=f.wide*.6+.03,t=f.tall*1.9+.05,x=f.lean.x*1.3,z=f.lean.z*1.3;
    return {lo:[f.pos.x-r+Math.min(0,x),f.pos.y-.045,f.pos.z-r+Math.min(0,z)],hi:[f.pos.x+r+Math.max(0,x),f.pos.y+t,f.pos.z+r+Math.max(0,z)],of:[f]};};
  function share(){
    if(!drawn.length)return;
    // Boxes a hand apart are one from the start.
    const start=new Map();
    for(const f of drawn){const key=[f.pos.x,f.pos.y,f.pos.z].map(v=>Math.floor(v/.3)).join(),b=around3(f);start.set(key,start.has(key)?join(start.get(key),b):b);}
    let list=[...start.values()];
    for(;;){
      let best=null,gain=1e9;
      for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const u=join(list[i],list[j]),g=volume(u)/(volume(list[i])+volume(list[j]));if(g<gain){gain=g;best=[i,j,u];}}
      if(!best||(gain>1.5&&list.length<=SIMS))break;
      list[best[0]]=best[2];list.splice(best[1],1);
    }
    // The way they are shared now stays unless the new one is much better: gas does not change boxes.
    if(drawn.every(f=>f.box!=null&&sim.sims[f.box].box)){
      const now=new Map();for(const f of drawn){const b=around3(f);now.set(f.box,now.has(f.box)?join(now.get(f.box),b):b);}
      const cost=q=>q.reduce((s,b)=>s+volume(b),0);
      if(cost([...now.values()])<cost(list)*1.7)return;
    }
    const free=new Set(sim.sims.keys());
    list.sort((m,n)=>volume(n)-volume(m));
    for(const b of list){
      const votes=new Map();for(const f of b.of)if(f.box!=null&&free.has(f.box))votes.set(f.box,(votes.get(f.box)??0)+f.power*f.tall);
      let to=[...votes].sort((m,n)=>n[1]-m[1])[0]?.[0];
      if(to==null)to=[...free].sort((m,n)=>sim.sims[n].idle-sim.sims[m].idle)[0];
      free.delete(to);for(const f of b.of)f.next=to;
    }
    for(const f of drawn)f.box=f.next;
  }
  const spread=new THREE.Matrix4();
  const air2=V(),mid=V();
  const todo={budget:0,
    // Every burning cell gives off gas, just in front of the surface.
    emit(s,ball,kind,most){
      let n=0;const h=s.grid.h*2,index=sim.sims.indexOf(s);
      const put=(x,y,z,r,left,push)=>{if(n>=most)return;ball[n*4]=x;ball[n*4+1]=y;ball[n*4+2]=z;ball[n*4+3]=r;kind[n*4]=left;kind[n*4+1]=push;n++;};
      let last=null;
      for(let c=0;c<cells.s.length;c++){
        const f=cells.fire[c];if(f.box!==index||f.power<.02)continue;
        const g=cells.grid[c],i=cells.s[c]*3,r=Math.max(g.cell*.85,h*1.05);
        p.set(g.pos[i],g.pos[i+1],g.pos[i+2]);a.set(g.normal[i],g.normal[i+1],g.normal[i+2]);
        if(g.node){if(g!==last){spread.copy(g.node.matrixWorld);last=g;}p.applyMatrix4(spread);a.transformDirection(spread);}
        const left=clamp(Math.sqrt(f.tall*f.power/s.tallest),.3,1);
        put(p.x+a.x*r*.5,p.y+a.y*r*.5,p.z+a.z*r*.5,r,left,s.push*f.power);
      }
      for(const c of pools){const f=c.fire;if(!c.lit||!f||f.box!==index)continue;const r=Math.max(.013,h*1.05);put(c.x,c.y+r*.4,c.z,r,clamp(Math.sqrt(f.tall*f.power/s.tallest),.3,1),s.push*.6);}
      for(const f of drawn)if(f.loose&&f.box===index)put(f.x,f.y+f.wide*.2,f.z,Math.max(f.wide*.5,h),clamp(Math.sqrt(f.tall/s.tallest),.35,1)*Math.min(1,f.power),f.push??0);
      return n;
    },
    // The surfaces of the kitchen in the box: the gas goes round them.
    walls(lo,hi,h,ball,most){
      const g=burn.grids[0],r=Math.max(.02,h*.85),found=[];
      burn.within(g,lo[0],lo[1],lo[2],hi[0],hi[1],hi[2],s=>found.push(s));
      const every=Math.max(1,Math.ceil(found.length/most));let n=0;
      for(let j=0;j<found.length;j+=every){const i=found[j]*3;for(let d=0;d<3;d++)ball[n*4+d]=g.pos[i+d]-g.normal[i+d]*r*.98;ball[n*4+3]=r;n++;}
      return n;
    }};
  function drawFlames(dt,tick){
    drawn=[...fires.values()].filter(f=>f.power>.02);
    for(const f of drawn){f.x=f.pos.x;f.y=f.pos.y;f.z=f.pos.z;}
    for(const s of [...flashes,...beads]){s.loose=true;(s.pos??=V()).set(s.x,s.y,s.z);(s.lean??=V()).set(s.leanX,0,s.leanZ);drawn.push(s);}
    if(tick||drawn.some(f=>f.box==null||!sim.sims[f.box].box)){
      // A new flame next to others goes into their box.
      for(const f of drawn)if(f.box==null){const o=drawn.find(q=>q.box!=null&&q!==f&&q.pos.distanceToSquared(f.pos)<.06);if(o)f.box=o.box;}
      if(drawn.length&&(clock-sorted>.25||drawn.some(f=>f.box==null))){sorted=clock;share();}
    }
    sim.sims.forEach((s,i)=>{
      const mine=drawn.filter(f=>f.box===i);
      s.out=!mine.length;if(s.out)return;
      let b=null,top=0,wide=0,sum=0;mid.set(0,0,0);
      for(const f of mine){const q=around3(f);b=b?join(b,q):q;top=Math.max(top,f.tall*Math.sqrt(Math.min(1,f.power)));wide=Math.max(wide,f.wide);mid.addScaledVector(f.pos,f.tall);sum+=f.tall;}
      s.box=b;const ease=s.fresh?1:1-Math.exp(-dt*6);
      s.tallest=Math.max(.03,s.fresh?top:mix(s.tallest,top,ease));
      s.life=LIFE*Math.sqrt(s.tallest);s.size=mix(s.size??0,Math.max(wide,s.tallest*.45),ease);if(s.fresh)s.size=Math.max(wide,s.tallest*.45);
      s.thin=1/Math.max(.02,s.size)**.85;s.push=PUSH/Math.max(.16,Math.sqrt(s.size));
      wind.at(mid.multiplyScalar(1/sum),air2);s.wind.lerp(air2,s.fresh?1:1-Math.exp(-dt*8));
    });
    const on=sim.sims.filter(s=>s.box).length;
    todo.budget=3.7e6*(budget()>.9?1:budget()>.5?.5:.24)*(on>2?.42:on>1?.6:1);
    sim.update(dt,todo);
  }

  /* ---- What a flame does to what is near it ------------------------------------- */
  const axis=V(),base=V();
  function scorch(pos,lean,L,R,{clean=0,skip=null,flux=3.4e4,plume=2.2,power=1}={}){
    const tip=tmp.set(lean.x,L,lean.z).normalize().clone(),far=R+.13,top=L*plume;
    burn.near(q.copy(pos).addScaledVector(tip,top/2),top/2+far,g=>{
      if(skip?.(g))return;
      burn.local(g,pos,base);axis.copy(tip);if(g.node)axis.transformDirection(g.from.value);
      const ey=axis.y*top;
      const x0=base.x+Math.min(0,axis.x*top)-far,x1=base.x+Math.max(0,axis.x*top)+far,z0=base.z+Math.min(0,axis.z*top)-far,z1=base.z+Math.max(0,axis.z*top)+far;
      burn.within(g,x0,base.y+Math.min(0,ey)-.05,z0,x1,base.y+Math.max(0,ey)+.05,z1,s=>{
        const i=s*3,dx=g.pos[i]-base.x,dy=g.pos[i+1]-base.y,dz=g.pos[i+2]-base.z,h=(dx*axis.x+dy*axis.y+dz*axis.z)/L;
        const along=h*L,r=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-along*along));
        if(along>-.018&&h<1&&r<R*1.15){
          burn.heat(g,s,flux*power*(1-.25*Math.max(0,h)));
          if(g.kind[s]!==WOOD||g.state[s]===0)g.soot[s]=Math.min(1,g.soot[s]+TICK*.085*(1-clean*.9)*power);
        }else if(h>=1&&h<plume&&r<R*(.8+.45*h)+.02){
          burn.heat(g,s,flux*.42*power/(h*h));
          g.soot[s]=Math.min(1,g.soot[s]+TICK*.05*(1-clean*.95)*power/h);
        }else if(h>-.3&&h<1.1&&r<far&&power>.3){
          const f=R/Math.max(r,R);burn.heat(g,s,7e3*f*f*power,1.3e4);
        }
      });
    });
  }

  /* ---- Alcohol ------------------------------------------------------------------ */
  // Spilled, it is a liquid like the others: spill.js throws its drops and puddle.js spreads it and
  // lets it run over the edges. Here it catches fire, in the air and on the ground, and burns away.
  const alcohol=()=>k.fx.shatter?.alcohol;
  // A blanket stays at the impact, even as the alcohol flows into neighbouring cells.
  // The cells themselves are new snapshots every tick. Never add foam to their liquid.
  const blankets=[];
  function covered(c){
    for(const b of blankets){
      const d2=(b.x-c.x)**2+(b.y-c.y)**2+(b.z-c.z)**2;
      if(d2<FOAM_RADIUS**2&&(b.until-clock)*(1-d2/FOAM_RADIUS**2)>.15)return true;
    }
    return false;
  }
  function stepPools(dt){
    for(let i=blankets.length-1;i>=0;i--)if(blankets[i].until<=clock)blankets.splice(i,1);
    const A=alcohol();pools=A?.any?A.cells():[];if(!pools.length)return;
    const lights=[...fires.values()].filter(f=>f.Q>0&&f.power>.2);
    let burning=false;
    for(const c of pools){
      const ml=A.area*1e6;
      c.covered=covered(c);
      if(c.lit&&(c.share<BURNS||c.covered))A.light(c,false);
      if(c.lit){
        burning=true;
        // The last of a film goes at once.
        A.take(c,c.deep<3e-5?c.ml:ETHANOL.burn*ml*dt*(.75+.25*Math.min(1,c.deep*3e3)));
      }else{
        A.take(c,c.deep<1.2e-5?c.ml:2.2e-6*ml*dt);    // it also dries
        if(!c.covered&&c.share>BURNS)for(const f of lights)if(Math.hypot(f.pos.x-c.x,f.pos.y-c.y,f.pos.z-c.z)<.05+f.wide*.6){A.light(c);break;}
      }
    }
    if(!burning)return;
    // Two cells in each step: the front runs over the film at some 45 cm/s.
    for(let i=0;i<2;i++){
      A.creep(pools,BURNS);
      // A covered cell cannot carry the flame on to the next one.
      if(blankets.length)for(const c of pools)if(c.covered&&c.lit)A.light(c,false);
    }
    // The wood under it only starts to burn when the film is nearly gone.
    for(const c of pools)if(c.lit&&c.deep<DRY)around(c,(g,s)=>burn.heat(g,s,5.5e4,6e4));
  }
  const around=(c,run)=>burn.near(p.set(c.x,c.y,c.z),.03,g=>{
    burn.local(g,p,q);burn.within(g,q.x-.014,q.y-.02,q.z-.014,q.x+.014,q.y+.012,q.z+.014,s=>run(g,s));
  });
  function* keepCool(){
    let n=0;for(const c of pools){if(c.deep>DRY)around(c,burn.shield);if(++n%60===0)yield;}
  }
  // The flame meets the vapour and the mist of a lamp that bursts: one short ball of fire.
  function flash(at,velocity){
    flashes.push({at:V().copy(at),vel:V((velocity?.x??0)*.25,.5,(velocity?.z??0)*.25),age:0,life:.55,seed:Math.random()*4,x:at.x,y:at.y,z:at.z,tall:.05,wide:.06,leanX:0,leanZ:0,power:0,clean:.06});
  }
  // Drops of alcohol in the air. One that passes through a flame, or close to a burning one, burns too;
  // its flame trails behind it.
  function stepDrops(dt){
    for(let i=flashes.length-1;i>=0;i--){
      const s=flashes[i],u=(s.age+=dt)/s.life;if(u>=1){flashes.splice(i,1);continue;}
      const grown=1-Math.exp(-u*7);
      s.at.addScaledVector(s.vel,dt);s.x=s.at.x;s.y=s.at.y-.02;s.z=s.at.z;
      s.reach=.05+.24*grown;s.wide=.07+.27*grown;s.tall=.06+.32*grown;s.power=1.7*Math.min(1,u*14)*(1-u)**1.1;
    }
    beads.length=0;
    // Where one lands its flame spreads out, until the film under it burns by itself.
    for(let i=landed.length-1;i>=0;i--){
      const s=landed[i],u=(s.age+=dt)/.42;if(u>=1){landed.splice(i,1);continue;}
      const grown=1-Math.exp(-u*6);wind.at(tmp.set(s.x,s.y+.03,s.z),air);
      s.wide=s.r*(2.6+4.5*grown);s.tall=.03+s.r*(3+6*grown);s.leanX=air.x*s.tall;s.leanZ=air.z*s.tall;s.power=1.1*Math.min(1,(1-u)*2.2);
      beads.push(s);
    }
    const drops=k.fx.shatter?.drops;if(!drops?.length)return;
    const wet=drops.filter(d=>d.mix.alcohol>BURNS);if(!wet.length)return;
    if(wet.some(d=>!d.lit)){
      const hot=[...fires.values()].filter(f=>f.power>.2),lit=wet.filter(d=>d.lit);
      for(const d of wet){
        if(d.lit)continue;
        d.lit=(lamp.lit&&d.pos.distanceTo(lamp.at)<.045)
          ||flashes.some(s=>s.age<.3&&s.at.distanceTo(d.pos)<s.reach)
          ||lit.some(o=>o.pos.distanceToSquared(d.pos)<.0016)
          ||hot.some(f=>{const y=d.pos.y-f.pos.y;return y>-.03&&y<f.tall+.02&&Math.hypot(d.pos.x-f.pos.x-f.lean.x*y/f.tall,d.pos.z-f.pos.z-f.lean.z*y/f.tall)<f.wide*.6+.02;})
          ||(jet.power>.3&&tmp.subVectors(d.pos,jet.at).dot(jet.dir)>0&&tmp.dot(jet.dir)<Math.min(jet.far,TORCH.reach)&&tmp.addScaledVector(jet.dir,-tmp.dot(jet.dir)).length()<.025);
      }
    }
    for(const d of wet){
      if(!d.lit)continue;
      if(beads.length>=BEADS)break;
      d.fire=Math.min(1,(d.fire??0)+dt*14);
      const r=Math.cbrt(.2387*d.vol);
      // The air it falls through draws the flame out behind it; its own heat lifts it.
      wind.at(d.pos,air);const x=air.x-d.vel.x,y=Math.max(.35,.8+air.y-d.vel.y),z=air.z-d.vel.z,s=Math.hypot(x,y,z),long=(.018+r*3.4+.016*Math.min(4,s))*d.fire;
      beads.push({x:d.pos.x,y:d.pos.y,z:d.pos.z,tall:Math.max(.012,long*y/s),wide:.011+r*3.2,leanX:long*x/s,leanZ:long*z/s,power:1.15*d.fire,clean:.72,seed:d.phase*3.1+.1});
    }
  }

  /* ---- The lamp of the siphon ---------------------------------------------------- */
  const lamp={at:V(),was:V(),vel:V(),lean:new THREE.Vector2(),speed:new THREE.Vector2(),known:false,lit:false,tall:.054,globe:V(),ml:0};
  const wick=()=>lab?.lamp?.();
  function stepLamp(dt,tick){
    const w=wick(),e=phys?.entry(LAMP);
    lamp.lit=!!w&&w.flame.visible&&!e?.broken;lamp.ml=w&&!e?.broken?w.tank.ml:0;
    if(!w||e?.broken||(!lamp.lit&&!w.tank.ml)){flames.showLamp(false);lamp.known=false;return;}
    w.flame.updateWorldMatrix(true,false);w.flame.getWorldPosition(lamp.at);
    if(!lamp.known){lamp.was.copy(lamp.at);lamp.vel.set(0,0,0);lamp.known=true;}
    if(dt>0)lamp.vel.lerp(tmp.subVectors(lamp.at,lamp.was).multiplyScalar(1/dt).clampLength(0,8),1-Math.exp(-dt*18));
    lamp.was.copy(lamp.at);
    const tilt=up.set(0,1,0).transformDirection(w.flame.matrixWorld).y;up.set(0,1,0);
    const stand=phys?.entry(STAND),node=k.nodes[STAND],seated=node&&!stand?.broken&&k.nodes[LAMP].parent===node;
    if(tilt<.42&&w.tank.ml>0&&(lamp.lit||!seated)){
      // Lying down or upside down, the alcohol runs out by the wick.
      const out=Math.min(w.tank.ml,dt*mix(9,3.2,clamp(tilt,0,1)));w.tank.take(out);
      log.spilled+=out;burnt=true;
      // It leaves along the wick, past the flame.
      k.fx.shatter?.stream?.(LAMP,'water',lamp.at,q.set(0,.12,0).transformDirection(w.flame.matrixWorld).multiplyScalar(.16).add(lamp.vel),out*1e-6,dt,false,PURE.alcohol);
      if(w.tank.ml<=.05)w.flame.visible=lamp.lit=false;
    }
    if(!lamp.lit){flames.showLamp(false);return;}
    wind.at(lamp.at,air).sub(lamp.vel);
    // The air at the wick pushes over a column of gas that rises at about 0.7 m/s. The flame has a
    // little inertia: it swings past and comes back.
    const wx=clamp(air.x/.72,-2.6,2.6),wz=clamp(air.z/.72,-2.6,2.6),d=Math.min(dt,.033);
    lamp.speed.x+=((wx-lamp.lean.x)*240-lamp.speed.x*22)*d;lamp.speed.y+=((wz-lamp.lean.y)*240-lamp.speed.y*22)*d;
    lamp.lean.x=clamp(lamp.lean.x+lamp.speed.x*d,-3,3);lamp.lean.y=clamp(lamp.lean.y+lamp.speed.y*d,-3,3);
    const blow=Math.min(1,air.length()/4),tall=.054*(1-.42*blow)*(1+.05*(noise(clock*5,1)-.5));
    lamp.tall+=(tall-lamp.tall)*(1-Math.exp(-dt*12));
    if(seated)node.localToWorld(lamp.globe.set(0,.178,0));
    flames.showLamp(true,lamp.at,lamp.lean,lamp.tall,1-.3*blow,seated?lamp.globe:null,.0752);
    if(tick){
      const lean=tmp.set(lamp.lean.x*lamp.tall,0,lamp.lean.y*lamp.tall).clone();
      scorch(lamp.at,lean,lamp.tall*1.1,.011,{clean:.8,plume:1.9,skip:g=>g.name===LAMP||(seated&&/^Kit_Siphon_/.test(g.name))});
      for(const c of pools)if(!c.lit&&!c.covered&&c.share>BURNS&&Math.hypot(c.x-lamp.at.x,c.y-lamp.at.y,c.z-lamp.at.z)<.05)alcohol().light(c);
    }
  }

  /* ---- The torch ------------------------------------------------------------------- */
  const sight=createSight(burn);
  const jet={want:null,on:false,power:0,at:V(),dir:V(1,0,0),hit:null,normal:V(0,1,0),far:9,entry:null,ready:0};
  function stepTorch(dt,tick){
    const e=phys?.entry('Torch');
    jet.power+=((jet.on?1:0)-jet.power)*(1-Math.exp(-dt*(jet.on?14:24)));
    torch.press(jet.on);
    if(jet.power<.04||e?.broken){jet.hit=null;flames.showJet(false);return;}
    torch.muzzle.updateWorldMatrix(true,false);torch.muzzle.getWorldPosition(jet.at);
    jet.dir.set(1,0,0).transformDirection(torch.muzzle.matrixWorld);
    // The pressure keeps the jet straight for a hand's breadth; a strong gust still bends it a little.
    wind.at(jet.at,air);jet.dir.addScaledVector(air,.02).normalize();
    // Something beside the torch may keep the hand from getting there: the flame still goes to what is aimed at.
    if(jet.want){tmp.subVectors(jet.want,jet.at);const d=tmp.length();if(d>.02&&d<.3&&tmp.divideScalar(d).dot(jet.dir)>.8)jet.dir.copy(tmp);}
    const hit=sight.ray(jet.at,jet.dir,.4,'Torch');
    jet.hit=hit?V().copy(hit.point):null;jet.far=hit?hit.distance:9;jet.entry=hit?.entry??null;if(hit)jet.normal.copy(hit.normal);
    const flick=.94+.1*noise(clock*31,2);
    flames.showJet(true,jet.at,jet.dir,jet.power*flick,jet.far<.19?jet.hit:null,jet.normal);
    if(!tick)return;
    // It lights the lamp, and whatever alcohol is about.
    const w=wick();
    const near=(x,y,z,r)=>{p.set(x,y,z).sub(jet.at);const s=clamp(p.dot(jet.dir),0,Math.min(jet.far+.02,TORCH.reach));return p.addScaledVector(jet.dir,-s).length()<r;};
    if(w&&w.tank.ml>.1&&!phys?.entry(LAMP)?.broken&&!w.flame.visible){w.flame.getWorldPosition(q);if(near(q.x,q.y,q.z,.022))w.flame.visible=true;}
    for(const c of pools)if(!c.lit&&!c.covered&&c.share>BURNS&&near(c.x,c.y,c.z,.03))alcohol().light(c);
    if(jet.far<TORCH.reach+.07)blast(jet.hit,jet.far);
  }
  function blast(at,far){
    const strong=TORCH.peak*jet.power*(1-step(far,.14,TORCH.reach+.08)),wide=.055;
    burn.near(at,wide+.02,g=>{
      if(g.name==='Torch')return;
      burn.local(g,at,q);const x=q.x,y=q.y,z=q.z,core=Math.max(.0195,g.cell*.85),reach=Math.max(wide,g.cell*1.6);
      let first=-1,close=1e9;
      burn.within(g,x-reach,y-reach,z-reach,x+reach,y+reach,z+reach,s=>{
        const i=s*3,d2=(g.pos[i]-x)**2+(g.pos[i+1]-y)**2+(g.pos[i+2]-z)**2;if(d2>reach*reach)return;
        if(d2<close){close=d2;first=s;}
        // Wood is black before it burns, and once it is black it takes the heat faster.
        const wood=g.kind[s]!==WOOD?1:g.soot[s]>.8?2.1:.42;
        burn.heat(g,s,wood*(strong*Math.exp(-d2/(core*core))+2.2e4*strong/TORCH.peak),3.8e5*wood);
      });
      stain(g,x,y,z,Math.sqrt(strong/TORCH.peak));
      if(first<0)return;
      if(g.kind[first]===WOOD&&g.T[first]>300&&Math.random()<.75){const n=1+Math.floor(Math.random()*3);for(let i=0;i<n;i++)spark(at,.7+Math.random(),1.3,jet.normal);}
    });
  }

  // The black mark the flame leaves, whatever it touches: only where it has been held for a second
  // (`HOLD`), then darker little by little, wider, and up the wall, the way the hot gas goes. A flame
  // that just goes by leaves nothing. It does not reach the far side of a glass.
  const upward=V(),along=V(),HOLD=1,PACE=.42;
  function stain(g,x,y,z,strong){
    upward.set(0,1,0);along.copy(jet.dir);if(g.node){upward.transformDirection(g.from.value);along.transformDirection(g.from.value);}
    const r=Math.max(.15,g.cell*2),deep=Math.max(.028,g.cell*1.5);
    // How long each cell has been under the flame, and when it last was: away from it, it forgets.
    const held=g.held??=new Float32Array(g.n),last=g.heldAt??=new Float32Array(g.n);
    burn.within(g,x-r,y-r,z-r,x+r,y+r,z+r,s=>{
      const i=s*3,dx=g.pos[i]-x,dy=g.pos[i+1]-y,dz=g.pos[i+2]-z;
      const h=dx*upward.x+dy*upward.y+dz*upward.z,through=Math.max(0,dx*along.x+dy*along.y+dz*along.z-Math.hypot(dx,dy,dz)*.8);
      // Where the cells are big, the one that is hit gets as much as a small one would.
      const d2=Math.max(0,Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-(h>0?h*h*.62:0)))-g.cell*.42)**2;
      const q=(1.9*Math.exp(-d2/(.034*.034))+.42*Math.exp(-d2/(.066*.066)))*Math.exp(-through/deep*2);
      if(q<=.02)return;
      held[s]=Math.max(0,held[s]-Math.max(0,clock-last[s]-TICK*1.5))+TICK*Math.min(1,q/.8);last[s]=clock;
      if(held[s]>HOLD)burn.soil(g,s,TICK*strong*q*PACE);
    });
  }

  /* ---- Glass that cracks ------------------------------------------------------------- */
  // A pane heated in one spot swells there while the rest is cold, until it splits. What is full
  // of water stays cool for longer. Only glass does it: china is just blackened.
  function crack(){
    for(const g of burn.grids){
      const e=g.owner;if(!e||e.broken||g.worst<0||(e.matName!=='glass'&&!(e.name==='Grinder'&&k.nodes.Kitchen_Grinder_HopperGlass?.visible)))continue;
      const limit=(g.limit??=205+70*Math.random());
      if(g.peak<limit)continue;
      burn.world(g,g.worst,p);
      log.cracked.push(e.name);
      phys.crack(e.name,p.clone());
      g.limit=null;
    }
  }
  function cooling(){
    for(const g of burn.grids){
      if(!g.hot.length||!g.owner?.mat?.breaks)continue;
      g.cools=(ml?.(g.name)??0)>18?550:0;
    }
  }
  let ml=null;

  /* ---- Water and foam --------------------------------------------------------------- */
  let steamDue=0;
  // The radial weight in burn.wetAt integrates to half a disk. A fixed footprint
  // makes the dose independent of how many parcels (or frames) carry those ml.
  function cool(at,ml,r){
    const cooled=burn.wetAt(at,r,ml*.001/(.5*Math.PI*r*r));
    const w=wick();if(w?.flame.visible&&lamp.lit&&lamp.at.distanceTo(at)<.05)w.flame.visible=lamp.lit=false;
    log.doused+=cooled;
    return cooled;
  }
  // World-space impact and ml delivered this frame. Only a thermal equivalent
  // goes on the solid. No water is spawned, and no alcohol is removed.
  function foam(at,ml){
    if(!at||!Number.isFinite(ml)||ml<=0||!Number.isFinite(at.x+at.y+at.z))return;
    burnt=true;
    let b=blankets.find(o=>(o.x-at.x)**2+(o.y-at.y)**2+(o.z-at.z)**2<.03**2);
    if(!b){b={x:at.x,y:at.y,z:at.z,until:clock};blankets.push(b);}
    b.until=Math.min(clock+6,Math.max(clock,b.until)+ml*.08);
    cool(at,ml,FOAM_RADIUS);
  }
  // The puddle itself takes care of burning alcohol: mixed with enough water it goes out.
  function wet(at,volume,mix,lit){
    if(!burnt||!Number.isFinite(volume)||volume<=0)return;
    if(mix?.alcohol>BURNS){
      // Burning, it singes what it runs down.
      if(!lit)return;
      if(landed.length<44&&volume>4e-8)landed.push({x:at.x,y:at.y,z:at.z,r:Math.cbrt(.2387*volume),age:0,seed:Math.random()*9+.05,clean:.8});
      burn.near(p.copy(at),.03,g=>{burn.local(g,p,q);burn.within(g,q.x-.02,q.y-.02,q.z-.02,q.x+.02,q.y+.02,q.z+.02,s=>burn.heat(g,s,3e4,4.4e4));});
      return;
    }
    const ml=volume*1e6*(1-clamp(mix?.alcohol??0,0,1)),cooled=cool(at,ml,WATER_RADIUS);
    if(cooled){
      steamDue+=Math.min(2,cooled*.2,ml*.5);sound?.sizzle?.(Math.min(1,.25+cooled*.06));
      while(steamDue>=1){steamDue--;puff(at,.07,.20,1,.5);}
    }
    return cooled>0;
  }
  let burnt=false;                                  // nothing has been lit yet: water has nothing to do
  splashes.land=wet;
  // Sweep the parcel across burning cells of loose objects that do not deflect
  // the stream. Cool at the first crossing, never at the intended target.
  const start=V(),delta=V(),crossing=V();
  splashes.cross=(from,to,drop)=>{
    if(!looseFires.length||drop.mix.alcohol>BURNS)return false;
    let first=Infinity;
    for(const g of looseFires){
      if(g.owner?.broken||!g.node.visible||drop.source===g.name)continue;
      burn.local(g,from,start);burn.local(g,to,delta).sub(start);
      const {x,y,z}=start,r=Math.min(.022,g.cell*.85+.003),length2=delta.lengthSq()||1;
      const dx=delta.x,dy=delta.y,dz=delta.z;
      burn.within(g,x+Math.min(0,dx)-r,y+Math.min(0,dy)-r,z+Math.min(0,dz)-r,
        x+Math.max(0,dx)+r,y+Math.max(0,dy)+r,z+Math.max(0,dz)+r,s=>{
          if(g.state[s]!==1)return;
          const i=s*3,a=g.pos[i]-x,b=g.pos[i+1]-y,c=g.pos[i+2]-z;
          const u=clamp((a*dx+b*dy+c*dz)/length2,0,1);
          if(u<first&&(a-u*dx)**2+(b-u*dy)**2+(c-u*dz)**2<=r*r)first=u;
        });
    }
    return first<=1&&wet(crossing.lerpVectors(from,to,first),drop.vol,drop.mix,false);
  };

  /* ---- Sparks and smoke ------------------------------------------------------------------ */
  function spark(at,speed,life,normal){
    if(sparks.length>=200*budget())return;
    const t=Math.random()*6.283,s=Math.random();
    sparks.push({x:at.x+(Math.random()-.5)*.03,y:at.y+.01,z:at.z+(Math.random()-.5)*.03,
      vx:speed*.5*s*Math.cos(t)+(normal?.x??0)*speed*.8,vy:speed*(.5+.7*Math.random()),vz:speed*.5*s*Math.sin(t)+(normal?.z??0)*speed*.8,
      size:.0007+.0011*Math.random(),glow:1,life:life*(.4+.9*Math.random()),age:0,seed:Math.random()*9});
  }
  function puff(at,size,alpha,pale,rising=.8){
    if(puffs.length>=116*budget())puffs.shift();
    puffs.push({x:at.x+(Math.random()-.5)*size,y:at.y,z:at.z+(Math.random()-.5)*size,vx:0,vy:rising,vz:0,size,from:size,alpha:0,top:alpha,age:0,life:3.4+2.6*Math.random(),seed:Math.random(),pale});
  }
  let floor=0,smokeDue=0;
  const ROOF=2.62;
  function stepParticles(dt){
    let Q=0,wood=0;
    for(const f of fires.values()){
      const share=f.Q*f.power;Q+=share;if(f.clean>.6)continue;
      wood+=share;
      if(Math.random()<dt*Math.min(9,1.1*share))spark(tmp.copy(f.pos).setY(f.pos.y+f.tall*.3*Math.random()),.9+.5*rise(f.want||.1)*Math.random(),1.5);
    }
    api.wood=Q>.01?wood/Q:0;
    // Smoke for the size of the fire, from flames chosen by their share.
    smokeDue+=dt*Math.min(17,3.4*Math.sqrt(wood))*budget();
    const list=[...fires.values()].filter(f=>f.clean<.6&&f.power>.3);
    while(smokeDue>=1){
      smokeDue--;if(!list.length){smokeDue=0;break;}
      let r=Math.random()*wood,f=list[0];for(const o of list){r-=o.Q*o.power;f=o;if(r<=0)break;}
      puff(tmp.set(f.pos.x+f.lean.x,f.pos.y+f.tall*(.85+.3*Math.random()),f.pos.z+f.lean.z),.05+f.wide*.8,.13+.10*Math.min(1,f.Q/6),.12+.12*Math.random(),rise(f.want||.1)*.62);
    }
    for(let i=puffs.length-1;i>=0;i--){
      const s=puffs[i];s.age+=dt;if(s.age>s.life){puffs.splice(i,1);continue;}
      wind.at(tmp.set(s.x,s.y,s.z),air);
      const drag=1-Math.exp(-dt*1.6);s.vx+=(air.x-s.vx)*drag;s.vz+=(air.z-s.vz)*drag;s.vy+=((.34+.2*(1-s.age/s.life))-s.vy)*drag*.6;
      const room=ROOF-s.y-s.size*.32;
      if(room<.35){
        // Under the ceiling it spreads out sideways.
        s.vy*=Math.max(0,1-dt*6);if(room<.08)s.vy=Math.min(0,s.vy);
        const out=.22*dt,l=Math.hypot(s.vx,s.vz)||1;s.vx+=s.vx/l*out;s.vz+=s.vz/l*out;s.size+=dt*.12;
      }
      s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
      const u=s.age/s.life;s.size+=dt*(.17-.09*u);s.alpha=s.top*Math.min(1,s.age*4)*(1-u)**1.3*Math.pow(s.from/s.size+.12,.42);
      s.x=clamp(s.x,-2.42,2.42);s.z=clamp(s.z,-1.93-BACK,1.93);
    }
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i];s.age+=dt;if(s.age>s.life){sparks[i]=sparks.at(-1);sparks.pop();continue;}
      wind.at(tmp.set(s.x,s.y,s.z),air);
      const drag=1-Math.exp(-dt*2.6),hot=1-s.age/s.life,x=s.seed*11+clock*9;
      s.vx+=(air.x+.5*Math.sin(x)-s.vx)*drag;s.vz+=(air.z+.5*Math.cos(x*1.3)-s.vz)*drag;s.vy+=(.95*hot-.62-s.vy)*drag;
      s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.glow=hot**1.5*(.75+.25*Math.sin(x*5));
      if(s.y<floor+.004){s.y=floor+.004;s.vx=s.vz=s.vy=0;}
    }
    flames.smoke(puffs);flames.sparks(sparks);
    return Q;
  }

  /* ---- Light --------------------------------------------------------------------------------- */
  const spots=[0,1,2].map(()=>({at:V(),power:0,want:0,to:V(),tint:new THREE.Color(1,.42,.13),seed:Math.random()*9}));
  const WARM=new THREE.Color(1,.58,.32),COOL=new THREE.Color(.22,.36,1),SOFT=new THREE.Color(1,.58,.32);
  function shine(dt){
    const found=[];
    const put=(x,y,z,I,tint)=>{
      for(const o of found)if(o.tint===tint&&Math.hypot(o.x/o.I-x,o.y/o.I-y,o.z/o.I-z)<.85){o.x+=x*I;o.y+=y*I;o.z+=z*I;o.I+=I;o.n++;return;}
      found.push({x:x*I,y:y*I,z:z*I,I,n:1,tint});
    };
    for(const f of [...fires.values()].sort((m,n)=>n.Q-m.Q))if(f.power>.05)put(f.pos.x+f.lean.x*.4,f.pos.y+f.tall*.45,f.pos.z+f.lean.z*.4,.19*Math.pow(Math.max(f.Q,.02),.8)*f.power*(1-.75*f.clean),WARM);
    for(const s of flashes)put(s.x,s.y+.12,s.z,.9*s.power,WARM);
    for(const s of beads)put(s.x,s.y+.02,s.z,.008*s.power,WARM);
    if(lamp.lit)put(lamp.at.x,lamp.at.y+.03,lamp.at.z,.034,SOFT);
    if(jet.power>.05){const s=Math.min(.06,jet.far*.8);put(jet.at.x+jet.dir.x*s,jet.at.y+jet.dir.y*s,jet.at.z+jet.dir.z*s,.075*jet.power,COOL);}
    found.sort((m,n)=>n.I-m.I);
    for(const s of spots)s.want=0;
    for(const o of found.slice(0,3)){
      p.set(o.x/o.I,o.y/o.I,o.z/o.I);
      // The same lamp goes on lighting the same fire.
      let best=null,score=1e9;for(const s of spots)if(!s.want){const d=s.power>.002?s.to.distanceTo(p)+(s.of===o.tint?0:2):3;if(d<score){score=d;best=s;}}
      if(!best)break;
      best.want=Math.pow(o.I,.9);best.to.copy(p);if(best.power<.002||best.of!==o.tint)best.at.copy(p);best.of=o.tint;
    }
    spots.forEach((s,i)=>{
      s.power+=(s.want-s.power)*(1-Math.exp(-dt*9));s.at.lerp(s.to,1-Math.exp(-dt*10));if(s.of)s.tint.lerp(s.of,1-Math.exp(-dt*12));
      const t=clock*2.6,flick=s.of===COOL?.96+.08*noise(t*9,s.seed):.80+.42*(noise(t*2.3,s.seed)-.5)+.36*(noise(t*5.1+3,s.seed*2)-.5)+.2;
      burn.lights.at.value[i].set(s.at.x+.02*Math.sin(t*4.1+s.seed),s.at.y+.02*Math.sin(t*5.3),s.at.z+.02*Math.cos(t*3.7+s.seed),s.power<.002?0:s.power*flick);
      burn.lights.tint.value[i].copy(s.tint);
    });
  }

  /* ---- Every frame ------------------------------------------------------------------------------ */
  // Paper that has burnt away leaves a black mark where it lay.
  const events={gone(g){
    p.copy(g.at);
    burn.near(p,.12,o=>{if(o===g)return;burn.local(o,p,q);const {x,y,z}=q;burn.within(o,x-.11,y-.11,z-.11,x+.11,y+.11,z+.11,s=>{const i=s*3,d=Math.hypot(o.pos[i]-x,o.pos[i+1]-y,o.pos[i+2]-z);if(d<.11)burn.soil(o,s,.5*(1-d/.11));});});
    phys.burnUp(g.name);
  },lit(){log.lit++;burnt=true;if(clock-(events.last??-9)>.5){events.last=clock;sound?.whoosh?.();if(clock-(events.told??-99)>25){events.told=clock;onLit?.();}}}};
  const lean=(g,out)=>{
    burn.world(g,g.hot[0],p);wind.at(p,air);out.set(air.x*.55,1,air.z*.55).normalize();
    if(g.node)out.applyQuaternion(g.node.getWorldQuaternion(inv).invert());
  };
  let turn=0,work=null,late=false;
  function* heatWork(){
    stepPools(TICK);yield;
    // Half of the flames warm their surroundings in each step, for two steps' worth of heat.
    let i=0,n=0;turn^=1;
    const list=[...fires.values()],half=list.length>26;
    for(const f of list)if(f.power>.25&&(!half||(i++&1)===turn)){
      scorch(f.pos,f.lean,Math.max(.05,f.tall),Math.max(.02,f.wide*.6),{clean:f.clean,power:Math.min(1,f.power)*(half?2:1),flux:3.4e4});
      if(++n%3===0)yield;
    }
    yield* keepCool();
    cooling();
    yield* burn.step(TICK,lean,events);
    crack();yield;
    gather();
  }
  // `volume(name)`: the ml of liquid in a vessel, or null.
  function update(dt,volume){
    if(!phys||dt<=0)return;
    ml=volume;
    clock+=dt;due+=dt;
    wind.update(dt,()=>phys.movers());
    // A fire so big that a step is not finished when the next is due burns a little slower for it:
    // finishing it at once would be felt as a jerk.
    const tick=due>=TICK&&!work;
    if(tick){late=due>=TICK*1.35;due=Math.min(due-TICK,TICK);burn.locate();}
    if(jet.on||lamp.lit||alcohol()?.any)burnt=true;
    stepLamp(dt,tick);
    stepTorch(dt,tick);
    stepDrops(dt);
    if(burnt&&tick){
      work=heatWork();
    }
    // A big fire is worked out over the frames between two steps, some 2 ms in each.
    if(work){const from=performance.now();do{if(work.next().done){work=null;break;}}while(performance.now()-from<(late?3:1.8));}
    placeFlames(dt);
    drawFlames(dt,tick);
    const Q=stepParticles(dt);
    shine(dt);
    burn.update(dt);flames.update(dt);
    // How loud: the size of the fire and how close the player is to it.
    let near=9;k.camera.getWorldPosition(p);for(const f of fires.values())near=Math.min(near,f.pos.distanceTo(p));
    sound?.fire?.(Q<=.02?0:clamp(.16+Math.pow(Q,.45)*.2,0,1)/(1+.35*near*near*.5),api.wood);
    api.power=Q;
  }

  // The lamp broke: spill.js throws out its alcohol, and the flame of the wick, or one close by, is
  // there to meet it.
  function broke(name,point,velocity){
    if(name!==LAMP)return;
    const w=wick();if(!w)return;
    const lit=lamp.lit||[...fires.values()].some(f=>f.power>.2&&f.pos.distanceTo(point)<.3);
    log.spilled+=lamp.ml;
    if(lamp.ml>0&&lit){flash(lamp.known?p.copy(point).lerp(lamp.at,.5):point,velocity);sound?.whoosh?.(1);}
    w.tank.set(0);w.flame.visible=false;lamp.lit=false;burnt=true;
  }
  // The same fire goes on when the recipe changes; only the torch lets go.
  const reset=()=>{jet.on=false;};
  // A new piece in the place of a broken one: clean and cold.
  const renew=name=>{const g=burn.grid(name==='Grinder_Hopper'?'Grinder':name);if(g)burn.renew(g,name==='Grinder_Hopper'?GLASS:0);};
  // The foot of the flame that someone looks at, within reach: where the water is thrown.
  function aimed(eye,view){
    let best=null,near=.17;
    for(const f of fires.values()){
      if(f.power<.15)continue;
      const along=tmp.subVectors(f.pos,eye).dot(view);if(along<.2||along>2.3)continue;
      const off=tmp.addScaledVector(view,-along).length()-f.wide*.5;if(off<near){near=off;best=f;}
    }
    return best&&V().copy(best.pos);
  }
  const api={prepare,update,broke,reset,renew,aimed,wind,burn,torch,power:0,wood:0,AIM,
    get lit(){return lamp.lit;},
    fire(on){if(on&&!jet.on)sound?.torch?.(true);if(!on&&jet.on)sound?.torch?.(false);jet.on=!!on;},
    get firing(){return jet.on;},
    sight:(from,dir,length,skip='Torch')=>sight.ray(from,dir,length,skip),
    aim(p){jet.want=p?(jet.want??V()).copy(p):null;},
    jet:()=>({on:jet.on,power:jet.power,at:jet.at.clone(),dir:jet.dir.clone(),hit:jet.hit?.clone()??null,far:jet.far,entry:jet.entry?.name??null}),
    wet,foam,
    // Sets a thing alight at a point of the world: for the tests.
    light(at,r=.04){burnt=true;let n=0;burn.locate();burn.near(at,r,g=>{burn.local(g,at,q);const x=q.x,y=q.y,z=q.z;burn.within(g,x-r,y-r,z-r,x+r,y+r,z+r,s=>{if((g.kind[s]!==WOOD&&g.kind[s]!==PAPER)||g.fuel[s]<.1)return;g.T[s]=480;g.state[s]=1;n++;burn.wake(g,s);});});return n;},
    list:()=>drawn.map(f=>({x:f.x,y:f.y,z:f.z,tall:f.tall,wide:f.wide,power:f.power,clean:f.clean,seed:f.seed})),sim,
    stats:()=>({...burn.stats(),flames:fires.size,drawn:drawn.length,pools:pools.length,poolLit:pools.filter(c=>c.lit).length,alcohol:pools.reduce((t,c)=>t+c.ml,0),beads:beads.length,flash:flashes.length,
      sparks:sparks.length,smoke:puffs.length,kw:api.power,...log,lamp:{lit:lamp.lit,lean:lamp.lean.toArray(),tall:lamp.tall,at:lamp.at.toArray()},
      lights:burn.lights.at.value.map(l=>+l.w.toFixed(3))}),
    // How a body is: the share of its wood that is charred, and how black its metal is.
    state(name){const g=burn.grid(name??'');if(!g)return null;const r={wood:0,charred:0,burning:g.burning,metal:0,soot:0,black:0,peak:0,hottest:0};
      for(let s=0;s<g.n;s++){r.soot+=g.soot[s];if(g.soot[s]>.6)r.black++;r.hottest=Math.max(r.hottest,g.T[s]);if(g.kind[s]===WOOD){r.wood++;if(g.char[s]>.55)r.charred++;}else if(g.kind[s]===METAL){r.metal++;r.peak=Math.max(r.peak,g.char[s]*1200);}}
      r.soot/=g.n||1;return r;}};
  return api;
}

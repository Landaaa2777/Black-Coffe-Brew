import * as T from 'three';
import {V,group,box,cyl,ring,shade,finish,label,smooth,curve} from './wares.js';
import {iceGlass} from './ice.js';

export function createCooler(k,fx,M,sound){
  const {nodes}=k;
  const fridge=nodes.Chiller=group(fx,2.18,0,-.18,'Chiller');
  fridge.rotation.y=-Math.PI/2;
  const {black,metal}=M;
  const front=finish(0xdad6ce,.74,.304,{clearcoat:.23});
  const inner=finish(0x252729,.58,.28);
  const trim=finish(0x939ba0,.89,.21);
  const lamp=new T.MeshBasicMaterial({color:0xd8f6ff});
  // The right half is hollow behind its door, so the jar really goes in and the door
  // closes in front of it: solid left half, then back, side, top and floor of the cavity.
  box(fridge,black,.394,1.955,.50,-.188,1.012,-.051,.024);
  box(fridge,black,.40,1.955,.16,.185,1.012,-.221,.02);
  box(fridge,black,.02,1.955,.50,.375,1.012,-.051,.008);
  box(fridge,black,.40,.60,.50,.185,.3345,-.051,.02);
  box(fridge,black,.40,.05,.50,.185,1.9645,-.051,.02);
  box(fridge,inner,.751,.09,.54,0,.047,-.01,.009);
  shade(fridge,1.24,1.04,0,.002,.04);
  box(fridge,front,.766,.56,.141,0,.335,.247,.016);
  box(fridge,inner,.695,.041,.018,0,.57,.318,.009);
  box(fridge,metal,.686,.019,.034,0,.594,.331,.007);
  const door=group(fridge,.38,.62,.214);
  box(fridge,M.enamel,.355,1.302,.01,.187,1.287,-.136,.003);
  for(const x of [.0115,.362])box(fridge,M.enamel,.006,1.302,.33,x,1.287,.03,.002);
  for(const y of [.638,1.936])box(fridge,M.enamel,.355,.006,.33,.187,y,.03,.002);
  for(const y of [.766,.995,1.255,1.547,1.789])box(fridge,trim,.346,.009,.28,.187,y,.02,.004);
  box(door,front,.377,1.36,.122,-.19,.685,.051,.016);
  box(door,metal,.027,.765,.036,-.349,.706,.141,.012);
  label(door,'B R E W    /   0 4',.172,.035,-.181,1.167,.113,'#433e35','#d6cfc2');
  // A recessed, open dispensing bay with two separate touch targets.
  box(fridge,front,.377,.493,.122,-.192,1.744,.255,.016);
  box(fridge,front,.377,.305,.122,-.192,.779,.255,.015);
  for(const x of [-.35,-.035])box(fridge,front,.062,.59,.122,x,1.215,.255,.011);
  box(fridge,inner,.267,.547,.036,-.192,1.213,.208,.012);
  box(fridge,black,.271,.192,.11,-.192,1.395,.277,.015);
  label(fridge,'04°     |     −18°',.182,.05,-.192,1.455,.333,'#ccf3ff');
  box(fridge,inner,.266,.026,.195,-.192,.938,.31,.007);
  for(let i=-9;i<=9;i++)box(fridge,trim,.006,.006,.157,-.192+i*.012,.951,.313,.002);
  box(fridge,lamp,.189,.003,.016,-.192,1.297,.298);
  cyl(fridge,black,.034,.055,1.277,-.192,.317);
  ring(fridge,metal,.033,.0035,1.25,-.192,.317);
  nodes.ColdNozzle=group(fridge,-.192,1.248,.317);
  const titles=[];
  for(const [id,x,title] of [['ColdWater',-.253,'WATER'],['CubedIce',-.131,'ICE']]){
    const key=nodes[id]=group(fridge,x,1.369,.342,id);
    box(key,trim,.112,.082,.024,0,0,0,.009);
    titles.push([label(key,title,.106,.073,0,0,.0121,'#ebfaff','#20282d'),title]);
    box(key,lamp,.062,.002,.001,0,-.029,.013);
  }
  const unit=iceGlass(fx,M,k.fx.waterPass,sound,k.fx.budget);
  const {cup}=unit;
  nodes.IceGlass=cup;
  // Turn 25: the glass goes to the counter beside the refrigerator, where the cold
  // brew and Kyoto kits stand. Every trip swings out in front of the fridge
  // (approach), clear of its side and of the open door, instead of cutting through.
  const home=fridge.localToWorld(V(-.192,.954,.317)),spot=V(2.11,.92,.40);
  const destination=fridge.localToWorld(V(.19,1.001,.06));
  const approach=fridge.localToWorld(V(.19,1.06,.9));
  const h1=V(),h2=V(),level=new T.Quaternion();
  // Bézier handles for a trip from a to b around the front of the fridge.
  function around(a,b,rise=.2){
    const y=Math.max(a.y,b.y)+rise;
    return [h1.set(approach.x,y,a.z),h2.set(approach.x,y,b.z)];
  }
  function path(out,a,b,t,rise){const [p,q]=around(a,b,rise);return curve(out,a,p,q,b,t);}
  let pending=null,docked=true;
  function reset(){
    unit.reset();docked=true;if(cup.parent!==fx)fx.add(cup);cup.position.copy(home);cup.quaternion.identity();
    door.rotation.y=0;pending=null;
  }
  function carry(p,from=home,to=spot){path(cup.position,from,to,p);}
  function run(id,done,amount=215){
    if(pending)return;
    if(id==='IceGlass'){
      // From wherever the glass stands (the spot, or beside a kit after straining).
      const from=cup.position.clone(),to=docked?spot.clone():home.clone();
      pending={id,duration:1.62,from,to,finish(){docked=!docked;done();}};
    }else if(!docked){
      done('Return the glass to the fridge first.');return;
    }else if(id==='CubedIce'){
      if(unit.stats().ice>=10||unit.stats().level>.111){done('The glass is full.');return;}
      pending={id,duration:1.86,remaining:5,next:.12,finish:done};
    }else{
      if(unit.stats().level>.115){done('The glass is full.');return;}
      pending={id,duration:2.6,volume:amount,finish:done};
      k.fx.pour.start({from:'ColdNozzle',at:unit.lid,flow:1.72,cold:true});
      k.fx.pour.onLanding(()=>{if(pending)pending.wet=true;});
      sound.pour(true,'water');
    }
    pending.time=0;sound.click();
  }
  function update(dt){
    const a=pending;
    if(a){
      a.time+=dt;
      if(a.id==='CubedIce'){
        if(a.remaining&&a.time>=a.next){unit.drop();a.next+=.292;a.remaining--;}
      }else if(a.id==='ColdWater'){
        if(a.wet){
          const dose=Math.min(a.volume,dt*147);
          unit.add(dose);a.volume-=dose;
          if(a.volume<=0){a.wet=false;k.fx.pour.stop();sound.pour(false);}
        }
      }else{
        const u=smooth(a.time/a.duration);
        carry(u,a.from,a.to);
        if(a.turn)cup.quaternion.copy(a.turn).slerp(level,Math.min(1,u*2));
      }
      if(a.time>=a.duration){
        if(a.id==='ColdWater'){k.fx.pour.stop();sound.pour(false);}
        pending=null;a.finish();
      }
    }
    unit.update(dt);
  }
  reset();
  const relabel=t=>titles.forEach(([o,title])=>o.userData.write(t(title)));
  // In the player's hand, and back to the bay of the dispenser (turn 27).
  function take(){docked=false;sound.click();}
  function putBack(done){
    fx.attach(cup);
    pending={id:'IceGlass',time:0,duration:.95,from:cup.position.clone(),to:home.clone(),turn:cup.quaternion.clone(),
      finish(){docked=true;sound.place('glass');done?.();}};
  }
  return {relabel,door,unit,home,spot,destination,approach,around,path,update,reset,run,carry,take,putBack,
    get docked(){return docked;},set docked(v){docked=v;},stats:unit.stats};
}

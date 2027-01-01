import {BACK} from './deeper.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {V,group,box,cyl,ring,shade,finish,label,smooth,curve} from './wares.js';
import {createIce,iceGlass} from './ice.js';
import {PURE} from './blend.js';

// Water and ice show a bent picture of the room (WaterRefraction in jet.js), and that picture is taken
// before anything that can move is drawn: the drops in front of the refrigerator showed the wall behind
// it. This is a rough copy of its boxes, in plain colours, for that picture alone: the real ones, a
// centimetre larger all round, cover it also at their rounded edges.
function backdrop(node,tones){
  const parts=node.children.filter(o=>o.isMesh&&o.geometry.parameters?.width&&tones.has(o.material)).map(o=>{
    o.geometry.computeBoundingBox();o.updateMatrix();
    const size=o.geometry.boundingBox.getSize(V()),at=o.geometry.boundingBox.getCenter(V()),less=v=>Math.max(v*.4,v-.02);
    const g=new T.BoxGeometry(less(size.x),less(size.y),less(size.z)).translate(at.x,at.y,at.z).applyMatrix4(o.matrix);
    const tone=tones.get(o.material);g.deleteAttribute('uv');g.deleteAttribute('normal');
    g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:g.attributes.position.count},()=>tone).flat(),3));
    return g;
  });
  const o=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true}));
  o.name='Refrigerator backdrop';o.layers.set(0);o.raycast=()=>{};o.userData.backdrop=true;node.add(o);
}

export function createCooler(k,fx,M,sound){
  const {nodes}=k;
  const fridge=nodes.Chiller=group(fx,2.18,0,-.18-BACK,'Chiller');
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
  const tones=new Map([[front,[.05,.038,.031]],[black,[.004,.0035,.003]],[inner,[.006,.006,.006]],[trim,[.2,.185,.165]],[metal,[.2,.17,.145]]]);
  backdrop(fridge,tones);backdrop(door,tones);
  const ice=createIce(fx,k.fx.waterPass,sound,k.fx.budget,k.camera),unit=iceGlass(fx,M,ice,sound,k.fx.budget);
  const {cup}=unit;
  nodes.IceGlass=cup;
  // Turn 25: the glass goes to the counter beside the refrigerator, where the cold
  // brew and Kyoto kits stand. Every trip swings out in front of the fridge
  // (approach), clear of its side and of the open door, instead of cutting through.
  const home=fridge.localToWorld(V(-.192,.954,.317)),spot=V(2.11,.92,.40-BACK);
  const destination=fridge.localToWorld(V(.19,1.001,.06));
  const approach=fridge.localToWorld(V(.19,1.06,.9));
  const h1=V(),h2=V(),level=new T.Quaternion();
  // Bézier handles for a trip from a to b around the front of the fridge.
  function around(a,b,rise=.2){
    const y=Math.max(a.y,b.y)+rise;
    return [h1.set(approach.x,y,a.z),h2.set(approach.x,y,b.z)];
  }
  function path(out,a,b,t,rise){const [p,q]=around(a,b,rise);return curve(out,a,p,q,b,t);}
  let pending=null;
  // The nozzle is only a tap (turn 41): what comes out of it falls. Whatever stands open under it
  // catches it, and runs over when it is full; with nothing there it wets the tray.
  // RATE, ml/s: a press fills a glass in .7 s (turn 42: the player found filling slow).
  const RATE=307,CUBES=5,tap={left:0,rest:0,done:null},chute={left:0,next:0,rest:0,done:null};
  const mouth=V(),from=V(),still=V(0,-.05,0);
  // A wider tap runs faster too: the jet does not swell in step with it.
  const down=V(0,-.42-.0028*RATE,0);
  function reset(){
    unit.reset();if(cup.parent!==fx)fx.add(cup);cup.position.copy(home);cup.quaternion.identity();
    door.rotation.y=0;pending=null;shut();chute.left=chute.rest=0;tap.done=chute.done=null;
  }
  function shut(){if(tap.left>0)sound.pour(false);tap.left=tap.rest=0;}
  // The player presses a key. `done` is for the recipe, which waits for the last drop or cube;
  // without it a second press on WATER closes the tap.
  function run(id,done,amount=215){
    sound.click();
    if(id==='CubedIce'){
      chute.left+=CUBES;if(!chute.rest)chute.next=.12;chute.rest=.7;chute.done=done??chute.done;
      return;
    }
    if(tap.left>0&&!done){shut();return;}
    if(!(tap.left>0))sound.pour(true,'water');
    tap.left=amount;tap.rest=.6;tap.done=done;
  }
  function update(dt){
    const a=pending;
    if(a){
      a.time+=dt;
      const u=smooth(a.time/a.duration);
      path(cup.position,a.from,home,u);
      cup.quaternion.copy(a.turn).slerp(level,Math.min(1,u*2));
      if(a.time>=a.duration){pending=null;sound.place('glass');a.done?.();}
    }
    nodes.ColdNozzle.getWorldPosition(mouth);
    if(tap.left>0){
      const ml=Math.min(tap.left,dt*RATE);tap.left-=ml;
      k.fx.shatter.stream('ColdNozzle','water',mouth,down,ml*1e-6,dt,true,PURE.water,tap.left<=0);
      if(tap.left<=0)sound.pour(false);
    }else if(tap.done&&(tap.rest-=dt)<=0){const done=tap.done;tap.done=null;done();}
    if(chute.left>0){
      if((chute.next-=dt)<=0){chute.left--;chute.next+=.292;ice.fall(from.copy(mouth).setY(mouth.y-.012));}
    }else if(chute.rest>0&&(chute.rest-=dt)<=0){chute.rest=0;const done=chute.done;chute.done=null;done?.();}
    ice.update(dt);
    unit.update(dt);
  }
  reset();
  const relabel=t=>titles.forEach(([o,title])=>o.userData.write(t(title)));
  // Back to the bay of the dispenser, from wherever it stands.
  function putBack(done){
    fx.attach(cup);
    pending={time:0,duration:.95,from:cup.position.clone(),turn:cup.quaternion.clone(),done};
  }
  // What the kitchen offers, once it is ready: { phys, vessels(), below(point), overflow(vessel, ml, mix), glass: the
  // tumbler as a vessel that can be poured into }.
  function connect(api){
    ice.connect({...api,surface:(name,out)=>k.fx.liquid.getSurfaceWorldPosition(name,out),
      rain:(p,ml)=>k.fx.shatter.stream('Ice','water',p,still,ml*1e-6,1,false,PURE.water,true)});
    unit.onSpill((ml,mix)=>api.overflow(api.glass,ml,mix));
  }
  return {relabel,door,unit,ice,home,spot,destination,approach,around,path,update,reset,run,putBack,connect,
    // The game moves the glass itself.
    animating:node=>!!pending&&node===cup,
    get running(){return tap.left>0||chute.left>0;},stats:unit.stats};
}

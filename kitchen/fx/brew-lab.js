import * as T from 'three';
import {BACK} from './deeper.js';
import {V,clamp,smooth,group,cyl,ring,finish,drink,mesh,curve} from './wares.js';
import {buildKit} from './kit.js';
import {column} from './level.js';
import {PURE,mixture,copyMix,stirIn,kindOf,makeLook,lookOf,showLook} from './blend.js';

// The inside of the siphon's lamp (kit.js), .7 mm in from the glass: [height over the fuel, radius].
const LAMP=[[0,.0243],[.0013,.0291],[.0058,.0315],[.0135,.0311],[.0206,.0265],[.0257,.0173],[.0303,.0107]];
function lampWall(y){
  let i=1;while(i<LAMP.length-1&&y>LAMP[i][0])i++;
  const [a,r]=LAMP[i-1],[b,s]=LAMP[i];return r+(s-r)*clamp((y-a)/(b-a),0,1);
}

// What a vessel of a kit holds, in millilitres. The level follows from the inside of the
// vessel (level.js), up to its brim; tipped in the hand, the surface stays level.
// `kept` is what the recipe has put there: it comes back if the vessel is replaced.
export function tank(p,r,h,M,{coffee=false,own=coffee?PURE.coffee:PURE.water,profile=null,brim=h}={}){
  if(!p)return;
  const width=profile||(()=>r),inside=column(width,brim),full=inside.total*1e6;
  const mat=drink();
  const body=mesh(p,new T.CylinderGeometry(r,r,1,48,profile?20:1),mat);
  const coords=body.geometry.attributes.position,rest=profile?coords.clone():null;
  const meniscus=ring(p,M.rim,r,.00082,.001);
  // Not part of the vessel: physics.js and fracture.js leave liquids out of hulls and shards.
  body.userData.liquid_kind=meniscus.userData.liquid_kind='coffee';
  const surface=group(p);
  body.renderOrder=2;
  let tipped=false;
  function shape(height){
    body.scale.y=height;body.position.y=.5*height;
    if(!profile)return;
    for(let i=0;i<coords.count;i++){
      const scale=width(height*(rest.getY(i)+.5))/r;
      coords.setXYZ(i,rest.getX(i)*scale,rest.getY(i),rest.getZ(i)*scale);
    }
    coords.needsUpdate=true;
  }
  function draw(){
    const height=Math.max(.0001,inside.height(t.ml*1e-6));
    body.visible=t.ml>.3;meniscus.visible=body.visible&&!tipped;
    surface.position.y=meniscus.position.y=height;
    if(profile)meniscus.scale.setScalar(width(height)/r);
    if(!tipped)shape(height);
    showLook(mat.uniforms,lookOf(t.mix,look));
  }
  const look=makeLook();
  let swirl=0,clock=0;
  // full: to the brim. mark: to the height it was drawn for.
  // mix: what is in it (blend.js). brew: its coffee, 0 for water, 1 for filter coffee. steep: the
  // strength that the grounds lying in it lead to; the water gets there by itself.
  const t={surface,group:p,inside,full,body,meniscus,mark:Math.min(full,inside.volume(h)*1e6),ml:0,kept:0,mix:mixture(own),steep:0,
    get brew(){return t.mix.coffee;},
    set(ml,brew){
      t.ml=t.kept=Math.min(full,Math.max(0,ml));
      if(t.ml===0){copyMix(t.mix,own);t.steep=swirl=0;}
      if(brew!==undefined)t.mix.coffee=brew;
      draw();
    },
    // Blends by volume with what is there, so the colour changes as it goes in.
    add(ml,from=t.mix){
      const taken=Math.min(ml,full-t.ml);if(taken<=0)return 0;
      // In an empty vessel there is nothing to blend with.
      if(t.ml<.05){copyMix(t.mix,from);swirl=0;}
      else swirl=Math.min(1,swirl+Math.min(1,stirIn(t.mix,t.ml,from,taken))*taken/(t.ml+taken)*5);
      t.ml=t.kept=t.ml+taken;draw();return taken;
    },
    // As much again passes through it when it is full: what is in it blends with that, and that runs over.
    rinse(ml,from){
      if(t.ml<=0)return null;
      swirl=Math.min(1,swirl+Math.min(1,stirIn(t.mix,t.ml,from,ml))*ml/t.ml*5);draw();return t.mix;
    },
    tick(dt){
      if(t.ml<=.3)return;
      if(t.steep>t.mix.coffee){
        t.mix.coffee+=(t.steep-t.mix.coffee)*(1-Math.exp(-dt/2));
        swirl=Math.max(swirl,Math.min(.8,(t.steep-t.mix.coffee)*.9));
        showLook(mat.uniforms,lookOf(t.mix,look));
      }
      swirl*=Math.exp(-dt*.62);clock+=dt;
      mat.uniforms.fxSwirl.value=swirl;mat.uniforms.fxClock.value=clock;
    },
    // With ice in it (ice.js) a clear drink is drawn over the ice, or its depth would erase what is
    // under the surface; a dark or milky one hides that.
    iced(on){const clear=on&&t.mix.coffee+look.cloud<.3;body.renderOrder=clear?9:2;mat.depthWrite=!clear;},
    take(ml,recipe=false){t.ml=Math.max(0,t.ml-ml);if(recipe)t.kept=t.ml;draw();},
    level(){
      if(t.ml<=.3)return;
      p.updateWorldMatrix(true,false);
      const m=p.matrixWorld.elements,cos=m[5];
      if(cos>=.9996){if(tipped){tipped=false;mat.uniforms.cut.value=1e9;draw();}return;}
      if(!tipped){tipped=true;meniscus.visible=false;shape(brim);}
      mat.uniforms.cut.value=m[13]+inside.surface(t.ml*1e-6,Math.sqrt(1-cos*cos),cos);
    }};
  t.set(0);return t;
}

// Seconds of each action. The player does the pouring (kitchen/pouring.js): 'open' and 'close'
// only bring the glass of ice beside the kit and take the lid, the strainer or the flask out.
const times={boil:3.7,simmer:.9,dose:2.18,stir:2.4,settle:4.2,seal:1.37,open:1.9,close:.95,
  chill:7,mill:3.1,foam:3.2,skim:1.8,paper:1.1,steep:3.4,drain:4.3,basket:1.15,perk:5.6,shower:6,rise:4.4,vacuum:4,flip:2.1,gravity:4.2,press:1.3,valve:.94,slow:8};

// Turn 25: every kit stays in the kitchen. Where each one stands, in world metres:
// [x, z, heading], before the kitchen was made deeper (deeper.js). The heading turns the kit's front (local +z) towards the room.
// The L-shaped counter under the window holds the stove methods and the siphon, the
// island the pour-over family, the counter beside the refrigerator the cold methods,
// and the drip machine sits in the back corner. Tops are all at 0.92 m.
const L=-2.204,R=2.219,ISLAND=.43,TURN=Math.PI/2;
export const SLOTS={
  siphon:[L,-1.112,TURN],percolator:[L,-.571,TURN],napoletana:[L,.006,TURN],
  turkish:[L,.587,TURN],cowboy:[L,1.133,TURN],
  electric:[-2.12,-1.68,0],
  phin:[-.545,ISLAND,Math.PI],switch:[-.012,ISLAND,Math.PI],nel:[.548,ISLAND,Math.PI],
  cold:[R,.675,-TURN],kyoto:[R,1.161,-TURN],
};
const UP=V(0,1,0);
// What the water goes into, the radius of its mouth, and how far above it the spout is held.
const INTO={cowboy:['Saucepan',.077],cold:['Jar',.046],turkish:['Cezve',.03],switch:['Cone',.062],
  nel:['Flannel',.053,.048],percolator:['Percolator',.062],electric:['Reservoir',.048],siphon:['Globe',.024],
  napoletana:['Boiler',.054],phin:['Phin',.037],kyoto:['Reservoir',.062]};
// Millilitres to serve from each one. The rest stays with the grounds.
const SERVE={cowboy:250,turkish:55,percolator:300,napoletana:185,cold:220,kyoto:200};
const OUT=V(0,.004,.2);
// What covers the mouth of a brewer while it stands on it.
const OVER={percolator:['upper','cap'],napoletana:['upper','cap'],cold:['cap','strainer'],siphon:['upper'],
  nel:['upper'],switch:['upper'],phin:['upper']};
// Height of the brim of a server, from the floor of the glass. The mugs follow from their shape.
const BRIMS={nel:.107,switch:.107,electric:.108,phin:.098,kyoto:.126};
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);

export function createLab(k,fx,M,cold,sound){
  const {nodes}=k;
  const kits=new Map(),byName=new Map();
  let cur=null,b=null,id=null,action=null,recipe=null,primary,secondary,out;
  const {steam,grind}=k.fx;
  const foam=finish(0xb77b46,0,.47);
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,8,6),M.coffee,100);
  beads.layers.set(1);beads.count=0;beads.frustumCulled=false;beads.raycast=()=>{};fx.add(beads);
  const stamp=new T.Object3D();
  const put=(p,pose)=>{
    if(p.node.parent!==pose.parent)pose.parent.add(p.node);
    p.node.position.copy(pose.pos);p.node.quaternion.copy(pose.quat);
  };
  const poseOf=o=>({parent:o.parent,pos:o.position.clone(),quat:o.quaternion.clone()});

  // Build all of them once. A piece is anything you can pick up on its own; loose
  // pieces (filters, lids, baskets, spoons) wait beside their brewer until a step seats them.
  for(const [kid,[x,spot,heading]] of Object.entries(SLOTS)){
    const z=spot-BACK;
    const station=group(fx,x,.92,z,'Kit_'+title(kid));
    station.rotation.y=heading;
    const root=group(station),parts=buildKit(root,kid,M);
    const rim=parts.cup?parts.outHeight/.77-.006:BRIMS[kid];
    const liquid=tank(parts.tank,parts.radius,parts.height,M,{profile:parts.profile,brim:parts.inlet.position.y-parts.tank.position.y});
    const second=tank(parts.second,parts.secondRadius,parts.secondHeight,M);
    const output=tank(parts.output,parts.outRadius,parts.outHeight,M,{coffee:true,brim:rim,
      profile:parts.outProfile&&(y=>Math.max(.021,parts.outProfile(y)))});
    // The siphon's lamp holds 42 ml of alcohol. Not a drink: nothing is poured from it or into it.
    const fuel=tank(parts.fuel,.0312,.024,M,{profile:lampWall,brim:.028,own:PURE.alcohol});
    if(fuel){fuel.fill=42;fuel.set(42);}
    const crema=cyl(parts.pot,foam,.027,.006,.074);crema.visible=false;
    crema.userData.liquid_kind='coffee';
    if(parts.perk)parts.perk.userData.liquid_kind='coffee';
    // Choreography written for the island faced the player from heading π: turn it with the kit.
    const turn=new T.Quaternion().setFromAxisAngle(UP,heading-Math.PI);
    const kit={id:kid,station,root,b:parts,liquid,second,output,fuel,crema,turn,pieces:[],pours:new Map(),rim,open:false};
    for(const s of parts.bodies){
      const node=parts[s.key],name='Kit_'+title(kid)+'_'+title(s.key);
      node.name=name;node.userData.part=name;nodes[name]=node;
      const r=parts.rest[s.key];
      const p={...s,name,kit:kid,node,seat:poseOf(node),rest:r?{parent:root,pos:V(r[0],r[1],r[2]),
        quat:new T.Quaternion().setFromEuler(new T.Euler(r[3]||0,r[4]||0,r[5]||0))}:null};
      kit.pieces.push(p);byName.set(name,p);
    }
    for(const p of kit.pieces){if(p.rest)put(p,p.rest);p.expect=p.rest||p.seat;}
    // Each liquid belongs to the nearest piece above it: emptied when that piece is replaced.
    for(const t of [liquid,second,output,fuel]){
      if(!t)continue;
      k.fx.drinks?.push(t);
      for(let o=t.group;o&&o!==root;o=o.parent){const p=byName.get(o.name);if(p){(p.tanks??=[]).push(t);break;}}
    }
    kit.original=[];
    root.traverse(o=>kit.original.push([o,o.parent,o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.visible]));
    kits.set(kid,kit);
  }
  const piece=key=>cur.pieces.find(p=>p.key===key);
  const inKit=(p)=>{for(let o=p.node.parent;o;o=o.parent)if(o===kits.get(p.kit).root)return true;return false;};

  function bead(at,r,stretch=1){
    if(beads.count>=100*k.fx.budget())return;
    stamp.position.copy(at);stamp.scale.set(r,r*stretch,r);stamp.updateMatrix();
    beads.setMatrixAt(beads.count++,stamp.matrix);beads.instanceMatrix.needsUpdate=true;
  }
  function drops(a,z,t,period,m=M.coffee,lanes=1){
    const start=a.getWorldPosition(V()),end=z.getWorldPosition(V());
    beads.material=m;
    for(let j=0;j<lanes;j++)for(let i=0;i<12;i++){
      const age=t%period+i*period;
      const u=age/Math.sqrt(Math.max(.002,2*(start.y-end.y)/9.81));if(u>=1)break;
      const p=start.clone().lerp(end,u*u);
      if(lanes>1){p.x+=.026*Math.cos(j*2.4);p.z+=.026*Math.sin(j*2.4);}
      bead(p,.002,1.55+u*1.3);
    }
  }
  const local=V(),dest=V(),q=new T.Quaternion(),still=new T.Quaternion(),yaw=new T.Quaternion();
  const temp=V(),end=V(),endQ=new T.Quaternion();
  // A borrowed object (kettle, dosing cup, a vessel tipped to pour) goes back where it was.
  function restore(a){
    if(!a)return;
    for(const s of a.saved.values()){
      s.parent.add(s.o);s.o.position.copy(s.p);s.o.quaternion.copy(s.q);
      a.moving.delete(s.o);
    }
    a.saved.clear();
  }
  // Up, across, then down: a piece goes into a cone, a jar or a neck through its mouth.
  function carry(out,from,to,peak,f){
    const h=smooth(f,.22,.7);
    out.lerpVectors(from,to,h);
    out.y=f<.5?T.MathUtils.lerp(from.y,peak,smooth(f,0,.34)):T.MathUtils.lerp(peak,to.y,smooth(f,.6,1));
    return h;
  }
  const h1=V(),h2=V(),front=V();
  // Temporary move. By default it rises by `lift` at least and crosses above things. With
  // via it follows a Bézier through two handles; via 'aisle' leaves the back counter over
  // the aisle and comes to the kit from its front. With out (a vector) it first slides by it.
  function move(a,o,pose,rotation,frac,lift=.08,via=null,out=null){
    let s=a.saved.get(o);
    if(!s){
      s={o,parent:o.parent,p:o.position.clone(),q:o.quaternion.clone(),
        start:o.getWorldPosition(V()),from:o.getWorldQuaternion(new T.Quaternion())};
      a.saved.set(o,s);a.moving.add(o);
      fx.attach(o);
    }
    let f=frac;
    if(via==='aisle'){
      front.set(0,0,-1).applyQuaternion(cur.turn);
      h1.copy(s.start);h1.y+=.38;h1.z+=.8;
      h2.copy(pose).addScaledVector(front,.45);h2.y+=.12;
      curve(o.position,s.start,h1,h2,pose,f);
    }else if(via)curve(o.position,s.start,via[0],via[1],pose,f);
    else{
      h1.copy(s.start);
      if(out){h1.addScaledVector(out,smooth(f,0,.38));f=clamp((f-.38)/.62);}
      carry(o.position,h1,pose,Math.max(h1.y+lift,pose.y),f);
    }
    o.quaternion.slerpQuaternions(s.from,rotation,smooth(f,.32,1));
  }
  // Permanent move of a piece to a new pose (its seat, or back to rest) along an arc.
  function glide(a,p,to,frac,lift=.12){
    let g=a.glides.get(p);
    if(!g){
      g={start:p.node.getWorldPosition(V()),from:p.node.getWorldQuaternion(new T.Quaternion()),to};
      a.glides.set(p,g);a.moving.add(p.node);
      fx.attach(p.node);
    }
    to.parent.updateWorldMatrix(true,false);
    end.copy(to.pos).applyMatrix4(to.parent.matrixWorld);
    to.parent.getWorldQuaternion(endQ).multiply(to.quat);
    const across=carry(p.node.position,g.start,end,Math.max(g.start.y,end.y)+lift,frac);
    p.node.quaternion.slerpQuaternions(g.from,endQ,across);
    if(frac>=1)land(a,p,to);
  }
  function land(a,p,to){
    put(p,to);p.expect=to;
    a.glides.delete(p);a.moving.delete(p.node);
  }
  // Runs once per key while frac rises from 0 to 1, then never again in this action.
  function phase(a,key,frac,run){
    if(a.phases.has(key)||frac<=0)return;
    run(Math.min(1,frac));
    if(frac>=1)a.phases.add(key);
  }
  // Handles for a trip that has to go around the refrigerator.
  const around=(from,to)=>cold.around(from,to).map(v=>v.clone());

  function settleKit(kit){
    // Whatever an action left half-way: seated pieces back on their seats, borrowed things back.
    for(const p of kit.pieces)if(inKit(p))put(p,p.expect);
  }
  function reset(r){
    cancel();
    if(cur){
      if(cur.b.heat)cur.b.heat.visible=false;
      if(cur.b.perk)cur.b.perk.visible=false;
    }
    grind.basket(null);beads.count=0;
    recipe=r;id=r?.kit||null;
    cur=id?kits.get(id):null;b=cur?.b||null;
    if(!cur){delete nodes.BrewStation;return;}
    nodes.BrewStation=cur.station;
    // The selected kit comes back whole and in order. The others keep whatever the
    // player did to them (moved, broken) until their own recipe is chosen.
    for(const [o,parent,p,q,s,v] of cur.original){
      if(o.parent!==parent)parent.add(o);
      o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);o.visible=v;
    }
    for(const p of cur.pieces)p.expect=p.rest||p.seat;
    primary=cur.liquid;secondary=cur.second;out=cur.output;
    primary.set(0);secondary?.set(0);out?.set(0);cur.fuel?.set(cur.fuel.fill);cur.crema.visible=cur.open=false;
    grind.basket(b.bed,b.bedRadius,b.depth);
  }
  function durationOf(name){
    if(b.drawer&&name==='paper')return 2.2;
    if(b.drawer&&name==='dose')return 2.9;
    if(id==='turkish'&&name==='dose')return 3.8;
    return id==='cold'&&name==='seal'?3.2:times[name];
  }
  function run(name,done,onClock){
    if(action||!times[name]||!cur)return;
    if(name!=='open'&&name!=='close')sound.click();
    restock();
    action={name,kit:id,t:0,duration:durationOf(name),done,onClock,saved:new Map(),glides:new Map(),
      moving:new Set(),phases:new Set(),touched:new Set(),had:primary.ml,up:secondary?.ml,
      below:out?.ml||0,was:mixture(out?.mix)};
    if(name==='dose'&&id!=='turkish')grind.transfer('BrewBed',true);
    if(name==='mill')sound.grinder(true);
    if(name==='chill')cold.door.rotation.y=0;
  }
  // The coffee that has run through, on top of whatever the player had poured into the server.
  function collect(a,ml){
    if(a.below>.5){copyMix(out.mix,a.was);stirIn(out.mix,a.below,PURE.coffee,ml);}
    out.set(a.below+ml);
  }
  // Completed: what the action moved for good (the flipped pot, the lifted cloth) stays so.
  // Cancelled: everything goes back to where it was before the action.
  function wrapUp(a,completed){
    restore(a);
    for(const [p,g] of [...a.glides])land(a,p,g.to);
    const own=kits.get(a.kit).b;if(own.drawer)own.upper.position.z=0;
    if(completed)for(const p of a.touched)if(inKit(p))p.expect=poseOf(p.node);
  }
  function cancel(){
    const a=action;if(!a)return;
    action=null;wrapUp(a,false);
    if(a.name==='mill')sound.grinder(false);
    settleKit(kits.get(a.kit));
  }
  function update(dt){
    for(const kit of kits.values())for(const t of [kit.liquid,kit.second,kit.output,kit.fuel])if(t){t.level();t.tick(dt);}
    beads.count=0;if(!action)return;
    const a=action,{name,duration}=a,kit=cur,{turn}=kit;
    a.t=Math.min(duration,a.t+dt);
    const t=a.t,u=t/duration,f=smooth(u),lift=smooth(u,0,.21)-smooth(u,.77,1),fill=clamp((u-.25)/.51);
    const bed=2*recipe.grams,drained=Math.max(0,a.had-bed);   // the grounds keep twice their weight
    if(['steep','slow','settle','chill','perk','gravity','shower'].includes(name))a.onClock(u);
    // The basket slides out to take its paper and its dose, then back under the water.
    const drawer=!!b.drawer&&(name==='paper'||name==='dose');
    if(drawer)b.upper.position.z=b.drawer*(smooth(u,0,.17)-smooth(u,.85,1));
    if(name==='mill'){
      b.crank.rotation.y=-t*11;
      if(u===1)sound.grinder(false);
    }
    if(name==='seal'&&id==='cold'){
      // Stir with the long spoon, put it back beside the jar, then close the lid.
      const spoon=piece('spoon'),lid=piece('cap');
      const inJar={parent:b.pot,pos:V(0,.085,0),quat:still};
      phase(a,'in',smooth(u,0,.18),fr=>glide(a,spoon,inJar,fr,.16));
      if(u>.18&&u<.5)spoon.node.position.set(.021*Math.sin(t*15),.085,.021*Math.cos(t*15));
      phase(a,'out',smooth(u,.5,.68),fr=>glide(a,spoon,spoon.rest,fr,.16));
      phase(a,'cap',smooth(u,.68,1),fr=>glide(a,lid,lid.seat,fr,.12));
    }else if(name==='paper'&&id==='nel'){
      // The ring and handle go over the server first, then the sock onto the ring.
      const ring=piece('upper'),sock=piece('paper');
      if(ring.expect!==ring.seat)phase(a,'ring',smooth(u,0,.5),fr=>glide(a,ring,ring.seat,fr,.1));
      phase(a,'seat',smooth(u,.5,1),fr=>glide(a,sock,sock.seat,fr,.14));
    }else if(name==='paper'||name==='basket'||name==='seal'||name==='press'){
      const p=piece(name==='paper'?'paper':name==='basket'?'upper':name==='press'?'press':'cap');
      if(p?.rest)phase(a,'seat',drawer?smooth(u,.1,.84):f,fr=>glide(a,p,p.seat,fr,name==='basket'&&id==='siphon'?.2:.12));
    }
    if(name==='dose'){
      if(id==='turkish'){
        // The ground coffee leaves through the mill's foot, held over the mouth of the cezve.
        dest.copy(b.inlet.getWorldPosition(temp));dest.y+=.056;
        q.setFromEuler(new T.Euler(0,0,.7)).premultiply(turn);
        // Tip the mill, take it away, then stir.
        move(a,b.mill,dest,q,smooth(u,0,.17)-smooth(u,.6,.79),.2);
        if(u>.19&&u<.58){
          beads.material=M.coffee;
          for(let i=0;i<54;i++)bead(b.inlet.getWorldPosition(V()).add(V(.008*Math.sin(i*8),.05-.081*((t*4+i/54)%1)**2,.008*Math.cos(i*13))),.001);
        }
        primary.set(a.had,.99*clamp((u-.2)/.4));
        const spoon=piece('spoon');
        if(u>.79&&u<1){
          const w=smooth(u,.79,.84)-smooth(u,.94,1),o=spoon.node;
          o.position.lerpVectors(spoon.seat.pos,temp.set(.012*Math.sin(25*t),.018,.012*Math.cos(25*t)),w);
          o.quaternion.copy(spoon.seat.quat).slerp(still,w);
        }else if(u===1)put(spoon,spoon.expect);
      }else{
        const cup=nodes.DosingCup;
        dest.copy(b.bed.getWorldPosition(temp));dest.y+=b.depth+.132;
        dest.add(local.set(-.051,0,0).applyQuaternion(turn));
        q.setFromEuler(new T.Euler(0,0,-2)).premultiply(turn);
        move(a,cup,dest,q,lift,.08,'aisle');
        if(u>.22&&!a.released){grind.transfer('BrewBed');a.released=true;}
        if(id==='cowboy')primary.set(a.had,fill);
        if(id==='siphon')secondary.set(a.up,fill);
      }
    }
    if(name==='boil'||name==='simmer'||name==='foam'||name==='perk'||name==='rise'){
      b.heat.visible=true;
      if(name==='simmer')b.heat.scale.setScalar(1-.15*f);
      const top=primary.surface.getWorldPosition(V());
      if(name==='boil'&&id==='cowboy'){
        beads.material=M.rim;
        for(let i=0;i<64*f;i++){
          const age=(t*1.6+i*.27)%1;
          bead(top.clone().add(V(.059*Math.sin(i*37),-.009+.011*age,.038*Math.cos(i*12))),.0004+.004*age);
        }
      }
      if(name==='foam'){
        // The foam climbs from the coffee to the neck, as wide as the cezve at each height.
        primary.set(a.had,1);
        const from=primary.surface.position.y,height=T.MathUtils.lerp(from,.068,f);
        kit.crema.visible=u>.16;kit.crema.position.set(0,b.tank.position.y+(from+height)/2,0);
        kit.crema.scale.set(Math.min(b.profile(from),b.profile(height))/.0275,Math.max(.4,(height-from)/.006),Math.min(b.profile(from),b.profile(height))/.0275);
      }
      if(name==='perk'){
        b.perk.visible=true;b.perk.position.y=.169+.014*Math.sin(t*11);
        primary.set(a.had,f);beads.material=M.coffee;
        for(let i=0;i<18;i++)bead(b.perk.getWorldPosition(V()).add(V(.009*Math.sin(i),.018*Math.sin(3.14*((i/18+t*4)%1)),.009*Math.cos(i))),.0018);
      }
      if(name==='rise'){
        const risen=Math.max(0,a.had-25)*f;
        primary.set(a.had-risen);secondary.set(risen);
        beads.material=M.water;
        for(let i=0;i<20;i++)bead(b.pot.localToWorld(V(0,.131+.144*((i/20+t)%1),0)),.005,1.7);
      }
      if(!recipe.cold&&u>.22)steam.mist((name==='rise'?secondary.surface:b.inlet).getWorldPosition(temp),dt,1.4);
    }
    if(name==='stir'){
      // The spoon leaves its place, stirs, and goes back to it.
      const spoon=piece('spoon'),o=spoon.node,seat=spoon.expect;
      const w=smooth(u,0,.12)-smooth(u,.88,1);
      temp.set(.031*Math.cos(t*11),(id==='siphon'?.269:.021)+.14*(1-lift),.031*Math.sin(t*11));
      o.position.lerpVectors(seat.pos,temp,w);
      o.quaternion.copy(seat.quat).slerp(still,w);o.rotateZ(.21*Math.sin(t*11)*w);
      if(u===1)put(spoon,seat);
    }
    if(name==='settle'){
      b.heat.visible=false;
      const top=primary.surface.getWorldPosition(V());beads.material=M.coffee;
      for(let i=0;i<72;i++)bead(top.clone().add(V(.054*Math.cos(i),-.075*f*(.9+.1*Math.sin(i)),.043*Math.sin(i))),.0016);
      steam.mist(top,dt,1);
    }
    if(name==='skim'){
      // Lift the foam into the demitasse with the spoon, then return the spoon to the cezve.
      const spoon=piece('spoon'),o=spoon.node;
      if(u<.72){
        const g=smooth(u,0,.72);
        const src=primary.surface.getWorldPosition(V()),to=b.output.getWorldPosition(V());
        to.y+=.064;   // over the rim of the demitasse
        src.lerp(to,g);src.y+=.042*Math.sin(g*Math.PI);
        // Out of the neck upright first, then tilted to carry the foam.
        const w=smooth(u,0,.12);
        o.position.lerpVectors(spoon.seat.pos,b.pot.worldToLocal(src),w);
        o.quaternion.copy(spoon.seat.quat).slerp(still,w);o.rotateZ(1.02*smooth(u,.1,.22));
        kit.crema.position.copy(o.position);kit.crema.scale.setScalar(.5);
      }else{
        if(!a.skimmed){a.skimmed=true;kit.crema.visible=false;out.set(6,.6);}
        // Down the narrow neck upright, then it leans again.
        const upright={parent:b.pot,pos:V(0,.018,0),quat:still};
        phase(a,'back',smooth(u,.72,.93),fr=>glide(a,spoon,upright,fr,.07));
        phase(a,'lean',smooth(u,.93,1),fr=>glide(a,spoon,spoon.seat,fr,0));
      }
    }
    if(name==='chill'){
      const travel=smooth(u,.12,.31)-smooth(u,.71,.9);
      cold.door.rotation.y=1.56*(smooth(u,0,.12)-smooth(u,.31,.42)+smooth(u,.6,.71)-smooth(u,.9,1));
      if(!a.via){
        // Wide around the open door first, then straight in, over the shelf.
        const from=b.pot.getWorldPosition(V());
        a.via=[V(.75,from.y+.2,from.z),V(1,cold.approach.y,cold.destination.z)];
      }
      move(a,b.pot,cold.destination,still,travel,0,a.via);
      primary.set(a.had,Math.max(primary.brew,.91+.09*f));
    }
    if(name==='flip'){
      b.heat.visible=false;
      b.pot.position.z=.184*Math.sin(Math.PI*f);
      b.pot.rotation.z=Math.PI*f;
      b.pot.position.y=.027+.269*f+.157*Math.sin(Math.PI*f);
      a.touched.add(piece('pot'));
    }
    if(name==='gravity'){
      primary.set(a.had*(1-f));secondary.set(drained*f,1);
    }
    if(name==='vacuum'){
      b.heat.visible=false;
      primary.set(a.had+Math.max(0,a.up-bed)*f,1);secondary.set(a.up*(1-f),1);
      beads.material=M.coffee;
      for(let i=0;i<16;i++)bead(b.pot.localToWorld(V(0,.255-.116*((i/16+t*2)%1),0)),.004,1.3);
    }
    if(name==='valve')b.lever.rotation.y=f*1.57;
    if(name==='slow'||name==='drain'||name==='shower'||name==='steep'){
      const slow=name==='slow',shower=name==='shower';
      if(name==='steep'){steam.mist(primary.surface.getWorldPosition(temp),dt,.75);}
      else{
        if(id==='switch')b.lever.rotation.z=f*1.13;
        if(id==='phin'){const lid=piece('cap');phase(a,'cap',smooth(u,0,.14),fr=>glide(a,lid,lid.seat,fr,.08));}
        if(slow)drops(b.valve,b.bed,t,.34,M.water);
        if(shower&&u<.89){
          b.shower??=group(b.pot,0,.301);
          drops(b.shower,b.bed,t,.023,M.water,8);
          steam.mist(b.bed.getWorldPosition(temp),dt,.9);
        }
        if(u>.055&&u<.98)drops(b.outlet,out.surface,t,slow?.24:id==='phin'?.104:.021);
        primary.set(a.had*(1-f),slow||shower?0:Math.max(primary.brew,.97*smooth(u,0,.2)));collect(a,drained*smooth(u,.065,.99));
      }
    }
    if(name==='open'){
      // Before straining: the glass of ice comes round from the fridge to stand beside the kit,
      // the jar loses its lid and the strainer goes over the glass, the Kyoto flask slides out.
      const cup=cold.unit.cup,xyz=b.main.localToWorld(V(.207,0,0));
      if(!a.glass){fx.attach(cup);a.moving.add(cup);a.glass={from:cup.position.clone(),turn:cup.quaternion.clone(),via:around(cup.position,xyz)};}
      curve(cup.position,a.glass.from,a.glass.via[0],a.glass.via[1],xyz,smooth(u,0,.72));
      cup.quaternion.copy(a.glass.turn).slerp(still,smooth(u,0,.4));
      if(id==='cold'){
        const lid=piece('cap'),sieve=piece('strainer');
        if(lid.expect!==lid.rest)phase(a,'lid',smooth(u,.1,.56),fr=>glide(a,lid,lid.rest,fr,.08));
        if(sieve.expect!==sieve.seat)phase(a,'sieve',smooth(u,.6,1),fr=>glide(a,sieve,sieve.seat,fr,.06));
      }else if(id==='kyoto'){
        const flask=piece('collector');
        flask.node.position.copy(flask.seat.pos).addScaledVector(OUT,smooth(u,.3,1));
      }
    }
    if(name==='close'){const sieve=piece('strainer');phase(a,'back',f,fr=>glide(a,sieve,sieve.rest,fr,.06));}
    if(u===1){
      action=null;wrapUp(a,true);a.done();
    }
  }
  // Physics bodies for every piece of every kit: label, material, kg. All can be pushed
  // when they stand free (physics.js leaves anything mounted on another piece alone).
  function bodies(){
    return [...byName.values()].map(p=>({name:p.name,label:p.label,mat:p.mat,mass:p.mass,push:true,
      lay:p.key==='spoon',loose:p.key==='lamp',kit:p.kit}));
  }
  // Where a piece of the current kit belongs now: its parent and pose there.
  function expected(name){return byName.get(name)?.expect;}
  // Put a piece back where it belongs, whole: empty again if it was replaced.
  function home(name,{empty=false}={}){
    const p=byName.get(name);if(!p)return;
    put(p,p.expect);
    p.node.visible=true;
    p.node.traverse(o=>{if(o.name==='Kit_Shadow')o.visible=true;});
    // Whole again, with what the recipe had already put in it; the other kits' come back empty.
    if(empty)for(const t of p.tanks||[])t.set(t.fill??(p.kit===id?t.kept:0));
  }

  /* ---- Pouring, by hand (kitchen/pouring.js) ------------------------------- */
  // What was spilled between steps comes back; with a name, only what that piece holds.
  function restock(name,ml){
    if(name){const t=holder(name);if(t)t.set(Math.max(t.ml,ml??t.kept));return;}
    for(const t of [primary,secondary,out])if(t&&t.ml<t.kept)t.set(t.kept);
    if(cur.fuel)cur.fuel.set(cur.fuel.fill);
  }
  const worldUp=V();
  const upright=o=>worldUp.set(0,1,0).transformDirection(o.matrixWorld).y>0;
  // The tank a piece pours from.
  function holder(name){
    const p=byName.get(name),kit=p&&kits.get(p.kit);if(!kit)return null;
    if(p.key==='pot'&&SERVERS.has(p.kit))return covered(kit)?null:kit.output;
    // The stands and the machines are only held like a jug when there is something in them.
    if(p.key==='pot'&&['siphon','electric','kyoto'].includes(p.kit))return kit.liquid.ml>1&&!covered(kit)?kit.liquid:null;
    if(p.key==='upper'&&p.kit==='siphon')return kit.second;
    if(p.key==='pot'&&kit.b.lip){
      if(p.kit==='napoletana'){kit.b.second.updateWorldMatrix(true,false);return upright(kit.b.second)?kit.second:null;}
      if(p.kit==='cold'&&kit.pieces.find(q=>q.key==='cap').expect!==kit.pieces.find(q=>q.key==='cap').rest)return null;
      return kit.liquid;
    }
    return ['collector','cup','carafe'].includes(p.key)?kit.output:null;
  }
  const SERVERS=new Set(['nel','switch','phin']);
  const seated=p=>p.node.visible&&p.node.parent===p.seat.parent&&p.node.position.distanceToSquared(p.seat.pos)<4e-4;
  const covered=kit=>!!OVER[kit.id]&&kit.pieces.some(p=>OVER[kit.id].includes(p.key)&&seated(p));
  // Where those without a spout pour from: how far out and how high, from the floor of what they hold.
  const EDGE={turkish:[.03],carafe:[.06],nel:[.0585],switch:[.0585],phin:[.042],
    siphon:[.023,.147],electric:[.049,.11],kyoto:[.063,.171],chamber:[.057,.151]};
  const rims=new Map();
  function source(name){
    const t=holder(name);if(!t)return null;
    const p=byName.get(name),kit=kits.get(p.kit),q=kit.b;
    const own=p.key==='collector'||p.key==='pot'&&q.lip&&p.kit!=='kyoto';
    let lip=own?q.lip:rims.get(name);
    if(!lip){
      // Across from the handle.
      const [x,y=kit.rim]=EDGE[p.key==='carafe'?'carafe':p.key==='upper'?'chamber':p.kit]??[.0446];
      lip=group(t.group,-x,y);
      rims.set(name,lip);
    }
    return {ml:()=>t.ml,take:(ml,r)=>t.take(ml,r),volume:()=>t.ml*1e-6,kind:()=>kindOf(t.mix),mix:()=>t.mix,
      lip,frame:t.group,floor:0,spouted:p.kit==='percolator'||p.kit==='napoletana',cold:p.kit==='cold'||p.kit==='kyoto',col:()=>t.inside};
  }
  const cupOf=kit=>{
    const p=kit.pieces.find(q=>q.key==='cup'),t=kit.output;
    return {name:p.name,body:p.node,tank:t,radius:kit.id==='turkish'?.027:.042,gap:.05,depth:kit.rim,jet:{at:t.surface},ml:()=>t.ml,
      mouth:out=>t.group.localToWorld(out.set(0,kit.rim,0)),
      add:(ml,kind,mix=PURE[kind])=>t.add(ml,mix)};
  };
  const cups=[...kits.values()].filter(kit=>kit.b.cup).map(kit=>kit.cupIn=cupOf(kit));
  // The rest of what stands open in the kits: pots, jars, servers, reservoirs. What a player pours
  // there is not part of the recipe (`kept`), so it does not come back once it is gone.
  function openTank(kit,key,t,radius,mouth,open){
    const p=kit.pieces.find(q=>q.key===key);
    return {name:p.name,body:p.node,tank:t,radius,gap:.055,depth:t.inside.top,full:t.full,jet:{at:t.surface},ml:()=>t.ml,mouth,open,
      add(ml,kind,mix=PURE[kind]){const kept=t.kept,taken=t.add(ml,mix);t.kept=kept;return taken;}};
  }
  const others=[...kits.values()].flatMap(kit=>{
    const {id:kid,b:q}=kit,list=[],clear=()=>!covered(kit),part=key=>kit.pieces.find(p=>p.key===key);
    const rim=y=>out=>kit.output.group.localToWorld(out.set(0,y,0)),inlet=out=>q.inlet.getWorldPosition(out);
    if(kid==='switch')list.push(openTank(kit,'upper',kit.liquid,INTO[kid][1],inlet,()=>covered(kit)));
    else if(!SERVERS.has(kid))list.push(openTank(kit,'pot',kit.liquid,INTO[kid][1],inlet,clear));
    if(SERVERS.has(kid))list.push(openTank(kit,'pot',kit.output,q.outProfile(kit.rim),rim(kit.rim+.005),clear));
    // The carafe under its basket and the flask in its tower are covered until they are taken out.
    if(kid==='electric')list.push(openTank(kit,'carafe',kit.output,.056,rim(kit.rim+.005),()=>!seated(part('carafe'))));
    if(kid==='kyoto')list.push(openTank(kit,'collector',kit.output,.021,rim(kit.rim),()=>!seated(part('collector'))));
    if(kid==='siphon')list.push(openTank(kit,'upper',kit.second,.055,out=>kit.second.group.localToWorld(out.set(0,.151,0)),()=>true));
    return list;
  });
  const glass=(gap,temp)=>({name:'IceGlass',body:cold.unit.cup,radius:.037,gap,depth:.11,jet:{at:cold.unit.lid,cold:true},
    ml:()=>cold.unit.stats().ml,mouth:out=>cold.unit.cup.localToWorld(out.set(0,.126,0)),
    add:(ml,kind,mix)=>cold.unit.add(ml,kind,kind==='water'?4:temp,mix),rinse:cold.unit.rinse});
  const anyGlass=glass(.06,8);
  // A step the player does by pouring: from what, into what, how much. Null for the others.
  // `secs`: only for what is poured with more care than the pace of pouring.js.
  function pour(name){
    if(!cur)return null;
    const kit=cur,done=kit.pours.get(name);if(done)return done;
    const W=recipe.water;let s=null;
    if(['water','thread','bloom','chilled'].includes(name)){
      const [label,radius,gap=.075]=INTO[id],t=kit.liquid,grounds=['switch','nel','phin','cold'].includes(id);
      const hot=name!=='chilled'&&['switch','phin','nel'].includes(id);
      kit.waterIn??={name:'BrewStation',body:b.main,tank:t,radius,gap,depth:kit.b.inlet.position.y-kit.b.tank.position.y,
        jet:{at:t.surface,cold:!hot},ml:()=>t.ml,mouth:out=>kit.b.inlet.getWorldPosition(out),
        // The grounds are waiting there: the water turns to coffee under the jet.
        add(ml){if(grounds)t.steep=.97;return t.add(ml,PURE.water);}};
      s={source:name==='chilled'?'IceGlass':'Kettle',target:'BrewStation',into:kit.waterIn,label,
        goal:name==='bloom'?Math.round(W*.04)*5:W,visual:id==='nel'?.6:1,secs:id==='nel'&&name==='thread'?2.9:undefined};
    }else if(name==='serve')s={source:kit.pieces.find(p=>p.key==='pot').name,target:kit.cupIn.name,into:kit.cupIn,
      label:id==='turkish'?'Demitasse':'Enamel mug',goal:SERVE[id],secs:id==='cowboy'?2.6:undefined};
    else if(name==='strain')s={source:kit.pieces.find(p=>p.key===(id==='kyoto'?'collector':'pot')).name,target:'IceGlass',
      into:glass(id==='cold'?.112:.08,id==='cold'?4:16),over:id==='cold'?[b.strainer]:[],label:'Glass of ice',goal:SERVE[id]};
    if(!s)return null;
    s.unit='ml';s.action=name;kit.pours.set(name,s);return s;
  }
  // Just before the vessel is picked up, and once the pour is done.
  function ready(name,done){
    if((name==='serve'||name==='strain')&&b.heat)b.heat.visible=false;
    restock();
    const s=pour(name);s.amount=s.source==='Kettle'?null:s.source==='IceGlass'?cold.unit.stats().ml:holder(s.source)?.ml??(id==='cold'?primary.ml:null);
    if(name==='strain')run('open',done);else done();
  }
  function after(name,done){if(name==='strain'&&id==='cold')run('close',done);else done();}
  return {reset,run,update,cancel,bodies,expected,home,restock,source,pour,ready,finish:after,cups:()=>cups,iceGlass:()=>anyGlass,
    vessels:()=>others,tanks:name=>byName.get(name)?.tanks||null,
    // The Kyoto flask goes in and out of its tower from the front.
    approach:name=>name==='Kit_Kyoto_Collector'?OUT:null,
    piece:name=>byName.get(name),
    // The siphon's lamp for fire.js: lit while `flame` is visible.
    lamp:()=>{const s=kits.get('siphon');return {flame:s.b.heat,tank:s.fuel};},
    pieces:kid=>kits.get(kid)?.pieces||[],
    animating:node=>!!action?.moving.has(node),
    get kit(){return b;},get id(){return id;},get stage(){return action?.name;},get progress(){return action?action.t/action.duration:null;},
    get station(){return cur?.station||null;}};
}

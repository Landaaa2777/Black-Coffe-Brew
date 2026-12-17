import * as T from 'three';
import {V,clamp,smooth,group,cyl,ring,finish,drink,mesh} from './wares.js';
import {buildKit} from './kit.js';

function tank(p,r,h,M,coffee=false,profile=null){
  if(!p)return;
  const mat=drink();
  const column=mesh(p,new T.CylinderGeometry(r,r,1,48,profile?20:1),mat);
  const coords=column.geometry.attributes.position,rest=profile?coords.clone():null;
  const meniscus=ring(p,M.rim,r,.00082,.001);
  const surface=group(p);
  column.renderOrder=2;
  function fill(f,brew=coffee?1:0){
    column.visible=meniscus.visible=f>.002;
    const height=Math.max(.0001,h*f);
    column.scale.y=height;column.position.y=.5*height;
    if(profile){
      for(let i=0;i<coords.count;i++){
        const scale=profile(height*(rest.getY(i)+.5))/r;
        coords.setXYZ(i,rest.getX(i)*scale,rest.getY(i),rest.getZ(i)*scale);
      }
      coords.needsUpdate=true;
      meniscus.scale.setScalar(profile(height)/r);
    }
    meniscus.position.y=surface.position.y=height;
    mat.uniforms.strength.value=brew;
  }
  fill(0);return {fill,surface};
}

const times={boil:3.7,simmer:.9,dose:2.18,stir:2.4,settle:4.2,serve:4.6,chilled:4.2,seal:1.37,
  chill:7,strain:5,mill:3.1,water:4,foam:3.2,skim:1.8,paper:1.1,steep:3.4,drain:4.3,bloom:2.7,
  thread:5.2,basket:1.15,perk:5.6,shower:6,rise:4.4,vacuum:4,flip:2.1,gravity:4.2,press:1.3,valve:.94,slow:8};

export function createLab(k,fx,M,cold,sound){
  const {nodes}=k;
  const station=nodes.BrewStation=group(fx,0,.92,.449,'BrewStation');
  station.rotation.y=Math.PI;
  const tools=new Map();
  let b,current,id,action,recipe,primary,secondary,out;
  const {pour,steam,grind}=k.fx;
  const nozzle=nodes.LabSpout=group(fx);
  const foam=finish(0xb77b46,0,.47);
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,8,6),M.coffee,100);
  beads.layers.set(1);beads.count=0;beads.frustumCulled=false;beads.raycast=()=>{};fx.add(beads);
  const stamp=new T.Object3D();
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
  const local=V(),dest=V(),q=new T.Quaternion(),original=new T.Quaternion();
  const temp=V();
  function jet(a,from,target,kind,flow=1,chilled=false){
    if(a.streaming)return;
    a.streaming=true;
    if(from!=='anc_pour_spout'){
      from.getWorldPosition(nozzle.position);
      nozzle.rotation.x=Math.PI/2;
    }
    pour.start({from:typeof from==='string'?from:'LabSpout',at:target,kind,flow,cold:chilled});
    sound.pour(true,kind);
  }
  function stop(a){
    if(!a.streaming)return;
    pour.stop();sound.pour(false);a.streaming=false;
  }
  function restore(a){
    if(a?.saved){
      const {o,p,q,parent}=a.saved;
      parent.add(o);o.position.copy(p);o.quaternion.copy(q);a.saved=null;
    }
  }
  function move(a,o,pose,rotation,frac,lift=.08){
    if(!a.saved){
      a.saved={o,parent:o.parent,p:o.position.clone(),q:o.quaternion.clone(),
        start:o.getWorldPosition(V()),from:o.getWorldQuaternion(new T.Quaternion())};
      fx.attach(o);
    }
    o.position.lerpVectors(a.saved.start,pose,frac);o.position.y+=lift*Math.sin(frac*Math.PI);
    o.quaternion.slerpQuaternions(a.saved.from,rotation,frac);
  }
  let ice=0,iceClock=0;        // cubes still to fall into the glass (preset)
  function reset(r){
    restore(action);ice=0;
    if(current)current.visible=false;
    grind.basket(null);beads.count=0;action=current=b=null;
    station.visible=!!r.kit;
    recipe=r;id=r.kit;
    if(!id)return;
    // Cache geometry per method. Only one setup is attached to the raycast tree.
    station.clear();
    if(!tools.has(id)){
      const kit=group(station),parts=buildKit(kit,id,M);
      const liquid=tank(parts.tank,parts.radius,parts.height,M,false,parts.profile);
      const second=tank(parts.second,parts.secondRadius,parts.secondHeight,M);
      const output=tank(parts.output,parts.outRadius,parts.outHeight,M,true,parts.outProfile);
      const crema=cyl(parts.pot,foam,.027,.006,.074);crema.visible=false;
      const original=[];
      kit.traverse(o=>original.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.visible]));
      tools.set(id,{kit,parts,liquid,second,output,original,crema});
    }
    const kit=tools.get(id);current=kit.kit;station.add(current);b=kit.parts;
    for(const [o,p,q,s,v] of kit.original){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);o.visible=v;}
    current.visible=true;
    primary=kit.liquid;secondary=kit.second;out=kit.output;
    primary.fill(0);secondary?.fill(0);out?.fill(0);
    grind.basket(b.bed,b.bedRadius,b.depth);
    if(id==='turkish')b.spoon.position.y=.016;
  }
  // A rig has done every step but the last: leave the kit as those steps would have.
  function preset(grams){
    if(!b)return;
    const show=(...parts)=>{for(const p of parts)if(b[p])b[p].visible=true;};
    if(['switch','nel','electric','siphon','phin','kyoto','cold'].includes(id))grind.fill('BrewBed',grams);
    if(id==='switch'||id==='nel'){show('paper');primary.fill(.966,.97);}
    if(id==='electric'){show('paper');primary.fill(.966);}
    if(id==='phin'){show('upper','press');primary.fill(.966,.97);}
    if(id==='siphon'){show('upper','heat');primary.fill(.106);secondary.fill(.92,1);}
    if(id==='cowboy')primary.fill(.91,1);
    if(id==='turkish'){primary.fill(.93,1);out.fill(.12,.6);}
    if(id==='percolator'){show('upper','cap');primary.fill(.966,1);}
    if(id==='napoletana'){
      show('upper','cap');secondary.fill(1,1);
      b.pot.rotation.z=Math.PI;b.pot.position.y=.296;      // turned over, as after the flip
    }
    if(id==='kyoto'){show('paper');b.lever.rotation.y=1.57;out.fill(1);ice=5;}
    if(id==='cold'){show('cap');primary.fill(.966,1);ice=5;}
  }
  function run(name,done,onClock){
    if(action||!times[name])return;
    sound.click();
    action={name,t:0,duration:times[name],done,onClock};
    if(name==='dose'&&id!=='turkish')grind.transfer('BrewBed',true);
    if(name==='mill')sound.grinder(true);
    if(name==='chill')cold.door.rotation.y=0;
  }
  function update(dt){
    if(ice&&(iceClock+=dt)>.15){iceClock=0;ice--;cold.unit.drop();}
    beads.count=0;if(!action)return;
    const a=action,{name,duration}=a;
    a.t=Math.min(duration,a.t+dt);
    const t=a.t,u=t/duration,f=smooth(u),lift=smooth(u,0,.21)-smooth(u,.77,1),fill=clamp((u-.25)/.51);
    const kit=tools.get(id);
    if(['steep','slow','settle','chill','perk','gravity','shower'].includes(name))a.onClock(u);
    if(name==='mill'){
      b.crank.rotation.y=-t*11;
      if(u===1)sound.grinder(false);
    }
    if(name==='paper'||name==='basket'||name==='seal'||name==='press'){
      const o=name==='paper'?b.paper:name==='basket'?b.upper:name==='press'?b.press:b.cap;
      o.visible=true;
      if(a.y===undefined)a.y=o.position.y;
      o.position.y=a.y+.106*(1-f);
      if(name==='seal'&&id==='cold'){
        b.spoon.visible=u<.54;b.spoon.position.x=.021*Math.sin(t*15);b.spoon.position.z=.021*Math.cos(t*15);
        b.spoon.position.y=.085+.123*smooth(u,.32,.54);
      }
    }
    if(name==='dose'){
      if(id==='turkish'){
        dest.copy(b.inlet.getWorldPosition(temp));dest.y+=.075;
        q.setFromEuler(new T.Euler(0,0,2.43));dest.x+=.095;
        move(a,b.mill,dest,q,lift);
        if(u>.25&&u<.74){
          beads.material=M.coffee;
          for(let i=0;i<54;i++)bead(b.inlet.getWorldPosition(V()).add(V(.008*Math.sin(i*8),.063-.094*((t*4+i/54)%1)**2,.008*Math.cos(i*13))),.001);
        }
        primary.fill(.61,.99*fill);
        b.spoon.visible=u>.74&&u<1;
        b.spoon.position.x=.014*Math.sin(25*t);
      }else{
        const cup=nodes.DosingCup;
        dest.copy(b.bed.getWorldPosition(temp));dest.y+=b.depth+.132;
        dest.x-=.051;
        q.setFromEuler(new T.Euler(0,0,-2));
        move(a,cup,dest,q,lift);
        if(u>.22&&!a.released){grind.transfer('BrewBed');a.released=true;}
        if(id==='cowboy')primary.fill(.91,fill);
        if(id==='siphon')secondary.fill(.92,fill);
      }
    }
    if(['water','thread','bloom','chilled'].includes(name)){
      const chilled=name==='chilled',isHot=!chilled&&['switch','phin','nel'].includes(id);
      const obj=chilled?cold.unit.cup:nodes.Kettle;
      if(!a.lip)a.lip=obj.worldToLocal((chilled?cold.unit.tip:nodes.anc_pour_spout).getWorldPosition(V()));
      const angle=Math.atan2(a.lip.x,a.lip.z);
      q.setFromEuler(new T.Euler(chilled?1.64:.74,Math.PI/2-angle,0,'YXZ'));
      dest.copy(b.inlet.getWorldPosition(temp));dest.y+=id==='nel'?.048:.093;
      dest.sub(local.copy(a.lip).multiply(obj.scale).applyQuaternion(q));
      move(a,obj,dest,q,lift,.182);
      if(u>.22&&u<.76)jet(a,chilled?cold.unit.tip:'anc_pour_spout',primary.surface,'water',id==='nel'?.41:1.44,!isHot);
      else stop(a);
      const start=name==='thread'||(id==='phin'&&name==='water')?.2:0;
      const full=name==='bloom'?.2:id==='turkish'?.61:.966;
      primary.fill(start+(full-start)*fill,['switch','nel','phin','cold'].includes(id)?.91:0);
      if(chilled)cold.unit.drain(recipe.water*Math.max(0,fill-(a.drained||0)));
      a.drained=fill;
    }
    if(name==='boil'||name==='simmer'||name==='foam'||name==='perk'||name==='rise'){
      b.heat.visible=true;
      if(name==='simmer')b.heat.scale.setScalar(1-.15*f);
      const top=primary.surface.getWorldPosition(V());
      if(name==='boil'&&id==='cowboy'){
        primary.fill(.91);
        beads.material=M.rim;
        for(let i=0;i<64*f;i++){
          const age=(t*1.6+i*.27)%1;
          bead(top.clone().add(V(.059*Math.sin(i*37),-.009+.011*age,.038*Math.cos(i*12))),.0004+.004*age);
        }
      }
      if(name==='foam'){
        primary.fill(.61+.32*f,1);
        kit.crema.visible=u>.33;kit.crema.position.y=.006+.072*(.61+.32*f);
        kit.crema.scale.y=.4+f;
      }
      if(name==='perk'){
        b.perk.visible=true;b.perk.position.y=.169+.014*Math.sin(t*11);
        primary.fill(.966,f);beads.material=M.coffee;
        for(let i=0;i<18;i++)bead(b.perk.getWorldPosition(V()).add(V(.009*Math.sin(i),.018*Math.sin(3.14*((i/18+t*4)%1)),.009*Math.cos(i))),.0018);
      }
      if(name==='rise'){
        primary.fill(.966-.86*f);secondary.fill(.92*f);
        beads.material=M.water;
        for(let i=0;i<20;i++)bead(b.pot.localToWorld(V(0,.131+.144*((i/20+t)%1),0)),.005,1.7);
      }
      if(!recipe.cold&&u>.22)steam.mist((name==='rise'?secondary.surface:b.inlet).getWorldPosition(temp),dt,1.4);
    }
    if(name==='stir'){
      const o=b.spoon;o.visible=u<1;o.position.x=.031*Math.cos(t*11);o.position.z=.031*Math.sin(t*11);
      o.rotation.z=.21*Math.sin(t*11);o.position.y=(id==='siphon'?.269:.021)+.14*(1-lift);
    }
    if(name==='settle'){
      b.heat.visible=false;
      const top=primary.surface.getWorldPosition(V());beads.material=M.coffee;
      for(let i=0;i<72;i++)bead(top.clone().add(V(.054*Math.cos(i),-.075*f*(.9+.1*Math.sin(i)),.043*Math.sin(i))),.0016);
      steam.mist(top,dt,1);
    }
    if(name==='skim'){
      b.spoon.visible=u<1;
      const src=primary.surface.getWorldPosition(V()),end=out.surface.getWorldPosition(V());
      src.lerp(end,f);src.y+=.042*Math.sin(u*Math.PI);
      b.spoon.position.copy(b.pot.worldToLocal(src));b.spoon.rotation.z=1.02;
      kit.crema.position.copy(b.spoon.position);kit.crema.scale.setScalar(.5);
      if(u===1){kit.crema.visible=false;out.fill(.12,.6);}
    }
    if(name==='chill'){
      const travel=smooth(u,.12,.31)-smooth(u,.71,.9);
      cold.door.rotation.y=1.56*(smooth(u,0,.12)-smooth(u,.31,.42)+smooth(u,.6,.71)-smooth(u,.9,1));
      move(a,b.pot,cold.destination,original,travel);
      primary.fill(.966,.91+.09*f);
    }
    if(name==='flip'){
      b.heat.visible=false;
      b.pot.position.z=.184*Math.sin(Math.PI*f);
      b.pot.rotation.z=Math.PI*f;
      b.pot.position.y=.027+.269*f+.157*Math.sin(Math.PI*f);
    }
    if(name==='gravity'){
      primary.fill(.966*(1-f));secondary.fill(f,1);
    }
    if(name==='vacuum'){
      b.heat.visible=false;
      primary.fill(.106+.834*f,1);secondary.fill(.92*(1-f),1);
      beads.material=M.coffee;
      for(let i=0;i<16;i++)bead(b.pot.localToWorld(V(0,.255-.116*((i/16+t*2)%1),0)),.004,1.3);
    }
    if(name==='valve')b.lever.rotation.y=f*1.57;
    if(name==='slow'||name==='drain'||name==='shower'||name==='steep'){
      const slow=name==='slow',shower=name==='shower';
      if(name==='steep'){steam.mist(primary.surface.getWorldPosition(temp),dt,.75);}
      else{
        if(id==='switch')b.lever.rotation.z=f*1.13;
        if(id==='phin')b.cap.visible=true;
        if(slow)drops(b.valve,b.bed,t,.34,M.water);
        if(shower&&u<.89){
          b.shower??=group(b.pot,0,.301);
          drops(b.shower,b.bed,t,.023,M.water,8);
          steam.mist(b.bed.getWorldPosition(temp),dt,.9);
        }
        if(u>.055&&u<.98)drops(b.outlet,out.surface,t,slow?.24:id==='phin'?.104:.021);
        primary.fill(.966*(1-f),slow||shower?0:.97);out.fill(smooth(u,.065,.99));
        if(id==='nel')b.upper.position.y=.071*smooth(u,.71,1);
      }
    }
    if(name==='strain'||name==='serve'){
      if(b.heat)b.heat.visible=false;
      const iced=name==='strain',receptacle=iced?cold.unit.lid:out.surface;
      if(iced){
        const xyz=b.main.localToWorld(V(.207,0,0));
        cold.unit.cup.position.lerpVectors(cold.home,xyz,smooth(u,0,.18));
        cold.unit.cup.position.y+=.135*Math.sin(Math.PI*smooth(u,0,.18));
        cold.docked=false;
      }
      if(b.strainer){b.strainer.visible=u>.17&&u<.96;b.cap.visible=false;}
      const pot=b.collector||b.pot;
      if(!a.lip)a.lip=pot.worldToLocal(b.lip.getWorldPosition(V()));
      const tilt=id==='napoletana'?Math.PI+.91:id==='percolator'?.91:-.91;
      q.setFromEuler(new T.Euler(0,0,tilt));
      dest.copy((iced?cold.unit.cup:b.output).getWorldPosition(temp));
      dest.y+=iced?.212:b.outHeight+.092;
      dest.sub(local.copy(a.lip).applyQuaternion(q));
      move(a,pot,dest,q,lift,.134);
      if(u>.22&&u<.76)jet(a,b.lip,receptacle,'coffee',id==='cowboy'?.64:1,iced);
      else stop(a);
      const src=id==='kyoto'?out:id==='napoletana'?secondary:primary;
      src.fill((id==='turkish'?.93:.966)*(1-fill),1);
      if(iced){
        cold.unit.add((recipe.water-35)*(fill-(a.added||0)),'coffee',id==='cold'?4:16);a.added=fill;
      }else out.fill(fill);
    }
    if(u===1){
      stop(a);restore(a);
      action=null;a.done();
    }
  }
  return {reset,preset,run,update,cancel(){restore(action);action=null;},get kit(){return b;},get stage(){return action?.name;},station};
}

// What stood in the kitchen only to be looked at, and holds a drink like the rest: the glasses and
// cups on the shelves, the milk pitcher, the Chemex and the carton of oat milk. With it, the caps
// of the bottles, which swing open when they are tipped.
import * as T from 'three';
import {group} from './wares.js';
import {tank} from './brew-lab.js';
import {column} from './level.js';
import {PURE,kindOf} from './blend.js';

// The inside of each one, measured on its mesh, in mm: [height, radius] from its floor to its
// brim. `lip`: where it pours from, across from its handle.
const INSIDE={
  LatteGlass:{inner:[[20,23.5],[124,35]],lip:[-38,127,0]},
  ShotGlass:{inner:[[12,17],[53,20.4]],lip:[-22.5,56,0]},
  CappuccinoCup:{inner:[[9,23],[40,39],[62,42]],lip:[-46,66,0]},
  WarmerCup:{inner:[[6,22],[50,28]],lip:[-31,54,0]},
  ShelfCup:{inner:[[8,24],[52,31]],lip:[-33,55,0]},
  MilkPitcher:{inner:[[5,36],[20,37],[56,33.4],[90,34.5]],lip:[0,98,46]},
  Chemex:{inner:[[5,52],[16,60],[68,58],[112,27],[132,27],[204,62]],lip:[-67,214,0]},
};
const CARTON='Kitchen_OatMilkCarton',FULL=750;        // ml in a carton that has been opened
// The cap's mesh, its hinge (mm, in the vessel's frame) and the axis it turns on.
const CAPS={
  MilkBottle:[/MilkBottle_Cap$/,[23,200,0],'z'],
  WaterCarafe:[/WaterCarafe_Lid$/,[47,214,0],'z'],
  [CARTON]:[/OatCarton_Cap$/,[0,194,0],'x'],
};
const SWING=2;                                         // radians, wide open

export function createGlassware(k,M){
  const all=new Map(),caps=[];
  const anchor=(node,[x,y,z])=>{const o=group(node,x/1e3,y/1e3,z/1e3);o.name='Pour lip';return o;};
  for(const [name,node] of Object.entries(k.nodes)){
    const shape=INSIDE[/^Kitchen_([A-Za-z]+)_?\d*$/.exec(name)?.[1]];
    if(!shape||!node)continue;
    const rows=shape.inner,floor=rows[0][0],brim=(rows.at(-1)[0]-floor)/1e3,wide=Math.max(...rows.map(r=>r[1]))/1e3;
    // A hair inside the wall, so the two never flicker in the same place.
    const radius=y=>{
      const at=y*1e3+floor;
      for(let i=1;i<rows.length;i++)if(at<=rows[i][0]||i===rows.length-1){
        const [y0,r0]=rows[i-1],[y1,r1]=rows[i];
        return .985e-3*(r0+(r1-r0)*T.MathUtils.clamp((at-y0)/(y1-y0),0,1));
      }
    };
    const t=tank(group(node,0,floor/1e3),wide,brim,M,{profile:radius,brim});
    k.fx.drinks?.push(t);
    const mouth=radius(brim),top=shape.lip[1]/1e3;
    all.set(name,{name,node,tank:t,lip:anchor(node,shape.lip),
      into:{name,body:node,tank:t,radius:mouth,gap:.05,depth:brim,full:t.full,jet:{at:t.surface},ml:()=>t.ml,
        mouth:out=>node.localToWorld(out.set(0,top,0)),add:(ml,kind,mix=PURE[kind])=>t.add(ml,mix)}});
  }
  // The carton is opaque: how much is left in it is a number, and a column as wide as its square.
  const box=k.nodes[CARTON],carton={ml:FULL,inside:column(()=>.0395,.188)};
  if(box)carton.lip=anchor(box,[0,194,26]);

  for(const [name,[mesh,hinge,axis]] of Object.entries(CAPS)){
    const node=k.nodes[name];let cap=null;
    node?.traverse(o=>{if(o.isMesh&&mesh.test(o.name))cap=o;});
    if(!cap)continue;
    const pivot=group(node,...hinge.map(c=>c/1e3));pivot.name='Cap hinge';
    node.updateWorldMatrix(true,true);pivot.attach(cap);
    caps.push({name,node,pivot,axis,open:0});
  }
  const source=(name)=>{
    if(name===CARTON&&box)return {ml:()=>carton.ml,take:ml=>{carton.ml=Math.max(0,carton.ml-ml);},volume:()=>carton.ml*1e-6,
      kind:()=>'milk',mix:()=>PURE.milk,cold:true,lip:carton.lip,frame:box,floor:.003,spouted:true,col:()=>carton.inside};
    const v=all.get(name);if(!v)return null;
    const t=v.tank;
    return {ml:()=>t.ml,take:(ml,r)=>t.take(ml,r),volume:()=>t.ml*1e-6,kind:()=>kindOf(t.mix),mix:()=>t.mix,cold:true,
      lip:v.lip,frame:t.group,floor:0,spouted:false,col:()=>t.inside};
  };
  const receivers=[...all.values()].map(v=>v.into);
  // Cups come stacked: one that has another standing in it takes nothing.
  const rim=new T.Vector3();
  for(const r of receivers)r.open=()=>{
    r.mouth(rim);
    return !receivers.some(({body})=>{
      if(body===r.body||!body.visible)return false;
      const e=body.matrixWorld.elements,dy=e[13]-rim.y;
      return dy>-r.depth&&dy<.012&&Math.hypot(e[12]-rim.x,e[14]-rim.z)<r.radius;
    });
  };
  return {source,
    vessels:()=>receivers,
    tanks:name=>all.has(name)?[all.get(name).tank]:null,
    // 0 shut … 1 open; what has no cap is always open.
    opened:name=>caps.find(c=>c.name===name)?.open??1,
    // A new recipe starts with a new carton. What the player poured into a glass stays there.
    reset(){carton.ml=FULL;},
    // `into`: what is being poured into right now. `ml(name)`: what a bottle has left.
    update(dt,into,ml){
      for(const v of all.values()){v.tank.level();v.tank.tick(dt);}
      for(const c of caps){
        const tipped=c.node.matrixWorld.elements[5]<.82&&ml(c.name)>.5,goal=tipped||into===c.name?1:0;
        if(c.open===goal)continue;
        c.open=T.MathUtils.damp(c.open,goal,goal?14:7,dt);
        if(Math.abs(c.open-goal)<.002)c.open=goal;
        c.pivot.rotation[c.axis]=-SWING*c.open;
      }
    }};
}

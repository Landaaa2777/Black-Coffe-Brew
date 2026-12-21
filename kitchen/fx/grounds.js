import { sweptImpulse } from './sweep.js';
import * as THREE from 'three';

const V=()=>new THREE.Vector3(),cellSize=.003,area=cellSize*cellSize;
const neighbours=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const baskets=[
  ['Portafilter','Portafilter_Grounds',.043,.014],
  ['DosingCup','DosingCup_Grounds',.0235,.062],
  ['V60_Dripper','V60_Grounds',.0245,.075],
  ['FrenchPress','FrenchPress_Grounds',.044,.145],
  ['MokaPot_Funnel','MokaPot_Grounds',.0305,.022],
];
const key=(i,j)=>i+4096*j;
const repose=Math.tan(34*Math.PI/180)*cellSize;
// Original procedural coffee texture generated below: CC0-1.0.
function gritMap(){
  const size=128,data=new Uint8Array(size*size*4);let seed=2317;
  for(let i=0;i<data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const r=(seed>>>8)/16777216,t=r>.93?.7:.20+.34*r*r;
    data[i]=255*t;data[i+1]=255*t*(.48+.12*r);data[i+2]=255*t*.31;data[i+3]=255;
  }
  const tex=new THREE.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;
  tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.needsUpdate=true;return tex;
}

export function createGrounds({nodes,fxGroup,DYNAMIC_LAYER,getPreset,powder,liquidFx},beans){
  const texture=gritMap();
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.94,side:THREE.DoubleSide});
  const grainMaterial=new THREE.MeshStandardMaterial({color:0x553021,roughness:.9,flatShading:true});
  const airMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),grainMaterial,360);
  airMesh.name='Airborne coffee grounds';airMesh.layers.set(DYNAMIC_LAYER);airMesh.frustumCulled=false;
  airMesh.count=0;airMesh.visible=false;airMesh.raycast=()=>{};fxGroup.add(airMesh);
  const air=[],bins=[],grounds=new Map(),worldBeds=new Map(),dummy=new THREE.Object3D();
  const tmp=V(),local=V(),prev=V(),delta=V(),up=V(),away=V(),previousLocal=V();
  let physics,target=null,credit=0,feedRate=48,clock=0,meshClock=0,transfer=null;
  function bed(label){
    const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
    mesh.name=label;mesh.visible=false;mesh.matrixAutoUpdate=false;mesh.layers.set(DYNAMIC_LAYER);mesh.raycast=()=>{};
    fxGroup.add(mesh);return {mesh,cells:new Map(),volume:0,dirty:false,awake:false};
  }
  for(const [name,fill,radius,rim] of baskets){
    const root=nodes[name],marker=nodes[fill];if(!root||!marker)continue;
    const box=new THREE.Box3().setFromObject(marker),origin=box.getCenter(V());origin.y=box.min.y;
    root.worldToLocal(origin);
    const b=Object.assign(bed('Granular '+fill),{name,root,offset:new THREE.Matrix4().makeTranslation(origin.x,origin.y,origin.z),
      radius,rim,inv:new THREE.Matrix4(),pose:new THREE.Matrix4(),
      last:V(),velocity:V(),slope:V(),initialized:false});
    if(name==='Portafilter'){
      const steel=new THREE.MeshStandardMaterial({roughness:.38,metalness:.76});
      steel.color.setRGB(.57,.54,.5,THREE.SRGBColorSpace);
      steel.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 filterXY;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\n filterXY=position.xy;');
        shader.fragmentShader='varying vec2 filterXY;\n'+shader.fragmentShader.replace(
          '#include <color_fragment>',`#include <color_fragment>
          vec2 pin=filterXY/.00165;
          float hole=length(fract(pin)-.5);
          float edge=min(.4,max(.03,fwidth(pin.x)*.4));
          diffuseColor.rgb*=mix(.06,1.,smoothstep(.22-edge,.22+edge,hole));`);
      };
      const screen=new THREE.Mesh(new THREE.CircleGeometry(.044,64).rotateX(-Math.PI/2),steel);
      screen.name='FX_FilterScreen';screen.layers.set(DYNAMIC_LAYER);screen.raycast=()=>{};
      screen.matrixAutoUpdate=false;screen.matrix=b.pose;
      fxGroup.add(screen);b.screen=screen;
    }
    bins.push(b);grounds.set(name,b);
    marker.traverse(o=>{if(o.isMesh)o.visible=false;});
  }
  let grade=3,extra=null;
  function basket(root,radius,rim){
    if(extra){
      bins.splice(bins.indexOf(extra),1);grounds.delete(extra.name);
      extra.mesh.removeFromParent();extra.mesh.geometry.dispose();extra=null;
    }
    if(!root)return;
    extra=Object.assign(bed('Specialty grounds'),{name:'BrewBed',root,radius,rim,
      inv:new THREE.Matrix4(),pose:new THREE.Matrix4(),offset:new THREE.Matrix4(),
      last:V(),velocity:V(),slope:V(),initialized:false});
    bins.push(extra);grounds.set(extra.name,extra);
  }
  function deposit(b,x,z,volume){
    if(b.radius){
      const scale=Math.min(1,(b.radius-cellSize*.75)/Math.max(.0001,Math.hypot(x,z)));
      x*=scale;z*=scale;
    }
    const i=Math.round(x/cellSize),j=Math.round(z/cellSize),id=key(i,j);
    let c=b.cells.get(id);
    if(!c){c={i,j,h:0};b.cells.set(id,c);}
    c.h+=volume/area;b.volume+=volume;b.dirty=b.awake=true;
  }
  function emit(x,v,volume,source=null,to=null){
    if(volume<=0)return;
    const limit=Math.round(340*getPreset().particleBudget);
    if(air.length>=limit){
      const closest=air.reduce((a,b)=>b.x.distanceToSquared(x)<a.x.distanceToSquared(x)?b:a);
      closest.vol+=volume;return;
    }
    air.push({x:x.clone(),v:v.clone(),vol:volume,source,to,seed:Math.random()});
  }
  function groundAt(p){
    const h=Math.round(p.y*200)/200;
    let b=worldBeds.get(h);
    if(!b){b=bed('Ground coffee on work surface');b.mesh.matrix.makeTranslation(0,h+.0004,0);b.mesh.matrixWorldNeedsUpdate=true;worldBeds.set(h,b);}
    return b;
  }
  function settle(b){
    if(!b.awake)return;
    let changed=false;
    const sx=b.slope?.x||0,sz=b.slope?.z||0;
    const shallow=b.name==='Portafilter';
    const limit=b===target ? repose*(shallow?.36:.55) : repose;
    // Accelerate downhill flow under the outlet as the pile reaches it.
    // Never discard excess height, since it has to settle in another cell.
    for(let pass=0;pass<(b===target?8:4);pass++){
      for(const c of b.cells.values()){
        if(c.h<.00001)continue;
        let best=.00008,ni,nj;
        const slope=shallow && b===target && c.h>.012 ? .00023 : limit;
        for(const [dx,dz] of neighbours){
          const i=c.i+dx,j=c.j+dz;
          if(b.radius && (i*i+j*j)*area>b.radius*b.radius)continue;
          const diff=c.h-(b.cells.get(key(i,j))?.h||0)+(sx*dx+sz*dz)*cellSize-slope*(dx&&dz?Math.SQRT2:1);
          if(diff>best){best=diff;ni=i;nj=j;}
        }
        if(ni===undefined)continue;
        const shift=Math.min(c.h,best*.47),id=key(ni,nj),other=b.cells.get(id);
        c.h-=shift;
        if(other)other.h+=shift;else b.cells.set(id,{i:ni,j:nj,h:shift});
        changed=true;
      }
    }
    b.awake=changed;b.dirty||=changed;
  }
  // Each impacting grain adds its volume to a column. Shared corner heights
  // reconstruct the cohesive bed, including thin deposits left by missed grains.
  function drawBed(b){
    if(!b.dirty)return;b.dirty=false;
    const positions=[],uv=[],indices=[],verts=new Map(),visited=new Set();
    const threshold=.000075;
    function vertex(x,z,h){
      const id=x.toFixed(3)+'/'+z.toFixed(3);
      if(verts.has(id))return verts.get(id);
      const index=positions.length/3;
      const radial=Math.hypot(x,z)*cellSize;
      const scale=b.radius && radial>b.radius ? b.radius/radial : 1;
      positions.push(x*cellSize*scale,h+.00012,z*cellSize*scale);
      uv.push(x*cellSize*14,z*cellSize*14);verts.set(id,index);return index;
    }
    function facet(tri){
      const polygon=[];
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];
        if(a.h>=threshold)polygon.push(vertex(a.i,a.j,a.h));
        if((a.h>=threshold)===(b.h>=threshold))continue;
        const t=(threshold-a.h)/(b.h-a.h);
        polygon.push(vertex(a.i+(b.i-a.i)*t,a.j+(b.j-a.j)*t,threshold));
      }
      for(let j=2;j<polygon.length;j++)indices.push(polygon[0],polygon[j-1],polygon[j]);
    }
    for(const c of b.cells.values()){
      if(c.h<threshold)continue;
      for(const dx of [-1,0])for(const dz of [-1,0]){
        const i=c.i+dx,j=c.j+dz,id=key(i,j);if(visited.has(id))continue;
        visited.add(id);
        const square=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([i,j])=>({i,j,h:b.cells.get(key(i,j))?.h||0}));
        facet([square[0],square[1],square[2]]);facet([square[0],square[2],square[3]]);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();b.mesh.geometry.dispose();b.mesh.geometry=g;b.mesh.visible=indices.length>0;
  }
  function sync(b){
    b.root.updateWorldMatrix(true,false);
    b.pose.copy(b.root.matrixWorld).multiply(b.offset);
    b.inv.copy(b.pose).invert();b.mesh.matrix.copy(b.pose);b.mesh.matrixWorldNeedsUpdate=true;
    if(b.screen){b.screen.visible=b.root.visible;b.screen.matrixWorldNeedsUpdate=true;}
  }
  // Resolve effective gravity in the basket frame. The repose angle keeps
  // small hand motions from continually rearranging a settled dose.
  function tiltBed(b,dt){
    const pos=tmp.setFromMatrixPosition(b.pose);
    const v=delta.subVectors(pos,b.last).divideScalar(dt);
    if(!b.initialized || v.lengthSq()>25){
      v.set(0,0,0);b.velocity.set(0,0,0);b.initialized=true;
    }
    const force=local.subVectors(b.velocity,v).divideScalar(dt).clampLength(0,6);
    b.velocity.lerp(v,1-Math.exp(-28*dt));b.last.copy(pos);
    force.y-=9.81;force.transformDirection(b.inv);
    force.multiplyScalar(1/Math.max(.35,-force.y));force.y=0;force.clampLength(0,1.35);
    if(b.volume && b.slope.distanceToSquared(force)>.0004)b.awake=true;
    b.slope.lerp(force,1-Math.exp(-13*dt));
  }
  function release(b,dt,broken=false,velocity){
    if(!b.volume||b===extra)return;
    if(!broken && transfer?.from===b && transfer.waiting)return;
    const y=up.set(0,1,0).transformDirection(b.pose).y;
    const deliberate=transfer?.from===b;
    const handPour=b.name==='DosingCup' && b.root.parent?.isCamera && y<.68;
    if(!broken && !deliberate && !handPour){
      if(physics?.transporting?.(b.name))return;
      for(let parent=b.root.parent;parent;parent=parent.parent)if(parent.isCamera)return;
    }
    const meanDepth=b.volume/(Math.PI*b.radius*b.radius);
    const reach=(b.rim-meanDepth)*y-b.radius*Math.sqrt(Math.max(0,1-y*y));
    if(!broken && !deliberate && (y>.82 || reach>.002))return;
    if(!broken && !deliberate && b.name==='MokaPot_Funnel' && b.root.parent===nodes.MokaPot && nodes.MokaPot_Top?.parent===nodes.MokaPot)return;
    away.set(0,-1,0).transformDirection(b.inv);away.y=0;away.normalize();
    const fraction=broken || b.volume<3e-9 ? 1:Math.min(1,dt*(deliberate?12:5.2*Math.max(.06,.82-y)));
    let amount=0;
    for(const c of b.cells.values()){
      if(c.h<=0)continue;
      const slope=(c.i*away.x+c.j*away.z)*cellSize/b.radius;
      const vol=c.h*area*Math.min(1,fraction*(fraction===1 || deliberate?1:1+.75*slope));c.h-=vol/area;amount+=vol;
    }
    if(fraction===1){amount=b.volume;b.volume=0;b.cells.clear();}
    else b.volume=Math.max(0,b.volume-amount);
    b.dirty=b.awake=true;
    const count=Math.min(55,Math.ceil(amount/(5e-8/getPreset().particleBudget)));
    if(!count)return;
    for(let i=0;i<count;i++){
      const a=Math.random()*6.283,scatter=broken?b.radius*.8:b.radius*.11;
      const p=V().set((broken?0:away.x*b.radius)+scatter*Math.cos(a),broken?.003:b.rim,(broken?0:away.z*b.radius)+scatter*Math.sin(a)).applyMatrix4(b.pose);
      const v=V().set((Math.random()-.5)*(broken?.7:.08),-.06,(Math.random()-.5)*(broken?.7:.08));
      if(handPour)v.addScaledVector(b.velocity,.65);
      if(velocity)v.addScaledVector(velocity,.32);
      emit(p,v,amount/count,b,deliberate && !broken?transfer.to:null);
    }
  }
  function breakContainer(name,velocity){
    const b=grounds.get(name);if(!b)return;sync(b);release(b,0,true,velocity);
  }
  function grind(dt){
    if(!target)return;
    const budget=getPreset().particleBudget;
    credit+=dt*feedRate*budget;
    while(credit>=1){
      credit--;
      const mass=beans.consume();if(!mass)continue;
      // Emit in chute coordinates. The container can move away after a
      // grain leaves the burrs, and nothing steers it towards a receptacle.
      const outlet=nodes.anc_grinder_out;
      outlet.updateWorldMatrix(true,false);
      powder?.grind(outlet.getWorldPosition(tmp));
      const count=17-grade*2;
      for(let i=0;i<count;i++){
        const angle=Math.random()*Math.PI*2,r=.005*Math.sqrt(Math.random());
        const origin=local.set(r*Math.cos(angle),-.007,r*Math.sin(angle)).applyMatrix4(outlet.matrixWorld);
        const v=tmp.set((Math.random()-.5)*.12,-.24-Math.random()*.14,(Math.random()-.5)*.12)
          .transformDirection(outlet.matrixWorld).multiplyScalar(.18+Math.random()*.16);
        emit(origin,v,mass*2.5e-7/count,null,target);
      }
    }
  }
  function land(p,dt){
    prev.copy(p.x);p.v.y-=9.81*dt;p.x.addScaledVector(p.v,dt);
    for(const b of bins){
      if(b===p.source || (p.to && b!==p.to) || !b.root.visible || (b===extra&&!p.to) || (b.name==='MokaPot_Funnel' && !p.to && nodes.MokaPot_Top?.parent===nodes.MokaPot))continue;
      local.copy(p.x).applyMatrix4(b.inv);
      const radial=Math.hypot(local.x,local.z);
      if(p.inside!==b){
        if(radial>b.radius || local.y>b.rim)continue;
        previousLocal.copy(prev).applyMatrix4(b.inv);
        // Only a trajectory entering the mouth can hit the bed. A passing
        // cup cannot scoop up particles through its side wall or base.
        if(previousLocal.y<b.rim-.001 || previousLocal.y<local.y)continue;
        p.inside=b;
      }
      if(p.inside===b && radial>b.radius){
        const ratio=.97*b.radius/radial;local.x*=ratio;local.z*=ratio;
        p.x.copy(local).applyMatrix4(b.pose);p.v.x*=.35;p.v.z*=.35;
      }
      const c=b.cells.get(key(Math.round(local.x/cellSize),Math.round(local.z/cellSize)));
      const h=c?.h||0;
      if(local.y<=h+.00065){
        deposit(b,local.x,local.z,p.vol);return true;
      }
      return false;
    }
    // Into a cup, a mug or a jug with something in it: the liquid keeps it and darkens.
    if(!p.to&&liquidFx?.swallow(prev,p.x,p.vol/2.5e-6))return true;
    const hit=physics?.deflect(prev,delta.copy(p.v).multiplyScalar(dt),p.to?'Grinder':null);
    if(hit){
      const n=tmp.copy(hit.normal);
      if(n.y>.68){local.copy(hit.point);deposit(groundAt(local),local.x,local.z,p.vol);return true;}
      if(p.v.dot(n)<0){p.x.copy(hit.point).addScaledVector(n,.0006);p.v.addScaledVector(n,-p.v.dot(n)).multiplyScalar(.55);}
    }
    if(p.x.y<.0005){p.x.y=0;deposit(groundAt(p.x),p.x.x,p.x.z,p.vol);return true;}
    return false;
  }
  // Lift a bounded amount of loose powder back into the ballistic stream.
  // Container beds move with their parent and must never be swept this way.
  function sweepBeds(dt){
    if(!worldBeds.size)return;
    const movers=physics?.movers?.();
    if(!movers?.length)return;
    let remaining=Math.floor(52*getPreset().particleBudget);
    for(const [height,b] of worldBeds){
      for(const mover of movers){
        if(Math.abs(mover.centre.y-height)>mover.radius+.04+Math.abs(mover.velocity.y)*dt)continue;
        for(const [id,c] of b.cells){
          if(remaining<=0||air.length>=Math.round(340*getPreset().particleBudget))return;
          if(c.h<.000075)continue;
          local.set(c.i*cellSize,height+c.h,c.j*cellSize);
          if(!sweptImpulse(local,.001,mover,dt,away))continue;
          const vol=area*c.h;
          b.cells.delete(id);b.volume=Math.max(0,b.volume-vol);b.dirty=b.awake=true;
          local.y+=.0008;
          emit(local,away.multiplyScalar(.67),vol);
          remaining--;
        }
      }
    }
  }
  function update(dt){
    for(const b of bins)sync(b);
    clock+=dt;meshClock+=dt;if(clock<1/120)return;
    const step=Math.min(.05,clock);clock=0;
    for(const b of bins)tiltBed(b,step);
    grind(step);
    for(const b of bins)release(b,step);
    if(transfer && !transfer.waiting){transfer.time-=step;if(transfer.time<=0 || transfer.from.volume<1e-10)transfer=null;}
    const steps=Math.ceil(step/(1/180));
    for(let j=0;j<steps;j++)for(let i=air.length-1;i>=0;i--)if(land(air[i],step/steps)){air[i]=air.at(-1);air.pop();}
    airMesh.count=air.length;airMesh.visible=air.length>0;
    for(let i=0;i<air.length;i++){
      const p=air[i],r=Math.min(.00185,Math.cbrt(p.vol)*(.155+.03*grade+.18*p.seed));
      dummy.position.copy(p.x);dummy.rotation.set(p.seed*12,p.seed*31,p.seed*18);
      dummy.scale.set(r,r*.78,r*.85);dummy.updateMatrix();airMesh.setMatrixAt(i,dummy.matrix);
    }
    if(air.length)airMesh.instanceMatrix.needsUpdate=true;
    if(meshClock>=1/30){
      sweepBeds(meshClock);
      for(const b of [...bins,...worldBeds.values()]){settle(b);drawBed(b);}
      meshClock=0;
    }
  }
  function reset(keep=false){
    air.length=0;airMesh.count=0;airMesh.visible=false;target=transfer=null;credit=clock=meshClock=0;
    if(!keep){
      for(const b of worldBeds.values()){b.mesh.removeFromParent();b.mesh.geometry.dispose();}
      worldBeds.clear();
    }
    for(const b of bins){b.cells.clear();b.volume=0;b.dirty=true;b.awake=b.initialized=false;b.slope.set(0,0,0);drawBed(b);}
  }
  return {update,reset,breakContainer,basket,
    grade(n){grade=Math.min(7,Math.max(1,n));texture.repeat.setScalar(1.68-.18*grade);},
    setPhysics(p){physics=p;},
    units(name){return (grounds.get(name)?.volume || 0)/2.5e-7;},
    start(name,grams){credit=0;target=grounds.get(name||'Portafilter');feedRate=(grams??(name==='DosingCup'?15:18))*48/18;},
    stop(){target=null;},
    surface(name,out){const b=grounds.get(name);if(!b || !b.volume)return null;
      return out.set(0,b.cells.get(key(0,0))?.h||.002,0).applyMatrix4(b.pose);},
    // Put ground coffee in a basket at once (a rig has done the grinding).
    fill(name,grams){
      const b=grounds.get(name);if(!b)return;
      for(let n=0;n<600;n++){const r=b.radius*Math.sqrt(Math.random()),a=Math.random()*Math.PI*2;deposit(b,r*Math.cos(a),r*Math.sin(a),grams*2.5e-6/600);}
    },
    transfer(name,waiting=false){transfer={from:grounds.get('DosingCup'),to:grounds.get(name),time:.8,waiting};},
    // Fills a vessel up to `grams` again, level. False if it is not one of those that hold grounds.
    restock(name,grams){
      const b=grounds.get(name),missing=grams*2.5e-6-(b?.volume??Infinity);
      if(missing<=0)return false;
      const spots=[],reach=(b.radius-cellSize*.75)/cellSize,n=Math.floor(reach);
      for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)if(i*i+j*j<=reach*reach)spots.push([i,j]);
      for(const [i,j] of spots)deposit(b,i*cellSize,j*cellSize,missing/spots.length);
      return true;
    },
    stats(){return {bins:Object.fromEntries(bins.map(b=>[b.name,b.volume])),air:air.length,deposited:[...worldBeds.values()].reduce((v,b)=>v+b.volume,0)};}};
}


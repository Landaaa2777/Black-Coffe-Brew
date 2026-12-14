import { jetSkin } from './jet.js';
import * as THREE from 'three';

const vessels={
  WaterCarafe:['WaterCarafe_Water','water',.00085],MilkBottle:['MilkBottle_Milk','milk',.00048],
  SyrupCaramel:['SyrupCaramel_Liquid','caramel',.00027],SyrupVanilla:['SyrupVanilla_Liquid','vanilla',.00027],
  Cup:['Cup_Coffee','coffee',.000085],Mug:['Mug_Coffee','coffee',.00027],
  V60_Server:['Server_Coffee','coffee',.00048],FrenchPress:['FrenchPress_Coffee','coffee',.00046],
  MokaPot:['MokaPot_Coffee','coffee',.00016],
};
const liquids={
  water:[0x263733,.38,.058,.00016],coffee:[0x421a09,.92,.043,.00022],
  milk:[0xfff1d9,1,.033,.0003],caramel:[0xb06a20,.85,.010,.00068],vanilla:[0xe0b75e,.76,.012,.0006],
};
const step=.023, area=step*step, gravity=9.81;
const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
const V=()=>new THREE.Vector3();

export function createSpill({group,nodes,getPreset,liquidFx,environment,waterPass}){
  const levels=['Kitchen_Floor','Kitchen_IslandTop','Kitchen_Countertop','Kitchen_OpenShelf']
    .map(n=>new THREE.Box3().setFromObject(nodes[n])).sort((a,b)=>b.max.y-a.max.y);
  const floor=levels.at(-1);
  const jetTime={value:0};
  const batches={}, drops=[], dummy=new THREE.Object3D(), tmp=V(), pending=new Map();
  const travel=V(), previous=V(), wallNormal=V();
  let physics;
  let clock=0, activeTime=0, elapsed=0;
  const key=(x,z,s)=>x+','+z+','+s;
  function support(p,ceiling){
    return levels.findIndex(b=>b.max.y<=ceiling+.002 && b.min.x<=p.x && b.max.x>=p.x && b.min.z<=p.z && b.max.z>=p.z);
  }
  for(const [kind,[color,opacity]] of Object.entries(liquids)){
    const mat=new THREE.MeshPhysicalMaterial({color,roughness:kind==='milk'?.26:.105,clearcoat:.8,ior:1.333,
      transparent:opacity<1,opacity,envMap:environment,envMapIntensity:kind==='water'?.9:.41,depthWrite:opacity===1});
    if(kind==='water') {
      mat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float rim = pow(1. - abs(dot(normal,normalize(vViewPosition))), 2.);
          diffuseColor.a = .22 + .42 * rim;
          outgoingLight += reflectedLight.indirectSpecular * 1.3;
          #include <opaque_fragment>`);
      };
    }
    const beads=new THREE.InstancedMesh(new THREE.SphereGeometry(1,9,6),mat,180);
    beads.name=kind+' airborne';beads.frustumCulled=false;beads.count=0;beads.visible=false;
    const film=mat.clone();film.onBeforeCompile=mat.onBeforeCompile;film.side=THREE.FrontSide;
    const geo=new THREE.BufferGeometry(), sheet=new THREE.Mesh(geo,film);
    sheet.name=kind+' wet surface';sheet.visible=false;sheet.frustumCulled=false;
    const running=mat.clone();
    running.onBeforeCompile=shader=>{
      mat.onBeforeCompile(shader);
      shader.uniforms.jetTime=jetTime;
      shader.vertexShader='uniform float jetTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float fall=clamp(.5-position.y,0.,1.);
        float ripple=sin(fall*20.-jetTime*34.+instanceMatrix[3].x*122.);
        transformed.xz*=1.+.29*fall*fall*ripple;
        transformed.x+=.85*sqrt(fall);`);
    };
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
    group.add(beads,sheet,threads,pendants);
    batches[kind]={beads,sheet,threads,pendants,edges:new Map(),cells:new Map(),dirty:false};
  }
  function cell(cells,x,z,s){
    const k=key(x,z,s);
    if(!cells.has(k)) cells.set(k,{x,z,s,vol:0,delta:0});
    return cells.get(k);
  }
  function deposit(kind,p,s,vol){
    cell(batches[kind].cells,Math.floor(p.x/step),Math.floor(p.z/step),s).vol+=vol;
    batches[kind].dirty=true;activeTime=5;
  }
  function drop(kind,pos,vel,vol,splash=true){
    if(vol<=0)return;
    if(drops.length>=Math.floor(170*getPreset().particleBudget)){
      // Coalesce parcels of the same fluid when the spray budget is exhausted.
      const peer=drops.find(p=>p.kind===kind);
      if(peer){peer.vol+=vol;return;}
      const old=drops.shift(),s=support(old.pos,old.pos.y);
      deposit(old.kind,old.pos,s<0?levels.length-1:s,old.vol);
    }
    const p={kind,pos:pos.clone(),vel:vel.clone(),vol,splash,age:0,phase:Math.random()*3};
    drops.push(p);return p;
  }
  function release({name,velocity}){
    const spec=vessels[name];if(!spec)return;
    const [id,base,capacity]=spec,m=nodes[id],fill=liquidFx.getFill(id),kind=liquidFx.content(id)||base;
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
      drop(kind,p,v,volume/count);
    }
    liquidFx.setFill(id,0);
    pending.delete(id);
  }
  function tip(name,dt,velocity){
    if(name==='MokaPot' && nodes.MokaPot_Top?.parent!==nodes.MokaPot && liquidFx.getFill('MokaPot_Water')>0)
      drain(['MokaPot_Water','water',.00015],dt,velocity);
    const spec=name==='MokaPot_Top'?vessels.MokaPot:vessels[name];if(!spec || dt<=0)return;
    if(name==='MokaPot' && !nodes.MokaPot.getObjectByName('MokaPot_Coffee'))return;
    drain(spec,dt,velocity);
  }
  const clearJet=waterPass.material;
  const lanes=new Map(),local=V(),prior=V(),down=V(),orientation=new THREE.Quaternion();
  const mouths=['Cup','Mug','FrenchPress','V60_Server'].map(name=>{
    const [id,,capacity]=vessels[name],m=nodes[id];
    if(!m)return null;
    return {id,m,capacity,root:nodes[name],inv:new THREE.Matrix4(),
      rim:m.geometry.boundingBox.max.y, radius:{Cup:.039,Mug:.038,FrenchPress:.043,V60_Server:.036}[name],
      cooldown:0,plane:V(),up:V()};
  }).filter(Boolean);
  function drain(spec,dt,velocity){
    const [id,base,capacity]=spec,fill=liquidFx.getFill(id),m=nodes[id];
    if(!m||fill<=0||dt<=0)return;
    const kind=liquidFx.content(id)||base;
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
    const mass=(pending.get(id)||0)+amount;
    const interval=1/(46+54*getPreset().particleBudget);
    if(mass<Math.max(6e-8,flux*interval)&&amount<excess*capacity){pending.set(id,mass);return;}
    pending.delete(id);
    const lip=V().set(radius*down.x/(sine||1),bb.max.y,radius*down.z/(sine||1));
    // The carafe mesh ends below the rim of the glass neck.
    if(id==='WaterCarafe_Water')lip.y=.207;
    lip.applyMatrix4(m.matrixWorld);
    const jet=V().set(0,1,0).applyQuaternion(orientation.invert());
    jet.y=Math.min(0,jet.y)-.13;
    jet.normalize().multiplyScalar(Math.min(.48,speed*.32)).addScaledVector(tmp.copy(velocity).clampLength(0,5),.78);
    const parcel=drop(kind,lip,jet,mass);
    if(!parcel)return;
    parcel.source=id;
    if(flux<.000007)return;
    let lane=lanes.get(id);
    if(!lane){
      lane={tube:jetSkin(group,'Free pour '+id,batches[kind].beads.material),
        lip:{pos:V(),r:0,phase:0},samples:[],last:-10};
      lanes.set(id,lane);waterPass.sources.push(lane.tube.mesh);
    }
    lane.tube.mesh.material=kind==='water'?clearJet:batches[kind].beads.material;
    lane.last=elapsed;lane.lip.pos.copy(lip);
    lane.lip.r=Math.sqrt(flux/(Math.PI*Math.max(.16,jet.length())));
    lane.lip.phase=elapsed*85;
    parcel.lane=lane;parcel.flux=flux;parcel.phase=lane.lip.phase;
  }
  function prepareReceivers(dt){
    for(const m of mouths){
      m.cooldown-=dt;
      m.open=m.root.visible;
      if(!m.open)continue;
      m.m.updateWorldMatrix(true,false);
      m.inv.copy(m.m.matrixWorld).invert();
      m.open=m.m.matrixWorld.elements[5]>.67;
      liquidFx.getSurfaceWorldPosition(m.id,m.plane);
      liquidFx.getSurfaceNormal(m.id,m.up);
    }
  }
  // Sweep the trajectory across the rim before testing the liquid plane.
  // A bead passing the side of a mug cannot enter it through the wall.
  function receive(p){
    if(!p.source||p.vel.y>=0)return false;
    for(const entry of mouths){
      if(!entry.open||entry.id===p.source||(p.inside&&p.inside!==entry))continue;
      if(p.inside&&p.pos.distanceToSquared(entry.plane)>.24**2){p.inside=null;continue;}
      local.copy(p.pos).applyMatrix4(entry.inv);
      if(!p.inside){
        if(local.y>entry.rim)continue;
        prior.copy(previous).applyMatrix4(entry.inv);
        if(prior.y<entry.rim)continue;
        prior.lerp(local,(prior.y-entry.rim)/Math.max(.000001,prior.y-local.y));
        if(prior.x**2+prior.z**2>entry.radius**2)continue;
        p.inside=entry;
      }
      const radial=Math.hypot(local.x,local.z);
      if(radial>entry.radius){
        const scale=.96*entry.radius/radial;
        local.x*=scale;local.z*=scale;
        p.pos.copy(local).applyMatrix4(entry.m.matrixWorld);
        p.vel.x*=.3;p.vel.z*=.3;
      }
      const distance=tmp.subVectors(p.pos,entry.plane).dot(entry.up);
      if(distance>.0005)return false;
      p.pos.addScaledVector(entry.up,-distance);
      if(p.splash&&p.vol>3e-7&&entry.cooldown<=0&&drops.length+3<Math.floor(170*getPreset().particleBudget)){
        // Redirect part of the incoming volume upwards. These droplets must
        // return through the same free surface before they count as filled.
        const portion=p.vol*.012;
        for(let j=0;j<2;j++){
          const a=(Math.random()+j)*Math.PI;
          const v=V().set(.09*Math.cos(a),Math.min(.54,-p.vel.y*.23),.09*Math.sin(a));
          const rebound=drop(p.kind,p.pos,v,portion,false);
          rebound.source=p.source;rebound.inside=entry;
          p.vol-=portion;
        }
      }
      const taken=liquidFx.receive(entry.id,p.kind,p.vol/entry.capacity);
      if(taken>0 && entry.cooldown<=0){
        entry.cooldown=.066;
        liquidFx.splash(entry.id,Math.min(1.1,.37*p.vel.length()),p.pos);
      }
      p.vol-=taken*entry.capacity;
      if(p.vol>1e-13){
        // Overflow leaves the lowest edge and returns to normal spill physics.
        const a=Math.atan2(local.z,local.x);
        p.pos.set(Math.cos(a)*(entry.radius+.01),entry.rim+.004,Math.sin(a)*(entry.radius+.01)).applyMatrix4(entry.m.matrixWorld);
        p.vel.multiplyScalar(.14);p.inside=p.source=p.lane=null;
        return false;
      }
      return true;
    }
    return false;
  }
  function drawLanes(){
    for(const lane of lanes.values()){
      const path=lane.samples;path.length=0;
      const open=elapsed-lane.last<.047;
      if(open)path.push(lane.lip);
      for(let i=drops.length-1;i>=0;i--){
        const p=drops[i];
        if(p.lane!==lane)continue;
        p.linked=false;
        if(path.length && p.pos.distanceToSquared(path.at(-1).pos)>.125**2){p.lane=null;continue;}
        p.r=Math.sqrt(p.flux/(Math.PI*Math.max(.16,p.vel.length())));
        path.push(p);
      }
      lane.tube.draw(path,open,true);
      for(const p of path)p.linked=path.length>1;
    }
  }
  function spread(kind,b,dt){
    const [, ,mobility,retained]=liquids[kind], transfers=[];
    for(const c of b.cells.values()){
      const head=c.vol/area;if(head<=retained)continue;
      for(const [dx,dz] of dirs){
        const x=c.x+dx,z=c.z+dz,h=levels[c.s].max.y;
        tmp.set((x+.5)*step,h,(z+.5)*step);
        const s=support(tmp,h);if(s<0)continue;
        const other=b.cells.get(key(x,z,s)), lower=s!==c.s;
        const diff=head-(lower?0:(other?.vol||0)/area)-retained;
        if(diff<=.00004)continue;
        const vol=Math.min(c.vol*.22,diff*area*Math.min(.22,mobility*dt/(step*.21)));
        if(vol<2e-9)continue;
        transfers.push({c,x,z,s,vol,lower,dx,dz});
      }
    }
    for(const f of transfers){
      f.c.vol-=f.vol;
      if(f.lower){
        const h=levels[f.c.s].max.y;
        // Adjacent wet cells feed the same contact line until surface tension
        // pins a second outlet. The spacing follows the wet front.
        const along=(f.dx?f.z+.5:f.x+.5)*step;
        const side=[f.c.s,f.dx,f.dz].join('/');
        let edge;
        for(const e of b.edges.values())if(e.side===side && Math.abs(along-e.along)<e.width){edge=e;break;}
        if(!edge){
          const bounds=levels[f.c.s],u=along+(Math.random()-.5)*step*.7;
          const x=f.dx?(f.dx>0?bounds.max.x+.0025:bounds.min.x-.0025):u;
          const z=f.dz?(f.dz>0?bounds.max.z+.0025:bounds.min.z-.0025):u;
          edge={side,along:u,width:.022+Math.random()*.041,pos:V().set(x,h,z),dx:f.dx,dz:f.dz,
            vol:0,rate:0,feed:0,age:0,threshold:(.22+Math.random()*.57)*1e-6,neck:0};
          b.edges.set(b.edges.size,edge);
        }
        edge.vol+=f.vol;edge.feed+=f.vol;
      }else cell(b.cells,f.x,f.z,f.s).vol+=f.vol;
    }
    if(transfers.length)b.dirty=true;
  }
  // March the thin-film depth field at the wetting front. Interpolated crossings
  // and shared vertices keep both the outline and its specular highlight smooth.
  function surface(batch){
    const positions=[],indices=[],vertices=new Map(),visited=new Set();
    const threshold=.000055;
    function vertex(x,z,s,depth){
      const id=key(x.toFixed(4),z.toFixed(4),s);
      if(vertices.has(id))return vertices.get(id);
      const bounds=levels[s],index=positions.length/3;
      positions.push(THREE.MathUtils.clamp((x+.5)*step,bounds.min.x,bounds.max.x),
        bounds.max.y+.00055+Math.min(.016,depth),
        THREE.MathUtils.clamp((z+.5)*step,bounds.min.z,bounds.max.z));
      vertices.set(id,index);
      return index;
    }
    function triangle(corners,s){
      const polygon=[];
      for(let i=0;i<3;i++){
        const a=corners[i],b=corners[(i+1)%3];
        if(a.h>=threshold)polygon.push(vertex(a.x,a.z,s,a.h));
        if((a.h>=threshold)===(b.h>=threshold))continue;
        const t=(threshold-a.h)/(b.h-a.h);
        polygon.push(vertex(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,s,threshold));
      }
      for(let j=2;j<polygon.length;j++)indices.push(polygon[0],polygon[j-1],polygon[j]);
    }
    for(const c of batch.cells.values()){
      if(c.vol<threshold*area)continue;
      for(const dx of [-1,0])for(const dz of [-1,0]){
        const x=c.x+dx,z=c.z+dz,id=key(x,z,c.s);
        if(visited.has(id))continue;
        visited.add(id);
        const quad=[[x,z],[x,z+1],[x+1,z+1],[x+1,z]].map(([cx,cz])=>({
          x:cx,z:cz,h:(batch.cells.get(key(cx,cz,c.s))?.vol||0)/area
        }));
        triangle([quad[0],quad[1],quad[2]],c.s);
        triangle([quad[0],quad[2],quad[3]],c.s);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    batch.sheet.geometry.dispose();batch.sheet.geometry=geo;batch.sheet.visible=indices.length>0;
    batch.dirty=false;
  }
  function drawEdges(kind,batch,dt){
    const mesh=batch.threads, bulbs=batch.pendants;
    mesh.count=bulbs.count=0;
    const max=Math.floor(32*getPreset().particleBudget);
    for(const edge of batch.edges.values()){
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
        drop(kind,pos,V().set(edge.dx*push+(Math.random()-.5)*.03,
          jet?-Math.sqrt(2*gravity*length):-.05,edge.dz*push+(Math.random()-.5)*.03),mass,true);
        edge.vol-=mass;edge.neck=0;edge.age=0;
        edge.threshold=(.22+Math.random()*.57)*1e-6;
      }
    }
    for(const m of [mesh,bulbs]){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true;}
  }
  function update(dt){
    elapsed+=dt;jetTime.value=elapsed;
    for(const b of Object.values(batches))b.beads.count=0;
    if(drops.length)prepareReceivers(dt);
    const limit=Math.floor(170*getPreset().particleBudget);
    while(drops.length>limit){
      const p=drops.pop();
      drop(p.kind,p.pos,p.vel,p.vol,p.splash);
    }
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i],old=p.pos.y;
      p.age+=dt;previous.copy(p.pos);
      travel.copy(p.vel).multiplyScalar(dt);travel.y-=.5*gravity*dt*dt;
      p.pos.add(travel);p.vel.y-=gravity*dt;
      if(receive(p)){drops.splice(i,1);continue;}
      p.pos.x=THREE.MathUtils.clamp(p.pos.x,floor.min.x+.005,floor.max.x-.005);
      p.pos.z=THREE.MathUtils.clamp(p.pos.z,floor.min.z+.005,floor.max.z-.005);
      const s=support(p.pos,old+.008),ground=levels[s]?.max.y??floor.max.y;
      const hit=physics?.deflect(previous,travel,p.source==='FrenchPress_Coffee'?'FrenchPress':null);
      if(hit && (Math.abs(hit.normal.y)<.7 || hit.point.y>ground+.006)){
        wallNormal.copy(hit.normal);
        const incoming=p.vel.dot(wallNormal);
        if(incoming<0){
          p.pos.copy(hit.point).addScaledVector(wallNormal,.0008);
          p.vel.addScaledVector(wallNormal,-incoming).multiplyScalar(.91);
          // Surface tension carries a bead down the side of a stool or machine.
          if(wallNormal.y>.7 && p.vel.lengthSq()<.025)p.vel.x+=.16;
          continue;
        }
      }
      if(p.pos.y<=ground+.001 && p.vel.y<0){
        drops.splice(i,1);
        let spray=0;
        if(p.splash && -p.vel.y>1 && p.vol>4e-8){
          spray=.12*p.vol;p.pos.y=ground+.005;
          const count=p.vol>3e-7?3:2;
          for(let j=0;j<count;j++){
            const angle=(j+Math.random())*2*Math.PI/count,kick=.12+Math.random()*.6;
            drop(p.kind,p.pos,V().set(kick*Math.cos(angle),-p.vel.y*(.10+Math.random()*.16),kick*Math.sin(angle)),spray/count,false);
          }
        }
        deposit(p.kind,p.pos,s<0?levels.length-1:s,p.vol-spray);
      }
    }
    clock+=dt;
    if(clock>=1/(getPreset().particleBudget>.8?25:16)){
      if(activeTime>0){
        activeTime-=clock;
        for(const [kind,b] of Object.entries(batches))spread(kind,b,clock);
      }
      for(const b of Object.values(batches))if(b.dirty)surface(b);
      clock=0;
    }
    if(lanes.size)drawLanes();
    for(const p of drops){
      if(p.lane&&p.linked)continue;
      const mesh=batches[p.kind].beads,r=Math.cbrt(.2387*p.vol),stretch=1+.42*Math.exp(-p.age*9)*Math.cos(p.age*42+p.phase)+Math.min(.18,Math.abs(p.vel.y)*.025);
      dummy.position.copy(p.pos);dummy.scale.set(r/Math.sqrt(stretch),r*stretch,r/Math.sqrt(stretch));dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count++,dummy.matrix);
    }
    for(const [kind,b] of Object.entries(batches)){
      drawEdges(kind,b,dt);
      b.beads.visible=b.beads.count>0;if(b.beads.visible)b.beads.instanceMatrix.needsUpdate=true;
    }
  }
  return {release,tip,update,setPhysics(world){physics=world;},reset(){
    for(const lane of lanes.values()){lane.tube.mesh.visible=false;lane.last=-10;}
    drops.length=0;pending.clear();activeTime=0;clock=0;elapsed=0;
    for(const b of Object.values(batches)){b.cells.clear();b.edges.clear();b.pendants.count=0;b.pendants.visible=false;b.threads.visible=false;b.threads.count=0;b.dirty=false;b.sheet.visible=false;b.beads.visible=false;b.beads.count=0;}
  }};
}

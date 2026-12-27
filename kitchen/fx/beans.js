import { sweptImpulse } from './sweep.js';
import * as THREE from 'three';

const V=()=>new THREE.Vector3();
const rand=(a,b)=>a+(b-a)*Math.random();
const capacity=420;
const dummy=new THREE.Object3D();
function beanGeometry(){
  const g=new THREE.SphereGeometry(1,14,9),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const seam=Math.exp(-Math.pow((z-.13*Math.sin(2.8*x+.15))/.13,2))*Math.max(0,y);
    p.setXYZ(i,x*(1+.055*z),y-.54*seam,z+.06*x*x);
    const tone=1-.78*seam;
    colors.push(tone,tone*(1-.06*seam),tone*(1-.12*seam));
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

export function createBeans({nodes,fxGroup,getPreset,DYNAMIC_LAYER}){
  const geometry=beanGeometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43});
  const parts=['Kitchen_BeanJar_Lid','Kitchen_BeanJar_Gasket','Kitchen_BeanJar_BrassRing'];
  const caps=['Kitchen_Grinder_HopperLid','Kitchen_Grinder_HopperKnob'];
  const jars=[],loose=[],tmp=V(),up=V(),push=V(),delta=V(),oldWorld=V(),q=new THREE.Quaternion();
  let physics,open=false,requested=false,access=false,clock=0,looseDirty=false,tier;
  function batch(name){
    const m=new THREE.InstancedMesh(geometry,material,capacity*2);
    m.name=name;m.count=0;m.frustumCulled=false;m.matrixAutoUpdate=false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.layers.set(DYNAMIC_LAYER);
    m.raycast=()=>{};fxGroup.add(m);return m;
  }
  function bin(name,meshName,floor,rim,radius){
    const root=nodes[name],mesh=batch(meshName);
    const b={root,mesh,floor,rim,radius,items:[],pose:new THREE.Matrix4(),inv:new THREE.Matrix4(),travel:V(),dirty:true,awake:1};
    jars.push(b);return b;
  }
  const jar=bin('BeanJar','Whole beans in jar',.009,.168,.052);
  const hopper=bin('Grinder','Whole beans in hopper',.249,.377,.068);
  const worldMesh=batch('Loose roasted beans');
  // The exported clusters remain as recipe landmarks; their visible beans are simulated.
  for(const id of ['Kitchen_BeanJar_Beans','Grinder_HopperBeans'])nodes[id]?.traverse(o=>{if(o.isMesh)o.visible=false;});

  function paint(mesh,items){
    mesh.count=items.length;mesh.visible=items.length>0;
    for(let i=0;i<items.length;i++){
      const p=items[i];dummy.position.copy(p.x);dummy.rotation.copy(p.rot);
      dummy.scale.set(.0076*p.size,.0044*p.size,.0052*p.size);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,p.color);
    }
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  function setOpen(on){
    // Only the recipe opens the jar over the hopper. Grabbing it, looking
    // around or pressing the generic tilt control must keep its contents fixed.
    requested=on && !jar.root.parent?.isCamera;
    const next=requested && access;
    if(open===next)return;
    open=next;
    for(const id of parts)if(nodes[id])nodes[id].visible=!open;
    jar.awake=open?1:0;
    if(!open){
      for(const p of jar.items)p.v.set(0,0,0);
      jar.dirty=true;
    }
  }
  function hopperOpen(on){
    access=on&&nodes.Kitchen_Grinder_HopperGlass?.visible!==false;
    setOpen(on && requested);
    for(const id of caps)if(nodes[id])nodes[id].visible=!on&&nodes.Kitchen_Grinder_HopperGlass?.visible!==false;
    hopper.awake=on?1:.36;
  }
  function syncPose(b){
    b.root.updateWorldMatrix(true,false);b.pose.copy(b.root.matrixWorld);b.inv.copy(b.pose).invert();
    b.mesh.matrix.copy(b.pose);b.mesh.matrixWorldNeedsUpdate=true;
  }
  function fillJar(){
    const n=Math.round(capacity*getPreset().particleBudget),scale=Math.cbrt(capacity/n);
    jar.items.length=0;syncPose(jar);
    let y=jar.floor+.006*scale;
    while(jar.items.length<n){
      const spacing=.0121*scale,phase=Math.random()*Math.PI*2,shift=rand(-.4,.4)*spacing;
      for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
        const dx=(i+(j%2)*.5)*spacing+shift,dz=j*.87*spacing;
        if(dx*dx+dz*dz>Math.pow(jar.radius-.006*scale,2) || jar.items.length>=n)continue;
        const roast=Math.random(),color=new THREE.Color().setRGB(.16+roast*.19,.078+roast*.105,.045+roast*.064,THREE.SRGBColorSpace);
        jar.items.push({x:V().set(dx*Math.cos(phase)-dz*Math.sin(phase),y+rand(-.001,.001),dx*Math.sin(phase)+dz*Math.cos(phase)),
          v:V(),rot:new THREE.Euler(rand(-.65,.65),rand(-3,3),rand(-.4,.4)),size:rand(.89,1.09)*scale,
          color,mass:capacity/n,asleep:false,roll:rand(-7,7)});
      }
      y+=.0088*scale;
    }
    jar.dirty=true;jar.awake=0;setOpen(false);
  }
  function eject(b,i,kick,worldVelocity){
    const p=b.items[i];b.items[i]=b.items.at(-1);b.items.pop();
    p.x.applyMatrix4(b.pose);p.v.applyQuaternion(q.setFromRotationMatrix(b.pose));
    p.v.add(worldVelocity||b.travel);if(kick)p.v.add(kick);
    dummy.rotation.copy(p.rot);dummy.quaternion.premultiply(q);p.rot.copy(dummy.rotation);
    p.asleep=false;loose.push(p);looseDirty=b.dirty=true;
    const max=Math.round(capacity*1.6*getPreset().particleBudget);
    if(loose.length>max)loose.shift();
  }
  function broken(name,velocity){
    const bin=name==='BeanJar'?jar:name==='Grinder_Hopper'?hopper:null;
    if(!bin)return;
    if(bin===hopper)hopperOpen(false);
    syncPose(bin);
    while(bin.items.length){
      const x=bin.items.at(-1).x,a=Math.atan2(x.z,x.x)+rand(-.58,.58),speed=rand(.24,1.05);
      eject(bin,bin.items.length-1,V().set(speed*Math.cos(a),rand(.14,.75),speed*Math.sin(a)),
        tmp.copy(velocity||up.set(0,0,0)).multiplyScalar(.34).clampLength(0,2.2));
    }
  }
  // Position-based contacts in a sparse spatial hash. Only recently disturbed bins step.
  function settleBin(b,dt){
    const items=b.items,grid=new Map(),scale=Math.cbrt(1/tier),pitch=.013*scale;
    up.set(0,-9.81,0).applyQuaternion(q.setFromRotationMatrix(b.pose).invert());
    for(let i=items.length-1;i>=0;i--){
      const p=items[i],rad=.0052*p.size;
      p.v.addScaledVector(up,dt).multiplyScalar(.95);p.x.addScaledVector(p.v,dt);
      if(p.x.y>b.rim && (b===jar?open:access)){
        eject(b,i,null);continue;
      }
      if(p.x.y>b.rim-rad && !(b===jar?open:access)){p.x.y=b.rim-rad;p.v.y=Math.min(0,p.v.y);}
      // The glass hopper narrows into the burrs.
      const radius=b===jar?b.radius:.025+.043*THREE.MathUtils.smoothstep(p.x.y,b.floor,b.rim-.018);
      const r=Math.hypot(p.x.x,p.x.z),limit=radius-rad;
      if(r>limit){
        const ax=p.x.x/r,az=p.x.z/r,vn=Math.max(0,p.v.x*ax+p.v.z*az);
        p.x.x=ax*limit;p.x.z=az*limit;p.v.x-=vn*ax;p.v.z-=vn*az;
      }
      if(p.x.y<b.floor+rad){p.x.y=b.floor+rad;p.v.y=Math.max(0,-p.v.y*.12);p.v.x*=.72;p.v.z*=.72;}
      p.rot.z+=dt*(p.v.x*14+p.v.y*p.roll);p.rot.x-=dt*p.v.z*14;
    }
    const key=(x,y,z)=>x+128*y+16384*z;
    for(const p of items){
      const ix=Math.floor(p.x.x/pitch),iy=Math.floor(p.x.y/pitch),iz=Math.floor(p.x.z/pitch);
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
        const near=grid.get(key(ix+dx,iy+dy,iz+dz));if(!near)continue;
        for(const other of near){
          delta.subVectors(p.x,other.x);const d2=delta.lengthSq(),rest=.00535*(p.size+other.size);
          if(d2>=rest*rest || d2<1e-12)continue;
          const d=Math.sqrt(d2);delta.multiplyScalar(1/d);
          p.x.addScaledVector(delta,.5*(rest-d));other.x.addScaledVector(delta,-.5*(rest-d));
          const vn=push.subVectors(p.v,other.v).dot(delta);
          if(vn<0){p.v.addScaledVector(delta,-.55*vn);other.v.addScaledVector(delta,.55*vn);}
          p.v.multiplyScalar(.89);other.v.multiplyScalar(.89);
        }
      }
      const k=key(ix,iy,iz);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(p);
    }
    b.dirty=true;
  }
  function stepLoose(dt){
    for(let i=loose.length-1;i>=0;i--){
      const p=loose[i];if(p.asleep)continue;
      looseDirty=true;oldWorld.copy(p.x);p.v.y-=9.81*dt;
      p.x.addScaledVector(p.v,dt);
      if(access){
        const a=tmp.copy(oldWorld).applyMatrix4(hopper.inv),b=push.copy(p.x).applyMatrix4(hopper.inv);
        if(a.y>=hopper.rim-.003 && b.y<hopper.rim && Math.hypot(b.x,b.z)<hopper.radius-.001){
          p.x.copy(b);p.v.applyQuaternion(q.setFromRotationMatrix(hopper.pose).invert()).multiplyScalar(.66);
          hopper.items.push(p);hopper.awake=1;hopper.dirty=true;loose.splice(i,1);continue;
        }
      }
      const r=.0044*p.size;
      // Cast the lower pole, so a rolling bean keeps contact with the real surface.
      oldWorld.y-=r;
      const hit=physics?.deflect(oldWorld,delta.copy(p.v).multiplyScalar(dt),access?'Grinder':null);
      if(hit && p.v.dot(hit.normal)<0){
        const n=tmp.copy(hit.normal);p.x.copy(hit.point).addScaledVector(n,.0001);p.x.y+=r;
        const impact=-p.v.dot(n);p.v.addScaledVector(n,impact);
        p.v.multiplyScalar(.87).addScaledVector(n,impact>.28?impact*.34:0);
        if(n.y>.75 && p.v.lengthSq()<.0014){p.v.set(0,0,0);p.asleep=true;}
      }
      if(p.x.y<r){p.x.y=r;p.v.y=Math.max(0,-p.v.y*.25);p.v.multiplyScalar(.84);if(p.v.lengthSq()<.002)p.asleep=true;}
      p.rot.x+=p.v.z*dt*90;p.rot.z-=p.v.x*dt*90;
    }
  }
  function looseContacts(){
    if(!loose.some(p=>!p.asleep))return;
    const grid=new Map(),pitch=.016*Math.cbrt(1/tier);
    const key=(x,y,z)=>x+512*y+262144*z;
    for(const p of loose){
      const ix=Math.floor(p.x.x/pitch),iy=Math.floor(p.x.y/pitch),iz=Math.floor(p.x.z/pitch);
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
        const near=grid.get(key(ix+dx,iy+dy,iz+dz));if(!near)continue;
        for(const other of near){
          if(p.asleep && other.asleep)continue;
          delta.subVectors(p.x,other.x);
          const len=delta.length(),diameter=.0048*(p.size+other.size);
          if(len>=diameter || len<1e-6)continue;
          delta.divideScalar(len);
          const impact=push.subVectors(p.v,other.v).dot(delta);
          if(impact<-.10){
            p.v.addScaledVector(delta,-.61*impact);other.v.addScaledVector(delta,.61*impact);
            p.asleep=other.asleep=false;
          }
          if(!p.asleep)p.x.addScaledVector(delta,(diameter-len)*(other.asleep?1:.5));
          if(!other.asleep)other.x.addScaledVector(delta,-(diameter-len)*(p.asleep?1:.5));
        }
      }
      const id=key(ix,iy,iz);if(!grid.has(id))grid.set(id,[]);grid.get(id).push(p);
    }
  }
  function update(dt){
    clock+=dt;
    // Local grain transforms can sleep. Their parent transform must match
    // the glass on every render, including frames between simulation steps.
    for(const b of jars){
      b.root.updateWorldMatrix(true,false);
      b.mesh.matrix.copy(b.root.matrixWorld);
      b.mesh.matrixWorldNeedsUpdate=true;
    }
    if(clock<1/60)return;
    const step=Math.min(clock,.05);clock=0;
    const budget=getPreset().particleBudget;
    if(budget!==tier){
      for(const list of [jar.items,hopper.items,loose]){
        if(tier && budget<tier){
          const before=list.length,keep=Math.ceil(before*budget/tier);
          for(let i=0;i<keep;i++)list[i]=list[Math.floor(i*before/keep)];
          for(let i=0;i<keep;i++){list[i].mass*=before/keep;list[i].size*=Math.cbrt(before/keep);}
          list.length=keep;
        }
      }
      tier=budget;for(const b of jars)b.dirty=true;looseDirty=true;
    }
    for(const b of jars){
      if((b===jar && !open) || (b===hopper && !access && b.awake<=0)){
        if(!b.root.matrixWorld.equals(b.pose))syncPose(b);
        b.travel.set(0,0,0);
        continue;
      }
      if(!b.root.matrixWorld.equals(b.pose)){
        tmp.setFromMatrixPosition(b.pose);b.travel.setFromMatrixPosition(b.root.matrixWorld).sub(tmp).divideScalar(step).clampLength(0,2.5);
        // Inertia during the pour into the grinder.
        const old=b.pose.clone();syncPose(b);
        for(const p of b.items){
          delta.copy(p.x).applyMatrix4(old).applyMatrix4(b.inv).sub(p.x).clampLength(0,.018);
          p.v.addScaledVector(delta,.18/step).clampLength(0,1.5);
        }
        if(access)b.awake=.95;
      }else b.travel.multiplyScalar(.65);
      if(b.awake>0 && b.items.length){
        b.awake-=step;const sub=Math.ceil(step/(1/60));
        for(let i=0;i<sub;i++)settleBin(b,step/sub);
      }
    }
    if(loose.length){
      for(const mover of physics?.movers?.()??[]){
        for(const p of loose){
          if(!sweptImpulse(p.x,.0044*p.size,mover,step,push))continue;
          p.asleep=false;
          p.v.lerp(push,.84);
        }
      }
    }
    const sub=Math.ceil(step/(1/90));for(let i=0;i<sub;i++)stepLoose(step/sub);
    looseContacts();
    for(const b of jars)if(b.dirty){paint(b.mesh,b.items);b.dirty=false;}
    if(looseDirty){paint(worldMesh,loose);looseDirty=false;}
  }
  // `keep`: a new recipe. The beans on the floor and a broken hopper stay as they are.
  function reset(keep=false){
    if(!keep){nodes.Kitchen_Grinder_HopperGlass.visible=true;loose.length=0;}
    tier=getPreset().particleBudget;hopper.items.length=0;
    for(const b of jars){syncPose(b);b.dirty=true;b.travel.set(0,0,0);}
    hopperOpen(false);hopper.awake=0;fillJar();paint(worldMesh,loose);paint(jar.mesh,jar.items);paint(hopper.mesh,hopper.items);
  }
  reset();
  // Beans straight from the jar into the hopper, up to `units` (the kitchen was left ready).
  function fillHopper(units){
    let have=0,n=0;for(const b of hopper.items)have+=b.mass;
    while(have<units&&jar.items.length){
      const p=jar.items.pop(),a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*hopper.radius*.45;
      p.x.set(r*Math.cos(a),hopper.floor+.012+(n++%40)*.0022,r*Math.sin(a));p.v.set(0,0,0);p.asleep=false;
      hopper.items.push(p);have+=p.mass;
    }
    hopper.awake=1;hopper.dirty=true;jar.dirty=true;jar.awake=.5;
  }
  return {update,reset,setOpen,hopperOpen,broken,refill:fillJar,fillHopper,setPhysics(p){physics=p;},
    units(name){
      // At low quality one rendered bean represents several physical beans.
      const list=name==='BeanJar'?jar.items:hopper.items;
      let units=0;
      for(const bean of list)units+=bean.mass;
      return units;
    },
    consume(){if(!hopper.items.length)return 0;hopper.awake=.5;hopper.dirty=true;return hopper.items.pop().mass;},
    counts(){return {jar:jar.items.length,hopper:hopper.items.length,loose:loose.length,sleeping:loose.filter(p=>p.asleep).length};}};
}


import { createSurface } from './surface.js';
import * as THREE from 'three';

const V=()=>new THREE.Vector3(),TAU=Math.PI*2;
const max=760;
const surfaces=[['Cup','Cup_Coffee',.038],['Mug','Mug_Coffee',.037],['V60_Server','Server_Coffee',.038],['FrenchPress','FrenchPress_Coffee',.042]];

export function createPowder({nodes,fxGroup,DYNAMIC_LAYER,liquidFx,getPreset}){
  const jar=nodes.Kitchen_CinnamonJar, particles=[],geom=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(max*3),3);
  const look=new THREE.BufferAttribute(new Float32Array(max*4),4);
  geom.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage));
  geom.setAttribute('powder',look.setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{screen:{value:900}},
    vertexShader:`
      uniform float screen;
      attribute vec4 powder;
      varying vec4 grain;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(screen*projectionMatrix[1][1]*powder.x/max(.09,-p.z),1.,84.);
        grain=powder;
      }`,
    fragmentShader:`
      varying vec4 grain;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float d=dot(p,p);
        float a=grain.w>.5?pow(max(0.,1.-d),2.4):1.-smoothstep(.34,.95,d);
        vec3 c=mix(vec3(.076,.024,.006),vec3(.58,.171,.038),grain.z);
        gl_FragColor=vec4(c,grain.y*a);
      }`
  });
  const points=new THREE.Points(geom,material);
  const size=new THREE.Vector2();
  points.onBeforeRender=renderer=>{material.uniforms.screen.value=renderer.getDrawingBufferSize(size).y;};
  points.name='Ground spices and coffee dust';points.frustumCulled=points.visible=false;
  points.layers.set(DYNAMIC_LAYER);points.renderOrder=7;fxGroup.add(points);

  // The existing jar contains cinnamon sticks. Replace the contents at
  // runtime with a granular bed and put a shaker insert on the wooden lid.
  for(let i=0;i<7;i++)if(nodes['Kitchen_CinnamonStick_'+i])nodes['Kitchen_CinnamonStick_'+i].visible=false;
  const powderMat=new THREE.MeshStandardMaterial({color:0xa55327,roughness:1});
  powderMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 powderCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n powderCoord=position;');
    shader.fragmentShader='varying vec3 powderCoord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=floor((powderCoord.xy+powderCoord.z*vec2(.73,.59))*1600.);
      diffuseColor.rgb*=.72+.52*fract(sin(dot(cell,vec2(27.31,87.12)))*14251.);
    `);
  };
  const clipping=new THREE.Plane();
  powderMat.clippingPlanes=[clipping];
  const bed=new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,.108,40).translate(0,.061,0),powderMat);
  const top=powderMat.clone();top.clippingPlanes=null;top.onBeforeCompile=powderMat.onBeforeCompile;
  const pile=createSurface(THREE,bed,top,'powder',.034),slope=V().set(0,1,0);
  bed.name='Ground cinnamon';
  const head=new THREE.InstancedMesh(new THREE.CircleGeometry(.0025,12).rotateX(-Math.PI/2),
    new THREE.MeshStandardMaterial({color:0x28170e,roughness:.83}),7);
  head.name='Cinnamon dispenser';
  const matrix=new THREE.Matrix4();
  for(let i=0;i<7;i++){
    const a=i*TAU/6;
    head.setMatrixAt(i,matrix.makeTranslation(i?.011*Math.cos(a):0,.1374,i?.011*Math.sin(a):0));
  }
  head.frustumCulled=false;
  for(const o of [bed,head,pile.mesh]){o.matrixAutoUpdate=false;o.layers.set(DYNAMIC_LAYER);fxGroup.add(o);}
  const supports=['Kitchen_OpenShelf','Kitchen_Countertop','Kitchen_IslandTop','Kitchen_Floor']
    .map(name=>new THREE.Box3().setFromObject(nodes[name])).sort((a,b)=>b.max.y-a.max.y);
  const receivers=surfaces.map(([name,id,r])=>({node:nodes[name],id,r,centre:V(),normal:V()}));
  const lip=V(),axis=V(),tmp=V(),side=V(),up=V().set(0,1,0),q=new THREE.Quaternion();
  let remaining=1,credit=0,time=0,broken=false;
  const count=()=>Math.floor(max*getPreset().particleBudget);
  function emit(pos,vel,spice,dust,r){
    if(particles.length>=count()){
      const index=particles.findIndex(p=>p.settled||p.dust);
      if(index<0)return;
      particles.splice(index,1);
    }
    particles.push({x:pos.clone(),v:vel.clone(),spice,dust,r,age:0,seed:Math.random(),life:dust?.55+Math.random()*.68:Infinity});
  }
  function grind(at){
    const budget=getPreset().particleBudget;
    for(let j=0;j<3;j++){
      const a=Math.random()*TAU;
      tmp.set(Math.cos(a)*.095,-.05-Math.random()*.11,Math.sin(a)*.095);
      emit(at,tmp,false,j===0,(j===0?.012:.00056)/Math.sqrt(budget));
      if(j===0){
        // Fine chaff caught in the outflow drifts out of the mouth before falling.
        side.copy(at);side.y-=.016;side.z+=.007;
        tmp.set(Math.cos(a)*.118,.018,Math.sin(a)*.086+.07);
        emit(side,tmp,false,true,.011);
      }
    }
  }
  function tip(name,dt,velocity){
    if(name!==jar.name||broken||remaining<=0)return;
    jar.updateWorldMatrix(true,false);
    axis.set(0,1,0).transformDirection(jar.matrixWorld);
    const rate=1-THREE.MathUtils.smoothstep(axis.y,-.07,.44);
    if(!rate)return;
    const budget=getPreset().particleBudget;
    const dose=Math.min(remaining,rate*dt*.082);
    remaining-=dose;credit+=dose*1680*budget;
    while(credit>=1){
      credit--;
      const a=Math.random()*TAU;
      lip.set(.01*Math.sin(a),.139,.01*Math.cos(a)).applyMatrix4(jar.matrixWorld);
      tmp.copy(axis).multiplyScalar(.046+Math.random()*.09);
      tmp.x+=Math.cos(a)*.047;tmp.z+=Math.sin(a)*.047;
      tmp.addScaledVector(side.copy(velocity).clampLength(0,1.8),.63);
      const dust=Math.random()<.12;
      emit(lip,tmp,true,dust,dust?.009:.00058+Math.random()*.0009);
    }
  }
  function shatter(hit){
    if(hit.name!==jar.name||broken)return;
    broken=true;
    const n=Math.floor(count()*.89*Math.sqrt(remaining));
    for(let i=0;i<n;i++){
      const a=Math.random()*TAU,r=.032*Math.sqrt(Math.random()),dust=i%8===0;
      lip.set(r*Math.cos(a),.009+Math.random()*.074*remaining,r*Math.sin(a)).applyMatrix4(jar.matrixWorld);
      const speed=(.08+Math.random()**2*.71)*Math.min(1.5,hit.speed/5);
      tmp.set(speed*Math.cos(a),Math.random()*.68,speed*Math.sin(a));
      if(hit.velocity)tmp.addScaledVector(hit.velocity,.16);
      emit(lip,tmp,true,dust,dust?.024:.0008+.0019*Math.random()**2);
    }
    remaining=0;
  }
  function advance(p,dt){
    p.age+=dt;
    if(p.age>=p.life)return false;
    if(p.settled)return true;
    if(p.wet){
      const cup=p.wet;
      if(!cup.open)return false;
      // Carry the floating flecks on the moving free surface. Wetting
      // damps horizontal motion and gradually darkens the spice.
      p.offset.applyAxisAngle(up,dt*(.18+p.seed*.32)*Math.exp(-p.wetAge));
      p.wetAge+=dt;
      q.setFromUnitVectors(up,cup.normal);
      p.x.copy(p.offset).applyQuaternion(q).add(cup.centre).addScaledVector(cup.normal,.00058);
      return true;
    }
    const old=p.x.y;
    p.v.y-=dt*(p.dust?.22:9.81);
    if(p.dust){
      p.v.x+=.28*dt*Math.sin(time*4+p.seed*8);
      p.v.y+=.18*dt;
      p.v.z+=.23*dt*Math.cos(time*3+p.x.x*16);
    }
    p.v.multiplyScalar(Math.exp(-dt*(p.dust?1.76:2.74)));
    p.x.addScaledVector(p.v,dt);
    if(p.spice&&!p.dust)for(const cup of receivers){
      if(!cup.open||old<cup.centre.y||p.x.y>cup.centre.y)continue;
      tmp.subVectors(p.x,cup.centre);tmp.y=0;
      if(tmp.lengthSq()>cup.r*cup.r)continue;
      p.wet=cup;p.offset=tmp.clone();p.wetAge=0;p.life=p.age+11+16*p.seed;
      p.x.y=cup.centre.y+.0006;
      return true;
    }
    for(const b of supports){
      if(old<b.max.y-.012||p.x.y>b.max.y||p.x.x<b.min.x||p.x.x>b.max.x||p.x.z<b.min.z||p.x.z>b.max.z)continue;
      if(p.dust||!p.spice)return false;
      p.x.y=b.max.y+p.r*.44;
      if(-p.v.y>.58){p.v.y*=-.13;p.v.x*=.37;p.v.z*=.37;}
      else p.settled=true;
      break;
    }
    return p.x.y>-.03;
  }
  function update(dt){
    time+=dt;
    bed.visible=jar.visible&&!broken&&remaining>.001;head.visible=jar.visible&&!broken;
    if(head.visible){
      jar.updateWorldMatrix(true,false);
      head.matrix.copy(jar.matrixWorld);head.matrixWorldNeedsUpdate=true;
      // Avalanching powder lags the glass and holds a shallow angle of repose.
      const gravity=tmp.copy(up).applyQuaternion(jar.getWorldQuaternion(q).invert());
      gravity.y+=.21;gravity.normalize();
      slope.lerp(gravity,1-Math.exp(-dt*8)).normalize();
      const h=pile.bottlePlane(.007+.076*remaining,slope);
      pile.fit(h,slope,getPreset().particleBudget);
      clipping.set(side.copy(slope).negate(),h).applyMatrix4(jar.matrixWorld);
      for(const mesh of [bed,pile.mesh]){
        mesh.matrix.copy(jar.matrixWorld);mesh.matrixWorldNeedsUpdate=true;
      }
    }
    pile.mesh.visible=bed.visible;
    if(!particles.length){points.visible=false;return;}
    if(particles.length>count())particles.length=count();
    for(const cup of receivers){
      cup.open=cup.node.visible&&liquidFx.getFill(cup.id)>.008;
      if(!cup.open)continue;
      liquidFx.getSurfaceWorldPosition(cup.id,cup.centre);
      liquidFx.getSurfaceNormal(cup.id,cup.normal);
    }
    let n=0;
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      if(!advance(p,dt)){particles.splice(i,1);continue;}
      const f=p.age/p.life;
      const r=p.dust?p.r*(.73+f*2.26):p.r*(p.wet?.58:1);
      const alpha=p.dust?(p.spice?.145:.31)*(1-f)**1.5:Math.min(1,(1-f)*4);
      position.setXYZ(n,p.x.x,p.x.y,p.x.z);
      look.setXYZW(n++,r,alpha,p.spice?(.45+.55*p.seed)*(p.wet?.8:.98):.045,p.dust?1:0);
    }
    geom.setDrawRange(0,n);position.needsUpdate=look.needsUpdate=true;points.visible=n>0;
  }
  return {grind,tip,shatter,update,
    reset(){particles.length=0;broken=points.visible=false;remaining=1;time=credit=0;slope.copy(up);},
    stats(){return {remaining,air:particles.filter(p=>!p.settled&&!p.wet).length,
      floating:particles.filter(p=>p.wet).length,landed:particles.filter(p=>p.settled).length};}};
}

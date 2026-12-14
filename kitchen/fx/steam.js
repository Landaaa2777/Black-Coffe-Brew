// Advect warm parcels in world space. Buoyancy, room currents and the
// momentum of the spout affect new parcels without moving the old wake.
export function createSteamFx({THREE,nodes,fxGroup,DYNAMIC_LAYER,getPreset,liquidFx}){
  const V=()=>new THREE.Vector3(),origin=V(),previous=V(),drift=V(),direction=V();
  const limit=88,packets=[],free=[];
  for(let i=0;i<limit;i++)free.push({p:V(),v:V()});
  const geometry=new THREE.PlaneGeometry(1,1);
  const state=new THREE.InstancedBufferAttribute(new Float32Array(limit*4),4);
  geometry.setAttribute('plume',state.setUsage(THREE.DynamicDrawUsage));
  // Seamless noise with independent scales. Advect the fine wisps faster
  // than the broad rolls of condensed vapour.
  const bytes=new Uint8Array(128*128);
  let seed=317;
  for(let i=0;i<bytes.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    bytes[i]=seed>>>24;
  }
  const noise=new THREE.DataTexture(bytes,128,128,THREE.RedFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.magFilter=noise.minFilter=THREE.LinearFilter;
  noise.needsUpdate=true;
  const material=new THREE.ShaderMaterial({
    uniforms:{field:{value:noise}},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 plume;
      varying vec2 q;
      varying vec4 cloud;
      void main(){
        q=uv*2.-1.;
        cloud=plume;
        vec4 centre=modelViewMatrix*instanceMatrix[3];
        cloud.z*=smoothstep(.075,.24,-centre.z);
        vec2 p=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        float a=cloud.w;
        centre.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      uniform sampler2D field;
      varying vec2 q;
      varying vec4 cloud;
      float noiseAt(vec2 p){
        vec2 f=fract(p);
        return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/128.).r;
      }
      void main(){
        float age=cloud.x,phase=cloud.y;
        vec2 p=q*vec2(1.5,1.94)+vec2(phase,-age*1.34);
        vec2 curl=vec2(noiseAt(p),noiseAt(p.yx+8.))-.5;
        vec2 w=p+curl*(.83+.92*age);
        float vapour=.62*noiseAt(w*1.61)+.27*noiseAt(w*3.54-age)+.11*noiseAt(w*8.);
        float x=q.x+curl.x*.52+.12*sin(q.y*4.+phase+age*3.);
        float filament=.58+.42*cos(13.*x+4.7*w.y+7.*curl.y);
        float profile=exp(-x*x*7.)*smoothstep(.24,.72,vapour)*(.59+.87*filament);
        float alpha=cloud.z*profile*pow(max(0.,1.-dot(q,q)),1.58);
        gl_FragColor=vec4(3.35,3.37,3.41,alpha);
      }`
  });
  const mesh=new THREE.InstancedMesh(geometry,material,limit);
  mesh.name='Condensed vapour';mesh.visible=mesh.frustumCulled=false;
  mesh.layers.set(DYNAMIC_LAYER);mesh.renderOrder=8;mesh.count=0;fxGroup.add(mesh);
  const transform=new THREE.Matrix4();
  let source=null,active=false,tracked=false,time=0,credit=0,mistCredit=0;
  const fluids={Cup:'Cup_Coffee',Mug:'Mug_Coffee',V60_Server:'Server_Coffee',FrenchPress:'FrenchPress_Coffee'};
  function spawn(at,type){
    if(!free.length||packets.length>=Math.floor(limit*getPreset().particleBudget))return;
    const p=free.pop(), jet=type==='jet', splash=type==='splash';
    const r=(jet?.002:splash?.008:.018)*Math.sqrt(Math.random()),a=Math.random()*6.283;
    p.jet=jet;p.phase=Math.random()*15;p.age=0;
    p.life=(jet?1.18:splash?.87:1.59)*(.78+Math.random()*.37);
    p.alpha=jet?.16:splash?.052:.115;
    p.width=jet?.013:splash?.021:.024;
    p.p.copy(at);p.p.x+=Math.cos(a)*r;p.p.z+=Math.sin(a)*r;p.p.y+=.002;
    p.v.set(Math.cos(a)*.011,jet?.19:splash?.077:.046,Math.sin(a)*.011);
    if(!splash)p.v.addScaledVector(drift,.39);
    if(jet)p.v.addScaledVector(direction,.085);
    packets.push(p);
  }
  function mist(point,dt,flow){
    mistCredit+=dt*18*Math.sqrt(flow)*getPreset().particleBudget;
    while(mistCredit>=1){mistCredit--;spawn(point,'splash');}
  }
  function update(dt,preset){
    time+=dt;
    const budget=preset.particleBudget;
    const jet=source==='Kettle'||source==='anc_moka_column';
    const node=source==='Kettle'?nodes.anc_pour_spout:nodes[source];
    if(active&&node){
      let shown=true;
      for(let o=node;o;o=o.parent)if(!o.visible)shown=false;
      const id=fluids[source];
      if(id&&liquidFx.getFill(id)>.005)liquidFx.getSurfaceWorldPosition(id,origin);
      else {
        node.getWorldPosition(origin);
        if(!jet)origin.y+=.069;
      }
      direction.set(0,1,0);
      if(source==='Kettle')direction.set(0,.62,.78).transformDirection(node.matrixWorld);
      drift.set(0,0,0);
      if(tracked)drift.subVectors(origin,previous).divideScalar(dt).clampLength(0,.6);
      tracked=true;previous.copy(origin);
      if(shown)credit+=dt*(jet?34:21)*budget*(1+.13*Math.sin(time*5));
      while(credit>=1){credit--;spawn(origin,jet?'jet':'cup');}
    }
    while(packets.length>Math.floor(limit*budget))free.push(packets.pop());
    mesh.count=0;
    for(let i=packets.length-1;i>=0;i--){
      const p=packets[i];p.age+=dt;
      const age=p.age/p.life;
      if(age>=1){free.push(p);packets.splice(i,1);continue;}
      const lift=(p.jet?.67:.49)*Math.exp(-age*2.5);
      const curl=p.p.y*32-time*3.8,swirl=.115+.31*age;
      p.v.x+=dt*(swirl*Math.sin(curl+p.p.z*12)+.11*Math.cos(time*2.1));
      p.v.z+=dt*swirl*Math.cos(curl*.77+p.p.x*11);
      p.v.y+=dt*lift;
      p.v.multiplyScalar(Math.exp(-dt*2.33));p.p.addScaledVector(p.v,dt);
      const w=p.width+age*(p.jet?.124:.095);
      transform.makeScale(w,w*(2.26-.96*age),1).setPosition(p.p);
      const f=THREE.MathUtils.smoothstep(age,0,.115)*(1-age)**1.64;
      const angle=Math.atan2(-p.v.x,Math.max(.06,p.v.y))*.4+.25*Math.sin(p.phase+age*4);
      state.setXYZW(mesh.count,age,p.phase,p.alpha*f/Math.sqrt(budget),angle);
      mesh.setMatrixAt(mesh.count++,transform);
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=state.needsUpdate=true;
  }
  return {update,mist,get active(){return active;},
    start(name){source=name&&nodes[name]?name:'Cup';tracked=false;credit=1;active=true;},
    stop(){active=false;credit=0;},
    reset(){active=tracked=false;credit=mistCredit=time=mesh.count=0;mesh.visible=false;
      while(packets.length)free.push(packets.pop());}
  };
}

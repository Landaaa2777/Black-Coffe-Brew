import * as THREE from 'three';

const MAX_BUBBLES = 180;
const up = new THREE.Vector3(0, 1, 0);
const localUp = new THREE.Vector3();
const pose = new THREE.Object3D();
const tint = new THREE.Color();

// A pickup, stop or pour can be faster than a shake. Count alternating strokes
// with real travel instead of treating a large acceleration as entrained air.
export function shakeDetector() {
  const speed = new THREE.Vector3(), axis = new THREE.Vector3();
  let travel=0, elapsed=0, reversals=0, active=0;
  function reset() {
    speed.set(0,0,0);
    axis.set(0,0,0);
    travel=elapsed=reversals=active=0;
  }
  function sample(velocity,turnX,turnZ,dt) {
    if(velocity.lengthSq()>14*14){reset();return 0;}
    const a = 1-Math.exp(-38*dt);
    speed.lerp(velocity,a);
    speed.x+=.12*a*turnX;
    speed.z+=.12*a*turnZ;
    const magnitude=speed.length();
    elapsed+=dt;
    active=Math.max(0,active-dt);
    if(elapsed>.31){axis.set(0,0,0);travel=reversals=elapsed=0;}
    if(magnitude>.22){
      if(!axis.lengthSq())axis.copy(speed).normalize();
      const along=axis.dot(speed);
      if(along<-.42*magnitude && elapsed>.044){
        reversals=travel>.018 ? reversals+1 : 0;
        if(reversals>=2)active=.16;
        axis.copy(speed).normalize();
        elapsed=travel=0;
      }
      travel+=Math.max(0,axis.dot(speed))*dt;
    }
    return active>0 ? THREE.MathUtils.smoothstep(magnitude,.09,.64) : 0;
  }
  return {sample,reset};
}

// Air entrained at the moving free surface. State is local to the bottle so
// turning it changes buoyancy, without leaving a cloud behind in world space.
export function createAeration({fxGroup, DYNAMIC_LAYER, getPreset}) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 eyeNormal;
      varying vec3 view;
      varying vec3 colour;
      void main(){
        colour = instanceColor;
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.);
        eyeNormal = normalMatrix * mat3(instanceMatrix) * normal;
        view = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eyeNormal;
      varying vec3 view;
      varying vec3 colour;
      void main(){
        vec3 n = normalize(eyeNormal);
        float facing = clamp(dot(n,normalize(view)),0.,1.);
        float rim = pow(1.-facing,1.35);
        float glint = smoothstep(.88,.99,dot(n,normalize(vec3(-.48,.68,.55))));
        float lower = smoothstep(.73,1.,dot(n,normalize(vec3(.32,-.84,.40))));
        vec3 light = mix(colour*.17,colour*1.3,rim) + glint*2.4 + lower*.47;
        gl_FragColor = vec4(light,.13+.67*rim+.58*glint+.32*lower);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), material, MAX_BUBBLES);
  bubbles.name = 'Entrained air';
  bubbles.frustumCulled = false;
  bubbles.layers.set(DYNAMIC_LAYER);
  bubbles.raycast = () => {};
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubbles.renderOrder = 4;
  bubbles.visible = false;
  bubbles.count = 0;
  fxGroup.add(bubbles);
  const clouds = new Map();

  function seed(st, cloud, normal, offset) {
    const milk = st.kind === 'milk';
    const radius = (.00055 + .00195 * Math.pow(Math.random(), 2)) * (milk ? .76 : 1);
    const angle = Math.random() * Math.PI * 2;
    const radial = st.radius * Math.sqrt(Math.random()) * .85;
    const p = new THREE.Vector3(radial * Math.cos(angle), st.minY + Math.random() * st.height, radial * Math.sin(angle));
    const depth = offset - p.dot(normal);
    const desired = milk ? 0 : Math.min(.76*st.height*st.fill, .008 + Math.random()*.085);
    p.addScaledVector(normal, depth - desired);
    if (p.y < st.minY+radius || p.y > st.maxY-radius ||
        Math.hypot(p.x,p.z) > st.surface.radiusAt(p.y)-radius) return;
    cloud.air.push({p,radius,phase:angle,age:0,surfaceAge:0,life:.27+Math.random()*.85});
  }

  function update(st, normal, offset, dt, intensity) {
    let cloud = clouds.get(st);
    if (!cloud) {
      cloud = {air:[],credit:0};
      clouds.set(st,cloud);
    }
    if (!st.capMesh.visible || st.fill < .015) {
      cloud.air.length=0;
      cloud.credit=0;
      return;
    }
    const syrup=st.kind.startsWith('syrup');
    const milk=st.kind==='milk';
    const budget=Math.floor(MAX_BUBBLES*Math.min(1,getPreset().particleBudget));
    const limit=Math.floor(budget*(syrup?.42:.8));
    if (cloud.air.length>limit) cloud.air.length=limit;
    cloud.credit += dt*intensity*limit*2.6;
    while(cloud.credit>=1){
      cloud.credit--;
      if(cloud.air.length<limit)seed(st,cloud,normal,offset);
    }
    if (!cloud.air.length) return;
    localUp.copy(up).applyQuaternion(st.mesh.getWorldQuaternion(pose.quaternion).invert());
    tint.setRGB(1, syrup?.78:.98, syrup?.48:.95, THREE.SRGBColorSpace);
    for(let i=cloud.air.length-1;i>=0;i--){
      const a=cloud.air[i], r=a.radius;
      a.age+=dt;
      const speed=(.038+36*r)*(syrup?.24:1);
      const swirl=(.002+intensity*.013)*dt;
      a.p.x+=swirl*Math.sin(a.age*12+a.phase);
      a.p.z+=swirl*Math.cos(a.age*9-a.phase);
      a.p.addScaledVector(localUp,speed*dt);
      const depth=offset-normal.dot(a.p);
      if(depth<r*.6 || milk){
        a.surfaceAge+=dt;
        a.p.addScaledVector(normal,depth+(milk?.45:.17)*r);
      }
      a.p.y=THREE.MathUtils.clamp(a.p.y,st.minY+r,st.maxY-r);
      const wall=st.surface.radiusAt(a.p.y)-r;
      const dist=Math.hypot(a.p.x,a.p.z);
      if(dist>wall && dist>0){a.p.x*=wall/dist;a.p.z*=wall/dist;}
      if(a.surfaceAge>=a.life || a.age>4.5 || normal.dot(a.p)>offset+r){
        cloud.air[i]=cloud.air.at(-1);cloud.air.pop();continue;
      }
      if(bubbles.count>=budget)continue;
      const size=r*Math.min(1,a.age*25,(a.life-a.surfaceAge)*13);
      pose.position.copy(a.p).applyMatrix4(st.mesh.matrixWorld);
      pose.quaternion.identity();
      pose.scale.set(size,size*(a.surfaceAge ? .68 : 1),size);
      pose.updateMatrix();
      bubbles.setMatrixAt(bubbles.count,pose.matrix);
      bubbles.setColorAt(bubbles.count++,tint);
    }
  }
  function finish(){
    bubbles.visible=bubbles.count>0;
    if(bubbles.visible){
      bubbles.instanceMatrix.needsUpdate=true;
      bubbles.instanceColor.needsUpdate=true;
    }
  }
  return {
    begin(){bubbles.count=0;},update,finish,
    clear(st){clouds.delete(st);},
    reset(){clouds.clear();bubbles.count=0;finish();},
  };
}


import * as THREE from 'three';

// Rapier exposes a conservative radius, centre of mass and velocity. Test
// the swept sphere rather than just the endpoint of a fast-moving tool.
const offset=new THREE.Vector3();
export function sweptImpulse(point,radius,mover,dt,out){
  const v=mover.velocity, speed2=v.lengthSq();
  if(speed2<.0016)return false;
  const reach=mover.radius+radius;
  offset.subVectors(point,mover.centre);
  const t=THREE.MathUtils.clamp(-offset.dot(v)/speed2,0,dt);
  offset.addScaledVector(v,t);
  const d2=offset.lengthSq();
  if(d2>=reach*reach)return false;
  const speed=Math.sqrt(speed2);
  // A vertical blow fans particles out along the support instead of
  // accelerating them into the counter.
  const down=Math.max(0,-v.y);
  const strength=Math.min(1.9,speed)*Math.min(1,mover.mass/.08);
  if(offset.dot(v)<-.18*reach*speed && down<.15*speed)return false;
  out.set(offset.x,0,offset.z);
  if(out.lengthSq()<1e-10)out.set(1,0,0);
  out.normalize().multiplyScalar(strength*(.36+.47*down/speed));
  out.x+=.54*v.x;out.z+=.54*v.z;
  out.y=strength*.21+.28*Math.max(v.y,0);
  out.clampLength(0,2.35);
  return true;
}

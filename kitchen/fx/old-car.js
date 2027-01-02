// The owner's old car, parked behind the café. It is baked into the street (models/vista.glb,
// tools/blender/street.py), some of it in one piece with the cars of everybody else. Here it is
// taken apart from them, so that it is not at the kerb while its owner is still driving it
// (idle/world.js › drive).
import * as T from 'three';

const OWN=/^Vista_Street(OldCar|CarLamp|CarTail|Case|Cardboard|Chrome)_/, SHARED=/^Vista_Street(Glass|Tyre)__LM_Street/;
// Where it stands: its middle, and a box round it.
export const SPOT={x:-14.2,off:-11,front:1.85};
const BOX=new T.Box3(new T.Vector3(-16.4,-.3,-11.95),new T.Vector3(-12,1.6,-9.75));

// The triangles of `mesh` inside the box, as a mesh of their own.
function part(mesh){
  mesh.updateWorldMatrix(true,false);
  const g=mesh.geometry, at=g.attributes.position, n=g.index?g.index.count:at.count, v=new T.Vector3(), mine=[], rest=[];
  for(let i=0;i<n;i+=3){
    const tri=[0,1,2].map(k=>g.index?g.index.getX(i+k):i+k);
    (tri.every(k=>BOX.containsPoint(v.fromBufferAttribute(at,k).applyMatrix4(mesh.matrixWorld)))?mine:rest).push(...tri);
  }
  if(!mine.length || !rest.length)return null;
  const own=new T.BufferGeometry();
  for(const [name,a] of Object.entries(g.attributes))own.setAttribute(name,a);
  own.setIndex(mine);
  g.setIndex(rest);
  const out=mesh.clone(false);
  out.geometry=own;
  out.name=`${mesh.name}_OldCar`;
  out.raycast=mesh.raycast;
  mesh.parent.add(out);
  return out;
}

const found=new WeakMap();
// `show(on)`: whether it is at its place. Null while the street has not been loaded.
export function oldCar(scene){
  if(found.has(scene))return found.get(scene);
  const pieces=[], shared=[];
  scene.traverse(o=>{if(o.isMesh){if(OWN.test(o.name))pieces.push(o);else if(SHARED.test(o.name))shared.push(o);}});
  if(!pieces.length)return null;
  for(const o of shared){const own=part(o);if(own)pieces.push(own);}
  const car={pieces,show(on){for(const o of pieces)o.visible=on;}};
  found.set(scene,car);
  return car;
}

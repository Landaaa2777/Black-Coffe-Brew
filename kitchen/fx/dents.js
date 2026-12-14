import * as THREE from 'three';

// A permanent local deformation of the outer shell. Subdivide a private
// copy on the first strike only. Interpolate UVs, including baked light UVs.
function refine(original,budget){
  let geo=original.index?original.toNonIndexed():original.clone();
  const max=Math.floor(51000*budget);
  for(let i=0;i<4 && geo.attributes.position.count*4<=max;i++){
    const next=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(geo.attributes)){
      const n=attr.itemSize,out=new Float32Array(attr.count*n*4);
      let w=0;
      for(let j=0;j<attr.count;j+=3){
        // Vertices 0..2 are corners, 3..5 are edge midpoints.
        for(const k of [0,3,5, 3,1,4, 5,4,2, 3,4,5]){
          for(let c=0;c<n;c++){
            const a=attr.getComponent(j+k%3,c);
            out[w++]=k<3?a:(a+attr.getComponent(j+(k+1)%3,c))*.5;
          }
        }
      }
      next.setAttribute(name,new THREE.BufferAttribute(out,n));
    }
    geo.dispose();geo=next;
  }
  return geo;
}

export function createDents(getPreset){
  const changed=new Map();
  const box=new THREE.Box3(),triangle=new THREE.Triangle();
  const v=new THREE.Vector3(),candidate=v.clone(),centre=v.clone(),delta=v.clone(),n=v.clone();
  function dent({object,point,normal,energy}){
    let hit=null,best=.035**2;
    object.updateWorldMatrix(true,true);
    object.traverseVisible(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.material?.metalness<.55||Array.isArray(o.material)||
          !o.geometry.attributes.normal||/shadow|knob|screw|gauge|dial|grill|button/i.test(o.name))return;
      const g=o.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      if(box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).distanceToPoint(point)**2>best)return;
      const pos=g.attributes.position,ix=g.index;
      const read=(v,i)=>v.fromBufferAttribute(pos,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld);
      for(let i=0;i<(ix?.count??pos.count);i+=3){
        read(triangle.a,i);read(triangle.b,i+1);read(triangle.c,i+2);
        triangle.closestPointToPoint(point,candidate);
        const d=candidate.distanceToSquared(point);
        if(d<best){best=d;hit=o;centre.copy(candidate);}
      }
    });
    if(!hit)return;
    if(!changed.has(hit)){
      const original=hit.geometry;
      hit.geometry=refine(original,getPreset().particleBudget);
      changed.set(hit,{original,rest:hit.geometry.attributes.position.array.slice()});
    }
    const g=hit.geometry,p=g.attributes.position,norm=g.attributes.normal,rest=changed.get(hit).rest;
    const axis=normal.clone().transformDirection(hit.matrixWorld.clone().invert());
    const local=hit.worldToLocal(centre);
    const strength=1-Math.exp(-energy*.57);
    const radius=.019+.031*strength, depth=.0018+.0074*strength;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      delta.subVectors(v,local);
      const d=delta.lengthSq()/(radius*radius);
      if(d>=1)continue;
      // Compressed centre, shallow raised shoulder, zero slope at the edge.
      const falloff=(1-d)**3*(1-2.15*d);
      const slope=-depth*(1-d)**2*(5.15-8.6*d)*2/(radius*radius);
      n.fromBufferAttribute(norm,i).normalize();
      n.addScaledVector(delta,-slope*n.dot(axis)).normalize();
      norm.setXYZ(i,n.x,n.y,n.z);
      v.addScaledVector(axis,depth*falloff);
      candidate.fromArray(rest,3*i);
      v.sub(candidate).clampLength(0,.012).add(candidate);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    norm.needsUpdate=p.needsUpdate=true;
    g.computeBoundingBox();g.computeBoundingSphere();return true;
  }
  function reset(){
    for(const [o,{original}] of changed){o.geometry.dispose();o.geometry=original;}
    changed.clear();
  }
  return {dent,reset};
}

// What a flame meets first, on the surfaces as they are drawn. The solids of the physics are
// coarser: the globe of the siphon and its foot make one block there, with the lamp inside it.
import * as THREE from 'three';

const LUMP=64;                       // triangles in a lump: they are only looked at if the ray meets its box
export function createSight(burn){
  const lumps=new WeakMap();         // geometry: Float32Array, six numbers for each lump
  function lumpsOf(geo){
    let boxes=lumps.get(geo);if(boxes)return boxes;
    const pos=geo.attributes.position,idx=geo.index,count=(idx??pos).count/3|0,n=Math.ceil(count/LUMP);
    boxes=new Float32Array(n*6);
    for(let c=0;c<n;c++){
      let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;
      for(let i=c*LUMP*3,end=Math.min(count,(c+1)*LUMP)*3;i<end;i++){
        const v=idx?idx.getX(i):i,x=pos.getX(v),y=pos.getY(v),z=pos.getZ(v);
        if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;
      }
      boxes.set([x0-1e-5,y0-1e-5,z0-1e-5,x1+1e-5,y1+1e-5,z1+1e-5],c*6);
    }
    lumps.set(geo,boxes);return boxes;
  }
  const o=new THREE.Vector3(),d=new THREE.Vector3(),inv=new THREE.Matrix4(),turn=new THREE.Matrix3(),
    a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),to=new THREE.Vector3();
  function meets(boxes,i,far){
    let t0=0,t1=far;
    for(let q=0;q<3;q++){
      const p=q===0?o.x:q===1?o.y:o.z,w=q===0?d.x:q===1?d.y:d.z,lo=boxes[i+q],hi=boxes[i+q+3];
      if(Math.abs(w)<1e-9){if(p<lo||p>hi)return false;continue;}
      const s=(lo-p)/w,e=(hi-p)/w;t0=Math.max(t0,Math.min(s,e));t1=Math.min(t1,Math.max(s,e));
      if(t0>t1)return false;
    }
    return true;
  }
  const whole=new Float32Array(6),best={t:0,mesh:null,grid:null,normal:new THREE.Vector3()};
  function look(mesh,g){
    for(let q=mesh;q;q=q.parent)if(!q.visible)return;
    const geo=mesh.geometry,pos=geo.attributes.position,idx=geo.index;
    // Seen from the mesh: distances along the ray stay those of the world.
    inv.copy(mesh.matrixWorld).invert();o.copy(from).applyMatrix4(inv);d.copy(way).applyMatrix3(turn.setFromMatrix4(inv));
    const box=geo.boundingBox??(geo.computeBoundingBox(),geo.boundingBox);
    whole[0]=box.min.x-1e-5;whole[1]=box.min.y-1e-5;whole[2]=box.min.z-1e-5;whole[3]=box.max.x+1e-5;whole[4]=box.max.y+1e-5;whole[5]=box.max.z+1e-5;
    if(!meets(whole,0,best.t))return;
    const boxes=lumpsOf(geo),count=(idx??pos).count/3|0;
    for(let l=0;l*6<boxes.length;l++){
      if(!meets(boxes,l*6,best.t))continue;
      for(let i=l*LUMP,end=Math.min(count,(l+1)*LUMP);i<end;i++){
        const v0=idx?idx.getX(i*3):i*3,v1=idx?idx.getX(i*3+1):i*3+1,v2=idx?idx.getX(i*3+2):i*3+2;
        a.fromBufferAttribute(pos,v0);b.fromBufferAttribute(pos,v1).sub(a);c.fromBufferAttribute(pos,v2).sub(a);
        n.crossVectors(b,c);const det=-d.dot(n);if(Math.abs(det)<1e-14)continue;
        to.subVectors(o,a);const t=to.dot(n)/det;if(t<=1e-4||t>=best.t)continue;
        to.cross(d);const u=c.dot(to)/det,v=-b.dot(to)/det;if(u<0||v<0||u+v>1)continue;
        best.t=t;best.mesh=mesh;best.grid=g;best.normal.copy(n);
      }
    }
  }
  const from=new THREE.Vector3(),way=new THREE.Vector3(),mid=new THREE.Vector3();
  // From a point, along a direction of length one. `skip` is the name of the thing in the hand.
  function ray(start,dir,length,skip){
    from.copy(start);way.copy(dir);best.t=length;best.mesh=null;
    for(const g of burn.grids){
      if(g.node){
        if(g.name===skip||g.owner?.broken||!g.node.visible)continue;
        mid.copy(g.centre).applyMatrix4(g.node.matrixWorld).sub(from);
        const along=Math.min(Math.max(mid.dot(way),0),best.t);
        if(mid.addScaledVector(way,-along).lengthSq()>g.reach*g.reach)continue;
      }
      for(const mesh of g.meshes)look(mesh,g);
    }
    if(!best.mesh)return null;
    const normal=best.normal.clone().applyMatrix3(turn.getNormalMatrix(best.mesh.matrixWorld)).normalize();
    if(normal.dot(way)>0)normal.negate();
    return {point:new THREE.Vector3().copy(from).addScaledVector(way,best.t),normal,distance:best.t,entry:best.grid.owner,mesh:best.mesh};
  }
  // While the kitchen loads: the boxes of everything.
  function prepare(){for(const g of burn.grids)for(const mesh of g.meshes)lumpsOf(mesh.geometry);}
  return {ray,prepare};
}

import * as T from 'three';

// The panel in the rendering, the player's footprint and Rapier all use
// the same exposed width. X, Z are the world origin of the local floor plan.
export function pocketDoors(root, doors, {X=0, Z=0, H=0, inset=.043, height=2.18, teal, oak, walnut, gold, grain=null}){
  // The leaf slides into a pocket. Clip each panel separately at the
  // jamb so the handle and inlay travel with the door at their own size.
  const leaves=doors.map(d=>{
    const leaf=new T.Group(), width=d.b-d.a-2*inset;
    const panels=[];
    const handle=-d.dir*(width/2-.15);
    for(const [w,h,t,x,y,col] of [
      [width,height,.05,0,height/2+.005,teal],
      [width-.22,.59,.064,0,.49,oak],
      [width-.22,height-1.1,.064,0,.4+height/2,oak],
      [.09,.34,.082,handle,1.04,walnut],
      [.038,.235,.14,handle,1.04,gold]
    ]){
      const m=new T.Mesh(new T.BoxGeometry(1,h,t),new T.MeshBasicMaterial({color:col,map:col===oak?grain:null}));
      m.position.y=y;
      m.userData.slidingPanel=true;
      panels.push({m,start:x-w/2,end:x+w/2});
      leaf.add(m);
    }
    if(d.x!=null)leaf.rotation.y=-Math.PI/2;
    const mid=(d.a+d.b)/2;
    leaf.position.set(d.x??mid,H,d.z??mid);
    root.add(leaf);
    return {...d,mid,width,leaf,panels,open:true,progress:1,span:0};
  });
  function touches(d,x,z,span=d.span){
    const along=d.x!=null?z:x;
    const center=d.mid+d.dir*(d.width-span)/2;
    return span>0 && Math.abs(d.x!=null?x-d.x:z-d.z)<.39 && Math.abs(along-center)<span/2+.32;
  }
  function animate(dt,player){
    for(const d of leaves){
      const progress=T.MathUtils.clamp(d.progress+(d.open?1:-1)*dt/.55,0,1);
      if(dt && progress===d.progress)continue;
      const offset=d.width*progress*progress*(3-2*progress);
      const span=Math.max(0,d.width-offset);
      if(!d.open && player && touches(d,player.x-X,player.z-Z,span)){
        d.open=true;
        continue;
      }
      d.progress=progress;
      d.span=span;
      for(const {m,start,end} of d.panels){
        const l=Math.max(-d.width/2,start+d.dir*offset);
        const r=Math.min(d.width/2,end+d.dir*offset);
        m.visible=r-l>.00001;
        m.scale.x=Math.max(.00001,r-l);
        m.position.x=(l+r)/2;
        // Crop the grain at the pocket instead of stretching it as the door moves.
        if(m.material.map && m.visible){
          const {position,normal,uv}=m.geometry.attributes;
          for(let i=0;i<uv.count;i++){
            const u=((position.getX(i)<0?l:r)-start-d.dir*offset)/(end-start);
            if(normal.getZ(i)) uv.setX(i,normal.getZ(i)>0?u:1-u);
          }
          uv.needsUpdate=true;
        }
      }
    }
  }
  animate(0);

  function near(p,yaw,pitch=0){
    const x=p.x-X,z=p.z-Z;
    const sx=-Math.sin(yaw), sz=-Math.cos(yaw);
    return leaves.find(d=>{
      const dx=(d.x??d.mid)-x, dz=(d.z??d.mid)-z;
      if (Math.hypot(dx,dz)>=1.48 || (d.open && touches(d,x,z,d.width))) return false;
      // Intersect the sightline with the actual doorway. Allow 8 cm for
      // the trim, without stealing E from the adjacent wall or switch.
      const along=d.x!=null ? dx/sx : dz/sz;
      if (!(along>0 && along<1.7)) return false;
      const offset=d.x!=null ? dz-sz*along : dx-sx*along;
      const y=(p.y ?? H+1.65)-H+along*Math.tan(pitch);
      return Math.abs(offset)<d.width/2+.08 && y>-.03 && y<height+.08;
    });
  }
  return {
    animate,
    panels:leaves.map(d=>d.panels[0].m),
    near,
    toggle(p,yaw,pitch){
      const d=near(p,yaw,pitch);
      if(!d)return false;
      d.open=!d.open;
      return true;
    },
    clear(x,z){
      x-=X;z-=Z;
      return !leaves.some(d=>touches(d,x,z));
    },
  };
}

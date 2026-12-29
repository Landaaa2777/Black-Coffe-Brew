// Private rooms use the existing café coordinates. Local +Z points to the sea.
// The front edge of the study meets the original landing at z=1.88.
import * as T from 'three';

const X=-7.4, Z=-7.12, H=3.36, slab=.17;
const cream=0xffe7be, teal=0x29655f, mint=0x85af95, terra=0xbf5838,
  oak=0xc38a55, walnut=0x623825, ink=0x283e3b, gold=0xf4b756, white=0xfff3da;
const doors=[
  {z:9,a:2.79,b:4.16,dir:-1},
  {x:2.7,a:2.45,b:3.94,dir:-1},
  {x:2.7,a:4.73,b:6.17,dir:1}
];

// For each plane keep only the exposed part of a face when two boxes
// end flush. Later finishes (trim, frames) take priority over plaster.
function shellGeometry(boxes){
  const pos=[],rgb=[],indices=[],planes=new Map(),color=new T.Color();
  for(let i=boxes.length-1;i>=0;i--){
    const {lo,hi,tint}=boxes[i];
    color.setHex(tint);
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const at=(sign>0?hi:lo)[axis], u=(axis+1)%3,v=(axis+2)%3;
      const key=axis+':'+sign+':'+Math.round(at*1e5);
      const plane=planes.get(key)??[];
      const face=[lo[u],lo[v],hi[u],hi[v]];
      let parts=[face];
      for(const [l,t,r,b] of plane){
        const next=[];
        for(const [x,y,X,Y] of parts){
          const a=Math.max(x,l),c=Math.min(X,r),d=Math.max(y,t),e=Math.min(Y,b);
          if(c<=a || e<=d){next.push([x,y,X,Y]);continue;}
          if(a>x)next.push([x,y,a,Y]);
          if(c<X)next.push([c,y,X,Y]);
          if(d>y)next.push([a,y,c,d]);
          if(e<Y)next.push([a,e,c,Y]);
        }
        parts=next;
        if(!parts.length)break;
      }
      plane.push(face);
      planes.set(key,plane);
      const light=.74+sign*[-.09,.22,.06][axis];
      for(const [x,y,X,Y] of parts){
        if(X-x<1e-5||Y-y<1e-5)continue;
        const start=pos.length/3;
        for(const [a,b] of [[x,y],[X,y],[X,Y],[x,Y]]){
          const p=[];
          p[axis]=at;p[u]=a;p[v]=b;
          const shade=light*(.74+.25*(p[1]-lo[1])/(hi[1]-lo[1]));
          pos.push(...p);
          rgb.push(color.r*shade,color.g*shade,color.b*shade);
        }
        for(const n of sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2])indices.push(start+n);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function buildResidence(parent){
  const root=new T.Group();
  root.name='BuenavistaResidence';
  root.position.set(X,0,Z);
  parent.add(root);
  const boxes=[],solids=[],ground=[];
  let level=H;
  // Batch the static joinery, plaster and furniture. Bake face shading and
  // lower-edge occlusion so the rooms don't depend on the old GLB lightmaps.
  function box(x,z,w,d,y,h,color,solid=false){
    if(solid) (level===H?solids:ground).push([x,z,x+w,z+d]);
    boxes.push({lo:[x,level+y,z],hi:[x+w,level+y+h,z+d],tint:color});
  }
  function wall(vertical,q,start,end,openings=[],color=cream,height=2.85){
    function strip(a,b,y,h,col,t=.13,solid=false){
      if(b-a<.001)return;
      if(vertical) box(q-t/2,a,t,b-a,y,h,col,solid);
      else box(a,q-t/2,b-a,t,y,h,col,solid);
    }
    function panel(a,b){
      strip(a,b,0,height,color,.13,true);
      strip(a,b,0,.14,walnut,.146);
      strip(a,b,height-.14,.14,oak,.15);
    }
    for(const [a,b,sill=0] of openings){
      panel(start,a);
      strip(a,b,2.25,height-2.25,color);
      strip(a,b,2.19,.07,walnut,.18);
      for(const u of [a,b-.043])strip(u,u+.043,0,2.22,walnut,.18,true);
      if(sill){
        strip(a,b,0,sill,color,.13,true);
        strip(a,b,sill,.075,oak,.24);
        for(let u=a+.72;u<b-.14;u+=.72)strip(u,u+.034,sill,2.22-sill,teal,.075);
        strip(a,b,1.95,.04,teal,.08);
      }
      start=b;
    }
    panel(start,end);
  }
  function books(x,z,n){
    for(let i=0;i<n;i++)box(x+i*.056,z,.051,.16,.8,.17+.034*(i%4),[teal,terra,oak,ink][i%4]);
  }
  function desk(x,z,w){
    box(x,z,w,.66,.72,.08,oak,true);
    for(const i of [x+.04,x+w-.11])for(const j of [z+.04,z+.54])box(i,j,.07,.07,0,.73,walnut);
    books(x+.09,z+.08,7);
    box(x+.63,z+.22,.36,.27,.801,.022,white);
    box(x+w-.25,z+.22,.12,.12,.8,.14,teal);
    box(x+.64,z+.82,.48,.44,0,.44,walnut,true);
    box(x+.64,z+1.2,.48,.06,.44,.45,teal);
    box(x+.64,z+.82,.48,.38,.44,.06,mint);
  }
  function wc(z){
    box(.13,z,.65,.51,0,.43,white,true);
    box(.11,z,.21,.51,.43,.43,white);
    box(.36,z+.07,.36,.37,.43,.025,teal);
    box(.12,z+1.18,.61,.67,0,.84,teal,true);
    box(.11,z+1.16,.65,.71,.84,.06,white);
    box(.14,z+1.41,.07,.07,.9,.18,gold);
    box(.08,z+1.16,.03,.7,1.17,.82,oak);
    box(.11,z+1.21,.02,.6,1.22,.72,0xbad4d0);
  }
  box(0,0,4.3,9,-.22,.21,walnut);
  for(let i=0;i<45;i++)box(0,i*.2,4.3,.198,-.012,.012,[oak,0xc79260,0xc08a59][i%3]);
  box(-.14,-.15,4.58,9.27,2.85,.15,cream);
  box(-.17,-.18,4.64,9.33,3,.065,terra);
  for(let i=0;i<10;i++)box(.12+i*.44,0,.09,9,2.76,.09,walnut);
  wall(false,0,0,4.3,[[.34,2.29,1],[3.03,4,.98]]);
  wall(true,0,0,9,[[.55,2.37,.91],[4.74,5.76,1.55],[7,8.48,.91]]);
  wall(true,4.3,0,9,[[.8,2.28,.98],[5.4,7.93,1]]);
  wall(false,4.3,0,2.7,[],mint);
  wall(false,6.6,0,2.7);
  wall(true,2.7,0,6.6,doors.slice(1).map(d=>[d.a,d.b]));
  wall(false,9,0,4.3,[[.37,2.16,1.02],[doors[0].a,doors[0].b]],teal);
  box(.13,.2,1.38,2,0,.31,walnut,true);
  box(.13,.2,1.38,2,.31,.22,white);
  box(.13,.91,1.38,1.29,.53,.075,teal);
  box(.13,1,1.38,.13,.605,.008,mint);
  box(.25,.3,1.13,.45,.53,.12,white);
  box(.2,3.62,1.51,.55,0,2.2,walnut,true);
  for(let i=0;i<3;i++){
    box(.23+i*.49,3.594,.465,.04,.09,2,oak);
    box(.61+i*.49,3.56,.035,.04,.94,.22,gold);
  }
  wc(4.53);
  // Keep the strip behind the chair open and put storage above the desk.
  desk(.19,6.75,1.88);
  box(.19,6.68,1.88,.26,1.58,.06,oak);
  for(let i=0;i<10;i++)box(.36+i*.082,6.69,.077,.18,1.64,.22+.04*(i%3),[terra,teal,walnut][i%3]);
  // Low sea-facing benches stay away from the top of the stairs.
  for(const x of [4.9,8.47]){
    box(x,15.66,2,.5,0,.41,teal,true);
    for(let j=0;j<4;j++)box(x-.03,15.65+j*.13,2.06,.12,.41,.055,oak);
  }
  // Service wing below the studio opens onto the street path.
  level=slab;
  box(0,0,4.3,9,-.47,.47,0xb88b68);
  for(let j=0;j<18;j++)for(let i=0;i<8;i++)
    box(i*.5375,j*.5,.528,.489,0,.012,(i+j)%2?0xe6c9a7:0xeacdac);
  wall(false,0,0,4.3,[[.6,2.1,1.15]],cream,3);
  wall(true,4.3,0,9,[[5.52,7.52,.73]],cream,3);
  wall(true,0,0,9,[[.72,2.53,1.1],[5.37,6.64,.8],[6.91,8.71]],teal,3);
  wall(false,9,0,4.3,[[.45,2.12,1.1]],cream,3);
  wall(false,2.68,0,2.7);
  wall(false,5,0,4.3,[[2.86,4.16]]);
  wall(true,2.7,0,5,[[.9,2.18],[3.21,4.48]]);
  desk(.16,.23,1.98);
  wc(2.91);
  box(3.42,6.24,.6,2.18,0,.46,teal,true);
  box(3.38,6.2,.68,2.26,.46,.06,oak);
  for(const i of [0,1,2]){
    box(.42+i*.69,5.36,.59,.57,0,.59,terra,true);
    for(let j=0;j<4;j++)box(.46+i*.69+j*.11,5.43,.15,.4,.59,.29+.11*((i+j)%3),j%2?mint:teal);
  }
  // Threshold between the sloping path and level tiled floor.
  box(-.65,6.91,.65,1.8,-.19,.19,oak);
  const shell=new T.Mesh(shellGeometry(boxes),new T.MeshBasicMaterial({vertexColors:true}));
  shell.name='Residence_shell';
  root.add(shell);
  // The leaf slides into a pocket. Clip each panel separately at the
  // jamb so the handle and inlay travel with the door at their own size.
  const leaves=doors.map(d=>{
    const leaf=new T.Group(), width=d.b-d.a-.086;
    const panels=[];
    const handle=-d.dir*(width/2-.15);
    for(const [w,h,t,x,y,col] of [
      [width,2.18,.05,0,1.095,teal],
      [width-.22,.59,.064,0,.49,oak],
      [width-.22,1.08,.064,0,1.49,oak],
      [.09,.34,.082,handle,1.04,walnut],
      [.038,.235,.14,handle,1.04,gold]
    ]){
      const m=new T.Mesh(new T.BoxGeometry(1,h,t),new T.MeshBasicMaterial({color:col}));
      m.position.y=y;
      m.userData.slidingPanel=true;
      panels.push({m,start:x-w/2,end:x+w/2});
      leaf.add(m);
    }
    if(d.x)leaf.rotation.y=-Math.PI/2;
    const mid=(d.a+d.b)/2;
    leaf.position.set(d.x??mid,H,d.z??mid);
    root.add(leaf);
    return {...d,mid,width,leaf,panels,open:true,progress:1,span:0};
  });
  function touches(d,x,z,span=d.span){
    const along=d.x?z:x;
    const center=d.mid+d.dir*(d.width-span)/2;
    return span>0 && Math.abs(d.x?x-d.x:z-d.z)<.39 && Math.abs(along-center)<span/2+.32;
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
      }
    }
  }
  animate(0);

  function near(p,yaw){
    const x=p.x-X,z=p.z-Z;
    return leaves.find(d=>{
      const dx=x-(d.x??d.mid), dz=z-(d.z??d.mid);
      const distance=Math.hypot(dx,dz);
      return distance<1.48 && dx*Math.sin(yaw)+dz*Math.cos(yaw)>distance*.62;
    });
  }
  root.controller={
    animate,
    panels:leaves.map(d=>d.panels[0].m),
    near,
    toggle(p,yaw){
      const d=near(p,yaw);
      if(!d)return false;
      if(d.open&&touches(d,p.x-X,p.z-Z,d.width)) return false;
      d.open=!d.open;
      return true;
    },
    clear(x,z){
      x-=X;z-=Z;
      return !solids.some(([a,b,c,e])=>x>a-.32&&x<c+.32&&z>b-.32&&z<e+.32)
        &&!leaves.some(d=>touches(d,x,z));
    },
    ground:ground.map(([a,b,c,e])=>({minX:X+a-.32,maxX:X+c+.32,minZ:Z+b-.32,maxZ:Z+e+.32})),
    rooms:[
      {minX:X,maxX:X+4.3,minZ:Z,maxZ:Z+9},
      {minX:-8.98,maxX:-7.27,minZ:.24,maxZ:2.56}
    ]
  };
  return root.controller;
}

export function inResidence(x,z){
  return (x>X+.32&&x<X+3.98&&z>Z+.32&&z<=1.88)||
    (x>-4.25&&x<-3.59&&z>1.5&&z<2.3);
}
export function residenceFloor(x,z){
  return x>=X-.65&&x<=X+4.3&&z>=Z&&z<=1.88?slab:null;
}

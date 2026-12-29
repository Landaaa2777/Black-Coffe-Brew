// Private rooms use the existing café coordinates. Local +Z points to the sea.
// The front edge of the study meets the original landing at z=1.88.
import * as T from 'three';

const X=-7.4, Z=-7.12, H=3.36, slab=.17;
const cream=0xffe7be, teal=0x29655f, mint=0x85af95, terra=0xbf5838,
  oak=0xc38a55, walnut=0x623825, ink=0x283e3b, gold=0xf4b756, white=0xfff3da;
const doors=[
  {z:9,a:2.79,b:4.16,dir:-1},
  {x:2.7,a:2.58,b:3.9,dir:-1},
  {x:2.7,a:4.81,b:6.08,dir:1}
];

export function buildResidence(parent){
  const root=new T.Group();
  root.name='BuenavistaResidence';
  root.position.set(X,0,Z);
  parent.add(root);
  const cube=new T.BoxGeometry(), pos=[],rgb=[],indices=[], solids=[],ground=[];
  const c=new T.Color();
  let level=H;
  // Batch the static joinery, plaster and furniture. Bake face shading and
  // lower-edge occlusion so the rooms don't depend on the old GLB lightmaps.
  function box(x,z,w,d,y,h,color,solid=false){
    if(solid) (level===H?solids:ground).push([x,z,x+w,z+d]);
    const start=pos.length/3;
    const {position:p,normal:n}=cube.attributes;
    c.setHex(color);
    for(let i=0;i<p.count;i++){
      const t=p.getY(i)+.5;
      const shade=(.74+.22*n.getY(i)-.09*n.getX(i)+.06*n.getZ(i))*(t ? .99 : .74);
      pos.push(x+w*(p.getX(i)+.5),level+y+h*t,z+d*(p.getZ(i)+.5));
      rgb.push(c.r*shade,c.g*shade,c.b*shade);
    }
    for(const i of cube.index.array) indices.push(start+i);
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
  box(.22,.2,1.38,2,0,.31,walnut,true);
  box(.22,.2,1.38,2,.31,.22,white);
  box(.22,.91,1.38,1.29,.53,.075,teal);
  box(.22,1,1.38,.13,.605,.008,mint);
  box(.34,.3,1.13,.45,.53,.12,white);
  box(.2,3.62,1.51,.55,0,2.2,walnut,true);
  for(let i=0;i<3;i++){
    box(.23+i*.49,3.594,.465,.04,.09,2,oak);
    box(.61+i*.49,3.56,.035,.04,.94,.22,gold);
  }
  wc(4.53);
  desk(.19,6.84,1.88);
  box(.16,8.52,1.92,.32,0,.94,teal,true);
  box(.12,8.49,2,.38,.94,.05,oak);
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
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const shell=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}));
  shell.name='Residence_shell';
  root.add(shell);
  cube.dispose();
  const leaves=doors.map(d=>{
    const leaf=new T.Group(), width=d.b-d.a-.08;
    for(const [w,h,t,x,y,col] of [[width,2.19,.05,0,1.095,teal],[width-.16,1.68,.065,0,1.16,oak],[.055,.24,.14,-d.dir*(width/2-.15),1,gold]]){
      const m=new T.Mesh(new T.BoxGeometry(w,h,t),new T.MeshBasicMaterial({color:col}));
      m.position.set(x,y,0);leaf.add(m);
    }
    if(d.x)leaf.rotation.y=-Math.PI/2;
    root.add(leaf);
    const mid=(d.a+d.b)/2;
    return {...d,mid,width,leaf,open:true,amount:1};
  });
  function animate(dt){
    for(const d of leaves){
      d.amount=T.MathUtils.clamp(d.amount+(d.open?1:-1)*dt*3,0,1);
      const q=d.mid+d.dir*d.width*d.amount/2;
      d.leaf.position.set(d.x??q,H,d.z??q);
      d.leaf.scale.x=Math.max(.001,1-d.amount);
      d.leaf.visible=d.amount<1;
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
  function touches(d,x,z){
    const a=d.x?z:x;
    return Math.abs(d.x?x-d.x:z-d.z)<.37&&a>d.a-.32&&a<d.b+.32;
  }
  root.controller={
    animate,
    near,
    toggle(p,yaw){
      const d=near(p,yaw);
      if(!d)return false;
      if(d.open&&touches(d,p.x-X,p.z-Z)) return false;
      d.open=!d.open;
      return true;
    },
    clear(x,z){
      x-=X;z-=Z;
      return !solids.some(([a,b,c,e])=>x>a-.32&&x<c+.32&&z>b-.32&&z<e+.32)
        &&!leaves.some(d=>!d.open&&touches(d,x,z));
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

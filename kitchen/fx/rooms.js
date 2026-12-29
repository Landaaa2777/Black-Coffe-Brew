// Rooms made of boxes: plaster, trim, window frames and furniture, batched
// into one mesh with its shading baked into the vertices. Shared by the
// rooms beside the café (residence.js) and the owner's flat (apartment.js).
import * as T from 'three';

export const cream=0xffe7be, teal=0x29655f, mint=0x85af95, terra=0xbf5838,
  oak=0xc38a55, walnut=0x623825, ink=0x283e3b, gold=0xf4b756, white=0xfff3da;

// For each plane keep only the exposed part of a face when two boxes
// end flush. Later finishes (trim, frames) take priority over plaster.
export function shellGeometry(boxes){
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

// The same light for a model that is not made of boxes (apartment.js).
export const faceLight=(nx,ny,nz)=>.74-.09*nx+.22*ny+.06*nz;

// Boxes are placed in the plan of the room: x, z, width, depth, then the
// height above `kit.level` and how tall. `top` is the storey whose blockers
// go to `solids`; those of any other level go to `ground`.
export function roomKit(top){
  const boxes=[],solids=[],ground=[];
  const kit={boxes,solids,ground,level:top,box,wall,books,desk,wc,bed,wardrobe};
  function box(x,z,w,d,y,h,color,solid=false){
    if(solid) (kit.level===top?solids:ground).push([x,z,x+w,z+d]);
    boxes.push({lo:[x,kit.level+y,z],hi:[x+w,kit.level+y+h,z+d],tint:color});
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
  // The bed has its head at `z` and its side against the wall at `x`.
  // The mattress is .53 high; the quilt on it, .605.
  function bed(x,z){
    box(x,z,1.38,2,0,.31,walnut,true);
    box(x,z,1.38,2,.31,.22,white);
    box(x,z+.71,1.38,1.29,.53,.075,teal);
    box(x,z+.8,1.38,.13,.605,.008,mint);
    box(x+.12,z+.1,1.13,.45,.53,.12,white);
  }
  // Three doors that face -Z.
  function wardrobe(x,z){
    box(x,z,1.51,.55,0,2.2,walnut,true);
    for(let i=0;i<3;i++){
      box(x+.03+i*.49,z-.026,.465,.04,.09,2,oak);
      box(x+.41+i*.49,z-.06,.035,.04,.94,.22,gold);
    }
  }
  return kit;
}

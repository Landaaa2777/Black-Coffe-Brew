// The owner's flat: a bedroom, a bathroom and a living room. It is the set
// of the first film (idle/world.js): nobody walks it, so it blocks nothing.
// The bedroom is the one that used to be beside the café (residence.js),
// with the same walls, windows, bed and wardrobe. What stands in the living
// room, the quilt and the door leaves are models/apartment.glb
// (models/src/apartment.sculta). Local +Z is the way out.
// It is seen before dawn and then in the morning: `hour(0)` and `hour(1)`.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {roomKit,shellGeometry,faceLight,cream,teal,mint,terra,oak,walnut,ink,gold,white} from './rooms.js';

const W=6.9, D=6.6, wallX=2.7;
// Doorways: out of the bedroom, into the bathroom, and out of the flat.
const room=[2.9,3.9], bath=[5.05,6.05], out=[4.6,5.6];
const BED={x:.13,z:.2};
const tints={apt_teal:teal,apt_mint:mint,apt_terra:terra,apt_oak:oak,apt_walnut:walnut,
  apt_ink:ink,apt_gold:gold,apt_cream:cream,apt_white:white,apt_screen:0x171c21};
// Where each piece of the model stands: x, y, z and its turn.
const SPOTS={
  sofa:[6.39,0,1.55,-Math.PI/2],
  rug:[5.05,0,1.55,Math.PI/2],
  table:[5.2,.018,1.55,Math.PI/2],
  tv:[3,0,1.3,Math.PI/2],
  lamp:[6.5,0,2.9,0],
  cover:[BED.x+.69,.545,BED.z+1.355,0],
};
// The leaves hang on their hinges. Shut, the one of the bathroom; open into
// the bedroom, the one the owner comes out by.
const SHUT=0, HINGES={
  bedroom:[wallX,room[1]-.05,Math.PI-.16],
  bathroom:[wallX,bath[0]+.05,-Math.PI/2],
  front:[out[0]+.05,D,SHUT],
};

// The morning outside every window, and beyond the front door.
const NIGHT={walls:new T.Color(0x7486bd),sky:new T.Color(0x5a78bd),lamp:new T.Color(0x6a6a86)}, DAY=new T.Color(0xffffff), LAMP=new T.Color(0xfff0c8);
function daylight(){
  const c=document.createElement('canvas');
  c.width=8;c.height=128;
  const g=c.getContext('2d'), l=g.createLinearGradient(0,0,0,128);
  l.addColorStop(0,'#cfe6f2');l.addColorStop(.55,'#fdf1d6');l.addColorStop(1,'#ffe2b0');
  g.fillStyle=l;g.fillRect(0,0,8,128);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,toneMapped:false,fog:false,side:T.DoubleSide});
}

// The model takes the baked light of the rooms: one colour for each
// material, by the way each face looks and how high it is.
function finish(node,flat,glow){
  node.updateWorldMatrix(true,true);
  const turn=new T.Matrix3(), n=new T.Vector3(), color=new T.Color();
  node.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.material.name;
    if(name==='apt_glow'){o.material=glow;return;}
    if(tints[name]!=null)color.setHex(tints[name]); else color.copy(o.material.color);
    const g=toCreasedNormals(o.geometry,Math.PI*40/180);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox, tall=Math.max(.001,max.y-min.y);
    const at=g.attributes.position, normal=g.attributes.normal, rgb=new Float32Array(at.count*3);
    turn.getNormalMatrix(o.matrixWorld);
    for(let i=0;i<at.count;i++){
      n.fromBufferAttribute(normal,i).applyMatrix3(turn).normalize();
      const shade=faceLight(n.x,n.y,n.z)*(.8+.2*(at.getY(i)-min.y)/tall);
      rgb[i*3]=color.r*shade;rgb[i*3+1]=color.g*shade;rgb[i*3+2]=color.b*shade;
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    o.geometry=g;
    o.material=flat;
  });
}

export function buildApartment(){
  const root=new T.Group();
  root.name='Owner_Flat';
  const kit=roomKit(0), {box,wall,wc,bed,wardrobe}=kit;
  box(0,0,W,D,-.22,.21,walnut);
  for(let i=0;i<33;i++)box(0,i*.2,W,.198,-.012,.012,[oak,0xc79260,0xc08a59][i%3]);
  box(-.14,-.15,W+.28,D+.3,2.85,.15,cream);
  for(let i=0;i<16;i++)box(.12+i*.44,0,.09,D,2.76,.09,walnut);
  // Outer walls, with [from, to, sill] for each window.
  const windows={back:[[.34,2.29,1],[3.7,5.9,1]],left:[[.55,2.37,.91],[4.74,5.76,1.55]],right:[[.8,2.28,.98]]};
  wall(false,0,0,W,windows.back);
  wall(true,0,0,D,windows.left);
  wall(true,W,0,D,windows.right);
  wall(false,D,0,W,[out],teal);
  // The landing outside the front door.
  box(out[0]-1.7,D+.065,4.4,1.5,-.22,.21,0xd9c7a8);
  // The bedroom and the bathroom, one behind the other, open to the living room.
  wall(false,4.3,0,wallX,[],mint);
  wall(true,wallX,0,D,[room,bath]);
  bed(BED.x,BED.z);
  wardrobe(.2,3.62);
  wc(4.53);
  const flat=new T.MeshBasicMaterial({vertexColors:true,fog:false});
  const glow=new T.MeshBasicMaterial({color:0xfff0c8,toneMapped:false,fog:false});
  const shell=new T.Mesh(shellGeometry(kit.boxes),flat);
  shell.name='Flat_shell';
  root.add(shell);

  const sky=daylight();
  function pane(w,h,x,y,z,turn){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),sky);
    m.position.set(x,y,z);
    m.rotation.y=turn;
    root.add(m);
  }
  for(const [a,b,sill] of windows.back)pane(b-a,2.22-sill,(a+b)/2,(2.22+sill)/2,-.07,0);
  for(const [a,b,sill] of windows.left)pane(b-a,2.22-sill,-.07,(2.22+sill)/2,(a+b)/2,Math.PI/2);
  for(const [a,b,sill] of windows.right)pane(b-a,2.22-sill,W+.07,(2.22+sill)/2,(a+b)/2,-Math.PI/2);
  pane(4.4,3.4,(out[0]+out[1])/2,1.5,D+1.5,Math.PI);

  // The pieces come a moment later; the film waits for `ready`.
  const flatSet={root,cover:null,door:null,
    bed:{x:BED.x+.69,head:BED.z+.3,foot:BED.z+1.92,top:.53,edge:BED.x+1.38,quilt:.605},
    way:[[2.2,3.3],[3.3,3.42],[5.1,5.9]],
    exit:[(out[0]+out[1])/2,D+1.1],
    views:{bed:[2.3,1.72,2.75],face:[BED.x+1.22,1.16,BED.z+.98],room:[2.36,1.5,.42],hands:[2.42,1.2,1.62],living:[3.78,1.78,.36],across:[5,1.05,4.6]},
    hour(u){
      flat.color.lerpColors(NIGHT.walls,DAY,u);
      sky.color.lerpColors(NIGHT.sky,DAY,u);
      glow.color.lerpColors(NIGHT.lamp,LAMP,u);
    },
    open(u){ if(flatSet.door)flatSet.door.rotation.y=SHUT-1.85*u; },
    ready:null,
  };
  flatSet.ready=new GLTFLoader().loadAsync(new URL('models/apartment.glb',document.baseURI).href).then(g=>{
    const scene=g.scene;
    for(const [name,[x,y,z,turn]] of Object.entries(SPOTS)){
      const node=scene.getObjectByName(name);
      if(!node)continue;
      node.position.set(x,y,z);
      node.rotation.set(0,turn,0);
      root.add(node);
      finish(node,flat,glow);
    }
    flatSet.cover=root.getObjectByName('cover')??null;
    const leaf=scene.getObjectByName('door');
    if(leaf)for(const [name,[x,z,turn]] of Object.entries(HINGES)){
      const door=name==='front'?leaf:leaf.clone();
      door.name='Flat_door_'+name;
      door.position.set(x,0,z);
      door.rotation.set(0,turn,0);
      root.add(door);
      if(name==='front')flatSet.door=door;
    }
    // The front leaf is shaded shut, the way it is seen for longest.
    for(const name of Object.keys(HINGES)){const door=root.getObjectByName('Flat_door_'+name);if(door)finish(door,flat,glow);}
  }).catch(()=>{ /* no model: bare rooms */ });
  return flatSet;
}

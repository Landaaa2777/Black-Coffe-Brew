// The café the owner was let go from, as they go back to it with their eyes
// shut: the bar, the shelf behind it and the sign. It is the set of a memory
// in the first film (idle/world.js › wake): nobody walks it. `taken(true)` is
// the same place a Monday later, with the rival's sign and its white light.
// The bar runs along X; who serves stands at `spots.behind`, looking at +Z.
import * as T from 'three';
import {roomKit,shellGeometry,cream,teal,mint,terra,oak,walnut,ink,gold,white} from './rooms.js';

const W=6.4, D=6, BAR=1.06, steel=0xb9c0c6, black=0x15181c;

function picture(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
const letters=(g,text,x,y,most,size,font='sans-serif')=>{
  do{g.font=`800 ${size}px ${font}`;size-=2;}while(g.measureText(text).width>most && size>10);
  g.fillText(text,x,y);
};

/* What they were given: a long envelope with the company's stamp. It lies flat, its face up. */
export function buildEnvelope(){
  const face=picture(256,128,(g,w,h)=>{
    g.fillStyle='#efe5cf';g.fillRect(0,0,w,h);
    g.strokeStyle='#cbbd9f';g.lineWidth=2;
    g.beginPath();g.moveTo(0,0);g.lineTo(w/2,h*.56);g.lineTo(w,0);g.stroke();
    g.strokeStyle=g.fillStyle='#a8321e';g.lineWidth=4;
    g.textAlign='center';g.textBaseline='middle';
    g.save();g.translate(w*.5,h*.74);g.rotate(-.05);
    g.strokeRect(-74,-19,148,38);letters(g,'MegaBrew Corp.',0,1,132,24);
    g.restore();
  });
  const side=new T.MeshBasicMaterial({color:0xd9ccb0,fog:false});
  const top=new T.MeshBasicMaterial({map:face,fog:false});
  const m=new T.Mesh(new T.BoxGeometry(.24,.014,.12),[side,side,top,side,side,side]);
  m.name='Severance';
  return m;
}

export function buildOldJob(){
  const root=new T.Group();
  root.name='Old_Job';
  const kit=roomKit(0), {box,wall}=kit, x0=-W/2, z0=-1.75;
  box(x0,z0,W,D,-.2,.2,walnut);
  for(let i=0;i<Math.ceil(D/.24);i++)box(x0,z0+i*.24,W,.238,-.012,.012,[oak,0xc79260,0xbb8350][i%3]);
  box(x0,z0,W,D,2.85,.15,cream);
  wall(false,z0,x0,-x0,[],teal);
  wall(true,x0,z0,z0+D,[[1.2,3.2,1]]);
  wall(true,-x0,z0,z0+D);
  wall(false,z0+D,x0,-x0);
  // The bar: a wooden front, a dark top, and the step of the customers' side.
  box(-2,-.3,4,.62,0,BAR-.05,oak);
  for(let i=0;i<10;i++)box(-1.96+i*.4,.31,.34,.02,.14,.78,walnut);
  box(-2.06,-.36,4.12,.76,BAR-.05,.05,walnut);
  // Behind it: a counter, two shelves and what is on them.
  box(-2.4,z0+.07,4.8,.42,0,.9,walnut);
  box(-2.42,z0+.06,4.84,.46,.9,.04,cream);
  for(const y of [1.42,1.8]){
    box(-2.3,z0+.07,1.95,.24,y,.03,oak);
    box(.35,z0+.07,1.95,.24,y,.03,oak);
    for(let i=0;i<9;i++){
      const tall=i%3===2, tint=[white,mint,terra,gold][(i+(y>1.5?1:0))%4];
      for(const x of [-2.2,.45])box(x+i*.2,z0+.13,tall?.1:.085,tall?.1:.085,y+.03,tall?.19:.085,tint);
    }
  }
  // The espresso machine of the place and its cups, to one side so as not to hide who serves.
  box(-1.75,-.25,.82,.46,BAR,.1,black);
  box(-1.75,-.25,.82,.3,BAR+.1,.42,steel);
  box(-1.72,-.05,.76,.26,BAR+.36,.14,steel);
  box(-1.77,-.27,.86,.5,BAR+.5,.04,terra);
  for(const x of [-1.56,-1.2])box(x,.03,.09,.12,BAR+.28,.08,ink);
  for(let i=0;i<5;i++)box(-1.68+i*.15,-.18,.085,.085,BAR+.54,.075,white);
  box(1.15,-.2,.34,.3,BAR,.02,walnut);
  for(let i=0;i<3;i++)box(1.19+i*.1,-.12,.075,.14,BAR+.02,.055,gold);
  for(const x of [.05,.75])box(x,.12,.08,.08,BAR,.07,white);

  const flat=new T.MeshBasicMaterial({vertexColors:true,fog:false});
  const shell=new T.Mesh(shellGeometry(kit.boxes),flat);
  shell.name='Old_Job_shell';
  root.add(shell);
  const day=new T.MeshBasicMaterial({color:0xffe9bd,toneMapped:false,fog:false,side:T.DoubleSide});
  const window=new T.Mesh(new T.PlaneGeometry(2,1.22),day);
  window.position.set(x0-.07,1.61,2.2);
  window.rotation.y=Math.PI/2;
  root.add(window);

  // The sign over the shelves: the chalk board of the place, and the one that took its room.
  const board=(w,h,map,y)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,fog:false,toneMapped:false}));
    m.position.set(0,y,z0+.1);
    root.add(m);
    return m;
  };
  const ours=board(1.5,.62,picture(512,212,(g,w,h)=>{
    g.fillStyle='#6b4326';g.fillRect(0,0,w,h);
    g.fillStyle='#22302c';g.fillRect(12,12,w-24,h-24);
    g.fillStyle='#f0e6d0';g.textAlign='center';g.textBaseline='middle';
    letters(g,'Café',w/2,h*.4,w*.7,92,'Georgia, serif');
    g.strokeStyle='#e0a53c';g.lineWidth=5;
    g.beginPath();g.moveTo(w*.3,h*.72);g.quadraticCurveTo(w*.5,h*.84,w*.7,h*.72);g.stroke();
  }),2.36);
  const theirs=board(2.1,.62,picture(640,190,(g,w,h)=>{
    g.fillStyle='#0f1216';g.fillRect(0,0,w,h);
    g.fillStyle='#39ff7a';g.fillRect(0,h-16,w,16);
    g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';
    letters(g,'MegaBrew',w/2,h*.44,w*.84,120);
  }),2.36);
  theirs.visible=false;

  return {root,
    spots:{behind:[.35,-.78],guests:[[-1.02,.98],[1.12,.92]],out:[1.3,1.5],boss:[.72,1.62]},
    views:{bar:[-.55,1.62,3.2],barLook:[.3,1.34,-.5],hands:[.95,1.5,3.0],handsLook:[1.14,1.17,1.5]},
    taken(on){
      ours.visible=!on;
      theirs.visible=on;
      flat.color.setHex(on?0xb9c8d6:0xffffff);
      day.color.setHex(on?0xe4eef6:0xffe9bd);
    },
  };
}

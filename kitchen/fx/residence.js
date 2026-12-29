// Private rooms use the existing café coordinates. Local +Z points to the sea.
// The front edge of the study meets the original landing at z=1.88.
import * as T from 'three';
import {pocketDoors} from './pocket-doors.js';
import {roomKit,shellGeometry,cream,teal,mint,terra,oak,walnut,gold} from './rooms.js';

const X=-7.4, Z=-7.12, H=3.36, slab=.17, serviceDepth=5;
const doors=[
  {z:9,a:2.79,b:4.16,dir:-1},
  {x:2.7,a:2.45,b:3.94,dir:-1},
  {x:2.7,a:4.73,b:6.17,dir:1}
];

export function buildResidence(parent){
  const root=new T.Group();
  root.name='BuenavistaResidence';
  root.position.set(X,0,Z);
  parent.add(root);
  // Batch the static joinery, plaster and furniture. Bake face shading and
  // lower-edge occlusion so the rooms don't depend on the old GLB lightmaps.
  const kit=roomKit(H);
  const {boxes,solids,ground,box,wall,desk,wc}=kit;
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
  // The back room is empty: its bed and wardrobe went to the owner's flat
  // (apartment.js).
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
  kit.level=slab;
  box(0,0,4.3,9,-.47,.47,0xb88b68);
  for(let j=0;j<18;j++)for(let i=0;i<8;i++)
    box(i*.5375,j*.5,.528,.489,0,.012,(i+j)%2?0xe6c9a7:0xeacdac);
  wall(false,0,0,4.3,[[.6,2.1,1.15]],cream,3);
  wall(true,4.3,0,9,[[5.52,7.52,.73]],cream,3);
  wall(true,0,0,9,[[.72,2.53,1.1],[5.37,6.64,.8],[6.91,8.71]],teal,3);
  wall(false,9,0,4.3,[[.45,2.12,1.1]],cream,3);
  wall(false,2.68,0,2.7);
  wall(false,serviceDepth,0,4.3,[[2.86,4.16]]);
  wall(true,2.7,0,serviceDepth,[[.9,2.18],[3.21,4.48]]);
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
  const sliders=pocketDoors(root,doors,{X,Z,H,teal,oak,walnut,gold});
  root.controller={
    ...sliders,
    clear(x,z){
      return sliders.clear(x,z) && !solids.some(([a,b,c,e])=>x-X>a-.32&&x-X<c+.32&&z-Z>b-.32&&z-Z<e+.32);
    },
    ground:ground.map(([a,b,c,e])=>({minX:X+a-.32,maxX:X+c+.32,minZ:Z+b-.32,maxZ:Z+e+.32})),
    // Enclosed rooms for the daylight cycle [x0,z0,x1,z1,y0,y1]. Keep the
    // ground patio, stairs and deck outside. Include both ceiling undersides.
    interiors:[
      [X,Z,X+4.3,Z+serviceDepth,slab-.01,H-.21],
      [X,Z,X+4.3,Z+9,H-.01,H+2.86]
    ],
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

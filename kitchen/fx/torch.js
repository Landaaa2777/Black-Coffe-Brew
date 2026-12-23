import * as T from 'three';
import {group,cyl,box,ring,shell,pipe,finish} from './wares.js';

// The kitchen torch: a small refillable gas tank to hold in the fist, with a burner tube that
// points forward. It stands on its foot. +x is where the flame goes.
export const AIM=new T.Vector3(1,.16,0).normalize();
export function buildTorch(scene,M,at,yaw){
  const node=group(scene,...at,'Torch');node.rotation.y=yaw;node.userData.part='Torch';
  const red=finish(0x7c1410,.62,.3,{clearcoat:.8}),black=finish(0x1b1a1a,.05,.52),steel=finish(0xcfcac2,.96,.27),dark=finish(0x4a4644,.9,.42);
  red.name='Torch enamel';black.name='Torch grip';steel.name='Torch steel';dark.name='Torch burner';
  cyl(node,black,.031,.009,.0045);ring(node,black,.0295,.0022,.009);
  shell(node,red,[[0,.0088],[.0225,.0088],[.0238,.012],[.0238,.066],[.0215,.074],[.0165,.0795],[0,.0795]]);
  ring(node,steel,.0237,.0009,.0145);ring(node,steel,.0237,.0009,.0635);
  cyl(node,steel,.004,.003,.0075,.012,0);
  // The head: grip, trigger, gas dial, and the tube with its air holes.
  cyl(node,black,.0158,.030,.0935);cyl(node,M.brass,.0166,.004,.0805);
  const head=group(node,0,.104);head.rotation.z=Math.atan2(AIM.y,AIM.x);
  const bar=(m,r1,r2,x0,x1)=>{const o=cyl(head,m,(r1+r2)/2,x1-x0,0);o.geometry.dispose();o.geometry=new T.CylinderGeometry(r2,r1,x1-x0,28);o.rotation.z=-Math.PI/2;o.position.set((x0+x1)/2,0,0);return o;};
  bar(black,.0148,.0142,-.021,.016);bar(M.brass,.0108,.0108,.016,.021);bar(steel,.0084,.0084,.021,.049);
  bar(dark,.0098,.0106,.049,.0725);
  const bore=bar(M.black,.0082,.0082,.0716,.0729);bore.name='Torch_Bore';
  for(let i=0;i<8;i++){const a=i*Math.PI/4,o=box(head,M.black,.0062,.0016,.0024,.0335,.0082*Math.sin(a),.0082*Math.cos(a),.0004);o.rotation.x=-a+Math.PI/2;}
  const trigger=group(head,-.0195,.0025);box(trigger,red,.0075,.0135,.0125,-.003,0,0,.002);
  const dial=cyl(head,steel,.0062,.0085,-.0165,-.004,0);
  pipe(head,steel,.0008,[[.052,.0125,0],[.066,.0128,0],[.0735,.0088,0],[.0745,.0045,0]]);   // the spark electrode
  const muzzle=group(head,.0732,0);muzzle.name='anc_torch';
  node.traverse(o=>{o.layers.set(1);if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  // From the foot of the torch to its muzzle, in its own frame.
  const reach=new T.Vector3(0,.104,0).addScaledVector(AIM,.0732);
  return {node,muzzle,trigger,dial,reach,press(on){trigger.position.x=on?-.0165:-.0195;}};
}

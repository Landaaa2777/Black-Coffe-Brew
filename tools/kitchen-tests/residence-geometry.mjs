import assert from 'node:assert/strict';
import * as T from 'three';
import {buildResidence} from '../../kitchen/fx/residence.js';

// No browser required. The static shell emits one indexed quad per rectangle.
// Check each rectangle against its neighbours on the same oriented plane.
const root = new T.Group();
const controller = buildResidence(root);
const g = root.getObjectByName('Residence_shell').geometry;
const planes = new Map();
for(let i=0;i<g.index.count;i+=6){
  const bounds=new T.Box3();
  for(let j=0;j<6;j++)bounds.expandByPoint(new T.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i+j)));
  const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,g.index.getX(i)).toArray();
  const k=n.findIndex(x=>Math.abs(x)>.999);
  assert.notEqual(k,-1,'Expected axis-aligned, nondegenerate quad');
  const lo=bounds.min.toArray(),hi=bounds.max.toArray();
  const id=[k,Math.sign(n[k]),lo[k].toFixed(5)].join(':');
  const list=planes.get(id)||[];
  for(const [a,b] of list){
    const overlap=lo.map((v,j)=>Math.min(b[j],hi[j])-Math.max(v,a[j])).filter((_,j)=>j!==k);
    assert.ok(Math.min(...overlap)<.00001,'Overlapping faces at '+id);
  }
  list.push([lo,hi]);
  planes.set(id,list);
}

// Measure the animated passage, including a reversal mid-stroke. A visible
// handle must travel with the leaf rather than getting narrower in place.
for(const fps of [20,30,60,120]){
  const dt=1/fps;
  const p={x:-3.91,z:.55};
  const door=controller.near(p,Math.PI);
  assert.ok(door);
  assert.ok(!controller.near(p,Math.PI+.76),'Aiming at wall beside door');
  assert.ok(!controller.near(p,Math.PI,.62),'Aiming above door');
  for(const opening of [false,true]){
    assert.ok(controller.toggle(p,Math.PI));
    let width=door.span;
    for(let i=0;i<Math.ceil(.55*fps)+1;i++){
      controller.animate(dt,p);
      assert.ok(opening ? door.span<=width : door.span>=width);
      width=door.span;
      const handle=door.leaf.children.at(-1);
      if(width>.22)assert.ok(Math.abs(handle.scale.x-.038)<1e-6);
      assert.equal(controller.clear(-3.925,1.88),width<door.width/2-.32);
    }
    assert.equal(door.span,opening ? 0 : door.width);
  }
  controller.toggle(p,Math.PI);
  controller.animate(.24,p);
  const partial=door.span;
  controller.toggle(p,Math.PI);
  controller.animate(dt,p);
  assert.ok(door.span<partial && door.span>0);
  controller.animate(1,p);
}
console.log('OK: '+g.index.count/6+' quads, no overlapping faces; door motion at 20/30/60/120 Hz.');

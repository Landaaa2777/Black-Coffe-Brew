// node tools/kitchen-tests/seat-pose.mjs
// Sweep the actual hand and sleeve vertices over the near edge of each
// tabletop, including the transition into and out of a chair.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Vector3 } from 'three';
import { pose } from '../../kitchen/idle/people.js';

const model = await readFile(new URL('../../models/person.glb',import.meta.url));
const {scene} = await new GLTFLoader().parseAsync(model.buffer.slice(model.byteOffset,model.byteOffset+model.byteLength),'');
const v = new Vector3();
let count = 0, low = Infinity;
for (const [kind,seat,table,edge] of [
  ['chair',.485,.756,.25], ['round',.485,.751,.25], ['stool',.751,1.066,.36], ['sofa',.45,.421,.56]
]) {
  for (const size of [.95,1,1.05]) {
    const body = scene.clone(true), j = {};
    body.scale.setScalar(size);
    body.traverse(o=>{j[o.name]=o;});
    const p = {j,size,rest:j.hips.position.y,t:0,step:0,stoop:0,seat:{top:seat,table,sofa:kind==='sofa'}};
    for (const action of ['calm','cross','tap','sit','sip']) {
      const mood = action==='sit'||action==='sip' ? 'calm' : action;
      let gap = Infinity;
      for (let i=0;i<=60;i++) {
        p.t = i*.12;
        p.sit = action==='sit' ? i/60 : 1;
        p.sip = action==='sip' ? i/60 : 0;
        pose(p,0,{seat,mood});
        body.updateMatrixWorld(true);
        for (const arm of [j.fore_l,j.fore_r]) arm.traverse(o=>{
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          for (let n=0; n<pos.count; n++) {
            v.fromBufferAttribute(pos,n).applyMatrix4(o.matrixWorld);
            if (v.z>=edge) gap=Math.min(gap,v.y-table);
          }
        });
        count++;
      }
      assert.ok(gap>=0,`${kind} at ${size}, ${action} intersects the table by ${-gap} m`);
      low=Math.min(low,gap);
    }
  }
}
assert.ok(Number.isFinite(low));
console.log(`OK: ${count} poses, 4 surfaces, 3 sizes, minimum clearance ${(low*1000).toFixed(1)} mm.`);

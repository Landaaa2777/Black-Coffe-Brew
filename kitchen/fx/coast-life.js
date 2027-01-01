// Everything alive between the café and the horizon, put together and run.
//
//   createCoastLife(root) → { group, dirty, update(dt, { hour, night, sun }), detail(part), look(camera) }
//
// `root`: the scene of models/vista.glb, already loaded. `hour`: fx/hours.js, from 0 to 1, or null
// for the plain afternoon. `dirty` (0 to 1): the rival's share of the water (kitchen/idle/shore.js).
// `part` (0 to 1): how much of it this graphics level draws. look(): before each picture, it is put
// away whole when the camera has its back to the sea.
import * as THREE from 'three';
import { setClock, softenHead } from './coast.js';
import { createBeach } from './beach.js';
import { createCliff } from './cliff.js';
import { setShade } from './crowd.js';
import { createWater } from './shorewater.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// How full the beach is through the day: nobody at dawn, full by midday, empty when it is dark.
export const crowdAt = (hour) => (hour === null || hour === undefined ? 1 : Math.max(0.05 * (1 - smooth(0.86, 0.97, hour)), smooth(-0.04, 0.3, hour) * (1 - smooth(0.6, 0.84, hour))));

export function createCoastLife(root) {
  const group = new THREE.Group();
  group.name = 'Coast_Life';
  // The strips of foam of the model are ruled lines, and by the headland they drew an arrow on the water:
  // shorewater.js draws the wash and the waves.
  for (const i of [0, 1, 2]) { const ruled = root.getObjectByName(`Vista_Foam_${i}`); if (ruled) ruled.visible = false; }
  softenHead(root);
  const parts = [createBeach(), createWater(), createCliff(root)];
  const pools = parts.flatMap((p) => p.pools ?? []);
  for (const p of parts) group.add(p.group);
  root.add(group);
  group.traverse((o) => { o.userData.cafe = true; o.userData.backdrop = true; o.raycast = () => {}; o.matrixAutoUpdate = false; });
  const view = new THREE.Frustum(), M = new THREE.Matrix4(), whole = new THREE.Box3(new THREE.Vector3(-1600, -67, 20), new THREE.Vector3(1000, 32, 1010));
  let time = 0, share = 1;
  const life = {
    group, pools,
    dirty: 0,
    update(dt, { hour = null, night = 0, sun = 1 } = {}) {
      const { dirty } = life;
      time += dt;
      setClock(time, night);
      setShade(sun);
      const full = Math.round(crowdAt(hour) * 200) / 200;
      for (const p of parts) p.update?.(dt, { time, hour, night, dirty, share, full });
      for (const p of pools) { p.set(full, share); p.update(time); }
    },
    detail(part) { share = part; },
    look(camera) { group.visible = view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(whole); },
  };
  life.update(0);
  return life;
}

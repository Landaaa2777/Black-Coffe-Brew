/* ==========================================================================
   BLACK COFFEE BREW · THE UPGRADES IN THE KITCHEN
   Each upgrade of the tree (config.js › TECH) that is bought shows in the
   kitchen: the grinder, the boilers, the roaster and the cards on the back of
   the island, the menu and the clock on the right wall, the diploma on the
   left one, the sacks and the safe on the floor under the shelves.

   A picture only: they cannot be picked up and a click goes through them.
   Model: models/src/upgrades.sculta → models/upgrades.glb, one node for each id.
   ========================================================================== */
import { BACK } from '../fx/deeper.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
const TOP = 0.92;             // m: the top of the island
const HALF = Math.PI / 2;
// id: [x, y, z, yaw]. Yaw π faces the main counter; ∓π/2 is flat against the right or the left wall.
const SPOTS = {
  grinder: [-0.72, TOP, 1.05 - BACK, Math.PI],
  boilers: [-0.38, TOP, 1.06 - BACK, Math.PI],
  roaster: [0.66, TOP, 1.09 - BACK, Math.PI],
  loyalty: [0.36, TOP, 1.11 - BACK, Math.PI],
  menu: [2.495, 1.72, 1.12 - BACK, -HALF],
  night: [2.495, 2.08, 0.46 - BACK, -HALF],
  school: [-2.495, 1.78, 1.0, HALF],
  supplier: [-1.1, 0, 1.78, Math.PI],
  safe: [-2.2, 0, 1.66, HALF],
};
const POP = 0.45;             // s an upgrade takes to grow into place

export function createUpgrades(k) {
  const group = new THREE.Group();
  group.name = 'Cafe_Upgrades';
  k.scene.add(group);
  const parts = {};           // id → { holder, shown: 0 to 1 }

  new GLTFLoader().loadAsync(new URL('models/upgrades.glb', document.baseURI).href).then((g) => {
    g.scene.updateMatrixWorld(true);
    for (const [id, [x, y, z, yaw]] of Object.entries(SPOTS)) {
      const node = g.scene.getObjectByName(id);
      if (!node) continue;
      node.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry = toCreasedNormals(o.geometry, Math.PI * 40 / 180);
        o.castShadow = true; o.receiveShadow = true;
        o.layers.set(DYNAMIC_LAYER);
        o.raycast = () => {};
      });
      // The node keeps the place and the turn it has in the file, under a holder at its spot.
      node.matrixWorld.decompose(node.position, node.quaternion, node.scale);
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      holder.rotation.y = yaw;
      holder.visible = false;
      holder.add(node);
      group.add(holder);
      parts[id] = { holder, shown: 0 };
    }
  }).catch(() => { /* no models: the tree still works */ });

  return {
    group,
    // owned: the ids bought (cafe.js › tech). open: false in free play, where there is no café.
    update(dt, owned, open) {
      group.visible = open;
      if (!open) return;
      for (const [id, p] of Object.entries(parts)) {
        const has = owned.includes(id);
        if (!has) { p.shown = 0; p.holder.visible = false; continue; }
        if (p.shown >= 1) continue;
        p.shown = Math.min(1, p.shown + dt / POP);
        p.holder.visible = true;
        // Grows a little past its size and settles.
        const s = p.shown;
        p.holder.scale.setScalar(s < 1 ? s * (1 + 0.25 * Math.sin(s * Math.PI)) : 1);
      }
    },
    shown: () => Object.keys(parts).filter((id) => parts[id].holder.visible),
    loaded: () => Object.keys(parts).length,
    place: (id) => parts[id]?.holder.position.toArray() ?? null,
  };
}

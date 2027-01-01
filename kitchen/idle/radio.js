/* ==========================================================================
   BLACK COFFEE BREW · THE RADIO OF THE KITCHEN
   A small set on the brew bar to the right of the island. The news of the rival and its
   adverts come out of it (cafe.js › onAir): while it speaks its dial is lit
   and it shakes a little.

   A picture only: it cannot be picked up and a click goes through it.
   Model: models/src/radio.sculta → models/radio.glb, nodes "radio" and "lamp".
   ========================================================================== */
import { BACK } from '../fx/deeper.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
// On the top of the brew bar to the right, in the gap between its two kits: the back of the island is full
// (the till, and what idle/upgrades.js puts there).
const SPOT = [2.3, 0.92, 0.825 - BACK];
const YAW = -Math.PI / 2;     // its speaker toward the island
const DIM = 0.25, LIT = 2.4;  // how bright the dial is, silent and speaking

export function createRadio(k) {
  const group = new THREE.Group();
  group.name = 'Cafe_Radio';
  group.position.set(...SPOT);
  group.rotation.y = YAW;
  group.visible = false;
  k.scene.add(group);
  let dial = null, t = 0, loaded = false;

  new GLTFLoader().loadAsync(new URL('models/radio.glb', document.baseURI).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry = toCreasedNormals(o.geometry, Math.PI * 40 / 180);
      o.castShadow = true; o.receiveShadow = true;
      o.layers.set(DYNAMIC_LAYER);
      o.raycast = () => {};
      if (o.material.name === 'radio_dial') dial = o.material;
    });
    group.add(g.scene);
    loaded = true;
  }).catch(() => { /* no model: the news are still read */ });

  return {
    group,
    // on: something is being said. open: false in free play, where there is no café.
    update(dt, on, open) {
      group.visible = open && loaded;
      if (!group.visible) return;
      t += dt;
      if (dial) dial.emissiveIntensity += ((on ? LIT * (0.8 + 0.2 * Math.sin(t * 9)) : DIM) - dial.emissiveIntensity) * Math.min(1, dt * 8);
      group.rotation.z = on ? Math.sin(t * 31) * 0.012 : 0;
    },
    speaking: () => Boolean(dial && dial.emissiveIntensity > 1),
    loaded: () => loaded,
  };
}

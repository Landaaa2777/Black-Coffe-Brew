/* ==========================================================================
   BLACK COFFEE BREW · THE COFFEE MACHINE OF THE BAR
   The model of the machine the café has (config.js › MACHINES) stands on the
   divider between the kitchen and the room, at its far left, facing the
   kitchen. Buying the next model changes it; a new café keeps it.

   A picture only: it cannot be picked up and a click goes through it. The
   espresso of the recipes is still pulled on the kitchen's own machine.
   Model: models/src/machines.sculta → models/machines.glb, one node for each id.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { MACHINES } from './config.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
// On the top of the divider (tools/blender/cafe_build.py › Cafe_Divider_Top), clear of the pass.
const SPOT = [-2.08, 1.085, 2.2];
const YAW = Math.PI;          // its groups toward the kitchen
const POP = 0.45;             // s a machine takes to grow into place

export function createMachines(k) {
  const group = new THREE.Group();
  group.name = 'Cafe_Machine';
  group.position.set(...SPOT);
  group.rotation.y = YAW;
  k.scene.add(group);
  const parts = [];           // one holder for each model, in the order of MACHINES
  let on = -1, shown = 1;

  new GLTFLoader().loadAsync(new URL('models/machines.glb', document.baseURI).href).then((g) => {
    g.scene.updateMatrixWorld(true);
    MACHINES.forEach((d, n) => {
      const node = g.scene.getObjectByName(d.id);
      if (!node) return;
      node.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry = toCreasedNormals(o.geometry, Math.PI * 40 / 180);
        o.castShadow = true; o.receiveShadow = true;
        o.layers.set(DYNAMIC_LAYER);
        o.raycast = () => {};
      });
      // The node keeps the place and the turn it has in the file, under a holder at the spot.
      node.matrixWorld.decompose(node.position, node.quaternion, node.scale);
      const holder = new THREE.Group();
      holder.visible = false;
      holder.add(node);
      group.add(holder);
      parts[n] = holder;
    });
  }).catch(() => { /* no models: the machines still work */ });

  return {
    group,
    // model: the one on the bar (cafe.js › machine). open: false in free play, where there is no café.
    update(dt, model, open) {
      group.visible = open;
      if (!open || !parts[model]) return;
      if (model !== on) {
        // The first one is simply there; one bought while playing grows into place.
        shown = on < 0 ? 1 : 0;
        on = model;
        parts.forEach((p, n) => { if (p) p.visible = n === model; });
      }
      if (shown >= 1) { parts[model].scale.setScalar(1); return; }
      shown = Math.min(1, shown + dt / POP);
      parts[model].scale.setScalar(shown < 1 ? shown * (1 + 0.25 * Math.sin(shown * Math.PI)) : 1);
    },
    shown: () => (on >= 0 && group.visible ? MACHINES[on].id : null),
    loaded: () => parts.filter(Boolean).length,
  };
}

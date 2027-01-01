/* ==========================================================================
   BLACK COFFEE BREW · THE TILL
   The cash register on the island: a click on it opens the shop (game.js › use),
   and when an order is paid its drawer slides out and coins jump from it.
   Scenery: it earns nothing (economy.js does) and cannot be picked up.
   The model is models/till.glb, made with sculta-3d from models/src/till.sculta.
   ========================================================================== */
import { BACK } from '../fx/deeper.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
// On the island, in the gap at the back of it, behind the brewing kits and facing the counter.
// The front half of the island is the brewing station's: nothing may stand in front of it.
const PLACE = { x: 0, y: 0.92, z: 1.03 - BACK, yaw: Math.PI };
const DRAWER = { out: 0.08, open: 9, shut: 3, held: 1.1 };   // m, 1/s, 1/s, s it stays out
const COINS = 14;             // the most coins in the air at once
const GRAVITY = 6;            // m/s²

export function createTill(k, reach) {
  const group = new THREE.Group();
  group.name = 'Cafe_Till';
  group.position.set(PLACE.x, PLACE.y, PLACE.z);
  group.rotation.y = PLACE.yaw;
  k.scene.add(group);

  let drawer = null, open = 0, held = 0;
  new GLTFLoader().loadAsync(new URL('models/till.glb', document.baseURI).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry = toCreasedNormals(o.geometry, Math.PI * 40 / 180);
      o.castShadow = true; o.receiveShadow = true;
      o.layers.set(DYNAMIC_LAYER);
    });
    drawer = g.scene.getObjectByName('drawer');
    group.add(g.scene);
  }).catch(() => { /* no till: the shop still opens with B */ });

  // "Shop" in the price window, in the language of the moment.
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 72;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.052), new THREE.MeshBasicMaterial({ map, toneMapped: true }));
  sign.position.set(0, 0.2895, -0.0275);     // the model's -Y is +Z here: just in front of the window
  sign.layers.set(DYNAMIC_LAYER);
  sign.raycast = () => {};
  group.add(sign);
  function label(text) {
    const c = canvas.getContext('2d');
    c.fillStyle = '#EFE6D2'; c.fillRect(0, 0, 256, 72);
    c.fillStyle = '#2A1A10';
    c.font = '700 44px Inter, system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 128, 39, 236);
    map.needsUpdate = true;
  }

  // Coins: one drawn many times, each on its own arc out of the drawer.
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.28 });
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 14), coinMat, COINS);
  coins.layers.set(DYNAMIC_LAYER);
  coins.frustumCulled = false;
  coins.raycast = () => {};
  group.add(coins);
  const flying = Array.from({ length: COINS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), turn: new THREE.Euler() }));
  const one = new THREE.Object3D();
  function drawCoins() {
    flying.forEach((c, n) => {
      one.position.copy(c.p);
      one.rotation.copy(c.turn);
      one.scale.setScalar(c.life > 0 ? 1 : 0);
      one.updateMatrix();
      coins.setMatrixAt(n, one.matrix);
    });
    coins.instanceMatrix.needsUpdate = true;
  }
  drawCoins();

  const ray = new THREE.Raycaster();
  ray.far = reach;
  ray.layers.enableAll();
  const centre = new THREE.Vector2(0, 0);

  return {
    label,
    // Is this mesh, the first under the crosshair, part of the till?
    owns: (mesh) => Boolean(mesh) && group.getObjectById(mesh.id) !== undefined,
    // Does the line of sight cross the till within reach, whatever stands in front of it?
    aimed() {
      ray.setFromCamera(centre, k.camera);
      return ray.intersectObject(group, true).length > 0;
    },
    // An order was paid: the drawer comes out and `n` coins jump (the more, the better the pay).
    pay(n = 5) {
      held = DRAWER.held;
      let left = Math.min(COINS, Math.max(1, Math.round(n)));
      for (const c of flying) {
        if (!left) break;
        if (c.life > 0) continue;
        left--;
        c.life = 1.8 + Math.random() * 0.8;
        c.p.set((Math.random() - 0.5) * 0.2, 0.09, 0.2 + Math.random() * 0.06);
        c.v.set((Math.random() - 0.5) * 0.35, 1.3 + Math.random() * 0.9, 0.02 + Math.random() * 0.1);
        c.spin.set(8 + Math.random() * 14, Math.random() * 6, 8 + Math.random() * 14);
      }
    },
    update(dt) {
      held -= dt;
      const goal = held > 0 ? 1 : 0;
      open += (goal - open) * Math.min(1, dt * (goal ? DRAWER.open : DRAWER.shut));
      if (drawer) drawer.position.z = open * DRAWER.out;
      let any = false;
      for (const c of flying) {
        if (c.life <= 0) continue;
        any = true;
        c.life -= dt;
        c.v.y -= GRAVITY * dt;
        c.p.addScaledVector(c.v, dt);
        c.turn.x += c.spin.x * dt; c.turn.y += c.spin.y * dt; c.turn.z += c.spin.z * dt;
        // They land on the island top and lie there until their time is up.
        if (c.p.y < 0.003) { c.p.y = 0.003; c.v.set(0, 0, 0); c.spin.set(0, 0, 0); c.turn.set(0, c.turn.y, 0); }
      }
      if (any || this.dirty) drawCoins();
      this.dirty = any;
    },
    open: () => open,
    flying: () => flying.filter((c) => c.life > 0).length,
    group,
  };
}

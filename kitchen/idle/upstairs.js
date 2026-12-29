/* ==========================================================================
   BLACK COFFEE BREW · THE FLOOR UPSTAIRS
   The bistro sets on the deck of the lookout: a round table, two chairs and a
   parasol each (fx/deck-sets.js says where). They are always there; the
   parasols stand open while the floor upstairs is open (config.js › UPSTAIRS)
   and tied down round their masts while it is shut. Who sits at them is the
   business of idle/customers.js.

   Still things, painted like the deck's own woodwork: one batch for each part,
   the sun of the lookout on every face, and the shade of the canvas laid over
   the paving. Nothing here is picked up, and a click goes through all of it.
   Model: models/src/upstairs.sculta → models/upstairs.glb, one node for each part.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { SETS, CHAIRS, canvasShade } from '../fx/deck-sets.js';

const TURN = 0.8;             // s a parasol takes to open or to shut
const TIP = 2.44;             // m: the top of the canvas, which stays put while the rest folds
const PPM = 32;               // texels to the metre in the shade of the canvas
const SHADE = 0.52;           // how dark that shade is, to match the one baked under the railings

export function createUpstairs(k) {
  // The paving of the deck (fx/lookout.js): its height, and its outline for the shade.
  const paving = k.scene.getObjectByName('Lookout_Paving');
  if (!paving) return null;
  const group = new THREE.Group();
  group.name = 'Cafe_Upstairs';
  group.position.y = paving.position.y;
  k.scene.add(group);

  // The railings' own shading (fx/lookout.js › beam), worked out for each face where it stands.
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true });
  paint.userData.warmed = true;
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      vec3 faceUp = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
      vColor.rgb *= .55 + .2 * faceUp.y + .43 * max(0., dot(faceUp, vec3(-.4206, .7477, .514)));`);
  };

  // The canvas shades the paving through a veil over it: the same outline, a texture of its own.
  const width = 12 * PPM, height = 9 * PPM;
  const shade = new THREE.DataTexture(new Uint8Array(width * height * 2), width, height, THREE.RGFormat);
  shade.minFilter = shade.magFilter = THREE.LinearFilter;
  shade.needsUpdate = true;
  const veil = new THREE.Mesh(paving.geometry, new THREE.MeshBasicMaterial({
    color: 0x002c50, alphaMap: shade, transparent: true, opacity: SHADE, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));
  veil.name = 'Upstairs_Shade';
  veil.material.userData.warmed = true;
  veil.position.y = 0.002;
  veil.raycast = () => {};
  group.add(veil);

  const parts = {};             // one batch for each node of the file
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  let spread = -1;              // how far the parasols are open, 0 to 1; -1 before the first frame
  let shaded = null;            // which shade the veil holds: true the open canvas, false the bundle

  function batch(file, name, places) {
    const node = file.getObjectByName(name);
    if (!node) return;
    const pieces = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      const piece = toCreasedNormals(o.geometry, Math.PI * 40 / 180).applyMatrix4(o.matrixWorld);
      const { r, g, b } = o.material.color, tint = new Float32Array(piece.attributes.position.count * 3);
      for (let i = 0; i < tint.length; i += 3) { tint[i] = r; tint[i + 1] = g; tint[i + 2] = b; }
      piece.setAttribute('color', new THREE.BufferAttribute(tint, 3));
      for (const key of Object.keys(piece.attributes)) if (!['position', 'normal', 'color'].includes(key)) piece.deleteAttribute(key);
      pieces.push(piece);
    });
    const mesh = new THREE.InstancedMesh(mergeVertices(mergeGeometries(pieces)), paint, places.length);
    for (const piece of pieces) piece.dispose();
    mesh.name = `Upstairs_${name}`;
    mesh.userData.cafe = true;
    mesh.raycast = () => {};
    places.forEach(([x, z, yaw = 0], n) => mesh.setMatrixAt(n, m.compose(at.set(x, 0, z), turn.setFromAxisAngle(up, yaw), size)));
    group.add(mesh);
    parts[name] = mesh;
  }

  // The open canvas folds toward its top: narrower, and longer down the mast, until at the end
  // the tied bundle takes its place.
  function canvas() {
    const open = parts.canopy_open, shut = parts.canopy_shut;
    if (!open || !shut) return;
    const s = spread * spread * (3 - 2 * spread);
    open.visible = spread > 0;
    shut.visible = !open.visible;
    if (open.visible) {
      const wide = 0.12 + 0.88 * s, tall = 1 + 1.35 * (1 - s);
      SETS.forEach(([x, z], n) => open.setMatrixAt(n, m.makeScale(wide, tall, wide).setPosition(x, TIP * (1 - tall), z)));
      open.instanceMatrix.needsUpdate = true;
      open.computeBoundingSphere();
    }
    // The shade goes out and comes back as the other one.
    const wants = spread >= 0.5;
    if (wants !== shaded) {
      shaded = wants;
      canvasShade(wants, shade.image.data, width, PPM, -6.4, 1.5, 2, 1);
      shade.needsUpdate = true;
    }
    veil.material.opacity = SHADE * Math.abs(2 * spread - 1);
  }

  new GLTFLoader().loadAsync(new URL('models/upstairs.glb', document.baseURI).href).then((g) => {
    g.scene.updateMatrixWorld(true);
    const tables = SETS.map(([x, z]) => [x, z]);
    batch(g.scene, 'table', tables);
    batch(g.scene, 'mast', tables);
    batch(g.scene, 'canopy_open', tables);
    batch(g.scene, 'canopy_shut', tables);
    // The file's chair faces +Z once in three: turned to face its table.
    batch(g.scene, 'chair', CHAIRS.map((c) => [c.x, c.z, Math.atan2(c.fx, c.fz)]));
    if (spread >= 0) canvas();
  }).catch(() => { /* no furniture: the deck is as it was */ });

  return {
    group,
    // open: the floor upstairs takes customers (cafe.js › upstairs); false in free play too.
    update(dt, open) {
      const to = open ? 1 : 0;
      if (spread === to) return;
      // As the save has them on the first frame; after that they take their time.
      spread = spread < 0 ? to : to > spread ? Math.min(to, spread + dt / TURN) : Math.max(to, spread - dt / TURN);
      canvas();
    },
    open: () => spread,
    loaded: () => Object.keys(parts).length,
  };
}

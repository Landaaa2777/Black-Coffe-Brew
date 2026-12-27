/* ==========================================================================
   BLACK COFFEE BREW · THE TOWER'S PEOPLE
   The same body as the café's people (models/person.glb, kitchen/idle/people.js),
   dressed for the tower: the robots in suits with a visor and a steel skin, the
   guard, the general manager, Hugo Brandt and Beto. Each comes out as a model
   that game.js › rig takes like the others: the limbs by their names (arm_l,
   arm_r, leg_l, leg_r), the cloth as `suit`, the visor as `glasses`, and the
   eyes that light up as `…_eyes`.
   ========================================================================== */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { makePerson, snap, LOOKS } from '../kitchen/idle/people.js';

const STEEL = { metalness: 0.85, roughness: 0.34 };
const CAST = {
  suit: { look: { seed: 5, top: 0x23262e, long: true, bottom: 0x23262e, shoes: 0x0a0a0a, opts: ['opt_suit', 'opt_shades'], accent: 0x7a1414, hair: 'hair_bald', skin: 0x8f959e, scale: 1.05 }, robot: true },
  guard: { look: { seed: 9, top: 0x15171c, long: true, bottom: 0x15171c, shoes: 0x050505, opts: ['opt_shades'], accent: 0x15171c, hair: 'hair_cap', hairColor: 0x15171c, skin: 0x6c7179, scale: 1.26 }, robot: true, wide: 1.3, eyes: 0xff3a1a },
  manager: { look: { seed: 13, top: 0x3b3550, long: true, bottom: 0x2a2738, shoes: 0x120c0a, opts: ['opt_suit', 'opt_glasses', 'opt_moustache'], accent: 0xb08a2a, hair: 'hair_side', hairColor: 0x4a3a2c, skin: 0xd9a988, scale: 1.14 } },
  ceo: { look: { ...LOOKS.brandt, scale: 1.16 }, eyes: 0xff2a1a },
  beto: { look: { ...LOOKS.beto } },
};

export async function loadCast() {
  const g = await new GLTFLoader().loadAsync(new URL('models/person.glb', document.baseURI).href);
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const out = {};
  // The faces of the talks, from the same model.
  out.photo = (who, guise) => snap(g.scene, who, 'calm', guise);
  for (const [name, { look, robot, wide, eyes }] of Object.entries(CAST)) {
    const p = makePerson(g.scene, look);
    const gone = [];
    p.body.traverse((o) => { if (!o.visible) gone.push(o); });
    for (const o of gone) o.removeFromParent();
    p.body.traverse((o) => {
      if (!o.isMesh) return;
      let inShades = false;
      for (let c = o; c; c = c.parent) if (c.name === 'opt_shades') inShades = true;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (inShades) { m.name = 'glasses'; m.roughness = 0.2; }
        else if (robot && ['top', 'sleeve', 'bottom'].includes(m.name)) m.name = 'suit';
        else if (robot && m.name === 'skin') Object.assign(m, STEEL);
        else if (eyes && m.name === 'eyes') { m.name = `${name}_eyes`; m.color.setHex(0x1a0a08); m.emissive = new THREE.Color(eyes); m.emissiveIntensity = 1.5; }
      }
    });
    if (wide) { p.body.scale.x *= wide; p.body.scale.z *= wide; }
    const model = new THREE.Group();
    model.name = name;
    model.add(p.body);
    out[name] = model;
  }
  return out;
}

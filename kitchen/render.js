/**
 * Black Coffee Brew · kitchen/render.js (v4.1)
 * ============================================
 * Real-time Three.js (r170) renderer for the first-person specialty coffee kitchen:
 *   - Loads models/kitchen.glb, kitchen_probe.hdr, and models/kitchen_lightmaps.json
 *   - Two-pass layer isolation:
 *       Pass 1 (Layer 0): Static lightmapped architecture, cabinetry & appliances
 *       Pass 2 (Layer 1): Dynamic props (Kettle, Kettle_Lid, V60_Dripper, V60_Server,
 *                         Scale, Scale_Display, Filter_Paper, Portafilter, Cup,
 *                         BeanJar, coffee grounds/liquid & particle FX)
 *   - EffectComposer + GTAOPass + OutputPass (AgXToneMapping) honoring both passes,
 *     pixelRatio <= 1.5, and quality tiers ('high' | 'medium' | 'low' | 'lowest')
 *   - Single-pass material calibration guarded by mat.userData.warmed
 *   - Graceful studio lighting fallback if lightmaps or HDR probe fail to load
 *   - No OrbitControls and no internal requestAnimationFrame loop
 */
import { BACK, deepen } from './fx/deeper.js';
import * as THREE from 'three';
import { adaptVista, buildTerrace } from './fx/terrace.js';
import { adaptSalon } from './fx/salon.js';
import { adaptStoreroom } from './fx/storeroom.js';
import { settleNormals } from './fx/geometry.js';
import { KitchenLookPass, installContactPenumbra } from './fx/look.js';
import { createMetalEnvironment, installApplianceFinishes } from './fx/appliance-finish.js';
import { createPanelReflection } from './fx/panel-reflection.js';
import { GlassPass, GLASS_LAYER, createCaustics } from './fx/glass.js';
import { createPowder } from './fx/powder.js';
import { createGrindFx } from './fx/grind.js';
import { createBrewFx } from './fx/brew.js';
import { createSteamFx } from './fx/steam.js';
import { createLiquidController } from './fx/liquid.js';
import { createHobFx, createMokaFx } from './fx/moka.js';
import { WaterRefraction } from './fx/jet.js';
import { createPourFx } from './fx/pour.js';
import { createShatterFx } from './fx/shatter.js';
import { createDripFx } from './fx/drip.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createLooks } from './looks.js';
import { createHours } from './fx/hours.js';
import { farHill, seaWaves } from './fx/sea.js';
import { createCoastLife } from './fx/coast-life.js';
import { dressGround } from './fx/coast.js';
import { breath } from './fx/breath.js';

const STATIC_LAYER = 0;
const DYNAMIC_LAYER = 1;

// Exposure & lightmap irradiance calibration constants (v4.1)
const TONE_MAPPING_EXPOSURE = 0.86;
const LIGHTMAP_INTENSITY_K = 0.68;
const LIGHTMAP_METAL_INTENSITY_K = 0.30;

const DYNAMIC_ROOT_NAMES = new Set([
  'Cafe_Mess_1_SheetA',
  'Cafe_Mess_1_SheetB',
  'Cafe_Mess_1_Boxes',
  'Cafe_Mess_2_Newspapers',
  'Cafe_Mess_2_SheetTable',
  'Cafe_Mess_3_Corner',
  'Cafe_Mess_3_SheetBar',
  'Cafe_ForSale',
  'Cafe_ForSale_Board',
  'Cafe_SwingDoor_0',
  'Cafe_SwingDoor_1',
  'BeanJar',
  'Portafilter',
  'Portafilter_Grounds',
  'Grinder_HopperBeans',
  'Cup',
  'Cup_Coffee',
  'DosingCup',
  'DosingCup_Grounds',
  'Kettle',
  'Kettle_Lid',
  'V60_Dripper',
  'V60_Server',
  'V60_Grounds',
  'V60_Slurry',
  'Server_Coffee',
  'Scale',
  'Scale_Display',
  'Filter_Paper',
  'FrenchPress',
  'FrenchPress_Plunger',
  'FrenchPress_Grounds',
  'FrenchPress_Coffee',
  'Mug',
  'Mug_Coffee',
  'WaterCarafe',
  'WaterCarafe_Water',
  'MilkBottle',
  'MilkBottle_Milk',
  'SyrupCaramel',
  'SyrupCaramel_Liquid',
  'SyrupVanilla',
  'SyrupVanilla_Liquid',
  'MokaPot',
  'MokaPot_Base',
  'MokaPot_Water',
  'MokaPot_Funnel',
  'MokaPot_Grounds',
  'MokaPot_Top',
  'MokaPot_Lid',
  'MokaPot_Coffee',
  'Hob',
  'Hob_Glow',
  'Hob_Button',
  // Loose props the player can pick up and throw (Gemini, ENCARGO_PROPS_DINAMICOS)
  'Kitchen_AeroPress',
  'Kitchen_Chemex',
  'Kitchen_FilterBox',
  'Kitchen_HandGrinder',
  'Kitchen_CoffeeBag',
  'Kitchen_GroundCoffeeCanister',
  'Kitchen_CappuccinoCup_1',
  'Kitchen_CappuccinoCup_2',
  'Kitchen_LatteGlass_1',
  'Kitchen_LatteGlass_2',
  'Kitchen_WarmerCup_1',
  'Kitchen_WarmerCup_2',
  'Kitchen_WarmerCup_3',
  'Kitchen_WarmerCup_4',
  'Kitchen_OatMilkCarton',
  'Kitchen_BaristaTimer',
  'Kitchen_GroupBrush',
  'Kitchen_MicrofiberCloth',
  'Kitchen_MilkThermometer',
  'Kitchen_ShotGlass_1',
  'Kitchen_ShotGlass_2',
  'Kitchen_WDTTool',
  'Kitchen_BrownSugarJar',
  'Kitchen_CinnamonJar',
  'Kitchen_CocoaTin',
  'Kitchen_CoffeeSpoons',
  'Kitchen_SugarBowl',
  'Kitchen_KnockBox',
  'Kitchen_MilkPitcher',
  'Kitchen_ShelfCanister',
  'Kitchen_ShelfCanisterLid',
  'Kitchen_ShelfCup_0',
  'Kitchen_ShelfCup_1',
  'Kitchen_Tamper',
  'Kitchen_TampingMat',
  'Kitchen_Apple_1',
  'Kitchen_Apple_2',
  'Kitchen_Apple_3',
  'Kitchen_CeramicVase',
  'Kitchen_CuttingBoard',
  'Kitchen_CuttingBoard_ContactShadow',
  'Kitchen_PottedPlant',
  'Kitchen_WoodenBowl',
  'Espresso',
  'Grinder',
  'Kitchen_BarStool_1',
  'Kitchen_BarStool_2',
  'Kitchen_ShelfArt',
]);

// What costs most on an integrated GPU, in order: pixels drawn, ambient occlusion (GTAO),
// multisampling (msaa). `aoScale` is the size of the occlusion's buffers against the canvas.
const QUALITY_PRESETS = {
  high: {
    msaa: 4,
    aoScale: 1,
    maxPixelRatio: 1.5,
    useComposer: true,
    useGTAO: true,
    gtaoSamples: 24,
    gtaoScale: 1.48,
    shadows: true,
    shadowMapSize: 1024,
    particleBudget: 1.0,
    maxAnisotropy: 8,
  },
  medium: {
    msaa: 2,
    aoScale: 0.5,
    maxPixelRatio: 1.0,
    useComposer: true,
    useGTAO: true,
    gtaoSamples: 8,
    gtaoScale: 1.05,
    shadows: true,
    shadowMapSize: 512,
    particleBudget: 0.65,
    maxAnisotropy: 4,
  },
  low: {
    msaa: 2,
    aoScale: 0.6,
    maxPixelRatio: 0.85,
    useComposer: false,
    useGTAO: false,
    gtaoSamples: 0,
    gtaoScale: 0.5,
    shadows: false,
    shadowMapSize: 512,
    particleBudget: 0.35,
    maxAnisotropy: 2,
  },
};
QUALITY_PRESETS.lowest = { ...QUALITY_PRESETS.low, msaa: 0, maxPixelRatio: 0.65 };

function baseMatName(name = '') {
  const idx = name.indexOf('__LM_');
  return idx >= 0 ? name.slice(0, idx) : name;
}

const PBR_TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap'];

function applyMaterialAnisotropy(mat, maxAnisotropy) {
  if (!mat) return;
  for (const slot of PBR_TEXTURE_SLOTS) {
    const tex = mat[slot];
    if (tex && tex.isTexture && tex.anisotropy !== maxAnisotropy) {
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;
    }
  }
}

function isDynamicHierarchy(obj) {
  let cur = obj;
  while (cur) {
    if (DYNAMIC_ROOT_NAMES.has(cur.name)) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Irradiance grid (Gemini, brief 9): order-2 spherical harmonics baked by Cycles on a
 * 25 cm grid over the counters, the island and the aisle (models/kitchen_irradiance.json).
 * Each movable thing takes the light at the centre of its box and uses it instead of the
 * diffuse part of the HDR environment, with the same envMapIntensity and scaled by the
 * bake's hdrMatch, so on average it is as bright as before but takes the direction and the
 * colour of the light where it is: darker under a shelf, warm beside the wood. Reflections still come from the HDR. Without
 * the file, nothing changes. sample(worldPos, outSH) fills a THREE.SphericalHarmonics3.
 */
const IRRADIANCE_MAPS_CHUNK = THREE.ShaderChunk.lights_fragment_maps.replace(
  'iblIrradiance += getIBLIrradiance( geometryNormal );',
  `iblIrradiance += kitchenIrradianceOn > 0.5
			? shGetIrradianceAt( inverseTransformDirection( geometryNormal, viewMatrix ), kitchenIrradiance ) * envMapIntensity
			: getIBLIrradiance( geometryNormal );`
);

async function loadIrradianceGrid(url) {
  if (!url) return null;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const data = await resp.json();
    const [nx, ny, nz] = data.counts || [];
    if (!(nx && ny && nz) || data.valid?.length !== nx * ny * nz || data.coeffs?.length !== nx * ny * nz * 27) {
      console.warn('[kitchen/render] Irradiance grid malformed, keeping the HDR diffuse light');
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[kitchen/render] Irradiance grid unavailable, keeping the HDR diffuse light:', err);
    return null;
  }
}

function createIrradianceGrid(data, root) {
  const off = { active: false, roots: 0, sample: (p, out) => { out?.zero?.(); return out; }, update() {} };
  if (!data || IRRADIANCE_MAPS_CHUNK === THREE.ShaderChunk.lights_fragment_maps) return off;
  const [nx, ny, nz] = data.counts, [ox, oy] = data.origin, oz = data.origin[2] - BACK, inv = 1 / data.step;
  const { valid, coeffs } = data;
  // hdrMatch (from the bake) keeps the grid as bright on average as kitchen_probe.hdr.
  const gain = Number(data.hdrMatch) > 0 ? Number(data.hdrMatch) : 1;
  const acc = new Float64Array(27);
  const clamp = (v, hi) => Math.min(Math.max(v, 0), hi);

  // Trilinear over the eight probes around p, leaving out those inside furniture; the
  // nearest free probe if all eight are. Returns false when p is well outside the grid.
  function sampleInto(p, out) {
    const gx = (p.x - ox) * inv, gy = (p.y - oy) * inv, gz = (p.z - oz) * inv;
    if (gx < -1 || gy < -1 || gz < -1 || gx > nx || gy > ny || gz > nz) return false;
    const fx = clamp(gx, nx - 1), fy = clamp(gy, ny - 1), fz = clamp(gz, nz - 1);
    const x0 = Math.min(Math.floor(fx), nx - 1), y0 = Math.min(Math.floor(fy), ny - 1), z0 = Math.min(Math.floor(fz), nz - 1);
    const tx = fx - x0, ty = fy - y0, tz = fz - z0;
    acc.fill(0);
    let sum = 0;
    for (let c = 0; c < 8; c++) {
      const ix = Math.min(x0 + (c & 1), nx - 1), iy = Math.min(y0 + ((c >> 1) & 1), ny - 1), iz = Math.min(z0 + (c >> 2), nz - 1);
      const i = (iy * nz + iz) * nx + ix;
      if (!valid[i]) continue;
      const w = (c & 1 ? tx : 1 - tx) * ((c >> 1) & 1 ? ty : 1 - ty) * (c >> 2 ? tz : 1 - tz);
      if (w <= 1e-6) continue;
      sum += w;
      for (let k = 0; k < 27; k++) acc[k] += coeffs[i * 27 + k] * w;
    }
    if (sum <= 1e-6) {
      let best = -1, bestD = Infinity;
      const cx = Math.round(fx), cy = Math.round(fy), cz = Math.round(fz);
      for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const ix = cx + dx, iy = cy + dy, iz = cz + dz;
        if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) continue;
        const i = (iy * nz + iz) * nx + ix, d = dx * dx + dy * dy + dz * dz;
        if (valid[i] && d < bestD) { bestD = d; best = i; }
      }
      if (best < 0) return false;
      for (let k = 0; k < 27; k++) acc[k] = coeffs[best * 27 + k];
      sum = 1;
    }
    const g = gain / sum;
    for (let k = 0; k < 9; k++) out[k].set(acc[k * 3] * g, acc[k * 3 + 1] * g, acc[k * 3 + 2] * g);
    return true;
  }

  // Which movable thing (or the still kitchen) uses each material: shared ones are cloned
  // so each thing carries its own light.
  const topRoot = (o) => { let top = null; for (let c = o; c; c = c.parent) if (DYNAMIC_ROOT_NAMES.has(c.name)) top = c; return top; };
  const owners = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const owner = topRoot(o)?.name ?? '(static)';
    for (const m of [o.material].flat()) if (m) (owners.get(m) || owners.set(m, new Set()).get(m)).add(owner);
  });

  // Material.clone() leaves out the effects' own shader patches (they are set on the
  // instance), so they are carried over; a material that cannot be cloned keeps the HDR.
  function cloneWithPatches(m) {
    let c;
    try { c = m.clone(); } catch { return null; }
    for (const k of ['onBeforeCompile', 'customProgramCacheKey', 'onBeforeRender']) {
      if (Object.prototype.hasOwnProperty.call(m, k)) c[k] = m[k];
    }
    c.userData = { ...m.userData };
    return c;
  }

  function patch(mat, entry) {
    const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
    // three's own key is the text of onBeforeCompile, which from here on is the same wrapper for
    // everything: the coffee in the glass server was drawn with the carafe's clear water.
    const ownKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey'), source = String(prev);
    mat.onBeforeCompile = function (shader, renderer) {
      prev?.call(this, shader, renderer);
      shader.uniforms.kitchenIrradiance = { value: entry.sh };
      shader.uniforms.kitchenIrradianceOn = entry.on;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_fragment_maps>', IRRADIANCE_MAPS_CHUNK)
        .replace('void main() {', 'uniform vec3 kitchenIrradiance[ 9 ];\nuniform float kitchenIrradianceOn;\nvoid main() {');
    };
    mat.customProgramCacheKey = function () { return (ownKey ? prevKey.call(this) : source) + '|kitchen-irradiance'; };
    mat.needsUpdate = true;
  }

  const entries = [];
  const box = new THREE.Box3(), centre = new THREE.Vector3();
  root.updateMatrixWorld(true);
  for (const name of DYNAMIC_ROOT_NAMES) {
    const node = root.getObjectByName(name);
    if (!node || topRoot(node) !== node) continue;
    box.setFromObject(node);
    if (box.isEmpty()) continue;
    const entry = { node, local: node.worldToLocal(box.getCenter(new THREE.Vector3())), last: new THREE.Vector3(Infinity, 0, 0),
      sh: Array.from({ length: 9 }, () => new THREE.Vector3()), on: { value: 0 } };
    const clones = new Map();
    node.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = [o.material].flat().map((m) => {
        if (!m?.isMeshStandardMaterial) return m;
        if (owners.get(m)?.size > 1) {
          if (!clones.has(m)) { const c = cloneWithPatches(m); if (c) patch(c, entry); clones.set(m, c || m); }
          return clones.get(m);
        }
        if (!m.userData.kitchenIrradiance) { m.userData.kitchenIrradiance = true; patch(m, entry); }
        return m;
      });
      o.material = Array.isArray(o.material) ? mats : mats[0];
    });
    entries.push(entry);
  }

  let enabled = true;
  return {
    active: true,
    roots: entries.length,
    sample(worldPos, outSH) {
      const target = outSH?.coefficients ?? outSH;
      if (!sampleInto(worldPos, target)) outSH?.zero?.();
      return outSH;
    },
    // Off: back to the HDR's diffuse light (to compare).
    setEnabled(on) {
      enabled = !!on;
      for (const e of entries) { e.on.value = 0; e.last.set(Infinity, 0, 0); }
    },
    get enabled() { return enabled; },
    // Only what moved since the last frame is sampled again.
    update() {
      if (!enabled) return;
      for (const e of entries) {
        if (!e.node.visible) continue;
        centre.copy(e.local).applyMatrix4(e.node.matrixWorld);
        if (centre.distanceToSquared(e.last) < 1e-6) continue;
        e.last.copy(centre);
        e.on.value = sampleInto(centre, e.sh) ? 1 : 0;
      }
    },
  };
}

/**
 * Calibrates PBR materials once per material instance (guarded by mat.userData.warmed)
 * so materials never receive cumulative warm tints across passes or reloads.
 */
// What shines on things is a picture of the kitchen, with its big window. In the other room that window
// is not in sight, and its glare lay as a milky veil on the floor and on the end of the bar.
function withoutGlare(mat) {
  if (/^(HerringboneParquet|KitchenWood|WalnutVeneer|SofaLeather)__LM_Salon$/.test(mat?.name) && !mat.userData.noGlare) {
    mat.userData.noGlare = true;
    mat.specularIntensity = 0.2 * (mat.specularIntensity ?? 1);
  }
  return mat;
}

function calibrateMaterial(mat, ownerName = '') {
  if (!mat || mat.userData.warmed) return mat;
  mat.userData.warmed = true;

  const rawName = baseMatName(mat.name || '');
  const key = `${rawName} ${ownerName}`.toLowerCase();

  // 1. Contact Shadow Discs
  if (rawName === 'ContactShadowMat' || key.includes('contactshadow')) {
    mat.transparent = true;
    mat.forceSinglePass = true;           // flat discs: no need to draw back and front apart
    mat.depthWrite = false;
    mat.roughness = 1.0;
    mat.envMapIntensity = 0.0;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    mat.needsUpdate = true;
    return mat;
  }

  // 1b. Hob Ceramic Glass (MUST run before rule 2 so key.includes('glass') does not make it transparent)
  if (rawName === 'HobCeramicGlass' || key.includes('hobceramicglass') || key.includes('hob_glasstop')) {
    const hobGlassMat = mat.isMeshPhysicalMaterial
      ? mat
      : new THREE.MeshPhysicalMaterial({
          name: mat.name,
          map: mat.map || null,
          normalMap: mat.normalMap || null,
        });
    hobGlassMat.userData.warmed = true;
    hobGlassMat.color.set('#070708');
    hobGlassMat.metalness = 0.0;
    hobGlassMat.roughness = 0.14;
    hobGlassMat.ior = 1.45;
    hobGlassMat.reflectivity = 0.35;
    hobGlassMat.clearcoat = 0.28;
    hobGlassMat.clearcoatRoughness = 0.12;
    hobGlassMat.envMapIntensity = 0.48;
    hobGlassMat.transparent = false;
    hobGlassMat.opacity = 1.0;
    hobGlassMat.depthWrite = true;
    hobGlassMat.needsUpdate = true;
    return hobGlassMat;
  }

  // 1c. Hob Induction Glow Ring (starts off at 0; createHobFx drives emissiveIntensity)
  if (rawName === 'HobInductionGlow' || key.includes('hobinductionglow') || ownerName === 'Hob_Glow') {
    mat.color.set('#1C0703');
    mat.emissive.set('#FF3B12');
    mat.emissiveIntensity = 0.0;
    mat.roughness = 0.25;
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.2;
    mat.needsUpdate = true;
    return mat;
  }

  // 1d. Moka Pot Satin Cast Aluminum (#C9CCD0, metallic 0.92, roughness 0.30)
  if (rawName === 'MokaAluminum' || key.includes('mokaaluminum')) {
    mat.color.set('#C9CCD0');
    mat.metalness = 0.92;
    mat.roughness = 0.30;
    mat.envMapIntensity = 1.05;
    mat.needsUpdate = true;
    return mat;
  }

  // 1e. Moka & Hob Glossy Black Bakelite (#161413)
  if (rawName === 'BakeliteBlack' || key.includes('bakelite')) {
    const bakMat = mat.isMeshPhysicalMaterial
      ? mat
      : new THREE.MeshPhysicalMaterial({
          name: mat.name,
          map: mat.map || null,
          normalMap: mat.normalMap || null,
        });
    bakMat.userData.warmed = true;
    bakMat.color.set('#161413');
    bakMat.metalness = 0.0;
    bakMat.roughness = 0.24;
    bakMat.clearcoat = 0.25;
    bakMat.clearcoatRoughness = 0.16;
    bakMat.envMapIntensity = 0.85;
    bakMat.needsUpdate = true;
    return bakMat;
  }

  // 2. Clean Borosilicate Glass (no transmission haze) — BeanJar, V60_Server, Grinder_Hopper
  if (
    rawName === 'BorosilicateGlass' ||
    rawName === 'ArchGlass' ||
    // The windows of the street are dark and closed: see-through, the parked cars had a roof on nothing.
    (key.includes('glass') && !key.startsWith('streetglass')) ||
    key.includes('v60server') ||
    key.includes('hopperglass')
  ) {
    const glassMat = mat.isMeshPhysicalMaterial
      ? mat
      : new THREE.MeshPhysicalMaterial({
          name: mat.name,
          map: mat.map || null,
          normalMap: mat.normalMap || null,
        });
    glassMat.userData.warmed = true;
    // A dark, faint body: the glass shows through its reflections (clearcoat, fresnel),
    // not as a milky layer that turned the coffee behind it grey (encargo 7).
    glassMat.color.set('#1F2120');
    glassMat.metalness = 0.05;
    glassMat.roughness = 0.04;
    glassMat.ior = 1.47;
    glassMat.reflectivity = 0.9;
    glassMat.transmission = 0.0;
    glassMat.thickness = 0.0;
    glassMat.clearcoat = 1.0;
    glassMat.clearcoatRoughness = 0.03;
    glassMat.envMapIntensity = 1.4;
    glassMat.transparent = true;
    glassMat.opacity = 0.12;
    glassMat.depthWrite = false;
    glassMat.side = THREE.FrontSide;
    glassMat.needsUpdate = true;
    return glassMat;
  }

  // 3. Brushed Stainless Steel (#D6D1C9, roughness 0.22) — Espresso, Grinder, Kettle, Scale platter, Pitcher
  if (rawName === 'Steel' || key.includes('steel') || key.includes('kettle_body') || key.includes('gooseneck')) {
    mat.color.set('#D6D1C9');
    mat.metalness = 1.0;
    mat.roughness = 0.22;
    mat.envMapIntensity = 1.15;
    mat.needsUpdate = true;
    return mat;
  }

  // 4. Mirror Chrome (#F4EFE6, roughness 0.05) — E61 group, wands, grate, Portafilter, buttons, Tamper base
  if (rawName === 'Chrome' || key.includes('chrome')) {
    mat.color.set('#F4EFE6');
    mat.metalness = 1.0;
    mat.roughness = 0.05;
    mat.envMapIntensity = 1.15;
    mat.needsUpdate = true;
    return mat;
  }

  // 5. Warm Brushed Brass (#C99A4E) — Bezels, badge, cabinet pulls, Scale ring, V60_Server band
  if (rawName === 'Brass' || key.includes('brass')) {
    mat.color.set('#C99A4E');
    mat.metalness = 1.0;
    mat.roughness = 0.20;
    mat.envMapIntensity = 1.15;
    mat.needsUpdate = true;
    return mat;
  }

  // 6. Legible Satin Walnut (#6E472B -> #4A2E1B) — Knobs, Grinder deck/collar, Kettle handle/finial, Scale body
  if (rawName === 'WalnutVeneer' || key.includes('walnut')) {
    mat.metalness = 0.0;
    mat.roughness = 0.34;
    mat.envMapIntensity = 0.72;
    if (!mat.map) {
      mat.color.set('#6E472B');
    }
    mat.needsUpdate = true;
    return mat;
  }

  // 7. Cream Porcelain (#F4EFE6) — V60_Dripper, Cup, saucers, canisters
  if (rawName === 'CeramicCream' || key.includes('ceramic') || key.includes('v60_dripper') || key.includes('cup_body')) {
    mat.color.set('#F4EFE6');
    mat.metalness = 0.0;
    mat.roughness = 0.14;
    mat.envMapIntensity = 0.68;
    if ('clearcoat' in mat) {
      mat.clearcoat = 0.18;
      mat.clearcoatRoughness = 0.08;
    }
    mat.needsUpdate = true;
    return mat;
  }

  // 8. Unbleached Conical Filter Paper (#F5EDE0) — Filter_Paper
  if (rawName === 'FilterPaper' || key.includes('filter_paper') || key.includes('filterpaper')) {
    mat.color.set('#F5EDE0');
    mat.metalness = 0.0;
    mat.roughness = 0.85;
    mat.envMapIntensity = 0.32;
    mat.side = THREE.DoubleSide;
    mat.needsUpdate = true;
    return mat;
  }

  // 9. Scale OLED Screen Glass & Glowing Digits (#F5E4C3)
  if (rawName === 'ScaleScreenGlass' || key.includes('scale_display')) {
    mat.color.set('#120E0B');
    mat.metalness = 0.0;
    mat.roughness = 0.08;
    mat.envMapIntensity = 0.85;
    mat.needsUpdate = true;
    return mat;
  }
  if (rawName === 'ScaleDisplayLED' || key.includes('scale_digit') || key.includes('decimaldot')) {
    mat.color.set('#F5E4C3');
    mat.emissive = new THREE.Color('#F5E4C3');
    mat.emissiveIntensity = 2.0;
    mat.roughness = 0.25;
    mat.envMapIntensity = 0.2;
    mat.needsUpdate = true;
    return mat;
  }

  // 10. Roasted Coffee Beans (preserve GLB's 3 roast tones: Dark / MedDark / Medium, low probe reflection)
  if (rawName.startsWith('CoffeeBean') || rawName === 'Bean' || key.includes('bean')) {
    if (mat.color && mat.color.getHex() === 0xffffff) {
      mat.color.set('#4B2D1A');
    }
    mat.metalness = 0.0;
    mat.roughness = Math.max(mat.roughness ?? 0.40, 0.38);
    mat.envMapIntensity = 0.28;
    if ('clearcoat' in mat) {
      mat.clearcoat = 0.04;
      mat.clearcoatRoughness = 0.34;
    }
    mat.needsUpdate = true;
    return mat;
  }

  // 10B. Filtered coffee in the V60 server and the V60 slurry: dark, translucent, amber edges
  if (rawName === 'PourOverCoffee') {
    mat.color.set('#1C0902');
    mat.roughness = 0.14;
    mat.metalness = 0.0;
    mat.clearcoat = 0.0;
    mat.envMapIntensity = 0.05;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `
        vec3 viewDir = normalize(vViewPosition);
        float fresnel = pow(1.0 - clamp(abs(dot(normal, viewDir)), 0.0, 1.0), 2.3);
        float topMeniscus = smoothstep(0.55, 0.98, normal.y);
        vec3 amberEdge = vec3(0.36, 0.095, 0.012) * fresnel + vec3(0.055, 0.016, 0.002) * topMeniscus;
        gl_FragColor.rgb += amberEdge;
        #include <tonemapping_fragment>
        `
      );
    };
    mat.customProgramCacheKey = () => 'pour-over-coffee-amber-v1';
    mat.needsUpdate = true;
    return mat;
  }

  if (rawName === 'V60Slurry') {
    mat.color.set('#3d1c0b');
    mat.roughness = 0.46;
    mat.metalness = 0.0;
    mat.clearcoat = 0.08;
    mat.clearcoatRoughness = 0.28;
    mat.envMapIntensity = 0.08;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `
        vec3 viewDir = normalize(vViewPosition);
        float rim = pow(1.0 - clamp(abs(dot(normal, viewDir)), 0.0, 1.0), 2.8);
        gl_FragColor.rgb += vec3(0.16, 0.045, 0.006) * rim;
        #include <tonemapping_fragment>
        `
      );
    };
    mat.customProgramCacheKey = () => 'v60-slurry-amber-v1';
    mat.needsUpdate = true;
    return mat;
  }

  // 11. Liquid Coffee & Crema
  if (rawName === 'Crema' || rawName === 'EspressoDark' || key.includes('coffee')) {
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.60;
    mat.needsUpdate = true;
    return mat;
  }

  // 12. Studio Architecture, Cabinetry & Countertop Surfaces
  if (rawName === 'LongWhiteTiles') {
    // The soft buff wall keeps the metal silhouettes legible at table height.
    mat.envMapIntensity = .29;
    mat.normalScale.multiplyScalar(.22);
    mat.roughness=.76;
    const silhouettes=Array.from({length:3},()=>new THREE.Vector3());
    mat.userData.silhouettes=silhouettes;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.silhouettes={value:silhouettes};
      shader.vertexShader='varying vec3 tilePoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n tilePoint=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 tilePoint; uniform vec3 silhouettes[3];\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',`#include <map_fragment>
          vec3 lime=mix(vec3(.63,.56,.47),diffuseColor.rgb,.24);
          float light=smoothstep(.9,1.68,tilePoint.y);
          float side=smoothstep(-1.7,1.8,tilePoint.x);
          float shade=0.;
          for(int i=0;i<3;i++){
            vec3 s=silhouettes[i];
            vec2 d=(tilePoint.xy-s.xy)*vec2(3.55,3.8);
            shade=max(shade,s.z*exp(-dot(d,d)));
          }
          diffuseColor.rgb=lime*(.76+.19*light+.14*side)*(1.-shade)*vec3(1.06,1.025,.96);`);
    };
    mat.customProgramCacheKey=()=>'warm-tile-glaze';
  } else if(rawName==='MarbleCounter'){
    mat.envMapIntensity=.33;
    mat.roughness=.47;
    mat.roughnessMap=null;
    mat.normalScale.multiplyScalar(.34);
    mat.color.setRGB(.95,.971,1,THREE.SRGBColorSpace);
  } else if (rawName === 'ClayPlaster' || rawName === 'Crema2' || rawName === 'Crema3') {
    mat.envMapIntensity = 0.24;
  } else if (rawName === 'KitchenWood' || rawName === 'HerringboneParquet') {
    mat.envMapIntensity = 0.34;
  } else {
    mat.envMapIntensity = Math.min(mat.envMapIntensity ?? 0.60, 0.70);
  }
  mat.needsUpdate = true;
  return mat;
}

/**
 * The kitchen as one pass sees it: the same objects, with a light state of its own. three
 * keeps the lights per scene, and each layer has different ones, so drawing every layer
 * from a single scene changed them several times a frame and made three look up the
 * program of every material again each time.
 */
class PassView extends THREE.Scene {
  constructor(source) {
    super();
    this.children = source.children;
    this.matrixWorldAutoUpdate = false;
    for (const key of ['background', 'backgroundBlurriness', 'backgroundIntensity', 'environment', 'environmentIntensity', 'environmentRotation', 'backgroundRotation', 'fog', 'overrideMaterial'])
      Object.defineProperty(this, key, { get: () => source[key], set() {}, configurable: true });
  }
}

/**
 * Custom RenderPass subclass that isolates a single camera layer and optionally
 * skips clearing color/depth so Pass 2 composites directly over Pass 1's depth buffer.
 */
class LayeredRenderPass extends RenderPass {
  constructor(scene, camera, layerIndex, { clear = true, clearDepth = false, restoreAllLayers = false } = {}) {
    super(scene, camera);
    this.source = scene;
    this.scene = new PassView(scene);
    this.layerIndex = layerIndex;
    this.clear = clear;
    this.clearDepth = clearDepth;
    this.restoreAllLayers = restoreAllLayers;
  }

  render(renderer, writeBuffer, readBuffer, deltaTime, maskActive) {
    this.camera.layers.set(this.layerIndex);
    // A Color background forces three to clear, which would wipe the first pass:
    // drop it while drawing on top of an earlier pass.
    const bg = this.source.background;
    if (!this.clear) this.source.background = null;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    this.source.background = bg;
    if (this.restoreAllLayers) {
      this.camera.layers.enable(STATIC_LAYER);
      this.camera.layers.enable(DYNAMIC_LAYER);
    }
  }
}

// --- Soft contact shadows of what moves, on the baked counter (Gemini, encargo 7) ---
function createDynamicContactShadows({ scene, nodes, DYNAMIC_LAYER, THREE }) {
  const COUNTER_Y = 0.9204;
  const DYNAMIC_NAMES = [
    'BeanJar',
    'Portafilter',
    'Cup',
    'DosingCup',
    'Kettle',
    'Kettle_Lid',
    'V60_Dripper',
    'V60_Server',
    'Scale',
    'Filter_Paper',
    'FrenchPress',
    'Mug',
    'WaterCarafe',
    'MilkBottle',
    'SyrupCaramel',
    'SyrupVanilla',
    'Kitchen_AeroPress',
    'Kitchen_Chemex',
    'Kitchen_FilterBox',
    'Kitchen_HandGrinder',
    'Kitchen_CoffeeBag',
    'Kitchen_GroundCoffeeCanister',
    'Kitchen_CappuccinoCup_1',
    'Kitchen_CappuccinoCup_2',
    'Kitchen_LatteGlass_1',
    'Kitchen_LatteGlass_2',
    'Kitchen_WarmerCup_1',
    'Kitchen_WarmerCup_2',
    'Kitchen_WarmerCup_3',
    'Kitchen_WarmerCup_4',
    'Kitchen_OatMilkCarton',
    'Kitchen_BaristaTimer',
    'Kitchen_GroupBrush',
    'Kitchen_MicrofiberCloth',
    'Kitchen_MilkThermometer',
    'Kitchen_ShotGlass_1',
    'Kitchen_ShotGlass_2',
    'Kitchen_WDTTool',
    'Kitchen_BrownSugarJar',
    'Kitchen_CinnamonJar',
    'Kitchen_CocoaTin',
    'Kitchen_CoffeeSpoons',
    'Kitchen_SugarBowl',
    'Kitchen_KnockBox',
    'Kitchen_MilkPitcher',
    'Kitchen_ShelfCanister',
    'Kitchen_ShelfCanisterLid',
    'Kitchen_ShelfCup_0',
    'Kitchen_ShelfCup_1',
    'Kitchen_Tamper',
    'Kitchen_TampingMat',
    'Kitchen_Apple_1',
    'Kitchen_Apple_2',
    'Kitchen_Apple_3',
    'Kitchen_CeramicVase',
    'Kitchen_CuttingBoard',
    'Kitchen_PottedPlant',
    'Kitchen_WoodenBowl',
    'Espresso',
    'Grinder',
    'Kitchen_BarStool_1',
    'Kitchen_BarStool_2',
    'Kitchen_ShelfArt',
  ];

  // Plano receptor transparente exclusivo para sombras de objetos dinámicos sobre la encimera
  const receiverGeo = new THREE.PlaneGeometry(5, .62);
  receiverGeo.rotateX(-Math.PI * 0.5);
  const receiverMat = new THREE.ShadowMaterial({
    color: 0x160f0a,
    opacity: 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const receiverMesh = new THREE.Mesh(receiverGeo, receiverMat);
  receiverMesh.name = 'FX_CounterDynamicShadowReceiver';
  receiverMesh.position.set(0, COUNTER_Y, -1.69 - BACK);
  receiverMesh.receiveShadow = true;
  receiverMesh.renderOrder = 1;
  receiverMesh.layers.set(DYNAMIC_LAYER);
  scene.add(receiverMesh);

  // Luz direccional cenital suavemente inclinada (igual que Studio_KeyFrontLeft) solo para DYNAMIC_LAYER
  const shadowLight = new THREE.DirectionalLight(0xfff5e4, 0.001);
  shadowLight.name = 'FX_DynamicContactShadowLight';
  shadowLight.position.set(1.04, 2.35, -1.05 - BACK);
  shadowLight.target.position.set(0.35, 0.92, -1.62 - BACK);
  shadowLight.layers.set(DYNAMIC_LAYER);
  shadowLight.castShadow = true;

  const cam = shadowLight.shadow.camera;
  cam.left = -2.55;
  cam.right = 2.55;
  cam.top = 1.95;
  cam.bottom = -1.95;
  cam.near = 0.4;
  cam.far = 4.2;
  cam.updateProjectionMatrix();

  shadowLight.shadow.bias = -0.0004;
  shadowLight.shadow.normalBias = 0.008;
  shadowLight.shadow.radius = 3.2;
  shadowLight.shadow.mapSize.set(1024, 1024);

  scene.add(shadowLight);
  scene.add(shadowLight.target);

  // Marcar castShadow = true en mallas dinámicas (excluyendo líquidos transparentes)
  const trackedRoots = [];
  for (const name of DYNAMIC_NAMES) {
    const root = nodes[name];
    if (!root) continue;
    trackedRoots.push(root);
    root.traverse((ch) => {
      if (!ch.isMesh) return;
      if (ch.userData?.liquid_kind || /ContactShadow/.test(ch.name)) return;
      ch.castShadow = true;
    });
  }

  let currentTier = 'high';
  const _box = new THREE.Box3();
  const _pos = new THREE.Vector3();

  function setQuality(tier) {
    currentTier = tier || 'high';
    if (currentTier === 'low') {
      // En móvil / low (<60fps guard): desactivar shadow map en tiempo real
      shadowLight.castShadow = false;
      receiverMesh.visible = true; // analytic contact remains without the depth maps
      return;
    }
    receiverMesh.visible = true;
    shadowLight.castShadow = true;
    const mapRes = currentTier === 'high' ? 1024 : 512;
    if (shadowLight.shadow.mapSize.x !== mapRes) {
      shadowLight.shadow.mapSize.set(mapRes, mapRes);
      if (shadowLight.shadow.map) {
        shadowLight.shadow.map.dispose();
        shadowLight.shadow.map = null;
      }
    }
    receiverMat.opacity = currentTier === 'high' ? 0.34 : 0.28;
  }

  function update() {
    if (currentTier === 'low' || !shadowLight.castShadow) return;

    // Calcular elevación máxima sobre la encimera para suavizar el radio (PCSS-like) al levantar objetos
    let maxLift = 0.0;
    for (let i = 0; i < trackedRoots.length; i++) {
      const r = trackedRoots[i];
      if (!r.visible) continue;
      r.updateWorldMatrix(true, false);
      _box.setFromObject(r);
      if (!_box.isEmpty()) {
        const lift = Math.max(0, _box.min.y - COUNTER_Y);
        if (lift > maxLift) maxLift = lift;
      } else {
        _pos.setFromMatrixPosition(r.matrixWorld);
        const lift = Math.max(0, _pos.y - COUNTER_Y);
        if (lift > maxLift) maxLift = lift;
      }
    }

    // Radio base 2.8 px apoyado -> hasta 8.5 px cuando se levanta 25 cm
    const t = Math.min(1, maxLift / 0.25);
    const baseRadius = currentTier === 'high' ? 2.8 : 2.2;
    const maxRadius = currentTier === 'high' ? 8.5 : 5.5;
    shadowLight.shadow.radius = baseRadius + (maxRadius - baseRadius) * t;
  }

  function dispose() {
    if (shadowLight.shadow.map) shadowLight.shadow.map.dispose();
    receiverGeo.dispose();
    receiverMat.dispose();
  }

  return { setQuality, update, dispose, receiverMesh, light: shadowLight };
}


// The afternoon sky over the bay, as an equirectangular picture for scene.background.
function paintSky(sun, w = 1024, h = 512) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), px = img.data;
  const mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const haze = [255, 226, 190], mid = [214, 226, 244], high = [96, 150, 232], sea = [70, 116, 128], shore = [236, 220, 196];
  for (let y = 0; y < h; y += 1) {
    const el = (0.5 - (y + 0.5) / h) * Math.PI, dy = Math.sin(el), ce = Math.cos(el);
    for (let x = 0; x < w; x += 1) {
      const az = ((x + 0.5) / w - 0.5) * 2 * Math.PI, dx = ce * Math.cos(az), dz = ce * Math.sin(az);
      const i = (y * w + x) * 4;
      let r, gg, b;
      if (dy < 0) {
        // The plane of the sea ends a little below the horizon: the haze goes on down to it, or a strip shows.
        const t = Math.min(1, -dy * 4), s = step(0.012, 0.03, -dy);
        r = mix(mix(haze[0], shore[0], s), sea[0], t); gg = mix(mix(haze[1], shore[1], s), sea[1], t); b = mix(mix(haze[2], shore[2], s), sea[2], t);
      }
      if (dy > -0.03) {
        const up = Math.sqrt(Math.max(0, dy)), low = 1 - step(0.012, 0.03, -dy), a = step(0, 0.34, up), bb = step(0.3, 1, up);
        if (dy >= 0) { r = mix(mix(haze[0], mid[0], a), high[0], bb); gg = mix(mix(haze[1], mid[1], a), high[1], bb); b = mix(mix(haze[2], mid[2], a), high[2], bb); }
        // Towards the colour of the glow, never added: adding ran into white and left a pale patch with an edge.
        const d = Math.max(0, dx * sun.x + dy * sun.y + dz * sun.z), glow = low * d ** 14 * 0.72, disc = step(0.9992, 0.9998, d);
        r = mix(mix(r, 255, glow), 255, disc); gg = mix(mix(gg, 246, glow), 252, disc); b = mix(mix(b, 228, glow), 238, disc);
      }
      px[i] = Math.min(255, r); px[i + 1] = Math.min(255, gg); px[i + 2] = Math.min(255, b); px[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function createKitchen(
  canvas,
  {
    glbUrl = './models/kitchen.glb',
    hdrUrl = './kitchen/assets/hdri/kitchen_probe.hdr',
    lightmapsUrl = './models/kitchen_lightmaps.json',
    irradianceUrl = './models/kitchen_irradiance.json',
    // The rest of the café, built round the kitchen (tools/blender/cafe_build.py): each has its
    // geometry and its own lightmaps; its materials are the kitchen's, taken by name.
    extras = [{ glbUrl: './models/cafe.glb', lightmapsUrl: './models/cafe_lightmaps.json' },
      { glbUrl: './models/vista.glb', lightmapsUrl: './models/vista_lightmaps.json', later: true }],
    // Extras marked `later` wait for loadLater(), so that the game starts sooner. False: all at once.
    defer = true,
    loungeMural = false,
    quality = 'high',
    // Told how much of the files is in, from 0 to 1, as they come.
    onProgress = null,
  } = {}
) {
  let qualityTier = QUALITY_PRESETS[quality] ? quality : 'high';
  let preset = QUALITY_PRESETS[qualityTier];
  // Pixels drawn per CSS pixel. `share` is set by fit(): the part of the full sharpness that
  // this graphics card can keep up with, never below about 1280 by 720 in all.
  let share = 1;
  const density = () => {
    const full = Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    const area = (canvas.clientWidth || window.innerWidth || 1280) * (canvas.clientHeight || window.innerHeight || 720);
    return Math.min(full, Math.max(full * share, Math.sqrt(921600 / area)));
  };

  // 1. WebGLRenderer (AgX tone mapping, sRGB output, pixelRatio capped at <= 1.5)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,   // only a flat triangle is drawn to the canvas: the scene is smoothed in the composer's target
    powerPreference: 'high-performance',
  });
  const initWidth = Math.max(1, canvas.clientWidth || canvas.width || window.innerWidth || 1280);
  const initHeight = Math.max(1, canvas.clientHeight || canvas.height || window.innerHeight || 720);
  renderer.setPixelRatio(density());
  renderer.setSize(initWidth, initHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.localClippingEnabled = true;
  // Asking for the errors of a shader makes the browser wait for it: only while developing.
  renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
  renderer.toneMappingExposure = TONE_MAPPING_EXPOSURE;
  renderer.shadowMap.enabled = preset.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;       // updateShadows() asks for a new map when something moved

  // 2. Scene & Camera
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#EADCC6');
  // Haze over the bay: nothing within a room is far enough to show it.
  scene.fog = new THREE.FogExp2('#e9dccb', 0.0011);

  const camera = new THREE.PerspectiveCamera(58, initWidth / initHeight, 0.05, 15000);   // far enough for the sea and its sky
  camera.position.set(0, 1.65, -0.18 - BACK);
  camera.layers.enable(STATIC_LAYER);
  camera.layers.enable(DYNAMIC_LAYER);
  scene.add(camera);

  // 3. Studio Real-Time Lighting Rig (Layer 1 only so static lightmaps are never double-lit)
  const studioKeyLight = new THREE.DirectionalLight('#FFF7ED', 2.25);
  studioKeyLight.position.set(1.73, 2.47, -0.42 - BACK);
  studioKeyLight.target.position.set(0.18, 1.04, -1.62 - BACK);
  studioKeyLight.castShadow = true;
  studioKeyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
  studioKeyLight.shadow.camera.near = 0.2;
  studioKeyLight.shadow.camera.far = 6.0;
  studioKeyLight.shadow.camera.left = -1.4;
  studioKeyLight.shadow.camera.right = 1.4;
  studioKeyLight.shadow.camera.top = 1.4;
  studioKeyLight.shadow.camera.bottom = -1.4;
  studioKeyLight.shadow.bias = -0.00025;
  studioKeyLight.shadow.normalBias = 0.004;
  studioKeyLight.layers.set(DYNAMIC_LAYER);
  scene.add(studioKeyLight);
  scene.add(studioKeyLight.target);

  const studioFillLight = new THREE.HemisphereLight('#FFF7EE', '#E6BD94', 0.55);
  studioFillLight.position.set(0, 2.6, 0);
  studioFillLight.layers.set(DYNAMIC_LAYER);
  scene.add(studioFillLight);

  const studioRimLight = new THREE.PointLight('#FFEFDC', 0.6, 3.4, 1.35);
  studioRimLight.position.set(-.83, 2.1, -1.97 - BACK);
  studioRimLight.layers.set(DYNAMIC_LAYER);
  scene.add(studioRimLight);

  // Fallback lights (activated on Layer 0 as well if lightmaps fail to load)
  // Match the baked irradiance of the wall and worktop under the same exposure.
  const fallbackStaticFill = new THREE.HemisphereLight('#FFF8EF', '#E1BC94', 8.1);
  fallbackStaticFill.layers.set(STATIC_LAYER);
  fallbackStaticFill.visible = false;
  scene.add(fallbackStaticFill);

  const fallbackStaticKey = new THREE.DirectionalLight('#FFF6E8', 7.4);
  fallbackStaticKey.position.set(-1.6, 2.1, -0.3 - BACK);
  fallbackStaticKey.target.position.set(0.15, 1.0, -1.65 - BACK);
  fallbackStaticKey.layers.set(STATIC_LAYER);
  fallbackStaticKey.visible = false;
  scene.add(fallbackStaticKey);
  scene.add(fallbackStaticKey.target);

  // 4. HDR Environment Probe (kitchen_probe.hdr with high-contrast studio PMREM fallback)
  const fallbackEnvironment = createMetalEnvironment(renderer,null);
  let metalEnvironment = fallbackEnvironment.texture;
  scene.environment = metalEnvironment;
  const loadHdrPromise = (async () => {
    let room;
    try {
      if (hdrUrl) {
        room = await new RGBELoader().loadAsync(hdrUrl);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromEquirectangular(room).texture;
        pmrem.dispose();
      }
    } catch (err) {
      console.warn('[kitchen/render] HDR probe unavailable, using studio lighting:', err);
    }
    if (room && scene.environment !== fallbackEnvironment.texture) {
      metalEnvironment = createMetalEnvironment(renderer,room).texture;
      fallbackEnvironment.dispose();
    }
    room?.dispose();
  })();

  // 5. Load Kitchen GLB & Index Named Nodes
  const gltfLoader = new GLTFLoader();
  // The models are most of what is downloaded: their bytes are the figure of the loading bar,
  // with what they hold (pictures, lightmaps) counted as it is read. All of them are asked for
  // at once, so the room and the street come down while the kitchen does.
  const wanted = [glbUrl, ...extras.filter((x) => !(x.later && defer)).map((x) => x.glbUrl)];
  const bytes = new Map(wanted.map((url) => [url, [0, /kitchen/.test(url) ? 19e6 : /cafe/.test(url) ? 11e6 : 6e6]]));
  let items = 0;
  const tell = () => {
    if (!onProgress) return;
    let got = 0, all = 0;
    for (const [a, b] of bytes.values()) { got += Math.min(a, b); all += b; }
    onProgress(Math.min(1, 0.8 * (all ? got / all : 0) + 0.2 * items));
  };
  const manager = THREE.DefaultLoadingManager, managerProgress = manager.onProgress;
  manager.onProgress = (url, loaded, total) => { items = Math.max(items, loaded / (total + 4)); tell(); managerProgress?.(url, loaded, total); };
  const fetchGlb = (url) => new Promise((done, fail) => gltfLoader.load(url, (g) => { const b = bytes.get(url); if (b) b[0] = b[1]; tell(); done(g); },
    (e) => { const b = bytes.get(url); if (b) { b[0] = e.loaded; if (e.lengthComputable && e.total) b[1] = e.total; else b[1] = Math.max(b[1], e.loaded * 1.15); tell(); } }, fail));
  const extraLoads = extras.filter((x) => !(x.later && defer)).map((x) => fetchGlb(x.glbUrl).then((extra) => ({ x, extra }), (err) => { console.warn('[kitchen/render] Not loaded:', x.glbUrl, err); return null; }));
  const gltf = await fetchGlb(glbUrl);
  deepen(gltf.scene);
  scene.add(gltf.scene);

  // 5b. The rest of the café. Its files carry no textures: a material named like one of the
  // kitchen's (before `__LM_`) becomes a copy of it, so that every room is made of the same things.
  const extraManifests = [];
  const vista = [];             // what moves in the far view: the sea, its foam, the gliders
  let seaLook = null;           // the swells and glints of the sea (fx/sea.js)
  let coast = null;             // the beach, the boats, the cliff and its road (fx/coast-life.js)
  const byBase = new Map();
  {
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!m) continue;
        const base = baseMatName(m.name);
        // The plain one first; else any of its lightmapped twins.
        if (!byBase.has(base) || m.name === base) byBase.set(base, m);
      }
    });
    const loaded = await Promise.all(extraLoads);
    for (const item of loaded) if (item) mountExtra(item);
    // Until the far view is in (it can come later), the sky is already there.
    if (!scene.background) scene.background = paintSky(new THREE.Vector3(-0.3, 0.37, 0.88).normalize());
  }
  function mountExtra(item) {
    settleNormals(item.extra.scene);
    if (item.extra.scene.getObjectByName('col_divider')) {
      adaptSalon(item.extra.scene);
      adaptStoreroom(item.extra.scene,byBase.get('KitchenWood')?.map);
    }
    {
      const made = new Map();
      item.extra.scene.traverse((obj) => {
        obj.userData.cafe = true;
        if (obj.name.startsWith('col_')) { obj.visible = false; return; }
        if (!obj.isMesh) return;
        // The far view is drawn as it is, without the rooms' light: sky, sea, foam, gliders, the island.
        if (/^Vista_(Sky|Sea|Foam|Glider|Island|VistaHeadland)/.test(obj.name)) {
          const from = obj.material, sky = obj.name === 'Vista_Sky';
          if (sky) {
            // The sky is the scene's background, painted once from the sun's place: haze low, blue
            // high, a glow round the sun. (A dome so far away confuses the ambient occlusion.)
            const sun = item.extra.scene.getObjectByName('anc_vista_sun')?.position.clone().normalize() ?? new THREE.Vector3(-0.3, 0.37, 0.88);
            scene.background = paintSky(sun);
            obj.visible = false;
            return;
          }
          const flat = new THREE.MeshBasicMaterial({ name: from.name, map: from.map ?? from.emissiveMap ?? null, fog: !sky, depthWrite: !sky && !obj.name.startsWith('Vista_Foam') });
          if (!flat.map) flat.color.copy(from.emissive?.getHex() ? from.emissive : from.color);
          if (obj.name.startsWith('Vista_Foam')) { flat.transparent = true; flat.opacity = 0.85; }
          if (obj.name.startsWith('Vista_Glider')) flat.side = THREE.DoubleSide;
          if (obj.name === 'Vista_Sea') { flat.color.setScalar(1.7); seaLook = seaWaves(flat); }      // the afternoon on the water
          flat.userData.warmed = true;
          obj.material = flat;
          if (/Island|Headland/.test(obj.name)) { farHill(obj); obj.material.userData.warmed = true; }
          obj.userData.backdrop = true;
          obj.raycast = () => {};
          // A glider is one thing of several pieces (wing, lines, pilot): it flies whole.
          const whole = obj.name.startsWith('Vista_Glider') && obj.parent?.name.startsWith('Vista_Glider') ? obj.parent : obj;
          if (!vista.includes(whole)) vista.push(whole);
          return;
        }
        if (obj.name.startsWith('Vista_')) { obj.userData.backdrop = true; obj.raycast = () => {}; }
        if (obj.name.startsWith('Cafe_ForSale')) obj.visible = false;      // the first day only (kitchen/idle/scenes)
        const own = obj.material;
        if (!made.has(own)) {
          const src = byBase.get(baseMatName(own.name));
          let m = own;
          if (src) { m = src.clone(); m.name = own.name; m.userData = { ...src.userData, warmed: false, lightmapApplied: false }; m.lightMap = null; }
          made.set(own, m);
        }
        obj.material = made.get(own);
        dressGround(obj.material);
      });
      gltf.scene.add(item.extra.scene);
      if (item.extra.scene.getObjectByName('Vista_Sea')) {
        item.extra.scene.updateMatrixWorld(true);
        coast = createCoastLife(item.extra.scene);
        coast.detail(preset.particleBudget);
      }
      if (item.x.lightmapsUrl) extraManifests.push(item.x.lightmapsUrl);
      // The kitchen's front wall and its door give way to the divider and the half door.
      if (item.extra.scene.getObjectByName('col_divider')) {
        for (const name of ['Kitchen_Wall_Front', 'Kitchen_DoorLeaf', 'Kitchen_DoorHandle', 'Kitchen_Baseboard_FrontL']) {
          const o = gltf.scene.getObjectByName(name);
          if (o) o.visible = false;
        }
      }
    }
  }
  if (gltf.scene.getObjectByName('walk_terrace')) buildTerrace(gltf.scene, loungeMural);
  gltf.scene.updateMatrixWorld(true);

  const nodes = {};
  const calibratedMaterials = new Set();

  const setup = (obj) => {
    if (obj.name) {
      nodes[obj.name] = obj;
    }

    const dynamic = isDynamicHierarchy(obj);
    obj.layers.set(dynamic ? DYNAMIC_LAYER : STATIC_LAYER);

    if (obj.isMesh) {
      const isShadowDisc = obj.name.includes('ContactShadow');
      obj.castShadow = dynamic && !isShadowDisc;
      obj.receiveShadow = !isShadowDisc;

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => {
          const cal = withoutGlare(calibrateMaterial(m, obj.name));
          if (cal) calibratedMaterials.add(cal);
          return cal;
        });
      } else if (obj.material) {
        obj.material = withoutGlare(calibrateMaterial(obj.material, obj.name));
        if (obj.material) calibratedMaterials.add(obj.material);
      }
    }
  };
  gltf.scene.traverse(setup);

  const initAnisotropy = Math.min(preset.maxAnisotropy, renderer.capabilities.getMaxAnisotropy());
  for (const mat of calibratedMaterials) applyMaterialAnisotropy(mat, initAnisotropy);

  // Match camera to anc_player_start exported from Blender
  if (nodes.anc_player_start) {
    nodes.anc_player_start.getWorldPosition(camera.position);
    nodes.anc_player_start.getWorldQuaternion(camera.quaternion);
    camera.updateMatrixWorld(true);
  }

  // Initial visibility of state-driven gameplay meshes
  if (nodes.Portafilter_Grounds) nodes.Portafilter_Grounds.visible = false;
  if (nodes.Cup_Coffee) nodes.Cup_Coffee.visible = false;

  // The V60_Server coffee reads through the glass: draw it before the glass (Gemini, ENCARGO 6)
  const serverCoffeeNode = nodes.Server_Coffee;
  const v60ServerNode = nodes.V60_Server;
  if (serverCoffeeNode && serverCoffeeNode.isMesh) {
    let serverUsesTransmission = false;
    if (v60ServerNode) {
      v60ServerNode.traverse((child) => {
        if (child.isMesh && child.material && child.material.transmission > 0) {
          serverUsesTransmission = true;
        }
        if (child.isMesh && child.material && child.material.transparent) {
          child.renderOrder = 2;
        }
      });
    }

    const coffeeMat = serverCoffeeNode.material;
    if (coffeeMat && !serverUsesTransmission) {
      coffeeMat.transparent = true;
      coffeeMat.opacity = 0.86;
      coffeeMat.depthWrite = true;
      coffeeMat.needsUpdate = true;
      serverCoffeeNode.renderOrder = 1;
    }
  }
  if (nodes.Grinder_HopperBeans) nodes.Grinder_HopperBeans.visible = false;

  // 6. Load Baked Cycles Lightmaps (kitchen_lightmaps.json) with Fallback
  let lightmapsLoaded = false;
  const applyLightmaps = async (lightmapsUrl) => {
    if (!lightmapsUrl) throw new Error('No lightmapsUrl provided');
    const resp = await fetch(lightmapsUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${lightmapsUrl}`);
    const manifest = await resp.json();
    const baseHref = new URL(lightmapsUrl, window.location.href).href;

    const texLoader = new THREE.TextureLoader();
    const atlasTextures = {};

    const atlasEntries = Object.entries(manifest.atlases || {});
    await Promise.all(
      atlasEntries.map(async ([atlasTag, info]) => {
        const texUrl = new URL(info.file, baseHref).href;
        const tex = await texLoader.loadAsync(texUrl);
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.channel = 1;
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        tex.needsUpdate = true;
        atlasTextures[atlasTag] = {
          texture: tex,
          intensity: Number.isFinite(info.intensity) ? info.intensity : 1.0,
        };
      })
    );

    const matAtlasMap = manifest.materials || {};
    const objAtlasMap = manifest.objects || {};

    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || isDynamicHierarchy(obj)) return;

      // Ensure uv1 exists whenever TEXCOORD_1 was exported
      if (obj.geometry && !obj.geometry.attributes.uv1 && obj.geometry.attributes.uv2) {
        obj.geometry.setAttribute('uv1', obj.geometry.attributes.uv2);
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || mat.userData.lightmapApplied) continue;
        const atlasTag = matAtlasMap[mat.name] || objAtlasMap[obj.name];
        const atlas = atlasTag ? atlasTextures[atlasTag] : null;
        if (!atlas) continue;

        mat.userData.lightmapApplied = true;
        mat.lightMap = atlas.texture;
        // Three.js Lambert diffuse BRDF multiplies irradiance by Math.PI;
        // LIGHTMAP_INTENSITY_K calibrates highlights & white separation under AgX.
        const isMetal = (mat.metalness ?? 0) > 0.85;
        mat.lightMapIntensity = isMetal
          ? atlas.intensity * Math.PI * LIGHTMAP_METAL_INTENSITY_K
          : atlas.intensity * Math.PI * LIGHTMAP_INTENSITY_K;
        mat.needsUpdate = true;
      }
    });

  };
  const loadLightmapsPromise = (async () => {
    await applyLightmaps(lightmapsUrl);
    lightmapsLoaded = true;
    // The other rooms: without theirs they are only darker, the kitchen stays as it is.
    await Promise.all(extraManifests.map((url) => applyLightmaps(url).catch((err) => console.warn('[kitchen/render] No lightmaps for', url, err))));
  })().catch((err) => {
    console.warn('[kitchen/render] Lightmap load failed, activating studio fallback lighting:', err);
    fallbackStaticFill.visible = true;
    fallbackStaticKey.visible = true;
    for (const mat of calibratedMaterials) {
      if (mat.userData.fallbackBoosted) continue;
      mat.userData.fallbackBoosted = true;
      if (baseMatName(mat.name) === 'MarbleCounter') mat.color.multiplyScalar(1.12);
      mat.envMapIntensity = (mat.envMapIntensity ?? 0.65) * 1.2;
      mat.needsUpdate = true;
    }
  });

  const loadIrradiancePromise = loadIrradianceGrid(irradianceUrl);
  await Promise.all([loadHdrPromise, loadLightmapsPromise]);
  scene.environmentIntensity=.72;

  // 7. Two-Pass EffectComposer + GTAOPass + OutputPass
  const rtSamples = preset.msaa;
  const renderTarget = new THREE.WebGLRenderTarget(initWidth, initHeight, {
    type: THREE.HalfFloatType,
    samples: rtSamples,
    resolveDepthBuffer: false,        // nothing reads this depth after the pass
  });

  const composer = new EffectComposer(renderer, renderTarget);
  // The scene is always drawn into renderTarget2 (see render()), so only that one needs
  // multisampling: the other only receives full-screen passes.
  composer.renderTarget1.samples = 0;
  composer.setPixelRatio(density());
  composer.setSize(initWidth, initHeight);

  // Pass 1: Static lightmapped geometry (Layer 0)
  const staticPass = new LayeredRenderPass(scene, camera, STATIC_LAYER, {
    clear: true,
    clearDepth: false,
    restoreAllLayers: false,
  });

  // Pass 2: Dynamic real-time lit props & FX (Layer 1) composited onto Pass 1 depth buffer
  const dynamicPass = new LayeredRenderPass(scene, camera, DYNAMIC_LAYER, {
    clear: false,
    clearDepth: false,
    restoreAllLayers: true,
  });

  const gtaoPass = new GTAOPass(scene, camera, initWidth, initHeight);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = .83;
  gtaoPass.updateGtaoMaterial({
    radius: .118,
    distanceExponent: 1.65,
    thickness: .12,
    scale: preset.gtaoScale,
    samples: preset.gtaoSamples,
    screenSpaceRadius: false,
  });
  // A shade of a hand's width says nothing past a few metres, and out there the depth is too coarse for it:
  // the far towers turned black and the hills got a grain. It fades out and the distance is not worked out.
  gtaoPass.gtaoMaterial.fragmentShader = gtaoPass.gtaoMaterial.fragmentShader
    .replace('vec3 viewNormal = getViewNormal(vUv);', `if (viewPos.z < -40.) { gl_FragColor = vec4(1.); return; }
			vec3 viewNormal = getViewNormal(vUv);`)
    .replace('ao = pow(ao, scale);', 'ao = mix(pow(ao, scale), 1., smoothstep(14., 40., -viewPos.z));');
  gtaoPass.updatePdMaterial({
    lumaPhi: 10.0,
    depthPhi: 2.0,
    normalPhi: 3.0,
    radius: 3.0,
    radiusExponent: 1.0,
    rings: 2,
    samples: 8,
  });

  const outputPass = new OutputPass();

  // The hour of the day (fx/hours.js): off, and free, while it is the baked afternoon.
  const hours = createHours({ renderer, scene, camera, target: composer.renderTarget2 });

  composer.addPass(staticPass);
  composer.addPass(dynamicPass);
  composer.addPass(hours.pass);
  composer.addPass(gtaoPass);
  composer.addPass(outputPass);

  // 8. Visual FX Systems (Grind, Brew Stream & Rising Steam Wisps on Dynamic Layer 1)
  const fxGroup = new THREE.Group();
  fxGroup.name = 'Kitchen_FX_Group';
  fxGroup.layers.set(DYNAMIC_LAYER);
  scene.add(fxGroup);
  // GTAO only hides Points and Lines from its depth/normal pass: steam sprites,
  // the water stream and the drops would darken the wall behind them as solid quads.
  const gtaoHideFx = gtaoPass.overrideVisibility.bind(gtaoPass);
  const drinks = [];              // what the kits and the glasses hold (fx/brew-lab.js, tank)
  // Shades and stains painted on a flat sheet: they are no surface, and their edge drew a line on the floor.
  const painted = (m) => m.transparent && !m.depthWrite && (m.isMeshBasicMaterial || m.isShaderMaterial || m.name === 'ContactShadowMat');
  const SOLID_FX = /^(Kit_|Chiller$|Extinguisher$|Shatter FX$)/, drinkBodies = new Set();
  gtaoPass.overrideVisibility = () => {
    gtaoHideFx();
    if (drinkBodies.size !== drinks.length) for (const { body } of drinks) drinkBodies.add(body);
    scene.traverse((o) => { if (o.isMesh && o.visible && !Array.isArray(o.material) && painted(o.material)) o.visible = false; });
    contactShadows.receiverMesh.visible=false;
    if (coast) coast.group.visible = false;      // too far for a shadow of a hand's width to show
    for (const rear of glassPass.rearWalls) rear.visible = false;
    for (const liquid of liquidFx.meshes) liquid.visible = false;
    // The light of the wall behind clear water goes through it. Coffee and milk do stop it.
    for (const { body, meniscus } of drinks) {
      const { fxAbsorb, fxCloud } = body.material.uniforms;
      if (fxAbsorb.value.x < 8 && fxCloud.value < .3) body.visible = meniscus.visible = false;
    }
    // Steam, drops and glass are no surface for it. The brewing kits, the refrigerator and the rest of the solid
    // things that live in this group are: left out, they stood without a contact shade, and the light and the
    // edges of the wall behind them were painted over them.
    for (const o of fxGroup.children) {
      if (!SOLID_FX.test(o.name)) { o.visible = false; continue; }
      o.traverse((q) => {
        if (!q.isMesh || Array.isArray(q.material)) return;
        if (q.material.transparent ? !drinkBodies.has(q) : !q.material.depthWrite || q.material.isShaderMaterial) q.visible = false;
      });
    }
  };
  // The override material knows nothing of levels or of what is clear: liquids go in apart.
  const gtaoDraw = gtaoPass.renderOverride.bind(gtaoPass);
  gtaoPass.renderOverride = (renderer, material, target, ...rest) => {
    gtaoDraw(renderer, material, target, ...rest);
    if (target === gtaoPass.normalRenderTarget) { liquidFx.drawNormals(renderer, camera); shatterFx.shatter.films.drawNormals(renderer, camera); }
  };

  const effectContext = { THREE, nodes, fxGroup, DYNAMIC_LAYER, getPreset: () => preset };
  const liquidFx = createLiquidController(effectContext);
  const powder = createPowder({ ...effectContext, liquidFx });
  const grindFx = createGrindFx({ ...effectContext, powder, liquidFx });
  const brewFx = createBrewFx({ ...effectContext, liquidFx });
  const steamFx = createSteamFx({ ...effectContext, camera, liquidFx });
  // Ground coffee lying in the water of a vessel darkens it little by little.
  liquidFx.groundsIn((name) => grindFx.coffeeKg(name));

  // --- 8C3. Realism (Gemini, encargo 7): contact shadows and photographic materials.
  // (Its live cube-map probe is left out: kitchen_probe.hdr is the same view, path-traced
  // in Blender during the bake.)
  const contactShadows = createDynamicContactShadows({ scene, nodes, DYNAMIC_LAYER, THREE });
  contactShadows.setQuality(qualityTier);

  // --- 8C4. Moka pot coffee rising up the chimney, and the induction hob's ring (encargo 8)
  const hobFx = createHobFx({ nodes, THREE });
  const mokaFx = createMokaFx({ ...effectContext, steamFx, liquidFx });
  // Refuerzo fotográfico de respuesta especular / clearcoat (respeta reglas rawName 10B)
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const mName = mat.name || '';
      if (mName.includes('Chrome')) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 1.35);
      } else if (mName.includes('Steel')) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 1.22);
        if ('anisotropy' in mat) mat.anisotropy = 0.65;
      } else if (mName.includes('Brass')) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 1.25);
      } else if (mName.includes('BorosilicateGlass')) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 1.30);
        if ('thickness' in mat) mat.thickness = 0.012;
        if ('attenuationDistance' in mat) mat.attenuationDistance = 0.18;
        if ('attenuationColor' in mat) mat.attenuationColor.setHex(0xf4f9f7);
      } else if (mName.includes('CeramicCream')) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 1.05);
        if ('clearcoat' in mat) mat.clearcoat = 0.48;
        if ('clearcoatRoughness' in mat) mat.clearcoatRoughness = 0.12;
      } else if (mName.includes('WalnutVeneer')) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 0.92);
        if ('clearcoat' in mat) mat.clearcoat = 0.22;
        if ('clearcoatRoughness' in mat) mat.clearcoatRoughness = 0.32;
      }
      // Anisotropía de texturas para nitidez en ángulos rasantes de la encimera
      for (const texKey of ['map', 'normalMap', 'roughnessMap']) {
        if (mat[texKey]) {
          mat[texKey].anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        }
      }
    }
  });

  // The sill of the window shares its top with the counter at the corner: a hair above it, one of them wins.
  if (nodes.Kitchen_WindowSill) nodes.Kitchen_WindowSill.position.y += 0.0015;
  installApplianceFinishes({ nodes, environment: metalEnvironment });
  const reflection=createPanelReflection(renderer,nodes,camera,scene.environment,fxGroup);

  const glassPass = new GlassPass(scene,camera,metalEnvironment,liquidFx.planes);
  glassPass.view = new PassView(scene);
  composer.insertPass(glassPass, 2);
  effectContext.waterPass = new WaterRefraction(glassPass);
  composer.insertPass(effectContext.waterPass, 1);
  const updateCaustics = createCaustics(THREE,nodes,fxGroup,liquidFx);
  const lookPass = new KitchenLookPass(scene,camera,gtaoPass,{
    ...effectContext, lightmapsLoaded, sceneDepth:composer.renderTarget2.depthTexture
  });
  composer.insertPass(lookPass,composer.passes.indexOf(outputPass));
  gtaoPass.enabled = preset.useGTAO;
  const looks = createLooks({ scene, camera, composer, gtaoPass, before: outputPass, tier: qualityTier });
  const updatePenumbra = installContactPenumbra(scene,nodes);
  const setOpticsQuality = width => {
    glassPass.setQuality(preset.particleBudget,width < 700);
    lookPass.setQuality(preset,width < 700);
    reflection.setQuality(preset,width<700);
  };
  // High draws the occlusion at one sample per CSS pixel; the others at a share of the canvas.
  const sizeOcclusion = (w, h) => {
    const share = preset.aoScale < 1 ? preset.aoScale * renderer.getPixelRatio() : 1;
    gtaoPass.setSize(Math.max(1, Math.round(w * share)), Math.max(1, Math.round(h * share)));
    // The flames read this depth before the pass draws it again. Without this it would come back
    // at its old size, the pass could not draw into it any more and half the picture went black.
    renderer.initRenderTarget(gtaoPass.normalRenderTarget);
  };
  setOpticsQuality(initWidth);
  contactShadows.setQuality(preset.shadows ? qualityTier : 'low');
  studioKeyLight.castShadow = preset.shadows;

  // --- 8D. Pour-over FX (scale LCD, kettle pour, V60 drip) ---
  // The game wraps each fill in a pivot it scales and hides, so read the fill's
  // shown state up the parent chain and its real top from its world box.
  const fxBox = new THREE.Box3();
  const bedCentre = new THREE.Vector3();
  const fxShown = (o) => {
    if(o===nodes.V60_Grounds && grindFx.surface('V60_Dripper',bedCentre))return true;
    for(let q=o;q;q=q.parent)if(!q.visible)return false;
    return true;
  };
  const fxTopOf = (o, out) => {
    if(o===nodes.V60_Grounds && grindFx.surface('V60_Dripper',out))return out;
    fxBox.setFromObject(o);
    return out.set((fxBox.min.x + fxBox.max.x) / 2, fxBox.max.y, (fxBox.min.z + fxBox.max.z) / 2);
  };
  // Línea existente donde se obtienen los nodos/meshes de la escena:
  const scaleDisplayMesh = (nodes.Scale_Display || null);

  const scaleLcd = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 4;
    texture.flipY = false; // glTF UVs: v runs top-down

    if (scaleDisplayMesh && scaleDisplayMesh.isMesh) {
      const baseMat = Array.isArray(scaleDisplayMesh.material)
        ? scaleDisplayMesh.material[0]
        : scaleDisplayMesh.material;
      const lcdMat = baseMat.clone();
      lcdMat.map = texture;
      lcdMat.emissiveMap = texture;
      lcdMat.emissive = new THREE.Color(0xffffff);
      lcdMat.emissiveIntensity = 1.35;
      lcdMat.roughness = 0.14;
      lcdMat.metalness = 0.0;
      lcdMat.needsUpdate = true;
      scaleDisplayMesh.material = lcdMat;
    }

    const state = {
      grams: 0.0,
      tareOffset: 0.0,
      seconds: 0,
      showTimer: false,
      powered: true,
    };

    function formatTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      const mm = String(Math.floor(s / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      return `${mm}:${ss}`;
    }

    function redraw() {
      ctx.fillStyle = '#0D0A08';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (!state.powered) {
        texture.needsUpdate = true;
        return;
      }

      // Marco sutil LCD
      ctx.strokeStyle = 'rgba(245, 228, 195, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

      if (state.showTimer) {
        ctx.fillStyle = 'rgba(245, 228, 195, 0.78)';
        ctx.font = '600 40px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(formatTime(state.seconds), 24, canvas.height * 0.52);
      }

      const netGrams = Math.max(-99.9, Math.min(999.9, state.grams - state.tareOffset));
      const weightText = `${netGrams.toFixed(1)} g`;

      ctx.fillStyle = '#F5E4C3';
      ctx.font = '700 54px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(weightText, canvas.width - 22, canvas.height * 0.52);

      texture.needsUpdate = true;
    }

    redraw();

    return {
      setWeight(grams) {
        state.grams = Number.isFinite(grams) ? grams : 0.0;
        redraw();
      },
      setTime(seconds, visible = true) {
        state.seconds = Number.isFinite(seconds) ? seconds : 0;
        state.showTimer = visible;
        redraw();
      },
      tare() {
        state.tareOffset = state.grams;
        redraw();
      },
      setPower(on) {
        state.powered = Boolean(on);
        redraw();
      },
      reset() {
        state.grams = 0.0;
        state.tareOffset = 0.0;
        state.seconds = 0;
        state.showTimer = false;
        state.powered = true;
        redraw();
      },
    };
  })();

  const pourFx = createPourFx({ ...effectContext, liquidFx, steamFx, fxShown, fxTopOf });
  const dripFx = createDripFx({ ...effectContext, liquidFx });


  const shatterFx = createShatterFx({ ...effectContext, liquidFx, powder, camera, environment: metalEnvironment });

  // Aim passes through decorative FX to the cup or appliance underneath.
  const ignorePointer = () => {};
  fxGroup.traverse((o) => {
    o.layers.set(o.userData.layer ?? DYNAMIC_LAYER);
    o.raycast = ignorePointer;
  });

  await shatterFx.precompile(renderer,scene);

  // 9. Quality Tier Controller ('high' | 'medium' | 'low')
  function applyQualityTier(tier) {
    const normalized = String(tier || 'high').toLowerCase();
    const nextTier = QUALITY_PRESETS[normalized] ? normalized : 'high';
    qualityTier = nextTier;
    preset = QUALITY_PRESETS[qualityTier];

    const w = Math.max(1, canvas.clientWidth || canvas.width || initWidth);
    const h = Math.max(1, canvas.clientHeight || canvas.height || initHeight);
    renderer.setPixelRatio(density());
    renderer.setSize(w, h, false);

    renderer.shadowMap.enabled = preset.shadows;
    studioKeyLight.castShadow = preset.shadows;
    contactShadows.setQuality(preset.shadows ? qualityTier : 'low');
    renderer.shadowMap.needsUpdate = true;
    if (studioKeyLight.shadow.mapSize.x !== preset.shadowMapSize) {
      studioKeyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (studioKeyLight.shadow.map) {
        studioKeyLight.shadow.map.dispose();
        studioKeyLight.shadow.map = null;
      }
    }

    gtaoPass.enabled = preset.useGTAO;
    if (preset.useGTAO) {
      gtaoPass.updateGtaoMaterial({
        samples: preset.gtaoSamples,
        scale: preset.gtaoScale,
      });
    }

    const target = composer.renderTarget2;
    if (target.samples !== preset.msaa) { target.samples = preset.msaa; target.dispose(); }
    composer.setPixelRatio(density());
    composer.setSize(w, h);
    sizeOcclusion(w, h);
    setOpticsQuality(w);
    looks.tier(qualityTier); looks.resize(w, h);
    coast?.detail(preset.particleBudget);
    const nextAnisotropy = Math.min(preset.maxAnisotropy, renderer.capabilities.getMaxAnisotropy());
    for (const mat of calibratedMaterials) applyMaterialAnisotropy(mat, nextAnisotropy);
  }

  const fx = {
    waterPass: effectContext.waterPass,
    budget: () => preset.particleBudget,
    grind: grindFx,
    powder,
    brew: brewFx,
    steam: steamFx,
    pour: pourFx,
    drip: dripFx,
    drinks,
    shatter: shatterFx.shatter,
    scale: scaleLcd,
    liquid: liquidFx,
    moka: mokaFx,
    hob: hobFx,
    get quality() {
      return qualityTier;
    },
    set quality(val) {
      share = 1;
      changeTier(val);
    },
    setQuality(val) {
      share = 1;
      return changeTier(val);
    },
    get lightmapsLoaded() {
      return lightmapsLoaded;
    },
  };

  // Irradiance grid for what moves, set up after every effect has its materials.
  const irradiance = createIrradianceGrid(await loadIrradiancePromise, gltf.scene);
  fx.irradiance = irradiance;

  // The shadow maps are drawn again only when something that casts one has moved, appeared
  // or gone: they took a quarter of the frame in a kitchen where nothing was moving.
  renderer.shadowMap.autoUpdate = false;
  scene.matrixWorldAutoUpdate = false;        // once per frame, in render(), not once per pass
  let shadowState = NaN;
  function shadowsStale() {
    let sum = 0, i = 1;
    const walk = (o) => {
      if (!o.visible) return;
      if ((o.castShadow && o.isMesh) || o.isDirectionalLight) {
        const e = o.matrixWorld.elements;
        sum += (i++) * (e[0] * 1.31 + e[1] * 1.73 + e[2] * 2.11 + e[4] * 2.57 + e[5] * 3.07 + e[6] * 3.61 + e[8] * 4.13 + e[10] * 4.79
          + e[12] * 5.23 + e[13] * 5.87 + e[14] * 6.43);
        if (o.isInstancedMesh) sum += i * (o.count + o.instanceMatrix.version * 1.7);
        else if (o.isMesh) sum += o.geometry.id * .37;
      }
      for (const child of o.children) walk(child);
    };
    walk(scene);
    const stale = sum !== shadowState;
    shadowState = sum;
    return stale;
  }

  // 10. Frame Update (called externally by the game loop)
  let vistaTime = 0;
  function updateVista(step) {
    vistaTime += step;
    coast?.update(step, hours);
    if (seaLook) {
      seaLook.time.value = vistaTime;
      if (!seaLook.wired) { seaLook.wired = true; hours.sea(seaLook); }
    }
    for (const o of vista) {
      if (o.name === 'Vista_Sea' && o.material.map) { o.material.map.offset.set(vistaTime * 0.004, vistaTime * 0.0025); }
      else if (o.name.startsWith('Vista_Foam')) {
        const n = Number(o.name.at(-1)) || 0;
        if (o.material.map && n === 0) o.material.map.offset.x = vistaTime * 0.006;
        o.position.z = Math.sin(vistaTime * 0.35 + n * 2.1) * 2.5;       // the wash comes in and goes out
      } else if (o.name.startsWith('Vista_Glider')) {
        const n = Number(/^Vista_Glider_(\d+)/.exec(o.name)?.[1]) || 0;
        o.visible = hours.night < 0.35;                                   // nobody flies at night
        o.userData.home ??= o.position.clone();
        const a = vistaTime * (0.05 + n * 0.012) + n * 2.2;
        // Out over the water and well above the terrace: near, a wing is a crude thing.
        o.position.set(o.userData.home.x + Math.sin(a) * (45 + n * 12), o.userData.home.y + 16 + Math.sin(a * 2.3) * 5, o.userData.home.z + 38 + Math.sin(a * 2) * 9);
        o.rotation.y = Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
  }
  function update(dt = 0.016) {
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    if (step <= 0) return;
    updateVista(step);

    if (lookPass.day?.sunUp) lookPass.day.sunUp.value = hours.sun;      // no shaft of sun in the kitchen at night
    lookPass.update(step);
    camera.updateMatrixWorld();
    looks.update(step);
    updateCaustics();
    grindFx.update(step, preset);
    brewFx.update(step);
    steamFx.update(step, preset);
    liquidFx.update(step);
    if (shadowsStale()) { renderer.shadowMap.needsUpdate = true; contactShadows.update(); }
    pourFx.update(step);
    dripFx.update(step);
    shatterFx.update(step);
    powder.update(step);
    hobFx.update(step);
    mokaFx.update(step);
  }

  // The shadow maps were drawn again in every pass of every frame. Nothing in the kitchen
  // moves most of the time: draw them only when a caster moved, appeared or was hidden.
  // A served cup or other temporary prop may have left the scene for good.
  const casterState = new WeakMap();
  let casterFrame = 0;
  function updateShadows() {
    if (!preset.shadows) return;
    casterFrame++;
    let changed = false, shown = 0;
    scene.traverseVisible((o) => {
      if (!o.isMesh || !o.castShadow) return;
      shown++;
      const e = o.matrixWorld.elements;
      let was = casterState.get(o);
      if (!was) casterState.set(o, was = { m: new Float32Array(16), geometry: null, frame: 0 });
      if (was.frame !== casterFrame - 1 || was.geometry !== o.geometry) changed = true;
      for (let i = 0; i < 16; i++) if (Math.abs(was.m[i] - e[i]) > 1e-5) { was.m.set(e); changed = true; break; }
      was.frame = casterFrame; was.geometry = o.geometry;
    });
    if (changed || shown !== shadowCasters) renderer.shadowMap.needsUpdate = true;
    shadowCasters = shown;
  }
  let shadowCasters = -1;

  // 11. Two-Pass Layer-Isolated Render (called externally by the game loop)
  function render() {
    scene.updateMatrixWorld();
    fx.syncGuests?.();
    updateShadows();
    reflection.update();
    updatePenumbra();
    irradiance.update();
    scene.updateMatrixWorld();
    coast?.look(camera);
    composer.writeBuffer = composer.renderTarget1;
    composer.readBuffer = composer.renderTarget2;
    composer.readBuffer.resolveDepthBuffer = hours.pass.enabled || !gtaoPass.enabled;
    composer.render();
  }

  // The beans are tinted one by one: their program needs a colour from the start.
  const tinted = (o) => {
    if (o.isInstancedMesh && !o.instanceColor && /instanceColor/.test(o.material.vertexShader ?? '')) o.setColorAt(0, new THREE.Color(1, 1, 1));
    return o;
  };
  // Compile every material side by side, on the graphics driver's own threads, and wait without blocking.
  // `onProgress` is told how much of it is ready, from 0 to 1.
  async function compileAll(around = (start) => start(), onProgress = null) {
    const passes = [[staticPass.scene, STATIC_LAYER], [dynamicPass.scene, DYNAMIC_LAYER], [glassPass.view, GLASS_LAYER]];
    const mask = camera.layers.mask, target = renderer.getRenderTarget();
    // The room's surfaces take their layers (looks.js) before their shaders are made: left to the
    // first frame of the game, every one of them was made a second time, with the picture stopped.
    looks.scan();
    renderer.setRenderTarget(composer.readBuffer);
    around(() => { for (const [view, layer] of passes) {
      camera.layers.set(layer);
      const meshes = [];
      scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.test(camera.layers)) meshes.push(tinted(o)); });
      renderer.compile({ traverse: (f) => meshes.forEach(f), traverseVisible() {} }, camera, view);
    } });
    camera.layers.mask = mask;
    renderer.setRenderTarget(target);
    const patience = performance.now() + 30000;
    for (;;) {
      const all = renderer.info.programs.length, left = renderer.info.programs.filter((p) => !p.isReady()).length;
      onProgress?.(all ? 1 - left / all : 1);
      if (!left || performance.now() > patience) return;
      await new Promise((done) => setTimeout(done, 30));
    }
  }
  // Draw everything once while the loading text is still up: what is behind the player, what
  // is still hidden and the pieces that things will break into. Otherwise each material is
  // compiled, and each texture sent to the graphics card, the first time it comes into view,
  // and the picture stops for up to 150 ms.
  let warming = null;             // while it lasts, what is hidden is shown and hidden again
  function warm(...args) {
    const done = warmAll(...args).finally(() => { if (warming === done) warming = null; });
    warming = done;
    return done;
  }
  async function warmAll(extra = [], onProgress = null) {
    const hidden = [], culled = [], stage = new THREE.Group();
    for (const mesh of extra) { mesh.layers.set(DYNAMIC_LAYER); stage.add(mesh); }
    fxGroup.add(stage);
    // The compiling is the first half of the figure; the drawing, the second: a part of the
    // scene at a time, so that the figure moves and the page never looks stuck.
    await compileAll(undefined, onProgress && ((part) => onProgress(part * 0.35)));
    await new Promise((done) => setTimeout(done, 30));
    // The pictures go to the graphics card one by one, with a breath now and then: sent all at
    // once inside the first draw, they are most of a long stop with nothing moving.
    {
      const pictures = new Set();
      scene.traverse((o) => {
        for (const m of [o.material].flat()) {
          if (!m) continue;
          for (const key of ['map', 'lightMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'clearcoatMap', 'transmissionMap']) {
            const tex = m[key];
            if (tex?.isTexture && !tex.isRenderTargetTexture && !tex.isCubeTexture && tex.image && (tex.image.width || tex.image.data)) pictures.add(tex);
          }
        }
      });
      let sent = 0, since = performance.now();
      for (const tex of pictures) {
        try { renderer.initTexture(tex); } catch { /* sent with the first draw, as before */ }
        sent += 1;
        if (performance.now() - since < 40) continue;
        onProgress?.(0.35 + 0.4 * sent / pictures.size);
        await breath();
        since = performance.now();
      }
      onProgress?.(0.75);
    }
    scene.traverse((o) => {
      // Not the spare lights: with them on, every material of the room is compiled again, for nothing.
      if (!o.visible && !o.isLight) hidden.push(o);
      if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    });
    renderer.shadowMap.needsUpdate = true;
    try {
      // What can be seen first, then what is hidden, a share at a time.
      const SHARES = 6, each = Math.ceil(hidden.length / SHARES) || 1;
      render();
      onProgress?.(0.75 + 0.25 / (SHARES + 1));
      for (let n = 0; n * each < hidden.length; n += 1) {
        const share = hidden.slice(n * each, (n + 1) * each);
        await breath();
        for (const o of share) o.visible = true;
        render();
        onProgress?.(0.75 + 0.25 * (n + 2) / (SHARES + 1));
      }
    } finally {
      for (const o of hidden) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
      stage.removeFromParent();
      stage.clear();
    }
    renderer.shadowMap.needsUpdate = true;
    render();
  }

  // The same page may run on a gaming card or, when the window is on a screen plugged into the
  // motherboard, on the processor's own graphics, thirty times slower. Time the first view
  // and go down a step until it fits in a frame.
  const LEVELS = [['high', 1], ['high', .8], ['high', .65], ['medium', .65], ['medium', .5], ['low', .5], ['low', .35]];
  const pixel = new Uint8Array(4);
  function cost() {
    const gl = renderer.getContext();
    const draw = () => { render(); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    draw();                               // the first one after a change may still be compiling
    const t = performance.now();
    draw();
    return performance.now() - t;
  }
  const TIER_ORDER = ['high', 'medium', 'low', 'lowest'];
  let level = 0;
  // The levels lighter than what is drawn now. The game may start at a lower tier (quality.js):
  // going "down" from there must never turn the shadows back on.
  const lighter = () => {
    const at = TIER_ORDER.indexOf(qualityTier);
    return LEVELS.map((_, n) => n).filter((n) => {
      const rank = TIER_ORDER.indexOf(LEVELS[n][0]);
      return rank > at || (rank === at && LEVELS[n][1] < share);
    });
  };
  // With and without shadows every material is another program. Compile the ones about to be
  // needed first, off the frame: switched at once, the picture stops for half a minute on a slow card.
  let changing = Promise.resolve();
  function changeTier(tier) {
    const next = QUALITY_PRESETS[tier] ? tier : 'high';
    changing = changing.then(async () => {
      if (QUALITY_PRESETS[next].shadows !== preset.shadows) {
        const lights = [studioKeyLight, contactShadows.light], was = lights.map((l) => l.castShadow), on = renderer.shadowMap.enabled;
        const swap = (enabled, cast) => { renderer.shadowMap.enabled = enabled; lights.forEach((l, n) => { l.castShadow = cast[n]; }); };
        await compileAll((start) => {
          swap(!on, lights.map(() => !on));
          try { start(); } finally { swap(on, was); }
        });
      }
      applyQualityTier(next);
    });
    return changing;
  }
  function setLevel(n) {
    level = Math.min(LEVELS.length - 1, n);
    share = LEVELS[level][1];
    return changeTier(LEVELS[level][0]);
  }
  async function fit(limit = 13) {
    for (;;) {
      const ms = cost(), next = lighter();
      if (ms <= limit || !next.length) return { level, ms };
      await setLevel(next[Math.min(next.length - 1, ms > limit * 4 ? 1 : 0)]);
    }
  }
  // While playing: `ms` is how long a frame took and `work` how much of it was the game's own
  // sums, which fewer pixels would not shorten. After a second and a half of slow frames the
  // drawing is timed again: a browser saving power also gives slow frames, and there sharpness
  // is not to blame.
  const pace = { slow: 0, t: 0, n: 0 };
  function keepPace(ms, work) {
    if (ms > 400) return;                 // the tab was away
    pace.t += ms;
    if (pace.t < 0) return;
    pace.n++;
    if (ms > 21 && work < ms * .4) pace.slow++;
    if (pace.t < 1500) return;
    const slow = pace.slow > pace.n * .6 && lighter().length > 0;
    pace.slow = pace.t = pace.n = 0;
    if (slow) { pace.t = -Infinity; fit(18).finally(() => { pace.t = -8000; }); }
  }

  // 12. Resize Handler
  function resize(width, height) {
    const w = Math.max(1, Math.floor(width || canvas.clientWidth || window.innerWidth || 1280));
    const h = Math.max(1, Math.floor(height || canvas.clientHeight || window.innerHeight || 720));

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(density());
    renderer.setSize(w, h, false);

    composer.setPixelRatio(density());
    composer.setSize(w, h);
    sizeOcclusion(w, h);
    setOpticsQuality(w);
    looks.resize(w, h);
  }

  // The parts of the café that can wait (extras with `later`): loaded once the game is on, mounted
  // hidden, lit, their shaders compiled off the frame, then shown. One promise for all of them.
  let later = null;
  function loadLater() {
    later ??= (async () => {
      for (const x of extras.filter((e) => e.later && defer)) {
        try {
          const item = { x, extra: await gltfLoader.loadAsync(x.glbUrl) };
          const root = item.extra.scene;
          mountExtra(item);
          if (nodes.Buenavista) adaptVista(root);      // its old terrace gives way to the new one
          root.visible = false;
          root.updateMatrixWorld(true);
          root.traverse(setup);
          const aniso = Math.min(preset.maxAnisotropy, renderer.capabilities.getMaxAnisotropy());
          root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m) applyMaterialAnisotropy(m, aniso); });
          if (x.lightmapsUrl) await applyLightmaps(x.lightmapsUrl).catch((err) => console.warn('[kitchen/render] No lightmaps for', x.lightmapsUrl, err));
          // A film may ask for it before the game is warm: shown now, warm() would hide it again for good.
          await warming?.catch(() => {});
          // Still hidden: its shaders are compiled for the pictures the passes really draw (compileAll;
          // compileAsync on the whole scene made them for the screen instead, and the first frame made
          // them again, all at once, with the game stopped), and its pictures go to the graphics card
          // one at a time.
          try { await compileAll(); } catch { /* compiled as it comes into view */ }
          const pictures = new Set();
          root.traverse((o) => {
            for (const m of [o.material].flat()) for (const key of m ? ['map', 'lightMap', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap', 'aoMap'] : []) {
              const tex = m[key];
              if (tex?.isTexture && !tex.isRenderTargetTexture && !tex.isCubeTexture && tex.image && (tex.image.width || tex.image.data)) pictures.add(tex);
            }
          });
          for (const tex of pictures) { try { renderer.initTexture(tex); } catch { /* sent with the first draw */ } await breath(); }
          await warming?.catch(() => {});
          root.visible = true;
          renderer.shadowMap.needsUpdate = true;
        } catch (err) { console.warn('[kitchen/render] Not loaded:', x.glbUrl, err); }
      }
    })();
    return later;
  }

  return {
    loadLater,
    renderer,
    scene,
    camera,
    hours,
    get coast() { return coast; },
    nodes,
    update,
    render,
    warm,
    fit,
    keepPace,
    get level() { return level; },
    cost,
    setLevel,
    resize,
    fx,
    irradiance,
    composer,
    looks,
  };
}

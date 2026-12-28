import * as THREE from 'three';
import { turf } from './terrace-turf.js';

// Texturas originales CC0-1.0. UV = (x, z) en metros. RGB en sRGB, brillo en A.
function randomSequence(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

// Ruido periódico. Cada lado de la rejilla tiene una potencia de dos de celdas.
function field(size, cells, random) {
  const values = Float32Array.from({ length: cells * cells }, () => random() * 2 - 1);
  const scale = cells / size;
  const mask = cells - 1;
  return (x, y) => {
    const u = x * scale, v = y * scale;
    const i = Math.floor(u), j = Math.floor(v);
    const a = j * cells, b = ((j + 1) & mask) * cells;
    const k = (i + 1) & mask;
    const s = u - i, t = v - j;
    return (1 - t) * ((1 - s) * values[a + i] + s * values[a + k])
      + t * ((1 - s) * values[b + i] + s * values[b + k]);
  };
}

function surface(name, pixels, size, metres) {
  const map = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size);
  map.name = name;
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(1 / metres);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ name, map });
  mat.onBeforeCompile = satin;
  mat.customProgramCacheKey = () => 'terrace-satin-v1';
  return mat;
}

// Una sola lectura de textura. El canal A mide cuánto se ha pulido cada pieza.
// Sumar antes de la oclusión mantiene la sombra del toldo incluso a contraluz.
function satin(shader) {
  const varying = 'varying vec4 vPavingEye;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    vPavingEye = vec4(cameraPosition - (modelMatrix * vec4(transformed, 1.)).xyz,
                      max(0., (mat3(modelMatrix) * normal).y));
  `);
  shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', `
    #include <map_fragment>
    float polish = sampledDiffuseColor.a * clamp(vPavingEye.w, 0., 1.);
    diffuseColor.a = opacity;
    vec3 ray = normalize(vPavingEye.xyz) * vec3(-1., 1., -1.);
    float grazing = 1. - clamp(ray.y, 0., 1.);
    float rim = grazing * grazing * grazing;
    // Horizonte despejado hacia el Pacífico (+Z), más apagado hacia la fachada.
    float coast = smoothstep(-.65, .85, ray.z);
    vec3 sky = mix(vec3(.44, .36, .32), vec3(.78, .88, 1.), coast);
    float gleam = smoothstep(.79, 1., dot(ray, vec3(.53, .38, .758)));
    diffuseColor.rgb += polish * (sky * (.012 + .19 * rim)
                         + vec3(.12, .108, .094) * gleam * gleam);
  `);
}

const clamp = THREE.MathUtils.clamp;

function paving(dark) {
  const size = dark ? 512 : 1024;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const random = randomSequence(dark ? 3751 : 7327);
  const stain = field(size, 8, random);
  const clay = field(size, size / 32, random);
  const grit = field(size, size / 4, random);
  const count = size / 64;
  const tiles = Array.from({ length: count * (size / 32) }, () => ({
    value: (random() - .5) * (dark ? 19 : 27),
    hue: (random() - .5) * (dark ? 7 : 17),
    gloss: .48 + .42 * random(),
    inset: .95 + .48 * random(),
    tilt: (random() - .5) * .028
  }));
  // Piezas de 22 × 11 cm. Juntas de 6–9 mm con aristas redondeadas y mellas.
  for (let y = 0, p = 0; y < size; y++) {
    const row = y >> 5;
    const v = (y & 31) - 15.5;
    for (let x = 0; x < size; x++, p += 4) {
      const xx = (x + (row & 1) * 32) % size;
      const u = (xx & 63) - 31.5;
      const tile = tiles[row * count + (xx >> 6)];
      const dx = 32 - Math.abs(u - v * tile.tilt);
      const dy = 16 - Math.abs(v + u * tile.tilt);
      const grain = random() - .5, gritAt = grit(x, y);
      const cloud = clay(x, y), dust = stain(x, y);
      const wear = clamp((gritAt + .4 * cloud + .45 * grain - .57) * 3, 0, 1);
      const dist = Math.min(dx, dy) - .52 * Math.max(0, 3.4 - Math.max(dx, dy))
        - tile.inset - .39 * gritAt - .32 * grain - wear * 1.25;
      const face = clamp(.5 + dist, 0, 1);
      const lit = dx < dy ? u < 0 : v > 0;
      const slope = Math.max(0, 1 - Math.abs(dist - .93) / 1.46);
      const bevel = slope * (lit ? 49 : -39);
      const tone = 7 * dust + 8 * cloud + 8 * gritAt + 19 * grain;
      const shade = tile.value + bevel + wear * 9;
      const joint = (dark ? 35 : 157) + 17 * dist + 20 * grain;
      pixels[p] = tone + (1 - face) * joint + face * ((dark ? 82 : 188) + shade);
      pixels[p + 1] = tone + (1 - face) * (joint - (dark ? 1 : 19))
        + face * (81 + shade + tile.hue);
      pixels[p + 2] = tone + (1 - face) * (joint - (dark ? 2 : 33))
        + face * ((dark ? 79 : 58) + shade * .87 + tile.hue * .7);
      pixels[p + 3] = face * (dark ? 167 : 229) * (tile.gloss + .16 * cloud
        - .13 * dust + .17 * grain - .32 * wear + (lit ? .25 : -.4) * slope);
    }
  }
  const mat = surface(dark ? 'Terrace charcoal' : 'Terrace terracotta', pixels, size, count * .22);
  if (dark) mat.map.rotation = Math.PI / 4;
  return mat;
}

function concrete() {
  const size = 512;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const random = randomSequence(173);
  const stain = field(size, 8, random);
  const sand = field(size, 64, random);
  const slabs = Float32Array.from({ length: 16 }, () => 15 * (random() - .5));
  // Paños de 80 cm. La franja alisada junto al corte se ensucia en la junta.
  for (let y = 0, p = 0; y < size; y++) {
    const v = (y & 127) - 63.5;
    for (let x = 0; x < size; x++, p += 4) {
      const u = (x & 127) - 63.5;
      const grit = sand(x, y), grain = random() - .5;
      const d = 64 - Math.max(Math.abs(u), Math.abs(v)) + .39 * grit + .3 * grain;
      const lip = Math.max(0, 1 - Math.abs(d - 1.9));
      const seam = clamp(1.57 - d, 0, 1);
      const light = Math.abs(u) > Math.abs(v) ? u < 0 : v > 0;
      const stone = slabs[(y >> 7) * 4 + (x >> 7)] + 12 * stain(x, y) + 10 * grit;
      const pores = Math.max(0, grain + .22 * grit - .43) * 240;
      const tone = stone + 26 * grain - pores - seam * 101 + lip * (light ? 27 : -26)
        - 17 * Math.max(0, 1 - d / 6);
      pixels[p] = 194 + tone;
      pixels[p + 1] = 186 + tone;
      pixels[p + 2] = 173 + tone;
      pixels[p + 3] = (1 - seam) * (49 + 16 * grit + 20 * grain);
    }
  }
  return surface('Terrace concrete', pixels, size, 3.2);
}

function paint(blue) {
  const size = 256;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const random = randomSequence(blue ? 4232 : 9123);
  const dirt = field(size, 8, random);
  const wear = field(size, 32, random);
  const fleck = field(size, 128, random);
  for (let y = 0, p = 0; y < size; y++) {
    for (let x = 0; x < size; x++, p += 4) {
      const grit = random() - .5, stain = dirt(x, y);
      const scuff = wear(x, y) + .55 * fleck(x, y) + .55 * grit + .28 * stain;
      const chip = clamp((scuff - .78) * 4, 0, 1);
      const tone = 13 * stain + 23 * grit - 9 * scuff;
      pixels[p] = (blue ? 70 : 248) + tone + chip * (blue ? 47 : -131);
      pixels[p + 1] = (blue ? 199 : 191) + tone - chip * (blue ? 89 : 81);
      pixels[p + 2] = (blue ? 211 : 33) + tone + chip * (blue ? -112 : 66);
      pixels[p + 3] = (1 - chip) * (111 - 44 * scuff + 28 * grit);
    }
  }
  return surface(blue ? 'Terrace turquoise paint' : 'Terrace yellow paint', pixels, size, .86);
}

export function terraceSurfaces() {
  return {
    brick: paving(false), grass: turf(), dark: paving(true),
    concrete: concrete(), yellow: paint(false), blue: paint(true)
  };
}

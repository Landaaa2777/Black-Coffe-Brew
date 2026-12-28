import * as THREE from 'three';

// Césped sintético de pelo corto. Textura original CC0-1.0.
// R: luz de raíz a punta. GB: pendientes del pelo. A: dirección de cepillado.
// Los cuatro canales son datos lineales, para que el mipmap promedie el relieve.
function pileMap() {
  const n = 512, mask = n - 1;
  const pixels = new Uint8ClampedArray(n * n * 4);
  const height = new Float32Array(n * n);
  let seed = 8361;
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223;
    return (seed >>> 0) / 4294967296;
  }
  const index = (x, y) => (y & mask) * n + (x & mask);
  const smooth = t => t * t * (3 - 2 * t);
  const nap = Float32Array.from({ length: 256 }, random);
  const at = (x, y) => nap[(y & 15) * 16 + (x & 15)];
  for (let y = 0; y < n; y++) {
    const j = y >> 5, v = smooth((y & 31) / 32);
    for (let x = 0; x < n; x++) {
      const i = x >> 5, u = smooth((x & 31) / 32);
      const a = at(i, j) * (1 - u) + at(i + 1, j) * u;
      const b = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
      const k = index(x, y);
      pixels[4 * k + 3] = 255 * (a * (1 - v) + b * v);
      pixels[4 * k] = 55 + 75 * random();
      height[k] = random() * .32;
    }
  }

  // Cintas finas de 6–14 mm. Cubrir dos columnas según la posición
  // subpíxel evita los escalones al inclinar las fibras de un mismo mechón.
  for (let i = 0; i < 73000; i++) {
    const x = random() * n, y = Math.floor(random() * n);
    const brush = pixels[4 * index(x, y) + 3] / 255 - .5;
    const tilt = brush * 1.35 + random() * 1.5 - .75;
    const curl = (random() - .5) * 4;
    const length = 4 + Math.floor(7 * random());
    const tint = 95 * random() - 47;
    const lift = random() * .3;
    for (let j = 0; j < length; j++) {
      const t = j / (length - 1);
      const u = x + j * tilt + curl * t * (1 - t);
      const left = Math.floor(u);
      const light = 69 + tint + 133 * t;
      const h = lift + t * .65;
      for (let s = 0; s <= 1; s++) {
        const k = index(left + s, y + j);
        const cover = Math.min(1, (1 - Math.abs(u - left - s)) * (1.55 - .45 * t));
        height[k] += cover * (h - height[k]);
        pixels[4 * k] += cover * (light - pixels[4 * k]);
      }
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = 4 * index(x, y);
      pixels[p + 1] = 128 + 175 * (height[index(x - 1, y)] - height[index(x + 1, y)]);
      pixels[p + 2] = 128 + 175 * (height[index(x, y - 1)] - height[index(x, y + 1)]);
    }
  }
  const map = new THREE.DataTexture(new Uint8Array(pixels.buffer), n, n);
  map.name = 'Terrace turf pile';
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

const pile = /* glsl */ `
  {
    vec2 p = vMapUv;
    vec3 eye = normalize(vTurfEye);
    // Una sola textura a tres escalas. El cepillado estira la trama
    // longitudinalmente y desplaza las fibras sin cortar sus derivadas.
    float sweep = texture2D(map, p * vec2(.211, .079)).a - .5;
    vec4 tuft = texture2D(map, mat2(.393,.084,-.084,.393) * p + .27);
    vec4 yarn = texture2D(map, p / .74 + vec2(sweep, tuft.a - .5) * .025);
    vec2 relief = (yarn.gb - .5) + .38 * (tuft.gb - .5);
    float blade = yarn.r - .5;
    float grain = tuft.r - .5;

    // Unión entre rollos. Atenuar la línea cuando ocupa menos de un píxel.
    float roll = p.x + .91 + .005 * (tuft.a - .5);
    float d = abs(fract(roll * .25 + .5) - .5) * 4.;
    float band = .006 + .55 * fwidth(roll);
    float seam = (1. - smoothstep(0., band, d)) * (.006 / band);
    float lay = sweep + .36 * (tuft.a - .5) + .16 * (yarn.a - .5);
    float light = 1. + 1.28 * blade + .42 * grain + dot(relief, vec2(.42, -.28));
    light += lay * (.085 + .13 * eye.x) - .19 * seam;
    vec3 tint = vec3(.15, .035, -.12) * (grain + .45 * lay);
    vec3 turfColor = diffuseColor.rgb * max(.18, light) * (1. + tint);

    // Brillo ancho en las puntas vistas a contrapelo, antes de aplicar el AO.
    float rim = 1. - clamp(eye.y, 0., 1.);
    float along = dot(eye.xz, vec2(.55 * lay, .87));
    float sheen = rim * rim * (.64 + .38 * along);
    float tips = max(.0, 1. + blade + dot(eye.xz, relief));
    diffuseColor.rgb = turfColor + vec3(.076, .088, .054) * sheen * tips;
  }
`;

export function turf() {
  const mat = new THREE.MeshBasicMaterial({ name: 'Terrace turf', map: pileMap() });
  mat.color.setRGB(118 / 255, 146 / 255, 66 / 255, THREE.SRGBColorSpace);
  mat.customProgramCacheKey = () => 'terrace-turf-v1';
  mat.onBeforeCompile = shader => {
    const varying = 'varying vec3 vTurfEye;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vTurfEye = cameraPosition - (modelMatrix * vec4(transformed, 1.)).xyz;
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', pile);
  };
  return mat;
}

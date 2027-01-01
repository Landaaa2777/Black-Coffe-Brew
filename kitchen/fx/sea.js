// The sea of the far view: one flat sheet with a painted texture, made to move.
//
// No vertex moves. For each pixel of the water the slope of six swells is worked out from where
// that pixel is in the world, and with that slope:
//   - the painted water is a little lighter on the side of the swell that faces the sun;
//   - the sky is seen in it, more the flatter the look (Fresnel);
//   - the sun, or the moon, leaves its path of glints.
// A swell that is smaller than a few pixels is left out (far away the water is flat, and its glint
// wide), so nothing shimmers at the horizon and no stripes are left there.
//
//   seaWaves(material) → { time, sun, sunGlint, moon, moonGlint, sky, high }   (uniforms)
//   farHill(mesh)        the headland or the island: a ridge with a ragged top, its foot in the haze
//   air                  the sky of the hour (fx/hours.js sets it): what is far away ends in its colour
//   stain                how wide the stain of the rival's plant is, 0 to 1 (idle/shore.js sets it)
//
// `material` is the sea's MeshBasicMaterial: its texture, fog and colour stay as they are.
import * as THREE from 'three';

// What the far things end in: `sky`, the sky of the hour as a cube; `back`, one over what the pass
// of the hour will multiply the outdoors by (fx/hours.js); `dark`, 1 when the sun is behind the hills.
export const air = { sky: { value: null }, back: { value: new THREE.Vector3(1, 1, 1) }, dark: { value: 0 } };
export const stain = { value: 0 };

const NOISE = /* glsl */`
  varying vec3 vSeaAt;
  uniform samplerCube airSky;
  uniform vec3 airBack;
  float seaHash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float seaNoise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(seaHash(i), seaHash(i + vec2(1, 0)), f.x), mix(seaHash(i + vec2(0, 1)), seaHash(i + vec2(1, 1)), f.x), f.y); }
  // The sky just over the horizon, the way one looks.
  vec3 airLow(vec3 ray) { return textureCube(airSky, vec3(ray.x, .003, ray.z)).rgb * airBack; }
`;

const HEAD = /* glsl */`${NOISE}
  uniform float seaTime, seaStain;
  uniform vec3 seaSun, seaSunGlint, seaMoon, seaMoonGlint, seaSky, seaHigh;
  // The stain of the plant: one blot at the pipes and a long tail that drifts towards the café.
  float seaBlot(vec2 p, vec2 at, vec2 size) { p = (p - at) / size; return 1. - dot(p, p); }
`;

const WAVES = /* glsl */`
  vec3 seaGlow = vec3(0.);
  {
    vec3 toEye = cameraPosition - vSeaAt;
    float dist = length(toEye);
    vec3 V = toEye / dist;
    vec2 p = vSeaAt.xz;
    // No crest is a ruled line, none is as long as the bay and they are not all as tall: the water is
    // pushed about before the swells are read, and they come in groups.
    vec2 bent = vec2(seaNoise(p * .013 + seaTime * .011), seaNoise(p.yx * .017 + 40. - seaTime * .009)) - .5;
    float group = seaNoise(p * .021 + vec2(seaTime * .02, -seaTime * .035)), patchy = seaNoise(p * .006 + 7.);
    p += 34. * bent + 1.2 * sin(p.yx * .113 - seaTime * .05);
    // How much water one pixel covers, along the look.
    float foot = dist * dist * .0016 / max(abs(toEye.y), 1.);
    vec2 g = vec2(0.);
    float lost = 0., keep, f;
    #define SWELL(dir, len, amp, speed) f = 6.2832 / len; keep = 1. - smoothstep(.05, .27, foot / len); lost += 1. - keep; g += dir * (amp * f * keep * cos(dot(dir, p) * f + seaTime * speed));
    SWELL(vec2(.21, .98), 34., .50, .55)
    SWELL(vec2(-.35, .94), 19., .30, .8)
    g *= .25 + 1.5 * group;
    SWELL(vec2(.62, .78), 9.5, .16, 1.15)
    SWELL(vec2(-.72, .69), 4.3, .07, 1.7)
    SWELL(vec2(.93, .37), 2.1, .035, 2.4)
    SWELL(vec2(-.10, -.99), 1.2, .018, 3.1)
    lost /= 6.;
    // Looked at from low down, the back of a swell is hidden by the one before it.
    g *= (.7 + .6 * patchy) * clamp(V.y * 4.5, .3, 1.);
    vec3 N = normalize(vec3(-g.x, 1., -g.y));
    float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
    vec3 R = reflect(-V, N);
    R.y = abs(R.y);
    // Dirty water is water: it is brown under the same swells, torn at its edge and in threads.
    float foul = 0.;
    if (seaStain > 0.) {
      vec2 q = vSeaAt.xz + 60. * bent;
      float wide = .35 + 1.25 * seaStain;
      foul = max(seaBlot(q, vec2(231., 423.), vec2(48., 48.) * wide), max(seaBlot(q, vec2(160., 480.), vec2(108., 66.) * wide), seaBlot(q, vec2(35., 536.), vec2(156., 78.) * wide)));
      if (foul > -.6) foul = smoothstep(-.25, .75, foul + .9 * (seaNoise(q * vec2(.022, .055) + 3.) - .5) + .35 * (seaNoise(q * vec2(.09, .2)) - .5)) * (.35 + .5 * seaStain);
      else foul = 0.;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.115, .088, .034), foul);
    }
    // The side of the swell that faces the light.
    diffuseColor.rgb *= clamp(1. - .8 * dot(g, seaSun.xz), .62, 1.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(seaSky, seaHigh, smoothstep(.03, .85, R.y)), fres * .7);
    // Glints: sharp where the swells are seen, one wide soft path where they are not.
    float shine = mix(340., 26., lost), gain = mix(2.6, .55, lost) * (1. - .5 * foul);
    seaGlow = seaSunGlint * (gain * pow(max(dot(R, seaSun), 0.), shine)) + seaMoonGlint * (gain * pow(max(dot(R, seaMoon), 0.), shine * .6));
  }
`;

// The haze over the water ends in the colour the sky has there: the horizon is no line.
const HAZE = /* glsl */`
  #ifdef USE_FOG
  {
    vec3 look = vSeaAt - cameraPosition;
    float far = 1. - exp(-fogDensity * fogDensity * dot(look, look)), melt = smoothstep(.45, 1., far);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, airLow(normalize(look)), melt), far);
    // The path of the sun on the water is seen far into the haze, and goes out with it.
    gl_FragColor.rgb += seaGlow * (1. - .72 * far) * (1. - melt * melt);
  }
  #else
  gl_FragColor.rgb += seaGlow;
  #endif
`;

const vary = (shader) => shader.vertexShader
  .replace('#include <common>', '#include <common>\nvarying vec3 vSeaAt;')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeaAt = (modelMatrix * vec4(position, 1.)).xyz;');

// The headland and the island of vista.glb are balls of a few faces, all haze: against the sky they
// were flat shapes with corners, cut off at the foot. Each becomes a ridge of the same size in the same
// place. It is drawn as what is a long way off is: a darker piece of the sky behind it, a little of
// its relief, and the mist of the sea up to its knees.
export function farHill(mesh) {
  const g = mesh.geometry;
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()), r = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + c.x) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  const ridge = new THREE.SphereGeometry(1, 128, 40, 0, Math.PI * 2, 0, Math.PI / 2), p = ridge.attributes.position;
  for (let k = 0; k < p.count; k += 1) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    let high = 0, part = 0.5;
    for (let o = 0, f = 2.3; o < 5; o += 1, f *= 2.1, part *= 0.5) high += part * (1 - Math.abs(2 * noise(x * f + o * 9, z * f + o * 5) - 1));
    p.setXYZ(k, c.x + x * r.x, c.y + r.y * y * (0.56 + 0.55 * high), c.z + z * r.z);
  }
  ridge.computeVertexNormals();
  mesh.geometry = ridge;
  const m = new THREE.MeshBasicMaterial({ name: mesh.name });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { airSky: air.sky, airBack: air.back, airDark: air.dark });
    shader.vertexShader = vary(shader).replace('varying vec3 vSeaAt;', 'varying vec3 vSeaAt; varying float vHillSun;')
      .replace('vSeaAt =', `vHillSun = dot(normal, vec3(-.3, .37, .88));\nvSeaAt =`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying float vHillSun; uniform float airDark;`)
      .replace('#include <fog_fragment>', /* glsl */`
        {
          vec3 ray = normalize(vSeaAt - cameraPosition), low = airLow(ray);
          // (Not the sun or the moon, if they are behind it.)
          vec3 behind = min(textureCube(airSky, ray).rgb * airBack, low * 1.5 + .05);
          float mist = 1. - smoothstep(-40., 140., vSeaAt.y + 26. * (seaNoise(vec2(ray.x * 30., vSeaAt.y * .012)) - .5));
          vec3 body = behind * mix(vec3(.66, .70, .74) * (.93 + .16 * vHillSun), vec3(.42, .40, .46), airDark);
          gl_FragColor.rgb = mix(body, low, mist);
        }`);
  };
  m.customProgramCacheKey = () => 'far-hill';
  mesh.material = m;
}

export function seaWaves(material) {
  const u = {
    seaTime: { value: 0 },
    seaSun: { value: new THREE.Vector3(-0.3, 0.37, 0.88).normalize() },
    seaSunGlint: { value: new THREE.Vector3(1.0, 0.84, 0.6) },
    seaMoon: { value: new THREE.Vector3(0, 1, 0) },
    seaMoonGlint: { value: new THREE.Vector3(0, 0, 0) },
    seaSky: { value: new THREE.Vector3(1.0, 0.77, 0.52) },
    seaHigh: { value: new THREE.Vector3(0.12, 0.31, 0.81) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, { airSky: air.sky, airBack: air.back, seaStain: stain });
    shader.vertexShader = vary(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${WAVES}`)
      .replace('#include <fog_fragment>', HAZE);
  };
  material.customProgramCacheKey = () => 'sea-waves';
  material.needsUpdate = true;
  return { time: u.seaTime, sun: u.seaSun, sunGlint: u.seaSunGlint, moon: u.seaMoon, moonGlint: u.seaMoonGlint, sky: u.seaSky, high: u.seaHigh };
}

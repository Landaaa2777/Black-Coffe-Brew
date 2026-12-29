/* ==========================================================================
   BLACK COFFEE BREW · LOOKS
   Twelve layers over the picture of the room and of its people, in the order
   they were added. Each one is a number: set(n) keeps the layers up to n and
   drops the rest (0: the picture as it was before any of them), so the same
   frame can be looked at with and without a layer.

     1 procedural noise    plaster, cloth and skin stop being one flat colour
     2 normals             a relief worked out from that same noise
     3 roughness           worn and polished patches, a satin floor
     4 ambient occlusion   wider, for the furniture of the room (render.js › GTAO)
     5 soft shadows        people: a contact shadow and a wide penumbra
     6 subsurface light    skin lets the light through at its edges
     7 planar reflections  the floor of the room mirrors what stands on it
     8 rim light           a line of light along who stands against the room
     9 volumetric fog      the air glows under each lamp
    10 depth of field      in a film, what is not looked at goes soft
    11 bloom               lamps and screens bleed light
    12 tone mapping        a firmer curve and warmer lights under AgX

   The first three, 6 and 8 are a few lines added to the programs of the
   materials (dress); they cost nothing when a level turns them off, since a
   uniform does it. The rest are passes of their own, left out on the lower
   graphics levels (tier).
   ========================================================================== */
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const LAYERS = 12;
// 5. Whether people stand on soft shadows (idle/people.js reads it).
export const SOFT = { on: false };
// One set of uniforms for every dressed material.
const U = {
  uLookNoise: { value: 0 }, uLookBump: { value: 0 }, uLookRough: { value: 0 }, uLookSss: { value: 0 }, uLookRim: { value: 0 },
  uLookSun: { value: new THREE.Vector3(0, 1, 0) },        // to the light, in view space
  uLookSunW: { value: new THREE.Vector3(0.42, 0.7, 0.58).normalize() },   // ...and in the world
  uLookMirror: { value: null }, uLookMirrorM: { value: new THREE.Matrix4() }, uLookRefl: { value: 0 },
};

// What each kind of surface takes: [noise scale (1/m), tint, relief scale, relief, roughness swing].
const KINDS = {
  plaster: { scale: 1.6, fine: 26, grain: 0.2, tint: 0.2, bump: 17, relief: 0.13, shade: 0.2, rough: 0.2 },
  wood: { scale: 1.1, fine: 18, tint: 0.22, bump: 0, relief: 0, shade: 0, rough: 0.45 },
  floor: { scale: 0.55, fine: 9, tint: 0.2, bump: 0, relief: 0, shade: 0, rough: 0.55, mirror: true },
  stone: { scale: 2.2, fine: 30, tint: 0.2, bump: 22, relief: 0.6, shade: 0.5, rough: 0.3 },
  cloth: { scale: 7, fine: 170, tint: 0.26, bump: 150, relief: 0.5, shade: 0, rough: 0.2, local: true, rim: 1 },
  seat: { scale: 5, fine: 120, tint: 0.26, bump: 110, relief: 0.45, shade: 0.3, rough: 0.3 },
  skin: { scale: 9, fine: 90, tint: 0.1, bump: 70, relief: 0.18, shade: 0, rough: 0.25, local: true, skin: true, rim: 1 },
  hair: { scale: 12, fine: 140, tint: 0.2, bump: 120, relief: 0.6, shade: 0, rough: 0.3, local: true, rim: 0.6 },
};

const HEAD = /* glsl */`
uniform float uLookNoise, uLookBump, uLookRough, uLookSss, uLookRim, uLookRefl;
uniform vec3 uLookSun, uLookSunW;
uniform sampler2D uLookMirror;
uniform mat4 uLookMirrorM;
varying vec3 vLookPos;
varying vec3 vLookWorld;
float lkHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lkNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lkHash(i), lkHash(i + vec3(1, 0, 0)), f.x), mix(lkHash(i + vec3(0, 1, 0)), lkHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(lkHash(i + vec3(0, 0, 1)), lkHash(i + vec3(1, 0, 1)), f.x), mix(lkHash(i + vec3(0, 1, 1)), lkHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float lkFbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * lkNoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s / 0.9375; }
float lkRelief(vec3 p) { return 0.65 * lkNoise(p) + 0.35 * lkNoise(p * 2.3 + 3.7); }
`;

const num = (v) => (Number.isInteger(v) ? `${v}.0` : String(v));

/* Adds the layers to a material's program. `kind`: a key of KINDS. Safe to call twice. */
export function dress(mat, kind) {
  const K = KINDS[kind];
  if (!K || !mat?.isMeshStandardMaterial || mat.userData.look) return mat;
  mat.userData.look = kind;
  const prev = mat.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey'), prevKey = mat.customProgramCacheKey, source = String(prev);
  mat.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer);
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLookPos;\nvarying vec3 vLookWorld;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLookWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvLookPos = ${K.local ? 'position' : 'vLookWorld'};`);
    let f = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}${K.local ? 'uniform mat3 normalMatrix;\n' : ''}`);
    // 1. Noise: broad blotches and a fine grain, over the colour.
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      if (uLookNoise > 0.0) {
        float lkBroad = lkFbm(vLookPos * ${num(K.scale)}), lkFine = lkNoise(vLookPos * ${num(K.fine)});
        diffuseColor.rgb *= 1.0 + uLookNoise * ${num(K.tint)} * ((lkBroad - 0.5) * 2.4 + (lkFine - 0.5) * ${num(K.grain ?? 0.7)});
      }`);
    // 3. Roughness: the same blotches, worn or polished.
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if (uLookRough > 0.0) roughnessFactor = clamp(roughnessFactor + uLookRough * ${num(K.rough)} * (lkFbm(vLookPos * ${num(K.scale * 1.7)} + 11.0) - 0.62) * 2.0, 0.05, 1.0);`);
    // 2. Normals: the slope of a relief, taken off the normal; a baked wall is shaded by it as well.
    if (!K.bump) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n      vec3 lkN0 = normal;');
    if (K.bump) {
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 lkN0 = normal;
      if (uLookBump > 0.0) {
        vec3 lkQ = vLookPos * ${num(K.bump)}; float lkE = 0.4, lkH = lkRelief(lkQ);
        vec3 lkG = vec3(lkRelief(lkQ + vec3(lkE, 0, 0)) - lkH, lkRelief(lkQ + vec3(0, lkE, 0)) - lkH, lkRelief(lkQ + vec3(0, 0, lkE)) - lkH) / lkE;
        vec3 lkGv = ${K.local ? 'normalMatrix * lkG' : 'mat3(viewMatrix) * lkG'};
        lkGv -= normal * dot(lkGv, normal);
        normal = normalize(normal - uLookBump * ${num(K.relief)} * lkGv);
        ${K.shade ? `diffuseColor.rgb *= clamp(1.0 - uLookBump * ${num(K.shade)} * dot(lkGv, uLookSun), 0.55, 1.5);` : ''}
      }`);
    }
    // 6, 8, 7: what is added to the light that leaves the surface.
    let out = '';
    if (K.skin) out += `
      { float lkNL = dot(lkN0, uLookSun), lkEdge = 1.0 - abs(dot(lkN0, normalize(vViewPosition)));
        float lkBand = smoothstep(-0.75, 0.1, lkNL) * (1.0 - smoothstep(0.1, 0.85, lkNL));
        outgoingLight += uLookSss * diffuseColor.rgb * vec3(1.0, 0.3, 0.18) * (0.7 * lkBand + 0.6 * lkEdge * lkEdge); }`;
    if (K.rim) out += `
      { float lkF = pow(1.0 - clamp(dot(lkN0, normalize(vViewPosition)), 0.0, 1.0), 2.6);
        float lkSide = clamp(0.35 + 0.65 * dot(lkN0, uLookSun), 0.0, 1.0);
        outgoingLight += uLookRim * ${num(K.rim)} * vec3(1.0, 0.84, 0.62) * lkF * lkSide * 0.55; }`;
    if (K.mirror) out += `
      if (uLookRefl > 0.0) {
        vec4 lkUv = uLookMirrorM * vec4(vLookWorld, 1.0);
        vec2 lkAt = lkUv.xy / lkUv.w;
        float lkGloss = 1.0 - roughnessFactor, lkFres = 0.06 + 0.94 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
        // Rougher patches take a wider, dimmer picture.
        float lkBlur = 1.0 + 5.0 * roughnessFactor;
        vec3 lkSeen = texture2D(uLookMirror, lkAt, lkBlur).rgb;
        if (lkUv.w > 0.0 && lkAt.x > 0.0 && lkAt.x < 1.0 && lkAt.y > 0.0 && lkAt.y < 1.0)
          outgoingLight = mix(outgoingLight, lkSeen, uLookRefl * clamp(lkFres * (0.3 + 1.2 * lkGloss), 0.0, 0.55));
      }`;
    if (out) f = f.replace('#include <opaque_fragment>', `${out}\n#include <opaque_fragment>`);
    shader.fragmentShader = f;
  };
  mat.customProgramCacheKey = function () { return `${own ? prevKey.call(this) : source}|look-${kind}`; };
  mat.needsUpdate = true;
  return mat;
}

// Which kind a material of the room is, from its name.
function kindOf(name, mesh) {
  if (/Floor|Parquet/i.test(mesh) && !/Store|Terrace|Kitchen/i.test(mesh)) return 'floor';
  if (/Plaster|Wall|Ceiling|Paint|Crema/i.test(name)) return 'plaster';
  if (/Fabric|Rug|Leather|Cushion|Linen|Burlap/i.test(name)) return 'seat';
  if (/Stone|Concrete|Tile|Brick/i.test(name)) return 'stone';
  if (/Wood|Walnut|Oak|Veneer|Parquet|Timber|Beam/i.test(name)) return 'wood';
  return null;
}

const quadVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */`
  uniform sampler2D tDepth; uniform mat4 uInvProj, uInvView;
  vec3 viewAt(vec2 uv) { vec4 p = uInvProj * vec4(2.0 * uv - 1.0, 2.0 * texture2D(tDepth, uv).x - 1.0, 1.0); return p.xyz / p.w; }`;

/* 9. The air: a thin haze, and the light of each lamp gathered along the ray to what is seen. */
const LAMPS = 10;
const fogShader = `
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec3 uLamp[${LAMPS}]; uniform int uLamps; uniform float uAir, uTime; uniform vec3 uEye;
  ${DEPTH}
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main() {
    vec4 src = texture2D(tDiffuse, vUv);
    vec3 v = viewAt(vUv), w = (uInvView * vec4(v, 1.0)).xyz, rd = w - uEye;
    float far = min(length(rd), 28.0); rd = normalize(rd);
    vec3 glow = vec3(0.0);
    for (int i = 0; i < ${LAMPS}; i++) {
      if (i >= uLamps) break;
      vec3 q = uLamp[i] - uEye; float b = dot(q, rd), c = sqrt(max(dot(q, q) - b * b, 0.0004));
      // The light of a point gathered along the ray: what 1/d² sums to from the eye to the wall.
      float s = (atan((far - b) / c) - atan(-b / c)) / c;
      // Only under the shade: the nearest point of the ray has to be below the lamp.
      vec3 near = uEye + rd * clamp(b, 0.0, far) - uLamp[i];
      float cone = smoothstep(0.1, -0.75, near.y / (length(near) + 0.05)) * smoothstep(1.25, 0.1, length(near));
      glow += s * cone;
    }
    float dust = 0.65 + 0.7 * n3(w * 1.7 + vec3(uTime * 0.05, -uTime * 0.03, uTime * 0.04));
    float haze = 1.0 - exp(-far * 0.007 * uAir);
    vec3 c = mix(src.rgb, vec3(0.74, 0.62, 0.48) * (0.35 + dot(src.rgb, vec3(0.33))), haze * 0.5);
    c += vec3(1.0, 0.74, 0.42) * glow * dust * 0.034 * uAir;
    gl_FragColor = vec4(c, src.a);
  }`;

/* 10. Depth of field: sharp where the middle of the picture is, soft before and behind it. */
const dofShader = `
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPixel; uniform float uLens;
  ${DEPTH}
  float zAt(vec2 uv) { return -viewAt(uv).z; }
  void main() {
    // What is looked at: the nearest of a few points about the middle.
    float focus = min(min(zAt(vec2(0.5)), zAt(vec2(0.47, 0.5))), min(zAt(vec2(0.53, 0.5)), min(zAt(vec2(0.5, 0.45)), zAt(vec2(0.5, 0.55)))));
    float z = zAt(vUv), coc = clamp(abs(z - focus) / max(z, 0.3) - 0.2, 0.0, z > focus ? 0.6 : 1.0) * uLens;
    vec3 sum = texture2D(tDiffuse, vUv).rgb; float n = 1.0;
    for (int i = 0; i < 28; i++) {
      float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 28.0) * coc;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPixel;
      // What is in focus does not bleed over what is not.
      float zs = zAt(uv), cs = clamp(abs(zs - focus) / max(zs, 0.3) - 0.2, 0.0, 1.0) * uLens, k = smoothstep(0.0, 1.0, cs / max(r, 0.5));
      sum += texture2D(tDiffuse, uv).rgb * k; n += k;
    }
    gl_FragColor = vec4(sum / n, 1.0);
  }`;

/* 12. Under AgX: a firmer curve about middle grey, fuller colour, warm lights and cool shadows. */
const gradeShader = `
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uGrade;
  void main() {
    vec4 src = texture2D(tDiffuse, vUv); vec3 c = max(src.rgb, 0.0);
    float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 g = 0.18 * pow(c / 0.18, vec3(1.12));
    float yg = dot(g, vec3(0.2126, 0.7152, 0.0722));
    g = mix(vec3(yg), g, 1.16);
    float lift = smoothstep(0.02, 0.9, yg);
    g *= mix(vec3(0.94, 0.99, 1.07), vec3(1.04, 1.0, 0.94), lift);
    vec2 d = vUv - 0.5; g *= 1.0 - 0.4 * dot(d, d);
    gl_FragColor = vec4(mix(c, max(g, 0.0), uGrade), src.a);
  }`;

class QuadPass extends Pass {
  constructor(uniforms, fragmentShader) {
    super();
    this.uniforms = uniforms;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: quadVertex, fragmentShader, depthWrite: false, depthTest: false, blending: THREE.NoBlending }));
  }
  render(renderer, write, read) {
    this.uniforms.tDiffuse.value = read.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : write);
    this.quad.render(renderer);
  }
}

/* The passes and the switches. `draw(camera, target)`: draws the scene as the game does, layer by
   layer (render.js). `before`: the pass they go in front of. */
export function createLooks({ renderer, scene, camera, composer, gtaoPass, before, draw, tier }) {
  let level = LAYERS, quality = tier, film = false, time = 0;
  const depth = { value: gtaoPass.depthTexture }, invProj = { value: camera.projectionMatrixInverse }, invView = { value: camera.matrixWorld };
  const lamps = Array.from({ length: LAMPS }, () => new THREE.Vector3());
  const fog = new QuadPass({ tDiffuse: { value: null }, tDepth: depth, uInvProj: invProj, uInvView: invView, uLamp: { value: lamps }, uLamps: { value: 0 }, uAir: { value: 1 }, uTime: { value: 0 }, uEye: { value: camera.position } }, fogShader);
  const dof = new QuadPass({ tDiffuse: { value: null }, tDepth: depth, uInvProj: invProj, uInvView: invView, uPixel: { value: new THREE.Vector2(1, 1) }, uLens: { value: 10 } }, dofShader);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.5, 1.25);
  const grade = new QuadPass({ tDiffuse: { value: null }, uGrade: { value: 1 } }, gradeShader);
  for (const pass of [fog, dof, bloom, grade]) composer.insertPass(pass, composer.passes.indexOf(before));

  // 7. The mirror of the floor: the room drawn again from under it.
  const mirror = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, samples: 0 });
  const under = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const eye = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(), viewPlane = new THREE.Plane();
  let floors = [], floorY = 0;
  U.uLookMirror.value = mirror.texture;
  function reflect() {
    if (!floors.length || camera.position.y <= floorY + 0.02) return false;
    // The camera, its target and its up, each put under the floor.
    eye.copy(camera.position); eye.y = 2 * floorY - eye.y;
    camera.getWorldDirection(to); to.y = -to.y; to.add(eye);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion); up.y = -up.y;
    under.position.copy(eye); under.up.copy(up); under.lookAt(to);
    under.near = camera.near; under.far = camera.far; under.fov = camera.fov; under.aspect = camera.aspect;
    under.updateProjectionMatrix(); under.updateMatrixWorld(); under.matrixWorldInverse.copy(under.matrixWorld).invert();
    // Nothing from under the floor: the near plane of this camera is the floor itself.
    plane.set(new THREE.Vector3(0, 1, 0), -floorY - 0.004);
    viewPlane.copy(plane).applyMatrix4(under.matrixWorldInverse);
    clip.set(viewPlane.normal.x, viewPlane.normal.y, viewPlane.normal.z, viewPlane.constant);
    const p = under.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + p[8]) / p[0]; q.y = (Math.sign(clip.y) + p[9]) / p[5]; q.z = -1; q.w = (1 + p[10]) / p[14];
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
    U.uLookMirrorM.value.copy(BIAS).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    for (const f of floors) f.visible = false;
    draw(under, mirror);
    for (const f of floors) f.visible = true;
    return true;
  }

  // The materials of the room, and the lamps: looked for again now and then (the café loads late).
  const seen = new WeakSet(), bulbs = [], satin = [];
  let looked = 0;
  function scan() {
    scene.traverse((o) => {
      if (!o.isMesh || seen.has(o)) return;
      seen.add(o);
      if (/Bulb/i.test(o.material?.name ?? '') && /^Cafe_/.test(o.name) && !/Mess/.test(o.name)) bulbs.push(o);
      if (!/^Cafe_/.test(o.name) || /^Cafe_Mess/.test(o.name) || o.isInstancedMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const kind = kindOf(m?.name ?? '', o.name);
        if (!kind || !m.isMeshStandardMaterial) continue;
        dress(m, kind);
        if (kind === 'floor') { floors.push(o); floorY = new THREE.Box3().setFromObject(o).max.y; satin.push([m, m.roughness, m.envMapIntensity]); }
      }
    });
    apply();
  }
  const box = new THREE.Box3(), mid = new THREE.Vector3();
  function nearLamps() {
    const at = bulbs.filter((b) => { let v = true; for (let p = b; p; p = p.parent) if (!p.visible) { v = false; break; } return v; })
      .map((b) => box.setFromObject(b).getCenter(mid).clone()).sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position));
    fog.uniforms.uLamps.value = Math.min(LAMPS, at.length);
    for (let i = 0; i < Math.min(LAMPS, at.length); i += 1) lamps[i].copy(at[i]);
  }

  const on = (n) => level >= n;
  const rich = () => quality === 'high' || quality === 'medium';
  const base = { radius: 0.118, exponent: 1.65, blend: gtaoPass.blendIntensity };
  function apply() {
    // The lowest level keeps its flat colours, and the one above it takes the noise alone: each of these is
    // worked out for every pixel of a wall.
    U.uLookNoise.value = on(1) && quality !== 'lowest' ? 1 : 0;
    U.uLookBump.value = on(2) && rich() ? 1 : 0;
    U.uLookRough.value = on(3) && rich() ? 1 : 0;
    // A satin floor and waxed wood: they answer the light of the room once roughness is a layer.
    // A satin floor. Indoors it has no sky to mirror: that white sheen goes, and the mirror (7) gives it the room instead.
    for (const [m, rough, env] of satin) { m.roughness = on(3) ? Math.min(rough, 0.4) : rough; m.envMapIntensity = on(3) ? 0.14 : env; }
    gtaoPass.updateGtaoMaterial({ radius: on(4) ? 0.5 : base.radius, distanceExponent: on(4) ? 1 : base.exponent, thickness: on(4) ? 0.6 : 0.12 });
    gtaoPass.blendIntensity = on(4) ? 1.25 : base.blend;
    SOFT.on = on(5);
    U.uLookSss.value = on(6) ? 1 : 0;
    U.uLookRefl.value = on(7) && quality === 'high' ? 1 : 0;
    U.uLookRim.value = on(8) ? 1 : 0;
    fog.enabled = on(9) && rich();
    dof.enabled = on(10) && rich() && film;
    bloom.enabled = on(11) && rich();
    grade.enabled = on(12);
  }
  apply();

  return {
    get level() { return level; },
    set(n) { level = Math.max(0, Math.min(LAYERS, n)); apply(); return level; },
    tier(t) { quality = t; apply(); },
    film(is) { film = Boolean(is); apply(); },
    census() { const out = {}; scene.traverse((o) => { if (o.isMesh && /^Cafe_/.test(o.name)) for (const m of Array.isArray(o.material) ? o.material : [o.material]) (out[`${m?.name}|${m?.userData?.look ?? '-'}|${m?.type}`] ??= []).push(o.name); }); return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, `${v.length}: ${v.slice(0, 3).join(',')}`])); },
    resize(w, h) { dof.uniforms.uPixel.value.set(1 / w, 1 / h); mirror.setSize(Math.max(64, Math.round(w * 0.5)), Math.max(64, Math.round(h * 0.5))); },
    // Once a frame, before the picture is drawn.
    update(dt) {
      time += dt;
      if ((looked -= dt) <= 0) { looked = 2; scan(); nearLamps(); }
      fog.uniforms.uTime.value = time;
      U.uLookSun.value.copy(U.uLookSunW.value).transformDirection(camera.matrixWorldInverse);
      if (U.uLookRefl.value > 0) reflect();
    },
  };
}

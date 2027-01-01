// The hour of the day, over a world whose light is baked for one afternoon.
//
// Nothing is baked again. Three things change with the hour:
//   - the sky: a small cube drawn by a shader, with the sun going down into the sea, the moon
//     coming up over the headland and the stars;
//   - what is outdoors: a full-screen pass finds where each pixel is in the world (from the
//     depth of the picture) and darkens and tints it unless it is inside the building. The rooms
//     keep their lamps, so at night the café glows from the street;
//   - the lamps: round the street lamps, and on the terrace, the night is taken back, and the
//     air round each lamp glows.
//
//   createHours({ renderer, scene, camera, target }) → { pass, set(hour, { power }), scan(), update(dt) }
//
// `target` is the composer's target that the scene is drawn into: it gets a depth texture.
// `hour` goes from 0 (the day begins) to 1 (it has ended); null is the plain afternoon.
import { BACK } from './deeper.js';
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { air } from './sea.js';

const LAMPS = 24;
// Inside: x0, z0, x1, z1 and the heights. A little into the walls, which are 0.15 thick, so that
// the faces of the room are in and the faces of the street are out.
const ROOMS = [
  [-4.27, 1.93, 5.27, 10.15, -0.3, 3.17],     // the room
  [-3.02, -2.42 - BACK, 2.69, 2.0, -0.3, 3.3],       // the kitchen
  [2.55, -3.47, 7.67, 1.93, -0.3, 3.2],       // the logistics room
];
const TERRACE = [-10.8, 2.0, 11.6, 16.7, -0.6, 3.05];

// A flame gives its own light: the pass must not darken it with the room. What is drawn as light (flames.js,
// firesim.js) or lit by a fire (burn.js) is drawn brighter by as much as the pass takes away at that place.
const ROOM = ROOMS.length;
export const lift = {
  liftOn: { value: 0 }, liftRoom: { value: ROOMS.map((r) => new THREE.Vector4(r[0], r[1], r[2], r[3])) }, liftY: { value: ROOMS.map((r) => new THREE.Vector2(r[4], r[5])) },
  liftLight: { value: ROOMS.map(() => 1) }, liftOut: { value: new THREE.Vector3(1, 1, 1) },
  liftTerrace: { value: new THREE.Vector4(...TERRACE.slice(0, 4)) }, liftTerraceOut: { value: new THREE.Vector3(1, 1, 1) },
};
export const LIFT = /* glsl */`
  uniform float liftOn, liftLight[${ROOM}]; uniform vec4 liftRoom[${ROOM}], liftTerrace; uniform vec2 liftY[${ROOM}]; uniform vec3 liftOut, liftTerraceOut;
  vec3 lifted(vec3 p) {
    if (liftOn < .5) return vec3(1.);
    vec3 left = all(greaterThan(vec4(p.xz, -p.xz), vec4(liftTerrace.xy, -liftTerrace.zw))) ? liftTerraceOut : liftOut;
    for (int i = 0; i < ${ROOM}; i++) {
      vec4 b = liftRoom[i];
      if (p.y < liftY[i].x || p.y > liftY[i].y) continue;
      vec4 e = clamp(vec4(p.xz - b.xy, b.zw - p.xz) / .04, 0., 1.);
      left = mix(left, liftLight[i] * mix(vec3(.80, .88, 1.), vec3(1.), liftLight[i]), e.x * e.y * e.z * e.w);
    }
    return 1. / max(left, vec3(.03));
  }`;

const AFTERNOON = new THREE.Vector3(-0.3, 0.37, 0.88).normalize();
// Where the sun is at each hour: up from behind the city, over the roof, down into the sea.
const SUN = [[0, 0.45, 0.2, -0.84], [0.3, 0.1, 0.95, 0.1], [0.5, AFTERNOON.x, AFTERNOON.y, AFTERNOON.z], [0.68, -0.32, 0.2, 0.93], [0.82, -0.35, -0.1, 0.93], [1, -0.35, -0.5, 0.8]];
const MOON = [[0.78, 0.78, -0.08, 0.62], [1, 0.56, 0.4, 0.72]];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function along(path, h, out) {
  let k = 0;
  while (k < path.length - 2 && h > path[k + 1][0]) k += 1;
  const a = path[k], b = path[k + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
  return out.set(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t).normalize();
}

const SKY = /* glsl */`
  uniform vec3 sun, moon;
  uniform float dusk, night, dawn;
  varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 d = normalize(vDir);
    // The afternoon is the picture the far view was drawn for; the others are laid over it.
    vec3 haze = vec3(255., 226., 190.) / 255., mid = vec3(214., 226., 244.) / 255., high = vec3(96., 150., 232.) / 255.;
    vec3 sea = vec3(70., 116., 128.) / 255., shore = vec3(236., 220., 196.) / 255.;
    haze = mix(haze, vec3(1., .80, .74), dawn); mid = mix(mid, vec3(.80, .84, .96), dawn);
    float west = .5 + .5 * dot(normalize(vec3(d.x, 0., d.z) + 1e-4), normalize(vec3(sun.x, 0., sun.z) + 1e-4));
    haze = mix(haze, mix(vec3(.80, .50, .46), vec3(1., .56, .24), west), dusk);
    mid = mix(mid, mix(vec3(.46, .44, .62), vec3(.92, .60, .50), west * west), dusk);
    high = mix(high, vec3(.23, .30, .58), dusk);
    sea = mix(sea, vec3(.30, .30, .38), dusk); shore = mix(shore, vec3(.86, .58, .44), dusk);
    haze = mix(haze, vec3(.150, .200, .330), night); mid = mix(mid, vec3(.060, .085, .170), night); high = mix(high, vec3(.020, .030, .075), night);
    sea = mix(sea, vec3(.035, .055, .100), night); shore = mix(shore, vec3(.090, .120, .200), night);
    vec3 c;
    // The plane of the sea ends a little below the horizon: the haze goes on down to it, or a strip shows.
    if (d.y < 0.) c = mix(mix(haze, shore, smoothstep(.012, .03, -d.y)), sea, min(1., -d.y * 4.));
    else {
      float up = sqrt(d.y);
      c = mix(mix(haze, mid, smoothstep(0., .34, up)), high, smoothstep(.3, 1., up));
    }
    float low = 1. - smoothstep(.012, .03, -d.y);      // the glow goes down to the sea as well
    if (low > 0.) {
      float seen = low * smoothstep(-.09, .02, sun.y), s = max(0., dot(d, sun));
      vec3 fire = mix(vec3(1., .75, .43), vec3(1., .42, .16), dusk);
      c += seen * (fire * pow(s, mix(20., 9., dusk)) * mix(.8, 1.1, dusk) + vec3(1., .98, .88) * smoothstep(.9992, .9998, s));
      float m = max(0., dot(d, moon)), out_ = low * smoothstep(-.02, .06, moon.y) * night;
      c += out_ * (vec3(.36, .42, .58) * pow(m, 60.) * .5 + vec3(.96, .95, .86) * smoothstep(.99955, .99975, m));
      // Stars: one cell in many has one, and it does not shimmer when the camera turns.
      vec3 cell = floor(d * 190.);
      float star = step(.9965, hash(cell)) * smoothstep(.75, .1, length(fract(d * 190.) - .5) * 2.);
      c += night * night * smoothstep(.03, .3, d.y) * star * (.35 + .65 * hash(cell + 7.)) * (1. - smoothstep(.9990, .9996, m));
    }
    gl_FragColor = vec4(pow(max(c, 0.), vec3(2.2)), 1.);      // the picture is thought in screen colours
  }`;

const GRADE = /* glsl */`
  uniform sampler2D tDiffuse, tDepth;
  uniform mat4 invProj, camWorld;
  uniform vec3 outMul, inMul, lampCol;
  uniform vec4 rooms[ROOM_COUNT]; uniform vec2 roomsY[ROOM_COUNT]; uniform float roomLight[ROOM_COUNT];
  uniform vec4 terrace; uniform vec2 terraceY; uniform float terraceOn;
  uniform vec4 lamps[${LAMPS}]; uniform int lampCount; uniform float lampOn, shell; uniform vec3 glowCol;
  varying vec2 vUv;
  float inBox(vec3 p, vec4 b, vec2 y, float e, float inset) {
    return smoothstep(0., e, p.x - b.x - inset) * smoothstep(0., e, b.z - p.x - inset) * smoothstep(0., e, p.z - b.y - inset) * smoothstep(0., e, b.w - p.z - inset) * step(y.x, p.y) * step(p.y, y.y);
  }
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    float z = texture2D(tDepth, vUv).x;
    // On an outline the sky's pixel is part sky and part what stands before it, with the light of the
    // afternoon: at night that drew a pale dashed line round the hills and the palms. The share of each
    // is found from the pixels on either side of it, and only what stands there is given the hour.
    float cover = 1.; vec3 behind = c.rgb;
    if (z >= 1.) {
      vec2 px = 1. / vec2(textureSize(tDepth, 0)), to = vec2(0.);
      for (int i = 0; i < 8; i++) {
        float turn = float(i) * .7853982;
        vec2 d = floor(vec2(cos(turn), sin(turn)) * 1.4 + .5);
        if (texture2D(tDepth, vUv + d * px).x < 1.) to += d;
      }
      if (dot(to, to) > .1) {
        vec2 d = floor(normalize(to) * 1.4 + .5) * px;
        float there = texture2D(tDepth, vUv + d).x;
        if (there < 1. && texture2D(tDepth, vUv - d).x >= 1.) {
          vec3 thing = texture2D(tDiffuse, vUv + d).rgb;
          behind = texture2D(tDiffuse, vUv - d).rgb;
          vec3 gap = thing - behind;
          // Two colours almost alike do not tell: half and half.
          cover = mix(.5, clamp(dot(c.rgb - behind, gap) / max(dot(gap, gap), 1e-6), 0., 1.), smoothstep(1e-4, 2e-3, dot(gap, gap)));
          c.rgb = thing; z = there;
        }
      }
    }
    vec4 v = invProj * vec4(vUv * 2. - 1., z * 2. - 1., 1.);
    vec3 eye = camWorld[3].xyz, p = (camWorld * vec4(v.xyz / v.w, 1.)).xyz;
    vec3 ray = p - eye;
    float reach = length(ray);
    ray /= reach;
    vec3 col = c.rgb;                                          // the sky paints its own hour
    if (z < 1.) {
      float inside = step(p.y, -100.), light = 1.;             // the sets of the films, far below
      for (int i = 0; i < ROOM_COUNT; i++) {
        // Only the original GLB has single-sided walls. The new rooms have
        // separate inside faces which stay warm even when seen from outside.
        // From outside, the box is drawn in by the thickness of the walls, on the sides the eye is beyond:
        // on all four, the wall at the back of the salon was left out in the night, navy blue.
        vec4 b = rooms[i];
        if (i < ${ROOMS.length}) b += shell * vec4(step(eye.x, b.x), step(eye.z, b.y), -step(b.z, eye.x), -step(b.w, eye.z));
        float k = inBox(p, b, roomsY[i], .04, 0.);
        if (k > inside) { inside = k; light = roomLight[i]; }
        if (inside >= 1.) break;
      }
      // A room with no light keeps a little of the day, cold.
      vec3 indoors = c.rgb * inMul * light * mix(vec3(.80, .88, 1.), vec3(1.), light);
      col = indoors;
      if (inside < 1.) {
        float pool = terraceOn * inBox(p, terrace, terraceY, 1.6, shell);
        for (int i = 0; i < ${LAMPS}; i++) {
          if (i >= lampCount) break;
          float k = 1. - smoothstep(0., lamps[i].w, distance(p, lamps[i].xyz));
          pool += lampOn * k * k;
        }
        vec3 outdoors = c.rgb * mix(outMul, lampCol, min(1., pool));
        col = mix(outdoors, indoors, inside);
      }
    }
    col = mix(behind, col, cover);
    // The last row of the sea is part sky, which the hour has painted already: darkened as well, it drew
    // a line along the horizon. There the sea has the colour of the sky over it.
    if (z < 1. && ray.y < -.004 && reach > 3000.) {
      float up = 1. / float(textureSize(tDepth, 0).y);
      if (texture2D(tDepth, vUv + vec2(0., up)).x >= 1.) col = texture2D(tDiffuse, vUv + vec2(0., 2. * up)).rgb;
    }
    // The night air round each lamp: the light a lamp gives to the air, added up along the look
    // as far as the first thing in the way (so a wall hides it), and more below the lamp than
    // above it, where its shade is.
    if (lampOn > .01) {
      float sum = 0.;
      for (int i = 0; i < ${LAMPS}; i++) {
        if (i >= lampCount) break;
        vec3 to = lamps[i].xyz - eye;
        float t0 = dot(to, ray), h2 = dot(to, to) - t0 * t0;
        if (h2 > 30. || t0 < -6.) continue;
        float h = sqrt(h2 + .02);
        float got = (atan((reach - t0) / h) + atan(t0 / h)) / h;
        vec3 q = eye + ray * clamp(t0, 0., reach) - lamps[i].xyz;
        float down = smoothstep(-.25, .9, -q.y / (length(q) + .001));
        sum += got * mix(.3, 1.5, down) * (1. - smoothstep(10., 30., h2));
      }
      col += glowCol * (lampOn * sum);
    }
    gl_FragColor = vec4(col, c.a);
  }`;

class HoursPass extends Pass {
  constructor(camera, target, rooms) {
    super();
    this.camera = camera;
    this.target = target;
    this.uniforms = {
      tDiffuse: { value: null }, tDepth: { value: null },
      invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() },
      outMul: { value: new THREE.Vector3(1, 1, 1) }, inMul: { value: new THREE.Vector3(1, 1, 1) }, lampCol: { value: new THREE.Vector3(1, 1, 1) },
      rooms: { value: rooms.map((r) => new THREE.Vector4(r[0], r[1], r[2], r[3])) },
      roomsY: { value: rooms.map((r) => new THREE.Vector2(r[4], r[5])) },
      roomLight: { value: Array(rooms.length).fill(1) },
      terrace: { value: new THREE.Vector4(...TERRACE.slice(0, 4)) }, terraceY: { value: new THREE.Vector2(TERRACE[4], TERRACE[5]) }, terraceOn: { value: 0 },
      lamps: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 1)) }, lampCount: { value: 0 }, lampOn: { value: 0 }, shell: { value: 0 }, glowCol: { value: new THREE.Vector3(0.036, 0.029, 0.019) },
    };
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      defines: { ROOM_COUNT: rooms.length }, uniforms: this.uniforms, fragmentShader: GRADE, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    }));
    this.enabled = false;
    this.needsSwap = true;
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.target.depthTexture;
    u.invProj.value.copy(this.camera.projectionMatrixInverse);
    u.camWorld.value.copy(this.camera.matrixWorld);
    // A wall of one sheet is at the same place seen from the room and seen from the street. From
    // outside the building, then, the skin of each room counts as the street.
    const e = this.camera.matrixWorld.elements;
    u.shell.value = ROOMS.some((r) => e[12] > r[0] - 0.3 && e[12] < r[2] + 0.3 && e[14] > r[1] - 0.3 && e[14] < r[3] + 0.3 && e[13] > r[4] && e[13] < r[5] + 0.4) ? 0 : 0.2;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}

export function createHours({ renderer, scene, camera, target }) {
  // The depth of the picture, for the pass: only resolved while the pass is on.
  target.depthTexture = new THREE.DepthTexture(target.width, target.height);
  target.resolveDepthBuffer = false;
  const interiors = scene.getObjectByName('BuenavistaResidence')?.controller?.interiors ?? [];
  const pass = new HoursPass(camera, target, ROOMS.concat(interiors));
  const u = pass.uniforms;

  // The sky: a ball seen from its middle, drawn to the six faces of a cube when the hour moves.
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: false });
  const eye = new THREE.CubeCamera(0.1, 10, cube);
  const sky = { sun: { value: AFTERNOON.clone() }, moon: { value: new THREE.Vector3(0, -1, 0) }, dusk: { value: 0 }, night: { value: 0 }, dawn: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 24), new THREE.ShaderMaterial({
    uniforms: sky, side: THREE.BackSide, depthTest: false, depthWrite: false, fragmentShader: SKY,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  }));
  const heavens = new THREE.Scene();
  heavens.add(ball);
  let painted = -9, mine = false, plain = null;

  // What is far away ends in the colour of the sky behind it (fx/sea.js, `air`), and so does the haze
  // over the coast: the haze of the afternoon, only darkened, was paler than the sky of the night.
  // The plain afternoon is a picture and no cube: it is made into one the first time.
  const fog = scene.fog, clear = fog?.color.clone(), mist = new THREE.Color();
  let picture = null, pictured = null;
  function airOf(sky, out, low, share) {
    if (sky?.isCubeTexture) air.sky.value = sky;
    else if (sky?.isTexture && sky.image) {
      if (pictured !== sky) { picture?.dispose(); picture = new THREE.WebGLCubeRenderTarget(512).fromEquirectangularTexture(renderer, sky); pictured = sky; }
      air.sky.value = picture.texture;
    }
    const back = out.map((v) => 1 / Math.max(v, 0.08));
    air.back.value.set(...back);
    if (fog) fog.color.copy(clear).lerp(mist.setRGB(low[0] * back[0], low[1] * back[1], low[2] * back[2]), share);
  }

  // The street lamps: their globes come with the far view, which can arrive later.
  const posts = [], at = new THREE.Vector3();
  let seen = 0, sorted = 0, lampOn = 0, now = null;
  function scan() {
    let count = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      count += 1;
      // Glass does not say where it is: what is behind it does. So a window is as dark as the
      // street when seen from the room, and as bright as the room when seen from the street.
      if (/^(Cafe|Vista|Store)_.*(Glass|Transom)/i.test(o.name) && o.material?.transparent) o.material.depthWrite = false;
      if (/^Vista_Lamp_\d+_globe$/.test(o.name) && !o.userData.hours) {
        o.userData.hours = true;
        o.material = o.material.clone();
        // Where the globe is: the middle of its mesh (its node can be at the world's origin).
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        o.updateWorldMatrix(true, false);
        const where = o.localToWorld(o.geometry.boundingBox.getCenter(new THREE.Vector3()));
        posts.push({ globe: o, at: where, far: 0, base: o.material.color.clone() });
      }
    });
    seen = count;
    sorted = 0;
  }

  // The sea (fx/sea.js) takes the sun, the moon and the sky of the hour. The pass darkens the
  // water with the rest of the outdoors, so what the water gives back is told brighter by as much.
  let sea = null;
  const SKY_LOW = { day: [1.0, 0.886, 0.745], dawn: [1.0, 0.80, 0.74], dusk: [0.92, 0.54, 0.34], night: [0.15, 0.20, 0.33] };
  const SKY_HIGH = { day: [0.376, 0.588, 0.91], dawn: [0.42, 0.56, 0.86], dusk: [0.23, 0.30, 0.58], night: [0.02, 0.03, 0.075] };
  const lin = (c) => c.map((v) => Math.pow(Math.max(v, 0), 2.2));
  function water(dawn, dusk, night, out, sun, moon) {
    if (!sea) return;
    const low = lin(mix3(mix3(mix3(SKY_LOW.day, SKY_LOW.dawn, dawn), SKY_LOW.dusk, dusk), SKY_LOW.night, night));
    const high = lin(mix3(mix3(mix3(SKY_HIGH.day, SKY_HIGH.dawn, dawn), SKY_HIGH.dusk, dusk), SKY_HIGH.night, night));
    const back = out.map((v) => 1 / Math.max(v, 0.08));
    sea.sky.value.set(low[0] * back[0], low[1] * back[1], low[2] * back[2]);
    sea.high.value.set(high[0] * back[0], high[1] * back[1], high[2] * back[2]);
    sea.sun.value.copy(sun);
    const up = smooth(-0.09, 0.03, sun.y) * (1 - night), fire = mix3([1.0, 0.84, 0.6], [1.5, 0.62, 0.22], dusk);
    sea.sunGlint.value.set(fire[0] * up * back[0], fire[1] * up * back[1], fire[2] * up * back[2]);
    sea.moon.value.copy(moon);
    const lit = smooth(-0.02, 0.06, moon.y) * night * 0.55;
    sea.moonGlint.value.set(0.80 * lit * back[0], 0.86 * lit * back[1], 1.0 * lit * back[2]);
  }

  const sunAt = new THREE.Vector3(), moonAt = new THREE.Vector3();
  const DOWN = new THREE.Vector3(0, -1, 0);
  const WHITE = [1, 1, 1], GOLD = [1.06, 0.86, 0.66], DARK = [0.10, 0.135, 0.24], EARLY = [0.90, 0.90, 0.98], WARM = [1.0, 0.94, 0.84];
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  function paint(h) {
    if (!mine) { plain = scene.background; mine = true; }
    eye.update(renderer, heavens);
    scene.background = cube.texture;
    painted = h;
  }

  // The hour of the day; `power`: the café has its light on (false: it lights nothing outside);
  // `rooms`: how much light the room, the kitchen and the logistics room have, from 0 to 1.
  function set(hour, { power = true, rooms = null } = {}) {
    let dark = false;
    for (let i = 0; i < ROOMS.length; i += 1) { const light = rooms ? Math.min(1, Math.max(0, rooms[i])) : 1; u.roomLight.value[i] = light; if (light < 0.995) dark = true; }
    // Both floors of the service wing share the windowed room's circuit,
    // including the change in daylight and the fuse box coming back on.
    u.roomLight.value.fill(u.roomLight.value[0], ROOMS.length);
    if (hour === null || hour === undefined) {
      pass.enabled = dark; target.resolveDepthBuffer = dark;
      if (now === null) return;
      now = null;
      lampOn = 0;
      u.outMul.value.set(1, 1, 1); u.inMul.value.set(1, 1, 1); u.lampOn.value = 0; u.terraceOn.value = 0;
      for (const p of posts) p.globe.material.color.copy(p.base);
      if (mine) { scene.background = plain; mine = false; painted = -9; }
      air.dark.value = 0;
      airOf(scene.background, WHITE, WHITE, 0);
      water(0, 0, 0, WHITE, AFTERNOON, DOWN);
      return;
    }
    const h = Math.min(1, Math.max(0, hour));
    now = h;
    const dawn = 1 - smooth(0, 0.09, h), dusk = smooth(0.60, 0.72, h) * (1 - smooth(0.80, 0.90, h)), night = smooth(0.76, 0.93, h);
    const out = mix3(mix3(mix3(WHITE, EARLY, dawn), GOLD, dusk), DARK, night);
    u.outMul.value.set(...out);
    u.inMul.value.set(...mix3(WHITE, WARM, night));
    u.lampCol.value.set(...mix3(out, [1.15, 0.95, 0.68], smooth(0.2, 0.8, night)));
    lampOn = smooth(0.25, 0.6, night);
    u.lampOn.value = lampOn;
    u.terraceOn.value = power ? 0.6 * lampOn : 0;
    pass.enabled = dark || dawn > 0.002 || dusk > 0.002 || night > 0.002;
    target.resolveDepthBuffer = pass.enabled;
    for (const p of posts) p.globe.material.color.copy(p.base).multiplyScalar(1 + 2.2 * lampOn);
    if (Math.abs(h - painted) > 0.0015) {
      sky.dawn.value = dawn; sky.dusk.value = dusk; sky.night.value = night;
      sky.sun.value.copy(along(SUN, h, sunAt));
      sky.moon.value.copy(along(MOON, h, moonAt));
      water(dawn, dusk, night, out, sunAt, moonAt);
      paint(h);
      air.dark.value = 1 - (1 - dusk) * (1 - night);
      airOf(cube.texture, out, lin(mix3(mix3(mix3(SKY_LOW.day, SKY_LOW.dawn, dawn), SKY_LOW.dusk, dusk), SKY_LOW.night, night)), Math.max(night, 0.45 * dusk));
    }
  }

  // Every frame: the lamps nearest the camera are the ones that light.
  let look = 0;
  function update(dt) {
    if ((look -= dt) > 0) return;
    look = 1;
    let count = 0;
    scene.traverse((o) => { if (o.isMesh) count += 1; });
    if (count !== seen) scan();
    if (!posts.length || lampOn <= 0.01) { u.lampCount.value = 0; return; }
    camera.getWorldPosition(at);
    if (at.distanceToSquared(posts[0].at) !== sorted) {
      for (const p of posts) p.far = p.at.distanceToSquared(at);
      posts.sort((a, b) => a.far - b.far);
      sorted = at.distanceToSquared(posts[0].at);
      const n = Math.min(LAMPS, posts.length);
      for (let k = 0; k < n; k += 1) u.lamps.value[k].set(posts[k].at.x, posts[k].at.y, posts[k].at.z, 10);
      u.lampCount.value = n;
    }
  }

  scan();
  // What the pass leaves of the light in each place, for the flames.
  function tell(hour, options) {
    set(hour, options);
    lift.liftOn.value = pass.enabled ? 1 : 0;
    for (let i = 0; i < ROOMS.length; i += 1) lift.liftLight.value[i] = u.roomLight.value[i];
    lift.liftOut.value.copy(u.outMul.value);
    lift.liftTerraceOut.value.copy(u.outMul.value).lerp(u.lampCol.value, u.terraceOn.value);
  }

  return { pass, set: tell, scan, update, sea(uniforms) { sea = uniforms; water(0, 0, 0, WHITE, AFTERNOON, DOWN); if (now === null) airOf(scene.background, WHITE, WHITE, 0); painted = -9; }, get hour() { return now; }, get night() { return now === null ? 0 : smooth(0.76, 0.93, now); }, get sun() { return now === null ? 1 : 1 - smooth(0.64, 0.80, now); }, get lamps() { return posts.length; } };
}

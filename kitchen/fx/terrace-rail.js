import * as T from 'three';

const wood = new T.MeshBasicMaterial({ vertexColors: true });
const sun = new T.Vector3(-0.45, 0.8, 0.38).normalize();
const up = new T.Vector3(0, 1, 0);

// Keep corners and the silhouette of bends, independent of path tessellation.
// Split long straight runs into equal bays so the last one isn't a sliver.
function supports(points) {
  const path = [];
  for (const p of points) {
    if (!path.length || p.distanceToSquared(path.at(-1)) > 1e-8) path.push(p);
  }
  if (path.length < 2) return [];
  const result = [path[0]];
  const pending = [path.length - 1];
  const delta = new T.Vector2(), offset = new T.Vector2();
  let start = 0;
  while (pending.length) {
    const end = pending.at(-1), a = path[start], b = path[end];
    delta.subVectors(b, a);
    const lengthSq = delta.lengthSq();
    let split = -1, worst = 0.055 ** 2;
    for (let i = start + 1; i < end; i++) {
      offset.subVectors(path[i], a);
      const t = lengthSq ? T.MathUtils.clamp(offset.dot(delta) / lengthSq, 0, 1) : 0;
      const error = offset.addScaledVector(delta, -t).lengthSq();
      if (error > worst) { worst = error; split = i; }
    }
    if (split >= 0) {
      pending.push(split);
      continue;
    }
    const bays = Math.ceil(Math.sqrt(lengthSq) / 1.95);
    for (let j = 1; j <= bays; j++) result.push(a.clone().lerp(b, j / bays));
    start = pending.pop();
  }
  return result;
}

export function terraceRail(group, points, height = 0) {
  const posts = supports(points);
  if (posts.length < 2) return;
  const position = [], color = [], index = [];
  const normal = new T.Vector3(), vertex = new T.Vector3();
  const tint = new T.Color();
  const at = (p, y) => new T.Vector3(p.x, y, p.y);

  // Build all logs in a single indexed mesh. Bake sky, sun, grain and
  // contact shadows into linear vertex colours for the unlit exterior.
  function log(a, b, radius, kind) {
    const axis = b.clone().sub(a).normalize();
    const u = new T.Vector3().crossVectors(axis, kind === 'post' ? sun : up).normalize();
    const v = new T.Vector3().crossVectors(axis, u);
    const sides = kind === 'brace' ? 9 : 14;
    const steps = kind === 'brace' ? 8 : 12;
    const phase = a.x * 13.7 + a.z * 7.9 + b.y * 5.3;
    const base = new T.Color(kind === 'post' ? 0xa06b46 : kind === 'rail' ? 0x814731 : 0x915136);
    base.multiplyScalar(1 + 0.16 * Math.sin(phase));
    const first = position.length / 3;
    const center = new T.Vector3();
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, bow = Math.sin(Math.PI * t);
      center.lerpVectors(a, b, t)
        .addScaledVector(u, radius * 0.32 * bow * Math.sin(phase + t * 5))
        .addScaledVector(v, radius * 0.19 * bow * Math.cos(phase + t * 8));
      const fade = Math.min(t, 1 - t);
      let ao = 1 - 0.35 * Math.exp(-fade * 19);
      if (kind === 'post') ao *= 0.55 + 0.45 * Math.min(1, t * 4);
      if (kind === 'brace') ao *= 1 - 0.42 * Math.exp(-Math.abs(t - 0.5) * 20);
      for (let i = 0; i < sides; i++) {
        const angle = i * Math.PI * 2 / sides + 0.09 * Math.sin(phase + t * 5);
        normal.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
        const grain = Math.sin(phase + 43 * i + t * 3);
        const r = radius * (1.04 - 0.08 * t + 0.055 * grain + 0.033 * Math.sin(phase + j * 2 + i));
        vertex.copy(center).addScaledVector(normal, r);
        position.push(vertex.x, vertex.y, vertex.z);
        const light = 0.61 + 0.22 * normal.y + 0.64 * Math.max(0, normal.dot(sun));
        tint.copy(base).multiplyScalar(light * ao * (1 + 0.19 * grain));
        color.push(tint.r, tint.g, tint.b);
        if (j < steps) {
          const k = first + j * sides + i, next = first + j * sides + (i + 1) % sides;
          index.push(k, next, k + sides, next, next + sides, k + sides);
        }
      }
    }
    const last = first + steps * sides;
    for (let i = 1; i < sides - 1; i++) {
      index.push(first, first + i + 1, first + i, last, last + i, last + i + 1);
    }
  }

  const heights = posts.map(p => 1.01 + 0.014 * Math.sin(p.x * 2 + p.y * 3));
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    log(at(p, -0.015), at(p, heights[i]), 0.052, 'post');
    if (!i) continue;
    const q = posts[i - 1];
    const dir = at(p, 0).sub(at(q, 0)).normalize();
    log(at(q, heights[i - 1]).addScaledVector(dir, -0.025),
      at(p, heights[i]).addScaledVector(dir, 0.025), 0.044, 'rail');
    if (p.distanceTo(q) < 0.4) continue;
    // Opposite faces of the uprights, just touching at the crossover.
    const side = dir.cross(up).multiplyScalar(0.029);
    log(at(q, 0.11).add(side), at(p, heights[i] - 0.09).add(side), 0.03, 'brace');
    log(at(q, heights[i - 1] - 0.09).sub(side), at(p, 0.11).sub(side), 0.03, 'brace');
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const rail = new T.Mesh(geometry, wood);
  rail.name = 'Terrace_RusticRail';
  rail.position.y=height;
  group.add(rail);
  return posts;
}

// Keep both UV sets of batched GLB parts. Remove only whole triangles.
export function omit(mesh, inside) {
  const g = mesh.geometry, p = g.attributes.position, indices = g.index.array;
  const test = i => inside(p.getX(i), p.getY(i), p.getZ(i));
  const keep = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    if (!test(a) || !test(b) || !test(c)) keep.push(a,b,c);
  }
  g.setIndex(keep);
}

// Two parts of a model that end on the same plane flicker. Move what this mesh has on it by a few millimetres.
// `axis`: 0, 1 or 2; `near(x, y, z)`: which of its points.
export function nudge(mesh, axis, at, by, near = () => true) {
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    if (Math.abs(p.getComponent(i, axis) - at) < 1e-3 && near(p.getX(i), p.getY(i), p.getZ(i))) p.setComponent(i, axis, at + by);
  }
  p.needsUpdate = true;
}

// The café and the far view came out of the export with the sides of many boxes (the towers, the ends of the
// walls, the copings) carrying the normal of another face: they took the light of the wrong side and the
// occlusion painted them black. A face whose three corners all look elsewhere takes its own normal.
export function settleNormals(root) {
  root.traverse(o => {
    const g = o.isMesh && !o.isSkinnedMesh && !o.name.startsWith('col_') ? o.geometry : null;
    const p = g?.attributes.position, n = g?.attributes.normal, ix = g?.index;
    if (!p || !n || !ix || ix.count > 30000 || g.userData.settled) return;
    g.userData.settled = true;
    const own = new Map(), good = new Set();
    for (let i = 0; i < ix.count; i += 3) {
      const t = [ix.getX(i), ix.getX(i+1), ix.getX(i+2)], [a,b,c] = t;
      const ux = p.getX(b)-p.getX(a), uy = p.getY(b)-p.getY(a), uz = p.getZ(b)-p.getZ(a);
      const vx = p.getX(c)-p.getX(a), vy = p.getY(c)-p.getY(a), vz = p.getZ(c)-p.getZ(a);
      const x = uy*vz-uz*vy, y = uz*vx-ux*vz, z = ux*vy-uy*vx, size = Math.hypot(x,y,z);
      if (size < 1e-9) continue;
      if (t.some(j => n.getX(j)*x + n.getY(j)*y + n.getZ(j)*z > size*.5)) { for (const j of t) good.add(j); continue; }
      for (const j of t) { const s = own.get(j) ?? [0,0,0]; s[0] += x; s[1] += y; s[2] += z; own.set(j,s); }
    }
    let changed = false;
    for (const [j,[x,y,z]] of own) {
      const size = Math.hypot(x,y,z);
      if (good.has(j) || size < 1e-9) continue;
      n.setXYZ(j, x/size, y/size, z/size);
      changed = true;
    }
    if (changed) n.needsUpdate = true;
  });
}

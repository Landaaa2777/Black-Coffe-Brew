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

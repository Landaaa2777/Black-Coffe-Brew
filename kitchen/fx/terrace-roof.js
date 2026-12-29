import * as T from 'three';

// Cafe_Ceiling in cafe_build.py includes a 15 cm lip outside the room.
// Bake the light into one indexed mesh, independent of the interior lightmap.
export function terraceRoof(group) {
  const vertices = [], colors = [], indices = [];
  const cube = new T.BoxGeometry();
  const { position, normal } = cube.attributes;
  const point = new T.Vector3(), n = new T.Vector3(), tint = new T.Color();
  const sun = new T.Vector3(-0.45, 0.8, 0.39).normalize();
  const X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
  const axis = new T.Vector3(), side = new T.Vector3(), basis = new T.Matrix4();

  // The depth axis is perpendicular to the plane of the frame.
  function beam(a, b, width, depth, color, out = Z, light = 1) {
    axis.fromArray(b).sub(point.fromArray(a));
    const length = axis.length();
    axis.normalize();
    side.crossVectors(out, axis);
    basis.makeBasis(axis, side, out);
    const start = vertices.length / 3;
    tint.setHex(color);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      point.set((point.x + 0.5) * length, point.y * width, point.z * depth);
      point.applyMatrix4(basis);
      vertices.push(point.x + a[0], point.y + a[1], point.z + a[2]);
      n.fromBufferAttribute(normal, i).transformDirection(basis);
      const shade = light * (0.61 + 0.23 * n.y + 0.42 * Math.max(0, n.dot(sun)));
      colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
    }
    for (const i of cube.index.array) indices.push(start + i);
  }


  // Green ribbed canopy. The wall plate covers the edge of the plaster slab.
  const wood = 0x633a2b, green = 0x347e64;
  beam([-4.36, 3.107, 10.174], [5.36, 3.107, 10.174], 0.34, 0.056, wood);
  const height = z => 3.245 - (z - 10.15) * 0.145;
  function rafter(x, offset, thickness, breadth, color, light) {
    const end = z => [x, height(z) + offset, z];
    beam(end(10.15), end(11.52), thickness, breadth, color, X, light);
  }
  rafter(0.5, 0, 0.035, 10.24, green, 1);
  for (let i = 0; i < 100; i++) {
    rafter(-4.45 + i * 0.1, 0, 0.056, 0.028, 0x479a76, 0.96 + 0.06 * Math.sin(i));
  }
  for (const x of [-4.2, -2.7, -1.2, 0.3, 1.9, 3.4, 5.2]) {
    rafter(x, -0.078, 0.104, 0.08, wood, 0.84);
    beam([x, 2.43, 10.20], [x, 3.16, 10.20], 0.12, 0.09, wood, X);
    beam([x, 2.47, 10.22], [x, 3.02, 11.18], 0.072, 0.068, wood, X);
  }
  for (const x of [-4.59, 5.59]) rafter(x, -0.025, 0.112, 0.062, wood, 1);
  beam([-4.63, 3.015, 11.53], [5.63, 3.015, 11.53], 0.117, 0.068, wood);
  beam([-4.64, 3.075, 11.54], [5.64, 3.075, 11.54], 0.022, 0.096, green);

  // Horizontal timber courses on the two exposed returns. Leave the shutter clear.
  for(let i=0;i<42;i++){
    const y=(i+.5)*.074;
    const course=(x,z0,z1)=>beam([x,y,z0],[x,y,z1],.074,.048,
      [0x97593a,0x84452d,0x784631,0x955c43,0x673a29][i%5],X);
    // The window of the room is on the right return (tools/blender/cafe_build.py: y -7.2..-5.2).
    course(-4.37,2,10.04);
    // Stop the cut ends 12 mm clear of the lining on the two jambs.
    course(5.37,y>.93 && y<2.37 ? 7.212 : 2,10.04);
    if(y>.93 && y<2.37) course(5.37,2,5.188);
  }
  // Cover those ends with one casing between the existing uprights.
  for (const z of [5.17,7.23]) beam([5.394,.974,z],[5.394,2.338,z],.066,.044,wood,X);
  beam([5.404,.946,5.14],[5.404,.946,7.26],.056,.088,wood,X);
  beam([5.398,2.364,5.14],[5.398,2.364,7.26],.052,.058,wood,X);
  for (const [x,zs] of [[5.41,[3,5.08,7.32,10]],[-4.41,[6.62,8.31,10]]]){
    for(const z of zs) beam([x,0,z],[x,3.14,z],.11,.12,wood);
  }
  beam([-4.25,2.81,10.178],[5.26,2.81,10.178],.22,.04,wood);
  // The pale canvas above the curved dining area slopes away from the wall.
  for(const z of [7.05,12.86]){
    beam([8.1,-.065,z],[8.1,2.55,z],.061,.061,0x604838);
    beam([5.38,2.91,z],[8.15,2.54,z],.07,.062,wood);
    beam([5.38,2.92,z],[8.19,2.55,z],.14,.033,0xca9c67);
  }
  beam([5.39,2.97,9.95],[8.22,2.59,9.95],.042,5.91,0xf1c58d);
  beam([8.21,2.51,7],[8.21,2.51,12.91],.16,.033,0xe1b782,X);
  cube.dispose();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const roof = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }));
  roof.name = 'Terrace_Roof';
  group.add(roof);
  return roof;
}

import * as T from 'three';
import { omit } from './geometry.js';

// One opaque atlas: turned sign at left, timber strips and chalkboard at right.
function facadeAtlas(random) {
  const sheet = document.createElement('canvas');
  sheet.width = 2048;
  sheet.height = 1024;
  const ctx = sheet.getContext('2d');
  const tau = Math.PI * 2;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 2048, 1024);

  function grain(x, y, w, h, base, count) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    for (let i = 0; i < count; i++) {
      const u = random() * w * 1.6 - w * .6, v = random() * h;
      const len = w * (.03 + .8 * random()), bend = Math.sin(.08 * v) * 4;
      ctx.beginPath();
      ctx.moveTo(u, v);
      ctx.bezierCurveTo(u + len * .37, v + bend, u + len * .6, v - bend, u + len, v + random() * 3 - 1.5);
      ctx.strokeStyle = random() < .65 ? '#381807' : '#ffe6bb';
      ctx.globalAlpha = .025 + .14 * random();
      ctx.lineWidth = i % 8 ? .35 + random() : 1.5 + random() * 5;
      ctx.stroke();
    }
    ctx.restore();
  }
  grain(1024, 0, 1024, 448, '#b67349', 2800);
  grain(0, 0, 1024, 1024, '#bd8055', 3200);
  // Lettering on the inside of the menu above the entrance.
  ctx.save();
  ctx.fillStyle = '#326664';
  ctx.fillRect(1030, 452, 820, 88);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffdead';
  ctx.font = 'bold italic 58px Georgia, serif';
  ctx.fillText('Black Coffe Brew', 1440, 515, 530);
  for (const side of [-1, 1]) {
    ctx.fillRect(1440 + side * 308, 495, side * 66, 3);
    ctx.fillRect(1440 + side * 285, 490, side * 11, 12);
  }
  ctx.restore();

  // Dark incisions with a fine highlight on the lower lip.
  ctx.save();
  ctx.translate(512, 512);
  const rim = ctx.createRadialGradient(0, 0, 345, 0, 0, 500);
  rim.addColorStop(0, '#743d1b00');
  rim.addColorStop(.88, '#4b250e33');
  rim.addColorStop(.95, '#ffc87859');
  rim.addColorStop(1, '#2c140ab3');
  ctx.fillStyle = rim;
  ctx.fillRect(-505, -505, 1010, 1010);
  ctx.textAlign = 'center';
  for (const offset of [5, 0]) {
    ctx.save();
    ctx.translate(0, offset);
    ctx.fillStyle = ctx.strokeStyle = offset ? '#edb278' : '#442113';
    for (const r of [426, 434, 484]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.lineWidth = r === 426 ? 7 : 2;
      ctx.stroke();
    }
    ctx.font = 'bold 128px "Segoe Script", "Brush Script MT", cursive';
    ctx.rotate(-.095);
    ctx.fillText('Black Coffe', 0, -62, 770);
    ctx.rotate(.095);
    ctx.font = 'bold 190px Georgia, serif';
    ctx.fillText('Brew', 0, 148);
    ctx.font = 'bold 59px Georgia, serif';
    ctx.fillText('C A F É', 0, 275);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(1024, 544);
  ctx.fillStyle = '#1d302e';
  ctx.fillRect(0, 0, 1024, 480);
  ctx.fillStyle = '#d1dcd518';
  for (let n = 0; n < 6500; n++) ctx.fillRect(random() * 1024, random() * 480, random() * 5, 1);
  const columns = [
    ['Cafés', 'Espresso', 'Americano', 'Cappuccino', 'Café con leche'],
    ['Bebidas', 'Chocolate', 'Té e infusiones', 'Limonada', 'Café helado'],
    ['Postres', 'Torta de café', 'Pie de limón', 'Brownie', 'Alfajores'],
  ];
  for (const [i, lines] of columns.entries()) {
    const x = 58 + i * 316;
    ctx.fillStyle = ['#99dbce', '#f6d690', '#f0bdae'][i];
    ctx.font = 'bold italic 66px Georgia, serif';
    ctx.fillText(lines[0], x, 110);
    ctx.fillRect(x, 128, 242, 3);
    ctx.fillStyle = '#f0eddd';
    ctx.font = '42px "Segoe Print", "Comic Sans MS", cursive';
    for (let j = 1; j < lines.length; j++) ctx.fillText(lines[j], x, 138 + 68 * j + random() * 6, 270);
    if (i) ctx.fillRect(x - 28, 52, 2, 370);
  }
  ctx.restore();
  const atlas = new T.CanvasTexture(sheet);
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}

// Keep the original panes as game anchors. They are single sheets, so a
// second transparency pass costs a draw without adding a surface.
function prepareFront(scene) {
  scene.traverse(o => {
    if (!o.isMesh || !/^Cafe_(Front_(Glass_\d+|Transom)|MainDoor_\d+_glass)$/.test(o.name)) return;
    const glass = o.material;
    glass.userData.warmed = true;
    glass.forceSinglePass = true;
    glass.depthWrite = false;
    glass.opacity = .12;
    glass.envMapIntensity = .55;
  });
  // Both ends of each rail in the baked frames share a face with the
  // stiles. Rebuild just those four timbers on each folded leaf below.
  const trim = scene.getObjectByName('Cafe_WalnutVeneer__LM_Salon');
  const handles = scene.getObjectByName('Cafe_Brass__LM_Salon');
  if (!trim || !handles) return false;
  omit(trim, (x,y,z) => z > 10.179 && z < 10.221 && x > -.381 && x < 2.581 && y < 2.081);
  // The brass pulls belong on the free edges, away from the hinges.
  const pos = handles.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    if (pos.getZ(i) > 10.237 && pos.getZ(i) < 10.263 && Math.abs(Math.abs(x - 1.1) - .86) < .013) {
      pos.setX(i, x + (x < 1.1 ? -.5 : .5));
    }
  }
  handles.geometry.computeBoundingBox();
  handles.geometry.computeBoundingSphere();
  return true;
}

export function addFacade(group, scene) {
  const foldedDoors = prepareFront(scene);
  let seed = 171237;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const atlas = facadeAtlas(random);
  const points = [], colors = [], coords = [], indices = [];
  const tint = new T.Color(), p = new T.Vector3(), normal = new T.Vector3();
  const rotation = new T.Quaternion(), axis = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const box = new T.BoxGeometry(), rod = new T.CylinderGeometry(1, 1, 1, 8);
  const blank = [1952, 496, 0, 0];
  function vertex(x, y, z, shade, u, v) {
    points.push(x, y, z);
    colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
    coords.push(u / 2048, 1 - v / 1024);
  }
  function stamp(geometry, x, y, z, w, h, d, color, rect = blank) {
    const start = points.length / 3;
    const { position, normal: normals, uv } = geometry.attributes;
    tint.setHex(color);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      p.set(p.x * w, p.y * h, p.z * d).applyQuaternion(rotation);
      normal.fromBufferAttribute(normals, i).applyQuaternion(rotation);
      const shade = .69 + normal.y * .29 + Math.abs(normal.z) * .25 - normal.x * .12;
      vertex(x + p.x, y + p.y, z + p.z, shade,
        rect[0] + uv.getX(i) * rect[2], rect[1] + (1 - uv.getY(i)) * rect[3]);
    }
    for (const i of geometry.index.array) indices.push(start + i);
    rotation.identity();
  }
  function wire(x, y, z, a, b, c, radius, color) {
    axis.set(a - x, b - y, c - z);
    const length = axis.length();
    rotation.setFromUnitVectors(up, axis.normalize());
    stamp(rod, (x + a) / 2, (y + b) / 2, (z + c) / 2, radius, length, radius, color);
  }
  const dark = 0x492619, frame = 0x78432a;
  // cafe.glb has five panes, with the open doors folded against them at
  // z=10.18..10.22. Keep the timber below each sill and inside that gap.
  const posts = [-4.2, -2.7, -1.2, .3, 1.9, 3.4, 5.2];
  for (const [i, a] of posts.entries()) {
    if (i === 3 || i === posts.length - 1) continue;
    const b = posts[i + 1], x = (a + b) / 2, w = b - a - .12;
    stamp(box, x, .045, 9.98, w, .09, .04, dark);
    stamp(box, x, .249, 10.156, w, .5, .012, dark);
    for (let j = 0; j < 6; j++) {
      stamp(box, x, .046 + .082 * j, 10.168, w, .077, .012,
        j % 2 ? 0xffefde : 0xe6c2a5, [1040, 12 + 330 * random(), 980, 50]);
    }
    if (i === 0) continue;  // The medallion takes this transom's place.
    stamp(box, x, 2.15, 10.129, w, .049, .052, dark);
    stamp(box, x, 2.15, 10.161, w, .024, .012, 0x258b88);
    stamp(box, x, 2.43, 10.125, .038, .511, .043, frame);
  }
  // The roof's timber brackets start at 2.43 m, flush with the back of
  // these battens. End the battens at that joint instead of doubling it.
  const postHeight = 2.43;
  for (const x of posts) {
    const entry = x === .3 || x === 1.9;
    const z = entry ? 10.156 : 10.173;
    const depth = entry ? .032 : .066;
    stamp(box, x, postHeight / 2, z, .12, postHeight, depth, entry ? 0x18878d : frame);
    stamp(box, x, postHeight / 2, z + depth / 2 + .003, .038, postHeight, .006, entry ? 0x48b7b7 : 0xa66943);
  }
  stamp(box, .5, 2.927, 10.19, 9.44, .04, .042, frame);

  if (foldedDoors) for (const side of [-1, 1]) {
    const x = 1.1 + side * 1.11, pull = x + side * .25;
    const finish = [1080, 10, 936, 385];
    for (const dx of [-.34, .34]) stamp(box, x + dx, 1.05, 10.2, .06, 2.06, .04, 0x875543, finish);
    stamp(box, x, .12, 10.2, .62, .2, .04, 0x875543, finish);
    stamp(box, x, 2.04, 10.2, .62, .08, .04, 0x875543, finish);
    for (const y of [.965, 1.255]) {
      wire(x + side * .34, y, 10.211, pull, y, 10.25, .011, 0xd6a359);
    }
  }

  // The café medallion hangs from the lintel. Readable from both sides,
  // with the sightline to the shore clear at standing and seated eye level.
  const signX = -3.45, signY = 2.24;
  for (const x of [signX - .19, signX + .19]) {
    wire(x, 2.575, 10.234, x, 2.757, 10.234, .012, 0xcca267);
    stamp(box, x, 2.75, 10.211, .041, .055, .067, dark);
  }
  const disk = new T.CylinderGeometry(1, 1, 1, 48);
  rotation.setFromAxisAngle(axis.set(1, 0, 0), Math.PI / 2);
  stamp(disk, signX, signY, 10.234, .412, .043, .412, dark);
  const face = new T.CircleGeometry(.402, 48);
  for (const side of [1, -1]) {
    if (side < 0) rotation.setFromAxisAngle(up, Math.PI);
    stamp(face, signX, signY, 10.234 + side * .024, 1, 1, 1, 0xffffff, [14, 14, 996, 996]);
  }

  // Keep the original 1.48 m opening between the door posts.
  stamp(box, 1.1, 2.18, 10.236, 1.6, .06, .106, 0x18878d);
  stamp(box, 1.1, 2.46, 10.227, 1.55, .50, .088, 0x875543, [1050, 10, 945, 380]);
  const board = new T.PlaneGeometry(1.48, .438);
  stamp(board, 1.1, 2.46, 10.274, 1, 1, 1, 0xffffff, [1036, 556, 1000, 456]);
  rotation.setFromAxisAngle(up, Math.PI);
  stamp(board, 1.1, 2.46, 10.178, .94, .32, 1, 0xffffff, [1036, 456, 808, 80]);
  for (const x of [.36, 1.84]) {
    for (const y of [2.227, 2.693]) stamp(rod, x, y, 10.271, .008, .011, .008, 0xd6a359);
  }

  // The ochre service window beneath the landing, facing the turquoise gate.
  // Reuse the menu on the front lintel. All of the fittings are recessed.
  const ochre=0xd1a06e, blue=0x289da1;
  function jamb(y,z,h,w,tone,x=-6.115,depth=.094){
    stamp(box,x,y,z,depth,h,w,tone);
  }
  jamb(.47,3.38,.94,2.92,ochre);
  jamb(1.52,2.22,1.16,.62,ochre);
  jamb(1.52,4.74,1.16,.22,ochre);
  jamb(2.18,3.38,.27,2.92,ochre);
  jamb(2.64,2.79,.67,1.75,ochre);
  jamb(1.47,3.61,1.66,2.4,0x241b18,-5.38);
  for (const z of [2.55,4.61]){
    jamb(1.52,z,1.22,.087,blue,-6.115,.106);     // proud of the ochre, or both flicker in one plane
    jamb(1.52,z,1.13,.096,0x68402a,-5.79,.56);
  }
  for (let j=0;j<6;j++) jamb(1.46,1.97+.093*j,2.86,.046,blue,-6.18,.046);
  jamb(.935,3.57,.066,2.24,frame,-6.01,.54);
  jamb(.968,3.57,.02,2.24,0xae7549,-6.01,.54);
  jamb(2.064,3.57,.092,2.18,blue,-6.115,.104);
  for(let j=0;j<2;j++){
    const y=1.24+j*.37;
    jamb(y,3.57,.045,2.04,frame,-5.55,.26);
    for(let i=0;i<13;i++){
      const z=2.69+i*.145;
      const h=.093+.038*((i+2*j)%4);
      const shade=[0xf1dec4,0x509287,0xa75a36,0xd4c4a6][(i+j)%4];
      stamp(rod,-5.59,y+.024+h*.5,z,.053,h,.053,shade);
      stamp(rod,-5.59,y+.027+h,z,.054,.013,.054,0xbd8952);
    }
  }
  // Boards over the back of the hatch: the window of the room, once open, looks at it.
  for(let i=0;i<24;i++) jamb(1.15,2.46+i*.1,2.3,.098,i%3?0x8d5b36:0x9d6a47,-5.32,.03);
  // The menu follows the available headroom below the stairs.
  jamb(2.36,3.035,.486,1.59,frame,-6.215,.071);
  rotation.setFromAxisAngle(up,-Math.PI/2);
  stamp(board,-6.252,2.36,3.035,1,1,1,0xffffff,[1036,556,1000,456]);
  for(let i=0;i<41;i++){
    const z=4.87+i*.102,h=(9.52-z)*.575-.186;
    jamb(h/2,z,h,.1,i%3?0x8d5b36:0x9d6a47,-6.10,.054);
  }

  // Black flex with a short pendant on either side of each sagging span.
  const rubber = 0x282424;
  const bulb = new T.SphereGeometry(1, 12, 9);
  const rows = bulb.attributes.position;
  for (let i = 0; i < rows.count; i++) {
    const k = 1 - .25 * rows.getY(i);
    rows.setXYZ(i, rows.getX(i) * k, rows.getY(i), rows.getZ(i) * k);
  }
  bulb.computeVertexNormals();
  for (let j = 0; j < 7; j++) {
    const x0 = -4.5 + j * 10 / 7, sag = .115 + .055 * random();
    const x = t => x0 + t * 10 / 7, y = t => 2.975 - 4 * sag * t * (1 - t);
    const z = 11.575;
    for (let i = 0; i < 12; i++) {
      const a = i / 12, b = (i + 1) / 12;
      wire(x(a), y(a), z, x(b), y(b), z, .005, rubber);
    }
    for (const t of [0, .5, 1]) {
      if (t === 1 && j < 6) continue;
      const X = x(t), Y = y(t) - .048 - random() * .045;
      if (t !== .5) wire(X, 2.99, 11.535, X, 2.975, z, .011, 0x88765a);
      wire(X, y(t), z, X, Y, z, .005, rubber);
      stamp(rod, X, Y - .024, z, .022, .052, .022, rubber);
      for (const h of [.018, .039, .047]) stamp(rod, X, Y - h, z, .025, .005, .025, 0x51483e);
      stamp(bulb, X, Y - .082, z, .033, .045, .033, 0xffcb76);
      wire(X - .006, Y - .076, z + .032, X, Y - .103, z + .033, .003, 0xfff7cd);
      wire(X + .006, Y - .076, z + .032, X, Y - .103, z + .033, .003, 0xfff7cd);
    }
  }
  for (const g of [box, rod, disk, face, board, bulb]) g.dispose();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const facade = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: atlas, vertexColors: true }));
  facade.name = 'Buenavista_Facade';
  group.add(facade);
  return facade;
}

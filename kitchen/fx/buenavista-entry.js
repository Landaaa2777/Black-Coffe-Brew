import * as T from 'three';

// One atlas for both sides of the round sign, the easel and the gate notices.
// The bottom strip stays white for the untextured parts of the same mesh.
const logo = [494, 8, 520, 520], menu = [8, 8, 460, 760];
const notice = [500, 546, 250, 300], caution = [766, 546, 246, 174];

function entryAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  const ink = '#392b22', paper = '#ffefba', blue = '#9edcd3';
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function text(label, x, y, width, font, color = ink, align = 'center') {
    c.fillStyle = color;
    c.font = font;
    c.textAlign = align;
    c.fillText(label, x, y, width);
  }
  function disk(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  rect(0, 0, 1024, 1024, '#fff');
  const script = 'bold 88px "Segoe Script", "Brush Script MT", cursive';
  c.save();
  c.translate(logo[0] + 260, logo[1] + 260);
  rect(-264, -264, 528, 528, '#372e2a');
  disk(0, 0, 254, '#229895');
  disk(0, 0, 221, '#67b5a2');
  disk(0, 0, 217, '#ecf6b1');
  c.rotate(-.08);
  text('Black Coffee', 0, -22, 396, script.replace('88px', '66px'));
  c.rotate(.08);
  text('Brew', 0, 88, 280, 'bold 112px Georgia, serif');
  disk(0, 117, 5, ink);
  text('C A F É', 0, 160, 166, '34px Georgia, serif');
  c.restore();

  c.save();
  c.translate(menu[0], menu[1]);
  rect(-3, -3, 466, 766, paper);
  text('Black Coffee', 113, 38, 196, script.replace('88px', '32px'));
  text('B R E W    •    C A F É', 113, 64, 180, 'bold 15px Georgia, serif');
  function block(x, y, h, bg, title, items) {
    rect(x, y, 222, h, bg);
    const color = bg === ink ? paper : ink;
    text(title, x + 12, y + 31, 202, 'bold 24px Georgia, serif', color, 'left');
    rect(x + 12, y + 43, 195, 2, color);
    items.forEach((item, i) => {
      text(item, x + 12, y + 68 + i * 26, 199, '17px Arial, sans-serif', color, 'left');
    });
  }
  block(4, 80, 228, blue, 'Cafés calientes', [
    'Espresso', 'Americano', 'Café pasado', 'Cortado', 'Capuchino', 'Mocaccino',
  ]);
  block(4, 312, 173, paper, 'Sándwiches', [
    'Pollo y palta', 'Mixto a la plancha', 'Jamón del país', 'Triple clásico',
  ]);
  block(4, 489, 267, ink, 'Desayunos', [
    'Pan con chicharrón', 'Tostadas y huevos', 'Ensalada de frutas', 'Avena con miel',
    'Pan con tortilla', 'Tamal criollo', 'Yogur con granola', 'Pan con palta',
  ]);
  block(234, 4, 173, paper, 'Bebidas frías', [
    'Café helado', 'Frappé de café', 'Limonada frozen', 'Chicha morada',
  ]);
  block(234, 181, 173, blue, 'Jugos naturales', [
    'Fresa con leche', 'Surtido de frutas', 'Naranja y papaya', 'Piña y hierbabuena',
  ]);
  block(234, 358, 260, ink, 'Postres', [
    'Torta de chocolate', 'Pie de limón', 'Alfajores', 'Brownie con helado', 'Tres leches',
    'Crepes de fruta', 'Helado artesanal', 'Keke de plátano',
  ]);
  rect(234, 622, 222, 134, blue);
  disk(397, 690, 27, paper);
  disk(397, 690, 16, blue);
  disk(345, 684, 50, paper);
  rect(295, 668, 100, 16, paper);
  c.scale(1, .33);
  for (const [r, color] of [[50, paper], [43, ink], [38, '#be8046'], [23, '#fff8da']]) {
    disk(345, 668 / .33, r, color);
  }
  c.restore();

  c.save();
  c.translate(notice[0], notice[1]);
  rect(0, 0, 250, 300, '#faf6ee');
  disk(125, 92, 86, '#ac3f30');
  disk(125, 92, 79, '#ffffff');
  rect(83, 97, 13, 42, ink);
  rect(66, 134, 47, 8, ink);
  c.save();
  c.translate(125, 88);
  c.rotate(.24);
  rect(-60, -22, 104, 44, ink);
  rect(48, -14, 17, 27, ink);
  c.restore();
  rect(5, 185, 240, 110, '#b33724');
  text('ZONA', 125, 231, 225, 'bold 36px Arial', '#fff');
  text('VIGILADA', 125, 274, 225, 'bold 36px Arial', '#fff');
  c.restore();
  c.save();
  c.translate(caution[0], caution[1]);
  rect(0, 0, 246, 174, '#efd59e');
  rect(0, 87, 246, 87, '#328995');
  text('NO APOYARSE', 123, 53, 226, 'bold 32px Arial', '#77392b');
  text('DO NOT LEAN', 123, 143, 226, 'bold 32px Arial', '#fff');
  c.restore();
  rect(8,794,452,130,'#164f4d');
  rect(11,797,446,124,'#f4dca6');
  rect(15,801,438,116,'#164f4d');
  text('MIRADOR',192,880,308,'bold 63px Georgia','#fff2cb');
  text('↑',392,888,56,'bold 93px Arial','#fff2cb');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Street at -Z. Keep the whole width (-8.85, -6.55) clear, including the hinges.
export function addEntry(group,street=0,turf=0) {
  const pos = [], rgb = [], uv = [], indices = [];
  const box = new T.BoxGeometry(), pole = new T.CylinderGeometry(1, 1, 1, 12);
  const rim = new T.CylinderGeometry(1, 1, 1, 64);
  const circle = new T.CircleGeometry(1, 64), plane = new T.PlaneGeometry();
  const shrub = new T.SphereGeometry(1, 8, 5);
  const p = new T.Vector3(), n = new T.Vector3(), tint = new T.Color();
  const sun = new T.Vector3(-.45, .8, .39).normalize();
  const rotation = new T.Euler(), matrix = new T.Matrix4(), normals = new T.Matrix3();
  let level=0;
  const pi = Math.PI;
  function stamp(shape, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0, tile) {
    const a = shape.attributes, first = pos.length / 3;
    matrix.makeRotationFromEuler(rotation.set(rx, ry, rz, 'YXZ'));
    matrix.scale(p.set(w, h, d)).setPosition(x, y+level, z);
    normals.getNormalMatrix(matrix);
    tint.setHex(color);
    for (let i = 0; i < a.position.count; i++) {
      p.fromBufferAttribute(a.position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(a.normal, i).applyNormalMatrix(normals);
      pos.push(p.x, p.y, p.z);
      const shade = tile ? .94 : (.65 + .22 * n.y + .38 * Math.max(0, n.dot(sun)))
        * (.65 + .35 * Math.min(1, Math.max(0, p.y * 3)));
      rgb.push(tint.r * shade, tint.g * shade, tint.b * shade);
      if (tile) uv.push((tile[0] + a.uv.getX(i) * tile[2]) / 1024,
        1 - (tile[1] + (1 - a.uv.getY(i)) * tile[3]) / 1024);
      else uv.push(.5, .0625);
    }
    for (const i of shape.index.array) indices.push(first + i);
  }

  const iron = 0x252227, edge = 0x433d3c, bronze = 0x968064;
  // A small painted direction board at the bottom newel, out of the clear width.
  stamp(box,-6.19,1.27,9.52,.072,.57,.074,0x643727);
  stamp(box,-6.19,1.4,9.56,.667,.211,.055,0x99552f);
  stamp(plane,-6.19,1.4,9.589,.63,.18,1,0xffffff,0,0,0,[9,795,450,128]);
  level=street;
  for (const x of [-10.53, -8.94, -6.46, -6.31]) {
    stamp(box, x, .535, 5, .124, 1.09, .124, iron);
    stamp(box, x, 1.09, 5, .14, .028, .14, edge);
    stamp(box, x, .05, 5, .138, .105, .138, edge);
  }
  // Front panels and the two open leaves use the same half-lapped X joint.
  function panel(x, z, width, yaw, cross) {
    for (const y of [.205, 1.02]) stamp(box, x, y, z, width, .083, .082, iron, 0, yaw);
    if (!cross) return;
    for (const s of [-1, 1]) {
      stamp(box, x + s * .019 * Math.sin(yaw), .612, z + s * .019 * Math.cos(yaw),
        Math.hypot(width, .78), .075, .038, iron, 0, yaw, s * Math.atan2(.78, width));
    }
  }
  panel(-9.735, 5, 1.51, 0, true);
  panel(-6.385, 5, .13, 0, false);
  for (const x of [-8.94, -6.46]) {
    panel(x, 4.4, 1.01, pi / 2, true);
    for (const z of [3.9, 4.9]) stamp(box, x, .612, z, .081, .901, .078, iron);
    for (const y of [.27, .935]) {
      stamp(pole, x, y, 4.93, .046, .13, .046, edge);
      stamp(pole, x, y + .06, 4.93, .049, .021, .049, bronze);
    }
    stamp(box, x, .875, 3.92, .114, .038, .151, bronze);
  }
  for (const [x, w, h, tile] of [[-10.3, .366, .259, caution], [-6.397, .25, .30, notice]]) {
    stamp(box, x, 1.006, 4.949, w * .65, .038, .042, iron);
    stamp(box, x, .91, 4.922, w + .01, h + .01, .018, edge);
    stamp(plane, x, .91, 4.911, w, h, 1, 0xffffff, 0, pi, 0, tile);
  }

  // Enamel medallion and socket on the outboard side of the railing.
  level=turf;
  const sx = -9.49;
  stamp(pole, sx, 1.35, 5.115, .033, 2.71, .033, edge);
  for (const y of [.12, 1.02, 2.62]) stamp(pole, sx, y, 5.115, .052, .065, .052, iron);
  stamp(rim, sx, 3.09, 5.115, .468, .089, .468, edge, pi / 2);
  for (const s of [-1, 1]) {
    stamp(circle, sx, 3.09, 5.115 + s * .046, .464, .464, 1, 0xffffff, 0, s < 0 ? pi : 0, 0, logo);
  }

  // Freestanding wooden menu. The printed face follows the slight backward lean.
  level=street;
  const mx = -9.62, wood = 0x966640, lean = .075;
  for (const x of [mx - .253, mx + .253]) {
    stamp(box, x, .72, 4.709, .054, 1.461, .052, wood, lean);
    stamp(box, x, .642, 4.843, .048, 1.302, .048, 0x774931, -.13);
  }
  stamp(box, mx, .914, 4.713, .666, 1.059, .043, 0x784629, lean);
  stamp(plane, mx, .916, 4.69, .616, 1.016, 1, 0xffffff, -lean, pi, 0, menu);
  stamp(box, mx, .385, 4.662, .714, .047, .113, wood);
  stamp(box, mx, 1.449, 4.747, .706, .04, .083, wood);
  stamp(box, mx, 1.471, 4.757, .082, .093, .087, wood);

  // Clipped coastal hedge. Vary the crowns and the orientation of the sunlit leaves.
  level=turf;
  let seed = 51;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, 0, -.48, .46, 0, 0, 1, .22, .48, .46, 0, 0, .44, .16,
  ], 3));
  leaf.setIndex([0, 3, 4, 4, 3, 2, 4, 2, 1, 4, 1, 0]);
  leaf.computeVertexNormals();
  const greens = [0x426533, 0x6f8b48, 0x839953, 0x476d37, 0x688948];
  for (let j = 0; j < 8; j++) {
    const x = -10.30 + j * .16, y = .51 + .08 * random();
    stamp(pole, x, .19, 5.31, .028, .4, .028, 0x5a4937);
    stamp(shrub, x, y, 5.31, .202, .34, .222, 0x37552c);
    for (let i = 0; i < 118; i++) {
      const a = random() * 2 * pi, t = random() * 1.86 - .86;
      const r = Math.sqrt(1 - t * t);
      stamp(leaf, x + .183 * r * Math.sin(a), y + .316 * t, 5.31 + .204 * r * Math.cos(a),
        .042 + random() * .038, .077 + random() * .059, .093, greens[i % greens.length],
        .49 - t * 1.15 + random() * .62, a, random() - .5);
    }
  }
  for (const g of [box, pole, rim, circle, plane, shrub, leaf]) g.dispose();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, map: entryAtlas() }));
  mesh.name = 'Buenavista_Entry';
  group.add(mesh);
  return mesh;
}

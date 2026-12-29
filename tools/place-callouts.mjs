/* ==========================================================================
   Black Coffee Brew · tools/place-callouts.mjs
   After rendering in Blender (blender/render_images.py), run:

       node tools/place-callouts.mjs

   It reads images/renders/renders.json (where each "anc_..." anchor lands in
   each image) and rewrites the annotation callouts in web-cafeteria/index.html between the
   <!-- callouts:... --> and <!-- render:... --> markers, so the thin lines
   always end on the right part of the rendered object.
   ========================================================================== */
import fs from 'node:fs';

const meta = JSON.parse(fs.readFileSync('images/renders/renders.json', 'utf8'));
let html = fs.readFileSync('web-cafeteria/index.html', 'utf8');
const r1 = (n) => Math.round(n * 10) / 10;
const pct = (n) => `${r1(n * 100)}%`;

function replaceBetween(open, close, body) {
  if (!html.includes(open)) return;              // that block is not on the page any more
  const a = html.indexOf(open);
  const b = html.indexOf(close, a);
  if (a < 0 || b < 0) throw new Error(`markers not found: ${open}`);
  const lineStart = html.lastIndexOf('\n', b) + 1;
  const indent = html.slice(lineStart, b);
  html = `${html.slice(0, a + open.length)}\n${body}\n${indent}${html.slice(b)}`;
}

/* An .annot box: lines in its own viewBox units, labels placed in percent. */
function annotBlock({ shot, vb, slot, indent, callouts }) {
  const anchors = meta[shot].anchors;
  const paths = []; const dots = []; const labels = [];
  for (const c of callouts) {
    const [u, v] = anchors[c.anchor];
    const ax = r1(slot.x + u * slot.w); const ay = r1(slot.y + v * slot.h);
    const [lx, ly] = c.label;
    const d = c.start === 'anchor' ? `M${ax} ${ay} H${lx} V${ly}` : `M${lx} ${ly} H${ax} V${ay}`;
    paths.push(`${indent}  <path class="annot__path" d="${d}"/>`);
    dots.push(`M${lx} ${ly} h0 M${ax} ${ay} h0`);
    labels.push(`${indent}<p class="annot__label annot__label--${c.kind}" style="--x: ${pct(lx / vb[0])}; --y: ${pct(ly / vb[1])}"><b>${c.text[0]}</b><span>${c.text[1]}</span></p>`);
  }
  return [
    `${indent}<svg class="annot__lines" viewBox="0 0 ${vb[0]} ${vb[1]}" preserveAspectRatio="none" aria-hidden="true">`,
    ...paths,
    `${indent}  <path class="annot__dot" d="${dots.join(' ')}"/>`,
    `${indent}</svg>`,
    ...labels,
  ].join('\n');
}

/* Benefits: the latte image fills .latte__slot (left 27.2%, top 9.4%, 45.5% wide, 240:490) in a 560 x 640 box */
replaceBetween('<!-- callouts:latte -->', '<!-- /callouts -->', annotBlock({
  shot: 'latte', vb: [560, 640], slot: { x: 152.3, y: 60.2, w: 254.8, h: 520.2 }, indent: '                ',
  callouts: [
    { anchor: 'anc_espresso', label: [178, 168], start: 'label', kind: 'end', text: ['Espresso', '63&nbsp;mg caffeine'] },
    { anchor: 'anc_poly', label: [404, 336], start: 'label', kind: 'start', text: ['Polyphenols', 'Antioxidants'] },
    { anchor: 'anc_milk', label: [178, 474], start: 'label', kind: 'end', text: ['Milk', 'Protein, calcium'] },
  ],
}));

/* Brew methods: one render per tab, labels at the left or right edge, level with their anchor */
const BREWERS = {
  espresso: [['9 bar', 'anc_head', 'right'], ['18 g in', 'anc_basket', 'right'], ['36 g out', 'anc_cup', 'right']],
  v60: [['Spiral pour', 'anc_pour', 'left'], ['Paper filter', 'anc_filter', 'left'], ['Server', 'anc_server', 'left']],
  press: [['Plunger', 'anc_plunger', 'right'], ['Mesh filter', 'anc_mesh', 'left'], ['Grounds', 'anc_grounds', 'left']],
  aeropress: [['Plunger', 'anc_plunger', 'right'], ['Chamber', 'anc_chamber', 'right'], ['Filter cap', 'anc_cap', 'right']],
  moka: [['Collector', 'anc_collector', 'left'], ['Basket', 'anc_basket', 'left'], ['Boiler', 'anc_boiler', 'left']],
  coldbrew: [['Cold water', 'anc_water', 'left'], ['Grounds', 'anc_grounds', 'left'], ['12 to 18 h', 'anc_lid', 'right']],
};
const STEAM = '<path d="M14 58 C9 50 19 44 14 34 C9 26 19 20 14 10"/><path d="M28 58 C23 50 33 44 28 34 C23 26 33 20 28 10"/>';

for (const [shot, labels] of Object.entries(BREWERS)) {
  const open = `<!-- render:${shot} -->`;
  const a = html.indexOf(open);
  const altMatch = html.slice(a, html.indexOf('<!-- /render -->', a)).match(/(?:data-alt|alt)="([^"]*)"/);
  const alt = (altMatch ? altMatch[1] : '').replace(/^Diagram of/, 'Render of');
  const anchors = meta[shot].anchors;
  const placed = labels.map(([text, name, side]) => ({ text, side, ax: anchors[name][0] * 100, ay: anchors[name][1] * 100 }));
  for (const side of ['left', 'right']) {               // keep labels on one side at least 8% apart
    const group = placed.filter((p) => p.side === side).sort((p, q) => p.ay - q.ay);
    let floor = 5;
    for (const p of group) { p.y = Math.min(95, Math.max(p.ay, floor)); floor = p.y + 8; }
  }
  const lines = []; const dots = []; const ps = [];
  for (const p of placed) {
    const lx = p.side === 'left' ? 23 : 77;
    lines.push(`M${lx} ${r1(p.y)} H${r1(p.ax)} V${r1(p.ay)}`);
    dots.push(`M${lx} ${r1(p.y)} h0 M${r1(p.ax)} ${r1(p.ay)} h0`);
    ps.push(`                <p class="render__label render__label--${p.side}" style="--x: ${p.side === 'left' ? 21 : 79}%; --y: ${r1(p.y)}%">${p.text}</p>`);
  }
  const steam = anchors.anc_steam
    ? `\n                <svg class="render__steam steam" style="--x: ${pct(anchors.anc_steam[0])}; --y: ${pct(anchors.anc_steam[1])}" viewBox="0 0 42 60" aria-hidden="true">${STEAM}</svg>`
    : '';
  const body = [
    `              <div class="render" data-loop>`,
    `                <img class="render__img" src="images/renders/${shot}.webp" width="900" height="900" alt="${alt}" loading="lazy">`,
    `                <svg class="render__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="render__line" d="${lines.join(' ')}"/><path class="render__dot" d="${dots.join(' ')}"/></svg>`,
    ...ps,
  ].join('\n') + steam + '\n              </div>';
  replaceBetween(open, '<!-- /render -->', body);
}

fs.writeFileSync('web-cafeteria/index.html', html);
console.log('callouts placed for', Object.keys(meta).length, 'renders');

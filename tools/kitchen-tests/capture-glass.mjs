// Close-ups of the textured jar glass (Codex turn 12, glass.js) from fixed cameras.
// Usage: node tools/kitchen-tests/capture-glass.mjs <outDir> [suffix]
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const [outDir = 'captures', suffix = ''] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'],
});
try {
  const p = await b.newPage();
  await keepMouse(p);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.setViewport({ width: 1440, height: 960 });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.kitchen(), { timeout: 90000 });
  await new Promise((r) => setTimeout(r, 4000));
  // [file, node to look at, eye offset from it, aim offset, field of view]
  const shots = [
    ['frascos-isla', 'Kitchen_CinnamonJar', [0.02, 0.1, 0.42], [-0.08, 0.07, 0], 40],
    ['frasco-granos', 'BeanJar', [0.0, 0.08, 0.36], [0, 0.08, 0], 40],
    ['frascos-isla-lejos', 'Kitchen_CinnamonJar', [0.1, 0.45, 1.3], [-0.1, 0.05, 0], 50],
  ];
  for (const [name, node, eye, aim, fov] of shots) {
    const data = await p.evaluate(({ node, eye, aim, fov }) => {
      const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen();
      const c = k.camera;
      const t = k.nodes[node].getWorldPosition(c.position.clone());
      c.fov = fov; c.updateProjectionMatrix();
      c.position.copy(t);
      c.position.x += eye[0]; c.position.y += eye[1]; c.position.z += eye[2];
      t.x += aim[0]; t.y += aim[1]; t.z += aim[2];
      c.lookAt(t); c.updateMatrixWorld();
      for (let i = 0; i < 40; i++) k.update(1 / 60);
      k.render();
      return k.renderer.domElement.toDataURL('image/jpeg', 0.95).split(',')[1];
    }, { node, eye, aim, fov });
    writeFileSync(`${outDir}/${name}${suffix}.jpg`, Buffer.from(data, 'base64'));
  }
  console.log(JSON.stringify({ errors: errs }));
  if (errs.length) process.exitCode = 1;
} finally {
  await b.close();
}

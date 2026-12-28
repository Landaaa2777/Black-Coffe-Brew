// Close-ups of the V60 server from the same cameras Codex used in turn 4
// (codex/v3/capturas/). Usage: node tools/kitchen-tests/capture-v60.mjs <outDir> [suffix]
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
  const shots = [
    ['jarra-vacia', [0.034, 0.088, 0.23], [0, 0.062, 0], 0],
    ['jarra-cafe', [0.034, 0.088, 0.23], [0, 0.062, 0], 0.44],
    ['chorro-v60', [0.035, 0.09, 0.215], [0, 0.076, 0], 0.32],
  ];
  for (const [name, eye, aim, fill] of shots) {
    const data = await p.evaluate(({ name, eye, aim, fill }) => {
      const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen();
      const c = k.camera;
      k.fx.drip.reset();
      k.fx.liquid.reset();
      k.fx.liquid.setFill('Server_Coffee', fill);
      if (name === 'chorro-v60') k.fx.drip.start(6);
      const t = k.nodes.V60_Server.getWorldPosition(c.position.clone());
      c.fov = 46;
      c.updateProjectionMatrix();
      c.position.copy(t);
      c.position.x += eye[0]; c.position.y += eye[1]; c.position.z += eye[2];
      t.x += aim[0]; t.y += aim[1]; t.z += aim[2];
      c.lookAt(t);
      c.updateMatrixWorld();
      for (let i = 0; i < 50; i++) k.update(1 / 60);
      k.render();
      return k.renderer.domElement.toDataURL('image/jpeg', 0.95).split(',')[1];
    }, { name, eye, aim, fill });
    writeFileSync(`${outDir}/${name}${suffix}.jpg`, Buffer.from(data, 'base64'));
  }
  console.log(JSON.stringify({ errors: errs }));
  if (errs.length) process.exitCode = 1;
} finally {
  await b.close();
}

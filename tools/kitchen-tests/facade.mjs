// Run Vite, then node tools/kitchen-tests/facade.mjs [existing screenshot directory].
// Resume the morning after mending the fuses. The X is still on the glass.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const base = process.env.KITCHEN_URL || 'http://127.0.0.1:5180';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: process.env.CHROME_ARGS?.split(' ') || ['--enable-unsafe-swiftshader']
});

// Same-facing coplanar triangles can flicker even when their materials match.
// Project the flat jambs, sills and head into their two remaining axes, then
// test for a separating edge. Adjacent timbers are allowed to meet.
function checkGeometry() {
  const scene = d.kitchen().scene, planes = new Map();
  const overlaps = (a, b) => [a, b].every(tri => tri.every(([x, y], i) => {
    const [u, v] = tri[(i + 1) % 3], size = Math.hypot(u - x, v - y);
    const project = t => t.map(([px, py]) => (px * (v - y) - py * (u - x)) / size);
    const s = project(a), t = project(b);
    return Math.min(Math.max(...s), Math.max(...t)) - Math.max(Math.min(...s), Math.min(...t)) > .00001;
  }));
  for (const name of ['Cafe_WalnutVeneer__LM_Salon', 'Cafe_ClayPlaster__LM_Salon',
    'Cafe_KitchenWood__LM_Salon', 'Cafe_StoreSteel__LM_Store',
    'Buenavista_Facade', 'Terrace_Roof', 'Vista_VistaCanvas__LM_Terrace']) {
    const mesh = scene.getObjectByName(name), { attributes, index } = mesh.geometry;
    const point = i => mesh.position.clone().fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld);
    for (let j = 0; j < index.count; j += 3) {
      const ids = [index.getX(j), index.getX(j + 1), index.getX(j + 2)];
      const tri = ids.map(point), [a, b, c] = tri;
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (name.startsWith('Vista_VistaCanvas')) {
        for (const i of ids) {
          const n = mesh.position.clone().fromBufferAttribute(attributes.normal, i).transformDirection(mesh.matrixWorld);
          if (n.dot(normal) < 0) return 'Inverted parasol normal at ' + j;
        }
        continue;
      }
      const front = tri.every(v => v.z >= 9.89 && v.z <= 10.32 && v.y < 3.2 && v.x > -4.5 && v.x < 5.5);
      const rack = name.includes('StoreSteel') && tri.every(v => v.x > 7);
      const chair = name.includes('Walnut') && tri.every(v => Math.abs(v.y-.44)<.01);
      const shutter = tri.every(v => v.x > 5.09) && tri.some(v => v.z > 5.1 && v.z < 7.3);
      if (!(front || rack || chair || shutter)) continue;
      const n = normal.toArray(), axis = n.findIndex(value => Math.abs(value) > .999999);
      if (axis === -1) continue;
      const key = [axis, Math.sign(n[axis]), a.getComponent(axis).toFixed(5)].join('/');
      const list = planes.get(key) ?? [], xy = tri.map(v => v.toArray().filter((_, i) => i !== axis));
      if (list.some(other => overlaps(other, xy))) return 'Overlap on ' + key + ' in ' + name;
      list.push(xy);
      planes.set(key, list);
    }
  }
  return null;
}

try {
  const p = await browser.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.setViewport({ width: 1280, height: 720 });
  await keepMouse(p);
  await p.evaluateOnNewDocument(() => {
    try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ }
  });
  await p.goto(base + '/tools/kitchen-tests/blank.html');
  await p.evaluate(async () => {
    const { newState } = await import('/kitchen/idle/economy.js');
    const { store } = await import('/kitchen/idle/save.js');
    const state = newState();
    state.scenes = { opening: 0, 'fix:power': 0 };
    store(state);
  });
  const shot = async name => {
    if (!process.argv[2]) return;
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await p.screenshot({ path: process.argv[2] + '/facade-' + name + '.jpg', quality: 94 });
  };
  await p.goto(base + '/kitchen.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen].is-playing')?.kitchenDebug?.world()?.loaded(), { timeout: 180000 });
  await p.evaluate(async () => {
    const root = document.querySelector('[data-kitchen]');
    window.d = root.kitchenDebug;
    window.cafe = root.cafeDebug;
    await d.kitchen().loadLater();
    d.standAt(1.1, 9.3, 1.1, 1.65, 11);
  });
  assert.ok(await p.evaluate(() => cafe.lit() && cafe.shut()));
  // Not with a click: a browser with no mouse at all (a server) takes a click for a tap of a finger.
  await p.evaluate(() => { if (!document.pointerLockElement) document.querySelector('[data-kitchen-canvas]').requestPointerLock(); });
  await p.waitForFunction(() => !!document.pointerLockElement);
  // Walk both ways while there are still no customers.
  for (const key of ['w', 's']) {
    await p.keyboard.down(key);
    try {
      await p.waitForFunction(out => {
        const z = d.kitchen().camera.position.z;
        return out ? z > 10.64 : z < 9.5;
      }, { timeout: 16000 }, key === 'w');
    } finally { await p.keyboard.up(key); }
  }
  await p.evaluate(() => d.standAt(-.45, 8.4, -.45, 1.45, 10.08));
  assert.ok(await p.evaluate(() => d.free(-.45, 8.4) && d.kitchen().scene.getObjectByName('Cafe_Mess_22_Boards').visible));
  await shot('boards');
  await p.keyboard.press('e');
  await p.waitForFunction(() => !d.kitchen().scene.getObjectByName('Cafe_Mess_22_Boards').visible, { timeout: 12000 });
  assert.ok(await p.evaluate(() => cafe.shut()), 'It opens when the whole room is clear, not with the boards alone');
  await p.evaluate(() => { for (const m of d.world().mess()) if (!/Newspapers/.test(m.name)) cafe.tidy(m.name); });
  assert.ok(await p.evaluate(() => cafe.shut()));
  await p.evaluate(() => cafe.tidy(d.world().mess().find(m => /Newspapers/.test(m.name)).name));
  await p.waitForFunction(() => !cafe.shut(), { timeout: 12000 });
  await shot('open');

  // Sightlines through real geometry, at seated and standing height. A player
  // still cannot walk through the glass and the mural clears the shutters.
  const issues = await p.evaluate(() => {
    const bad = [], scene = d.kitchen().scene;
    for (const i of [0, 1, 2, 4, 5]) {
      const glass = scene.getObjectByName('Cafe_Front_Glass_' + i);
      glass.geometry.computeBoundingBox();
      const center = glass.geometry.boundingBox.getCenter(glass.position.clone()).applyMatrix4(glass.matrixWorld);
      if (!glass.visible || !glass.material.transparent || d.free(center.x, center.z)) bad.push('pane ' + i);
      for (const h of [1.15, 1.65]) {
        d.standAt(center.x, 9.55, center.x, h, center.z);
        const hits = d.hits().filter(hit => hit.includes('vis:true'));
        if (!hits.some(hit => hit.includes(glass.name)) ||
            hits.some(hit => /Buenavista_(Facade|Marco|Pacifico)/.test(hit)) ||
            (i === 2 && hits.some(hit => /Cafe_Mess_2_Newspapers/.test(hit)))) bad.push([i, h, hits]);
      }
    }
    const mural = scene.getObjectByName('Buenavista_Pacifico');
    mural.geometry.computeBoundingBox();
    const box = mural.geometry.boundingBox.clone().applyMatrix4(mural.matrixWorld);
    if (box.min.x < 5.394 || box.min.z <= 7.2 || box.max.z >= 10) bad.push('mural');
    return bad;
  });
  assert.deepEqual(issues, []);
  assert.equal(await p.evaluate(checkGeometry), null);
  if (process.argv[2]) {
    for (const [name, at] of Object.entries({
      salon: [2.30, 7.60, 1.9, 1.5, 10.1], exterior: [.5, 16, .5, 1.5, 10.15], mural: [7.72, 8.87, 5.4, 1.5, 8.66]
    })) {
      assert.ok(await p.evaluate(a => {
        d.standAt(...a);
        return d.free(a[0], a[1]);
      }, at), 'Blocked camera at ' + name);
      await shot(name);
    }
  }
  assert.deepEqual(errors, []);
  console.log('OK: entry both ways, boards off with E, 5 window colliders, 10 sightlines, mural, window joints, seat frames, shelf posts and parasols.');
} finally {
  await browser.close();
}

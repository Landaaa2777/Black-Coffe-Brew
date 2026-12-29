// Vite on 5180. Run node tools/kitchen-tests/daylight.mjs [existing screenshot directory].
// Read the light itself, before bloom and exposure, so an overbright sample
// cannot pass simply because the final picture was made darker.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: process.env.CHROME_ARGS?.split(' ') ?? ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const [page] = await browser.pages(), errors = [];
  await keepMouse(page);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/GL_INVALID|THREE.WebGLProgram/.test(message.text()) && errors.length < 3) errors.push(message.text().slice(0, 240));
  });
  page.setDefaultTimeout(180000);
  await page.setViewport({ width: 1250, height: 700 });
  await page.goto(`http://127.0.0.1:${process.env.TEST_PORT || 5180}/kitchen.html?visita`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('[data-kitchen].is-playing')?.kitchenDebug?.world()?.loaded());
  await page.evaluate(async () => {
    window.d = document.querySelector('[data-kitchen]').kitchenDebug;
    window.k = d.kitchen();
    await k.loadLater();
    window.fx = k.composer.passes.find(pass => pass.volume && pass.day);
  });

  // Switch tiers while looking away from the kitchen. A stale depth texture
  // formerly broke the next frame when returning from low to medium.
  for (const tier of ['high', 'lowest', 'low', 'medium', 'high']) {
    const result = await page.evaluate(async tier => {
      const gl = k.renderer.getContext();
      d.standAt(2.95, 7.13, 1.9, 1.5, 10.1);
      await k.fx.setQuality(tier);
      k.update(.016);
      k.render();
      const skipped = !fx.day.uniforms.daylightVisible.value;
      d.standAt(.95, -.52, -2.8, 1.49, -.54);
      k.update(.016);
      k.render();
      const { width, height } = fx.air;
      function readLight() {
        const rgba = new Float32Array(width * height * 4);
        const target = k.renderer.getRenderTarget();
        k.renderer.setRenderTarget(fx.air);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, rgba);
        k.renderer.setRenderTarget(target);
        return rgba;
      }
      const still = readLight();
      d.standAt(.95, -.50, -2.8, 1.49, -.54);
      k.update(.016);
      k.render();
      const step = readLight();
      let peak = 0, lit = 0, difference = 0, motion = 0;
      for (let i = 0; i < width * height; i++) {
        const v = still[i * 4];
        peak = Math.max(v, step[i * 4], peak);
        if (v > .0005) lit++;
        if (i % width) difference += Math.abs(v - still[(i - 1) * 4]);
        motion += Math.abs(v - step[i * 4]);
      }
      return { samples: fx.day.uniforms.samples.value, skipped, active: fx.day.uniforms.daylightVisible.value,
        peak, lit, variation: difference / lit, motion: motion / lit, gl: gl.getError() };
    }, tier);
    console.log(tier, result);
    assert.equal(result.gl, 0);
    assert.ok(result.active && result.skipped);
    assert.ok(result.lit > 500 && result.peak > .02, 'Daylight must remain visible');
    assert.ok(result.peak < .4 && result.variation < .01, 'Bright flecks on the kitchen window');
    assert.ok(result.motion < .01, 'Unstable light after a 2 cm step');
    if (tier === 'low' || tier === 'lowest') assert.equal(result.samples, 4);
    if (process.argv[2]) await page.screenshot({ path: process.argv[2] + '/daylight-' + tier + '.png' });
  }

  if (process.argv[2]) {
    for (const [name, pose] of Object.entries({
      bar: [-.5, 5.05, .52, 1.42, 10.1], floor: [2.37, 5.26, 3.5, .23, 5.1],
    })) {
      await page.evaluate(pose => { d.standAt(...pose); k.update(.016); k.render(); }, pose);
      await page.screenshot({ path: process.argv[2] + '/daylight-' + name + '.png' });
    }
  }
  const checks = await page.evaluate(() => {
    d.standAt(.95, -.52, -2.8, 1.49, -.54);
    k.update(.016);
    k.render();
    let redraws = 0;
    fx.day.casters.onBeforeRender = () => { redraws++; };
    // Gliders move in the background. Shadows must still follow a moved kitchen tool.
    for (let frame = 0; frame < 3; frame++) { k.update(.016); k.render(); }
    const idle = redraws;
    k.nodes.Grinder.position.x += .02;
    k.render();
    const moved = redraws > idle;
    k.nodes.Grinder.position.x -= .02;
    fx.day.sunUp.value = 0;
    k.render();
    const floor = k.nodes.Cafe_HerringboneParquet__LM_Salon.material;
    return { idle, moved, night: fx.day.uniforms.daylightVisible.value,
      satin: !!floor.roughnessMap && floor.clearcoatRoughness > .5 && floor.specularIntensity < .6 };
  });
  assert.deepEqual(checks, { idle: 0, moved: true, night: false, satin: true });

  const lamps = await page.evaluate(() => {
    // The fog pass runs after the room lighting. Check the actual fuse box
    // and fixtures, including lamps initially missing on the first day.
    const world = d.world(), tidy = world.mess().map(m => m.name);
    const air = k.composer.passes.find(p => p.uniforms?.uLamps);
    const measure = (power, clean) => {
      world.update(.1,{ open:true, hour:1, power, shut:true, tidy:clean?tidy:[] });
      k.update(.016);
      k.render();
      return {count:air.uniforms.uLamps.value, enabled:air.enabled};
    };
    d.standAt(.59,9.23,-3.21,1.4,7.8);
    const lit = measure(true,true);
    const off = measure(false,true);
    const broken = measure(true,false);
    const restored = measure(true,true);
    return {lit,off,broken,restored,gl:k.renderer.getContext().getError()};
  });
  assert.deepEqual(lamps, {
    lit:{count:12,enabled:true}, off:{count:0,enabled:false},
    broken:{count:10,enabled:true}, restored:{count:12,enabled:true}, gl:0,
  });
  console.log('Pendant halos', lamps);

  // Check what reaches the screen. The bedroom and workshop share the
  // electrical circuit. Neither the patio nor the lookout is an indoor room.
  await page.evaluate(() => { window.setHour = k.hours.set; });
  const bed = [-5.18, -4.04, -6.64, 4.08, -6.22, true];
  const brightness = {};
  for (const [name, pose] of Object.entries({
    day: bed, bedroom: bed, study: [-3.91, 1.25, -6.42, 4.25, -.1, true],
    workshop: [-5.18, -5.25, -6.8, 1.05, -6.85], patio: [-5.13, .85, -3.76, 1.21, -.5],
    deck: [-.1, 7.15, .4, 4.7, 14, true], landing: [-3.91, 3.16, -3.9, 4.45, -.8, true], blackout: bed,
  })) {
    brightness[name] = await page.evaluate((name, pose) => {
      const power = name !== 'blackout';
      k.hours.set = () => setHour(name === 'day' ? .45 : 1, { power, rooms: power ? [1, 1, 1] : [.12, .11, .05] });
      d.standAt(...pose);
      k.hours.set();
      k.hours.update(2);
      k.update(.016);
      k.render();
      const gl = k.renderer.getContext();
      const pixels = new Uint8Array(4 * 256 * 256);
      gl.readPixels(gl.drawingBufferWidth / 2 - 128, gl.drawingBufferHeight / 2 - 128, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 4) sum += .299 * pixels[i] + .587 * pixels[i + 1] + .114 * pixels[i + 2];
      return Math.round(sum / (256 * 256));
    }, name, pose);
    if (process.argv[2]) await page.screenshot({ path: process.argv[2] + '/hours-' + name + '.png' });
  }
  console.log('Room levels', brightness);
  const { day, bedroom, study, workshop, deck, patio, blackout } = brightness;
  assert.ok(day > 50 && bedroom > day * .55 && bedroom > 2 * blackout);
  assert.ok(Math.min(study, workshop) > Math.max(deck, patio));
  assert.deepEqual(errors, []);
  console.log('OK', checks);
} finally {
  await browser.close();
}

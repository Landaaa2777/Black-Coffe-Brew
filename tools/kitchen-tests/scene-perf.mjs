// node tools/kitchen-tests/scene-perf.mjs [local URL] [high|low] [frames per view] [runs]
// Uses a fresh profile and the read-only tour. Use the same Chrome flags,
// graphics card, viewport and graphics level for both builds. No forced
// readback or gl.finish in the render loop.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const [base='http://127.0.0.1:5180/',tier='high',frames='120',runs='3']=process.argv.slice(2);
assert.ok(['high','low'].includes(tier) && [+frames,+runs].every(n=>Number.isInteger(n) && n>0));
const args=process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'];
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args,
  protocolTimeout:360000,
});
try {
  const page=await browser.newPage(),errors=[];
  await keepMouse(page);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if (/GL_INVALID|THREE.WebGLProgram/.test(m.text())) errors.push(m.text().slice(0,240)); });
  await page.setViewport({width:1600,height:900,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(t=>localStorage.setItem('black-coffee-brew.graphics',t),tier);
  const start=Date.now();
  await page.goto(new URL('kitchen.html?visita',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('[data-kitchen].is-playing')?.kitchenDebug?.world()?.loaded(),{timeout:180000});
  const readyMs=Date.now()-start;
  const meta=await page.evaluate(async tier=>{
    window.d=document.querySelector('[data-kitchen]').kitchenDebug;
    window.k=d.kitchen();
    await k.loadLater();
    // The normal adaptive resolution would compare different pixel counts.
    k.keepPace=()=>{};
    await k.setLevel(tier==='high'?0:5);
    k.resize();
    const gl=k.renderer.getContext(), gpu=gl.getExtension('WEBGL_debug_renderer_info');
    return {gpu:gl.getParameter(gpu?gpu.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
      pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight],level:k.level};
  },tier);
  await page.waitForFunction(()=>d.phys() && d.customers().loaded());
  const views = {
    window:[.95,-.52,-2.8,1.49,-.54],
    tables:[1.83,4.84,3.56,.62,4.85],
    facade:[.84,7.8,.2,1.42,10.1],
    regular:[1.1,9.2,1.35,1.18,3.1],
    service:[1.1,9.2,1.35,1.18,3.1],
  };
  const measurements={};
  for (const [view,pose] of Object.entries(views)) {
    if (view==='regular' || view==='service') {
      const count=view==='regular'?5:22;
      const seated=await page.evaluate(count=>{
        const c=d.customers();
        c.cover([]); c.back(true);
        // Generate the same guests every run. Keep the game's own clock,
        // walking, table service and animations while taking measurements.
        window.advanceGuests ??= c.update.bind(c);
        c.update=dt=>advanceGuests(dt,0,true,count,9);
        let seed=1234+count;
        const random=Math.random;
        try {
          Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
          for(let i=0;i<2200;i++) c.update(.1);
        } finally { Math.random=random; }
        return c.orders().filter(o=>o.asked).length;
      },count);
      assert.equal(seated,count,'The same number of customers must have placed orders');
    }
    measurements[view]=await page.evaluate(async (pose,frames,runs)=>{
      const info=k.renderer.info, update=k.update, draw=k.render, results=[];
      const gl=k.renderer.getContext(), timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const pending=[];
      let calls,triangles,cpu,active;
      const auto=info.autoReset;
      info.autoReset=false;
      // The reference draws its floor reflection during update(), before
      // the main renderer. Account for both phases, including that mirror.
      let q,t;
      k.update=dt=>{
        info.reset();
        q=timer && active && gl.createQuery();
        if(q) gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        t=performance.now();
        update(dt);
      };
      k.render=()=>{
        draw();
        cpu=performance.now()-t;
        if(q){ gl.endQuery(timer.TIME_ELAPSED_EXT); pending.push({q,bucket:active}); }
        calls=info.render.calls; triangles=info.render.triangles;
      };
      const drain=()=>{
        while(pending.length && gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)) {
          const {q,bucket}=pending.shift();
          if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) bucket.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(q);
        }
      };
      const frame=()=>new Promise(done=>requestAnimationFrame(done));
      const stats=values=>{
        if(!values.length)return null;
        values.sort((a,b)=>a-b);
        const round=n=>+n.toFixed(2);
        return {mean:round(values.reduce((s,v)=>s+v,0)/values.length),
          median:round(values[Math.floor(values.length/2)]),p95:round(values[Math.ceil(values.length*.95)-1])};
      };
      try {
        d.standAt(...pose);
        for(let i=0;i<75;i++) await frame();
        for(let run=0;run<runs;run++) {
          const dt=[],submits=[],draws=[],tris=[],gpu=[];
          let last=await frame();
          active=gpu;
          for(let i=1;i<=frames;i++){
            const step=.11*Math.sin(2*Math.PI*i/frames);
            k.camera.position.x=pose[0]+step;
            const t=await frame();
            dt.push(t-last); last=t;
            submits.push(cpu); draws.push(calls); tris.push(triangles); drain();
          }
          active=null;
          for(let i=0;pending.length && i<12;i++){await frame();drain();}
          const ms=stats(dt);
          results.push({fps:+(1000/ms.mean).toFixed(1),ms,submit:stats(submits),gpu:stats(gpu),
            calls:stats(draws).median,triangles:stats(tris).median});
        }
      } finally {
        k.update=update; k.render=draw; info.autoReset=auto;
        for(const {q} of pending) gl.deleteQuery(q);
      }
      return results;
    },pose,+frames,+runs);
    assert.deepEqual(await page.evaluate(()=>{
      const gl=k.renderer.getContext();
      return [gl.drawingBufferWidth,gl.drawingBufferHeight,k.level,gl.getError()];
    }),[...meta.pixels,tier==='high'?0:5,0],view+' changed the workload or raised a GL error');
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({base,chrome:await browser.version(),args,tier,readyMs,frames:+frames,...meta,measurements},null,2));
} finally {await browser.close();}

// Vite on 5180. Exercises the read-only previews with real E/W input.
// node tools/kitchen-tests/ambient.mjs [directory for screenshots]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {keepMouse} from './keep-mouse.mjs';

const base=process.env.KITCHEN_URL || 'http://127.0.0.1:5180';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:process.env.CHROME_ARGS?.split(' ') || ['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
});
try {
  const p=await browser.newPage(), errors=[];
  p.setDefaultTimeout(180000);
  p.on('pageerror',e=>errors.push(e.message));
  await keepMouse(p);
  await p.evaluateOnNewDocument(()=>{
    try {
      localStorage.removeItem('black-coffee-brew.scenes');
      localStorage.setItem('black-coffee-brew.lang','es');
    } catch {}
  });
  await p.setViewport({width:1280,height:720});
  await p.goto(base+'/tools/kitchen-tests/blank.html');
  const saved=await p.evaluate(async()=>{
    const {newState}=await import('/kitchen/idle/economy.js');
    const {store}=await import('/kitchen/idle/save.js');
    const state=newState();
    state.coins=87654;
    state.scenes={opening:0,'fix:power':0,'open:doors':0,'tidy:Cafe_Mess_22_Boards':0};
    store(state);
    return localStorage.getItem('black-coffee-brew.cafe');
  });
  assert.ok(saved);
  const frames=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const shot=async name=>{
    if (process.argv[2]) await p.screenshot({path:process.argv[2]+'/'+name+'.jpg',quality:96});
  };
  async function visit(mode){
    await p.goto(base+'/kitchen.html?visita='+mode,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>{
      const d=document.querySelector('[data-kitchen].is-playing')?.kitchenDebug;
      return d?.phys() && d.world()?.loaded() && d.customers()?.loaded();
    });
    await p.evaluate(async()=>{
      const root=document.querySelector('[data-kitchen]');
      window.d=root.kitchenDebug;
      window.cafe=root.cafeDebug;
      window.k=d.kitchen();
      window.eye=k.camera.position;
      window.promptText=()=>document.querySelector('[data-kitchen-target]').textContent;
      await k.loadLater();
      document.querySelector('[data-kitchen-canvas]').requestPointerLock();
    });
    await frames();
    assert.equal(await p.evaluate(()=>localStorage.getItem('black-coffee-brew.cafe')),saved);
  }
  async function stand(...pose){
    assert.ok(await p.evaluate(pose=>{
      d.standAt(...pose);
      return d.free(eye.x,eye.z);
    },pose),'Blocked starting point '+pose);
    await frames();
  }
  await visit('limpieza');
  await p.waitForFunction(()=>cafe.lit() && cafe.shut());
  const list=await p.evaluate(()=>d.world().mess().filter(m=>m.there));
  assert.equal(list.length,14);
  const covered=()=>p.evaluate(()=>{
    const customers=d.customers();
    return {
      sheets:d.world().clutter().filter(b=>b.name.includes('_Sheet')).length,
      seats:customers.seats().filter(s=>customers.seat(s.name).covered).length,
      gap:d.free(-.5,4.89)
    };
  });
  assert.deepEqual(await covered(),{sheets:4,seats:12,gap:false});
  // Heights on the floor are measured from the actual indexed vertices.
  const contact=await p.evaluate(()=>d.world().mess().filter(m=>m.name.includes('Grime')).map(m=>{
    const mesh=k.scene.getObjectByName(m.name).children[0];
    const p=mesh.geometry.attributes.position;
    const used=new Set(mesh.geometry.index.array);
    let low=Infinity,high=-Infinity;
    for(const i of used){low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));}
    return [low,high];
  }));
  assert.ok(contact.length===4 && contact.every(([a,b])=>a>0 && a<.002 && b<.16));
  // Nothing can be cleaned from the wrong side of the glass or by
  // looking at the ceiling over a pile on the floor.
  await stand(.16,10.86,-.45,1.45,10.02);
  await p.keyboard.press('e');
  await stand(6.15,6.2,5.18,1.65,6.2);
  assert.ok(await p.evaluate(()=>!d.world().ahead(eye.x,eye.z,-1,0)?.window),'Shutters reached through the exterior wall');
  await stand(5.98,3.62,4.52,.42,3.1);
  await p.keyboard.press('e');
  await stand(2.3,7.6,2.42,3.28,8.74);
  await p.keyboard.press('e');
  await frames();
  assert.ok(await p.evaluate(()=>d.world().mess().every(m=>m.there)));
  const blocked=()=>p.evaluate(()=>[[.1,3.77],[4.52,3.1]].map(([x,z])=>[d.free(x,z),d.customers().routes().free(x,z)]));
  assert.deepEqual(await blocked(),[[false,false],[false,false]]);
  const cartons=()=>p.evaluate(()=>[[-.2,3.8],[4.705,3.1]].map(([x,z])=>
    d.phys().ray({x,y:1.35,z},{x:0,y:-1,z:0},1.34)?.point.y ?? 0));
  assert.ok((await cartons()).every(y=>y>.7),'Objects should land on the two stacks');
  const targets=[
    ['Grime_0',-1.7,3.92,.03],['Grime_1',-2.5,5.1,.04],
    ['Grime_2',.24,8.3,.03],['Grime_3',2.3,7.6,.03],
    ['Bulb_0',-2.18,5.41,2.52],['Bulb_2',2.08,5.65,2.52],
    ['SheetTable',2,6.3,.72],['SheetA',-1.28,9.36,.72],['SheetB',-1.15,7.63,.72],
    ['SheetBar',-2.27,5.52,.72],['Boxes',.17,3.15,.43],['Corner',4.65,4.42,.42],
    ['Newspapers',2.34,8.74,1.25],['Boards',.46,8.48,1.45]
  ];
  for (const [id,x,z,y] of targets) {
    const m=list.find(m=>m.name.endsWith(id));
    await stand(x,z,m.x,y,m.z);
    const prompt=await p.evaluate(()=>promptText());
    assert.ok(prompt,id+' missing prompt');
    if (id==='Boxes') assert.equal(prompt,'E · Retirar las cajas');
    if (id==='Corner') assert.equal(prompt,'E · Recoger las cajas y el balde');
    if (id==='Boards') assert.equal(prompt,'E · Retirar las tablas');
    await shot('before-'+id);
    await p.keyboard.press('e');
    await frames();
    const removed=await p.evaluate(()=>d.world().mess().filter(m=>!m.there).map(m=>m.name));
    assert.ok(removed.includes(m.name),id+' '+prompt+' '+removed);
    assert.equal(removed.length,targets.findIndex(t=>t[0]===id)+1);
  }
  assert.deepEqual(await blocked(),[[true,true],[true,true]]);
  assert.deepEqual(await covered(),{sheets:0,seats:0,gap:true});
  assert.deepEqual(await cartons(),[0,0],'Carton colliders disappear with the boxes');
  assert.ok(await p.evaluate(()=>!cafe.shut() && d.world().life()===1));
  await shot('after-Boards');
  console.log('OK: all 14 cleanup actions from reachable positions; opening and four ground contacts.');

  await visit('salon');
  for (const key of ['7','8','9','0','6','1','2','3','4','5','7']) {
    await p.keyboard.press(key);
    await frames();
    const [x,z,free]=await p.evaluate(()=>[eye.x,eye.z,d.free(eye.x,eye.z)]);
    assert.ok(free,'Blocked viewpoint '+key+' at '+x+','+z);
    await shot('view-'+key);
  }
  await stand(1.88,4.84,3.6,.74,4.84);
  assert.equal(await p.evaluate(()=>promptText()),'', 'No seat prompt in the clear aisle');
  await stand(3.21,3.02,4.28,1.52,1.925);
  assert.equal(await p.evaluate(()=>promptText()),'', 'Pointing at the wall must not trigger the door');
  await stand(3.21,3.02,3.21,2.4,1.925);
  assert.equal(await p.evaluate(()=>promptText()),'', 'Pointing above the lintel must not trigger the door');
  await stand(3.21,3.02,3.21,1.4,1.925);
  await p.evaluate(()=>{
    window.opening=()=>{
      const body=d.free(3.21,1.925);
      const ray=d.phys().ray({x:3.21,y:1.5,z:2.53},{x:0,y:0,z:-1},1.2);
      return [body,!ray];
    };
  });
  assert.deepEqual(await p.evaluate(()=>opening()),[true,true]);
  async function change(open) {
    await p.keyboard.press('e');
    await p.waitForFunction(open=>{
      const panel=k.nodes.Cafe_Storeroom.controller.panels[0];
      return (open ? !panel.visible : panel.scale.x>.97999) && opening().every(clear=>clear===open);
    },{timeout:15000},open);
  }
  await change(false);
  await shot('storeroom-closed');
  await p.keyboard.down('w');
  await p.waitForFunction(()=>eye.z<2.43,{timeout:15000});
  await frames();
  await p.keyboard.up('w');
  assert.ok(await p.evaluate(()=>eye.z>=2.31));
  await change(true);
  await p.keyboard.down('w');
  try { await p.waitForFunction(()=>eye.z<1.46,{timeout:15000}); }
  finally {await p.keyboard.up('w');}
  await stand(3.21,1.3,3.21,1.4,1.925);
  await change(false);
  await change(true);
  await stand(3.21,1.78,3.21,1.3,2.5);
  await p.keyboard.press('e');
  await frames();
  assert.ok(await p.evaluate(()=>k.nodes.Cafe_Storeroom.controller.panels[0].visible===false));
  await stand(1.6,3,1.6,1.5,1.5);
  await p.keyboard.down('w');
  try { await p.waitForFunction(()=>eye.z<1.74,{timeout:15000}); }
  finally {await p.keyboard.up('w');}
  assert.ok(await p.evaluate(()=>Math.abs(d.world().swing().a)>.7));

  // Take the whole turn between the counter and the stockroom by walking.
  // Change only the view from one leg to the next, never the position.
  async function walk(dx,dz,stop) {
    await p.evaluate((dx,dz)=>d.aimAtPoint(eye.x+dx,1.52,eye.z+dz),dx,dz);
    await p.keyboard.down('w');
    try {await p.waitForFunction(stop,{timeout:15000});}
    finally {await p.keyboard.up('w');}
    await frames();
    assert.ok(await p.evaluate(()=>d.free(eye.x,eye.z)));
  }
  await stand(3.21,3.02,3.21,1.5,.3);
  await walk(0,-1,()=>eye.z<.38);
  await walk(1,0,()=>eye.x>6.17);
  await walk(0,-1,()=>eye.z<-1.85);
  const nearPanel=await p.evaluate(()=>{
    const fuse=d.world().board();
    d.aimAtPoint(fuse.x,1.42,fuse.z);
    return Math.hypot(eye.x-fuse.x,eye.z-fuse.z);
  });
  assert.ok(nearPanel>0 && nearPanel<1.7);
  await shot('store-fuses');
  await walk(0,1,()=>eye.z>.12);
  await walk(-1,0,()=>eye.x<3.36);
  await walk(0,1,()=>eye.z>2.8);
  // Carried objects must meet the tops of the stacked crates, parcels
  // and the bare edge of the desk, even where their old locations overlap.
  const heights=await p.evaluate(()=>[[6.51,1.45],[5.43,1.50],[3.46,-.72],[3.32,.46]].map(([x,z])=>
    d.phys().ray({x,y:1.7,z},{x:0,y:-1,z:0},1.72)?.point.y ?? -1));
  for (const [i,h] of [.828,.54,.755,0].entries())
    assert.ok(Math.abs(heights[i]-h)<.008, 'Stock surfaces and floor '+heights);
  await visit('almacen');
  assert.ok(await p.evaluate(()=>d.free(eye.x,eye.z) && Math.abs(eye.x-3.21)<.03 && Math.abs(eye.z-2.63)<.03));
  await shot('store-door');

  await visit('mural');
  const art=await p.evaluate(()=>{
    const box=name=>{
      const mesh=k.scene.getObjectByName(name);
      mesh.geometry.computeBoundingBox();
      return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    };
    const frame=box('Buenavista_Marco'), light=box('Cafe_Pendant_8_bulb');
    let count=0;
    k.scene.traverse(o=>{ if(o.name==='Buenavista_Pacifico') count++; });
    return {count,free:d.free(eye.x,eye.z),frame:frame.min.x,low:frame.min.y,high:frame.max.y,light:light.min.y};
  });
  assert.ok(art.count===1 && art.free && art.frame>-4.2 && art.frame<-4.18);
  assert.ok(art.low>1 && art.high<2.75 && art.light>2.62 && art.light<2.7);
  await shot('view-lounge');
  await p.goto(base+'/tools/kitchen-tests/blank.html');
  assert.equal(await p.evaluate(()=>localStorage.getItem('black-coffee-brew.cafe')),saved);

  // Restore the disposable save, which has orders but all four covers
  // still on. The first wave of guests must see those covers immediately.
  await p.goto(base+'/kitchen.html',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>{
    const d=document.querySelector('[data-kitchen].is-playing')?.kitchenDebug;
    return d?.world()?.loaded() && d.customers()?.list().length>=3;
  });
  const first=await p.evaluate(()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug, c=d.customers();
    const seats=c.seats().filter(s=>c.seat(s.name).covered);
    return {covered:seats.length,occupied:seats.filter(s=>s.taken).map(s=>s.name)};
  });
  assert.deepEqual(first,{covered:12,occupied:[]});
  assert.deepEqual(errors,[]);
  console.log('OK: eleven viewpoints, stockroom round trip and cargo heights, single lounge mural and raised light, E on both sides, protected threshold, physics ray, kitchen swing doors, save unchanged.');
} finally {await browser.close();}

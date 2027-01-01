// Physics check: pick up loose things, throw them, break glass and ceramic, set things down,
// push things with what is in hand, crush a glass under a heavy fall, throw and break the
// pieces of the brewing kits (turn 25),
// make sure that what broke stays broken with all its pieces, and that a recipe gets a new
// tool only when a step needs it. Usage: node physics.mjs <outDir> [w] [h]
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { mkdirSync } from 'node:fs';

const [outDir = 'captures', w = '1600', h = '900'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'],
});
const errors = [];
const log = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(String(e.message)));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.kitchen(), { timeout: 90000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.phys() && document.querySelector('[data-kitchen]').classList.contains('is-playing'), { timeout: 60000 });
  await wait(1500);
  const D = (fn, ...args) => p.evaluate(fn, ...args);
  const stats = await D(() => document.querySelector('[data-kitchen]').kitchenDebug.phys().stats());
  log.push(`props ${stats.props} tools ${stats.tools} static tris ${stats.staticTris} overlapping pairs ${stats.ignored} awake at start ${stats.awake.length}`);

  // Nothing should move on its own once the kitchen settles.
  await wait(1500);
  const awake = await D(() => document.querySelector('[data-kitchen]').kitchenDebug.phys().stats().awake);
  log.push(`awake after 3 s: ${awake.length ? awake.join(', ') : 'none'}`);

  // 1. A cappuccino cup thrown hard at the espresso machine breaks.
  const res1 = await D(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    d.grab('Kitchen_CappuccinoCup_1');
    await new Promise((r) => setTimeout(r, 500));
    const held = d.state().holding;
    d.aimAt('Espresso');
    d.throwIt(1);
    await new Promise((r) => setTimeout(r, 1800));
    return { held, broken: d.phys().stats().broken };
  });
  log.push(`cup held: ${res1.held}; broken: ${res1.broken.join(', ') || 'none'}`);
  const cupBroke = res1.held === 'Kitchen_CappuccinoCup_1' && res1.broken.includes('Kitchen_CappuccinoCup_1');
  await p.screenshot({ path: `${outDir}/phys_thrown.jpg`, type: 'jpeg', quality: 85 });

  // 2. An apple thrown at the espresso machine does not break.
  const res2 = await D(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    d.grab('Kitchen_Apple_1');
    await new Promise((r) => setTimeout(r, 450));
    d.aimAt('Espresso');      // not the grinder: the glass is set down there next
    d.throwIt(0.8);
    await new Promise((r) => setTimeout(r, 2500));
    const e = d.phys().entry('Kitchen_Apple_1');
    return { broken: e.broken, visible: e.node.visible, y: e.node.position.y };
  });
  log.push(`apple broken ${res2.broken}, visible ${res2.visible}, y ${res2.y.toFixed(2)}`);
  const appleOk = !res2.broken && res2.visible && res2.y > -0.05;

  // 3. A latte glass set down on a free spot of the counter stays whole and upright.
  const res3 = await D(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    const k = d.kitchen();
    d.grab('Kitchen_LatteGlass_1');
    await new Promise((r) => setTimeout(r, 450));
    // the counter just in front of the grinder (always within reach), 30 cm towards the player
    const cam = k.camera.position, g = k.nodes.Grinder.getWorldPosition(cam.clone());
    const dx = cam.x - g.x, dz = cam.z - g.z, len = Math.hypot(dx, dz);
    d.aimAtPoint(g.x + dx / len * 0.3, g.y + 0.01, g.z + dz / len * 0.3);
    d.setDown();
    await new Promise((r) => setTimeout(r, 2000));
    const e = d.phys().entry('Kitchen_LatteGlass_1');
    const up = new k.camera.up.constructor(0, 1, 0).applyQuaternion(e.node.quaternion).y;
    return { broken: e.broken, holding: d.state().holding, up, y: e.node.position.y };
  });
  log.push(`latte glass set down: broken ${res3.broken}, upright ${res3.up.toFixed(2)}, y ${res3.y.toFixed(3)}, hands ${res3.holding}`);
  const setOk = !res3.broken && res3.holding === null && res3.up > 0.8 && res3.y > 0.85;

  // 4. The water carafe, which no step of this recipe needs, breaks and stays broken.
  const res4 = await D(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    d.aimAt('WaterCarafe');
    d.use();
    await new Promise((r) => setTimeout(r, 500));
    const held = d.state().holding;
    d.aimAt('Espresso');
    d.throwIt(1);
    await new Promise((r) => setTimeout(r, 1200));
    const brokeNow = d.phys().entry('WaterCarafe').broken;
    await new Promise((r) => setTimeout(r, 2600));
    const e = d.phys().entry('WaterCarafe');
    const left = d.kitchen().scene.getObjectByName('Shatter FX').children.some((o) => o.visible && /WaterCarafe|heap/i.test(o.name));
    return { held, brokeNow, stays: e.broken && !e.node.visible, left, pieces: d.kitchen().fx.shatter.stats().pieces };
  });
  log.push(`carafe held ${res4.held}, broke ${res4.brokeNow}, stays broken ${res4.stays}, pieces ${res4.pieces}`);
  const carafeOk = res4.held === 'WaterCarafe' && res4.brokeNow && res4.stays && res4.pieces > 1;

  // Drop a filled carafe on the island, close enough to its lip to feed a drip.
  // Advance fixed steps so all viewports sample the same phases of the impact.
  const spill = await D(() => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), phys = d.phys();
    const carafe = k.nodes.WaterCarafe, water = 'WaterCarafe_Water';
    const top = k.nodes.Kitchen_IslandTop;
    top.geometry.computeBoundingBox();
    const edge = top.localToWorld(top.geometry.boundingBox.max.clone());
    k.fx.shatter.reset();
    carafe.visible=true;phys.revive('WaterCarafe','follow');
    k.fx.liquid.setFill(water,.8);
    k.scene.attach(carafe);
    carafe.position.set(0,edge.y+.18,edge.z-.055);
    carafe.rotation.set(.08,.05,.1);
    phys.release('WaterCarafe', k.camera.up.clone().set(0,-5,.09));
    const shards = () => k.scene.getObjectByName('Shatter FX').children.filter(o=>o.name==='Fractured WaterCarafe');
    const tick = () => { phys.step(1/60); k.update(1/60); };
    for(let i=0;i<20 && !phys.entry('WaterCarafe').broken;i++)tick();
    const pieces=shards(), first=pieces.map(o=>o.position.clone());
    const atImpact=pieces.length>1 && first.every(p=>p.y>edge.y-.035);
    let dripping=false;
    for(let i=0;i<150;i++){
      tick();
      if(k.scene.getObjectByName('water pendant drops').count>0)dripping=true;
    }
    const moved=pieces.some((o,i)=>o.position.distanceTo(first[i])>.025);
    // Millilitres left on the island and on the floor.
    let upper=0,lower=0;
    for(const lies of k.fx.shatter.puddles()){
      if(Math.abs(lies.y-edge.y)<.01)upper+=lies.ml;
      if(lies.y<.03)lower+=lies.ml;
    }
    const tipped=k.nodes.MilkBottle;
    const initial=k.fx.liquid.getFill('MilkBottle_Milk');
    const upright=tipped.quaternion.clone();
    tipped.rotateZ(1.6);
    for(let i=0;i<20;i++)k.fx.shatter.tip('MilkBottle',1/60,k.camera.up.clone().set(0,0,0));
    tipped.quaternion.copy(upright);
    const milk=k.fx.liquid.getFill('MilkBottle_Milk');
    return {pieces:pieces.length,atImpact,moved,persist:shards().length===pieces.length,dripping,upper,lower,milk,initial};
  });
  log.push('island impact and liquid: '+JSON.stringify(spill));
  const spillOk=spill.atImpact && spill.moved && spill.persist && spill.dripping && spill.upper>2 && spill.lower>2 && spill.milk<spill.initial;

  // 5. Frame rate with things flying.
  await D(() => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    for (const n of ['Kitchen_Apple_2', 'Kitchen_Apple_3', 'Kitchen_CocoaTin']) { d.grab(n); d.throwIt(0.5); }
  });
  const fps = await D(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : res(n); }; requestAnimationFrame(f); }));
  await p.screenshot({ path: `${outDir}/phys_done.jpg`, type: 'jpeg', quality: 85 });

  // 6. Starting again puts everything back in its place, whole. The debris of what broke stays.
  const res6 = await D(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    const debris = () => { const s = d.kitchen().fx.shatter.stats(); return s.pieces; };
    d.grab('Kitchen_CappuccinoCup_2'); d.aimAt('Espresso'); d.throwIt(1);
    for (let i = 0; i < 40 && !d.phys().stats().broken.includes('Kitchen_CappuccinoCup_2'); i++) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 100));
    const before = debris(), k=d.kitchen(), had=d.phys().stats().broken;
    const position=n=>k.nodes[n].getWorldPosition(k.camera.position.clone());
    const home=position('Espresso'), mount=position('anc_espresso_group');
    d.aimAt('Espresso');d.use();
    await new Promise(r=>setTimeout(r,1200));
    const machineHeld=d.state().holding==='Espresso' && home.distanceTo(position('Espresso'))>.10 &&
      mount.distanceTo(position('anc_espresso_group'))>.10 && k.nodes.Cup.parent===k.nodes.Espresso;
    const allMovable=['Grinder','Hob','Kettle_Lid','Kitchen_BarStool_1','Kitchen_BarStool_2','Kitchen_ShelfArt'].every(n=>d.phys().has(n));
    const fixed=['Kitchen_Floor','Kitchen_Island','Kitchen_Countertop','Kitchen_OpenShelf','Kitchen_Cabinetry'].every(n=>!d.phys().has(n));
    document.querySelector('[data-kitchen-again]').click();
    await new Promise((r) => setTimeout(r, 300));
    return { had,broken:d.phys().stats().broken,shown:had.every(n=>k.nodes[n].visible),before,after:debris(),machineHeld,allMovable,fixed,home:home.distanceTo(position('Espresso'))<.001 };
  });
  log.push(`after reset broken: ${res6.broken.join(', ') || 'none'}; debris ${res6.before} before, ${res6.after} after`);
  log.push('machine, dock and reset: '+JSON.stringify(res6));
  const resetOk=res6.had.includes('Kitchen_CappuccinoCup_2') && !res6.broken.length && res6.shown && res6.before>0 && res6.after===res6.before && res6.machineHeld && res6.allMovable && res6.fixed && res6.home;

  // Follow the same inventory from jar to hopper, through the burrs into the
  // basket, and finally onto the counter. The next recipe gets a full jar; the spill stays.
  const coffee=await D(()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),phys=d.phys(),fx=k.fx.grind;
    const V=k.camera.position.constructor, jar=k.nodes.BeanJar,pf=k.nodes.Portafilter;
    const tick=()=>{phys.step(1/60);k.update(1/60);};
    fx.reset(true);              // the recipe starts with beans in the hopper (game.js › prepare)
    const count=fx.stats().jar,mouth=k.nodes.Grinder.localToWorld(new V(0,.425,0));
    k.scene.attach(jar);jar.rotation.set(0,0,-2.35);
    jar.position.copy(mouth).sub(new V(.048,.168,0).applyQuaternion(jar.quaternion));
    phys.follow('BeanJar');fx.setJarOpen(true);fx.setHopperOpen(true);
    for(let i=0;i<120 && fx.stats().hopper<count*.24;i++)tick();
    fx.setJarOpen(false);
    for(let i=0;i<25;i++)tick();
    fx.setHopperOpen(false);
    const fed=fx.stats();
    const slot=k.nodes.anc_grinder_pf;k.scene.attach(pf);
    slot.getWorldPosition(pf.position);slot.getWorldQuaternion(pf.quaternion);phys.follow('Portafilter');
    fx.start('Portafilter');for(let i=0;i<85;i++)tick();fx.stop();
    for(let i=0;i<20;i++)tick();
    const ground=fx.stats();
    pf.position.set(.25,1.11,-.1);pf.rotation.set(0,0,2.0);
    for(let i=0;i<95;i++)tick();
    const spilled=fx.stats();
    jar.position.set(.1,1.18,0.25);jar.rotation.set(0,0,0);
    phys.release('BeanJar',new V(.08,-5,.1));
    for(let i=0;i<220;i++)tick();
    const broken=fx.stats(),rest=phys.entry('BeanJar').broken;
    document.querySelector('[data-kitchen-again]').click();
    const clean=fx.stats();
    return {count,fed,ground,spilled,broken,rest,clean};
  });
  log.push('coffee inventory: '+JSON.stringify(coffee));
  const coffeeOk=coffee.fed.hopper>0 && coffee.fed.jar+coffee.fed.hopper+coffee.fed.loose===coffee.count &&
    coffee.ground.bins.Portafilter>1e-7 && coffee.ground.hopper<coffee.fed.hopper &&
    coffee.spilled.deposited>coffee.ground.deposited && coffee.spilled.bins.Portafilter<coffee.ground.bins.Portafilter &&
    coffee.rest && coffee.broken.jar===0 && coffee.broken.loose>=coffee.fed.jar && coffee.broken.sleeping>0 &&
    coffee.clean.jar+coffee.clean.hopper===coffee.count && coffee.clean.deposited>0 && coffee.clean.loose>0;
  // The bean jar held for step 1 of the recipe can be thrown too: it breaks on the
  // floor, its beans stay there, and it is gone until the player restarts: then it is back, full.
  const jarThrow=await D(async()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),fx=k.fx.grind;
    d.aimAt('BeanJar');d.grab('BeanJar');await new Promise(r=>setTimeout(r,600));
    const held=d.state().holding;
    const c=k.camera.position,f=k.camera.getWorldDirection(c.clone()).setY(0).normalize();
    d.aimAtPoint(c.x+f.x*.9,0,c.z+f.z*.9);d.throwIt(1);
    await new Promise(r=>setTimeout(r,1200));
    const broken=d.phys().entry('BeanJar').broken,loose=fx.stats().loose;
    await new Promise(r=>setTimeout(r,3000));
    const e=d.phys().entry('BeanJar'),stays=e.broken&&!e.node.visible;
    document.querySelector('[data-kitchen-restart]').click();
    await new Promise(r=>setTimeout(r,400));
    return {held,broken,loose,stays,back:!e.broken&&e.node.visible,jar:fx.stats().jar,hands:d.state().holding,step:d.state().step};
  });
  log.push('bean jar thrown from step 1: '+JSON.stringify(jarThrow));
  const jarOk=jarThrow.held==='BeanJar' && jarThrow.broken && jarThrow.loose>0 && jarThrow.stays && jarThrow.back && jarThrow.jar>0 && jarThrow.hands===null && jarThrow.step===0;
  // A page just opened, with everything whole again.
  await p.reload({ waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').classList.contains('is-playing'), { timeout: 60000 });
  // Validate the same collider and placement queries the hand uses. Disable
  // animation timing variability by advancing exact fixed steps.
  const stability=await D(()=>{
    document.querySelector('[data-kitchen-again]').click();
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),phys=d.phys();
    const V=k.camera.position.constructor,down=new V(0,-1,0);
    const tick=n=>{for(let i=0;i<n;i++){phys.step(1/60);k.update(1/60);}};
    tick(3);
    const water=phys.entry('WaterCarafe'),liquid=k.fx.liquid;
    function fill(amount){
      liquid.setFill('WaterCarafe_Water',amount);tick(2);
      return [water.body.mass(),water.body.localCom().y];
    }
    const empty=fill(0),half=fill(.5),full=fill(1);
    const low=new V(-.12,.48,.01);
    phys.limitGrip('WaterCarafe',new V(-.12,1.48,.01),low,water.upright);
    const a=phys.entry('Kitchen_ShelfCup_0'),b=phys.entry('Kitchen_ShelfCup_1');
    const hold=e=>{phys.follow(e.name,true);k.camera.attach(e.node);};
    function place(e,x,z){
      hold(e);
      const target=phys.placement(e.name,new V(x,1.43,z),down,.85);
      if(!target?.pos)return false;
      k.scene.attach(e.node);
      e.node.position.copy(target.pos);e.node.quaternion.copy(target.rot);
      const seated=phys.place(e.name);
      tick(3);
      return seated;
    }
    const stack=place(a,-.12,.01)&&place(b,-.12,.01);
    const top=b.node.getWorldPosition(new V());
    const supported=b.resting && b.supports.includes(a) && top.y>.94 && top.y<.975;
    const mug=phys.entry('Mug');
    hold(mug);
    mug.node.position.copy(k.camera.worldToLocal(top.clone()));
    tick(60);
    const quiet=mug.parts.every(p=>!p.collider.isEnabled()) && !a.broken && !b.broken;
    const drift=b.node.getWorldPosition(new V()).distanceTo(top);
    const blocked=phys.placement('Mug',new V(-.061,1.42,.01),down,.85)?.blocked===true;
    const cavity=place(mug,-.07,-.27) && place(phys.entry('Kitchen_ShotGlass_1'),-.07,-.27);
    const inset=k.nodes.Kitchen_ShotGlass_1.getWorldPosition(new V()).y;
    hold(a);tick(100);
    const fell=b.node.getWorldPosition(new V()).y<.925 && !b.broken;
    const edge=phys.entry('Kitchen_MilkPitcher');
    hold(edge);k.scene.attach(edge.node);
    edge.node.position.set(.91,.92032,-.33);
    edge.node.quaternion.copy(edge.upright);
    phys.place(edge.name);tick(45);
    const tipped=edge.node.position.y<.85;
    document.querySelector('[data-kitchen-again]').click();
    return {empty,half,full,stopped:low.y,stack,supported,quiet,drift,blocked,cavity,inset,fell,tipped};
  });
  log.push('phase 1 and 2: '+JSON.stringify(stability));
  const handlingOk=Math.abs(stability.empty[0]-.4)<.001 && Math.abs(stability.full[0]-1.777)<.001 &&
    stability.half[1]<stability.full[1] && stability.stopped>.919 && stability.stopped<.95 &&
    stability.stack && stability.supported && stability.quiet && stability.drift<1e-6 && stability.blocked &&
    stability.cavity && stability.inset>.924 && stability.inset<.939 && stability.fell && stability.tipped;
  // 6. In hand, an object collides (turn 18): it pushes a cup along the shelf without
  // breaking it and stops against the grinder, which does not move. Something heavy
  // landing on a glass crushes it; set down gently on a lone cup, it does not.
  const hand=await D(async()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),ph=d.phys();
    const V=k.camera.position.constructor,frame=()=>new Promise(r=>requestAnimationFrame(r));
    const at=n=>k.nodes[n].getWorldPosition(new V());
    d.aimAt('Kitchen_CappuccinoCup_2');d.grab('Kitchen_ShotGlass_1');
    await new Promise(r=>setTimeout(r,900));
    const glass=ph.entry('Kitchen_ShotGlass_1'),mode=glass.mode;
    const target=new V(),own=ph.hold;
    ph.hold=(n,p,q)=>own(n,target,q);
    const sweep=async(from,to,ms)=>{
      target.copy(from);
      for(let i=0;i<15;i++)await frame();
      const t0=performance.now();
      while(performance.now()-t0<ms){target.copy(from).lerp(to,Math.min(1,(performance.now()-t0)/ms));await frame();}
      for(let i=0;i<30;i++)await frame();
    };
    const c0=at('Kitchen_CappuccinoCup_2');
    // From the open end of the shelf towards the other cup, short of reaching it, low
    // against the cup's wall (higher up, a small glass rides over the rim).
    await sweep(new V(c0.x+.12,c0.y+.015,c0.z),new V(c0.x-.02,c0.y+.015,c0.z),600);
    const c1=at('Kitchen_CappuccinoCup_2'),cup=ph.entry('Kitchen_CappuccinoCup_2');
    const g0=at('Grinder'),start=g0.clone().add(new V(0,.12,.35));
    await sweep(start,g0.clone().add(new V(0,.12,0)),700);
    // Held against the grinder it may slide, but not shake: the change of its motion
    // from one frame to the next stays small (before the fix: 9 mm).
    const track=[];
    for(let i=0;i<60;i++){await frame();track.push(at('Kitchen_ShotGlass_1'));}
    let shake=0;
    for(let i=1;i<track.length-1;i++)shake=Math.max(shake,track[i+1].clone().sub(track[i]).sub(track[i]).add(track[i-1]).length());
    const g=at('Grinder'),gl=at('Kitchen_ShotGlass_1');
    ph.hold=own;
    const pushed={mode,cupMoved:+c1.distanceTo(c0).toFixed(3),cupOnShelf:c1.y>c0.y-.02,cupBroken:cup.broken,
      glassToAxis:+Math.hypot(gl.x-g.x,gl.z-g.z).toFixed(3),grinderMoved:+g.distanceTo(g0).toFixed(4),glassBroken:glass.broken,shakeMm:+(shake*1000).toFixed(2)};
    document.querySelector('[data-kitchen-again]').click();
    await new Promise(r=>setTimeout(r,300));
    const extent=node=>{let max=-9,min=9;const q=new V();node.updateMatrixWorld(true);
      node.traverse(o=>{if(!o.isMesh||!o.visible)return;o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox;
        for(let i=0;i<8;i++){q.set(i&1?bb.max.x:bb.min.x,i&2?bb.max.y:bb.min.y,i&4?bb.max.z:bb.min.z).applyMatrix4(o.matrixWorld);max=Math.max(max,q.y);min=Math.min(min,q.y);}});
      return {max,min};};
    // Fixed steps, the grinder upright each time, so every run sees the same fall.
    const grinder=k.nodes.Grinder,upright=grinder.getWorldQuaternion(k.camera.quaternion.clone());
    const drop=(name,h)=>{
      k.scene.attach(grinder);grinder.quaternion.copy(upright);
      const c=at(name),under=at('Grinder').y-extent(grinder).min;
      grinder.position.set(c.x,extent(k.nodes[name]).max+h+under,c.z);
      grinder.updateMatrixWorld(true);ph.release('Grinder');
      for(let i=0;i<80 && !ph.entry(name).broken;i++){ph.step(1/60);k.update(1/60);}
      return ph.entry(name).broken;
    };
    const gentle=drop('Kitchen_CappuccinoCup_1',.003);
    const crushed=drop('Kitchen_LatteGlass_2',.10);
    const cause=ph.stats().breaks.find(b=>b.startsWith('Kitchen_LatteGlass_2'));
    document.querySelector('[data-kitchen-again]').click();
    return {...pushed,gentle,crushed,cause,breaks:ph.stats().breaks.slice(-3)};
  });
  log.push('hand and crush: '+JSON.stringify(hand));
  const handOk=hand.mode==='hand' && hand.cupMoved>.03 && hand.cupOnShelf && !hand.cupBroken &&
    hand.glassToAxis>.07 && hand.grinderMoved<.001 && !hand.glassBroken && hand.shakeMm<3 && !hand.gentle && hand.crushed && /crushed/.test(hand.cause||'');
  // 7. The brewing kits (turn 25): every kit stays in the kitchen and each piece is a body.
  // Another kit's jar thrown at the wall and the selected kit's glass chamber on the floor break
  // and stay broken; Restart brings both back whole, each to its place; a piece left elsewhere
  // goes home before the next kit step; and so it stays with "Brew again" and in another recipe.
  const piece=name=>D(name=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),e=d.phys().entry(name),n=k.nodes[name];
    const want=k.fx.lab.expected(name);
    return {broken:e.broken,visible:n.visible,mode:e.mode,same:!!want&&n.parent===want.parent,off:want?+n.position.distanceTo(want.pos).toFixed(4):-1};
  },name);
  await D(async()=>{
    document.querySelector('[data-kitchen-leave]').click();
    await new Promise(r=>setTimeout(r,300));
    document.querySelector('[data-method=siphon]').click();
    await new Promise(r=>setTimeout(r,1500));
  });
  // At rest no piece overlaps a piece of another kit or anything else that moves, and
  // every piece standing on its own touches a counter (its lowest point at 0.92 m).
  const kitRest=await D(()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),ph=d.phys(),lab=k.fx.lab;
    let Box3=null;k.scene.traverse(o=>{if(!Box3&&o.geometry){o.geometry.computeBoundingBox();Box3=o.geometry.boundingBox.constructor;}});
    const boxOf=n=>{
      const bb=new Box3();
      n.traverse(m=>{
        if(!m.isMesh||/shadow/i.test(m.name)||m.userData.liquid_kind)return;
        for(let q=m;q&&q!==n.parent;q=q.parent){if(!q.visible)return;if(q!==n&&q.userData.part&&ph.has(q.name))return;}
        bb.expandByObject(m);
      });
      return bb;
    };
    const kits=lab.bodies().map(s=>({...s,box:boxOf(k.nodes[s.name]),loose:!lab.bodies().some(o=>o.name===k.nodes[s.name].parent?.name)}));
    const overlaps=[],floating=[];
    for(let i=0;i<kits.length;i++)for(let j=i+1;j<kits.length;j++)
      if(kits[i].kit!==kits[j].kit&&kits[i].box.intersectsBox(kits[j].box))overlaps.push(kits[i].name+' x '+kits[j].name);
    for(const name of Object.keys(k.nodes)){
      if(!ph.has(name)||name.startsWith('Kit_')||!k.nodes[name].visible)continue;
      const bb=new Box3().setFromObject(k.nodes[name]);
      for(const s of kits)if(s.box.intersectsBox(bb))overlaps.push(s.name+' x '+name);
    }
    for(const s of kits)if(s.loose&&(s.box.min.y<.915||s.box.min.y>.93))floating.push(s.name+' '+s.box.min.y.toFixed(3));
    // Every liquid stays inside its vessel: the width of its column against the nearest
    // turned wall (shell() in wares.js) around it, at 13 heights. At the level it is drawn for,
    // against everything; to the brim, against its own vessel (a basket can be under water).
    const names=new Set(lab.bodies().map(s=>s.name)),owner=o=>{while(o&&!names.has(o.name))o=o.parent;return o;};
    const leaks=[],P=k.camera.position.constructor,v=new P();let tanks=0;
    const widths=(o,frame)=>{   // [height, radius] of a turned shape, in the liquid's frame
      const at=o.geometry.attributes.position,out=[];
      for(let i=0;i<at.count;i++){v.fromBufferAttribute(at,i).applyMatrix4(o.matrixWorld);frame.worldToLocal(v);out.push([v.y,Math.hypot(v.x,v.z)]);}
      return out;
    };
    for(const s of lab.bodies()){const q=lab.piece(s.name);q.home=[q.node.parent,q.node.position.clone(),q.node.quaternion.clone()];
      q.seat.parent.add(q.node);q.node.position.copy(q.seat.pos);q.node.quaternion.copy(q.seat.quat);}
    k.scene.updateMatrixWorld(true);
    for(const s of lab.bodies())for(const tank of lab.piece(s.name).tanks||[])for(const brim of [false,true]){
      tanks+=brim?0:1;tank.set(brim?tank.full:tank.mark);k.scene.updateMatrixWorld(true);
      let root=tank.group;while(root.parent&&!/^Kit_[A-Z][a-z]+$/.test(root.name))root=root.parent;
      const col=tank.group.children.find(o=>o.geometry?.type==='CylinderGeometry'&&o.userData.liquid_kind);
      const H=tank.surface.position.y,liquid=widths(col,tank.group).filter(([,r])=>r>1e-5).sort((a,b)=>a[0]-b[0]);
      const wideAt=y=>{let lo=liquid[0],hi=liquid.at(-1);for(const p of liquid){if(p[0]<=y)lo=p;if(p[0]>=y){hi=p;break;}}
        const t=hi[0]-lo[0]>1e-6?(y-lo[0])/(hi[0]-lo[0]):0;return lo[1]+(hi[1]-lo[1])*t;};
      const walls=[],up=new P(0,1,0).transformDirection(tank.group.matrixWorld);
      root.traverse(o=>{if(o.geometry?.type!=='LatheGeometry'||(brim&&owner(o)!==owner(tank.group)))return;
        if(Math.abs(new P(0,1,0).transformDirection(o.matrixWorld).dot(up))<.999)return;   // a spoon's bowl
        const n=o.geometry.parameters.points.length,c=o.getWorldPosition(new P());tank.group.worldToLocal(c);
        if(Math.hypot(c.x,c.z)<.002)walls.push(widths(o,tank.group).slice(0,n));});   // one turn of the profile
      for(let i=0;i<13;i++){
        const y=H*(.03+.94*i/12),r=wideAt(y),radii=[];
        for(const w of walls)for(let j=1;j<w.length;j++){const [a,b]=[w[j-1],w[j]];
          if((a[0]-y)*(b[0]-y)<=0&&Math.abs(a[0]-b[0])>1e-5)radii.push(a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]));}
        const near=Math.min(...radii.filter(x=>x>.01));
        if(!(r<near)){leaks.push(`${s.name}${brim?' to the brim,':''} at ${(y/H).toFixed(2)}: ${((r-near)*1000).toFixed(1)} mm`);break;}
      }
      tank.set(0);
    }
    for(const s of lab.bodies()){const q=lab.piece(s.name),[parent,pos,quat]=q.home;delete q.home;parent.add(q.node);q.node.position.copy(pos);q.node.quaternion.copy(quat);}
    k.scene.updateMatrixWorld(true);
    return {pieces:kits.length,overlaps,floating,tanks,leaks};
  });
  const kitA=await D(async()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen();
    const bodies=k.fx.lab.bodies(),all=bodies.length>=40 && bodies.every(s=>d.phys().has(s.name));
    k.camera.position.set(1.25,1.65,-.15);d.grab('Kit_Cold_Pot');
    await new Promise(r=>setTimeout(r,500));
    const held=d.state().holding;
    d.aimAtPoint(2.5,1.25,-.7);d.throwIt(1);
    await new Promise(r=>setTimeout(r,1800));
    k.camera.position.set(-1.35,1.65,-1.9);d.grab('Kit_Siphon_Upper');
    await new Promise(r=>setTimeout(r,500));
    const held2=d.state().holding;
    d.aimAtPoint(-1.3,0,-1.2);d.throwIt(1);
    await new Promise(r=>setTimeout(r,1500));
    return {all,held,held2,upperBroke:d.phys().entry('Kit_Siphon_Upper').broken};
  });
  await new Promise(r=>setTimeout(r,2600));
  const kitJar=await piece('Kit_Cold_Pot'),kitUpper=await piece('Kit_Siphon_Upper');
  await D(async()=>{document.querySelector('[data-kitchen-restart]').click();await new Promise(r=>setTimeout(r,800));});
  const kitBack=[await piece('Kit_Cold_Pot'),await piece('Kit_Siphon_Upper')];
  const kitC=await D(async()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug,k=d.kitchen(),wait=ms=>new Promise(r=>setTimeout(r,ms));
    k.camera.position.set(-1.35,1.65,-1.9);d.grab('Kit_Siphon_Spoon');await wait(500);
    // It lies flat, 20 cm long: aim clear of the phin's parts.
    k.camera.position.set(-.9,1.65,-1.05);d.aimAtPoint(-.3,.92,-.4);d.setDown();await wait(1500);
    const away=k.nodes.Kit_Siphon_Spoon.parent===k.scene;
    for(let i=0;i<12 && !d.state().pour;i++){
      for(let j=0;j<200 && d.state().busy;j++)await wait(50);
      if(d.state().pour)break;
      const phase=document.querySelector('li.is-now')?.textContent||'';
      d.focus();
      if(phase.startsWith('Set the ') && phase.includes(' · ')){
        const sel=document.querySelector('.kitchen__dial select');
        sel.value=phase.match(/to (\d)/)[1];sel.dispatchEvent(new Event('change'));
      }else d.use();
      await wait(300);
    }
    for(let j=0;j<200 && d.state().busy;j++)await wait(50);
    // The water is in from the start (game.js › prepare): the siphon is in order again by the time
    // its pot is in hand to serve.
    const hit=d.focus();d.use();
    for(let j=0;j<100 && d.state().holding!=='Kit_Siphon_Pot';j++)await wait(50);
    return {away,hit,holding:d.state().holding};
  });
  const kitPaddle=await piece('Kit_Siphon_Spoon');
  await D(async()=>{
    const d=document.querySelector('[data-kitchen]').kitchenDebug;
    for(let j=0;j<200 && d.state().busy;j++)await new Promise(r=>setTimeout(r,50));
    document.querySelector('[data-kitchen-again]').click();
    await new Promise(r=>setTimeout(r,800));
  });
  const kitAgain=await piece('Kit_Cold_Pot');
  await D(async()=>{
    document.querySelector('[data-kitchen-leave]').click();
    await new Promise(r=>setTimeout(r,300));
    document.querySelector('[data-method=cold]').click();
    await new Promise(r=>setTimeout(r,1500));
  });
  const kitMended=await piece('Kit_Cold_Pot');
  const kits={rest:kitRest,...kitA,jar:kitJar,upper:kitUpper,back:kitBack,...kitC,paddle:kitPaddle,again:kitAgain.broken,mended:kitMended};
  log.push('brewing kits: '+JSON.stringify(kits));
  const kitsOk=!kits.rest.overlaps.length && !kits.rest.floating.length && kits.rest.tanks===23 && !kits.rest.leaks.length && kits.all && kits.held==='Kit_Cold_Pot' && kits.held2==='Kit_Siphon_Upper' && kits.upperBroke &&
    kits.jar.broken && !kits.jar.visible && kits.upper.broken && !kits.upper.visible && kits.back.every(q=>!q.broken && q.visible && q.off<.002) &&
    kits.away && kits.holding==='Kit_Siphon_Pot' && kits.paddle.same && kits.paddle.off<.002 && kits.paddle.mode==='follow' &&
    !kits.again && !kits.mended.broken && kits.mended.visible && kits.mended.off<.002;
  const checks=[cupBroke,appleOk,setOk && handlingOk,carafeOk && spillOk && jarOk,resetOk && coffeeOk,handOk,kitsOk];
  log.push('checks: '+JSON.stringify({cupBroke,appleOk,setOk,handlingOk,carafeOk,spillOk,jarOk,resetOk,coffeeOk,handOk,kitsOk}));
  const ok=checks.every(Boolean),passed=checks.filter(Boolean).length;
  console.log(JSON.stringify({ fps, log, end: { ok, passed, total: checks.length }, errors }, null, 1));
} finally {
  await b.close();
}

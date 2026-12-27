/* ==========================================================================
   BLACK COFFEE BREW · THE WORLD ROUND THE KITCHEN
   What lives in the café besides the customers (customers.js):
     the cast    people with a name: Beto in the storeroom, Don Anselmo at the
                 door on the first day, the envoy who comes with the third café,
     the films   the camera taken from the player for a moment: the café seen
                 from the sea with its sign, the envoy walking in,
     the photos  a still of each face, taken once from the 3D model, for the
                 talks (dialogue.js),
     the TV      programmes, and now and then a word from the rival,
     the mess    what the closed years left in the room (`Cafe_Mess_*` of
                 models/cafe.glb): the player clears it away, and the room
                 gets its light back.
   It keeps nothing: cafe.js says what has been cleared and who is hired.
   ========================================================================== */
import * as THREE from 'three';
import { createShore } from './shore.js';
import { loadPeople, makePerson, pose, snap, LOOKS } from './people.js';
import { follow } from './customers.js';

const DYNAMIC_LAYER = 1;
const TV = { w: 480, h: 270, each: 14, ad: 10, after: 3 };                     // s for a programme, for the ad; programmes between ads
const DIM = 0.2;              // the room's light with all the mess still there (1 once cleared)

const ease = (u) => u * u * (3 - 2 * u);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createWorld(k, { t, customers, root, restore }) {
  const scene = k.scene, camera = k.camera;
  const group = new THREE.Group();
  group.name = 'Cafe_Cast';
  scene.add(group);
  scene.updateMatrixWorld(true);
  const at = (name, fallback) => {
    const o = scene.getObjectByName(name);
    return o ? o.getWorldPosition(v3(0, 0, 0)) : fallback;
  };
  const door = at('anc_door_main', v3(1.1, 0, 10.6));

  let model = null;
  const ready = loadPeople().then((m) => { model = m; }).catch(() => {});

  /* ---- The cast ---------------------------------------------------------- */
  const people = new Map();
  const betoNode = scene.getObjectByName('anc_beto');
  const betoAt = betoNode ? betoNode.getWorldPosition(v3(0, 0, 0)) : v3(3.55, 0, 0.5);
  const betoYaw = betoNode?.userData.face ? Math.atan2(betoNode.userData.face[0], -betoNode.userData.face[1]) : Math.PI;
  function cast(id, look, x, z, yaw = 0) {
    drop(id);
    const p = makePerson(model, look);
    Object.assign(p, { id, x, z, yaw, home: yaw, state: 'stand', seat: null, face: 'calm' });
    group.add(p.holder);
    people.set(id, p);
    return p;
  }
  function drop(id) {
    const p = people.get(id);
    if (!p) return;
    if (p.seat) customers.free(p.seat.name);
    group.remove(p.holder);
    people.delete(id);
  }
  const turn = (p, want, dt, rate = 6) => { p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * rate); };
  function runCast(dt) {
    const eye = camera.position;
    for (const p of people.values()) {
      let moving = false;
      if (p.state === 'walk') { moving = !follow(p, dt, p.speed ?? 1.15); if (!moving) { p.state = p.seat ? 'sit' : 'stand'; p.then?.(); p.then = null; } }
      else if (p.state === 'sit') { p.sit = Math.min(1, p.sit + dt * 2.2); turn(p, p.seat.yaw, dt, 8); }
      else {
        p.sit = Math.max(0, p.sit - dt * 2.5);
        // Whoever can be talked to looks at the player who comes near.
        const near = p.talks && !film && Math.hypot(eye.x - p.x, eye.z - p.z) < 2.6;
        turn(p, near || p.speaks ? Math.atan2(eye.x - p.x, eye.z - p.z) : p.home, dt, 4);
      }
      pose(p, dt, { moving, seat: p.seat?.top ?? 0.49, talk: Boolean(p.speaks) });
      p.holder.position.set(p.x, 0, p.z);
      p.holder.rotation.y = p.yaw;
    }
  }
  const walkTo = (p, to, then) => { const r = customers.routes(); p.path = r ? r.path([p.x, p.z], to) : [to]; p.state = 'walk'; p.then = then; };
  const headOf = (p) => v3(p.x, (p.sit > 0.5 && p.seat ? p.seat.top + 0.62 : 1.56 * (p.holder.scale.y || 1)), p.z);

  /* ---- Who is back ------------------------------------------------------- */
  // The café's people come back one by one (cafe.js): Beto to the storeroom, Tomás to the tables.
  // Tomás leaves his bicycle by the door.
  const bike = new THREE.Group();
  {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6 }), red = new THREE.MeshStandardMaterial({ color: 0xb4431f, roughness: 0.5 });
    const bar = (a, b, mat = red, r = 0.016) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); bike.add(m); };
    for (const x of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.022, 8, 28), dark); w.position.set(x, 0.35, 0); bike.add(w); }
    const seat = v3(-0.2, 0.86, 0), head = v3(0.36, 0.86, 0), crank = v3(-0.04, 0.33, 0);
    bar(v3(-0.52, 0.35, 0), seat); bar(seat, head); bar(seat, crank); bar(crank, head); bar(v3(-0.52, 0.35, 0), crank); bar(head, v3(0.52, 0.35, 0)); bar(head, v3(0.36, 1.0, 0), dark); bar(v3(0.36, 1.0, -0.22), v3(0.36, 1.0, 0.22), dark);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.12), dark); saddle.position.set(-0.22, 0.9, 0); bike.add(saddle);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), new THREE.MeshStandardMaterial({ color: 0xd9541e, roughness: 0.7 })); box.position.set(-0.5, 0.9, 0); bike.add(box);
    bike.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    bike.position.set(door.x + 2.3, 0, door.z + 0.9); bike.rotation.set(0, 0.5, -0.13);
    bike.name = 'Cafe_Bicycle'; bike.visible = false;
    group.add(bike);
  }
  const back = { beto: false, tomas: false };
  function runBack(who) {
    for (const id of ['beto', 'tomas']) back[id] = Boolean(who[id]);
    customers.back?.(back.tomas);
    bike.visible = back.tomas || arriving === 'tomas';
    if (film) return;
    if (back.beto && !people.has('beto')) cast('beto', LOOKS.beto, betoAt.x, betoAt.z, betoYaw).talks = true;
    else if (!back.beto && people.has('beto')) drop('beto');
  }
  let arriving = '';

  /* ---- The regulars ------------------------------------------------------ */
  // Don Lucho takes a stool at the bar; Doña Carmen a table by the wall, once the room is half
  // cleared. They sit as long as the café is open, and can be talked to (cafe.js › talkTo).
  const REGULARS = [{ id: 'lucho', want: /Stool/, from: 0 }, { id: 'carmen', want: /T2/, from: 4 }, { id: 'anselmo', want: /T4/, from: 7 }];
  let seating = 0;
  function runRegulars(dt, on, tidied) {
    if ((seating -= dt) > 0) return;
    seating = 2;
    for (const r of REGULARS) {
      const here = people.get(r.id);
      if (!on || tidied < r.from) { if (here) drop(r.id); continue; }
      if (here) continue;
      const free = customers.seats().filter((s) => !s.taken && r.want.test(s.name) && !customers.seat(s.name)?.covered);
      const pick = free[free.length - 1];
      if (!pick || !customers.take(pick.name)) continue;
      const seat = customers.seat(pick.name);
      const p = cast(r.id, LOOKS[r.id], seat.x, seat.z, seat.yaw);
      Object.assign(p, { seat, state: 'sit', sit: 1, talks: true });
    }
  }

  /* ---- The photos -------------------------------------------------------- */
  const photo = (who, face, guise) => (model ? snap(model, who, face, guise) : '');

  /* ---- The films --------------------------------------------------------- */
  const veil = document.createElement('div');
  veil.className = 'film';
  veil.hidden = true;
  veil.innerHTML = '<div class="film__bar"></div><p class="film__caption" data-film-caption></p><div class="film__bar film__bar--low"><span data-film-skip></span></div><div class="film__fade" data-film-fade></div>';
  root.append(veil);
  const captionEl = veil.querySelector('[data-film-caption]'), fadeEl = veil.querySelector('[data-film-fade]'), skipEl = veil.querySelector('[data-film-skip]');
  let film = null;            // { pos, look, run(dt) } while the camera is not the player's
  // The sign stands outside, in the part of the café that may come in later (render.js › loadLater).
  let sign = [];
  const findSign = () => { if (!sign.length) sign = ['Cafe_ForSale', 'Cafe_ForSale_Board'].map((n) => scene.getObjectByName(n)).filter(Boolean); return sign; };
  function forSale(on) {
    findSign();
    for (const o of sign) o.visible = on;
    const board = sign.find((o) => o.name === 'Cafe_ForSale_Board');
    if (!on || !board || board.userData.painted) return;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#a8321e'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#f3ead9'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 228);
    g.fillStyle = '#f3ead9'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = t('FOR SALE');
    let size = 120;
    do { size -= 6; g.font = `800 ${size}px sans-serif`; } while (g.measureText(text).width > 440 && size > 30);
    g.fillText(text, 256, 132);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = false;
    map.wrapS = THREE.RepeatWrapping; map.repeat.x = -1;      // the board is read from the sea side
    board.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }); });
    board.userData.painted = true;
  }
  forSale(false);

  const wait = (secs) => new Promise((done) => { timers.push({ left: secs, done }); });
  const timers = [];
  // The camera flies from where it is to `pos`, looking at `look()`; resolves when there. A key or a click cuts it short.
  function fly(pos, look, secs) {
    const from = camera.position.clone();
    return new Promise((done) => {
      let u = 0;
      film.skip = () => { u = 1; };
      film.run = (dt) => {
        u = Math.min(1, u + dt / secs);
        camera.position.lerpVectors(from, pos, ease(u));
        camera.lookAt(look(u));
        if (u >= 1) { film.run = () => camera.lookAt(look(1)); film.skip = null; done(); }
      };
    });
  }
  const fade = async (to, secs = 0.5) => { fadeEl.style.transitionDuration = `${secs}s`; fadeEl.style.opacity = String(to); await wait(secs); };
  const onKey = (e) => { if (film?.skip && (e.type === 'pointerdown' || ['Enter', 'Space', 'Escape'].includes(e.code))) film.skip(); };
  function begin(caption = '') {
    film = { back: camera.position.clone(), run: null, skip: null };
    veil.hidden = false;
    root.classList.add('is-film');
    captionEl.textContent = caption;
    skipEl.textContent = matchMedia('(pointer: coarse)').matches ? t('Tap: skip') : t('Enter: skip');
    document.exitPointerLock?.();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onKey);
  }
  function end() {
    camera.position.copy(film.back);
    film = null;
    veil.hidden = true;
    root.classList.remove('is-film');
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onKey);
    fadeEl.style.opacity = '0';
    restore?.();
  }

  async function arrive(talk, id, look, caption) {
    begin(caption);
    arriving = id;
    if (id === 'tomas') bike.visible = true;
    drop(id);
    const e = cast(`${id}:in`, look, door.x, door.z + 2.6, Math.PI);
    const head = () => headOf(e);
    await fly(v3(door.x - 2.2, 1.7, door.z - 4.4), head, 1.6);
    await new Promise((done) => { film.run = () => camera.lookAt(head()); walkTo(e, [door.x, door.z - 1.6], done); });
    captionEl.textContent = '';
    e.speaks = true;
    await fly(v3(e.x - 0.5, 1.55, e.z - 1.5), head, 1.4);
    await talk();
    await fade(1);
    drop(`${id}:in`);
    arriving = '';
    end();
  }

  const FILMS = {
    // The first day: the café from the sea side, its sign, and the man who is selling it at the door.
    async opening(talk) {
      begin(t('A café on the cliff, above the sea. It has seen better years.'));
      customers.hush(true);         // nobody comes to a café that is for sale
      forSale(true);
      const a = cast('anselmo', LOOKS.anselmo, door.x, door.z - 1.3, 0);
      a.speaks = true;
      const board = sign.length ? new THREE.Box3().setFromObject(sign[0]).getCenter(v3(0, 0, 0)) : v3(door.x, 2.2, door.z);
      camera.position.set(door.x + 16, 10.5, door.z + 30);
      const face = headOf(a);
      await fly(v3(board.x + 1.2, 1.9, board.z + 5.2), (u) => v3(0, 0, 0).lerpVectors(v3(door.x, 2.6, door.z), board, ease(Math.min(1, u * 1.4))), 9);
      await wait(1.6);
      captionEl.textContent = '';
      await fly(v3(door.x + 0.5, 1.58, door.z + 1.25), (u) => v3(0, 0, 0).lerpVectors(board, face, ease(u)), 3.2);
      await talk();
      await fade(1);
      forSale(false);
      customers.hush(false);
      drop('anselmo');
      end();
    },
    // Somebody who worked here comes back: in at the door, a word, and they are part of the café.
    tomas: (talk) => arrive(talk, 'tomas', LOOKS.tomas, t('Somebody has stopped outside.')),
    beto: (talk) => arrive(talk, 'beto', LOOKS.beto, t('Somebody is at the door.')),
    rosa: (talk) => arrive(talk, 'rosa', LOOKS.rosa, t('Somebody is at the door.')),
    // The window is opened for the first time: out over the park, to the plant on the shore.
    async window(talk) {
      begin('');
      const from = v3(win.at.x + 2.2, 1.62, win.at.z), out = v3(win.at.x - 1, 1.7, win.at.z);
      await fly(from, () => out, 1.2);
      setWindow(true);
      await wait(1.9);
      captionEl.textContent = t('The shutters had not been opened in years.');
      const high = v3(win.at.x - 60, 26, win.at.z + 24);
      await fly(high, (u) => v3(0, 0, 0).lerpVectors(out, shore.tower, ease(u)), 6.5);
      captionEl.textContent = t('That plant was not there when the café opened. The water was another colour too.');
      await wait(4.5);
      captionEl.textContent = '';
      await talk();
      await fade(1);
      end();
    },
    // The third café: a man in a suit comes in, sits down and asks for the owner.
    async envoy(talk) {
      begin('');
      const seats = customers.seats().filter((s) => !s.taken);
      const pick = seats.find((s) => /T4/.test(s.name)) ?? seats.find((s) => !/Stool|Sofa/.test(s.name)) ?? seats[0];
      const e = cast('envoy', LOOKS.envoy, door.x, door.z + 2.4, Math.PI);
      const seat = pick && customers.take(pick.name) ? customers.seat(pick.name) : null;
      const head = () => headOf(e);
      await fly(v3(door.x - 2.6, 1.75, door.z - 4.6), () => v3(door.x, 1.5, door.z), 1.6);
      captionEl.textContent = t('Somebody is at the door.');
      await new Promise((done) => {
        film.run = () => camera.lookAt(head());
        if (seat) { e.seat = seat; walkTo(e, [seat.x, seat.z], done); } else walkTo(e, [door.x, door.z - 2], done);
      });
      await wait(1.2);
      captionEl.textContent = '';
      e.speaks = true;
      const front = seat ? v3(seat.x + seat.fx * 1.25 + seat.fz * 0.35, 1.22, seat.z + seat.fz * 1.25 - seat.fx * 0.35) : v3(e.x, 1.5, e.z + 1.4);
      await fly(front, head, 1.8);
      await talk();
      e.speaks = false;
      if (e.seat) { customers.free(e.seat.name); e.seat = null; }
      e.state = 'stand';
      await wait(0.7);
      film.run = () => camera.lookAt(head());
      await new Promise((done) => walkTo(e, [door.x, door.z + 2.6], done));
      await fade(1);
      drop('envoy');
      end();
    },
  };
  let queue = Promise.resolve();
  // One film at a time; `talk` returns a promise that ends with what is said in it.
  const play = (name, talk) => (queue = queue.then(() => ready).then(() => k.loadLater?.()).then(() => (model && FILMS[name] ? FILMS[name](talk) : talk())).catch(() => { customers.hush(false); if (film) end(); }));

  /* ---- The television ---------------------------------------------------- */
  const tv = { canvas: document.createElement('canvas'), at: 0, show: 0, shown: -1, ad: false, since: 0, tick: 0, rival: '', onAd: null, face: null };
  tv.canvas.width = TV.w; tv.canvas.height = TV.h;
  const pen = tv.canvas.getContext('2d');
  const tvMap = new THREE.CanvasTexture(tv.canvas);
  tvMap.colorSpace = THREE.SRGBColorSpace;
  const screen = scene.getObjectByName('Cafe_TV_Screen');
  if (screen) {
    const b = new THREE.Box3().setFromObject(screen), size = b.getSize(v3(0, 0, 0)), mid = b.getCenter(v3(0, 0, 0));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 0.97, size.y * 0.95), new THREE.MeshBasicMaterial({ map: tvMap, toneMapped: false }));
    pane.name = 'Cafe_TV_Picture';
    pane.position.set(mid.x, mid.y, b.max.z + 0.004);         // the back wall looks into the room (+z)
    pane.layers.set(DYNAMIC_LAYER);
    pane.raycast = () => {};
    scene.add(pane);
  }
  const words = (text, x, y, size, color = '#f3ead9', align = 'left', weight = 700, max = TV.w - 40) => {
    pen.fillStyle = color; pen.textAlign = align; pen.textBaseline = 'middle';
    let s = size;
    do { pen.font = `${weight} ${s}px sans-serif`; s -= 2; } while (pen.measureText(text).width > max && s > 10);
    pen.fillText(text, x, y);
  };
  const SHOWS = [
    (u) => {    // the weather
      const g = pen.createLinearGradient(0, 0, 0, TV.h);
      g.addColorStop(0, '#3f7fc4'); g.addColorStop(1, '#bfe0f2');
      pen.fillStyle = g; pen.fillRect(0, 0, TV.w, TV.h);
      pen.fillStyle = '#ffd766'; pen.beginPath(); pen.arc(380, 84, 40 + Math.sin(u * 3) * 3, 0, 7); pen.fill();
      pen.fillStyle = '#ffffffd0';
      for (const [x, y, r] of [[90, 70, 26], [120, 62, 32], [156, 72, 24]]) { pen.beginPath(); pen.arc(x + (u * 14) % 60, y, r, 0, 7); pen.fill(); }
      words(t('The weather'), 24, 150, 30, '#10243a');
      [['Lima', 24], ['Cusco', 17], ['Arequipa', 21]].forEach(([city, deg], i) => words(`${city}  ${deg}°`, 24 + i * 150, 205, 24, '#10243a', 'left', 600, 140));
    },
    (u) => {    // a match
      pen.fillStyle = '#2f7d3a'; pen.fillRect(0, 0, TV.w, TV.h);
      pen.strokeStyle = '#e8f3e4'; pen.lineWidth = 3;
      pen.strokeRect(20, 50, TV.w - 40, TV.h - 70);
      pen.beginPath(); pen.moveTo(TV.w / 2, 50); pen.lineTo(TV.w / 2, TV.h - 20); pen.stroke();
      pen.beginPath(); pen.arc(TV.w / 2, 150, 36, 0, 7); pen.stroke();
      pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(240 + Math.sin(u * 0.9) * 170, 150 + Math.sin(u * 1.7) * 60, 6, 0, 7); pen.fill();
      for (let i = 0; i < 8; i += 1) { pen.fillStyle = i % 2 ? '#c8302a' : '#e9e4d6'; pen.beginPath(); pen.arc(80 + i * 46 + Math.sin(u * 0.7 + i) * 18, 90 + (i * 53) % 130 + Math.cos(u * 0.6 + i * 2) * 14, 7, 0, 7); pen.fill(); }
      pen.fillStyle = '#10161cd0'; pen.fillRect(20, 10, 190, 32);
      words(`LIM 2 · 1 CUS   ${67 + Math.floor(u / 6)}'`, 30, 27, 18, '#f3ead9', 'left', 700, 170);
      pen.fillStyle = '#c8302a'; pen.fillRect(TV.w - 96, 10, 76, 32);
      words(t('LIVE'), TV.w - 58, 27, 17, '#fff', 'center', 800, 66);
    },
    (u) => {    // the news
      pen.fillStyle = '#16324a'; pen.fillRect(0, 0, TV.w, TV.h);
      pen.fillStyle = '#24506f'; pen.fillRect(0, 0, TV.w, 150);
      pen.fillStyle = '#d9b48a'; pen.beginPath(); pen.arc(130, 92, 30, 0, 7); pen.fill();
      pen.fillStyle = '#2b2f3a'; pen.beginPath(); pen.ellipse(130, 168, 62, 52, 0, Math.PI, 0); pen.fill();
      pen.fillStyle = '#0f2233'; pen.fillRect(240, 40, 200, 90);
      words(t('The news'), 340, 85, 26, '#f3ead9', 'center', 800, 180);
      pen.fillStyle = '#c8302a'; pen.fillRect(0, 196, TV.w, 44);
      const line = t('Coffee prices rise again this month. Small cafés say they cannot keep up.');
      pen.font = '700 22px sans-serif';
      const w = pen.measureText(line).width + TV.w;
      pen.fillStyle = '#fff'; pen.textAlign = 'left'; pen.textBaseline = 'middle';
      pen.fillText(line, TV.w - (u * 70) % w, 218);
    },
  ];
  function drawAd(u) {
    pen.fillStyle = '#12090a'; pen.fillRect(0, 0, TV.w, TV.h);
    const g = pen.createRadialGradient(110, 120, 10, 110, 120, 260);
    g.addColorStop(0, '#7a1512'); g.addColorStop(1, '#12090a');
    pen.fillStyle = g; pen.fillRect(0, 0, TV.w, TV.h);
    if (tv.face?.complete && tv.face.naturalWidth) pen.drawImage(tv.face, 22, 26, 150, 180);
    words(tv.rival, 196, 62, 40, '#f3ead9', 'left', 800, 262);
    words(t('A word from our founder, Hugo Brandt'), 196, 104, 17, '#e9c9a0', 'left', 600, 262);
    const lines = [t('Why pay more for a coffee?'), t('Cheaper. Faster. On every corner.'), t('Soon, the only coffee you will need.')];
    words(lines[Math.min(lines.length - 1, Math.floor(u / (TV.ad / lines.length)))], 196, 160, 24, '#fff', 'left', 700, 262);
    pen.fillStyle = '#c8302a'; pen.fillRect(0, TV.h - 34, TV.w * Math.min(1, u / TV.ad), 34);
  }
  function runTv(dt) {
    if (!screen) return;
    tv.at += dt; tv.since += dt; tv.tick -= dt;
    if (tv.ad && tv.since >= TV.ad) { tv.ad = false; tv.since = 0; tv.onAd?.(); }
    else if (!tv.ad && tv.since >= TV.each) {
      tv.since = 0; tv.show += 1;
      if (tv.show % TV.after === 0 && tv.rival) {
        tv.ad = true;
        if (!tv.face) { const url = photo('brandt', 'calm'); if (url) { tv.face = new Image(); tv.face.src = url; } }
      }
    }
    if (tv.tick > 0) return;
    tv.tick = 0.12;
    if (tv.ad) drawAd(tv.since); else SHOWS[tv.show % SHOWS.length](tv.at);
    tvMap.needsUpdate = true;
  }

  /* ---- The shuttered window, and what it looks out on --------------------- */
  // Two leaves hinged at the sides and a board behind them (tools/blender/cafe_build.py). Open,
  // the leaves lie back against the wall and the board is gone: the shore, and the rival's plant.
  const shore = createShore(k);
  const win = { leaves: [], back: scene.getObjectByName('Cafe_Window_Back'), open: false, u: 0, at: null };
  for (const n of [0, 1]) {
    const leaf = scene.getObjectByName(`Cafe_Window_Leaf_${n}`);
    if (!leaf) continue;
    const b = new THREE.Box3().setFromObject(leaf), mid = b.getCenter(v3(0, 0, 0));
    win.at = win.at ? win.at.add(mid).multiplyScalar(0.5) : mid.clone();
    // The first leaf hangs from the side nearer the sea, the second from the other.
    const hinge = new THREE.Group();
    hinge.name = `Cafe_Window_Hinge_${n}`;
    hinge.position.set(b.max.x, 0, n === 0 ? b.max.z : b.min.z);
    leaf.parent.add(hinge);
    hinge.attach(leaf);
    win.leaves.push({ hinge, turn: n === 0 ? -1 : 1 });
  }
  function setWindow(open, now = false) {
    win.open = open;
    if (now) win.u = open ? 1 : 0;
    swing();
  }
  function swing() {
    for (const l of win.leaves) l.hinge.rotation.y = l.turn * ease(win.u) * 2.9;
    if (win.back) win.back.visible = win.u < 0.02;
  }
  function runWindow(dt) {
    const to = win.open ? 1 : 0;
    if (win.u === to) return;
    win.u = to > win.u ? Math.min(1, win.u + dt / 1.6) : Math.max(0, win.u - dt / 1.6);
    swing();
  }

  /* ---- The mess ---------------------------------------------------------- */
  const mess = [];
  scene.traverse((o) => { if (/^Cafe_Mess_\d+_/.test(o.name) && !mess.some((m) => m.node === o.parent)) mess.push({ node: o, name: o.name, mid: new THREE.Box3().setFromObject(o).getCenter(v3(0, 0, 0)) }); });
  for (const m of mess) { const b = new THREE.Box3().setFromObject(m.node); m.box = { minX: b.min.x - 0.25, maxX: b.max.x + 0.25, minZ: b.min.z - 0.25, maxZ: b.max.z + 0.25 }; }
  // The room's materials and the light they have when it is clean. The baked light comes in
  // after the models (render.js), so the list is looked over again now and then.
  const lit = new Map(), walls = [];
  scene.traverse((o) => { if (o.isMesh && o.name.startsWith('Cafe_') && !/^Cafe_Mess_|LM_Store/.test(o.name)) walls.push(o); });
  let life = -1, looked = 0, shown = null;
  const dim = () => { for (const [mat, full] of lit) mat.lightMapIntensity = full * (DIM + (1 - DIM) * life); };
  function setTidy(list, dt) {
    if ((looked -= dt) <= 0) {
      looked = 1;
      let more = false;
      for (const o of walls) if (o.material?.lightMap && !lit.has(o.material)) { lit.set(o.material, o.material.lightMapIntensity); more = true; }
      if (more && life >= 0) dim();
    }
    const key = list.join();
    if (key === shown) return;
    shown = key;
    let left = 0;
    for (const m of mess) { m.node.visible = !list.includes(m.name); if (m.node.visible) left += 1; }
    life = mess.length ? 1 - left / mess.length : 1;
    dim();
    customers.cover(mess.filter((m) => m.node.visible).map((m) => m.box));      // nobody sits under a sheet
  }
  // What is in front of the eye, in reach: somebody to talk to, or something to clear away.
  function ahead(x, z, dx, dz) {
    let best = null, bestD = 2.4;
    const see = (px, pz, what) => {
      const ox = px - x, oz = pz - z, d = Math.hypot(ox, oz);
      if (d < bestD && d > 0.05 && (ox * dx + oz * dz) / d > 0.8) { bestD = d; best = what; }
    };
    for (const p of people.values()) if (p.talks) see(p.x, p.z, { talk: p.id });
    for (const m of mess) if (m.node.visible) see(m.mid.x, m.mid.z, { tidy: m.name });
    if (win.at && !win.open && win.leaves.length) see(win.at.x, win.at.z, { window: true });
    return best;
  }

  return {
    update(dt, { tidy = [], rival = '', open = true, onAd = null, sea = 1, window: opened = false, regulars = false, back: who = { beto: true, tomas: true } } = {}) {
      dt = Math.min(dt, 0.1);
      for (let i = timers.length - 1; i >= 0; i -= 1) if ((timers[i].left -= dt) <= 0) timers.splice(i, 1)[0].done();
      setTidy(open ? tidy : mess.map((m) => m.name), dt);     // free play: a clean room
      tv.rival = rival; tv.onAd = onAd;
      if (model) runBack(open ? who : { beto: true, tomas: true });      // free play: everybody is there
      if (model && !film) runRegulars(dt, open && regulars, tidy.length);
      if (model) runCast(dt);
      runTv(dt);
      if (opened && !win.open && !film) setWindow(true, true);       // opened on another day
      runWindow(dt);
      shore.update(dt, open ? sea : 0.5, rival);
      film?.run?.(dt);
    },
    filming: () => Boolean(film),
    play, photo, ahead,
    // For the tests.
    cast: () => [...people.values()].map((p) => ({ id: p.id, x: p.x, z: p.z, state: p.state })),
    mess: () => mess.map((m) => ({ name: m.name, x: m.mid.x, z: m.mid.z, there: m.node.visible })),
    life: () => life,
    skip: () => film?.skip?.(),
    tv: () => ({ ad: tv.ad, show: tv.show, screen: Boolean(screen) }),
    airAd: () => { tv.show = TV.after - 1; tv.since = TV.each; },
    loaded: () => Boolean(model),
    window: () => ({ open: win.open, u: win.u, there: win.leaves.length, x: win.at?.x, z: win.at?.z }),
    shore: () => ({ there: shore.there(), x: shore.tower.x, y: shore.tower.y, z: shore.tower.z }),
  };
}

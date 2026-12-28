/* ==========================================================================
   BLACK COFFEE BREW · main.js
   Everything that moves or reacts on the page. Each numbered block is one
   feature; you can delete a block and the rest keeps working.
   The page is fully readable without this file: it only adds motion.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  if (hasGSAP) window.gsap.registerPlugin(window.ScrollTrigger);

  /* ------------------------------------------------------------------------
     0. YOUR OWN PHOTOS
     Each drawing sits in a "slot". To use a photo instead, put the file in an
     images/ folder and uncomment the line below (keep only the slots you need).
     ------------------------------------------------------------------------ */
  // window.hallmarkSlots({ latte: 'images/iced-latte.jpg' });

  /* Small helpers */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const motionOK = () => !reduceMotion.matches;
  const t = window.I18N?.t ?? ((text) => text);       // languages (i18n/i18n.js)
  const onLanguage = (fn) => window.I18N?.onChange(fn);
  let refreshTimer = 0;
  const refreshScroll = () => {                       // re-measure pinned sections after layout changes
    if (!hasGSAP) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => window.ScrollTrigger.refresh(), 120);
  };

  /* ------------------------------------------------------------------------
     1. LOADING SCREEN
     A cup fills (CSS animation), then the screen fades out and the hero
     plays its intro. Skipped completely when reduced motion is on.
     ------------------------------------------------------------------------ */
  function initLoader(onDone) {
    const loader = $('[data-loader]');
    if (!loader || !motionOK()) { loader?.remove(); onDone(); return; }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDone();                                       // start the hero while the loader still covers it
      loader.classList.add('is-done');
      setTimeout(() => loader.remove(), 700);
    };
    // Show the cup for at least 1.4 s, at most 2.4 s.
    const minWait = Math.max(0, 1400 - performance.now());
    const ready = () => setTimeout(finish, minWait);
    if (document.readyState === 'complete') ready();
    else window.addEventListener('load', ready, { once: true });
    setTimeout(finish, 2400);
  }

  /* ------------------------------------------------------------------------
     2. NAVBAR
     Phone menu toggle, the "scrolled" look, and the active link that turns
     emerald for the section you are reading.
     ------------------------------------------------------------------------ */
  function initNav() {
    const nav = $('[data-nav]');
    const toggle = $('[data-nav-toggle]', nav);
    const links = $$('[data-nav-link]', nav);

    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = t(open ? 'Close' : 'Menu');
    };
    onLanguage(() => setOpen(nav.classList.contains('is-open')));
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    links.forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });

    // Slightly more solid bar once you scroll
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Active link: watch which section crosses the middle of the screen
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const setActive = (id) => links.forEach((a) => {
      const on = a === byId.get(id);
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    const watched = $$('main > section');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-48% 0px -50% 0px' });
    watched.forEach((s) => io.observe(s));
  }


  /* ------------------------------------------------------------------------
     2b. SMOOTH SCROLL FOR IN-PAGE LINKS
     Done here instead of CSS "scroll-behavior" so it never fights the
     pinned timeline. Instant when reduced motion is on.
     ------------------------------------------------------------------------ */
  function initAnchors() {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]:not(.skip)');
      if (!link) return;
      const id = link.getAttribute('href').slice(1);
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      const offset = id === 'top' ? 0 : $('[data-nav]').offsetHeight;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: motionOK() ? 'smooth' : 'auto' });
      history.pushState(null, '', `#${id}`);
    });
  }

  /* ------------------------------------------------------------------------
     3. PAUSE MOTION + LOOPS
     Anything that loops (the text ring, steam, the pour) only runs while it is
     on screen and the visitor has not pressed "Pause motion".
     ------------------------------------------------------------------------ */
  function initLoops() {
    const loops = $$('[data-loop]');
    const buttons = $$('[data-motion-toggle]');
    const visible = new Set();
    let paused = false;

    const sync = () => {
      loops.forEach((el) => el.classList.toggle('is-running', visible.has(el) && !paused && motionOK()));
      buttons.forEach((b) => {
        b.setAttribute('aria-pressed', String(paused));
        b.textContent = t(paused ? 'Play motion' : 'Pause motion');
      });
      root.classList.toggle('is-paused', paused);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      sync();
    });
    loops.forEach((el) => io.observe(el));
    buttons.forEach((b) => b.addEventListener('click', () => { paused = !paused; sync(); }));
    if (reduceMotion.matches) buttons.forEach((b) => { b.hidden = true; });
    onLanguage(sync);
    sync();
  }

  /* ------------------------------------------------------------------------
     4. COFFEE-BEAN CURSOR
     Only with a real mouse, and never under reduced motion. The bean grows
     and turns emerald over links and buttons.
     ------------------------------------------------------------------------ */
  function initCursor() {
    const cursor = $('[data-cursor]');
    if (!cursor || !finePointer.matches || !motionOK()) return;
    root.classList.add('has-cursor');
    let x = 0; let y = 0; let frame = 0;
    const render = () => { cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`; frame = 0; };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      cursor.classList.add('is-visible');
      if (!frame) frame = requestAnimationFrame(render);
    }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      cursor.classList.toggle('is-hover', Boolean(e.target.closest('a, button, [role="tab"]')));
    });
    document.documentElement.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'));
  }

  /* ------------------------------------------------------------------------
     5. SCROLL SCENES (grind, pour, sip)
     Each scene is a flip-book of frames cut from Gemini videos: GRIND with
     tools/key-grind.py, POUR with tools/process-scene.py, SIP with
     tools/key-scene.py. The scene pins while you scroll and the
     scroll position picks the frame. The giant word slides, the step notes
     come and go, and SIP fades into the dark section at its end.
     Without GSAP, or with reduced motion, each scene shows one still frame.
     ------------------------------------------------------------------------ */
  function initScenes() {
    const scenes = $$('[data-scene]');
    // The giant words are sized for GRIND: a longer translation is drawn smaller to fit.
    const fitWords = () => $$('[data-scene-word]').forEach((word) => {
      const letters = word.textContent.trim().length;
      word.style.setProperty('--fit', (window.I18N?.lang ?? 'en') === 'en' ? 1 : Math.min(1, 4.6 / letters).toFixed(2));
    });
    onLanguage(fitWords);
    fitWords();
    if (!scenes.length || !hasGSAP) return;
    const gsap = window.gsap;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const cleanups = scenes.map(setupScene);
      return () => cleanups.forEach((fn) => fn());
    });

    function setupScene(scene) {
      const name = scene.dataset.scene;
      const count = Number(scene.dataset.frames);
      const canvas = $('.scene__canvas', scene);
      const word = $('[data-scene-word]', scene);
      const notes = $$('.scene__notes li', scene);
      const shift = Number(scene.dataset.shift || 18);   // how far the giant word slides (vw)
      const player = framePlayer(scene, name, count, canvas, 'contain');
      // the resting loop is off until images/seq/pour_idle/ exists: then add data-idle to the pour <section>
      const idle = name === 'pour' && 'idle' in scene.dataset ? pourIdle(scene, canvas, count) : null;
      scene.classList.add('is-playing');

      const update = (p) => {
        const frame = Math.round(p * (count - 1));        // whole frames: a cross-fade would double anything moving fast
        player.draw(frame);
        idle?.at(frame);
        if (word) word.style.transform = 'translate(calc(-50% + ' + (shift - p * shift * 2).toFixed(2) + 'vw), -50%)';
        notes.forEach((li) => li.classList.toggle('is-on', p >= Number(li.dataset.from) && p < Number(li.dataset.to)));
        if (name === 'sip') {
          // It comes in on the dark of the world map above and eases to cream around
          // the cup over the first third, so the page never flashes from dark to light;
          // then the coffee fills the screen and the dark section takes over again.
          const t = clamp01(p / 0.34);
          const lift = 1 - t * t * (3 - 2 * t);
          scene.style.setProperty('--dark', Math.max(lift, clamp01((p - 0.72) / 0.2)).toFixed(3));
          scene.style.setProperty('--copy', clamp01((p - 0.86) / 0.12).toFixed(3));
          scene.style.setProperty('--word', (1 - clamp01((p - 0.3) / 0.3)).toFixed(3));
        }
      };
      const st = window.ScrollTrigger.create({
        trigger: scene,
        start: 'top top',
        end: () => '+=' + Math.round(window.innerHeight * (name === 'sip' ? 1.5 : 2)),
        pin: true,
        scrub: 0.4,
        refreshPriority: pinOrder(scene),
        onUpdate: (self) => update(self.progress),
      });
      update(0);
      if (scene === scenes[0]) player.load();
      return () => {
        st.kill();
        player.stop();
        idle?.stop();
        scene.classList.remove('is-playing');
        ['--dark', '--copy', '--word'].forEach((v) => scene.style.removeProperty(v));
        if (word) word.style.transform = '';
        notes.forEach((li) => li.classList.remove('is-on'));
      };
    }
  }

  /* ------------------------------------------------------------------------
     5a. FRAME PLAYER (shared by the scenes and the falling beans)
     Loads a folder of Blender frames once the element gets close, and draws
     frame i on the canvas at the screen's pixel density. fit "contain" shows
     the whole frame; "cover" fills the canvas and keeps the floor in view;
     "fill" fills it from the middle.
     ------------------------------------------------------------------------ */
  function framePlayer(el, name, count, canvas, fit, onReady) {
    const ctx = canvas.getContext('2d');
    const frames = new Array(count);
    let loaded = 0;
    let loading = false;
    let current = -1;
    let wanted = 0;
    let blendPos = null;                                  // set while showing a blend of two frames
    const redraw = () => (blendPos !== null ? blend(blendPos) : draw(wanted, true));
    const src = (i) => 'images/seq/' + name + '/' + String(i + 1).padStart(4, '0') + '.webp';
    function load() {
      if (loading) return;
      loading = true;
      for (let i = 0; i < count; i += 1) {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          frames[i] = img;
          loaded += 1;
          if (loaded === count && onReady) onReady();       // every frame is in: safe to loop
          if (i === wanted || current < 0) redraw();
        };
        img.src = src(i);
      }
    }
    function draw(i, force = false) {
      wanted = i;
      blendPos = null;
      let k = i;
      while (k >= 0 && !frames[k]) k -= 1;               // nearest loaded frame before it
      if (k < 0) { k = frames.findIndex(Boolean); if (k < 0) return; }
      if (k === current && !force) return;
      current = k;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      feather(paint(frames[k], k));
    }
    // SIP starts framed on the cup (the middle 62% of the video) and grows to
    // fill the screen as the camera dives into the coffee: 0 = cup, 1 = full.
    function zoomAt(i) {
      const t = clamp01((i / (count - 1) - 0.62) / 0.28);
      return t * t * (3 - 2 * t);
    }
    function paint(img, i) {
      const fitScale = fit === 'contain' ? Math.min : Math.max;
      let s = fitScale(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      let zoom = 0;
      if (name === 'sip') {
        const near = Math.min(canvas.width / (img.naturalWidth * 0.62), canvas.height * 0.84 / img.naturalHeight);   // room for the word, and sharper
        const full = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * 1.08;
        zoom = zoomAt(i);
        s = near + (full - near) * zoom;
      }
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      const y = fit === 'cover' ? canvas.height - h : (canvas.height - h) / 2;   // cover: keep the floor
      ctx.drawImage(img, (canvas.width - w) / 2, y, w, h);
      return { x: (canvas.width - w) / 2, y, w, h, zoom };
    }
    // In the pour frames the floor shadow runs to the edge of the picture: fade
    // both sides out so no straight edge shows on the page.
    function feather(box) {
      if (name === 'sip') { soften(box); return; }
      if (name !== 'pour' && name !== 'pour_idle') return;
      const band = box.w * 0.06;
      ctx.globalCompositeOperation = 'destination-out';
      [[box.x, box.x + band], [box.x + box.w, box.x + box.w - band]].forEach(([from, to]) => {
        const g = ctx.createLinearGradient(from, 0, to, 0);
        g.addColorStop(0, 'black');                       // only the alpha matters here
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fillRect(Math.min(from, to), 0, band, canvas.height);
      });
      ctx.globalCompositeOperation = 'source-over';
    }
    // SIP: steam, saucer and shadow reach the edges of the video. Wherever such
    // an edge falls inside the screen, fade it; the fade goes as the cup fills it.
    function soften(box) {
      const strength = 1 - box.zoom;
      if (strength <= 0.01) return;
      const bx = box.w * 0.05;
      const by = box.h * 0.09;
      ctx.globalCompositeOperation = 'destination-out';
      const o = 2;                                       // overshoot, or the edge's own pixel row survives
      [
        [box.x, 0, box.x + bx, 0, box.x - o, 0, bx + o, canvas.height],
        [box.x + box.w, 0, box.x + box.w - bx, 0, box.x + box.w - bx, 0, bx + o, canvas.height],
        [0, box.y, 0, box.y + by, 0, box.y - o, canvas.width, by + o],
        [0, box.y + box.h, 0, box.y + box.h - by, 0, box.y + box.h - by, canvas.width, by + o],
      ].forEach(([x0, y0, x1, y1, x, y, w, h]) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, 'rgba(0, 0, 0, ' + strength.toFixed(3) + ')');   // only the alpha matters here
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
      });
      ctx.globalCompositeOperation = 'source-over';
    }
    // Draw a position between two frames (p = 12.4 is 60% frame 12, 40% frame 13),
    // wrapping at the end, for smooth motion at the screen's own frame rate. The
    // two frames are summed ("lighter"), weighted 1 - t and t: an exact blend,
    // so see-through glass and soft shadows do not flicker.
    function blend(p) {
      const a = Math.floor(p) % count;
      const b = (a + 1) % count;
      const t = p - Math.floor(p);
      if (!frames[a] || !frames[b]) { draw(a); blendPos = p; return; }
      wanted = a;
      blendPos = p;
      current = -1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1 - t;
      paint(frames[a], a);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = t;
      const box = paint(frames[b], b);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      feather(box);
    }
    function size() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      current = -1;
      redraw();
    }
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); near.disconnect(); } }, { rootMargin: '150% 0px' });
    near.observe(el);
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    return { draw, blend, load, stop: () => { ro.disconnect(); near.disconnect(); } };
  }

  /* ------------------------------------------------------------------------
     5c. THE WORLD IN BEANS (Facts)
     Roasted beans pour down and land where the continents are, until they
     make a map of the world (a Gemini video, upscaled and cut by
     tools/clip-frames.py into images/seq/world). The map fills the screen:
     the pour starts as it scrolls in, the map holds for one screen of scroll
     while the rest falls, and it is complete when it lets go. The title and
     the four numbers sit on it. With reduced motion, the still stays.
     ------------------------------------------------------------------------ */
  function initFall() {
    const card = $('[data-fall]');
    if (!card || !hasGSAP) return;
    const mm = window.gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const count = Number(card.dataset.frames);
      const player = framePlayer(card, card.dataset.fall, count, $('.fall__canvas', card), 'fill');
      card.classList.add('is-playing');
      // pinned too: measured in page order, after the sections above and before SIP below
      const hold = window.ScrollTrigger.create({
        trigger: card,
        start: 'top top',
        end: '+=100%',
        pin: true,
        refreshPriority: pinOrder(card),
      });
      const st = window.ScrollTrigger.create({
        trigger: card,
        start: 'top 75%',
        end: () => hold.end,
        scrub: 0.5,
        refreshPriority: pinOrder(card),
        onUpdate: (self) => player.draw(Math.round(self.progress * (count - 1))),
      });
      player.draw(0);
      return () => { st.kill(); hold.kill(); player.stop(); card.classList.remove('is-playing'); };
    });
  }

  /* ------------------------------------------------------------------------
     5d. SEAMLESS TIME LOOPS (shared)
     Plays a folder of Blender frames round and round on a canvas. It loads
     only when its element comes on screen, starts once every frame is in,
     stops off screen and with "Pause motion", and never runs with reduced
     motion. "smooth" cross-fades neighbouring frames: right for slow motion,
     wrong for falling drops (they would double).
     ------------------------------------------------------------------------ */
  function timeLoop({ host, canvas, name, count, fps, fit, smooth = false, wanted = () => true, onReady, onStop }) {
    let player = null;
    let ready = false;
    let visible = false;
    let raf = 0;
    let last = 0;
    let pos = 0;
    const show = () => (smooth ? player.blend(pos) : player.draw(Math.floor(pos) % count));
    const tick = (now) => {
      raf = 0;
      if (!ready || !visible || !motionOK() || root.classList.contains('is-paused') || !wanted()) { last = 0; return; }
      if (last) pos = (pos + ((now - last) / 1000) * fps) % count;
      last = now;
      show();
      raf = requestAnimationFrame(tick);
    };
    const play = () => { if (!raf && ready) raf = requestAnimationFrame(tick); };
    const load = () => {
      if (player || !motionOK()) return;
      // Whatever is on screen stays until every frame has arrived, then the loop takes over
      player = framePlayer(host, name, count, canvas, fit, () => {
        ready = true;
        show();
        if (onReady) onReady();
        play();
      });
      player.load();
    };
    const halt = () => {
      if (player) player.stop();
      player = null;
      ready = false;
      if (onStop) onStop();
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) { load(); play(); }
    }, { rootMargin: '10% 0px' });
    io.observe(host);
    // resume after "Pause motion" is switched off
    const mo = new MutationObserver(play);
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    const onPreference = () => {
      if (!motionOK()) halt();
      else if (visible) { load(); play(); }
    };
    reduceMotion.addEventListener('change', onPreference);
    return {
      load,
      play,
      seek: (i) => { pos = i; last = 0; if (ready) show(); },
      stop: () => { io.disconnect(); mo.disconnect(); reduceMotion.removeEventListener('change', onPreference); halt(); },
    };
  }

  /* THE ICED LATTE LOOP (Benefits): 72 frames from Blender (scene "latte"):
     the espresso swirls into the milk, the ice bobs, drops run down the glass.
     Same camera as the still, so the callouts stay on target. If the slot
     holds your own photo (hallmarkSlots), the loop stands down. */
  function initLatteLoop() {
    const canvas = $('[data-latte-loop]');
    const slot = canvas && canvas.parentElement;
    if (!canvas || !$('img.latte', slot)) return;
    timeLoop({
      host: slot,
      canvas,
      name: canvas.dataset.latteLoop,
      count: Number(canvas.dataset.frames),
      fps: 12,                                          // 72 frames = 6 seconds
      fit: 'cover',
      smooth: true,
      wanted: () => Boolean($('img.latte', slot)),
      onReady: () => slot.classList.add('is-playing'),
      onStop: () => slot.classList.remove('is-playing'),
    });
  }

  /* THE BREW METHOD LOOPS: a method's still can have a matching loop
     (images/seq/loop_<name>/), filmed with the same camera. Off until the
     frames exist: add data-frames="48" to that method's .render to turn it on.
     The canvas is made here, so tools/place-callouts.mjs can keep rewriting the
     HTML blocks. Only the tab you are looking at loads and plays. */
  function initBrewLoops() {
    $$('.method .render[data-frames]').forEach((render) => {
      const img = $('.render__img', render);
      const name = img && /renders\/([a-z0-9-]+)\.webp$/.exec(img.getAttribute('src'))?.[1];
      if (!name) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'render__canvas';
      canvas.setAttribute('aria-hidden', 'true');
      img.after(canvas);                                // under the callout lines
      timeLoop({
        host: render,
        canvas,
        name: 'loop_' + name,
        count: Number(render.dataset.frames),
        fps: 24,
        fit: 'contain',
        onReady: () => render.classList.add('is-looping'),
        onStop: () => render.classList.remove('is-looping'),
      });
    });
  }

  /* THE POUR SCENE STAYS ALIVE: once the kettle is back on the table, a 48-frame
     loop (last drops, rippling coffee, steam) takes over from the scroll frames.
     Loop frame 48 matches scroll frame 120, so the hand-over has no jump. */
  function pourIdle(scene, canvas, frames) {
    const count = 48;
    const rest = frames - 5;                            // from here on the kettle no longer moves
    const extra = document.createElement('canvas');
    extra.className = 'scene__canvas scene__canvas--idle';
    extra.setAttribute('aria-hidden', 'true');
    canvas.after(extra);
    let on = false;
    let ready = false;
    const sync = () => scene.classList.toggle('is-idle', on && ready);
    const loop = timeLoop({
      host: scene,
      canvas: extra,
      name: 'pour_idle',
      count,
      fps: 24,
      fit: 'contain',
      wanted: () => on,
      onReady: () => { ready = true; sync(); },
      onStop: () => { ready = false; sync(); },
    });
    return {
      at(i) {                                           // i = the scroll frame now showing
        const next = i >= rest;
        if (next === on) return;
        on = next;
        if (on) { loop.seek((((i - frames) % count) + count) % count); loop.play(); }
        sync();
      },
      stop() { loop.stop(); extra.remove(); scene.classList.remove('is-idle'); },
    };
  }

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  /* Pinned sections must be measured top to bottom: higher = measured first */
  const pinOrder = (el) => -$$('[data-scene], [data-journey], [data-fall]').indexOf(el);

  function heroIntro() {
    if (!hasGSAP || !motionOK()) return;
    const copy = $('[data-scene="grind"] [data-scene-copy]');
    if (copy) window.gsap.from(copy.children, { y: 28, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.12 });
    const word = $('[data-scene="grind"] [data-scene-word]');
    if (word) window.gsap.from(word, { opacity: 0, duration: 1.2, ease: 'power2.out' });
  }

  /* ------------------------------------------------------------------------
     6. ANNOTATION CALLOUTS
     The thin lines "draw" themselves with a stroke-dashoffset animation,
     then the square ends and the labels fade in.
     ------------------------------------------------------------------------ */
  const prepared = new WeakSet();
  function prepareAnnot(annot) {
    if (!annot || !motionOK()) return false;
    const svg = $('.annot__lines', annot);
    const box = svg?.getBoundingClientRect();
    if (!box || box.width === 0) return false;        // hidden on this screen size
    const scale = box.width / svg.viewBox.baseVal.width;
    $$('.annot__path', annot).forEach((p) => {
      const len = Math.ceil(p.getTotalLength() * scale * 1.8) + 2;   // room for lines a 3D scene re-routes
      p.style.strokeDasharray = `${len} ${len}`;
      p.style.strokeDashoffset = `${len}`;
      p.dataset.len = len;
    });
    $$('.annot__dot, .annot__label', annot).forEach((el) => { el.style.opacity = '0'; });
    prepared.add(annot);
    return true;
  }

  function drawAnnot(annot, delay = 0) {
    if (!annot || !prepared.has(annot)) return;
    const paths = $$('.annot__path', annot);
    const ease = 'cubic-bezier(0.65, 0, 0.35, 1)';
    paths.forEach((p, i) => {
      const anim = p.animate([{ strokeDashoffset: p.dataset.len }, { strokeDashoffset: 0 }],
        { duration: 900, delay: delay * 1000 + i * 240, easing: ease, fill: 'forwards' });
      anim.onfinish = () => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; anim.cancel(); };
    });
    const after = delay * 1000 + paths.length * 240 + 500;
    $$('.annot__dot', annot).forEach((d) => d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: after, fill: 'forwards' }).onfinish = () => { d.style.opacity = ''; });
    $$('.annot__label', annot).forEach((l, i) => l.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }],
      { duration: 500, delay: after + i * 120, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }).onfinish = () => { l.style.opacity = ''; });
  }

  function initAnnots() {
    $$('[data-annot]').forEach(prepareAnnot);
    // Draw the benefits callouts when the latte scrolls into view (the hero draws in its intro).
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      drawAnnot(e.target, 0.2);
    }), { threshold: 0.45 });
    $$('[data-annot]').forEach((a) => io.observe(a));
  }

  /* ------------------------------------------------------------------------
     7. REVEAL ON SCROLL
     Titles and cards fade up as they arrive, staggered with the --i value.
     ------------------------------------------------------------------------ */
  function initReveal() {
    const items = $$('[data-reveal]');
    if (!motionOK()) { items.forEach((el) => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add('is-in');
      // Once revealed, hand the element back to its own hover transitions.
      e.target.addEventListener('transitionend', () => e.target.removeAttribute('data-reveal'), { once: true });
    }), { rootMargin: '0px 0px -10% 0px' });
    items.forEach((el) => io.observe(el));
  }

  /* ------------------------------------------------------------------------
     9. BREW METHOD TABS
     Arrow keys, Home and End move between tabs. Switching crossfades and
     slides the panel, then the steps appear one by one.
     ------------------------------------------------------------------------ */
  function revealPanelParts(panel) {
    if (!hasGSAP || !motionOK()) return;
    const gsap = window.gsap;
    gsap.fromTo($$('.steps li', panel), { opacity: 0, x: 18 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out', stagger: 0.09, delay: 0.12, clearProps: 'opacity,transform' });
    gsap.from($('.grind__fill', panel), { scaleX: 0, duration: 0.9, ease: 'power3.out', delay: 0.1 });
  }

  function initTabs() {
    const tabs = $$('[data-tabs] [role="tab"]');
    if (!tabs.length) return;
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    let current = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
    panels.forEach((p, i) => { p.hidden = i !== current; });

    const select = (next, moveFocus = false) => {
      if (next === current) return;
      const from = panels[current];
      const to = panels[next];
      const dir = next > current ? 1 : -1;
      tabs.forEach((t, i) => {
        t.setAttribute('aria-selected', String(i === next));
        t.tabIndex = i === next ? 0 : -1;
      });
      if (moveFocus) tabs[next].focus();
      tabs[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      current = next;

      if (!hasGSAP || !motionOK()) {
        panels.forEach((p) => { p.hidden = p !== to; });
        return;
      }
      const gsap = window.gsap;
      gsap.killTweensOf(panels);
      panels.forEach((p) => { if (p !== from && p !== to) { p.hidden = true; gsap.set(p, { clearProps: 'all' }); } });
      gsap.to(from, {
        opacity: 0, x: -28 * dir, duration: 0.2, ease: 'power2.in',
        onComplete: () => {
          from.hidden = true;
          gsap.set(from, { clearProps: 'opacity,transform' });
          if (panels[current] !== to) return;          // the visitor already picked another tab
          to.hidden = false;
          gsap.fromTo(to, { opacity: 0, x: 36 * dir }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out', clearProps: 'opacity,transform' });
          revealPanelParts(to);
          refreshScroll();
        },
      });
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', (e) => {
        const last = tabs.length - 1;
        const map = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last };
        if (!(e.key in map)) return;
        e.preventDefault();
        select(map[e.key], true);
      });
    });

    // The first panel's steps also appear one by one when the section scrolls into view.
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      revealPanelParts(panels[current]);
    }), { threshold: 0.3 });
    io.observe($('[data-tabs]'));
  }

  /* ------------------------------------------------------------------------
     10. BEAN TO CUP (pinned horizontal timeline)
     On wide screens the section pins while the five stages slide sideways,
     and the big bean shifts from raw green to dark roast. On phones (and with
     reduced motion) the stages simply stack, each with its own bean colour.
     ------------------------------------------------------------------------ */
  function hexToRgb(hex) {
    const v = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
  }

  function initJourney() {
    const section = $('[data-journey]');
    if (!section || !hasGSAP) return;
    const gsap = window.gsap;
    const track = $('[data-journey-track]', section);
    const viewport = $('[data-journey-viewport]', section);
    const bigBean = $('[data-big-bean]', section);
    const stateLabel = $('[data-bean-state]', section);
    const bar = $('[data-journey-progress]', section);
    const stages = [...track.children];
    const css = getComputedStyle(root);
    const stops = ['--bean-raw', '--bean-dry', '--bean-cinnamon', '--bean-medium', '--bean-dark']
      .map((name) => hexToRgb(css.getPropertyValue(name).trim()));
    // The game's menu (index.html) names its own five steps.
    const states = ['Raw and green', 'Dried and pale', 'Roasting brown', 'Ground, deep brown', 'Brewed, fully roasted'];
    const own = section.dataset.states?.split('|');
    if (own) states.splice(0, states.length, ...own);
    let state = states[0];
    onLanguage(() => { stateLabel.textContent = t(state); });

    const paint = (p) => {
      const pos = p * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(pos));
      const mix = pos - i;
      const rgb = stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * mix));
      bigBean.querySelectorAll('img').forEach((img, k) => {   // crossfade the five renders
        img.style.opacity = k <= i ? 1 : k === i + 1 ? mix.toFixed(3) : 0;
      });
      bigBean.style.transform = `rotate(${(-14 + p * 28).toFixed(1)}deg)`;
      bar.style.transform = `scaleX(${p.toFixed(3)})`;
      const step = Math.round(pos);
      state = states[step];
      if (stateLabel.textContent !== t(state)) stateLabel.textContent = t(state);
      stages.forEach((s, k) => s.classList.toggle('is-current', k === step));
    };

    const mm = gsap.matchMedia();
    mm.add('(min-width: 64rem) and (prefers-reduced-motion: no-preference)', () => {
      section.classList.add('is-pinned');
      const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
      gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${distance() + window.innerHeight * 0.5}`,
          pin: true,
          refreshPriority: pinOrder(section),
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => paint(self.progress),
        },
      });
      paint(0);
      return () => {                                  // undo when the screen gets narrow again
        section.classList.remove('is-pinned');
        gsap.set(track, { clearProps: 'transform' });
        bigBean.style.transform = '';
      };
    });
  }

  /* ------------------------------------------------------------------------
     11. COUNTERS
     The numbers count up from zero when they enter the screen. The real
     values are already in the HTML, so nothing is lost without JavaScript.
     ------------------------------------------------------------------------ */
  function initCounters() {
    const els = $$('[data-count]');
    // Written the way the language writes decimals: 2.25 or 2,25.
    const show = (el, value) => {
      const digits = Number(el.dataset.decimals || 0);
      el.dataset.now = value;
      el.textContent = value.toLocaleString(window.I18N?.locale ?? 'en', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    };
    const rewrite = () => els.forEach((el) => show(el, Number(el.dataset.now ?? el.dataset.count)));
    onLanguage(rewrite);
    rewrite();
    if (!motionOK()) return;
    const run = (el) => {
      const end = parseFloat(el.dataset.count);
      const start = performance.now();
      const duration = 1700;
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        show(el, end * eased);
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      run(e.target);
    }), { threshold: 0.6 });
    els.forEach((el) => {
      if (el.getBoundingClientRect().top > window.innerHeight) show(el, 0);
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------------------
     START EVERYTHING
     ------------------------------------------------------------------------ */
  initNav();
  initAnchors();
  initLoops();
  initCursor();
  initReveal();
  initTabs();
  initScenes();        // pinned sections must be created in page order: scenes first...
  initJourney();       // ...then the timeline below them
  initFall();          // the world map in Facts (pinned; pinOrder keeps it measured before SIP)
  initLatteLoop();
  initBrewLoops();
  if (hasGSAP) window.ScrollTrigger.sort();
  initCounters();
  initAnnots();
  initLoader(heroIntro);
  window.addEventListener('load', refreshScroll);
  onLanguage(refreshScroll);                          // longer or shorter texts move what is below
})();

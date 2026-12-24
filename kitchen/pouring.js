/* ==========================================================================
   BLACK COFFEE BREW · POURING
   The player pours: a vessel in hand, the view on another one, the right mouse
   button held. The vessel glides over it and tips until what is in it reaches the
   lip; from there it runs to the middle of the other one, faster the longer the
   button is held, and stops when it is let go. Nothing pours on its own.

   Everything is measured in millilitres (grams, for water). What leaves one vessel
   is what arrives in the other, a moment later, once it has fallen. What misses, or
   does not fit, ends on the counter (kitchen/fx/spill.js).
   ========================================================================== */
import * as THREE from 'three';
import { column } from './fx/level.js';
import { tumbler } from './fx/ice.js';
import { vessels, MOKA_BASE } from './fx/spill.js';
import { PURE, copyMix, stirIn, kindOf } from './fx/blend.js';

const { t } = window.I18N;      // languages (i18n/i18n.js)
const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), GRAVITY = 9.81;
const KETTLE = 1000;             // ml in a full kettle
const ENOUGH = .92;              // of the goal: the step is done when the player lets go
// How fast it runs (turn 42: the player found filling slow and dull). In ml, ml/s and seconds:
//   secs(ml)  how long an amount takes at full rate, whether a recipe asks for it or a vessel holds it: with
//             the start and the end, a shot glass or a glass is full in some 2 s, a jug in 4
//   opens     it gains `gains` ml/s every second, the same over any vessel, so that a short touch is a
//             small amount also over a jug; never in less than `opens`. It shuts in `shuts`
//   eases     once what is missing would run in this long, it slows down, to `last` of the full rate:
//             it can be stopped on the amount, or short of the rim
// Syrup keeps its own pace.
const PACE = { secs: (ml) => 1.6 + ml / 680, least: 20, most: 420, trickle: 8, opens: .4, gains: 280, shuts: .14, eases: .3, last: .2 };
const SYRUP = { rate: 10, opens: 1.1, shuts: .24 };
const { clamp, smoothstep } = THREE.MathUtils;

// Where each one pours from: an anchor of the model, or a point on its rim across from the handle.
const LIPS = {
  Kettle: 'anc_pour_spout', FrenchPress: 'anc_press_spout', MokaPot: 'anc_moka_spout',
  Mug: [-.041, .094, 0], Cup: [-.048, .076, 0], V60_Server: [-.035, .12, 0], WaterCarafe: [-.044, .216, 0],
  MilkBottle: [-.021, .2, 0],
  // The end of the nozzle on the pump.
  SyrupCaramel: [0, .2318, .0318], SyrupVanilla: [0, .2318, .0318],
};
// These run out where LIPS says, by the rules below. The others of the counter are in spill.js.
const BOTTLES = new Set(['WaterCarafe', 'MilkBottle', 'SyrupCaramel', 'SyrupVanilla']);
const THICK = new Set(['caramel', 'vanilla']);
// What can be poured into, at any time: height of the rim, inner radius, metres.
const MOUTHS = { Mug: [.094, .038], Cup: [.076, .043], FrenchPress: [.186, .044], V60_Server: [.12, .036], WaterCarafe: [.216, .04], MokaPot: [.074, .04] };

export function createPouring({ k, lab, glassware, cold, sound, physics, label, onDone, say, v60Busy }) {
  const N = k.nodes, L = k.fx.liquid;
  let kettle = KETTLE;
  const got = new Map();          // ml each vessel has received for the recipe, by name
  const kept = new Map();         // ml the recipe has left in the counter's own vessels
  const sources = new Map(), receivers = new Map();

  /* ---- The vessels ------------------------------------------------------- */
  // Inner radius of a liquid's mesh at each height.
  function meshColumn(mesh, top) {
    const rings = new Map(), at = mesh.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const y = Math.round(at.getY(i) * 1e5) / 1e5;
      rings.set(y, Math.max(rings.get(y) || 0, Math.hypot(at.getX(i), at.getZ(i))));
    }
    const p = [...rings].sort((a, b) => a[0] - b[0]);
    return column((y) => {
      for (let i = 1; i < p.length; i++) if (y <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * clamp((y - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), 0, 1);
      return p.at(-1)[1];
    }, top);
  }
  function lipOf(name) {
    const at = LIPS[name];
    if (typeof at === 'string') return N[at];
    const o = new THREE.Object3D();
    o.name = 'Pour lip'; o.position.fromArray(at); N[name].add(o);
    return o;
  }
  // { ml(), take(ml, recipe), volume() in m³, kind(), mix(): what is in it (fx/blend.js), lip, frame: its axis is the vessel's,
  //   floor: height of the inside in that frame, spouted, tips: spill.js already spills it }
  function source(name) {
    if (sources.has(name)) return sources.get(name);
    let s = null;
    if (name === 'Kettle') {
      s = { ml: () => kettle, take: (ml) => { kettle = Math.max(0, kettle - ml); }, volume: () => kettle * 1e-6, kind: () => 'water', mix: () => PURE.water,
        lip: lipOf(name), frame: N.Kettle, floor: .006, spouted: true, col: () => kettleColumn };
    } else if (name === 'IceGlass') {
      s = { ml: () => cold.unit.stats().ml, take: (ml) => cold.unit.drain(ml), volume: () => tumbler.volume(cold.unit.lid.position.y - .008),
        kind: () => kindOf(cold.unit.mix), mix: () => cold.unit.mix, cold: true, lip: cold.unit.tip, frame: cold.unit.cup, floor: .008, col: () => tumbler };
    } else if (vessels[name] && N[name] && N[vessels[name][0]]) {
      const [id, base, full] = vessels[name], mesh = N[id], size = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
      const lip = lipOf(name);
      let col = null;
      s = { ml: () => L.getFill(id) * full * 1e6,
        take(ml, recipe) { L.setFill(id, L.getFill(id) - ml * 1e-6 / full); if (recipe && kept.has(name)) kept.set(name, Math.max(0, kept.get(name) - ml)); },
        volume: () => col ? col.volume(L.getFill(id) * (size.max.y - size.min.y)) : 0, kind: () => L.content(id) || base, mix: () => L.mixture(id),
        cold: !['FrenchPress', 'MokaPot', 'V60_Server', 'Cup', 'Mug'].includes(name), lip, frame: mesh, floor: size.min.y,
        spouted: name === 'MokaPot' || name.startsWith('Syrup'), tips: !BOTTLES.has(name), col: (y) => (col ??= meshColumn(mesh, y)) };
    } else if (!(s = glassware.source(name))) return lab.source(name);         // measured each time: the cuccumella turns over
    if (s) sources.set(name, s);
    return s;
  }
  const kettleColumn = column(() => .068, .15);

  const mounted = (part, on) => { for (let o = N[part]?.parent; o; o = o.parent) if (o === N[on]) return true; return false; };
  // { name, body, mouth(out), radius, gap: how far above the rim the lip is held,
  //   add(ml, kind, mix) -> ml that fitted, ml(), jet: where fx.pour sends it }
  function receiver(name) {
    if (receivers.has(name)) return receivers.get(name);
    const [id, , full] = name === 'MokaPot' ? MOKA_BASE : vessels[name], [top, radius] = MOUTHS[name];
    const r = { name, body: N[name], radius, gap: .052, depth: top * .8, full: full * 1e6, jet: { to: id }, ml: () => L.getFill(id) * full * 1e6,
      mouth: (out) => N[name].localToWorld(out.set(0, top, 0)),
      // It blends with what is there, and the colour changes with it. In the press the grounds
      // turn the water to coffee by themselves (fx/liquid.js).
      add: (ml, kind, mix) => L.receive(id, kind, ml * 1e-6 / full, mix) * full * 1e6,
      open: () => name === 'FrenchPress' ? !mounted('FrenchPress_Plunger', name) : name === 'V60_Server' ? !mounted('V60_Dripper', name)
        : name === 'MokaPot' ? !mounted('MokaPot_Top', name) && !mounted('MokaPot_Funnel', name) : true };
    receivers.set(name, r);
    return r;
  }
  // The V60 on its server lets through what is poured into it. Its own recipe counts it apart
  // (counterPours in game.js), with the coffee inside.
  const CONE = { ml: 0, kind: 'water', mix: copyMix({}, PURE.water), drips: false, foot: V() };
  const coneFloor = new THREE.Object3D();
  coneFloor.position.y = .03; N.V60_Dripper?.add(coneFloor);
  const cone = { name: 'V60_Dripper', body: N.V60_Dripper, radius: .056, gap: .05, depth: .08, full: 330, room: () => 330 - CONE.ml, jet: { at: coneFloor }, ml: () => CONE.ml + receiver('V60_Server').ml(),
    mouth: (out) => N.V60_Dripper.localToWorld(out.set(0, .088, 0)), open: () => mounted('V60_Dripper', 'V60_Server') && !v60Busy(),
    add(ml, kind, mix = PURE[kind]) {
      const taken = Math.min(ml, Math.max(0, 330 - CONE.ml));
      if (CONE.ml < .01) copyMix(CONE.mix, mix); else stirIn(CONE.mix, CONE.ml, mix, taken);
      CONE.ml += taken; CONE.kind = kindOf(CONE.mix);
      return taken;
    } };
  function seep(dt) {
    const runs = CONE.ml > .01;
    if (runs) {
      const ml = Math.min(CONE.ml, dt * 30), onServer = mounted('V60_Dripper', 'V60_Server');
      const taken = onServer ? receiver('V60_Server').add(ml, CONE.kind, CONE.mix) : 0;
      CONE.ml -= ml;
      if (ml - taken > 1e-4) k.fx.shatter?.stream?.('V60_Dripper', CONE.kind, N.V60_Dripper.localToWorld(CONE.foot.set(0, -.002, 0)), push.set(0, -.15, 0), (ml - taken) * 1e-6, dt, true, copyMix({}, CONE.mix));
      if (onServer && !CONE.drips) { CONE.drips = true; k.fx.drip?.start?.(6, Math.min(1, CONE.mix.coffee)); sound.drips?.(true); }
    }
    if (!runs && CONE.drips) { CONE.drips = false; k.fx.drip?.stop?.(); sound.drips?.(false); }
  }

  // Every vessel of the kitchen that stands open, whatever the recipe.
  const always = [...Object.keys(MOUTHS).filter((n) => N[n]).map(receiver), ...(N.V60_Dripper ? [cone] : []), ...lab.cups(), ...lab.vessels(), lab.iceGlass(), ...glassware.vessels()];
  const free = () => always;

  /* ---- In hand ----------------------------------------------------------- */
  let cur = null;                 // the vessel in hand, measured when it is picked up
  const inverse = new THREE.Quaternion(), worldQ = new THREE.Quaternion();
  // Returns how to hold it: the spout to the left and a little away from the player.
  const LEFT = -2.03;             // heading, in the camera's frame, radians from +z
  function begin(name) {
    end();
    const s = source(name), node = N[name];
    if (!s?.lip || !node) return null;
    node.updateWorldMatrix(true, true);
    const local = (v) => node.worldToLocal(v);
    const lip = local(s.lip.getWorldPosition(V())), axis = local(s.frame.localToWorld(new THREE.Vector3(0, s.floor, 0)));
    const inFrame = s.frame.worldToLocal(s.lip.getWorldPosition(V()));
    // Its upright position: the axis of what it holds, straight up.
    inverse.copy(node.getWorldQuaternion(worldQ)).invert();
    const upright = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0).applyQuaternion(s.frame.getWorldQuaternion(worldQ)).applyQuaternion(inverse).normalize(), UP);
    const out = lip.clone().sub(axis).applyQuaternion(upright);
    cur = { name, s, lip, upright, heading: Math.atan2(out.x, out.z), x: Math.hypot(inFrame.x, inFrame.z), y: inFrame.y - s.floor };
    cur.col = s.col(cur.y);
    return new THREE.Quaternion().setFromAxisAngle(UP, LEFT - cur.heading).multiply(upright);
  }
  function end() {
    stopJet();
    cur = null; st.into = null; st.blend = st.share = st.tilt = 0; st.pressed = false;
  }
  const axis = V(), spin = new THREE.Quaternion();
  // The pose that holds the lip at a point, tipped by `tilt` towards a heading.
  function pose(heading, tilt, at, pos, quat) {
    quat.setFromAxisAngle(axis.set(Math.cos(heading), 0, -Math.sin(heading)), tilt)
      .multiply(spin.setFromAxisAngle(UP, heading - cur.heading)).multiply(cur.upright);
    pos.copy(cur.lip).applyQuaternion(quat).negate().add(at);
  }

  /* ---- What the player is pouring into ------------------------------------ */
  const st = { into: null, blend: 0, share: 0, tilt: 0, heading: 0, flowing: false, pressed: false, max: 40, opens: 1, thick: false, ease: 1, step: null, amount: 0 };
  const eye = V(), dir = V(), at = V(), to = V(), over = V(), forward = V();
  function usable(r) {
    if (r.name === cur?.name || (r.open && !r.open())) return false;
    for (let o = r.body; o; o = o.parent) if (!o.visible || o === N[cur?.name]) return false;
    return r.body.getWorldQuaternion(worldQ) && at.set(0, 1, 0).applyQuaternion(worldQ).y > .93;
  }
  // How far the view passes from its axis, mouth to bottom.
  function miss(r) {
    k.camera.getWorldPosition(eye); k.camera.getWorldDirection(dir);
    r.mouth(at);
    let best = Infinity;
    for (let i = 0; i < 7; i++) {
      to.copy(at); to.y += .09 - i / 6 * (.09 + (r.depth ?? .08));
      to.sub(eye);
      const along = to.dot(dir);
      if (along > .1 && along < 2.4) best = Math.min(best, to.addScaledVector(dir, -along).length());
    }
    return best - r.radius;
  }
  const holds = (root, mesh) => !!mesh && !!root.getObjectById(mesh.id);
  // `mesh` is what the crosshair is on. The step's own vessel comes first and is easier to hit.
  // With a fire there (`flames`), only the vessel the crosshair is really on.
  function aim(spec, mesh, flames) {
    if (spec && spec.source === cur.name && usable(spec.into) && (holds(spec.into.body, mesh) || spec.over?.some((o) => holds(o, mesh)) || miss(spec.into) < .05)) return spec.into;
    let best = null, near = .03;
    for (const r of free()) {
      if (r === spec?.into || (r.tank && r.tank === spec?.into.tank) || !usable(r)) continue;
      const on = holds(r.body, mesh), d = on ? Math.min(0, miss(r)) : miss(r);
      if (flames && !on) continue;
      if (d < near) { near = d; best = r; }
    }
    return best ?? above(mesh);
  }
  // The crosshair is on a server with its dripper on: the dripper is what can be filled.
  const under = V(), atop = V();
  function above(mesh) {
    const shut = always.find((r) => r.open && holds(r.body, mesh) && !r.open());
    if (!shut) return null;
    shut.mouth(under);
    return always.find((r) => r !== shut && usable(r) && r.mouth(atop).y > under.y && Math.hypot(atop.x - under.x, atop.z - under.z) < .02 && atop.y - under.y < .2) ?? null;
  }
  const tryPos = V(), tryQuat = new THREE.Quaternion();
  // The side to pour from: the player's right hand first, then whatever leaves it clear of the
  // rest of the counter, both as it starts and as it empties.
  function heading(r, left) {
    k.camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
    const base = Math.atan2(forward.z, -forward.x);          // to the player's left
    r.mouth(over); over.y += r.gap;
    const volume = cur.s.volume(), last = cur.col.angle(Math.max(volume * .1, volume - left * 1e-6), cur.x, cur.y);
    const tilts = [cur.col.angle(volume, cur.x, cur.y), Math.min(1.9, last)];
    for (const turn of [-.3, -.65, 0, -1, .35, -1.35, Math.PI + .3, Math.PI + .65, Math.PI, Math.PI + 1, Math.PI - .35]) {
      const h = base + turn;
      if (tilts.every((t) => { pose(h, t, over, tryPos, tryQuat); return physics()?.fits(cur.name, tryPos, tryQuat) ?? true; })) return h;
    }
    return base - .3;
  }

  /* ---- The jet ------------------------------------------------------------ */
  const queue = [];               // what is in the air: { t, ml, into, kind, mix, recipe: the step it is for }
  let clock = 0;
  const airborne = (r) => queue.reduce((sum, q) => sum + (q.into === r ? q.ml : 0), 0);
  // What a vessel holds to its brim, and what still fits in it: ice takes up room too.
  const holdsUp = (r) => r.full ?? r.tank?.full ?? (r.name === 'IceGlass' ? tumbler.total * 1e6 : undefined);
  const room = (r) => r.room?.() ?? (r.name === 'IceGlass' ? (tumbler.total - source(r.name).volume()) * 1e6 : (holdsUp(r) ?? Infinity) - r.ml());
  // Full rate into `r`, in ml/s, and the share of it that suits what is still missing.
  function pace(r, step) {
    st.ease = 1;
    if (st.thick = THICK.has(cur.s.kind())) { st.max = SYRUP.rate; st.opens = SYRUP.opens; return; }
    // The amount of a step is what it lacked when it began: a second pour runs like the first.
    if (step && step !== st.step) { st.step = step; st.amount = Math.max(10, step.goal - (got.get(r.name) || 0)); }
    const ml = step ? st.amount : holdsUp(r) ?? 200;
    st.max = clamp(ml / (step?.secs ?? PACE.secs(ml)), PACE.least, PACE.most);
    st.opens = Math.max(PACE.opens, st.max / PACE.gains);
    const missing = Math.min(room(r), step ? step.goal - (got.get(r.name) || 0) : Infinity) - airborne(r);
    st.ease = clamp(missing / (PACE.eases * st.max), PACE.last, 1);
  }
  function stopJet() {
    if (!st.flowing) return;
    st.flowing = false;
    k.fx.pour.stop(); sound.pour(false);
  }
  const push = V();
  // What does not fit runs over the rim and down the wall (fx/film.js).
  const overflow = (r, ml, mix) => { if (ml > 0) k.fx.shatter?.films?.pour(r, ml, mix); };
  // Every frame: what was in the air lands, and the step is checked against what the vessel got.
  // `spec` is null while the game is busy with something else.
  function land(dt, spec) {
    clock += dt; seep(dt);
    let i = 0;
    for (; i < queue.length && queue[i].t <= clock; i++) {
      const { into, ml, kind, mix, recipe } = queue[i], taken = into.add(ml, kind, mix);
      if (recipe) {
        got.set(into.name, (got.get(into.name) || 0) + taken);
        if (MOUTHS[into.name]) kept.set(into.name, got.get(into.name));
        recipe.landed?.(got.get(into.name), taken);
      }
      overflow(into, ml - taken, mix);
    }
    if (i) queue.splice(0, i);
    if (!spec || queue.length || st.flowing) return;
    const total = got.get(spec.target) || 0, ready = cur?.name === spec.source;
    if (!st.pressed && total >= spec.goal * ENOUGH) { onDone(spec, total); return; }
    if (ready && cur.s.ml() < .4) {
      if (cur.name === 'Kettle') { if (!st.dry) say('The kettle is empty. Set it down and pick it up again to refill it.'); st.dry = true; }
      else if (total >= spec.goal * .3) onDone(spec, total);
      else { restock(cur.name, spec.amount); say(t('It all went elsewhere. Here is a fresh one: aim before you pour.'), 4000); }
    }
  }

  // Called with the pose of the hand; changes it while there is something under the spout.
  // Returns false when the vessel stays in the hand.
  const pourPos = V(), pourQuat = new THREE.Quaternion(), lipNow = V();
  function hold(dt, { name, pressed, spec, mesh, pos, quat, flames }) {
    st.pressed = pressed;
    if (!cur || cur.name !== name) return false;
    const forStep = (r) => spec && spec.source === name && r === spec.into;
    if (pressed && !st.into) {
      const r = aim(spec, mesh, flames);
      if (r) {
        const left = forStep(r) ? Math.max(10, spec.goal - (got.get(r.name) || 0)) : 120;
        st.into = r; st.blend = st.tilt = st.share = 0; st.dry = false;
        st.heading = heading(r, left);
      }
    }
    const r = st.into;
    if (!r) return false;
    const on = pressed && usable(r) && (holds(r.body, mesh) || miss(r) < .17);
    const ml = cur.s.ml(), lipAt = Math.min(1.95, cur.col.angle(cur.s.volume(), cur.x, cur.y));
    pace(r, forStep(r) ? spec : null);
    // Over it first, tipping on the way, then further until it runs.
    st.blend = clamp(st.blend + dt / (on ? .5 : st.share > 0 ? Infinity : -.42), 0, 1);
    const goal = !on ? (st.blend > 0 ? lipAt - .2 : 0) : st.blend < .75 ? lipAt - .16 : lipAt + .035 + .11 * Math.min(st.share, st.ease);
    st.tilt += clamp(goal - st.tilt, -dt * 5.5, dt * 4);
    st.share = on && ml > .05 && st.blend >= 1 && st.tilt > lipAt ? Math.min(1, st.share + dt / st.opens) : Math.max(0, st.share - dt / (st.thick ? SYRUP : PACE).shuts);
    r.mouth(over); over.y += r.gap;
    // A hand's breadth short of the middle, so the arc of the jet can be seen.
    over.x -= .012 * Math.sin(st.heading); over.z -= .012 * Math.cos(st.heading);
    pose(st.heading, Math.max(0, st.tilt), over, pourPos, pourQuat);
    // Up before across: it clears the rim, and the tower of the cold drip.
    const b = st.blend, across = smoothstep(b, .12, 1), up = pourPos.y > pos.y ? smoothstep(b, 0, .62) : smoothstep(b, .3, 1);
    pos.set(pos.x + (pourPos.x - pos.x) * across, pos.y + (pourPos.y - pos.y) * up, pos.z + (pourPos.z - pos.z) * across);
    quat.slerp(pourQuat, across);
    if (st.share > 0 && ml > 0) {
      const rate = st.thick ? st.max * (.1 + .9 * st.share) : Math.max(PACE.trickle, st.max * Math.min(st.share, st.ease)), out = Math.min(ml, rate * dt), kind = cur.s.kind();
      // fx.pour takes .1 to 2: a trickle is .4, a glass 1.1, the fastest jug 2.
      const flow = (spec?.visual ?? 1) * (.3 + 1.7 * (rate / PACE.most) ** .7);
      if (!st.flowing) {
        st.flowing = true;
        k.fx.pour.start({ from: cur.s.lip, ...r.jet, kind, mix: cur.s.mix(), flow, cold: cur.s.cold || r.jet.cold });
        sound.pour(true, kind === 'water' ? 'water' : 'coffee');
      } else k.fx.pour.setFlow(flow);
      const recipe = forStep(r) ? spec : null, mix = copyMix({}, cur.s.mix());
      cur.s.take(out, !!recipe);
      lipNow.copy(cur.lip).applyQuaternion(quat).add(pos);
      queue.push({ t: clock + Math.sqrt(2 * Math.max(.01, lipNow.y - over.y + r.gap + .03) / GRAVITY), ml: out, into: r, kind, mix, recipe });
      sound.pourFill?.(forStep(r) ? clamp((got.get(r.name) || 0) / spec.goal, 0, 1) : .5);
    }
    if (st.flowing && (st.share <= 0 || cur.s.ml() <= 0)) stopJet();
    if (!on && st.blend <= 0) { st.into = null; return false; }
    return true;
  }
  // Tipped over nothing: it runs out where the vessel is, and into whatever stands under it
  // (spill.js, receive). A few vessels of the counter run out by the rules of spill.js (tip).
  const centre = V(), along = V(), low = V(), flows = V(), drift = V(), lipAtRest = V();
  // `x` and `y`: how far the lip is from the axis, and from the floor. `target`: the fire the player
  // looks at; the water is thrown there.
  function run(name, s, col, x, y, dt, velocity, recipe, target) {
    const volume = s.volume();
    if (volume <= 2e-7) return;
    s.frame.localToWorld(centre.set(0, s.floor, 0));
    along.set(0, 1, 0).transformDirection(s.frame.matrixWorld);
    const cos = along.y, sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    s.lip.getWorldPosition(low);
    if (!s.spouted && sin > .01) {
      flows.copy(along).multiplyScalar(cos).sub(UP).normalize();        // down the slope of its floor
      low.copy(centre).addScaledVector(along, y).addScaledVector(flows, x);
    }
    const stays = col.below(sin, cos, low.y - centre.y);
    if (volume <= stays + 1e-7) return;
    const kind = s.kind(), thick = THICK.has(kind), excess = (volume - stays) * 1e6;
    const ml = Math.min(s.ml(), dt * (thick ? Math.min(14, 1 + excess) : Math.min(120, 2 + 8 * excess)));
    const mix = copyMix({}, s.mix());
    s.take(ml, recipe);
    flows.copy(along).setY(0);
    if (flows.lengthSq() > 1e-6) flows.normalize().multiplyScalar(thick ? .03 : .16);
    flows.y = -.1;
    flows.add(velocity);
    if (target && low.y - target.y > .02) {
      const fall = Math.sqrt(2 * (low.y - target.y) / GRAVITY);
      flows.set((target.x - low.x) / fall, 0, (target.z - low.z) / fall).clampLength(0, 2.4);
    }
    k.fx.shatter?.stream?.(name, kind, low, flows, ml * 1e-6, dt, true, mix);
  }
  // The one in hand. The jet follows the hand smoothly: its trembling made a zigzag of it.
  function spill(dt, velocity, recipe, target) {
    const s = cur?.s;
    if (!s || s.tips || dt <= 0) return;
    drift.lerp(flows.copy(velocity).clampLength(0, 1.4).multiplyScalar(.5), 1 - Math.exp(-dt * 9));
    s.frame.updateWorldMatrix(true, true);
    run(cur.name, s, cur.col, cur.x, cur.y, dt, drift, recipe, target);
  }
  // One that rolls, flies or lies on its side with something in it.
  function leak(name, dt, velocity) {
    if (name === cur?.name || dt <= 0) return;
    const s = glassware.source(name) ?? (lab.piece(name) ? lab.source(name) : BOTTLES.has(name) || name === 'IceGlass' ? source(name) : null);
    if (!s || s.ml() < .3) return;
    s.frame.updateWorldMatrix(true, false);
    if (s.frame.matrixWorld.elements[5] > .985) return;
    s.frame.worldToLocal(s.lip.getWorldPosition(lipAtRest));
    const y = lipAtRest.y - s.floor;
    run(name, s, s.col(y), Math.hypot(lipAtRest.x, lipAtRest.z), y, dt, velocity, false);
  }
  // What a piece held when it broke, for its drops: { ml, kind, mix, at(out), empty() }.
  const tumblerNow = () => ({ ml: cold.unit.stats().ml, mix: cold.unit.mix, inside: tumbler, group: cold.unit.lid.parent, floor: .008, take: (ml) => cold.unit.drain(ml) });
  const burst = (name) => (name === 'IceGlass' ? [tumblerNow()] : glassware.tanks(name) ?? lab.tanks(name) ?? []).filter((t) => t.ml > .5).map((t) => {
    const high = t.inside.height(t.ml * 1e-6);
    return { ml: t.ml, kind: kindOf(t.mix), mix: copyMix({}, t.mix), empty: () => t.take(t.ml),
      at(out) { const a = Math.random() * 6.283, r = .03 * Math.sqrt(Math.random()); return t.group.localToWorld(out.set(r * Math.cos(a), (t.floor ?? 0) + high * Math.random(), r * Math.sin(a))); } };
  });
  // A closed lid keeps out what falls on it.
  k.fx.shatter?.setVessels?.({ list: free, leak, burst, shut: (name) => glassware.opened(name) < .5 });

  /* ---- What the recipe needs ---------------------------------------------- */
  // Give a vessel back what the recipe had put in it: it was replaced, or emptied on the way.
  function restock(name, ml = kept.get(name)) {
    if (name === 'Kettle') { kettle = KETTLE; st.dry = false; return; }
    if (lab.piece(name)) { lab.restock(name, ml); return; }
    if (name === 'IceGlass') { if (ml) cold.unit.add(Math.max(0, ml - cold.unit.stats().ml)); return; }
    if (!ml || !vessels[name]) return;
    const [id, , full] = name === 'MokaPot' && mounted('MokaPot_Top', name) === false ? MOKA_BASE : vessels[name];
    kept.set(name, ml);
    L.setFill(id, Math.max(L.getFill(id), ml * 1e-6 / full));
  }
  function reset() {
    end(); st.step = null; queue.length = 0; got.clear(); kept.clear(); kettle = KETTLE; st.dry = false; glassware.reset();
    CONE.ml = 0; seep(0);
  }
  const bar = (share) => { const n = clamp(Math.round(share * 10), 0, 10); return '▮'.repeat(n) + '▯'.repeat(10 - n); };
  // What the crosshair says while something is in hand.
  function readout(spec) {
    if (spec && cur?.name === spec.source && (!st.into || st.into === spec.into)) {
      const total = got.get(spec.target) || 0;
      const verdict = total > spec.goal * 1.06 ? 'too much' : total >= spec.goal * ENOUGH ? 'let go' : '';
      if (st.into || total >= 1) return `${t(spec.label)}: ${Math.round(total)} / ${spec.goal} ${spec.unit}  ${bar(total / spec.goal)}${verdict && '  ' + t(verdict)}`;
      return '';
    }
    // With what is in the air for it: that can no longer be stopped.
    return st.into ? `${label(st.into.name)}: ${Math.round(st.into.ml() + clamp(airborne(st.into), 0, Math.max(0, room(st.into))))} ml` : '';
  }
  return {
    begin, end, hold, land, spill, restock, reset, readout, receiver, source,
    loaded: () => !!cur && cur.s.ml() > .5,
    got: (name) => got.get(name) || 0,
    // A rig has poured this much for the player (kitchen/game.js).
    credit: (name, ml) => got.set(name, (got.get(name) || 0) + ml),
    keep: (name, ml) => kept.set(name, ml),
    // What the vessel in hand would pour into from here: its name.
    over: (spec, mesh) => (cur && cur.s.ml() > 1 && aim(spec, mesh)?.name) || null,
    // The open vessel that catches what falls from this point, the nearest one under it.
    below(point) {
      let best = null, high = -1;
      for (const r of free()) {
        if (r === cone || !usable(r)) continue;
        r.mouth(at);
        if (at.y < point.y && at.y > high && point.y - at.y < .4 && Math.hypot(at.x - point.x, at.z - point.z) < r.radius) { high = at.y; best = r; }
      }
      return best;
    },
    // The vessel under the crosshair that has its lid or its filter on.
    covered: (mesh) => (cur && cur.s.ml() > 1 && always.find((r) => r !== cone && r.open && holds(r.body, mesh) && !r.open())?.name) || null,
    // Millilitres in any vessel of the kitchen, in hand or not. Null for what holds nothing.
    ml: (name) => free().find((r) => r.name === name)?.ml() ?? source(name)?.ml() ?? null,
    // All the liquid in the vessels and in the air, in ml.
    total: () => free().reduce((sum, r) => sum + (r === cone ? CONE.ml : r.ml()), 0) + queue.reduce((sum, q) => sum + q.ml, 0) + (k.fx.shatter?.films?.total() ?? 0)
      + ['Kettle', 'MilkBottle', 'SyrupCaramel', 'SyrupVanilla', 'Kitchen_OatMilkCarton'].reduce((sum, n) => sum + (source(n)?.ml() ?? 0), 0),
    vessels: free, overflow,
    get engaged() { return !!st.into; },
    get flowing() { return st.flowing || queue.length > 0; },
    state: () => ({ into: st.into?.name ?? null, flowing: st.flowing, tilt: st.tilt, blend: st.blend, left: cur ? cur.s.ml() : null, heading: st.heading }),
  };
}

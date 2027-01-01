/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ SAVE
   The café state as a versioned JSON text. `encode` and `decode` are pure (the
   tests run them in Node); `store` and `restore` put them in localStorage.
   A save from an older version goes through MIGRATIONS, one step at a time:
   never delete a migration, or saves of that version are stranded.
   ========================================================================== */
import { newState, newShift, dayLength, methods } from './economy.js';
import { RIVAL, TECH, FEATS, LOGISTICS, REP, MACHINES, MACHINE, LOCAL, DUEL, DIRT } from './config.js';

export const SAVE_VERSION = 9;
const KEY = 'black-coffee-brew.cafe';

// MIGRATIONS[v] turns a save of version v into version v + 1.
const MIGRATIONS = {
  // 2: people, branches and the rival chain. An older café starts with none, the rival at its start.
  1: (d) => ({ ...d, v: 2, staff: 0, branches: 0, rival: { age: 0, paid: false, floor: 0, bought: false } }),
  // 3: the upgrade tree. An older café has bought none.
  2: (d) => ({ ...d, v: 3, tech: [] }),
  // 4: orders served, achievements, the special of the day, and the rivals after the first
  // (`level`) with what was picked in their tower (`perks`).
  3: (d) => ({ ...d, v: 4, served: 0, feats: [], daily: { day: 0, streak: 0 }, rival: { ...(d.rival ?? {}), level: 0, perks: [] } }),
  // 5: the scenes played. A café that has already earned something is past the opening.
  4: (d) => ({ ...d, v: 5, scenes: d.lifetime > 0 || d.earned > 0 || d.served > 0 ? { opening: 0 } : {} }),
  // 6: Beto's logistics and the proofs of the sabotages answered. An older café has none.
  5: (d) => ({ ...d, v: 6, logistics: {}, proofs: 0 }),
  // 7: reputation and the coffee machine. An older café has the reputation of the orders it
  // served and the floors it cleared, and the lever on its bar.
  6: (d) => ({ ...d, v: 7, rep: (Number(d.served) || 0) * REP.order + (Number(d.rival?.floor) || 0) * REP.floor, machine: {} }),
  // 8: the cafés left behind stay open. Those of an older save were closed: it has none.
  7: (d) => ({ ...d, v: 8, locals: [] }),
  // 9: the day of the café, the blind tasting and the cheap beans. An older café opens on its first morning.
  8: (d) => ({ ...d, v: 9, shift: {}, duel: {}, beansAt: 0 }),
};
const SCENE_ID = /^[\w:]{1,40}$/;   // "opening", "call:3", "tidy:Cafe_Mess_2_SheetTable"
const SCENES_KEPT = 200;

const num = (x) => (Number.isFinite(x) && x >= 0 ? x : 0);

export function encode(state, now = Date.now()) {
  const byId = {};
  methods().forEach((d, i) => { byId[d.id] = state.methods[i]; });
  return JSON.stringify({
    v: SAVE_VERSION, savedAt: now,
    coins: num(state.coins), earned: num(state.earned), lifetime: num(state.lifetime), stars: num(state.stars),
    staff: num(state.staff), branches: num(state.branches),
    tech: TECH.filter((d) => state.tech.includes(d.id)).map((d) => d.id),
    served: num(state.served), feats: FEATS.filter((d) => state.feats.includes(d.id)).map((d) => d.id),
    daily: { day: num(state.daily.day), streak: num(state.daily.streak) },
    scenes: { ...state.scenes },
    logistics: Object.fromEntries(LOGISTICS.lines.map((d) => [d.id, num(state.logistics[d.id])])), proofs: num(state.proofs), quit: num(state.quit),
    locals: state.locals.map((x) => ({ rent: num(x.rent), staff: num(x.staff), lead: Boolean(x.lead) })),
    rep: num(state.rep), machine: { model: num(state.machine.model), fittings: num(state.machine.fittings), best: num(state.machine.best) },
    shift: Object.fromEntries(Object.keys(newShift(1)).map((k) => [k, num(state.shift[k])])),
    duel: { day: num(state.duel.day), left: num(state.duel.left), won: Boolean(state.duel.won) }, beansAt: num(state.beansAt),
    dirt: state.dirt.map((d) => ({ at: num(d.at), old: Boolean(d.old) })),
    rival: {
      age: num(state.rival.age), paid: Boolean(state.rival.paid), floor: num(state.rival.floor), bought: Boolean(state.rival.bought),
      level: num(state.rival.level), perks: [...state.rival.perks],
    },
    methods: byId,
  });
}

// Returns { state, savedAt }, or null when the text is not a usable save. Every number
// is checked: a NaN or a negative from a damaged save becomes 0, never spreads.
export function decode(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || typeof data !== 'object' || !Number.isInteger(data.v) || data.v < 1 || data.v > SAVE_VERSION) return null;
  while (data.v < SAVE_VERSION) {
    const step = MIGRATIONS[data.v];
    if (!step) return null;
    data = step(data);
  }
  const state = newState(Math.floor(num(data.stars)));
  state.coins = num(data.coins);
  state.earned = num(data.earned);
  state.lifetime = Math.max(num(data.lifetime), state.earned);
  state.staff = Math.floor(num(data.staff));
  state.branches = Math.floor(num(data.branches));
  // An upgrade needs the one before it: TECH lists each after what it needs, so one pass does it.
  const bought = Array.isArray(data.tech) ? data.tech : [];
  for (const d of TECH) if (bought.includes(d.id) && (!d.needs || state.tech.includes(d.needs))) state.tech.push(d.id);
  // The tower needs the takeover paid, and the company is bought only from its last floor.
  const r = data.rival ?? {};
  const paid = Boolean(r.paid);
  const floor = paid ? Math.min(RIVAL.floors, Math.floor(num(r.floor))) : 0;
  // One perk at most for each floor cleared but the last, and each a plain word.
  const perks = (Array.isArray(r.perks) ? r.perks : []).filter((x) => typeof x === 'string' && /^\w{1,16}$/.test(x)).slice(0, Math.min(floor, RIVAL.floors - 1));
  state.rival = { age: num(r.age), paid, floor, bought: floor === RIVAL.floors, level: Math.floor(num(r.level)), perks };
  state.served = Math.floor(num(data.served));
  const feats = Array.isArray(data.feats) ? data.feats : [];
  state.feats = FEATS.filter((d) => feats.includes(d.id)).map((d) => d.id);
  const streak = Math.floor(num(data.daily?.streak));
  state.daily = { day: streak ? Math.floor(num(data.daily?.day)) : 0, streak: Math.floor(num(data.daily?.day)) ? streak : 0 };
  // Each scene a plain name and a small whole number: -1 (a call not answered) to 3.
  const scenes = data.scenes && typeof data.scenes === 'object' && !Array.isArray(data.scenes) ? Object.entries(data.scenes) : [];
  for (const [id, reply] of scenes.slice(0, SCENES_KEPT)) if (SCENE_ID.test(id) && Number.isInteger(reply) && reply >= -1 && reply <= 3) state.scenes[id] = reply;
  for (const d of LOGISTICS.lines) state.logistics[d.id] = Math.min(LOGISTICS.levels, Math.floor(num(data.logistics?.[d.id])));
  state.proofs = Math.floor(num(data.proofs));
  state.quit = Math.floor(num(data.quit));
  state.rep = Math.floor(num(data.rep));
  for (const k of Object.keys(state.shift)) state.shift[k] = num(data.shift?.[k]);
  state.shift.day = Math.max(1, Math.floor(state.shift.day));
  state.shift.night = state.shift.night ? 1 : 0;
  state.shift.t = Math.min(dayLength(state), state.shift.t);
  for (const k of ['served', 'perfect', 'lost', 'soiled', 'sour']) state.shift[k] = Math.floor(state.shift[k]);
  const won = Boolean(data.duel?.won);
  state.duel = { day: Math.floor(num(data.duel?.day)), left: won ? 0 : Math.min(DUEL.cups, Math.floor(num(data.duel?.left))), won };
  state.beansAt = Math.floor(num(data.beansAt));
  // Each place once, and only those of the room. A save from before the dirt has a clean room.
  for (const d of Array.isArray(data.dirt) ? data.dirt : []) {
    if (Number.isInteger(d?.at) && d.at >= 0 && d.at < DIRT.places && !state.dirt.some((x) => x.at === d.at)) state.dirt.push({ at: d.at, old: Boolean(d.old) });
  }
  state.locals = (Array.isArray(data.locals) ? data.locals : []).slice(-LOCAL.kept).filter((x) => x && typeof x === 'object').map((x) => ({ rent: num(x.rent), staff: Math.floor(num(x.staff)), lead: Boolean(x.lead) }));
  // The machine: a model of the list, never better than the best one bought, with its fittings.
  const model = Math.min(MACHINES.length - 1, Math.floor(num(data.machine?.model)));
  state.machine = { model, fittings: Math.min(MACHINE.fittings.length, Math.floor(num(data.machine?.fittings))), best: Math.min(MACHINES.length - 1, Math.max(model, Math.floor(num(data.machine?.best)))) };
  methods().forEach((d, i) => {
    const m = data.methods?.[d.id];
    if (!m) return;
    // Methods unlock in order and stations need a rig: a save cannot skip either.
    const unlocked = i === 0 || (Boolean(m.unlocked) && state.methods[i - 1].unlocked);
    const rig = unlocked && Boolean(m.rig);
    state.methods[i] = { unlocked, rig, n: rig ? Math.floor(num(m.n)) : 0 };
  });
  return { state, savedAt: num(data.savedAt) };
}

// The save as one line of text, to keep somewhere or to take to another browser.
// "BCB1." and the save in base64; `importText` also takes the bare JSON of a save.
const TEXT_MARK = 'BCB1.';
export const exportText = (state, now = Date.now()) => TEXT_MARK + btoa(encode(state, now));
export function importText(text) {
  const clean = String(text ?? '').trim();
  if (!clean) return null;
  if (!clean.startsWith(TEXT_MARK)) return decode(clean);
  try { return decode(atob(clean.slice(TEXT_MARK.length).replace(/\s+/g, ''))); } catch { return null; }
}

// Seconds the player was away. A save time in the future counts as now (pays nothing).
export const secondsAway = (savedAt, now = Date.now()) => (savedAt > 0 && savedAt < now ? (now - savedAt) / 1000 : 0);

export function store(state) {
  try { localStorage.setItem(KEY, encode(state)); return true; } catch { return false; }   // private mode, full disk
}
export function restore() {
  try { return decode(localStorage.getItem(KEY) ?? ''); } catch { return null; }
}
export function erase() {
  try { localStorage.removeItem(KEY); } catch { /* nothing to erase */ }
}

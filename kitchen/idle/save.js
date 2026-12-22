/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ SAVE
   The café state as a versioned JSON text. `encode` and `decode` are pure (the
   tests run them in Node); `store` and `restore` put them in localStorage.
   A save from an older version goes through MIGRATIONS, one step at a time:
   never delete a migration, or saves of that version are stranded.
   ========================================================================== */
import { newState, methods } from './economy.js';
import { RIVAL } from './config.js';

export const SAVE_VERSION = 2;
const KEY = 'black-coffee-brew.cafe';

// MIGRATIONS[v] turns a save of version v into version v + 1.
const MIGRATIONS = {
  // 2: people, branches and the rival chain. An older café starts with none, the rival at its start.
  1: (d) => ({ ...d, v: 2, staff: 0, branches: 0, rival: { age: 0, paid: false, floor: 0, bought: false } }),
};

const num = (x) => (Number.isFinite(x) && x >= 0 ? x : 0);

export function encode(state, now = Date.now()) {
  const byId = {};
  methods().forEach((d, i) => { byId[d.id] = state.methods[i]; });
  return JSON.stringify({
    v: SAVE_VERSION, savedAt: now,
    coins: num(state.coins), earned: num(state.earned), lifetime: num(state.lifetime), stars: num(state.stars),
    staff: num(state.staff), branches: num(state.branches),
    rival: { age: num(state.rival.age), paid: Boolean(state.rival.paid), floor: num(state.rival.floor), bought: Boolean(state.rival.bought) },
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
  // The tower needs the takeover paid, and the company is bought only from its last floor.
  const r = data.rival ?? {};
  const paid = Boolean(r.paid);
  const floor = paid ? Math.min(RIVAL.floors, Math.floor(num(r.floor))) : 0;
  state.rival = { age: num(r.age), paid, floor, bought: floor === RIVAL.floors };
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

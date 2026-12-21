/* ==========================================================================
   BLACK COFFEE BREW · GRAPHICS QUALITY
   Picks the tier of render.js: the player's choice, or "auto", which starts from
   what the graphics chip can take and steps down while the game runs slow. Auto
   never steps up by itself: going back and forth would show more than it gains.
   ========================================================================== */
const KEY = 'black-coffee-brew.graphics';
const TIERS = ['high', 'medium', 'low', 'lowest'];
export const CHOICES = ['auto', 'high', 'medium', 'low'];
const SLOW = 30;            // fps: under this, auto steps down
const WINDOW = 2.5;         // s measured before judging
const GRACE = 3;            // s ignored after a start or a change (shaders compile then)

// Integrated and mobile chips start low; a dedicated card, or an unknown one, starts high.
function guess() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (/Intel.*Arc.*[AB]\d{3}/i.test(name)) return 'high';
    return /Intel|UHD|Iris|Mali|Adreno|PowerVR|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d+ |SwiftShader|Basic Render/i.test(name) ? 'low' : 'high';
  } catch { return 'high'; }
}

export function createQuality(onChange) {
  let choice = 'auto';
  try { const saved = localStorage.getItem(KEY); if (CHOICES.includes(saved)) choice = saved; } catch { /* private mode */ }
  let tier = choice === 'auto' ? guess() : choice;
  let grace = GRACE, time = 0, frames = 0;

  function use(next) {
    grace = GRACE; time = frames = 0;
    if (next === tier) return;
    tier = next;
    onChange(tier);
  }
  return {
    get tier() { return tier; },
    get choice() { return choice; },
    choose(next) {
      choice = next;
      try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
      use(next === 'auto' ? guess() : next);
    },
    restart() { grace = GRACE; time = frames = 0; },
    // Called once per drawn frame with the real seconds since the last one.
    frame(seconds) {
      if (choice !== 'auto' || !(seconds > 0) || seconds > 1) return;      // over a second: a sleeping tab
      if (grace > 0) { grace -= seconds; return; }
      time += seconds; frames += 1;
      if (time < WINDOW) return;
      const fps = frames / time, at = TIERS.indexOf(tier);
      time = frames = 0;
      if (fps < SLOW && at < TIERS.length - 1) use(TIERS[at + 1]);
    },
  };
}

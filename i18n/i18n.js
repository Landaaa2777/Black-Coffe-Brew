/* ==========================================================================
   BLACK COFFEE BREW · LANGUAGES
   English is the source: it stays in the HTML and the JS, and each dictionary
   (es.js, pt.js, loaded before this file) maps an English text to its
   translation. A text with no entry shows in English.

   - The page: every text and label in the HTML is translated in place. When one
     English word needs two translations, mark its element with data-i18n="verb":
     its entry is then 'verb|Grind'.
   - Code: I18N.t('For {name} choose {n}.', { name, n }), and I18N.onChange(fn) to
     write its own texts again when the language changes.
   - The switch: any <select data-lang> on the page.
   A plain script, because main.js is one too and it must run before the first paint.
   ========================================================================== */
(() => {
  'use strict';
  const KEY = 'black-coffee-brew.lang';
  const LANGS = { en: 'English', es: 'Español', pt: 'Português' };
  const LOCALES = { en: 'en', es: 'es-419', pt: 'pt-BR' };
  const ATTRS = ['aria-label', 'alt', 'title', 'data-alt'];
  const texts = window.BREW_TEXTS || {};
  const listeners = [];

  // The saved choice, else the first language of the browser that the site has.
  function first() {
    try { const saved = localStorage.getItem(KEY); if (LANGS[saved]) return saved; } catch { /* private mode */ }
    const wanted = (navigator.languages || [navigator.language]).map((l) => String(l).slice(0, 2).toLowerCase());
    return wanted.find((l) => LANGS[l]) || 'en';
  }
  let lang = first();

  function t(text, vars) {
    const out = texts[lang]?.[text] ?? text;
    return vars ? out.replace(/\{(\w+)\}/g, (all, name) => vars[name] ?? all) : out;
  }

  /* ---- The page: remember each English text once, then rewrite it ------- */
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  // Keep a number on the same line as its unit.
  const glue = (s) => s.replace(/(\d) (g|mg|ml|kg|bar|s|min|h|°C)(?![\p{L}])/gu, '$1\u00a0$2');
  const spots = [];
  function collect() {
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const node = n, el = node.parentElement, en = clean(node.data);
      if (!/\p{L}/u.test(en) || el.closest('script, style, noscript, [data-lang]')) continue;
      const context = el.closest('[data-i18n]')?.dataset.i18n;
      const [lead] = node.data.match(/^\s*/), [trail] = node.data.match(/\s*$/);
      spots.push({
        key: context ? `${context}|${en}` : en, en: node.data,
        write: (s) => { node.data = s; }, wrap: (s) => lead + glue(s) + trail,
      });
    }
    const add = (el, name) => {
      const en = el.getAttribute(name);
      if (/\p{L}/u.test(en)) spots.push({ key: clean(en), en, write: (s) => el.setAttribute(name, s), wrap: (s) => s });
    };
    for (const name of ATTRS) document.querySelectorAll(`[${name}]`).forEach((el) => add(el, name));
    document.querySelectorAll('meta[name="description"]').forEach((el) => add(el, 'content'));
  }
  function apply() {
    document.documentElement.lang = LOCALES[lang];
    for (const s of spots) {
      const out = texts[lang]?.[s.key];
      if (out !== undefined) s.write(s.wrap(out));
      else if (s.changed) s.write(s.en);
      s.changed = out !== undefined;
    }
    document.querySelectorAll('select[data-lang]').forEach((el) => { el.value = lang; });
  }

  function set(next) {
    if (!LANGS[next] || next === lang) return;
    lang = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    apply();
    listeners.forEach((fn) => fn(lang));
  }

  collect();
  document.querySelectorAll('select[data-lang]').forEach((el) => {
    for (const [code, name] of Object.entries(LANGS)) {
      const option = new Option(name, code);
      option.lang = code;
      el.add(option);
    }
    el.addEventListener('change', () => { set(el.value); el.blur(); });
  });
  apply();

  window.I18N = {
    t, set,
    get lang() { return lang; },
    get locale() { return LOCALES[lang]; },
    onChange: (fn) => listeners.push(fn),
    keys: () => [...new Set(spots.map((s) => s.key))],     // for tools/kitchen-tests/languages.mjs
  };
})();

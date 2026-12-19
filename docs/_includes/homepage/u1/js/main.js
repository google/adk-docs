// u1 · hero-first critical shell: fonts, reveals, hero quickstart selector, copy handler,
// Stage-1 hero + Draft reveal, and deferred below-the-fold boot (single lazy chunk).
import { $, $$, reduced, announce, copyText } from './util.js';
import { init as initHeroSection } from './hero.js';
import { init as initHeroStage } from './hero-stage.js';
import { init as initLookDraft } from './look-draft.js';

const root = document.documentElement;

// ---------- Fonts: wait for active fonts up to 700ms ----------
const fontsReady = Promise.race([
  document.fonts ? document.fonts.ready : Promise.resolve(),
  new Promise((r) => setTimeout(r, 700)),
]).then(() => { root.classList.add('fonts-in'); });

addEventListener('keydown', (e) => { if (e.key === 'Tab' && root.dataset.kbd !== '1') root.dataset.kbd = '1'; }, true);
addEventListener('pointerdown', () => { if (root.dataset.kbd) delete root.dataset.kbd; }, true);

// ---------- Reveals: [data-reveal] blocks enter once ----------
const reveals = $$('[data-reveal]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add('is-in'));

// ---------- Hero quickstart selector (Coding agent default + 5 SDK install options) ----------
const closeQsMenus = (except = null, { restoreFocus = false } = {}) => {
  for (const m of $$('[data-qs-menu]')) {
    if (m === except || m.hidden) continue;
    const trigger = m.closest('[data-qs-mode]')?.querySelector('[data-qs-trigger]');
    const hadFocus = m.contains(document.activeElement);
    m.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus && hadFocus) trigger?.focus({ preventScroll: true });
  }
};
const selectQsOption = (opt, { restoreFocus = false } = {}) => {
  const bar = opt.closest('[data-qs-bar]');
  if (!bar) return;
  const label = $('[data-qs-label]', bar);
  const display = $('[data-qs-display]', bar);
  const copyBtn = $('[data-copy]', bar);
  const cmd = opt.dataset.qsCmd || '';
  const kind = opt.dataset.qsKind || 'code';
  const name = opt.querySelector('span')?.textContent || '';
  $$('[data-qs-opt]', bar).forEach((o) => o.setAttribute('aria-selected', String(o === opt)));
  if (label) label.textContent = name;
  if (display) {
    display.classList.toggle('is-code', kind === 'code');
    display.textContent = cmd;
  }
  if (copyBtn) {
    copyBtn.dataset.copy = cmd;
    copyBtn.setAttribute('aria-label', `Copy: ${cmd}`);
    copyBtn.classList.remove('is-done');
  }
  closeQsMenus(null, { restoreFocus });
};
document.addEventListener('click', (e) => {
  const trigger = e.target.closest?.('[data-qs-trigger]');
  if (trigger) {
    const menu = trigger.closest('[data-qs-mode]')?.querySelector('[data-qs-menu]');
    if (!menu) return;
    const willOpen = menu.hidden;
    closeQsMenus(willOpen ? menu : null);
    menu.hidden = !willOpen;
    trigger.setAttribute('aria-expanded', String(willOpen));
    if (willOpen && e.detail === 0) {
      const sel = $('[data-qs-opt][aria-selected="true"]', menu) || $('[data-qs-opt]', menu);
      sel?.focus({ preventScroll: true });
    }
    return;
  }
  const opt = e.target.closest?.('[data-qs-opt]');
  if (opt) {
    selectQsOption(opt, { restoreFocus: e.detail === 0 });
    return;
  }
  if (!e.target.closest?.('[data-qs-mode]')) closeQsMenus();
});
document.addEventListener('keydown', (e) => {
  const mode = e.target.closest?.('[data-qs-mode]');
  const menu = mode?.querySelector('[data-qs-menu]');
  if (e.key === 'Escape') {
    closeQsMenus(null, { restoreFocus: true });
    return;
  }
  if (!menu) return;
  const trigger = mode.querySelector('[data-qs-trigger]');
  const opts = $$('[data-qs-opt]', menu);
  if (e.target === trigger && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    closeQsMenus(menu);
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const target = e.key === 'ArrowUp' ? opts.at(-1) : ($('[data-qs-opt][aria-selected="true"]', menu) || opts[0]);
    target?.focus({ preventScroll: true });
    return;
  }
  if (menu.hidden) return;
  const i = opts.indexOf(e.target);
  if (i < 0) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length]?.focus({ preventScroll: true });
  } else if (e.key === 'Home') {
    e.preventDefault();
    opts[0]?.focus({ preventScroll: true });
  } else if (e.key === 'End') {
    e.preventDefault();
    opts.at(-1)?.focus({ preventScroll: true });
  }
});
document.addEventListener('focusout', (e) => {
  const mode = e.target.closest?.('[data-qs-mode]');
  if (!mode) return;
  if (e.relatedTarget && mode.contains(e.relatedTarget)) return;
  closeQsMenus();
});

// ---------- Copy: any [data-copy] copies its text; the glyph draws a check for 1.6s ----------
const copyTimers = new WeakMap();
document.addEventListener('click', async (e) => {
  let btn = e.target.closest?.('[data-copy]');
  if (!btn) {
    const box = e.target.closest?.('[data-copy-box]');
    if (box && !e.target.closest?.('a, [data-qs-mode]')) btn = $('[data-copy]', box);
  }
  if (!btn) return;
  const ok = await copyText(btn.dataset.copy);
  clearTimeout(copyTimers.get(btn));
  btn.classList.toggle('is-done', ok);
  announce(ok ? 'Copied' : 'Copy failed');
  if (ok) btn.dispatchEvent(new CustomEvent('adk:copied', { bubbles: true, detail: { text: btn.dataset.copy } }));
  copyTimers.set(btn, setTimeout(() => btn.classList.remove('is-done'), 1600));
});

// ---------- Hero boot (immediate) + Deferred below-the-fold boot (single lazy chunk) ----------
let resolveHeroArmed;
const heroArmed = new Promise((r) => { resolveHeroArmed = r; });
const onHeroArmed = (info) => {
  if (resolveHeroArmed) { const fn = resolveHeroArmed; resolveHeroArmed = null; fn(info); }
};

const ctx = { root, fontsReady, heroFxReady: Promise.resolve(), reduced, announce, onHeroArmed };

const heroSec = $('[data-module="hero"]');
if (heroSec) {
  try {
    initHeroSection(heroSec, ctx);
    heroSec.dataset.ready = '1';
  } catch (err) {
    console.warn('[u1] module "hero" failed', err);
    heroSec.dataset.ready = '0';
  }
  try { initHeroStage(heroSec, ctx); } catch (err) { console.warn('[u1] hero stage failed', err); }
}

initLookDraft(ctx);

let restStarted = false;
function loadRest() {
  if (restStarted) return;
  restStarted = true;
  import('./boot-rest.js')
    .then(({ bootRest }) => bootRest(ctx))
    .catch((err) => console.warn('[u1] deferred boot failed', err));
}

const deepTarget = location.hash && location.hash !== '#hero' && location.hash !== '#main';
if (!heroSec || deepTarget || reduced()) {
  loadRest();
} else {
  const onIntent = () => loadRest();
  addEventListener('scroll', onIntent, { passive: true, once: true });
  addEventListener('wheel', onIntent, { passive: true, once: true });
  addEventListener('touchstart', onIntent, { passive: true, once: true });
  addEventListener('keydown', onIntent, { passive: true, once: true });
  heroArmed.then(() => setTimeout(loadRest, 950));
}

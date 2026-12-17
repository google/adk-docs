// u1 · unified card & cell hover driver: extends #teams's settled-cell glass + pointer-tracking sheen + spring tilt
// treatment consistently across #uses (Matrix & Ledger), #start footer (Option 1 & Option 2 Blueprint), #how step
// nodes, code cards (#control/#models/#languages/#deploy), and #faq rows.
// - One shared idle-stopping rAF loop (util.frames); runs only while cards animate and stops completely at rest.
// - Critically damped springs matching js/teams.js (stiffness 120 for hover fade, 80 for pointer tracking).
// - Lazy .ch-glass > .ch-sheen DOM creation on hover/focus, completely removed with all inline transforms cleared on
//   retire so rest layout, text sharpness, trim-gen reveals, and layout option switches stay spotless.
// - Respects prefers-reduced-motion, touch/coarse pointers, [inert] variant panels, keyboard :focus-visible, and scroll.
import { clamp, frames, onReducedChange, reduced, spring } from './util.js';

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const f2 = (n) => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 100) / 100);
const f4 = (n) => Math.round(n * 10000) / 10000;

// Ordered most-specific first; first matching rule defines each surface's calibrated physics & glass variant.
const PROFILES = [
  {
    sel: 'html[data-uses-opt="2"] #uses .use',
    variant: '',
    maxDeg: 0.9,
    persp: 1400,
    scale: 0.004,
    parallax: 2.5,
    parallaxSel: '.use-vis',
    sheenScale: 0.72,
    minSheen: 320,
    maxSheen: 520,
  },
  {
    sel: '#uses .use',
    variant: '',
    maxDeg: 2.2,
    persp: 1100,
    scale: 0.01,
    parallax: 3,
    parallaxSel: '.use-vis',
    sheenScale: 0.92,
    minSheen: 320,
    maxSheen: 520,
  },
  {
    sel: '#start .foot-link, #start .fv2-sdk',
    variant: '',
    maxDeg: 5.5,
    persp: 760,
    scale: 0.025,
    parallax: 2.5,
    parallaxSel: '.fl-top, .fl-name, .fv2-sdk-top, .fv2-sdk-name',
    sheenScale: 1.35,
    minSheen: 240,
    maxSheen: 360,
  },
  {
    sel: '#how .how-n',
    variant: 'ch-glass--flush',
    maxDeg: 0,
    persp: 0,
    scale: 0,
    parallax: 2,
    parallaxSel: '.how-ic, .how-nt',
    sheenScale: 1.5,
    minSheen: 180,
    maxSheen: 260,
  },
  {
    sel: ':is(#control, #models, #languages, #deploy) .code',
    variant: 'ch-glass--code',
    maxDeg: 0,
    persp: 0,
    scale: 0,
    parallax: 0,
    parallaxSel: '',
    sheenScale: 0.75,
    minSheen: 380,
    maxSheen: 620,
  },
  {
    sel: '#faq :is(.faq-btn, .faq-ask-row)',
    variant: 'ch-glass--row',
    maxDeg: 0,
    persp: 0,
    scale: 0,
    parallax: 0,
    parallaxSel: '',
    sheenScale: 0.6,
    minSheen: 300,
    maxSheen: 480,
  },
];

const SEL = PROFILES.map((p) => p.sel).join(', ');

function makeLayer(cls) {
  const s = document.createElement('span');
  s.className = cls;
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('data-t-generate-skip', '');
  return s;
}

export function init(doc = document) {
  const live = new Set();
  const stateMap = new WeakMap();
  let hoverEl = null;
  let focusEl = null;
  let cx = 0;
  let cy = 0;
  let inside = false;

  const ok = () => !reduced() && finePointer.matches;

  const findTarget = (node) => {
    if (!node || node.nodeType !== 1) return null;
    const el = node.closest(SEL);
    if (!el || el.closest('[inert]')) return null;
    return el;
  };

  const profileOf = (el) => PROFILES.find((p) => el.matches(p.sel)) || null;

  const uvOf = (el) => {
    if (el !== hoverEl) return [0, 0];
    const r = el.getBoundingClientRect();
    return [
      clamp(((cx - r.left) / (r.width || 1)) * 2 - 1, -1, 1),
      clamp(((cy - r.top) / (r.height || 1)) * 2 - 1, -1, 1),
    ];
  };

  const ensureEntry = (el) => {
    let entry = stateMap.get(el);
    if (entry) return entry;
    const prof = profileOf(el);
    if (!prof) return null;

    const glass = makeLayer(prof.variant ? `ch-glass ${prof.variant}` : 'ch-glass');
    const sheen = makeLayer('ch-sheen');
    glass.append(sheen);
    el.prepend(glass);

    const parallaxEls = prof.parallax && prof.parallaxSel
      ? [...el.querySelectorAll(prof.parallaxSel)]
      : [];

    const [u, v] = uvOf(el);
    entry = {
      el,
      prof,
      glass,
      sheen,
      parallaxEls,
      lastSize: 0,
      h: spring(0, { stiffness: 120 }),
      u: spring(u, { stiffness: 80 }),
      v: spring(v, { stiffness: 80 }),
    };
    stateMap.set(el, entry);
    el.classList.add('is-ch-live');
    return entry;
  };

  const retire = (el) => {
    const entry = stateMap.get(el);
    if (entry) {
      entry.glass.remove();
      for (const pEl of entry.parallaxEls) {
        pEl.style.removeProperty('transform');
        if (pEl.getAttribute('style') === '') pEl.removeAttribute('style');
      }
      stateMap.delete(el);
    }
    el.classList.remove('is-ch-live');
    live.delete(el);
  };

  const loop = frames((dt) => {
    for (const el of [...live]) {
      const entry = stateMap.get(el);
      if (!entry || !el.isConnected || el.closest('[inert]')) {
        retire(el);
        continue;
      }
      entry.h.step(dt);
      entry.u.step(dt);
      entry.v.step(dt);

      if (entry.h.target === 0 && entry.h.value < 2e-3 && Math.abs(entry.h.velocity) < 2e-2) {
        retire(el);
        continue;
      }

      const h = clamp(entry.h.value);
      const u = entry.u.value;
      const v = entry.v.value;
      const { prof, glass, sheen, parallaxEls } = entry;
      const r = el.getBoundingClientRect();
      const gw = glass.offsetWidth || r.width;
      const gh = glass.offsetHeight || r.height;
      const diag = Math.hypot(r.width, r.height);
      const size = Math.round(clamp(diag * prof.sheenScale, prof.minSheen, prof.maxSheen));

      if (size !== entry.lastSize) {
        entry.lastSize = size;
        glass.style.setProperty('--ch-sheen-size', `${size}px`);
      }
      glass.style.opacity = String(f4(h));

      if (prof.maxDeg > 0 && prof.persp > 0) {
        const rx = f2(-v * prof.maxDeg * h);
        const ry = f2(u * prof.maxDeg * h);
        const sc = f4(1 - prof.scale * h);
        glass.style.transform = `perspective(${prof.persp}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc})`;
      }

      sheen.style.transform = `translate3d(${f2(((u + 1) / 2) * gw)}px, ${f2(((v + 1) / 2) * gh)}px, 0)`;

      if (prof.parallax && parallaxEls.length) {
        const px = f2(u * prof.parallax * h);
        const py = f2(v * prof.parallax * h);
        const tr = `translate3d(${px}px, ${py}px, 0)`;
        for (const pEl of parallaxEls) pEl.style.transform = tr;
      }
    }
    return live.size > 0;
  });

  const update = () => {
    if (!ok()) {
      reset();
      return;
    }
    const want = new Set(
      [hoverEl, focusEl].filter((el) => el && el.isConnected && !el.closest('[inert]')),
    );
    for (const el of want) {
      if (!live.has(el)) {
        const entry = ensureEntry(el);
        if (entry) live.add(el);
      }
    }
    for (const el of live) {
      const entry = stateMap.get(el);
      if (!entry) continue;
      const on = want.has(el);
      entry.h.target = on ? 1 : 0;
      if (on) {
        const [u, v] = uvOf(el);
        entry.u.target = u;
        entry.v.target = v;
      }
    }
    if (live.size) loop.kick();
  };

  const repoint = () => {
    if (!inside) return;
    const hit = doc.elementFromPoint?.(cx, cy);
    const next = findTarget(hit);
    if (next !== hoverEl) hoverEl = next;
    update();
  };

  function reset() {
    loop.stop();
    hoverEl = null;
    focusEl = null;
    inside = false;
    for (const el of [...live]) retire(el);
  }

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    inside = true;
    cx = e.clientX;
    cy = e.clientY;
    hoverEl = findTarget(e.target);
    update();
  };

  const onOut = (e) => {
    if (e.pointerType === 'touch') return;
    if (!e.relatedTarget) {
      inside = false;
      hoverEl = null;
      update();
    }
  };

  const onDown = (e) => {
    if (e.pointerType === 'touch') reset();
  };

  const onFocusIn = (e) => {
    const el = findTarget(e.target);
    let visibleFocus = false;
    try { visibleFocus = Boolean(e.target?.matches?.(':focus-visible')); } catch { visibleFocus = false; }
    focusEl = el && visibleFocus ? el : null;
    update();
  };

  const onFocusOut = (e) => {
    if (!findTarget(e.relatedTarget)) {
      focusEl = null;
      update();
    }
  };

  const onScroll = () => {
    if (inside) repoint();
  };

  const onTweak = () => {
    reset();
  };

  const onVisibility = () => {
    if (doc.hidden) reset();
  };

  doc.addEventListener('pointerover', onMove, { passive: true });
  doc.addEventListener('pointermove', onMove, { passive: true });
  doc.addEventListener('pointerout', onOut, { passive: true });
  doc.addEventListener('pointerdown', onDown, { passive: true });
  doc.addEventListener('focusin', onFocusIn);
  doc.addEventListener('focusout', onFocusOut);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('blur', reset);
  doc.addEventListener('visibilitychange', onVisibility);
  doc.addEventListener('u1:tweak', onTweak);
  onReducedChange(update);
  finePointer.addEventListener?.('change', update);

  const api = Object.freeze({
    get liveCount() { return live.size; },
    get running() { return loop.running; },
    reset,
  });
  Object.defineProperty(window, '__u1CardHover', {
    value: api,
    configurable: true,
    enumerable: false,
    writable: false,
  });

  return api;
}

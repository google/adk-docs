// u1 · scroll-tabs: natural-height scroll-driven tab progression for tabbed sections
// (#control, #models, #languages, #deploy).
//
// Sections keep their natural content height with shared --section-pad (never full-screen sticky pins).
// Vertical scroll smoothly steps through every tab forward and backward while the section's content (.wrap)
// travels through the readable viewport. Direct click / keyboard selection locks the user's chosen tab until
// they actively scroll away in a direction that changes tabs (or the section leaves the viewport).
// One shared rAF loop serves all sections and sleeps completely when idle or off-screen.

const TAU = 0.09; // seconds: calm smoothing toward scroll position
const EPS = 2e-4;
const NEAR = '50% 0px 50% 0px';
const USER_LOCK_PX = 44; // viewport travel required after a user tab click before scroll retakes control

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mqReduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const isReduced = () => !!mqReduce.matches;

function headerH() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--header-h').trim();
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : 64;
}

const items = new Set();
let raf = 0;
let last = 0;
let listening = false;

function anyNear() {
  for (const it of items) if (it.near) return true;
  return false;
}
function wake() {
  if (!raf && !isReduced() && anyNear()) raf = requestAnimationFrame(frame);
}
function onScroll() {
  if (isReduced()) return;
  for (const it of items) if (!it.near) it.far();
  wake();
}
function onResize() {
  for (const it of items) it.refresh();
  wake();
}
function frame(now) {
  raf = 0;
  if (isReduced()) { last = 0; return; }
  const dt = last ? Math.min((now - last) / 1000, 0.25) : 1 / 60;
  last = now;
  let busy = false;
  for (const it of items) if (it.near && it.tick(dt)) busy = true;
  if (busy) raf = requestAnimationFrame(frame);
  else last = 0;
}
function listen() {
  if (listening) return;
  listening = true;
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize, { passive: true });
  mqReduce.addEventListener?.('change', () => {
    for (const it of items) it.onReduce();
    wake();
  });
}

/**
 * Attach natural-height scroll-driven tab stepping to a tabbed section.
 * @param {HTMLElement} section
 * @param {{ steps: number, list?: HTMLElement, onUpdate?: (st: object) => void }} o
 */
export function attachScrollTabs(section, o = {}) {
  const steps = Math.max(2, o.steps || Number(section.dataset.steps) || 4);
  const wrap = section.querySelector(':scope > .wrap') || section.querySelector('.wrap') || section;
  const list = o.list || section.querySelector('[role="tablist"]');

  let near = false;
  let target = 0;
  let shown = 0;
  let lastTarget = null;
  let dir = 1;
  let emitted = NaN;
  let locked = false;
  let lockTop = 0;
  let lockedIdx = 0;

  // Compute the viewport Y endpoints for wrap's vertical center so all transitions occur while
  // the tabs and code card remain clearly visible below the sticky header.
  function bounds() {
    const h = headerH();
    const vh = innerHeight || 900;
    const avail = Math.max(1, vh - h);
    const wr = wrap.getBoundingClientRect();
    const wrapH = wr.height || 400;
    const tabsOff = list ? Math.max(0, list.getBoundingClientRect().top - wr.top) : 96;
    const startMid = Math.min(vh - Math.min(wrapH * 0.42, avail * 0.34), h + avail * 0.68);
    const minEndMid = h + 12 + wrapH * 0.5 - tabsOff;
    const endMid = Math.min(startMid - 120, Math.max(minEndMid, h + avail * 0.22));
    return { wr, wrapMid: wr.top + wrapH * 0.5, startMid, endMid };
  }

  function readTarget() {
    const { wrapMid, startMid, endMid } = bounds();
    const span = Math.max(1, startMid - endMid);
    return clamp((startMid - wrapMid) / span, 0, 1) * (steps - 1);
  }

  function emit(force = false, { snap = false } = {}) {
    if (!force && shown === emitted) return;
    emitted = shown;
    const x = clamp(shown, 0, steps - 1);
    const nearStep = Math.round(x);
    section.dataset.x = x.toFixed(3);
    section.dataset.near = String(nearStep);
    o.onUpdate?.({ x, near: nearStep, dir, snap, locked });
  }

  function checkUnlock(rawTarget) {
    if (!locked) return false;
    const curTop = wrap.getBoundingClientRect().top;
    const moved = lockTop - curTop; // > 0 when scrolling down, < 0 when scrolling up
    if (Math.abs(moved) < USER_LOCK_PX) return true;
    const wantStep = Math.round(rawTarget);
    // Resume scroll control once scrolling moves past a tab boundary in the scroll direction.
    if ((moved > 0 && wantStep > lockedIdx) || (moved < 0 && wantStep < lockedIdx)) {
      locked = false;
      return false;
    }
    return true;
  }

  function tick(dt) {
    if (isReduced()) return false;
    target = readTarget();
    if (lastTarget !== null && target !== lastTarget) dir = target > lastTarget ? 1 : -1;
    lastTarget = target;
    if (checkUnlock(target)) return false;
    shown += (target - shown) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(target - shown) < EPS) shown = target;
    emit(false);
    return shown !== target;
  }

  function snap() {
    if (isReduced()) return;
    target = shown = readTarget();
    lastTarget = target;
    if (locked) return;
    emit(true, { snap: true });
  }

  function restY(k) {
    const { wrapMid, startMid, endMid } = bounds();
    const frac = clamp(k, 0, steps - 1) / (steps - 1);
    const desiredMid = startMid - frac * (startMid - endMid);
    return Math.max(0, Math.round(scrollY + (wrapMid - desiredMid)));
  }

  const it = {
    get near() { return near; },
    tick,
    refresh() {
      if (isReduced()) return;
      if (!locked) {
        target = shown = readTarget();
        lastTarget = target;
        emit(false, { snap: true });
      }
    },
    far() {
      if (locked) locked = false;
      const t = readTarget();
      if (t !== shown) {
        target = shown = t;
        lastTarget = t;
        emit(false, { snap: true });
      }
    },
    onReduce() {
      if (isReduced()) {
        delete section.dataset.x;
        delete section.dataset.near;
      } else {
        snap();
      }
    },
  };

  listen();
  items.add(it);

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      near = e.isIntersecting;
      if (!near) locked = false;
      if (!isReduced()) {
        if (!locked) {
          target = shown = readTarget();
          lastTarget = target;
          emit(false, { snap: true });
        }
        wake();
      }
    }, { rootMargin: NEAR });
    io.observe(section);
  } else {
    near = true;
  }

  // Initial sync without animation
  if (!isReduced()) {
    target = shown = readTarget();
    lastTarget = target;
    emit(true, { snap: true });
  }

  const ctl = {
    steps,
    get x() { return shown; },
    get near() { return Math.round(shown); },
    get locked() { return locked; },
    lockUser(idx) {
      locked = true;
      lockedIdx = clamp(idx, 0, steps - 1);
      lockTop = wrap.getBoundingClientRect().top;
      shown = target = lockedIdx;
      emitted = shown;
      section.dataset.x = shown.toFixed(3);
      section.dataset.near = String(lockedIdx);
    },
    unlockUser() { locked = false; },
    restY,
    refresh: it.refresh,
    settle: snap,
    destroy() {
      io?.disconnect();
      items.delete(it);
      delete section.scrollTabs;
    },
  };
  section.scrollTabs = ctl;
  return ctl;
}

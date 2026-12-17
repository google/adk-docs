// u1 · right-edge magnetic section ticker rail.
// Matches ACC's HomeTickRail (homeTickPhysics + HomeTickRail): 12px pitch, 16px × 2px rounded-full bars at rest
// (equal width; current stop at opacity 1, others at 0.2), critically-damped Gaussian magnetic expansion (28px × 3px)
// with smooth neighbor parting, and one floating inverse tooltip pill tracking the active stop.
import { reduced, onReducedChange } from './util.js';

const STOPS = [
  { id: 'hero', label: 'Overview' },
  { id: 'how', label: 'Workflow' },
  { id: 'teams', label: 'Teams' },
  { id: 'control', label: 'Control' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'models', label: 'Models' },
  { id: 'standards', label: 'Standards' },
  { id: 'languages', label: 'Languages' },
  { id: 'uses', label: 'Use cases' },
  { id: 'faq', label: 'Questions' },
  { id: 'start', label: 'Get started' },
];

// Critically-damped magnetic field constants (1:1 with ACC homeTickPhysics.ts)
const TICK_REST_WIDTH = 16;
const TICK_EXPANDED_WIDTH = 28;
const TICK_REST_HEIGHT = 2;
const TICK_EXPANDED_HEIGHT = 3;
const TICK_PITCH = 12;
const TICK_PAD_Y = 8;
const TICK_REST_OPACITY = 0.2;

const TICK_SPRING_OMEGA = 38;
const TICK_MORPH_OMEGA = 24;
const TICK_FIELD_SIGMA = 9.5;
const TICK_MAGNET_LOCK = 0.65;
const TICK_MAGNET_PULL = 0.3;
const TICK_PART_PX = 2.5;
const TICK_PART_DECAY = 0.45;

const MAX_DT_S = 0.032;
const REST_POS = 0.015;
const REST_VEL = 0.6;
const OPACITY_REST_POS = 0.004;
const OPACITY_REST_VEL = 0.08;

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

function stripHalfHeight(count) {
  return TICK_PAD_Y + (count * TICK_PITCH) / 2;
}

function tickHomeY(index) {
  return TICK_PAD_Y + (index + 0.5) * TICK_PITCH;
}

function nearestTickAt(pointerY, count) {
  if (count <= 0) return -1;
  const raw = Math.floor((pointerY - TICK_PAD_Y) / TICK_PITCH);
  return Math.max(0, Math.min(count - 1, raw));
}

function tickTargetsAt(count, current, activeIndex, pointerY, reduce) {
  const out = [];
  const hasActive = activeIndex >= 0 && activeIndex < count;
  if (!hasActive) {
    for (let i = 0; i < count; i++) {
      out.push({
        width: TICK_REST_WIDTH,
        height: TICK_REST_HEIGHT,
        y: 0,
        opacity: i === current ? 1 : TICK_REST_OPACITY,
      });
    }
    return out;
  }

  if (reduce) {
    for (let i = 0; i < count; i++) {
      const isHovered = i === activeIndex;
      out.push({
        width: isHovered ? TICK_EXPANDED_WIDTH : TICK_REST_WIDTH,
        height: isHovered ? TICK_EXPANDED_HEIGHT : TICK_REST_HEIGHT,
        y: 0,
        opacity: isHovered || i === current ? 1 : TICK_REST_OPACITY,
      });
    }
    return out;
  }

  const anchorY = tickHomeY(activeIndex);
  const py = pointerY == null ? anchorY : pointerY;
  const slotHalf = TICK_PITCH / 2;
  const delta = Math.max(-slotHalf, Math.min(slotHalf, py - anchorY));
  const focusY = anchorY + delta * (1 - TICK_MAGNET_LOCK);

  for (let i = 0; i < count; i++) {
    const isHovered = i === activeIndex;
    const dist = Math.abs(focusY - tickHomeY(i));
    const bell = dist > TICK_FIELD_SIGMA * 3.2
      ? 0
      : Math.exp(-(dist * dist) / (2 * TICK_FIELD_SIGMA * TICK_FIELD_SIGMA));
    const weight = isHovered ? 1 : bell;
    const steps = i - activeIndex;
    const y = isHovered
      ? delta * TICK_MAGNET_PULL
      : Math.sign(steps) * TICK_PART_PX * Math.pow(TICK_PART_DECAY, Math.abs(steps) - 1);
    const baseOpacity = i === current ? 1 : TICK_REST_OPACITY;
    const hoverOpacity = TICK_REST_OPACITY + (1 - TICK_REST_OPACITY) * (isHovered ? 1 : weight * 0.55);

    out.push({
      width: TICK_REST_WIDTH + (TICK_EXPANDED_WIDTH - TICK_REST_WIDTH) * weight,
      height: TICK_REST_HEIGHT + (TICK_EXPANDED_HEIGHT - TICK_REST_HEIGHT) * (isHovered ? 1 : weight * weight),
      y,
      opacity: Math.max(baseOpacity, hoverOpacity),
    });
  }
  return out;
}

function stepChannel(pos, vel, target, omega, dt, restPos = REST_POS, restVel = REST_VEL) {
  const d0 = pos - target;
  if (Math.abs(d0) <= restPos && Math.abs(vel) <= restVel) return [target, 0, false];
  if (dt <= 0) return [pos, vel, true];
  const e = Math.exp(-omega * dt);
  const k = vel + omega * d0;
  const d1 = (d0 + k * dt) * e;
  const v1 = (vel - omega * k * dt) * e;
  if (Math.abs(d1) <= restPos && Math.abs(v1) <= restVel) return [target, 0, false];
  return [target + d1, v1, true];
}

function createTickPhysics(omega = TICK_SPRING_OMEGA) {
  const ticks = [];
  let labelPos = tickHomeY(0);
  let labelVel = 0;
  let labelPlaced = false;

  function sync(count, current) {
    while (ticks.length > count) ticks.pop();
    while (ticks.length < count) {
      const i = ticks.length;
      ticks.push({
        width: TICK_REST_WIDTH, widthV: 0,
        height: TICK_REST_HEIGHT, heightV: 0,
        y: 0, yV: 0,
        opacity: i === current ? 1 : TICK_REST_OPACITY, opacityV: 0,
      });
    }
  }

  function step(dtMs, count, current, activeIndex, pointerY, reduce = false) {
    sync(count, current);
    const targets = tickTargetsAt(count, current, activeIndex, pointerY, reduce);
    const dt = Math.min(MAX_DT_S, Math.max(0, dtMs / 1000));
    const hasActive = activeIndex >= 0 && activeIndex < count;
    const tickOmega = hasActive ? omega : TICK_MORPH_OMEGA;
    let anyMoving = false;

    for (let i = 0; i < count; i++) {
      const f = ticks[i];
      const t = targets[i];
      if (reduce) {
        f.width = t.width; f.widthV = 0;
        f.height = t.height; f.heightV = 0;
        f.y = t.y; f.yV = 0;
        f.opacity = t.opacity; f.opacityV = 0;
        continue;
      }
      const [w, wV, wM] = stepChannel(f.width, f.widthV, t.width, tickOmega, dt);
      const [h, hV, hM] = stepChannel(f.height, f.heightV, t.height, tickOmega, dt);
      const [y, yV, yM] = stepChannel(f.y, f.yV, t.y, omega, dt);
      const [o, oV, oM] = stepChannel(f.opacity, f.opacityV, t.opacity, tickOmega, dt, OPACITY_REST_POS, OPACITY_REST_VEL);
      f.width = w; f.widthV = wV;
      f.height = h; f.heightV = hV;
      f.y = y; f.yV = yV;
      f.opacity = o; f.opacityV = oV;
      if (wM || hM || yM || oM) anyMoving = true;
    }

    if (!hasActive) {
      labelPlaced = false;
      labelVel = 0;
    } else {
      const targetLabelY = tickHomeY(activeIndex) + ticks[activeIndex].y;
      if (!labelPlaced || reduce) {
        labelPos = targetLabelY;
        labelVel = 0;
        labelPlaced = true;
      } else {
        const [ly, lyV, lM] = stepChannel(labelPos, labelVel, targetLabelY, omega, dt);
        labelPos = ly;
        labelVel = lyV;
        if (lM) anyMoving = true;
      }
    }

    return { ticks, labelY: labelPos, moving: anyMoving };
  }

  return { sync, step };
}

function currentStopOf(tops, line, atTop, atFoot) {
  if (tops.length === 0) return -1;
  if (atTop) return 0;
  if (atFoot) return tops.length - 1;
  let at = 0;
  for (let i = 0; i < tops.length; i++) {
    if (tops[i] <= line) at = i;
  }
  return at;
}

function headerHeight() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--header-h').trim();
  return parseFloat(raw) || 64;
}

function targetScrollY(el) {
  if (el.id === 'hero') return 0;
  const h = headerHeight();
  if (el.id === 'how' && el.howStory && typeof el.howStory.restY === 'function') {
    return Math.max(0, Math.round(el.howStory.restY(0)));
  }
  if (el.scrolly && el.scrolly.pinned && typeof el.scrolly.restY === 'function') {
    return Math.max(0, Math.round(el.scrolly.restY(0)));
  }
  const top = el.getBoundingClientRect().top + scrollY;
  if (el.hasAttribute('data-pin-on')) {
    const stageH = Math.max(1, innerHeight - h);
    return Math.max(0, Math.round(top - h + 0.2 * stageH));
  }
  if (el.id === 'how') {
    const padTop = parseFloat(getComputedStyle(el).paddingTop) || 0;
    return Math.max(0, Math.round(top - Math.max(0, h + 16 - padTop)));
  }
  if (el.id === 'start') {
    const maxY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    return Math.min(maxY, Math.max(0, Math.round(top)));
  }
  return Math.max(0, Math.round(top - h - 16));
}

export function init() {
  const stops = STOPS
    .map((s) => ({ ...s, el: document.getElementById(s.id) }))
    .filter((s) => s.el);

  // Single-section lab pages do not show a section-jump rail.
  if (stops.length < 2) return null;

  const existing = document.getElementById('u1-rail');
  if (existing) existing.remove();

  const nav = document.createElement('nav');
  nav.id = 'u1-rail';
  nav.className = 'rail';
  nav.setAttribute('aria-label', 'Page sections');
  nav.dataset.rail = '';

  const carrier = document.createElement('div');
  carrier.className = 'rail-carrier';
  carrier.dataset.railCarrier = '';
  carrier.style.transform = `translate3d(0, ${(-stripHalfHeight(stops.length)).toFixed(2)}px, 0)`;

  const labelEl = document.createElement('div');
  labelEl.id = 'u1-rail-label';
  labelEl.className = 'rail-label';
  labelEl.setAttribute('role', 'tooltip');
  labelEl.dataset.railLabel = '';
  labelEl.hidden = true;

  const strip = document.createElement('div');
  strip.className = 'rail-ticks';
  strip.dataset.railTicks = '';

  const state = {
    count: stops.length,
    current: 0,
    hovered: -1,
    focused: -1,
    dismissed: false,
    reduce: reduced(),
    pointerY: null,
    pointerPress: false,
    jumpedTo: null,
    raf: null,
    lastTime: null,
    readReq: null,
    settled: false,
  };

  const physics = createTickPhysics();
  const buttons = [];
  const bars = [];

  stops.forEach((stop, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rail-tick';
    b.setAttribute('aria-label', stop.label);
    b.tabIndex = i === 0 ? 0 : -1;
    b.dataset.railTick = String(i);
    b.dataset.railStop = stop.id;

    const bar = document.createElement('span');
    bar.className = 'rail-bar';
    bar.setAttribute('aria-hidden', 'true');
    bar.dataset.railBar = '';

    b.append(bar);
    strip.append(b);

    buttons.push(b);
    bars.push(bar);
  });

  carrier.append(labelEl, strip);
  nav.append(carrier);
  (document.getElementById('adk-home-portal') || document.body).append(nav);

  const active = () => {
    if (state.hovered >= 0 && state.hovered < state.count) return state.hovered;
    if (state.focused >= 0 && state.focused < state.count) return state.focused;
    return -1;
  };

  function paint(dtMs, snap) {
    const act = active();
    const r = physics.step(dtMs, state.count, state.current, act, state.pointerY, snap || state.reduce);
    for (let i = 0; i < state.count; i++) {
      const f = r.ticks[i];
      const bs = bars[i].style;
      bs.width = `${f.width.toFixed(2)}px`;
      bs.height = `${f.height.toFixed(2)}px`;
      bs.opacity = f.opacity.toFixed(3);
      bs.transform = f.y !== 0 ? `translate3d(0, ${f.y.toFixed(2)}px, 0)` : '';
    }
    if (!state.dismissed && act >= 0) {
      labelEl.style.top = `${r.labelY.toFixed(2)}px`;
    }
    return r.moving;
  }

  function stopLoop() {
    if (state.raf !== null) cancelAnimationFrame(state.raf);
    state.raf = null;
    state.lastTime = null;
  }

  function frame(now) {
    const prev = state.lastTime === null ? now - 16.67 : state.lastTime;
    state.lastTime = now;
    if (paint(now - prev, false)) {
      state.raf = requestAnimationFrame(frame);
    } else {
      state.raf = null;
      state.lastTime = null;
    }
  }

  function kick() {
    if (state.reduce) {
      stopLoop();
      paint(0, true);
      return;
    }
    if (state.raf !== null) return;
    state.raf = requestAnimationFrame(frame);
  }

  let escapeOn = false;
  function onDocEscape(e) {
    if (e.key !== 'Escape' || state.dismissed || active() < 0) return;
    e.preventDefault();
    state.dismissed = true;
    render();
  }
  function listenEscape(on) {
    if (on === escapeOn) return;
    escapeOn = on;
    if (on) document.addEventListener('keydown', onDocEscape);
    else document.removeEventListener('keydown', onDocEscape);
  }

  function render() {
    const act = active();
    const shownStop = !state.dismissed && act >= 0 ? stops[act] : null;
    const tabStop = state.focused >= 0 && state.focused < state.count
      ? state.focused
      : Math.max(0, Math.min(state.count - 1, state.current));
    for (let i = 0; i < state.count; i++) {
      const b = buttons[i];
      b.tabIndex = i === tabStop ? 0 : -1;
      if (i === state.current) {
        b.setAttribute('aria-current', 'true');
        b.dataset.current = 'true';
      } else {
        b.removeAttribute('aria-current');
        delete b.dataset.current;
      }
      if (i === act) b.dataset.active = 'true';
      else delete b.dataset.active;
      if (shownStop && i === act) b.setAttribute('aria-describedby', labelEl.id);
      else b.removeAttribute('aria-describedby');
    }

    if (shownStop) {
      labelEl.textContent = shownStop.label;
      labelEl.hidden = false;
    } else {
      labelEl.hidden = true;
    }
    listenEscape(Boolean(shownStop));

    if (!state.settled) {
      state.settled = true;
      paint(0, true);
      return;
    }
    // Paint frame 0 synchronously so tooltip placement snaps on first open with zero 1-frame jump.
    const moving = paint(0, state.reduce);
    if (moving && !state.reduce) kick();
    else stopLoop();
  }

  function clearJump() {
    state.jumpedTo = null;
  }

  function read() {
    state.readReq = null;
    let next;
    const jumped = state.jumpedTo ? stops.findIndex((s) => s.id === state.jumpedTo) : -1;
    if (jumped >= 0) {
      next = jumped;
    } else {
      const de = document.documentElement;
      const vh = innerHeight;
      const canScroll = de.scrollHeight > vh + 2;
      if (!canScroll) {
        next = 0;
      } else {
        const tops = stops.map((s) => s.el.getBoundingClientRect().top);
        const atTop = scrollY <= 24;
        const atFoot = scrollY + vh >= de.scrollHeight - 4;
        next = currentStopOf(tops, vh * 0.42, atTop, atFoot);
      }
    }
    if (!state.settled || next !== state.current) {
      state.current = next;
      render();
    }
  }

  function soon() {
    if (state.readReq === null) state.readReq = requestAnimationFrame(read);
  }

  function byHand() {
    if (state.jumpedTo === null) return;
    clearJump();
    soon();
  }

  function go(id) {
    const idx = stops.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    const el = stops[idx].el;
    clearJump();
    state.jumpedTo = id;
    state.current = idx;
    const top = targetScrollY(el);
    window.scrollTo({ top, behavior: state.reduce ? 'instant' : 'smooth' });

    const heading = document.getElementById(el.getAttribute('aria-labelledby') || '') || el.querySelector('h1, h2');
    const focusTarget = heading && !heading.classList.contains('sr-only') ? heading : el;
    if (focusTarget) {
      if (!focusTarget.hasAttribute('tabindex')) focusTarget.setAttribute('tabindex', '-1');
      focusTarget.focus({ preventScroll: true });
    }
    state.focused = -1;
    render();
    return true;
  }

  function focusTick(idx) {
    const wrapped = ((idx % state.count) + state.count) % state.count;
    state.pointerPress = false;
    state.dismissed = false;
    state.focused = wrapped;
    render();
    buttons[wrapped].focus();
  }

  function onPointer(e) {
    if (e.pointerType === 'touch') return;
    const rect = strip.getBoundingClientRect();
    const hasLayout = rect.height > 0;
    const btn = e.target && e.target.closest ? e.target.closest('[data-rail-tick]') : null;
    const domIdx = btn ? Number(btn.dataset.railTick) : -1;
    const y = hasLayout ? e.clientY - rect.top : domIdx >= 0 ? tickHomeY(domIdx) : 0;
    const idx = hasLayout ? nearestTickAt(y, state.count) : domIdx;
    state.pointerY = y;
    const wasDismissed = state.dismissed;
    if (wasDismissed) state.dismissed = false;
    const changed = idx !== state.hovered || wasDismissed;
    state.hovered = idx;
    if (changed) render();
    else kick();
  }

  function onPointerLeave(e) {
    if (e.pointerType === 'touch') return;
    state.pointerY = null;
    state.hovered = -1;
    state.dismissed = false;
    render();
  }

  function onStripClick(e) {
    if (!e.target.closest('[data-rail-tick]') && state.hovered >= 0 && stops[state.hovered]) {
      go(stops[state.hovered].id);
    }
  }

  function onStripKey(e) {
    const tabStop = state.focused >= 0 ? state.focused : Math.max(0, Math.min(state.count - 1, state.current));
    if (e.key === 'ArrowDown') { e.preventDefault(); focusTick(tabStop + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusTick(tabStop - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusTick(0); }
    else if (e.key === 'End') { e.preventDefault(); focusTick(state.count - 1); }
  }

  function onTickPointerDown() { state.pointerPress = true; }

  function onTickFocus(e) {
    const i = Number(e.currentTarget.dataset.railTick);
    const fromPointer = state.pointerPress;
    state.pointerPress = false;
    if (!fromPointer) {
      state.dismissed = false;
      state.focused = i;
      render();
    }
  }

  function onTickBlur(e) {
    const i = Number(e.currentTarget.dataset.railTick);
    state.pointerPress = false;
    if (state.focused === i) {
      state.focused = -1;
      render();
    }
  }

  function onTickClick(e) {
    go(stops[Number(e.currentTarget.dataset.railTick)].id);
  }

  function onWindowKey(e) {
    const t = e.target;
    if (!SCROLL_KEYS.has(e.key) || (t && strip.contains(t))) return;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    byHand();
  }

  function onDocPress(e) {
    if (e.target === document.documentElement) byHand();
  }

  function onReduce() {
    state.reduce = reduced();
    if (state.reduce) {
      stopLoop();
      paint(0, true);
    } else {
      kick();
    }
  }

  strip.addEventListener('pointerenter', onPointer);
  strip.addEventListener('pointermove', onPointer);
  strip.addEventListener('pointerleave', onPointerLeave);
  strip.addEventListener('click', onStripClick);
  strip.addEventListener('keydown', onStripKey);
  buttons.forEach((b) => {
    b.addEventListener('pointerdown', onTickPointerDown);
    b.addEventListener('focus', onTickFocus);
    b.addEventListener('blur', onTickBlur);
    b.addEventListener('click', onTickClick);
  });

  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon, { passive: true });
  addEventListener('hashchange', soon, { passive: true });
  addEventListener('wheel', byHand, { passive: true });
  addEventListener('touchmove', byHand, { passive: true });
  addEventListener('keydown', onWindowKey, true);
  document.addEventListener('pointerdown', onDocPress);
  onReducedChange(onReduce);

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
  ro?.observe(document.body);

  read();

  function destroy() {
    stopLoop();
    clearJump();
    listenEscape(false);
    if (state.readReq !== null) cancelAnimationFrame(state.readReq);
    removeEventListener('scroll', soon);
    removeEventListener('resize', soon);
    removeEventListener('hashchange', soon);
    removeEventListener('wheel', byHand);
    removeEventListener('touchmove', byHand);
    removeEventListener('keydown', onWindowKey, true);
    document.removeEventListener('pointerdown', onDocPress);
    ro?.disconnect();
    nav.remove();
  }

  const api = {
    go,
    current: () => (state.current >= 0 ? stops[state.current].id : null),
    stops: () => stops.map(({ id, label }) => ({ id, label })),
    destroy,
  };
  window.u1Rail = api;
  return api;
}

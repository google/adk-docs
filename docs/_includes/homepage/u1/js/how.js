// u1 · how (Agent Graph): 8-node governed-run diagram with reversible scroll-driven playback.
// Topology (8 nodes on a 6 x 3 grid):
//   Request -> Triage -> [Tool call || Model] (+ skipped Code rule) -> Policy check -> Approve -> Resolved.
// Vertical scroll draws every active blue edge in sequence, pauses in yellow at Approve (human review),
// then approves blue into Resolved and lights the Audit trail events. Scrolling back up rewinds every step.
// Clicking Approve, Replay, or any node transitions smoothly in place without scrolling, and unlocks back
// to scroll when the visitor scrolls away. All edges are measured via layout offsets (immune to transforms).
import { $, $$, clamp, lerp, damp, frames, reduced, onReducedChange } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
const CAPTIONS = [
  'The model picks the route.',
  'Your rule pauses the run.',
  'A person approves.',
  'Every step is an event.',
];

const EDGES = [
  { id: 'e1', from: 'req', to: 'tri' },
  { id: 'e2a', from: 'tri', to: 'tool' },
  { id: 'e2b', from: 'tri', to: 'model' },
  { id: 'e2c', from: 'tri', to: 'code', skip: true },
  { id: 'e3a', from: 'tool', to: 'policy' },
  { id: 'e3b', from: 'model', to: 'policy' },
  { id: 'e4', from: 'policy', to: 'ok' },
  { id: 'e5', from: 'ok', to: 'done' },
  { id: 'e6', from: 'code', to: 'done', skip: true, under: true },
];

const TAU = 0.085;       // calm, responsive scroll damping (matches scroll-tabs.js)
const LAMBDA = 1 / TAU;
const EPS = 0.0012;
const MANUAL_DUR = 0.48; // seconds for Approve / node click transition
const REPLAY_DUR = 0.68; // seconds for Replay click transition
const UNLOCK_PX = 60;    // scroll travel before scroll retakes control after a manual click
const GATE_HOLD_P = 0.54;

// Story beats over p in [0, 1] (centered viewport landing sits at p ~ 0.50, squarely inside the Approve pause hold)
const E1 = [0.02, 0.12];   // Request -> Triage
const E2 = [0.13, 0.25];   // Triage -> Tool call || Model
const E3 = [0.26, 0.37];   // Tool call || Model -> Policy check
const E4 = [0.38, 0.47];   // Policy check -> Approve (enters yellow pause hold)
const DONE_P = 0.68;       // Human approval moment (Approve turns green, tool_confirm lights)
const E5 = [0.70, 0.90];   // Approve -> Resolved (state_delta lights)

// Target progress when clicking a specific node to preview up to that step
const NODE_PREVIEW_P = {
  req: 0.04,
  tri: 0.13,
  tool: 0.26,
  model: 0.26,
  code: 0.26,
  policy: 0.38,
  ok: GATE_HOLD_P,
  done: 1,
};

const smoother = (t) => {
  const c = clamp(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};
const ramp = (v, a, b) => clamp((v - a) / (b - a));
const sramp = (v, [a, b]) => smoother(ramp(v, a, b));
const f1 = (v) => v.toFixed(1);

function headerH() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--header-h').trim();
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : 64;
}

/** Measure el's layout box in ancestor's padding-box space, immune to CSS transforms (e.g. blur entrance lift). */
function relBox(el, ancestor) {
  let l = 0;
  let t = 0;
  let cur = el;
  while (cur && cur !== ancestor) {
    l += cur.offsetLeft;
    t += cur.offsetTop;
    cur = cur.offsetParent;
  }
  if (cur === ancestor) {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    return { l, r: l + w, t, b: t + h, w, h, cx: l + w / 2, cy: Math.round(t + h / 2) + 0.5 };
  }
  const sr = ancestor.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  return {
    l: b.left - sr.left,
    r: b.right - sr.left,
    t: b.top - sr.top,
    b: b.bottom - sr.top,
    w: b.width,
    h: b.height,
    cx: (b.left + b.right) / 2 - sr.left,
    cy: Math.round((b.top + b.bottom) / 2 - sr.top) + 0.5,
  };
}

export function init(section, ctx = {}) {
  const card = $('[data-how-card]', section) || section;
  const stage = $('[data-how-stage]', section);
  const box = $('[data-how-run]', section);
  const svg = $('[data-how-svg]', section);
  const nodeEls = $$('.how-n[data-id]', section);
  const evs = $$('[data-how-ev]', section);
  const caption = $('[data-how-caption]', section);
  const capWrap = $('[data-how-cap]', section);
  const capT = $('[data-how-cap-t]', section);
  const capS = $('[data-how-cap-s]', section);
  const approveBtn = $('[data-how-approve]', section);
  const replayBtn = $('[data-how-replay]', section);
  if (!stage || !box || !svg || nodeEls.length !== 8) return;

  const nodes = {};
  const nodeMeta = {};
  for (const el of nodeEls) {
    const id = el.dataset.id;
    nodes[id] = el;
    nodeMeta[id] = {
      t: $('.how-t', el)?.textContent?.trim() || id,
      s: $('.how-s', el)?.textContent?.trim() || '',
    };
  }
  if (!nodes.req || !nodes.tri || !nodes.tool || !nodes.model || !nodes.code || !nodes.policy || !nodes.ok || !nodes.done) return;

  stage.setAttribute('tabindex', '-1');
  svg.replaceChildren();

  const paths = {}; // edge id -> { base, run, len, skip }
  let lastPainted = -1;
  let pinnedCapId = null;

  // Scroll & interactive state
  let shown = reduced() ? 1 : 0;
  let target = shown;
  let manual = null; // { from, to, elapsed, dur, lockScrollY }
  let near = true;

  function layout() {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (w < 2 || h < 2) return false;
    svg.setAttribute('viewBox', `0 0 ${f1(w)} ${f1(h)}`);

    const R = {};
    for (const [id, el] of Object.entries(nodes)) {
      R[id] = relBox(el, box);
    }

    for (const e of EDGES) {
      const a = R[e.from];
      const b = R[e.to];
      let d;
      if (e.under) {
        const rr = Math.max(4, Math.min(14, (a.cy - b.b) / 2, (b.cx - a.r) / 2));
        d = `M${f1(a.r)} ${a.cy}H${f1(b.cx - rr)}Q${f1(b.cx)} ${a.cy} ${f1(b.cx)} ${f1(a.cy - rr)}V${f1(b.b)}`;
      } else if (Math.abs(a.cy - b.cy) < 0.5) {
        d = `M${f1(a.r)} ${a.cy}H${f1(b.l)}`;
      } else {
        const mx = f1((a.r + b.l) / 2);
        d = `M${f1(a.r)} ${a.cy}C${mx} ${a.cy} ${mx} ${b.cy} ${f1(b.l)} ${b.cy}`;
      }

      let p = paths[e.id];
      if (!p) {
        const base = document.createElementNS(NS, 'path');
        base.setAttribute('class', e.skip ? 'how-e how-e--skip' : 'how-e');
        svg.insertBefore(base, svg.firstChild);
        let runEl = null;
        if (!e.skip) {
          runEl = document.createElementNS(NS, 'path');
          runEl.setAttribute('class', 'how-e-run');
          svg.appendChild(runEl);
        }
        p = paths[e.id] = { base, run: runEl, len: 1, skip: Boolean(e.skip) };
      }

      p.base.setAttribute('d', d);
      if (p.run) {
        p.run.setAttribute('d', d);
        p.len = Math.max(1, p.run.getTotalLength() + 1);
        p.run.style.strokeDasharray = `${p.len.toFixed(1)} ${(p.len + 24).toFixed(1)}`;
      }
    }

    lastPainted = -1;
    paint(shown);
    return true;
  }

  function bounds() {
    const h = headerH();
    const vh = innerHeight || 900;
    const avail = Math.max(1, vh - h);
    const cr = card.getBoundingClientRect();
    const cardH = cr.height || 380;
    const cardMid = cr.top + cardH * 0.5;
    // Symmetric around usable viewport center so centered landing hits the Approve pause hold (p ~ 0.50),
    // starts when the card is clearly visible below, and finishes with clean headroom below the sticky header.
    const mid = h + avail * 0.5;
    const upper = mid - (h + 52 + cardH * 0.5);
    const lower = (vh - Math.min(cardH * 0.25, avail * 0.18)) - mid;
    const halfSpan = Math.max(90, Math.min(avail * 0.28, 320, Math.max(90, upper), Math.max(90, lower)));
    return { cr, cardMid, startMid: mid + halfSpan, endMid: mid - halfSpan };
  }

  function canPageScroll() {
    return document.documentElement.scrollHeight > innerHeight + 40;
  }

  function readScrollTarget() {
    if (!canPageScroll()) return GATE_HOLD_P;
    const { cardMid, startMid, endMid } = bounds();
    return clamp((startMid - cardMid) / Math.max(1, startMid - endMid), 0, 1);
  }

  const setS = (el, s) => { if (el.dataset.s !== s) el.dataset.s = s; };
  const setLit = (el, on) => { if (!el) return; const v = on ? '1' : '0'; if (el.dataset.lit !== v) el.dataset.lit = v; };
  const setEdge = (id, frac) => {
    const ed = paths[id];
    if (!ed?.run) return;
    const f = clamp(frac);
    if (f <= 0.002) {
      ed.run.style.opacity = '0';
      ed.run.style.strokeDashoffset = ed.len.toFixed(2);
    } else {
      ed.run.style.opacity = '1';
      ed.run.style.strokeDashoffset = (ed.len * (1 - f)).toFixed(2);
    }
  };
  const setCompactCap = (id, state) => {
    const meta = nodeMeta[id];
    if (!meta || !capT || !capS) return;
    if (capT.textContent !== meta.t) capT.textContent = meta.t;
    if (capS.textContent !== meta.s) capS.textContent = meta.s;
    if (capWrap && capWrap.dataset.capState !== state) capWrap.dataset.capState = state;
  };

  function paint(p) {
    const q = clamp(p);
    if (Math.abs(q - lastPainted) < 1e-4) return;
    lastPainted = q;

    const pE1 = sramp(q, E1);
    const pE2 = sramp(q, E2);
    const pE3 = sramp(q, E3);
    const pE4 = sramp(q, E4);
    const done = q >= DONE_P;
    const pE5 = done ? sramp(q, E5) : 0;

    // Draw blue execution edges smoothly in sequence
    setEdge('e1', pE1);
    setEdge('e2a', pE2);
    setEdge('e2b', pE2);
    setEdge('e3a', pE3);
    setEdge('e3b', pE3);
    setEdge('e4', pE4);
    setEdge('e5', pE5);

    // Skipped candidate edges stay legible and settle a touch quieter once the model picks the active branch
    const skipOp = lerp(0.95, 0.72, pE2).toFixed(3);
    if (paths.e2c) paths.e2c.base.style.opacity = skipOp;
    if (paths.e6) paths.e6.base.style.opacity = skipOp;

    // Light each node in sequence (blue = active/completed, yellow = Approve human-review pause, Code rule stays skipped)
    const reqOn = q >= 0.015;
    const triOn = pE1 >= 0.86;
    const branchOn = pE2 >= 0.86;
    const policyOn = pE3 >= 0.86;
    const gateReached = pE4 >= 0.85;
    const atGate = !done && gateReached;
    const resolvedOn = done && pE5 >= 0.88;

    setS(nodes.req, reqOn ? 'done' : 'idle');
    setS(nodes.tri, triOn ? 'done' : 'idle');
    setS(nodes.tool, branchOn ? 'done' : 'idle');
    setS(nodes.model, branchOn ? 'done' : 'idle');
    setS(nodes.code, 'idle');
    setS(nodes.policy, policyOn ? 'done' : 'idle');
    setS(nodes.ok, done ? 'done' : atGate ? 'gate' : 'idle');
    setS(nodes.done, resolvedOn ? 'done' : 'idle');

    // Accessible current-step indicator for assistive tech
    const frontierId = resolvedOn
      ? 'done'
      : done || atGate
        ? 'ok'
        : policyOn
          ? 'policy'
          : branchOn
            ? 'model'
            : triOn
              ? 'tri'
              : reqOn
                ? 'req'
                : null;
    for (const [id, el] of Object.entries(nodes)) {
      if (id === frontierId) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
    }

    // Compact live caption (icon-only mode <= 720px)
    const capId = pinnedCapId && manual ? pinnedCapId : (frontierId || 'req');
    const capState = capId === 'ok' && atGate ? 'gate' : (nodes[capId]?.dataset.s === 'done' ? 'done' : 'idle');
    setCompactCap(capId, capState);

    // Audit trail: model_call once Tool call + Model run, tool_confirm on approval, state_delta once Resolved
    setLit(evs[0], branchOn);
    setLit(evs[1], done);
    setLit(evs[2], resolvedOn);

    // Subtle tactile press cue on Approve right as scroll crosses the approval threshold
    const noMotion = reduced();
    const press = !noMotion && !manual ? Math.sin(Math.PI * clamp((q - 0.64) / 0.04)) : 0;
    if (approveBtn) {
      approveBtn.style.transform = press > 0.01 ? `scale(${(1 - 0.05 * press).toFixed(3)})` : '';
    }

    // Swap Approve <-> Replay in the fixed top-bar slot with keyboard focus handoff
    const fa = document.activeElement;
    if (approveBtn) approveBtn.hidden = done;
    if (replayBtn) replayBtn.hidden = !done;
    if (done && fa === approveBtn) (replayBtn || stage).focus({ preventScroll: true });
    if (!done && fa === replayBtn) (approveBtn || stage).focus({ preventScroll: true });

    if (caption) {
      const text = done
        ? (resolvedOn ? CAPTIONS[3] : CAPTIONS[2])
        : (atGate ? CAPTIONS[1] : CAPTIONS[0]);
      if (caption.textContent !== text) caption.textContent = text;
    }

    section.dataset.x = q.toFixed(3);
    section.dataset.phase = !reqOn ? 'idle' : !done ? (atGate ? 'gate' : 'route') : resolvedOn ? 'done' : 'approve';
  }

  function snapStates(fn) {
    section.dataset.howSnap = '1';
    fn();
    void box.offsetWidth;
    delete section.dataset.howSnap;
  }

  function startManual(to, { from = shown, dur = MANUAL_DUR, instant = false, capId = null } = {}) {
    pinnedCapId = capId;
    if (instant || reduced()) {
      manual = null;
      shown = target = clamp(to);
      loop.stop();
      lastPainted = -1;
      snapStates(() => paint(shown));
      return;
    }
    const nextFrom = clamp(from);
    const nextTo = clamp(to);
    const resetToIdle = nextFrom <= 0.01 && nextTo > 0.05 && shown > 0.05;
    shown = nextFrom;
    target = nextTo;
    manual = { from: shown, to: target, elapsed: 0, dur, lockScrollY: scrollY };
    lastPainted = -1;
    if (resetToIdle) snapStates(() => paint(shown));
    else paint(shown);
    loop.kick();
  }

  function maybeUnlockManual() {
    if (!manual || !canPageScroll()) return;
    const { cr } = bounds();
    if (cr.bottom < 0 || cr.top > innerHeight) {
      manual = null;
      pinnedCapId = null;
      shown = target = readScrollTarget();
      paint(shown);
      return;
    }
    const moved = Math.abs(scrollY - manual.lockScrollY);
    if (moved < UNLOCK_PX) return;
    const st = readScrollTarget();
    if (Math.abs(st - manual.to) > 0.22 || (manual.to >= 0.85 && st < 0.52) || (manual.to <= 0.6 && (st > 0.72 || st < 0.18))) {
      manual = null;
      pinnedCapId = null;
    }
  }

  const loop = frames((dt) => {
    if (reduced()) {
      shown = target = 1;
      paint(1);
      return false;
    }
    if (manual) {
      manual.elapsed += dt;
      const t = clamp(manual.elapsed / Math.max(0.05, manual.dur));
      shown = lerp(manual.from, manual.to, smoother(t));
      paint(shown);
      if (t >= 1) {
        shown = manual.to;
        paint(shown);
        return false;
      }
      return true;
    }
    target = readScrollTarget();
    const { cr } = bounds();
    const offscreen = cr.bottom < -20 || cr.top > innerHeight + 20;
    if (offscreen) {
      shown = target;
      paint(shown);
      return false;
    }
    shown = damp(shown, target, LAMBDA, dt);
    if (Math.abs(shown - target) < EPS) shown = target;
    paint(shown);
    return shown !== target;
  });

  // Interactive controls (never jump scroll; hand back cleanly to scroll when visitor scrolls away)
  approveBtn?.addEventListener('click', () => {
    startManual(1, { dur: MANUAL_DUR });
    ctx.announce?.('Approved. Every step is an event.');
  });

  replayBtn?.addEventListener('click', () => {
    startManual(GATE_HOLD_P, { from: 0, dur: REPLAY_DUR });
  });

  // Clicking any node previews up to that step (clicking Approve while already paused at the gate approves it)
  for (const [id, el] of Object.entries(nodes)) {
    el.addEventListener('click', () => {
      if (id === 'ok' && section.dataset.phase === 'gate') {
        startManual(1, { dur: MANUAL_DUR, capId: 'done' });
        ctx.announce?.('Approved. Every step is an event.');
        return;
      }
      const dest = NODE_PREVIEW_P[id] ?? GATE_HOLD_P;
      startManual(dest, { dur: MANUAL_DUR, capId: id });
    });
  }

  function onScroll() {
    if (reduced()) return;
    maybeUnlockManual();
    if (!manual) {
      if (near) {
        loop.kick();
      } else {
        target = shown = readScrollTarget();
        paint(shown);
      }
    }
  }

  function onResize() {
    layout();
    if (!reduced() && !manual) {
      target = readScrollTarget();
      loop.kick();
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      near = e.isIntersecting;
      if (!near && !reduced()) {
        manual = null;
        pinnedCapId = null;
        target = shown = readScrollTarget();
        paint(shown);
      } else if (near && !reduced() && !manual) {
        loop.kick();
      }
    }, { rootMargin: '45% 0px 45% 0px' });
    io.observe(section);
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize, { passive: true });
  new ResizeObserver(layout).observe(box);
  document.fonts?.ready.then(layout);

  // Sync with Controls panel (Padding/Type/Corners/Style refresh geometry; Replay replays #how when visible)
  document.addEventListener('u1:tweak', (e) => {
    const kind = e.detail?.kind;
    if (kind === 'pad' || kind === 'type' || kind === 'all' || kind === 'corners' || kind === 'style') {
      layout();
    }
    if (e.detail?.replay && !reduced()) {
      const cr = card.getBoundingClientRect();
      if (cr.bottom > 40 && cr.top < innerHeight - 40) {
        const dest = Math.max(GATE_HOLD_P, readScrollTarget());
        startManual(dest, { from: 0, dur: 0.72 });
      }
    }
  });

  onReducedChange(() => {
    manual = null;
    pinnedCapId = null;
    if (reduced()) {
      loop.stop();
      shown = target = 1;
      lastPainted = -1;
      snapStates(() => paint(1));
    } else {
      shown = target = readScrollTarget();
      lastPainted = -1;
      paint(shown);
      loop.kick();
    }
  });

  // Initial sync (snap states cleanly on mount so deep-linked/restored state arrives settled)
  if (reduced()) {
    shown = target = 1;
    snapStates(layout);
  } else if (!canPageScroll()) {
    // Standalone lab/how.html with no scroll travel: play once cleanly up to the yellow Approve pause
    shown = 0;
    snapStates(layout);
    requestAnimationFrame(() => startManual(GATE_HOLD_P, { from: 0, dur: REPLAY_DUR }));
  } else {
    shown = target = readScrollTarget();
    snapStates(layout);
  }

  // Inspection handle (intentionally NOT `howStory` so rail.js keeps its flush-past-hero landing)
  section.howAnim = {
    get p() { return shown; },
    get target() { return readScrollTarget(); },
    get manual() { return Boolean(manual); },
    bounds,
    set: (p) => startManual(p, { instant: true }),
    replay: () => startManual(GATE_HOLD_P, { from: 0, dur: REPLAY_DUR }),
  };
}

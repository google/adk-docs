// u1 · code-cards (Round 9): two refined treatments for the code card of #control, #models, #languages and #deploy.
// main.js calls init(document, ctx) once the section modules have started; html[data-code-opt] (1..2) picks the
// treatment and "u1:opt" (group "code") changes it.
//   1 Stream  architectural line-number gutter + status dot; soft-feathered horizontal reveal driven 1:1 with a synced
//             cursor glint from one rAF loop (unchanged prefixes stay rock-solid; Deploy sweeps without blanking text)
//   2 Decode  specimen plate with corner brackets + double hairline; surgical leading-edge frontier decode (3–4 char
//             head, quiet mono glyphs) on changed monospace code only (never scrambles static chrome or prose captions)
// Velocity-adaptive pacing: click/keyboard and calm scroll play at an unhurried reading pace; brisk scrolling smoothly
// compresses duration so each step settles cleanly before the next arrives and never gets cut off mid-scramble.
// Rules: one shared rAF loop (util.frames) that stops at rest; every job is interruptible and ends with one timer;
// DOM text is never left mutated (Decode writes leaf Text nodes only and restores synchronously in cancelDecode);
// switching options cancels every job and removes every injected layer (.cc-*) at once; reduced motion skips all motion.
import { $, $$, reduced, onReducedChange, frames, damp, clamp, easeOut, onVisible } from './util.js';

const SECTIONS = ['control', 'models', 'languages', 'deploy'];
const root = document.documentElement;
// Quiet, balanced monospace glyphs: crisp technical ticks without noisy bracket clutter ({}[]()<>)
const GLYPHS = '01/:_-+·';

const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
const fine = () => fineMQ.matches;

let opt = 0;
let wells = [];
const ptr = { x: 0, y: 0, on: false };

// ---------- DOM helpers ----------
const mk = (cls, parent) => {
  const el = document.createElement('span');
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  if (parent) parent.append(el);
  return el;
};

/** True when el (or an ancestor below stop) is hidden from the reader: aria-hidden, or a rolling text on its way out. */
function hidden(el, stop) {
  for (let n = el; n && n !== stop; n = n.parentElement) {
    if (n.getAttribute('aria-hidden') === 'true' || n.classList.contains('is-gone')) return true;
  }
  return false;
}

/** Visit every visible leaf Text node of el, in order. */
function eachText(el, fn) {
  const stop = el.parentElement;
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && hidden(n.parentElement, stop) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = tw.nextNode(); n; n = tw.nextNode()) fn(n);
}
const textOf = (el) => { let s = ''; eachText(el, (n) => { s += n.nodeValue; }); return s; };
const hasText = (el) => /\S/.test(textOf(el));

/** Active rolling text span inside a roller, or null if none. */
const activeRoll = (roll) => (roll ? $$('.open-roll-t', roll).find((el) => !el.classList.contains('is-gone')) || null : null);

/** The sample on screen: Control's chosen <pre>, Languages' chosen layer, else the card's one <code>. */
const scopeOf = (w) => $('.code-pre.is-on', w.el) || $('.code-pre .is-on', w.el) || $('.code-pre code', w.el) || $('.code-pre', w.el) || w.el;
const linesOf = (w, scope = scopeOf(w)) => $$('.ln', scope).filter((l) => !hidden(l, w.el));

/** Geometry of el inside the card's padding box (the frame of every absolutely placed layer). */
function boxIn(w, el, fr = w.el.getBoundingClientRect()) {
  const r = el.getBoundingClientRect();
  return { x: r.left - fr.left - w.el.clientLeft, y: r.top - fr.top - w.el.clientTop, w: r.width, h: r.height };
}

/** Exact horizontal bounds [startX, endX] of visible non-whitespace text inside sub (relative to ln's left edge). */
function textBounds(ln, sub = ln) {
  const lr = ln.getBoundingClientRect();
  const padL = parseFloat(getComputedStyle(ln).paddingLeft) || 0;
  let first = null;
  let last = null;
  eachText(sub, (node) => {
    const v = node.nodeValue;
    const m0 = v.search(/\S/);
    if (m0 < 0) return;
    if (!first) first = { node, idx: m0 };
    let m1 = v.length - 1;
    while (m1 > m0 && /\s/.test(v[m1])) m1--;
    last = { node, idx: m1 };
  });
  if (!first || !last) return { startX: padL, endX: padL, len: 0 };
  const range = document.createRange();
  range.setStart(first.node, first.idx);
  range.setEnd(first.node, first.idx + 1);
  const r0 = range.getBoundingClientRect();
  range.setStart(last.node, last.idx);
  range.setEnd(last.node, last.idx + 1);
  const r1 = range.getBoundingClientRect();
  const startX = Math.max(padL, r0.left - lr.left);
  const endX = Math.max(startX + 8, r1.right - lr.left);
  return { startX, endX, len: endX - startX };
}

// ---------- Diff tracking (kept on every change, in every option) ----------
function takeBarChanges(w) {
  const fileWrap = $$('.code-file', w.el).find((f) => !hidden(f, w.el)) || null;
  const fileText = fileWrap ? textOf(fileWrap).trim() : '';
  const fileChanged = w.lastFile !== null && fileText !== '' && fileText !== w.lastFile;
  w.lastFile = fileText;

  const icmd = $('.open-icmd', w.el);
  const installText = icmd && !hidden(icmd, w.el) ? textOf(icmd).trim() : '';
  const installChanged = w.lastInstall !== null && installText !== '' && installText !== w.lastInstall;
  w.lastInstall = installText;

  const targets = [];
  if (fileChanged && fileWrap) {
    const roll = $('.open-roll', fileWrap);
    const t = roll ? activeRoll(roll) : fileWrap;
    if (t && hasText(t)) targets.push(t);
  }
  if (installChanged && icmd) {
    const roll = $('.open-roll', icmd);
    const t = roll ? activeRoll(roll) : icmd;
    if (t && hasText(t)) targets.push(t);
  }
  return targets;
}

function takeChanges(w) {
  const scope = scopeOf(w);
  const lines = linesOf(w, scope).filter(hasText);
  const fresh = w.scope !== scope;
  w.scope = scope;
  const changed = [];
  for (const l of lines) {
    const t = textOf(l);
    if (fresh || w.texts.get(l) !== t) changed.push(l);
    w.texts.set(l, t);
  }
  const barChanged = takeBarChanges(w);
  return { lines, changed, barChanged };
}

/** Velocity-adaptive pace scale in [0.38, 1.0]:
 *  - Click / keyboard / calm reading: 1.0 (unhurried, easy to read and follow)
 *  - Steady scroll: ~0.72–0.92 (crisp, always finishes well before the next step)
 *  - Brisk skim scroll / rapid switches: ~0.38–0.55 (feather-light, zero cut-off mid-scramble) */
function paceOf(w, detail = {}) {
  const now = performance.now();
  const dt = now - w.lastChange;
  w.lastChange = now;
  const source = detail.source || 'user';
  const speed = Number(detail.speed) || 0;
  if (source === 'user' && dt > 380) return 1;
  let p = 1;
  if (source === 'scroll') {
    p = speed > 0.55 ? clamp(1 - (speed - 0.55) * 0.28, 0.38, 0.94) : 0.92;
  }
  if (dt < 520) p = Math.min(p, clamp(dt / 520, 0.38, 0.94));
  return p;
}

// ---------- The shared loop: Stream mask + cursor, Decode frontier, and Decode hover tilt. Stops at rest. ----------
const loop = frames((dt, now) => {
  let busy = false;
  const track = tracking();
  for (const w of wells) {
    if (w.stream) busy = stepStream(w, now) || busy;
    if (w.decode) busy = stepDecode(w, now) || busy;
    if (track) busy = stepTilt(w, dt) || busy;
  }
  return busy;
});
const tracking = () => opt === 2 && fine() && !reduced();

// =====================================================================================================================
// 1 · Stream: soft-feathered horizontal mask reveal + 1:1 zero-lag synced cursor glint from the same rAF frame.
function clearMask(ln) {
  ln.style.maskImage = '';
  ln.style.webkitMaskImage = '';
}
function setMask(ln, solid, edge) {
  const v = `linear-gradient(90deg, #000 0px, #000 ${solid.toFixed(1)}px, transparent ${edge.toFixed(1)}px)`;
  ln.style.maskImage = v;
  ln.style.webkitMaskImage = v;
}

function startStream(w, lines, sectionId, pace) {
  cancelStream(w);
  if (opt !== 1 || reduced() || !lines.length) return;

  const isDeploy = sectionId === 'deploy';
  const isModels = sectionId === 'models';
  const pre = $('.code-pre.is-on', w.el) || $('.code-pre', w.el);

  // Measure every line in one read pass before writing any inline style (zero layout thrash)
  const measured = [];
  for (const ln of lines) {
    const sub = isModels ? (activeRoll($('.open-roll', ln)) || ln) : ln;
    const b = textBounds(ln, sub);
    if (b.len <= 0) continue;
    measured.push({ ln, isHl: ln.classList.contains('hl'), startX: b.startX, endX: b.endX, len: b.len });
  }
  if (!measured.length) return;

  const hasHl = measured.some((m) => m.isHl);
  const n = measured.length;
  const items = [];
  let maxEnd = 0;

  if (isDeploy) {
    // Deploy: all 3 commands are already visible; never blank them. Sweep the cursor cleanly across the newly marked row.
    const m = measured[0];
    const dur = Math.round(clamp(280 * pace, 120, 310));
    items.push({ ...m, delay: 0, dur, mask: false, done: false });
    maxEnd = dur;
  } else if (n <= 2) {
    // Targeted diff (Models: 1 or 2 changed lines) — calm, focused horizontal write right after the static prefix
    const stagger = Math.round(50 * pace);
    measured.forEach((m, i) => {
      const delay = i * stagger;
      const dur = Math.round(clamp(190 + m.len * 0.24, 210, 320) * pace);
      items.push({ ...m, delay, dur, mask: true, done: false });
      maxEnd = Math.max(maxEnd, delay + dur);
    });
  } else {
    // Full snippet (Control, Languages): smooth top-to-bottom cascade with clear priority on marked takeaway lines
    const baseStagger = Math.min(22 * pace, (170 * pace) / (n - 1));
    const firstHlIdx = measured.findIndex((m) => m.isHl);
    const hlShift = firstHlIdx > 0 && firstHlIdx * baseStagger > 105 * pace
      ? firstHlIdx * baseStagger - 105 * pace
      : 0;
    measured.forEach((m, i) => {
      let delay = i * baseStagger;
      if (m.isHl && hlShift > 0) delay = Math.max(60 * pace, delay - hlShift);
      const dur = m.isHl || !hasHl
        ? Math.round(clamp(195 + m.len * 0.20, 215, 315) * pace)
        : Math.round(clamp(145 + m.len * 0.14, 155, 230) * pace);
      items.push({ ...m, delay, dur, mask: true, done: false });
      maxEnd = Math.max(maxEnd, delay + dur);
    });
  }

  // One primary cursor glint: rides the first marked line (or lead line in Languages)
  const lead = items.find((it) => it.isHl) || items.find((it) => it.len > 60) || items[0];
  const hold = Math.round(70 * pace);
  const fade = Math.round(130 * pace);
  const cursorEnd = lead.delay + lead.dur + hold + fade;
  const totalMs = Math.max(maxEnd, cursorEnd);

  const layer = mk('cc-stream-layer', w.el);
  if (pre) {
    const pb = boxIn(w, pre);
    layer.style.top = `${pb.y.toFixed(1)}px`;
    layer.style.height = `${pb.h.toFixed(1)}px`;
    layer.style.left = `${pb.x.toFixed(1)}px`;
    layer.style.width = `${pb.w.toFixed(1)}px`;
  }
  const glint = mk('cc-cursor', layer);

  // Paint frame 0 immediately so there is never a 1-frame flash of unrevealed text
  for (const it of items) {
    if (it.mask) setMask(it.ln, Math.max(0, it.startX - 2), it.startX);
  }

  w.stream = { items, lead, layer, glint, pre, hold, fade, t0: performance.now() };
  w.el.setAttribute('data-cc-busy', '');
  w.streamT = setTimeout(() => cancelStream(w), totalMs + 80);
  stepStream(w, w.stream.t0);
  loop.kick();
}

function stepStream(w, now) {
  const s = w.stream;
  let anyActive = false;

  for (const it of s.items) {
    if (it.done) continue;
    const t = now - s.t0 - it.delay;
    if (t <= 0) {
      anyActive = true;
      continue;
    }
    if (t >= it.dur) {
      if (it.mask) clearMask(it.ln);
      it.done = true;
      continue;
    }
    if (it.mask) {
      const p = easeOut(t / it.dur);
      const cur = it.startX + p * (it.endX - it.startX);
      const feather = Math.min(28, Math.max(12, it.len * 0.12)) * Math.min(1, p * 4);
      const solid = Math.max(0, Math.min(it.startX - 2, cur) < cur - feather * 0.72 ? cur - feather * 0.72 : Math.max(0, it.startX - 2));
      const edge = cur + feather * 0.28;
      setMask(it.ln, solid, edge);
    }
    anyActive = true;
  }

  // Cursor glint: exact same easeOut(t / dur) and exact same [startX, endX] -> 0.0px drift
  const ld = s.lead;
  const lt = now - s.t0 - ld.delay;
  const glintDone = lt >= ld.dur + s.hold + s.fade;
  if (!glintDone && s.glint) {
    const fr = s.layer.getBoundingClientRect();
    const lr = ld.ln.getBoundingClientRect();
    const p = lt <= 0 ? 0 : (lt >= ld.dur ? 1 : easeOut(lt / ld.dur));
    const x = (lr.left - fr.left) + ld.startX + p * (ld.endX - ld.startX) + (lt >= ld.dur ? 2 : 0);
    const y = lr.top - fr.top;
    const op = lt < 0
      ? 0
      : lt <= ld.dur + s.hold
        ? 1
        : Math.max(0, 1 - (lt - ld.dur - s.hold) / Math.max(1, s.fade));
    s.glint.style.height = `${lr.height.toFixed(1)}px`;
    s.glint.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    s.glint.style.opacity = op.toFixed(3);
    anyActive = true;
  }

  if (!anyActive) {
    cancelStream(w);
    return false;
  }
  return true;
}

function cancelStream(w) {
  clearTimeout(w.streamT);
  const s = w.stream;
  if (!s) return;
  w.stream = null;
  for (const it of s.items) if (it.mask) clearMask(it.ln);
  if (s.layer) s.layer.remove();
  if (!w.decode) w.el.removeAttribute('data-cc-busy');
}

// =====================================================================================================================
// 2 · Decode: surgical leading-edge frontier resolve on changed monospace code only.
// Safety: only leaf Text nodes are written, each one snapshotted ({ node, orig }) before its first character changes;
// cancelDecode restores every node synchronously on every interrupt, option switch, copy, print, hide, or safety timer.
const hash = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (h ^ (h >>> 16)) >>> 0;
};

function buildDecodeEntry(el, { mode, delay, dur, salt }) {
  const nodes = [];
  eachText(el, (n) => nodes.push(n));
  const raw = nodes.map((n) => n.nodeValue).join('');
  const firstNonWs = raw.search(/\S/);
  if (firstNonWs < 0) return null;
  let lastNonWs = raw.length - 1;
  while (lastNonWs > firstNonWs && /\s/.test(raw[lastNonWs])) lastNonWs--;
  const visLen = lastNonWs - firstNonWs + 1;
  const trail = mode === 'touch' ? 3 : Math.min(4, Math.max(2, Math.round(visLen * 0.14)));

  const parts = [];
  let off = 0;
  for (const node of nodes) {
    parts.push({ node, orig: node.nodeValue, off });
    off += node.nodeValue.length;
  }
  return { parts, firstNonWs, visLen, trail, mode, delay, dur, salt, done: false };
}

function startDecode(w, sectionId, lines, changed, barChanged, pace) {
  cancelDecode(w);
  if (opt !== 2 || reduced()) return;

  const entries = [];
  let salt = 1;
  let maxEnd = 0;

  // 1. Monospace bar items that actually changed (never static agent.py, terminal, or Inter English captions)
  barChanged.forEach((el, i) => {
    const len = textOf(el).trim().length;
    const delay = Math.round(i * 35 * pace);
    const dur = Math.round(clamp(160 + len * 5.5, 190, 290) * pace);
    const e = buildDecodeEntry(el, { mode: 'reveal', delay, dur, salt: (salt++) * 131 });
    if (e) { entries.push(e); maxEnd = Math.max(maxEnd, delay + dur); }
  });

  // 2. Code targets per section
  if (sectionId === 'deploy') {
    // Deploy: command is already visible — keep it readable and run a crisp 3-char precision lock-in on the command only
    const hl = lines.find((l) => l.classList.contains('hl'));
    const cmd = hl ? ($('.open-tc', hl) || hl) : null;
    if (cmd) {
      const dur = Math.round(clamp(250 * pace, 120, 270));
      const e = buildDecodeEntry(cmd, { mode: 'touch', delay: 0, dur, salt: (salt++) * 131 });
      if (e) { entries.push(e); maxEnd = Math.max(maxEnd, dur); }
    }
  } else if (sectionId === 'models') {
    // Models: decode ONLY the changed roller spans (new import + value after model=); static prefix never scrambles
    const targets = changed.map((ln) => activeRoll($('.open-roll', ln)) || ln);
    const stagger = Math.round(45 * pace);
    targets.forEach((el, i) => {
      const len = textOf(el).trim().length;
      const delay = i * stagger;
      const dur = Math.round(clamp(190 + len * 3.8, 220, 340) * pace);
      const e = buildDecodeEntry(el, { mode: 'reveal', delay, dur, salt: (salt++) * 131 });
      if (e) { entries.push(e); maxEnd = Math.max(maxEnd, delay + dur); }
    });
  } else if (sectionId === 'control') {
    // Control: context lines arrive crisply; highlighted rules (.ln.hl) decode left-to-right for immediate focus
    const hl = lines.filter((l) => l.classList.contains('hl'));
    const targets = hl.length ? hl : lines.slice(0, 4);
    const stagger = Math.round(42 * pace);
    targets.forEach((el, i) => {
      const len = textOf(el).trim().length;
      const delay = Math.round(20 * pace + i * stagger);
      const dur = Math.round(clamp(220 + len * 2.6, 250, 360) * pace);
      const e = buildDecodeEntry(el, { mode: 'reveal', delay, dur, salt: (salt++) * 131 });
      if (e) { entries.push(e); maxEnd = Math.max(maxEnd, delay + dur); }
    });
  } else {
    // Languages: cohesive top-to-bottom frontier cascade across every visible line (no awkward 4-line cutoff)
    const n = lines.length;
    const stagger = n > 1 ? Math.min(20 * pace, (155 * pace) / (n - 1)) : 0;
    lines.forEach((el, i) => {
      const len = textOf(el).trim().length;
      const delay = Math.round(i * stagger);
      const dur = Math.round(clamp(175 + len * 2.4, 195, 295) * pace);
      const e = buildDecodeEntry(el, { mode: 'reveal', delay, dur, salt: (salt++) * 131 });
      if (e) { entries.push(e); maxEnd = Math.max(maxEnd, delay + dur); }
    });
  }

  if (!entries.length) return;
  w.decode = { entries, total: maxEnd, t0: performance.now() };
  w.el.setAttribute('data-cc-busy', '');
  w.decodeT = setTimeout(() => cancelDecode(w), maxEnd + 80);
  progBar(w, maxEnd, pace);
  stepDecode(w, w.decode.t0); // paint frame 0 immediately: no flash of raw text before the frontier starts
  loop.kick();
}

function stepDecode(w, now) {
  const d = w.decode;
  const elapsed = now - d.t0;
  if (elapsed >= d.total) { cancelDecode(w); return false; }

  const tick = Math.floor(elapsed / 36); // calm 36ms glyph cadence: crisp telemetry ticks, never a strobe
  let anyActive = false;

  for (const e of d.entries) {
    if (e.done) continue;
    const lt = elapsed - e.delay;
    if (lt >= e.dur) {
      for (const p of e.parts) if (p.node.nodeValue !== p.orig) p.node.nodeValue = p.orig;
      e.done = true;
      continue;
    }
    anyActive = true;
    const head = lt <= 0 ? 0 : easeOut(lt / e.dur) * (e.visLen + e.trail);
    const resolvedEnd = head - e.trail;

    for (const p of e.parts) {
      const { node, orig, off } = p;
      let out = '';
      for (let i = 0; i < orig.length; i++) {
        const ch = orig[i];
        if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\u00a0' || ch === '\u200b') { out += ch; continue; }
        const pos = off + i - e.firstNonWs;
        if (pos < resolvedEnd) out += ch;
        else if (pos < head) out += GLYPHS[hash(pos + e.salt, tick) % GLYPHS.length];
        else out += e.mode === 'reveal' ? '·' : ch;
      }
      if (node.nodeValue !== out) node.nodeValue = out;
    }
  }

  if (!anyActive) { cancelDecode(w); return false; }
  return true;
}

function cancelDecode(w) {
  clearTimeout(w.decodeT);
  const d = w.decode;
  if (!d) return;
  w.decode = null;
  for (const e of d.entries) {
    for (const p of e.parts) if (p.node.nodeValue !== p.orig) p.node.nodeValue = p.orig;
  }
  if (!w.stream) w.el.removeAttribute('data-cc-busy');
}

function progBar(w, decodeMs, pace) {
  clearProg(w);
  const bar = $('.code-bar', w.el);
  if (!bar) return;
  const el = mk('cc-prog', w.el);
  // Along the bar's code-side edge: under a top bar, over a footer (#control)
  const foot = bar.offsetTop > (bar.parentElement?.offsetHeight ?? 0) / 2;
  el.style.top = `${foot ? bar.offsetTop : bar.offsetTop + bar.offsetHeight - 1}px`;
  const dur = Math.round(decodeMs + 130 * pace);
  el.animate([
    { transform: 'scaleX(0)', opacity: 1 },
    { transform: 'scaleX(1)', opacity: 1, offset: 0.72 },
    { transform: 'scaleX(1)', opacity: 0 },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
  w.prog = el;
  w.progT = setTimeout(() => clearProg(w), dur + 50);
}

function clearProg(w) {
  clearTimeout(w.progT);
  if (w.prog) { w.prog.remove(); w.prog = null; }
}

function corners(w, on) {
  if (on && !w.corners) {
    w.corners = mk('cc-corners', w.el);
    w.corners.innerHTML = '<i></i><i></i><i></i><i></i>';
  } else if (!on && w.corners) {
    w.corners.remove();
    w.corners = null;
  }
}

// =====================================================================================================================
// Decode calm hover tilt (fine pointers only): ≤ 0.75deg, returns to completely untransformed crisp text at rest.
function stepTilt(w, dt) {
  const moving = w.rx !== 0 || w.ry !== 0;
  if (!w.vis && !moving) return false;
  const fr = w.el.getBoundingClientRect();
  const W = w.el.clientWidth || 1;
  const H = w.el.clientHeight || 1;
  const lx = ptr.x - fr.left - w.el.clientLeft;
  const ly = ptr.y - fr.top - w.el.clientTop;
  const dx = Math.max(0, -lx, lx - W);
  const dy = Math.max(0, -ly, ly - H);
  const inside = ptr.on && dx === 0 && dy === 0 && w.vis;
  const MAX = 0.75;
  const trx = inside ? -clamp(ly / H - 0.5, -0.5, 0.5) * 2 * MAX : 0;
  const try_ = inside ? clamp(lx / W - 0.5, -0.5, 0.5) * 2 * MAX : 0;
  w.rx = damp(w.rx, trx, 6, dt);
  w.ry = damp(w.ry, try_, 6, dt);
  const settled = Math.abs(w.rx - trx) < 0.002 && Math.abs(w.ry - try_) < 0.002;
  if (settled) { w.rx = trx; w.ry = try_; }
  w.el.style.transform = w.rx || w.ry ? `perspective(1600px) rotateX(${w.rx.toFixed(3)}deg) rotateY(${w.ry.toFixed(3)}deg)` : '';
  if (w.el.getAttribute('style') === '') w.el.removeAttribute('style');
  return !settled;
}

// =====================================================================================================================
// Switching: every job cancelled, every text restored, every inline value and injected layer removed at once.
function reset(w) {
  cancelStream(w);
  cancelDecode(w);
  clearProg(w);
  corners(w, false);
  w.el.removeAttribute('data-cc-busy');
  w.el.style.removeProperty('transform');
  if (w.el.getAttribute('style') === '') w.el.removeAttribute('style');
  w.rx = 0;
  w.ry = 0;
}

function apply() {
  wells.forEach(reset);
  opt = 2;
  loop.kick();
}

function onChange(e) {
  const fig = e.target && e.target.closest ? e.target.closest('.code') : null;
  const w = wells.find((x) => x.el === fig);
  if (!w) return;
  // Interrupt any prior pass cleanly before measuring the new sample
  cancelStream(w);
  cancelDecode(w);
  const { lines, changed, barChanged } = takeChanges(w);
  const detail = e.detail || {};
  const sectionId = detail.section || w.sectionId;
  if (detail.instant || reduced() || !w.vis) return;
  const pace = paceOf(w, detail);

  if (opt === 1) {
    const marked = lines.filter((l) => l.classList.contains('hl'));
    const targets = sectionId === 'deploy'
      ? (marked.length ? [marked[0]] : [])
      : (changed.length ? changed : (marked.length ? marked : lines));
    startStream(w, targets, sectionId, pace);
  } else if (opt === 2) {
    startDecode(w, sectionId, lines, changed, barChanged, pace);
  }
}

export function init(doc = document) {
  const pairs = SECTIONS.map((id) => {
    const sec = doc.getElementById ? doc.getElementById(id) : null;
    const el = sec ? $('.code:not(.code--bare)', sec) : null;
    return el ? { id, el } : null;
  }).filter(Boolean);

  wells = pairs.map(({ id, el }) => ({
    sectionId: id,
    el,
    vis: false,
    rx: 0,
    ry: 0,
    scope: null,
    texts: new WeakMap(),
    lastFile: null,
    lastInstall: null,
    lastChange: -1e9,
    stream: null,
    decode: null,
    prog: null,
    corners: null,
  }));
  if (!wells.length) return null;

  for (const w of wells) {
    takeChanges(w); // snapshot rest text & bar strings so the first change diffs cleanly
    onVisible(w.el, (v) => {
      w.vis = v;
      w.el.setAttribute('data-cc-vis', v ? '1' : '0');
      if (!v) { cancelStream(w); cancelDecode(w); clearProg(w); }
      loop.kick();
    }, { rootMargin: '120px 0px', threshold: 0 });
  }

  // One pointer listener for the page (drives Decode hover tilt only)
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.on = true;
    if (tracking()) loop.kick();
  }, { passive: true });
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) { ptr.on = false; loop.kick(); } });
  addEventListener('blur', () => { ptr.on = false; loop.kick(); });
  addEventListener('scroll', () => { if (ptr.on && tracking()) loop.kick(); }, { passive: true });

  document.addEventListener('adk:code-change', onChange);
  onReducedChange(() => apply());
  fineMQ.addEventListener('change', () => apply());

  // Ironclad restoration: never leave text scrambled on copy, print, or background tab
  document.addEventListener('copy', () => wells.forEach(cancelDecode), true);
  addEventListener('beforeprint', () => wells.forEach(cancelDecode));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) wells.forEach((w) => { cancelStream(w); cancelDecode(w); clearProg(w); });
  });

  apply();

  const api = {
    apply,
    get option() { return opt; },
    get busy() { return wells.some((w) => w.stream || w.decode); },
    get running() { return loop.running; },
    wells: () => wells.map((w) => w.el),
  };
  window.__u1CodeCards = api;
  return api;
}

// u1 · teams: "Teams building with ADK". The host for the two live options of the one hairline frame (.teams-stage)
// that joins all 17 customer logos (.tg-logos > .tg) with the UKG quote (.tg-quote).
//   html[data-teams-opt] = '1' | '2' (default '1'); each option owns its layout and motion:
//     1 Dual     js/teams-opt1.js mountDual     both counter-flowing rows grouped above the centered quote
//     2 Dossier  js/teams-opt2.js mountDossier  one-group quote on top, interlocking two-row logo ledger below
//   Legacy values from saved presets and old links: '5' (the old Dossier slot) reads as '2'; anything else reads as '1'.
// This host owns what they share: the ctx contract below, the pause gates (hover on Row 1 and Row 2, keyboard focus,
// off screen, hidden tab), the row index per visible cell (--r, read by both reveal waves), the shared clone factory,
// the settled-cell Tilt face, and the option lifecycle. Switching options (Controls, ?teams=, a saved preset) or the
// reduced-motion setting destroys the mounted option completely before the next one mounts. Reduced motion mounts
// nothing: the static 17-logo hairline grid in css/teams.css stays.
// Duplicates come only from copyCell: aria-hidden, tabindex -1, so Tab and screen readers meet each of the 17 logos once.
//
// ctx contract (every mounter receives it; each returns { sync, resize?, focus?, destroy }):
//   section, stage, logosWrap, grid, view, list, quote, logos  DOM (logos: the 17 real cells, in source order)
//   hold      { hoverTop, hoverBot, focus, seen, hidden }      the pause gates
//   running() true while nothing pauses the motion
//   settled   (li) => boolean, set by the option: may the Tilt face light this cell now? (reset to () => true)
//   tilt      { update, repoint, reset }                       the shared settled-cell Tilt face
//   sync()    asks the mounted option to follow the gates      measure() re-measures --r and --tg-step
//   copyCell(li, cls)   a clean visual clone                   bindSecondRow(el) -> unbind: hover on Row 2 pauses too
//   f2(n), mod(n, m)    shared number helpers
import { $$, frames, spring, clamp, onVisible, reduced, onReducedChange } from './util.js';
import { mountDual } from './teams-opt1.js';

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const MODES = { 1: 'dual' };
const MOUNT = { dual: mountDual };
const normOpt = () => '1';
const f2 = (n) => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 100) / 100);
const f4 = (n) => Math.round(n * 10000) / 10000;
const mod = (n, m) => ((n % m) + m) % m;

function layer(cls) {
  const n = document.createElement('span');
  n.className = cls;
  n.setAttribute('aria-hidden', 'true');
  return n;
}

/** A visual clone of a cell: no reveal or tilt state, no glass, out of the tab order and assistive tree. */
function copyCell(li, cls) {
  const c = li.cloneNode(true);
  c.classList.add(cls);
  c.classList.remove('is-on', 'is-live');
  c.setAttribute('aria-hidden', 'true');
  c.setAttribute('data-t-generate-skip', '');
  for (const n of [c, ...c.querySelectorAll('*')]) {
    for (const at of [...n.attributes]) if (at.name.startsWith('data-tg-')) n.removeAttribute(at.name);
    if (n.style) {
      for (const p of ['transform', 'opacity', 'filter', 'will-change', '--tg-delay', '--tg-rise', '--tg-blur']) {
        n.style.removeProperty(p);
      }
      if (n.getAttribute('style') === '') n.removeAttribute('style');
    }
  }
  c.querySelectorAll('.tg-glass').forEach((g) => g.remove());
  c.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
  return c;
}

export function init(section) {
  const stage = section.querySelector('.teams-stage') || section;
  const grid = section.querySelector('[data-tg]');
  const list = grid?.querySelector('.tg-cells');
  const quote = stage.querySelector('.tg-quote');
  if (!grid || !list) return;
  let view = grid.querySelector('.tg-view');
  if (!view) { view = document.createElement('div'); view.className = 'tg-view'; list.before(view); view.append(list); }
  const logosWrap = stage.querySelector('[data-tg-logos]') || grid.parentElement;

  const logos = $$('.tg-c', list);   // all 17 customer logos in source order
  const root = document.documentElement;
  const normalize = () => {
    const opt = normOpt(root.dataset.teamsOpt);
    if (root.dataset.teamsOpt !== opt) root.dataset.teamsOpt = opt;
    return opt;
  };
  normalize();

  let mode = null, name = '';
  const hold = { hoverTop: false, hoverBot: false, focus: false, seen: false, hidden: document.hidden };
  const sync = () => mode?.sync?.();

  /** Hover on a script-mounted Row 2 pauses both rows exactly like hover on Row 1. Returns the unbind. */
  function bindSecondRow(el) {
    if (!el) return () => {};
    const enter = (e) => { if (e.pointerType !== 'touch') { hold.hoverBot = true; sync(); } };
    const leave = () => { if (hold.hoverBot) { hold.hoverBot = false; sync(); } };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      hold.hoverBot = false;
    };
  }

  // Row index per visible cell (--r feeds both reveal waves), from layout tops relative to the stage, so a second row
  // that lives in its own ribbon (every cell offsetTop 0 inside its own track) still reads as row 1.
  function measure() {
    const top0 = stage.getBoundingClientRect().top;
    const vis = [...stage.querySelectorAll('.tg-c')].filter((li) => li.offsetParent);
    const topOf = new Map(vis.map((li) => [li, Math.round(li.getBoundingClientRect().top - top0)]));
    const tops = [...new Set(topOf.values())].sort((a, b) => a - b);
    for (const li of vis) li.style.setProperty('--r', String(Math.max(0, tops.indexOf(topOf.get(li)))));
    stage.style.setProperty('--tg-step', `${Math.round(240 / Math.max(1, tops.length - 1))}ms`);
  }

  const ctx = {
    section, stage, logosWrap, grid, view, list, quote, logos, hold,
    running: () => hold.seen && !hold.hoverTop && !hold.hoverBot && !hold.focus && !hold.hidden,
    settled: () => true,
    tilt: null,
    sync,
    measure: () => measure(),
    copyCell,
    bindSecondRow,
    f2,
    mod,
  };

  // ---------- Option lifecycle: tear down the previous option fully before mounting the next ----------
  const want = () => (reduced() ? 'static' : MODES[normalize()]);
  const apply = () => {
    const next = want();
    if (next === name) return;
    ctx.tilt?.reset();
    try { mode?.destroy?.(); } catch (err) { console.warn(`[u1] teams option "${name}" teardown failed`, err); }
    mode = null;
    hold.hoverBot = false;
    ctx.settled = () => true;
    name = next;
    grid.dataset.tgMode = next;
    stage.dataset.tgMode = next;
    const mount = MOUNT[next];
    if (mount) {
      try { mode = mount(ctx) || null; } catch (err) { console.warn(`[u1] teams option "${next}" failed`, err); mode = null; }
    }
    measure();
    sync();
  };

  const onTweak = (e) => {
    const d = e?.detail || {};
    const v = d.state?.teams ?? d.state?.teamsOpt ?? d.teams ?? d.teamsOpt;
    if (v != null) {
      const opt = normOpt(v);
      if (root.dataset.teamsOpt !== opt) root.dataset.teamsOpt = opt;
    }
    apply();
  };
  window.addEventListener('u1:tweak', onTweak);
  document.addEventListener('u1:tweak', onTweak);
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-teams-opt'] });
  onReducedChange(apply);

  // ---------- Pause gates: hover on Row 1 (Row 2 binds through ctx.bindSecondRow), keyboard focus, off screen, hidden tab ----------
  grid.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hold.hoverTop = true; sync(); } });
  grid.addEventListener('pointerleave', () => { if (hold.hoverTop) { hold.hoverTop = false; sync(); } });
  grid.addEventListener('focusin', (e) => {
    hold.focus = !!e.target.matches?.(':focus-visible');
    if (hold.focus) mode?.focus?.(e.target);   // pointer focus never moves a link under the pointer mid-click
    sync();
  });
  grid.addEventListener('focusout', (e) => { if (!grid.contains(e.relatedTarget)) { hold.focus = false; sync(); } });
  document.addEventListener('visibilitychange', () => { hold.hidden = document.hidden; sync(); });
  onVisible(stage, (v) => { hold.seen = v; sync(); }, { threshold: 0 });
  // Clones are aria-hidden: a pointer press on one never parks focus inside them (the click still opens the link).
  stage.addEventListener('mousedown', (e) => { if (e.button === 0 && e.target.closest?.('.tg-dup')) e.preventDefault(); });

  ctx.tilt = createTilt(ctx);
  apply();

  const ro = new ResizeObserver(() => { mode?.resize?.(); measure(); });
  ro.observe(stage);
  if (grid !== stage) ro.observe(grid);
  document.fonts?.ready.then(() => { mode?.resize?.(); measure(); });

  const stopIn = onVisible(stage, (v) => {
    if (v) { stage.dataset.in = '1'; grid.dataset.in = '1'; stopIn?.(); }
  }, { threshold: 0.15 });
}

// ---------- Settled-cell Tilt: quiet glass face with a sheen, mark 18px proud, on hovered or focused cells ----------
// Runs one rAF loop only while cells move; stops completely at rest. Waits for settled cells so tilt never fights motion.
function createTilt(ctx) {
  const { stage } = ctx;
  const live = new Set();
  let hoverLi = null, focusLi = null, cx = 0, cy = 0, inside = false;
  const ok = () => !reduced() && finePointer.matches;
  const cellOf = (n) => {
    const li = n?.closest?.('.tg-c');
    return li && stage.contains(li) ? li : null;
  };
  const uv = (li) => {
    if (li !== hoverLi) return [0, 0];
    const r = li.getBoundingClientRect();
    return [clamp(((cx - r.left) / (r.width || 1)) * 2 - 1, -1, 1), clamp(((cy - r.top) / (r.height || 1)) * 2 - 1, -1, 1)];
  };
  const parts = (li) => {
    if (!li._tg) {
      const box = li.querySelector('.tg-box'), stack = li.querySelector('.tg-stack');
      let glass = box.querySelector(':scope > .tg-glass');
      if (!glass) { glass = layer('tg-glass'); glass.append(layer('tg-sheen')); box.prepend(glass); }
      li._tg = { box, stack, glass, sheen: glass.firstChild };
    }
    return li._tg;
  };
  const retire = (li) => {
    const p = li._tg;
    if (p) { p.box.style.transform = ''; p.stack.style.transform = ''; p.glass.style.opacity = ''; p.sheen.style.transform = ''; }
    li.classList.remove('is-live');
    li._s = null;
    live.delete(li);
  };
  const loop = frames((dt) => {
    for (const li of live) {
      const s = li._s;
      s.h.step(dt); s.u.step(dt); s.v.step(dt);
      if (s.h.target === 0 && s.h.value < 2e-3 && Math.abs(s.h.velocity) < 2e-2) { retire(li); continue; }
      const h = clamp(s.h.value), u = s.u.value, v = s.v.value, p = parts(li);
      const r = li.getBoundingClientRect();
      p.box.style.transform = `rotateX(${f2(-v * 9 * h)}deg) rotateY(${f2(u * 9 * h)}deg) scale(${f4(1 - 0.035 * h)})`;
      p.stack.style.transform = `translateZ(${f2(18 * h)}px)`;
      p.glass.style.opacity = f4(h);
      p.sheen.style.transform = `translate(${f2(((u + 1) / 2) * r.width)}px, ${f2(((v + 1) / 2) * r.height)}px)`;
    }
    return live.size > 0;
  });
  const update = () => {
    if (!ok()) { reset(); return; }
    const want = new Set([hoverLi, focusLi].filter((li) => li && li.isConnected && ctx.settled(li)));
    for (const li of want) {
      if (li._s) continue;
      const [u, v] = uv(li);
      parts(li);
      li._s = { h: spring(0, { stiffness: 120 }), u: spring(u, { stiffness: 80 }), v: spring(v, { stiffness: 80 }) };
      li.classList.add('is-live');
      live.add(li);
    }
    for (const li of live) {
      const on = want.has(li);
      li._s.h.target = on ? 1 : 0;
      if (on) { const [u, v] = uv(li); li._s.u.target = u; li._s.v.target = v; }
    }
    if (live.size) loop.kick();
  };
  const repoint = () => {
    if (!inside) return;
    const n = document.elementFromPoint(cx, cy);
    const li = n && stage.contains(n) ? cellOf(n) : null;
    if (li !== hoverLi) hoverLi = li;
    update();
  };
  function reset() {
    loop.stop();
    for (const li of [...live]) retire(li);
  }

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    inside = true; cx = e.clientX; cy = e.clientY;
    hoverLi = cellOf(e.target);
    update();
  };
  stage.addEventListener('pointerenter', onMove);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerleave', () => { inside = false; hoverLi = null; update(); });
  addEventListener('scroll', () => { if (inside) repoint(); }, { passive: true });
  stage.addEventListener('focusin', (e) => {
    const li = cellOf(e.target);
    focusLi = li && e.target.matches?.('.tg-a:focus-visible') ? li : null;
    update();
  });
  stage.addEventListener('focusout', () => { focusLi = null; update(); });
  onReducedChange(update);
  finePointer.addEventListener?.('change', update);

  return { update, repoint, reset };
}

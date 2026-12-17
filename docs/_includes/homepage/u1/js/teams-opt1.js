// u1 · teams Option 1 · "1 Dual" (mode slug 'dual', the default; html[data-teams-opt='1'], css/teams_opt1.css owns
// layout). Phil's evolution of "3 Framed": both counter-flowing logo rows sit together at the top of the one hairline
// frame (.teams-stage) inside .tg-logos, directly above the centered UKG quote.
//   Row 1 (.tg: the 17 real logos plus aria-hidden wrap clones) glides LEFT at 24px/s.
//   Row 2 (.tg-ribbon--bot: aria-hidden clones, mounted right after .tg) glides RIGHT at 24px/s. It rests on the ring
//   rotated by OFFSET = 9 (logos 9-14 while Row 1 shows 0-5), laid out in mirrored reading order, so its rightward
//   glide advances through the ring in step with Row 1: the two visible sets always stay 9 logos apart and the rows
//   never echo the same brand (a plain rotation would line both rows up identically twice per loop).
//   One shared damped velocity (LAMBDA 4) eases both rows to a calm stop on hover or keyboard focus of either row and
//   back up from the exact position; once calm, hovered or focused cells hand off to the shared Tilt sheen (ctx.tilt).
// Keyboard: the 17 original logos stay the only focusable set (clones come from ctx.copyCell). Focusing one glides both
// rows by the same phase delta (so they stay disjoint) until the logo sits fully inside the unmasked area; a jump longer
// than one view lands at once. A pointer click never moves a link under the pointer.
// One rAF loop runs only while a row moves and stops completely at rest (also off screen and in a hidden tab), where
// both tracks snap to whole device pixels so marks stay crisp. Reduced motion never mounts (static grid in teams.css).
import { clamp, damp, frames, reduced } from './util.js';

const SPEED = 24;    // px/s: Row 1 glides left, Row 2 glides right
const LAMBDA = 4.0;  // shared velocity damping: calm (tilt-ready) in ~0.5s, full stop in ~1s
const GLIDE = 12;    // keyboard focus glide damping (~0.35s)
const PRE = 2;       // Row 1 wrap clones before logo 0, so logo 0 can glide clear of the left fade
const POST = 8;      // wrap clones after each ring: one full view (6 cells at >= 960px) plus two cells, so Row 2 always fills edge to edge
const OFFSET = 9;    // Row 2 rests on logos 9-14
const SPAN = 6;      // cells per view at >= 960px: Row 2's mirrored ring ends its resting view on logos[OFFSET]

const NOOP = { sync() {}, resize() {}, focus() {}, destroy() {} };

export function mountDual(ctx) {
  const { stage, grid, view, list, quote, logos, hold } = ctx;
  if (!grid || !view || !list || !logos?.length || reduced()) return NOOP;
  const wrap = ctx.logosWrap || grid.parentElement;
  const f2 = ctx.f2 || ((n) => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 100) / 100));
  const mod = ctx.mod || ((n, m) => ((n % m) + m) % m);
  const N = logos.length;

  // DOM order matches visual order: the grouped logo block first, the quote right under it.
  if (quote && wrap && wrap.parentElement === stage && quote.parentElement === stage && quote.previousElementSibling !== wrap) {
    quote.before(wrap);
  }

  // ---------- Row 1: wrap clones around the 17 real logos ----------
  const preTop = logos.slice(-PRE).map((li) => ctx.copyCell(li, 'tg-dup'));
  const postTop = logos.slice(0, POST).map((li) => ctx.copyCell(li, 'tg-dup'));
  list.prepend(...preTop);
  list.append(...postTop);

  // ---------- Row 2: mirrored ring rotated by OFFSET, mounted inside .tg-logos right after Row 1 ----------
  // ring[i] = logos[(OFFSET + SPAN - 1 - i) mod N]: at rest the view shows logos 14..9, and as the row glides right each
  // column advances to the next logo exactly like Row 1, so the two visible sets never overlap at any phase.
  const ring = Array.from({ length: N }, (_, i) => logos[mod(OFFSET + SPAN - 1 - i, N)]);
  const botRibbon = document.createElement('div');
  botRibbon.className = 'tg-ribbon tg-ribbon--bot';
  botRibbon.setAttribute('aria-hidden', 'true');
  const botView = document.createElement('div');
  botView.className = 'tg-view';
  const botList = document.createElement('ul');
  botList.className = 'tg-cells';
  const botMain = ring.map((li) => ctx.copyCell(li, 'tg-dup'));
  const botPost = ring.slice(0, POST).map((li) => ctx.copyCell(li, 'tg-dup'));
  for (const c of botMain.concat(botPost)) c.style.setProperty('--r', '1');   // second row of the reveal wave
  botList.append(...botMain, ...botPost);
  botView.append(botList);
  botRibbon.append(botView);
  grid.after(botRibbon);
  wrap?.classList.add('tg-logos--dual');   // releases the CSS height reserved for Row 2 before mount
  const unbind = ctx.bindSecondRow?.(botRibbon);

  // Clones are aria-hidden: keep a pointer press from parking focus inside them (the click still opens the link).
  const onDown = (e) => { if (e.button === 0 && e.target.closest?.('.tg-dup')) e.preventDefault(); };
  wrap?.addEventListener('mousedown', onDown);
  // Overflow is clipped; undo any browser focus scroll inside the view so the track transform stays the only offset.
  const unscroll = () => { if (view.scrollLeft) view.scrollLeft = 0; };
  view.addEventListener('scroll', unscroll);

  // ---------- Geometry: one phase drives both rows (xBot stays congruent to xTop modulo the ring width) ----------
  let xTop = 0, xBot = 0, v = 0, glide = null, wasCalm = true, phased = false;
  let setTopW = 1, preW = 0, postW = 1, setBotW = 1, cellW = 1, viewW = 1, fadeW = 24;
  const px = (el) => el.getBoundingClientRect().left;
  const write = () => {
    list.style.transform = `translate3d(${f2(-(preW + xTop))}px, 0, 0)`;
    botList.style.transform = `translate3d(${f2(-(setBotW - xBot))}px, 0, 0)`;   // xBot 0 -> setBotW glides right
  };
  const measureTracks = () => {
    const prevTop = setTopW, prevBot = setBotW;
    const o = px(logos[0]);
    const mTop = px(postTop[0]) - o;
    setTopW = mTop > 1 ? mTop : 1;
    preW = Math.max(0, o - px(preTop[0]));
    const last = postTop[POST - 1];
    postW = Math.max(1, px(last) + last.getBoundingClientRect().width - px(postTop[0]));
    cellW = logos[0].getBoundingClientRect().width || 1;
    viewW = view.clientWidth || 1;
    fadeW = parseFloat(getComputedStyle(grid).getPropertyValue('--tg-fade')) || 24;
    const mBot = px(botPost[0]) - px(botMain[0]);
    setBotW = mBot > 1 ? mBot : setTopW;
    if (prevTop > 1 && setTopW > 1) xTop *= setTopW / prevTop;   // keep the phase across breakpoints and resizes
    if (prevBot > 1 && setBotW > 1) xBot *= setBotW / prevBot;
    if (xTop >= setTopW || xTop < -preW) xTop = mod(xTop, setTopW);
    // First measurement: start Row 2 on a staggered half-cell phase, so its cells sit between Row 1's and the row
    // fills the view edge to edge at t = 0 (botPost covers the view past the wrap point at every width).
    if (!phased && cellW > 2 && setBotW > 2) { xBot = mod(0.45 * cellW, setBotW); phased = true; }
    xBot = mod(xBot, setBotW);
    write();
  };
  // At rest, land both tracks on whole device pixels so the masked marks never sit on a blurry half pixel.
  const snap = () => {
    const d = window.devicePixelRatio || 1;
    const r = (n) => Math.round(n * d) / d;
    xTop = r(preW + xTop) - preW;
    xBot = mod(setBotW - r(setBotW - xBot), setBotW);
  };
  const setMoving = (on) => {
    list.classList.toggle('is-moving', on);
    botList.classList.toggle('is-moving', on);
  };
  setMoving(false);
  measureTracks();

  const calm = () => Math.abs(v) < 3 && glide === null;
  const loop = frames((dt) => {
    const run = ctx.running();
    if (glide !== null) {
      const from = xTop;
      xTop = damp(xTop, glide, GLIDE, dt);
      if (Math.abs(glide - xTop) < 0.2) { xTop = glide; glide = null; }
      xBot = mod(xBot + (xTop - from), setBotW);   // Row 2 glides the same distance the other way
      v = 0;
    } else {
      v = damp(v, run ? SPEED : 0, LAMBDA, dt);
      if (!run && v < 0.5) v = 0;
      const dx = v * dt;
      xTop += dx;
      xBot += dx;
      if (xTop >= setTopW) xTop = mod(xTop, setTopW);
      if (xBot >= setBotW) xBot = mod(xBot, setBotW);
    }
    const rest = !run && v === 0 && glide === null;
    if (rest) snap();
    write();
    const isCalm = calm();
    if (isCalm !== wasCalm) { wasCalm = isCalm; ctx.tilt?.update(); }
    if ((hold.hoverTop || hold.hoverBot) && !isCalm) ctx.tilt?.repoint();
    if (rest) { setMoving(false); return false; }
    return true;
  });
  const kick = () => {
    if (reduced()) return;
    setMoving(true);
    loop.kick();
  };

  ctx.settled = () => calm();
  return {
    sync() { if (ctx.running() || v > 0 || glide !== null) kick(); },
    resize() { measureTracks(); },
    focus(target) {
      const li = target?.closest?.('.tg-c');
      if (!li || !logos.includes(li)) return;
      if (target.matches && !target.matches(':focus-visible')) return;   // pointer focus: leave the link under the pointer
      const m = Math.min(fadeW + 8, Math.max(0, (viewW - cellW) / 2));  // clear of the edge fade
      const p = px(li) - px(logos[0]);
      const lo = p - (viewW - cellW - m), hi = p - m;
      const minX = -preW, maxX = setTopW + postW - viewW;               // clones cover the whole view in this range
      const valid = (c) => c >= minX - 0.5 && c <= maxX + 0.5;
      const cur = [xTop, xTop - setTopW, xTop + setTopW].filter(valid)
        .sort((a, b) => Math.abs(clamp(a, lo, hi) - a) - Math.abs(clamp(b, lo, hi) - b))[0] ?? xTop;
      const next = clamp(clamp(cur, lo, hi), minX, maxX);
      xTop = cur;   // an equivalent phase one ring away: no visual change
      if (Math.abs(next - cur) < 0.5) return;
      v = 0;
      if (Math.abs(next - xTop) > viewW) {
        xBot = mod(xBot + (next - xTop), setBotW);
        xTop = next;
        glide = null;
        write();
      } else {
        glide = next;
      }
      kick();
    },
    destroy() {
      loop.stop();
      view.removeEventListener('scroll', unscroll);
      wrap?.removeEventListener('mousedown', onDown);
      unbind?.();
      hold.hoverBot = false;
      preTop.concat(postTop).forEach((c) => c.remove());
      botRibbon.remove();
      list.style.removeProperty('transform');
      if (list.getAttribute('style') === '') list.removeAttribute('style');
      list.classList.remove('is-moving');
      wrap?.classList.remove('tg-logos--dual');
      // Restore the shared structure: .tg-logos before the quote, all 17 logos in source order.
      if (quote && wrap && quote.parentElement === stage && quote.previousElementSibling !== wrap) quote.before(wrap);
      const kids = [...list.children];
      if (kids.length !== N || logos.some((li, i) => kids[i] !== li)) list.append(...logos);
      ctx.settled = () => true;
    },
  };
}

// u1 · uses Option 1 · "1 Matrix" (the default) — Connected Architectural Hairline Drafting Sheet
// (html[data-uses-opt='1'], css/uses-v1-matrix.css owns layout).
// - Desktop 4-way hairline registration crosshairs (.use-mx-tick): two 9px + ticks pixel-aligned onto the interior
//   intersections (col 1|2 & row 1|2; col 2|3 & row 1|2), re-measured on resize and font load.
// - Singleton gliding ink cursor (.use-mx-cursor): one aria-hidden frame tracking hovered or keyboard-focused cells
//   via transform: translate3d(x, y, 0) + width/height (260ms var(--ease)), retargeting seamlessly mid-flight with a
//   crisp 1.5px top full-ink edge and --wash breath. Snaps instantly on initial entry, resize, and reduced motion.
// - Reversible sequential capability wave: while the pointer is not hovering #uses, damps scroll progress through
//   .uses-grid in an idle-stopping frames() loop. Row 1 lights 01 -> 02 -> 03 in a calm 110ms domino wave as it enters
//   the reading band, followed by Row 2 (04 -> 05 -> 06); scrolling back up cleanly rewinds Row 2 then Row 1.
// - destroy() stops rAF/timers/observers/listeners, removes injected nodes, and restores every card to clean rest.
import { clamp, damp, frames, onVisible, reduced } from './util.js';

const DOMINO_MS = 110;       // calm forward left-to-right domino step per cell
const REWIND_MS = 75;        // responsive reverse right-to-left rewind step when scrolling up
const LAMBDA = 11;           // scroll damping rate (~0.32s smooth settle)
const EPS = 0.0015;          // idle stop threshold for the damped scroll loop
const READING_BAND = 0.78;   // viewport Y fraction where a row enters the comfortable reading band
const HYST = 0.07;           // upward scroll hysteresis to prevent boundary chatter

export function mount(ctx = {}) {
  const { section, grid } = ctx;
  const cards = [...(ctx.cards || [])];
  if (!section || !grid || !cards.length) {
    return { sync() {}, destroy() {} };
  }

  const isReduced = () => (typeof ctx.reduced === 'function' ? !!ctx.reduced() : reduced());

  let destroyed = false;
  let visible = false;
  let hoverSection = false;
  let hoverCard = null;
  let focusCard = null;
  let activeCard = null;
  let lastSource = 'pointer';
  let scrollPausedByHover = false;

  // Dynamic visual row model measured from layout offsetTop (3x2 desktop, 2x3 tablet, 1x6 phone)
  let rows = [];
  let rowMid = [];
  let rowOn = [];
  let shown = 0;
  let target = 0;
  let initializedScroll = false;

  const timers = new Map(); // card index -> timeout id
  const replayRafs = new Map(); // card -> rAF id

  function clearReplay(card) {
    const id = replayRafs.get(card);
    if (id !== undefined) {
      cancelAnimationFrame(id);
      replayRafs.delete(card);
    }
    card?.querySelector('.use-vis')?.removeAttribute('data-use-reset');
  }

  function clearAllReplays() {
    for (const [card, id] of replayRafs.entries()) {
      cancelAnimationFrame(id);
      card.querySelector('.use-vis')?.removeAttribute('data-use-reset');
    }
    replayRafs.clear();
  }

  function replayDiagram(card) {
    if (destroyed || isReduced()) return;
    const vis = card?.querySelector('.use-vis');
    if (!vis) return;
    clearReplay(card);
    vis.dataset.useReset = '1';
    void vis.getBoundingClientRect();
    const id = requestAnimationFrame(() => {
      replayRafs.delete(card);
      if (!destroyed) vis.removeAttribute('data-use-reset');
    });
    replayRafs.set(card, id);
  }

  // ---------- Mounted drafting overlays (aria-hidden, excluded from trim-gen skeleton traces) ----------
  const ticks = [0, 1].map(() => {
    const t = document.createElement('span');
    t.className = 'use-mx-tick';
    t.setAttribute('aria-hidden', 'true');
    t.setAttribute('data-t-generate-skip', '');
    t.hidden = true;
    return t;
  });

  grid.append(...ticks);

  // ---------- Timer & lit-state helpers ----------
  function clearCardTimer(idx) {
    const id = timers.get(idx);
    if (id !== undefined) {
      clearTimeout(id);
      timers.delete(idx);
    }
  }

  function clearAllTimers() {
    for (const id of timers.values()) clearTimeout(id);
    timers.clear();
  }

  function setCardLit(card, on) {
    if (on) {
      if (card.dataset.useLit !== '1') card.dataset.useLit = '1';
    } else if ('useLit' in card.dataset) {
      delete card.dataset.useLit;
    }
  }

  function clearAllLit() {
    clearAllTimers();
    for (let i = 0; i < cards.length; i += 1) setCardLit(cards[i], false);
    rowOn = rows.map(() => false);
  }

  // ---------- Layout measurement: visual rows + desktop 4-way crosshair registration ticks ----------
  function measureRows() {
    const groups = [];
    for (let i = 0; i < cards.length; i += 1) {
      const top = cards[i].offsetTop;
      let g = groups.find((entry) => Math.abs(entry.top - top) <= 6);
      if (!g) {
        g = { top, indices: [] };
        groups.push(g);
      }
      g.indices.push(i);
    }
    groups.sort((a, b) => a.top - b.top);

    const gridH = Math.max(1, grid.offsetHeight);
    const nextRows = groups.map((g) => g.indices);
    const sameShape =
      nextRows.length === rows.length &&
      nextRows.every((r, k) => r.length === rows[k]?.length && r[0] === rows[k][0]);

    rows = nextRows;
    rowMid = groups.map((g) => {
      const first = cards[g.indices[0]];
      return clamp((first.offsetTop + first.offsetHeight * 0.48) / gridH, 0.08, 0.92);
    });

    if (!sameShape) {
      rowOn = rows.map((indices) => indices.some((idx) => cards[idx].dataset.useLit === '1'));
    }
  }

  function positionTicks() {
    const isDesktopThreeCol = rows.length === 2 && rows[0].length === 3 && cards.length >= 6;
    if (!isDesktopThreeCol) {
      ticks.forEach((t) => { t.hidden = true; });
      return;
    }
    const rtl = getComputedStyle(grid).direction === 'rtl';
    const yLine = cards[3].offsetTop - 1;
    for (let k = 0; k < 2; k += 1) {
      // Exact 1px seam pixel: in LTR col k's border-inline-end sits at col (k+1).offsetLeft - 1; in RTL at col k.offsetLeft
      const xLine = rtl ? cards[k].offsetLeft : (cards[k + 1].offsetLeft - 1);
      ticks[k].hidden = false;
      ticks[k].style.transform = `translate3d(${Math.round(xLine) - 4}px, ${Math.round(yLine) - 4}px, 0)`;
    }
  }

  // ---------- Active hover / focus state (surface glass + sheen + corner marks owned by card-hover.js & trim-gen-marks.js) ----------
  function updateCursor() {
    const next = lastSource === 'key' ? (focusCard || hoverCard) : (hoverCard || focusCard);
    const changed = next !== activeCard;

    if (changed) {
      if (activeCard && 'useActive' in activeCard.dataset) delete activeCard.dataset.useActive;
      activeCard = next;
      if (activeCard) activeCard.dataset.useActive = '1';
    }

    if (!activeCard) return;

    // Pause scroll-wave progression while hovered/focused, keeping sibling scroll-lit diagrams calm and complete.
    scrollLoop.stop();
    clearAllTimers();
    scrollPausedByHover = true;

    // If the newly targeted cell was already scroll-lit, replay its bare diagram cleanly once on hover/focus.
    if (changed && activeCard.dataset.useLit === '1') {
      replayDiagram(activeCard);
    }
  }

  // ---------- Reversible sequential capability wave (scroll-driven while not hovering) ----------
  function readScrollTarget() {
    const r = grid.getBoundingClientRect();
    const bandY = innerHeight * READING_BAND;
    return clamp((bandY - r.top) / Math.max(1, r.height), 0, 1);
  }

  function triggerRow(rowIdx, on, { immediate = false } = {}) {
    if (rowOn[rowIdx] === on) return;
    rowOn[rowIdx] = on;
    const indices = rows[rowIdx];
    if (!indices || !indices.length) return;

    for (const idx of indices) clearCardTimer(idx);

    if (immediate || isReduced() || indices.length === 1) {
      for (const idx of indices) setCardLit(cards[idx], on);
      return;
    }

    const order = on ? indices : [...indices].reverse();
    const step = on ? DOMINO_MS : REWIND_MS;
    order.forEach((idx, pos) => {
      const delay = pos * step;
      if (delay === 0) {
        setCardLit(cards[idx], on);
      } else {
        const id = setTimeout(() => {
          timers.delete(idx);
          if (destroyed || isReduced() || hoverSection || activeCard) return;
          if (rowOn[rowIdx] === on) setCardLit(cards[idx], on);
        }, delay);
        timers.set(idx, id);
      }
    });
  }

  function applyScrollProgress(p, { immediate = false } = {}) {
    for (let k = 0; k < rows.length; k += 1) {
      const onAt = Math.max(0.10, rowMid[k] - 0.04);
      const offAt = Math.max(0.03, onAt - HYST);
      if (!rowOn[k] && p >= onAt) {
        triggerRow(k, true, { immediate });
      } else if (rowOn[k] && p <= offAt) {
        triggerRow(k, false, { immediate });
      }
    }
  }

  const scrollLoop = frames((dt) => {
    if (destroyed || isReduced() || !visible || document.hidden || hoverSection || activeCard) {
      return false;
    }
    target = readScrollTarget();
    shown = damp(shown, target, LAMBDA, dt);
    if (Math.abs(shown - target) < EPS) shown = target;
    applyScrollProgress(shown);
    return shown !== target;
  });

  function kickScroll() {
    if (destroyed || isReduced() || !visible || document.hidden || hoverSection || activeCard) return;
    target = readScrollTarget();
    scrollLoop.kick();
  }

  // ---------- Event handlers ----------
  const keyFocus = (el) => {
    try { return !!el?.matches?.(':focus-visible'); } catch { return false; }
  };

  function cardFromEvent(e) {
    const c = e.target?.closest?.('.use');
    return c && grid.contains(c) ? c : null;
  }

  function onSectionEnter(e) {
    if (e.pointerType === 'touch') return;
    hoverSection = true;
    scrollLoop.stop();
  }

  function onSectionLeave(e) {
    if (e.pointerType === 'touch') return;
    hoverSection = false;
    if (hoverCard) {
      hoverCard = null;
      updateCursor();
    }
  }

  function onGridPointer(e) {
    if (e.pointerType === 'touch') return;
    hoverSection = true;
    const c = cardFromEvent(e);
    if (!c) return;
    if (c !== hoverCard || lastSource !== 'pointer') {
      hoverCard = c;
      lastSource = 'pointer';
      updateCursor();
    }
  }

  function onGridLeave(e) {
    if (e.pointerType === 'touch') return;
    if (!hoverCard) return;
    hoverCard = null;
    updateCursor();
  }

  function onGridFocusIn(e) {
    const c = cardFromEvent(e);
    if (!c) return;
    if (keyFocus(c)) {
      focusCard = c;
      lastSource = 'key';
      updateCursor();
    }
  }

  function onGridFocusOut(e) {
    if (grid.contains(e.relatedTarget)) return;
    if (!focusCard) return;
    focusCard = null;
    updateCursor();
  }

  function onScroll() {
    if (destroyed || isReduced() || !visible || document.hidden) return;
    if (activeCard || hoverSection) return;
    if (scrollPausedByHover) {
      scrollPausedByHover = false;
      shown = readScrollTarget();
    }
    kickScroll();
  }

  function onLayoutChange() {
    if (destroyed) return;
    measureRows();
    positionTicks();
  }

  function onVisibility() {
    if (destroyed) return;
    if (document.hidden) {
      scrollLoop.stop();
      clearAllTimers();
      return;
    }
    sync();
  }

  function handleVisible(isVis) {
    if (destroyed) return;
    visible = !!isVis;
    if (!visible) {
      scrollLoop.stop();
      clearAllTimers();
      // Drop any stale pointer hover left behind when momentum-scrolling the sheet offscreen
      if (hoverSection || hoverCard) {
        hoverSection = false;
        hoverCard = null;
        updateCursor();
      }
      if (!isReduced()) {
        const t = readScrollTarget();
        shown = target = t;
        // Snap offscreen state cleanly so scrolling back up from below rewinds Row 2 -> Row 1 naturally
        if (t <= 0.02) {
          clearAllLit();
        } else if (t >= 0.98 && !activeCard && !hoverSection) {
          applyScrollProgress(1, { immediate: true });
        }
      }
      return;
    }
    if (isReduced()) {
      clearAllLit();
      return;
    }
    onLayoutChange();
    if (!hoverSection && !activeCard && !document.hidden) {
      target = readScrollTarget();
      if (!initializedScroll) {
        initializedScroll = true;
        // If mounting while already in view, let damp() sweep from 0 for a calm initial domino wave
        shown = target >= 0.95 ? target : 0;
        if (shown >= 0.95) applyScrollProgress(shown, { immediate: true });
        else scrollLoop.kick();
      } else {
        scrollLoop.kick();
      }
    }
  }

  function sync() {
    if (destroyed) return;
    onLayoutChange();
    if (isReduced()) {
      scrollLoop.stop();
      clearAllLit();
      return;
    }
    if (activeCard) return;
    if (visible && !document.hidden && !hoverSection) {
      kickScroll();
    }
  }

  // ---------- Bind listeners & observers ----------
  section.addEventListener('pointerenter', onSectionEnter);
  section.addEventListener('pointerleave', onSectionLeave);
  grid.addEventListener('pointerover', onGridPointer);
  grid.addEventListener('pointermove', onGridPointer);
  grid.addEventListener('pointerleave', onGridLeave);
  grid.addEventListener('focusin', onGridFocusIn);
  grid.addEventListener('focusout', onGridFocusOut);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onLayoutChange, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('u1:type', onLayoutChange);

  let ro = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(onLayoutChange);
    ro.observe(grid);
    if (cards[0]) ro.observe(cards[0]);
  }

  let unwatchVisible = null;
  if (typeof ctx.onVisible === 'function') {
    unwatchVisible = ctx.onVisible.length === 1
      ? ctx.onVisible(handleVisible)
      : ctx.onVisible(section, handleVisible, { threshold: 0 });
  } else {
    unwatchVisible = onVisible(section, handleVisible, { threshold: 0 });
  }

  document.fonts?.ready?.then(() => {
    if (!destroyed) onLayoutChange();
  });

  // Initial measure
  measureRows();
  positionTicks();

  return {
    sync,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      scrollLoop.stop();
      clearAllTimers();
      clearAllReplays();
      ro?.disconnect();
      if (typeof unwatchVisible === 'function') unwatchVisible();

      section.removeEventListener('pointerenter', onSectionEnter);
      section.removeEventListener('pointerleave', onSectionLeave);
      grid.removeEventListener('pointerover', onGridPointer);
      grid.removeEventListener('pointermove', onGridPointer);
      grid.removeEventListener('pointerleave', onGridLeave);
      grid.removeEventListener('focusin', onGridFocusIn);
      grid.removeEventListener('focusout', onGridFocusOut);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onLayoutChange);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('u1:type', onLayoutChange);

      ticks.forEach((t) => t.remove());

      for (const c of cards) {
        delete c.dataset.useLit;
        delete c.dataset.useActive;
      }

      hoverCard = null;
      focusCard = null;
      activeCard = null;
    },
  };
}

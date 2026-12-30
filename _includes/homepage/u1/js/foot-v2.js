// u1 · Footer Option 2 ("Blueprint", the CAD drafting ledger) controller.
// 1. One-shot CAD vector trace on .fv2-plate when it enters the viewport (A 0ms, D 100ms, K 200ms).
// 2. Bidirectional scroll-scrubbed isometric contour depth on the 3 stacked ADK echo layers
//    (damped exponential approach, GPU-composited translate3d, zero rAF when settled or offscreen).
// 3. Reduced motion: immediately settled paths with static 3px / 6px / 9px contour offsets and zero rAF loops.
import { $, clamp, damp, frames, onVisible, reduced } from './util.js';

const ECHO_OFFSETS = [
  [2.5, 3.5],
  [5.0, 7.0],
  [7.5, 10.5],
];
const TAU = 0.09; // seconds; damped scroll catch-up
const LAMBDA = 1 / TAU;
const EPS = 0.001;

export function init(panel, ctx = {}) {
  if (!panel) return { onShow() {}, onHide() {}, destroy() {} };

  const plate = $('[data-fv2-plate]', panel);
  const echoes = [1, 2, 3].map((n) => $(`[data-fv2-echo="${n}"]`, panel));
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');

  let active = false;
  let destroyed = false;
  let inView = false;
  let traced = false;
  let traceRaf1 = 0;
  let traceRaf2 = 0;
  let target = 0;
  let shown = 0;
  let unobservePanel = null;
  let unobservePlate = null;
  let scrollBound = false;

  const setEchoes = (p) => {
    for (let i = 0; i < echoes.length; i += 1) {
      const el = echoes[i];
      if (!el) continue;
      const [dx, dy] = ECHO_OFFSETS[i];
      const x = (dx * p).toFixed(2);
      const y = (dy * p).toFixed(2);
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const clearEchoStyles = () => {
    for (const el of echoes) {
      if (el) el.style.removeProperty('transform');
    }
  };

  const measureProgress = () => {
    if (!plate) return 0;
    const r = plate.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    // 0 as plate top meets viewport bottom; 1 once plate settles comfortably inside the viewport.
    const travel = Math.max(1, r.height * 0.92);
    return clamp((vh - r.top) / travel, 0, 1);
  };

  const loop = frames((dt) => {
    if (!active || !inView || reduced() || document.hidden) return false;
    shown = damp(shown, target, LAMBDA, dt);
    if (Math.abs(target - shown) < EPS) {
      shown = target;
      setEchoes(shown);
      return false;
    }
    setEchoes(shown);
    return true;
  });

  const onScroll = () => {
    if (!active || !inView || reduced() || document.hidden) return;
    target = measureProgress();
    loop.kick();
  };

  const onVisChange = () => {
    if (document.hidden) {
      loop.stop();
    } else if (active && inView && !reduced()) {
      target = measureProgress();
      loop.kick();
    }
  };

  const bindScroll = () => {
    if (scrollBound) return;
    scrollBound = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisChange);
  };

  const unbindScroll = () => {
    if (!scrollBound) return;
    scrollBound = false;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    document.removeEventListener('visibilitychange', onVisChange);
  };

  // ---------- Trace trigger & lifecycle ----------
  const cancelTrace = () => {
    if (traceRaf1) {
      cancelAnimationFrame(traceRaf1);
      traceRaf1 = 0;
    }
    if (traceRaf2) {
      cancelAnimationFrame(traceRaf2);
      traceRaf2 = 0;
    }
  };

  const settleStatic = () => {
    cancelTrace();
    loop.stop();
    unbindScroll();
    unobservePlate?.();
    unobservePlate = null;
    if (plate) plate.dataset.trace = 'done';
    traced = true;
    clearEchoStyles();
  };

  const triggerTrace = () => {
    if (!plate || traced || !active || reduced()) return;
    cancelTrace();
    // Double-rAF guarantees the armed dashoffset paints before transitioning cleanly to 0.
    traceRaf1 = requestAnimationFrame(() => {
      traceRaf1 = 0;
      if (!active || traced || !plate) return;
      traceRaf2 = requestAnimationFrame(() => {
        traceRaf2 = 0;
        if (!active || traced || !plate) return;
        plate.dataset.trace = 'done';
        traced = true;
        unobservePlate?.();
        unobservePlate = null;
      });
    });
  };

  function onShow() {
    if (destroyed || active) return;
    active = true;

    if (reduced()) {
      settleStatic();
      return;
    }

    if (plate && !traced) {
      plate.dataset.trace = 'arm';
      unobservePlate = onVisible(
        plate,
        (vis) => {
          if (vis) triggerTrace();
        },
        { threshold: 0.15 },
      );
    }

    unobservePanel = onVisible(
      panel,
      (vis) => {
        inView = vis;
        if (vis && active && !reduced()) {
          target = measureProgress();
          setEchoes(shown);
          bindScroll();
          if (Math.abs(target - shown) >= EPS) loop.kick();
        } else {
          loop.stop();
          unbindScroll();
        }
      },
      { threshold: 0 },
    );

    // Immediate sync if already scrolled into view when switched live.
    if (plate) {
      const r = panel.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      if (r.top < vh && r.bottom > 0) {
        inView = true;
        target = measureProgress();
        setEchoes(shown);
        bindScroll();
        if (Math.abs(target - shown) >= EPS) loop.kick();
      }
    }
  }

  function onHide() {
    if (!active) return;
    active = false;
    inView = false;
    cancelTrace();
    loop.stop();
    unbindScroll();
    unobservePanel?.();
    unobservePanel = null;
    unobservePlate?.();
    unobservePlate = null;
  }

  const onMotionChange = () => {
    if (!active) return;
    if (reduced()) {
      settleStatic();
    } else {
      active = false;
      onShow();
    }
  };
  reduceMQ.addEventListener('change', onMotionChange);

  function destroy() {
    if (destroyed) return;
    onHide();
    destroyed = true;
    reduceMQ.removeEventListener('change', onMotionChange);
    clearEchoStyles();
  }

  // Auto-activate if mounted directly while Option 2 is currently selected/visible.
  const isSelected = document.documentElement.dataset.footerOpt === '2' || (!panel.inert && panel.offsetParent !== null);
  if (isSelected) {
    onShow();
  }

  return { onShow, onHide, destroy };
}

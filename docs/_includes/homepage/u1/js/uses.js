// u1 · uses orchestrator: switches live between the two box-free #uses options (html[data-uses-opt='1' | '2']).
//   1 Matrix (uses-v1-matrix.js, default) — connected hairline drafting sheet + singleton gliding ink cursor
//   2 Ledger (uses-v2-ledger.js)          — zero-box open architectural spec rows
//   Legacy values from saved presets and old links: '4' (the old Matrix slot) reads as '1', '5' (the old Ledger slot)
//   as '2', and anything else as '1'.
// Owns the non-trim-gen entrance fallback, full option teardown + 6-card DOM verification before mounting the next
// option, live u1:tweak / MutationObserver / reduced-motion / resize / visibility sync, and window.__u1Uses.
import { $$, reduced, onReducedChange, onVisible, announce } from './util.js';
import { mount as mountMatrix } from './uses-v1-matrix.js';

const STAGGER = 60;

const MODES = {
  '1': 'matrix',
};

const MOUNT = {
  '1': mountMatrix,
};

const SYNC_TWEAK_KINDS = new Set(['pad', 'type', 'corners', 'theme', 'all', 'teams', 'reveal']);

const normOpt = () => '1';

function cleanEmptyStyle(el) {
  if (el.getAttribute('style') === '') el.removeAttribute('style');
}

export function init(section, bootCtx) {
  const grid = section.querySelector('.uses-grid');
  const cards = grid ? $$('.use', grid) : [];
  if (!grid || !cards.length) return;

  const root = document.documentElement;
  const gridParent = grid.parentElement;
  const isReduced = () => Boolean(bootCtx?.reduced ? bootCtx.reduced() : reduced());
  const say = (text) => (bootCtx?.announce || announce)(text);

  // ---------- Entrance fallback for non-trim-gen loads (lab/uses.html or fallback without trim-gen) ----------
  const markEntered = (list, stagger = true) => {
    list.forEach((c, k) => {
      if (stagger && !isReduced()) c.style.setProperty('--rv-d', `${k * STAGGER}ms`);
      else c.style.removeProperty('--rv-d');
      c.classList.add('is-in');
      cleanEmptyStyle(c);
    });
  };
  let enteredAll = false;
  if (isReduced() || !('IntersectionObserver' in window)) {
    markEntered(cards, false);
    enteredAll = true;
  } else {
    let seenCount = 0;
    const io = new IntersectionObserver((entries) => {
      const batch = entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target)
        .sort((a, b) => cards.indexOf(a) - cards.indexOf(b));
      if (!batch.length) return;
      batch.forEach((c) => io.unobserve(c));
      markEntered(batch, true);
      seenCount += batch.length;
      if (seenCount >= cards.length) enteredAll = true;
      setTimeout(() => {
        batch.forEach((c) => {
          c.style.removeProperty('--rv-d');
          cleanEmptyStyle(c);
        });
      }, 1200);
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    cards.forEach((c) => io.observe(c));
  }

  // Normalize html[data-uses-opt] into '1' | '2' before the initial mount
  const initOpt = normOpt(root.dataset.usesOpt);
  if (root.dataset.usesOpt !== initOpt) root.dataset.usesOpt = initOpt;

  let active = null;
  let activeOpt = '';
  let activeMode = '';
  let syncRaf = 0;

  /** Verify .uses-grid sits in its original parent and holds solely the 6 pristine cards in DOM order. */
  function verifyCleanDom() {
    if (gridParent && grid.parentElement !== gridParent) gridParent.append(grid);

    for (const child of [...grid.children]) {
      if (!cards.includes(child)) {
        if (child.querySelector('.use')) {
          for (const c of cards) {
            if (child.contains(c)) grid.append(c);
          }
        }
        child.remove();
      }
    }

    const inOrder = grid.children.length === cards.length
      && cards.every((c, i) => grid.children[i] === c);
    if (!inOrder) {
      const frag = document.createDocumentFragment();
      for (const c of cards) frag.append(c);
      grid.replaceChildren(frag);
    }

    if (grid.hasAttribute('style')) grid.removeAttribute('style');

    for (const c of cards) {
      delete c.dataset.useActive;
      delete c.dataset.useLit;
      cleanEmptyStyle(c);
      c.querySelector('.use-vis')?.removeAttribute('data-use-reset');
    }
  }

  function makeCtx() {
    return {
      section,
      grid,
      cards: [...cards],
      reduced: isReduced,
      onVisible,
      announce: say,
    };
  }

  function apply({ force = false } = {}) {
    const next = normOpt(root.dataset.usesOpt);
    if (root.dataset.usesOpt !== next) root.dataset.usesOpt = next;
    if (!force && next === activeOpt && active) return;

    // 1. Tear down the previous option completely before mounting the next
    cancelAnimationFrame(syncRaf);
    syncRaf = 0;
    if (active) {
      try {
        active.destroy?.();
      } catch (err) {
        console.warn(`[u1] uses option "${activeOpt}" (${activeMode}) teardown failed`, err);
      }
      active = null;
    }

    // 2. Verify the 6-card DOM invariant before mounting
    verifyCleanDom();

    // Ensure non-trim-gen fallback never leaves cards hidden after a live switch
    if (!enteredAll && (isReduced() || !root.hasAttribute('data-trim-gen'))) {
      const r = section.getBoundingClientRect();
      if (r.top < (window.innerHeight || 900) && r.bottom > 0) {
        markEntered(cards, false);
        enteredAll = true;
      }
    }

    // 3. Mount the active option immediately
    activeOpt = next;
    activeMode = MODES[next];
    section.dataset.usesMode = activeMode;

    const mountFn = MOUNT[next];
    if (mountFn) {
      try {
        active = mountFn(makeCtx()) || null;
      } catch (err) {
        console.warn(`[u1] uses option "${next}" (${activeMode}) failed`, err);
        active = null;
      }
    }
  }

  function scheduleSync() {
    if (syncRaf || document.hidden) return;
    syncRaf = requestAnimationFrame(() => {
      syncRaf = 0;
      if (!document.hidden) active?.sync?.();
    });
  }

  // ---------- Option lifecycle listeners ----------
  const onTweak = (e) => {
    const d = e?.detail || {};
    const v = d.state?.uses ?? d.state?.usesOpt ?? d.uses ?? d.usesOpt;
    if (v != null) {
      const next = normOpt(v);
      if (root.dataset.usesOpt !== next) root.dataset.usesOpt = next;
    }
    const prev = activeOpt;
    apply();
    if (activeOpt === prev && SYNC_TWEAK_KINDS.has(d.kind)) {
      scheduleSync();
    }
  };

  window.addEventListener('u1:tweak', onTweak);
  document.addEventListener('u1:tweak', onTweak);
  new MutationObserver(() => apply()).observe(root, { attributes: true, attributeFilter: ['data-uses-opt'] });

  onReducedChange(() => {
    if (isReduced() && !enteredAll) {
      markEntered(cards, false);
      enteredAll = true;
    }
    if (active?.sync) active.sync();
    else apply({ force: true });
  });

  window.addEventListener('resize', scheduleSync, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(syncRaf);
      syncRaf = 0;
    } else {
      scheduleSync();
    }
  });

  // Initial mount
  apply();

  // Clean read-only debug hook for automated verification (non-destructive helpers only)
  const debugApi = Object.freeze({
    get opt() { return activeOpt; },
    get mode() { return activeMode; },
    switchTo(n) {
      const next = normOpt(n);
      const changed = next !== activeOpt || root.dataset.usesOpt !== next;
      if (root.dataset.usesOpt !== next) root.dataset.usesOpt = next;
      apply();
      if (changed) {
        document.dispatchEvent(new CustomEvent('u1:tweak', {
          bubbles: true,
          detail: { kind: 'uses', state: { uses: next } },
        }));
      }
      return activeOpt;
    },
  });
  Object.defineProperty(window, '__u1Uses', {
    value: debugApi,
    configurable: true,
    enumerable: false,
    writable: false,
  });
}

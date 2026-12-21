// u1 · control: "Control every step and every token." The "control" lane owns this file.
// Option 4's structure without its paint: a headline, four plain text tabs, one code well.
// The well is the only surface; the tabs stand on the ground. The chosen sentence is the well's caption, on the right
// of the file name in the bar (Round 8). Natural content height with shared --section-pad (never full-screen):
// vertical scroll smoothly steps through the four tabs forward and back while the section travels through view;
// a click or arrow key switches immediately without jumping the page.
// Each animated change dispatches the shared `adk:code-change` event on the well (js/code-cards.js listens).
import { $, $$, tabs as makeTabs, reduced } from './util.js';
import { attachScrollTabs } from './scroll-tabs.js';

export async function init(section) {
  const list = $('[data-control-tabs]', section);
  const panel = $('[data-control-panel]', section);
  const well = $('.control-code', section);
  const ind = $('.tabs-ind', list);
  const lines = $$('.control-line', section);
  const pres = $$('.control-pre', section);
  const groups = [lines, pres];
  const N = pres.length;

  pres.forEach((p) => $$('.ln.hl', p).forEach((ln, j) => ln.style.setProperty('--hl-i', String(j))));

  // ---------- The hand-off: one sample on screen; a change retargets from what is displayed ----------
  let shown = 0;
  // The caption's travel is read where it rolls (the bar sets a shorter roll than the section would)
  const roll = (el) => parseFloat(getComputedStyle(el).getPropertyValue('--control-roll')) || 6;
  let stillFrame = 0;
  const still = (fn) => {
    section.dataset.still = '';
    fn();
    void section.offsetWidth;
    cancelAnimationFrame(stillFrame);
    stillFrame = requestAnimationFrame(() => { delete section.dataset.still; });
  };
  function show(k, { instant = false, source = 'user', speed = 0 } = {}) {
    if (k === shown && !instant) return;
    const dir = k >= shown ? 1 : -1;
    section.style.setProperty('--control-dir', String(dir));
    const apply = () => {
      for (const group of groups) {
        group.forEach((el, i) => {
          const on = i === k;
          // The caption rolls in from below going forward (from above going back), unless it is still on screen,
          // in which case it continues from where it is.
          if (on && group === lines && !instant && !el.classList.contains('is-on') && parseFloat(getComputedStyle(el).opacity) < 0.05) {
            el.style.transition = 'none';
            el.style.transform = `translate3d(0, ${dir * roll(el)}px, 0)`;
            void el.offsetWidth;
            el.style.transition = '';
            el.style.transform = '';
          }
          el.classList.toggle('is-on', on);
          if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
          if (group === pres) el.inert = !on;
        });
      }
    };
    const quiet = instant || reduced();
    if (quiet) still(apply); else apply();
    const changed = k !== shown;
    shown = k;
    panel.setAttribute('aria-labelledby', `control-tab-${k}`);
    syncMore();
    // The shared code-card contract (_briefs/r8/CLIENT-BRIEF.md §3): an animated change of sample tells the card
    // treatments (js/code-cards.js). The silent first paint and reduced-motion switches (instant paints) stay quiet.
    if (changed && !quiet && well) {
      well.dispatchEvent(new CustomEvent('adk:code-change', {
        bubbles: true,
        detail: { section: 'control', index: k, dir, source, speed, instant: Boolean(instant) },
      }));
    }
  }

  // ---------- Code that is wider than the well scrolls sideways; the right edge fades while there is more ----------
  function syncMore() {
    for (const p of pres) p.toggleAttribute('data-more', p.scrollWidth - p.clientWidth - p.scrollLeft > 2);
  }
  pres.forEach((p) => p.addEventListener('scroll', syncMore, { passive: true }));

  // ---------- Tabs (js/util.js): roving focus, arrow keys, Home and End ----------
  let story = null;
  let instantNext = false;
  let pendingMeta = null;
  const tabs = makeTabs(list, (i, _tab, { user }) => {
    const meta = pendingMeta || { source: user ? 'user' : 'scroll', speed: 0 };
    pendingMeta = null;
    if (user) story?.lockUser(i);
    show(i, { instant: instantNext, source: meta.source, speed: meta.speed });
    render(null, { animate: !instantNext });
    instantNext = false;
  });

  // ---------- The ink segment (this module owns it; util's own placement is overwritten after each of its calls).
  // It always stands under the chosen tab and glides to the new one when the chosen tab changes. ----------
  const wrap = list.parentElement;
  function fit() {
    const was = list.hasAttribute('data-split');
    if (was) list.removeAttribute('data-split');
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const need = tabs.items.reduce((sum, t) => sum + t.getBoundingClientRect().width, 0) + gap * (tabs.items.length - 1);
    const cs = getComputedStyle(wrap);
    const room = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    list.toggleAttribute('data-split', need > room + 0.5);
    return was !== list.hasAttribute('data-split');
  }
  let boxes = [];
  let indY = NaN;
  function measure() {
    boxes = tabs.items.map((t) => ({ x: t.offsetLeft, w: t.offsetWidth, y: t.offsetTop + t.offsetHeight - 1, h: t.offsetHeight }));
    const rows = new Set(boxes.map((b) => b.y)).size;
    list.dataset.rows = String(rows);
    if (boxes[0]) list.style.setProperty('--control-row', `${boxes[0].h}px`);
  }
  function placeInd(x, w, y, animate) {
    ind.style.transition = animate && y === indY ? '' : 'none';
    ind.style.transform = `translateX(${x.toFixed(2)}px)`;
    ind.style.width = `${w.toFixed(2)}px`;
    ind.style.top = `${y}px`;
    ind.style.bottom = 'auto';
    indY = y;
  }
  function render(_st, { animate = true } = {}) {
    if (!boxes.length) return;
    const b = boxes[tabs.index];
    if (b) placeInd(b.x, b.w, b.y, animate);
  }

  let hasScrollInit = false;
  let lastScrollX = 0;
  let lastScrollT = 0;
  let scrollSpeed = 0;
  const HYST = 0.06; // deadband around mid-gap so pausing on a boundary never chatters

  fit();
  measure();
  syncMore();
  render(null, { animate: false });
  new ResizeObserver(() => { measure(); syncMore(); render(null, { animate: false }); }).observe(list);
  new ResizeObserver(() => { fit(); measure(); render(null, { animate: false }); }).observe(wrap);
  new ResizeObserver(syncMore).observe(panel);
  document.fonts?.ready.then(() => { fit(); measure(); render(null, { animate: false }); });
  document.addEventListener('u1:tweak', (e) => {
    if (e.detail?.kind === 'type') { fit(); measure(); syncMore(); render(null, { animate: false }); story?.refresh(); }
  });

  // ---------- Natural-height scroll navigation across all 4 tabs (forward & backward) ----------
  story = attachScrollTabs(section, {
    steps: N,
    list,
    onUpdate(st) {
      const now = performance.now();
      if (!hasScrollInit || st.snap) {
        hasScrollInit = true;
        lastScrollX = st.x;
        lastScrollT = now;
        scrollSpeed = 0;
        const k = Math.round(st.x);
        if (k !== tabs.index) { instantNext = true; tabs.select(k); }
        else show(k, { instant: true });
        render(st, { animate: false });
        return;
      }
      const dt = (now - lastScrollT) / 1000;
      if (dt > 0.004 && dt < 0.35) scrollSpeed = scrollSpeed * 0.65 + (Math.abs(st.x - lastScrollX) / dt) * 0.35;
      else if (dt >= 0.35) scrollSpeed = 0;
      lastScrollX = st.x;
      lastScrollT = now;
      const cur = tabs.index;
      if (Math.abs(st.x - cur) >= 0.5 + HYST) {
        const next = Math.min(N - 1, Math.max(0, Math.round(st.x)));
        if (next !== cur) {
          pendingMeta = { source: 'scroll', speed: scrollSpeed };
          tabs.select(next);
        }
      }
      render(st);
    },
  });
  section.control = { show, tabs, story, get shown() { return shown; } };
}

// u1 · hero: pointer coordinate tracking inside the "control" drafting reticle (.ctl-mark).
import { clamp } from './util.js';

export function init(section, ctx) {
  initCtlMark(section, ctx);
}

function initCtlMark(section, ctx) {
  const fine = matchMedia('(pointer: fine)');
  let cur = null;
  const clear = (el) => {
    el.style.removeProperty('--ctl-x');
    el.style.removeProperty('--ctl-y');
  };
  section.addEventListener('pointermove', (e) => {
    const el = e.target instanceof Element ? e.target.closest('.ctl-mark') : null;
    if (cur && cur !== el) { clear(cur); cur = null; }
    if (!el || !section.contains(el)) return;
    if (e.pointerType === 'touch' || !fine.matches || ctx.reduced?.()) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    cur = el;
    const x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
    const y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
    el.style.setProperty('--ctl-x', `${x.toFixed(1)}%`);
    el.style.setProperty('--ctl-y', `${y.toFixed(1)}%`);
  }, { passive: true });
  section.addEventListener('pointerout', (e) => {
    if (!cur) return;
    const to = e.relatedTarget;
    if (to instanceof Node && cur.contains(to)) return;
    clear(cur);
    cur = null;
  }, { passive: true });
}

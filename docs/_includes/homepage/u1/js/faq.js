// u1 · faq: Questions — centered hairline accordion (Lines).
// The five canonical pairs live once in ol[data-faq-src]. With JavaScript off, all five answers show as plain text.
import { $, $$, reduced } from './util.js';

function durOf(el) {
  const v = getComputedStyle(el).transitionDuration.split(',')[0].trim();
  return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000 || 0;
}

export function init(section, ctx) {
  const list = $('[data-faq-src]', section);
  if (list) initAccordion(list, ctx);
}

// ---------- Accordion (Lines): one answer open at a time, both heights easing together ----------
function initAccordion(list, ctx) {
  const items = $$('.faq-item', list).map((li, i) => ({
    li, i, q: $('.faq-q', li).textContent.trim(), a: $('.faq-a', li),
  }));
  let openIndex = -1;

  const easeRow = (p, open, animate) => {
    clearTimeout(p._faqT);
    p.inert = !open;
    if (!animate) {
      p.style.height = '';
      if (open) p.removeAttribute('hidden'); else p.setAttribute('hidden', 'until-found');
      return;
    }
    const from = p.hasAttribute('hidden') ? 0 : p.getBoundingClientRect().height;
    if (open) p.removeAttribute('hidden');
    const to = open ? p.scrollHeight : 0;
    p.style.height = `${from}px`;
    void p.offsetHeight;
    p.style.height = `${to}px`;
    p._faqT = setTimeout(() => {
      if (open) p.style.height = '';
      else { p.setAttribute('hidden', 'until-found'); p.style.height = ''; }
    }, durOf(p) + 40);
  };

  const set = (i, { animate = true, user = false } = {}) => {
    openIndex = i;
    items.forEach((it, k) => {
      const open = k === i;
      const was = it.btn.getAttribute('aria-expanded') === 'true';
      if (open === was && animate) return;
      it.btn.setAttribute('aria-expanded', String(open));
      it.li.classList.toggle('is-open', open);
      easeRow(it.p, open, animate && !reduced());
    });
    if (user && i >= 0) ctx.announce(items[i].a.textContent);
  };

  items.forEach((it, i) => {
    const h = $('.faq-h', it.li);
    const q = $('.faq-q', it.li);
    const p = $('.faq-p', it.li);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'faq-btn';
    btn.id = `faq-q-${i + 1}`;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', `faq-a-${i + 1}`);
    btn.append(q);
    btn.insertAdjacentHTML('beforeend', '<span class="faq-plus" aria-hidden="true"></span>');
    h.append(btn);
    p.id = `faq-a-${i + 1}`;
    p.setAttribute('role', 'region');
    p.setAttribute('aria-labelledby', btn.id);
    p.setAttribute('hidden', 'until-found');
    p.inert = true;
    p.addEventListener('beforematch', () => set(i, { animate: false })); // find-in-page opens the row
    btn.addEventListener('click', () => set(openIndex === i ? -1 : i, { user: true }));
    btn.addEventListener('keydown', (e) => {
      const n = items.length;
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      items[(to + n) % n].btn.focus();
    });
    it.btn = btn;
    it.p = p;
  });
  list.classList.add('is-acc');
}

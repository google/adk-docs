// u1 · trim, gen family (lane trim-gen): construction marks on the ruled containers. One set of four corner marks,
// shown on the container the pointer rests on (or that holds keyboard focus), retargeted from cell to cell: the set
// travels to the next container instead of blinking off and on. The dialect is CSS (css/trim-gen.css):
// look pixel = corner brackets of small square dots; look draft = square handles with short dotted guides.
//
// Marks take no pointer input, sit in the corners and never over text (each target has its own inset), appear in
// about 140ms and leave in about 200ms (CSS). Reduced motion: they appear at once and jump. Touch: none.
// The follow loop runs only while the marks travel or their container moves (scroll, a morphing card), then stops.

// [selector, pixel brackets [x, y] inset (+ inside the box, - outside), draft handles [x, y] inset, draft line fix].
// The line fix moves a handle onto the hairline pixel where the line is drawn outside the box: a ruled sheet draws
// each cell's left and top lines as its neighbours' right and bottom borders ([-1, -1, 0, 0]); a FAQ row's bottom
// line is the next row's top line ([0, 0, 0, 1]). A container the page already marks itself is left out: code cards
// under Decode (code=2) carry their own corner brackets.
// Unified hover & focus corner handles across every ruled container and interactive card on the page:
// #how nodes + card, #teams logos + quote card, code cards, #uses Matrix cells + Ledger rows, #faq rows,
// and #start footer cells (Option 1 .foot-link & Option 2 Blueprint .fv2-sdk + .fv2-cell-id).
const TARGETS = [
  ['#how .how-n', [6, 6], [0, 0]],
  ['#how .how-card', [6, 6], [0, 0]],
  ['#teams .tg-c', [6, 6], [0, 0]],
  ['#teams .tg-quote', [6, 6], [0, 0]],
  [':is(#control, #models, #languages, #deploy) .code', [6, 6], [0, 0]],
  ['html[data-uses-opt="2"] #uses .use', [-14, 0], [0, 0], [0, 0, 0, 1]],
  ['#uses .use', [6, 6], [0, 0], [-1, -1, 0, 0]],
  ['#faq :is(.faq-item, .faq-ask-row)', [-14, 0], [0, 0], [0, 0, 0, 1]],
  ['#start .foot-link', [6, 6], [0, 0]],
  ['#start .fv2-sdk', [6, 6], [0, 0], [-1, -1, 0, 0]],
  ['#start .fv2-cell-id', [6, 6], [0, 0], [-1, -1, 0, 0]],
];
const SEL = TARGETS.map((t) => t[0]).join(', ');
const TRAVEL = 180; // ms, one move from container to container (ease out)
const ease = (x) => 1 - (1 - x) ** 3;

export function createMarks({ reduced }) {
  const root = document.documentElement;
  const box = document.createElement('div');
  box.className = 'tg-marks';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<i data-c="tl"><b></b></i><i data-c="tr"><b></b></i><i data-c="br"><b></b></i><i data-c="bl"><b></b></i>';
  (document.getElementById('adk-home-portal') || document.body).appendChild(box);
  const corners = [...box.children];

  let hoverEl = null, focusEl = null, cur = null, from = null, fromRect = null, t0 = 0, raf = 0, still = 0, last = '';
  const specOf = (el) => {
    const t = TARGETS.find(([s]) => el.matches(s));
    if (!t) return { d: [0, 0], fix: [0, 0, 0, 0] };
    return root.dataset.look === 'draft' ? { d: t[2], fix: t[3] || [0, 0, 0, 0] } : { d: t[1], fix: [0, 0, 0, 0] };
  };
  const find = (n) => {
    if (!n || n.nodeType !== 1) return null;
    const el = n.closest(SEL);
    return el && !el.closest('[inert]') ? el : null;
  };

  function rectOf(el) {
    const r = el.getBoundingClientRect(), { d: [dx, dy], fix } = specOf(el);
    return { l: r.left + dx + fix[0], t: r.top + dy + fix[1], r: r.right - dx + fix[2], b: r.bottom - dy + fix[3] };
  }
  function draw(now) {
    raf = 0;
    if (!cur) return;
    const a = rectOf(cur);
    let k = reduced() || !from ? 1 : ease(Math.min(1, (now - t0) / TRAVEL));
    let q = a;
    if (k < 1) {
      const f = from.isConnected ? rectOf(from) : fromRect;
      q = { l: f.l + (a.l - f.l) * k, t: f.t + (a.t - f.t) * k, r: f.r + (a.r - f.r) * k, b: f.b + (a.b - f.b) * k };
    } else from = null;
    // whole pixels, so 1px dots and edges stay crisp; the right and bottom marks sit on the last pixel inside
    const L = Math.round(q.l), T = Math.round(q.t), R = Math.round(q.r) - 1, B = Math.round(q.b) - 1;
    const sig = `${L},${T},${R},${B}`;
    if (sig !== last) {
      last = sig; still = 0;
      corners[0].style.transform = `translate3d(${L}px, ${T}px, 0)`;
      corners[1].style.transform = `translate3d(${R}px, ${T}px, 0)`;
      corners[2].style.transform = `translate3d(${R}px, ${B}px, 0)`;
      corners[3].style.transform = `translate3d(${L}px, ${B}px, 0)`;
    } else still++;
    // keep following while travelling or while the container still moves; stop after a few still frames
    if (k < 1 || still < 8) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (cur && !raf) { still = 0; raf = requestAnimationFrame(draw); } };

  function show(el) {
    if (el === cur) return;
    if (!el) {
      if (cur) { fromRect = rectOf(cur); }
      cur = null; from = null;
      box.classList.remove('is-on');
      return;
    }
    const wasOn = box.classList.contains('is-on') && cur;
    from = wasOn ? cur : null;
    fromRect = wasOn ? rectOf(cur) : null;
    cur = el; t0 = performance.now(); last = '';
    box.toggleAttribute('data-float', !!el.closest('#get-adk'));   // over the floating card; else under the header
    if (!wasOn) { cancelAnimationFrame(raf); raf = 0; draw(t0); } // jump into place, then fade in
    box.classList.add('is-on');
    kick();
  }
  const sync = () => show(hoverEl || focusEl);

  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const onOver = (e) => { if (e.pointerType === 'touch' || !fine.matches) return; hoverEl = find(e.target); sync(); };
  const onOut = (e) => { if (!e.relatedTarget) { hoverEl = null; sync(); } };
  const onFocusIn = (e) => {
    const t = find(e.target);
    focusEl = t && e.target.matches(':focus-visible') ? t : null;
    sync();
  };
  const onFocusOut = (e) => { if (!find(e.relatedTarget)) { focusEl = null; sync(); } };
  const onDown = (e) => { if (e.pointerType === 'touch') { hoverEl = null; focusEl = null; sync(); } };
  const onBlur = () => { hoverEl = null; focusEl = null; sync(); };
  const onVis = () => { if (document.hidden) onBlur(); };
  // A live option switch (Teams/Uses/Footer) rebuilds rows or marks panels inert: drop targets that stopped qualifying.
  const onTweak = () => {
    const keep = (el) => (el && el.isConnected && find(el) === el ? el : null);
    hoverEl = keep(hoverEl);
    focusEl = keep(focusEl);
    sync();
    kick();
  };

  document.addEventListener('pointerover', onOver, { passive: true });
  document.addEventListener('pointerout', onOut, { passive: true });
  document.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVis);
  document.addEventListener('transitionrun', kick, { passive: true }); // a container that morphs (the Get ADK card)
  document.addEventListener('u1:opt', kick);
  document.addEventListener('u1:tweak', onTweak);

  return {
    destroy() {
      cancelAnimationFrame(raf); raf = 0;
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      removeEventListener('scroll', kick);
      removeEventListener('resize', kick);
      removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('transitionrun', kick);
      document.removeEventListener('u1:opt', kick);
      document.removeEventListener('u1:tweak', onTweak);
      box.remove();
    },
  };
}

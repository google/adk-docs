// u1 · open: #models, #languages and #deploy (Round 8). init(section) runs once per section; section.id says which.
// Three natural-height scroll-driven tabbed sections using shared --section-pad (never full-screen sticky pins):
// vertical scroll steps through the text tabs forward and back while the section travels through view; clicking or
// using arrow keys switches immediately in place without jumping the page.
//   models:    only the second import and the value after model= roll, in the scroll's direction.
//   languages: the code hands off in place (Control's timing); the bar's file name, with its language mark, and the
//              install command roll. Each tab leads with its language mark; the ink segment spans mark + name.
//   deploy:    the yellow mark moves to the step's command; the bar's caption rolls and the copy button copies that
//              command; the four targets take full ink on step 2.
// Every visible change (not the first paint, not an instant one) dispatches `adk:code-change` on the section's .code
// figure, for js/code-cards.js.
import { $, $$, tabs as makeTabs, reduced } from './util.js';
import { lex, html, sharedStart } from './open-hl.js';
import { attachScrollTabs } from './scroll-tabs.js';
import DATA from './open-data.js';

const STEPS = {
  models: { steps: 4 },
  languages: { steps: 5 },
  deploy: { steps: 3 },
};

export function init(section) {
  if (section.id === 'models') return initModels(section);
  if (section.id === 'languages') return initLanguages(section);
  if (section.id === 'deploy') return initDeploy(section);
  return undefined;
}

/** A CSS time variable in ms (a test hook, window.__openSlow, slows the clean-up with the animations). */
const msVar = (el, name, fallback) => {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  const ms = v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : fallback;
  return (Number.isFinite(ms) ? ms : fallback) * (window.__openSlow || 1);
};

// ---------------------------------------------------------------------------------------------------------------
/** One natural-height scroll-driven tabbed section (matching js/control.js).
 *  section: the [data-scroll-tabs] section; list: its [role=tablist] of .tab buttons and one .tabs-ind;
 *  paint(k, { dir, instant }): shows step k (dir 1 forward, -1 back; instant: no motion). */
function scrollStory(section, list, paint, { steps }) {
  const well = $('.code', section);
  const panel = $('[role="tabpanel"]', section);
  const ind = $('.tabs-ind', list);

  // ---------- The change: one step on screen; a change retargets from what is displayed ----------
  let shown = 0;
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
    const quiet = instant || reduced();
    if (quiet) still(() => paint(k, { dir, instant: true })); else paint(k, { dir, instant: false });
    shown = k;
    panel.setAttribute('aria-labelledby', tabs.items[k].id);
    if (!quiet) {
      well.dispatchEvent(new CustomEvent('adk:code-change', {
        bubbles: true,
        detail: { section: section.id, index: k, dir, source, speed, instant: Boolean(quiet) },
      }));
    }
  }

  // ---------- Tabs (js/util.js): roving focus, arrow keys, Home and End ----------
  let story = null;
  let instantNext = false;
  let pendingMeta = null;
  const tabs = makeTabs(list, (i, _tab, { user }) => {
    const meta = pendingMeta || { source: user ? 'user' : 'scroll', speed: 0 };
    pendingMeta = null;
    if (user) story?.lockUser(i);
    show(i, { instant: instantNext, source: meta.source, speed: meta.speed });
    render({ animate: !instantNext });
    instantNext = false;
  });

  // ---------- The ink segment (this helper owns it; util's own placement is overwritten after each of its calls).
  // It always stands under the chosen tab and glides to the new one when the chosen tab changes, in the same moment as
  // the card. To another row (a wrapped tab row) it moves at once. ----------
  // x and width come from the painted boxes, not offsetLeft/offsetWidth, which round to whole pixels (up to 0.5px off
  // the tab). The reveal only lifts tabs (translateY), so x and width stay true mid-reveal; the row and top come from
  // layout offsets. A tab's box holds its mark and its name (#languages), so the segment spans both.
  let boxes = [];
  let indY = NaN;
  function measure() {
    const lr = list.getBoundingClientRect();
    const k = lr.width / (list.offsetWidth || 1);
    const sx = Math.abs(k - 1) > 0.01 ? k : 1; // a scaled list (none today) measures in its own pixels
    boxes = tabs.items.map((t) => {
      const r = t.getBoundingClientRect();
      return { x: (r.left - lr.left) / sx - list.clientLeft, w: r.width / sx, y: t.offsetTop + t.offsetHeight - 1, h: t.offsetHeight };
    });
    list.dataset.rows = String(new Set(boxes.map((b) => b.y)).size);
    if (boxes[0]) list.style.setProperty('--open-row', `${boxes[0].h}px`);
  }
  function render({ animate = true } = {}) {
    const b = boxes[tabs.index];
    if (!b) return;
    ind.style.transition = animate && b.y === indY ? '' : 'none';
    ind.style.transform = `translateX(${b.x.toFixed(2)}px)`;
    ind.style.width = `${b.w.toFixed(2)}px`;
    ind.style.top = `${b.y}px`;
    ind.style.bottom = 'auto';
    indY = b.y;
  }

  let hasScrollInit = false;
  let lastScrollX = 0;
  let lastScrollT = 0;
  let scrollSpeed = 0;
  const HYST = 0.06; // deadband around mid-gap so pausing on a boundary never chatters

  // Re-measure whenever a tab can change size without the list changing size: each tab is observed (a late font, a
  // type option), plus every font load and the type switch.
  const remeasure = () => { measure(); render({ animate: false }); };
  remeasure();
  const ro = new ResizeObserver(remeasure);
  ro.observe(list);
  tabs.items.forEach((t) => ro.observe(t));
  document.fonts?.ready.then(remeasure);
  document.fonts?.addEventListener?.('loadingdone', remeasure);
  document.addEventListener('u1:type', remeasure);
  document.addEventListener('u1:tweak', (e) => {
    if (e.detail?.kind === 'type') { remeasure(); story?.refresh(); }
  });

  const api = { show, tabs, get story() { return story; }, get shown() { return shown; } };
  section.open = api;

  // ---------- Natural-height scroll navigation across all tabs (forward & backward) ----------
  story = attachScrollTabs(section, {
    steps,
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
        render({ animate: false });
        return;
      }
      const dt = (now - lastScrollT) / 1000;
      if (dt > 0.004 && dt < 0.35) scrollSpeed = scrollSpeed * 0.65 + (Math.abs(st.x - lastScrollX) / dt) * 0.35;
      else if (dt >= 0.35) scrollSpeed = 0;
      lastScrollX = st.x;
      lastScrollT = now;
      const cur = tabs.index;
      if (Math.abs(st.x - cur) >= 0.5 + HYST) {
        const next = Math.min(steps - 1, Math.max(0, Math.round(st.x)));
        if (next !== cur) {
          pendingMeta = { source: 'scroll', speed: scrollSpeed };
          tabs.select(next);
        }
      }
      render();
    },
  });
  return api;
}

// ---------------------------------------------------------------------------------------------------------------
/** One line that rolls in place. pre: the fixed start (may be null); roll: the clip that holds the rolling end.
 *  set(text, { dir, instant }) rolls only the part after the shared start, in the scroll's direction; a new set()
 *  mid-roll retargets from what is on screen (the half-entered text leaves from where it is; a text already leaving
 *  is dropped), so two texts never stay. */
function roller(roll, pre, lang) {
  const tok = (t) => lex([t], lang)[0] || [];
  const make = (full, from) => {
    const el = document.createElement('span');
    el.className = 'open-roll-t';
    el.innerHTML = html(tok(full), from);
    el._full = full;
    return el;
  };
  let split = pre ? pre.textContent.length : 0;
  let full = (pre ? pre.textContent : '') + roll.textContent;
  [...roll.children].forEach((el) => { el._full = full; });
  let timer = 0;
  const resplit = (s) => {
    if (!pre || s === split) return;
    pre.innerHTML = html(tok(full), 0, s);
    for (const el of roll.children) el.innerHTML = html(tok(el._full), s);
    split = s;
  };
  return {
    get text() { return full; },
    set(next, { dir = 1, instant = false } = {}) {
      if (next === full) return;
      let s = pre ? sharedStart(full, next) : 0;
      if (timer) s = Math.min(s, split);
      resplit(s);
      if (instant || reduced()) {
        clearTimeout(timer); timer = 0;
        roll.replaceChildren(make(next, split));
        full = next;
        return;
      }
      for (const el of [...roll.children]) if (el.classList.contains('is-gone')) el.remove();
      const cur = roll.lastElementChild;
      const nu = make(next, split);
      nu.style.setProperty('--roll-dir', String(dir));
      nu.classList.add('is-from');
      roll.append(nu);
      if (cur) { cur.style.setProperty('--roll-dir', String(dir)); cur.classList.add('is-gone'); }
      void nu.offsetWidth; // commit the start position, then let it travel
      nu.classList.remove('is-from');
      full = next;
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = 0;
        for (const el of [...roll.children]) if (el !== nu) el.remove();
      }, msVar(roll, '--dur-state', 280) + 40);
    },
  };
}

/** The bar's language mark: the five marks share one slot (.open-lic); set(i, { dir, instant }) rolls the chosen one in
 *  with the file name (same direction, distance and time; css/open.css), so the name beside it never moves. A set()
 *  mid-roll retargets like roller(): the half-entered mark leaves from where it is, a mark already leaving is dropped. */
function markRoll(slot) {
  const marks = slot ? [...slot.children] : [];
  let cur = Math.max(0, marks.findIndex((el) => el.classList.contains('is-on')));
  return {
    set(i, { dir = 1, instant = false } = {}) {
      const nu = marks[i];
      if (!nu || i === cur) return;
      if (instant || reduced()) {
        marks.forEach((el) => { el.classList.remove('is-from', 'is-gone'); el.classList.toggle('is-on', el === nu); });
        cur = i;
        return;
      }
      const old = marks[cur];
      const dropped = marks.filter((el) => el !== old && (el === nu || el.classList.contains('is-gone') || el.classList.contains('is-on')));
      dropped.forEach((el) => { el.classList.add('is-from'); el.classList.remove('is-on', 'is-gone'); });
      nu.style.setProperty('--roll-dir', String(dir));
      if (old) { old.style.setProperty('--roll-dir', String(dir)); old.classList.remove('is-on'); old.classList.add('is-gone'); }
      void nu.offsetWidth; // commit the start position, then let it travel
      dropped.forEach((el) => el.classList.remove('is-from'));
      nu.classList.add('is-on');
      cur = i;
    },
  };
}

/** A code well wider than its box scrolls sideways; a fade marks the hidden end until it is reached. */
function edgeFade(pre) {
  const sync = () => {
    const more = pre.scrollWidth - pre.clientWidth - pre.scrollLeft > 2;
    const v = more ? '1' : '0';
    if (pre.dataset.fade !== v) pre.dataset.fade = v;
  };
  pre.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(pre);
  sync();
  return sync;
}

// ---------------------------------------------------------------------------------------------------------------
function initModels(section) {
  const code = $('.open-mcode', section);
  const imp2Row = $('[data-row="imp2"]', code);
  const lines = {
    imp2: roller($('[data-roll="imp2"]', code), $('.open-pre', imp2Row), 'py'),
    model: roller($('[data-roll="model"]', code), $('[data-row="model"] .open-pre', code), 'py'),
  };
  edgeFade($('.code-pre', section));
  const paint = (i, opts) => {
    const m = DATA.models[i];
    lines.imp2.set(m.imp2, opts);
    lines.model.set(m.model, opts);
    code.dataset.imp = m.imp2 ? '1' : '0';
    if (m.imp2) imp2Row.removeAttribute('aria-hidden'); else imp2Row.setAttribute('aria-hidden', 'true');
  };
  return scrollStory(section, $('[data-open-tabs]', section), paint, STEPS.models);
}

// ---------------------------------------------------------------------------------------------------------------
function initLanguages(section) {
  const layers = $$('.open-layer', section);
  const fileRoll = $('[data-roll="file"]', section);
  const file = fileRoll ? roller(fileRoll, $('.open-lfile .open-pre', section), 'plain') : null;
  const mark = markRoll($('.open-lic', section));
  const installRoll = $('[data-roll="install"]', section);
  const install = installRoll ? roller(installRoll, null, 'plain') : null;
  const copy = $('.open-install .copy', section);
  const qs = $('[data-open-qs]', section);
  const pre = $('.code-pre', section);
  const fade = edgeFade(pre);
  let outTimer = 0;
  const label = (L) => `${L.label} quickstart (opens in a new tab)`;
  qs.setAttribute('aria-label', label(DATA.languages[0]));
  const paint = (i, { dir, instant }) => {
    const L = DATA.languages[i];
    // drop a sample that is still leaving from an earlier change: only the outgoing one fades
    layers.forEach((el) => el.classList.remove('is-out'));
    layers.forEach((el, k) => {
      if (k === i) { el.classList.add('is-on'); el.removeAttribute('aria-hidden'); }
      else {
        if (el.classList.contains('is-on') && !instant) el.classList.add('is-out');
        el.classList.remove('is-on'); el.setAttribute('aria-hidden', 'true');
      }
    });
    clearTimeout(outTimer);
    outTimer = setTimeout(() => { layers.forEach((el) => el.classList.remove('is-out')); fade(); }, instant ? 0 : msVar(section, '--open-out', 120) + 40);
    pre.scrollLeft = 0;
    if (file) file.set(L.file, { dir, instant });
    mark.set(i, { dir, instant });
    if (install) install.set(L.install, { dir, instant });
    if (copy) {
      copy.dataset.copy = L.install;
      copy.classList.remove('is-done');
    }
    qs.href = L.quickstart;
    qs.setAttribute('aria-label', label(L));
    fade();
  };
  return scrollStory(section, $('[data-open-tabs]', section), paint, STEPS.languages);
}

// ---------------------------------------------------------------------------------------------------------------
function initDeploy(section) {
  const well = $('[data-open-term]', section);
  const lines = $$('.open-tl', well);
  const cmds = lines.map((l) => $('.open-tc', l).textContent);   // the exact commands, from the generated lines
  const list = $('[data-open-tabs]', section);
  const caps = $$('.tab', list).map((t) => t.dataset.cap);
  const cap = roller($('[data-roll="cap"]', section), null, 'plain');
  const copy = $('.open-dact .copy', section);
  edgeFade($('.code-pre', well));
  const paint = (k, { dir, instant }) => {
    lines.forEach((l, i) => l.classList.toggle('hl', i === k));
    cap.set(caps[k], { dir, instant });
    copy.dataset.copy = cmds[k];
    copy.setAttribute('aria-label', `Copy ${cmds[k]}`);
    copy.classList.remove('is-done');
    section.dataset.step = String(k);
  };
  section.dataset.step = '0';
  return scrollStory(section, list, paint, STEPS.deploy);
}

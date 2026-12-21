// u1 · unified section reveal choreographer (#how through #start).
// Supports two live-switchable modes controlled via Controls panel (`html[data-reveal-mode]`):
//   - "blur"     (DEFAULT, "Title + Blur"): Draft dotted skeleton trace on section titles ONLY, paired with a fluid,
//                 staggered fade-in + subtle vertical lift + optical focus blur across every content element
//                 (tabs, code bar/lines, diagram nodes, diagonal customer logo wave, quote, use card copy, FAQ rows,
//                 and footer SDK cells).
//   - "skeleton" ("Skeleton"): the full Draft skeleton working layer across titles, tabs, notes, cards, grids, code
//                 wells, FAQ rows, and the footer ribbon.
// Note: #hero always runs the full Draft skeleton animation in js/look-draft.js (the Reveal option does not apply to it).
import { generate, timeline } from '../vendor/transitions-dev/ui-generation.js';

const SECS = ['how', 'teams', 'control', 'deploy', 'models', 'standards', 'languages', 'uses', 'faq', 'start'];
// Footer layouts on html[data-footer-opt]: 1 Current (default) | 2 Blueprint (js/foot.js writes only these two).
const FOOT_OPTS = new Set(['1', '2']);
const getFootOpt = () => {
  const v = document.documentElement.dataset.footerOpt;
  return v && FOOT_OPTS.has(v) ? v : '1';
};
const activeFootRoot = (sec) => {
  const opt = getFootOpt();
  return sec.querySelector(`.foot-v--${opt}`) || sec.querySelector('.foot-v--1') || sec;
};
function collectFootVariantBands(root, heading) {
  const bands = [];
  for (const el of root.querySelectorAll('[data-fv-reveal]')) {
    if (heading && el.contains(heading)) {
      for (const ch of el.children) {
        if (ch !== heading && !ch.contains(heading)) bands.push(ch);
      }
    } else {
      bands.push(el);
    }
  }
  return bands.filter(isRendered);
}

function isRendered(el) {
  if (!el || el.hidden) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  return getComputedStyle(el).visibility !== 'hidden';
}

function rankGrid(els) {
  const rank = (vals) => {
    const u = [...new Set(vals.map((v) => Math.round(v)))].sort((a, b) => a - b);
    return (v) => u.indexOf(Math.round(v));
  };
  const rects = els.map((c) => c.getBoundingClientRect());
  const rowOf = rank(rects.map((r) => r.top));
  const colOf = rank(rects.map((r) => r.left));
  return els.map((el, i) => ({ el, row: rowOf(rects[i].top), col: colOf(rects[i].left) }));
}

// ---------- Mode 1 (DEFAULT): Title skeleton + fluid element-level stagger fade-in, subtle vertical lift & focus blur ----------
function collectBlurItems(sec, id) {
  const out = [];
  const add = (el, kind, delay, opts = {}) => {
    if (!el) return;
    out.push({ el, sec: id, kind, delay, rise: opts.rise ?? 10, blur: opts.blur ?? 6, state: 'done', inView: false, run: null, t0: 0 });
  };
  let h;
  if (id === 'start') {
    const opt = getFootOpt();
    const fRoot = activeFootRoot(sec);
    h = fRoot.querySelector(opt === '1' ? '.foot-title' : `#foot-title-v${opt}, .h2`);
  } else {
    h = sec.querySelector('.sec-head .h2');
  }
  add(h, 'head', 0);

  if (id === 'how') {
    add(sec.querySelector('.how-card'), 'bfade', 40);
    add(sec.querySelector('.how-svg'), 'bfade', 135);
    // 8-node 6x3 governed-run diagram: Request -> Triage -> [Tool call || Model] (+ skipped Code rule) -> Policy check -> Approve -> Resolved
    const stageDelays = [85, 115, 145, 175, 205, 230];
    [...sec.querySelectorAll('.how-n')].forEach((node, i) => {
      const step = Number.parseInt(node.dataset.howStep ?? '', 10);
      const k = Number.isFinite(step) ? step : i;
      add(node, 'blur', stageDelays[Math.min(k, stageDelays.length - 1)], { rise: 11, blur: 6 });
    });
    add(sec.querySelector('.how-cap'), 'blur', 225, { rise: 8, blur: 4 });
    add(sec.querySelector('.how-foot'), 'blur', 245, { rise: 8, blur: 4 });
  } else if (id === 'teams') {
    // Works across both live options (1 Dual, 2 Dossier) and the static reduced-motion grid: only cells a visitor can
    // see are armed, so nothing hidden is ever left waiting at opacity 0. Skipped: every aria-hidden clone (.tg-dup
    // wrap clones) and real logos parked outside their marquee window. A script-mounted second row (.tg-ribbon--bot,
    // all clones) fades in as one unit, one row after Row 1.
    add(sec.querySelector('.teams-stage'), 'bfade', 40);
    sec.querySelectorAll('.tg-lines').forEach((el) => { if (isRendered(el)) add(el, 'bfade', 55); });
    const quote = sec.querySelector('.tg-quote');
    const logosWrap = sec.querySelector('.tg-logos') || sec.querySelector('.tg');
    const inWindow = (cell) => {
      const view = cell.closest('.tg-view');
      if (!view) return true;
      const r = cell.getBoundingClientRect(), v = view.getBoundingClientRect();
      return r.right > v.left + 1 && r.left < v.right - 1;
    };
    const cells = [...sec.querySelectorAll('.tg .tg-c:not(.tg-dup)')]
      .filter((cell) => isRendered(cell) && inWindow(cell));
    // The quote leads only in Dossier (stacked above the logos): there the wave runs quote first, logos after.
    const qr = quote && isRendered(quote) ? quote.getBoundingClientRect() : null;
    const lr = logosWrap ? logosWrap.getBoundingClientRect() : null;
    const quoteFirst = !!(qr && lr && qr.bottom <= lr.top + 1);
    const logoBase = quoteFirst ? 160 : 55;
    const cap = quoteFirst ? 320 : 240;
    let lastRow = -1;
    for (const { el: cell, row, col } of rankGrid(cells)) {
      // Gentle diagonal wave across the visible logo cells
      add(cell, 'blur', Math.min(cap, logoBase + row * 46 + col * 16), { rise: 10, blur: 6 });
      lastRow = Math.max(lastRow, row);
    }
    for (const ribbon of sec.querySelectorAll('.tg-ribbon')) {
      if (isRendered(ribbon)) add(ribbon, 'blur', Math.min(cap, logoBase + (lastRow + 1) * 46), { rise: 10, blur: 6 });
    }
    const q = quoteFirst
      ? { orn: 55, brand: 115, text: 85, meta: 140 }      // Dossier: mark, quote, then the attribution row (UKG mark, byline)
      : { orn: 170, brand: 185, text: 205, meta: 255 };
    const part = (sel) => { const el = sec.querySelector(sel); return el && isRendered(el) ? el : null; };
    add(part('.tg-quote-orn'), 'blur', q.orn, { rise: 8, blur: 4 });
    add(part('.tg-quote-brand'), 'blur', q.brand, { rise: 8, blur: 4 });
    add(part('.tg-quote-text'), 'blur', q.text, { rise: 11, blur: 6 });
    add(part('.tg-quote-meta'), 'blur', q.meta, { rise: 8, blur: 4 });
  } else if (id === 'control' || id === 'models' || id === 'languages' || id === 'deploy') {
    const tabList = sec.querySelector('.tabs');
    if (tabList) {
      add(tabList, 'bfade', 40);
      const tabDelays = [55, 90, 122, 152, 178];
      [...tabList.querySelectorAll('.tab')].forEach((tab, i) => {
        add(tab, 'blur', tabDelays[Math.min(i, tabDelays.length - 1)], { rise: 9, blur: 5 });
      });
      add(tabList.querySelector('.tabs-ind'), 'bfade', 110);
    }
    const well = sec.querySelector('.code');
    if (well) {
      add(well, 'bfade', 95);
      add(well.querySelector('.code-bar'), 'blur', 115, { rise: 8, blur: 5 });
      if (id === 'models') {
        // #models uses CSS transform (-1lh) on .open-mv lines when import 2 is empty: stagger .code-pre as one unit to preserve it
        add(well.querySelector('.code-pre'), 'blur', 165, { rise: 11, blur: 6 });
      } else {
        const scope = well.querySelector('.control-pre.is-on, .open-layer.is-on') || well.querySelector('.code-pre');
        const lns = scope ? [...scope.querySelectorAll('.ln')] : [];
        const lineDelays = [148, 174, 198, 220, 240, 258, 274, 288, 300];
        lns.forEach((ln, i) => {
          const d = i < lineDelays.length ? lineDelays[i] : 308;
          add(ln, 'blur', d, { rise: 8, blur: 5 });
        });
      }
    }
    add(sec.querySelector('.open-note'), 'blur', id === 'models' ? 235 : 295, { rise: 8, blur: 4 });
  } else if (id === 'standards') {
    add(sec.querySelector('.sec-head .sub'), 'blur', 40, { rise: 9, blur: 5 });
    add(sec.querySelector('.std-grid'), 'bfade', 75);
    [...sec.querySelectorAll('.std-card')].forEach((card, i) => {
      add(card, 'blur', 95 + i * 38, { rise: 10, blur: 5 });
    });
  } else if (id === 'uses') {
    const partOffsets = [15, 42, 68, 92]; // recessed diagram stage -> heading -> description -> recipe slug cascade
    const partMotion = [
      { rise: 8, blur: 5 },
      { rise: 11, blur: 6 },
      { rise: 9, blur: 5 },
      { rise: 8, blur: 4 },
    ];
    // Works across both #uses options (1 Matrix, 2 Ledger): only rendered cards and children are ranked and animated,
    // so hidden or inactive elements are never left waiting at opacity 0.
    const visibleCards = [...sec.querySelectorAll('.use')].filter(isRendered);
    for (const { el: card, row, col } of rankGrid(visibleCards)) {
      const base = Math.min(240, 55 + col * 46 + row * 60);
      add(card, 'bfade', base);
      const kids = [...card.children].filter(isRendered);
      kids.forEach((child, j) => {
        const m = partMotion[Math.min(j, partMotion.length - 1)];
        add(child, 'blur', base + (partOffsets[j] ?? 68), m);
      });
    }
  } else if (id === 'faq') {
    const rowDelays = [55, 90, 122, 152, 179];
    [...sec.querySelectorAll('.faq-item')].forEach((row, i) => {
      const d = i < rowDelays.length ? rowDelays[i] : 196;
      add(row, 'blur', d, { rise: 10, blur: 6 });
    });
    add(sec.querySelector('.faq-ask-row'), 'blur', 204, { rise: 10, blur: 6 });
  } else if (id === 'start') {
    const opt = getFootOpt();
    const fRoot = activeFootRoot(sec);
    if (opt === '1') {
      const links = fRoot.querySelector('.foot-links');
      if (links) {
        add(links, 'bfade', 45);
        const cellDelays = [60, 95, 128, 158, 186, 212];
        [...links.querySelectorAll('.foot-link')].forEach((cell, i) => {
          const base = cellDelays[Math.min(i, cellDelays.length - 1)];
          [...cell.children].forEach((child, j) => {
            add(child, 'blur', base + j * 24, { rise: 9, blur: 5 });
          });
        });
      }
      add(fRoot.querySelector('.foot-legal'), 'blur', 245, { rise: 8, blur: 4 });
    } else {
      collectFootVariantBands(fRoot, h).forEach((el, i) => {
        add(el, 'blur', Math.min(280, 45 + i * 45), { rise: 8, blur: 4 });
      });
    }
  }

  return out;
}

// ---------- Mode 2: Skeleton (the full Draft skeleton wireframe across titles and all content) ----------
const SKELETON_SPECS = {
  how: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.how-card', kind: 'obj', delay: 40 },
  ],
  teams: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.teams-stage', kind: 'obj', delay: 40 },
  ],
  control: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.control-tabs', kind: 'text', delay: 45 },
    { sel: '.code', kind: 'obj', delay: 65 },
  ],
  models: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.open-tabs', kind: 'text', delay: 45 },
    { sel: '.code', kind: 'obj', delay: 65 },
    { sel: '.open-note', kind: 'note', delay: 180 },
  ],
  languages: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.open-tabs', kind: 'text', delay: 45 },
    { sel: '.code', kind: 'obj', delay: 65 },
    { sel: '.open-note', kind: 'note', delay: 180 },
  ],
  standards: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.std-grid', kind: 'obj', delay: 55 },
  ],
  deploy: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.open-tabs', kind: 'text', delay: 45 },
    { sel: '.code', kind: 'obj', delay: 65 },
    { sel: '.open-note', kind: 'note', delay: 180 },
  ],
  uses: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.use', kind: 'obj', delay: 45, all: true },
  ],
  faq: [
    { sel: '.sec-head .h2', kind: 'head', delay: 0 },
    { sel: '.faq-body', kind: 'obj', delay: 45 },
  ],
  start: [
    { sel: '.foot-title', kind: 'head', delay: 0 },
    { sel: '.foot-links', kind: 'obj', delay: 45 },
    { sel: '.foot-legal', kind: 'note', delay: 160 },
  ],
};

function collectSkeletonItems(sec, id) {
  const out = [];
  if (id === 'start') {
    const opt = getFootOpt();
    const fRoot = activeFootRoot(sec);
    if (opt !== '1') {
      const h = fRoot.querySelector(`#foot-title-v${opt}, .h2`);
      if (h && isRendered(h)) {
        out.push({ el: h, sec: id, kind: 'head', delay: 0, rise: 0, blur: 0, state: 'done', inView: false, run: null, t0: 0 });
      }
      collectFootVariantBands(fRoot, h).forEach((el, i) => {
        out.push({ el, sec: id, kind: 'obj', delay: Math.min(220, 45 + i * 40), rise: 0, blur: 0, state: 'done', inView: false, run: null, t0: 0 });
      });
      return out;
    }
  }
  const scope = id === 'start' ? activeFootRoot(sec) : sec;
  for (const sp of SKELETON_SPECS[id] || []) {
    if (sp.all) {
      let list = [...scope.querySelectorAll(sp.sel)];
      if (id === 'uses') list = list.filter(isRendered);
      for (const { el, row, col } of rankGrid(list)) {
        const delay = Math.min(220, sp.delay + col * 38 + row * 50);
        out.push({ el, sec: id, kind: sp.kind, delay, rise: 0, blur: 0, state: 'done', inView: false, run: null, t0: 0 });
      }
      continue;
    }
    const el = scope.querySelector(sp.sel);
    if (!el || ((id === 'uses' || id === 'start') && !isRendered(el))) continue;
    out.push({ el, sec: id, kind: sp.kind, delay: sp.delay, rise: 0, blur: 0, state: 'done', inView: false, run: null, t0: 0 });
  }
  return out;
}

// Unified timing & visual dialect (matches the hero's Draft skeleton language)
const HEAD_OPTS = { variant: 'text', duration: 720, fade: 150, fadeDelay: 35, fadeStagger: null, particles: false, guides: false, focus: false, readout: false };
const TEXT_OPTS = { variant: 'small-text', duration: 760, fade: 160, fadeBy: 'word', fadeDelay: 30, fadeStagger: null, particles: false, guides: false, focus: false, readout: false };
const NOTE_OPTS = { variant: 'small-text', duration: 920, fade: 180, fadeBy: 'word', fadeDelay: 90, fadeStagger: 36, particles: false, guides: false, focus: false, readout: false };
const OBJ_OPTS = {
  variant: 'generation',
  duration: 900,
  fadeAt: 580,
  fadeIn: 320,
  dotSize: 1.75,
  dotGap: 4.8,
  headSize: 2.0,
  fieldDot: 0.95,
  fieldGap: 20,
  fieldStrength: 0.42,
  fieldLit: 0.65,
  rain: 0,
  maxParts: 56,
  keys: 2,
};

const BLUR_DUR = 490; // matches 460ms fluid transform / 400ms blur / 300ms opacity in trim-gen.css + 30ms settle cushion
const ENTER = '0px 0px -8% 0px';

const getMode = () => (document.documentElement.dataset.revealMode === 'skeleton' ? 'skeleton' : 'blur');
const cleanStyle = (el) => { if (el.getAttribute('style') === '') el.removeAttribute('style'); };

export function createBuilds({ reduced }) {
  let mode = getMode();
  let items = [];
  let bySec = new Map();
  let byEl = new Map();
  const active = new Set();
  let raf = 0;
  let io = null;
  let destroyed = false;

  function armItem(it) {
    it.state = 'wait';
    if (it.kind === 'blur' || it.kind === 'bfade') {
      if (it.kind === 'bfade') {
        it.el.setAttribute('data-tg-bfade', '');
      } else {
        it.el.style.setProperty('--tg-rise', `${it.rise}px`);
        it.el.style.setProperty('--tg-blur', `${it.blur}px`);
      }
      it.el.removeAttribute('data-tg-bin');
      it.el.setAttribute('data-tg-bwait', '');
    } else {
      it.el.setAttribute('data-tg-wait', '');
    }
  }

  function clearBlurAttrs(el) {
    el.removeAttribute('data-tg-bwait');
    el.removeAttribute('data-tg-bin');
    el.removeAttribute('data-tg-bfade');
    el.style.removeProperty('--tg-delay');
    el.style.removeProperty('--tg-rise');
    el.style.removeProperty('--tg-blur');
    cleanStyle(el);
  }

  function textRun(el, opts, delay) {
    const parent = el.parentElement;
    let tl = null;
    let built = false;
    const handle = {
      total: delay + opts.duration * 1.06 + 320,
      self: false,
      seek(t) {
        if (t < delay) return;
        ensure();
        if (tl) {
          tl.seek(t - delay);
          if (t - delay >= tl.end + 40) return true;
        }
      },
      end() {
        if (tl) {
          tl.destroy();
          tl = null;
        }
        el.removeAttribute('data-tg-run');
        delete el.__tTigLayer;
        delete el.__tTig;
        cleanStyle(el);
      },
    };
    const ensure = () => {
      if (built) return;
      built = true;
      el.removeAttribute('data-tg-wait');
      tl = timeline(el, { ...opts, parent });
      el.__tTigLayer?.classList.add('tg-own');
      el.setAttribute('data-tg-run', '');
      handle.total = delay + Math.max(opts.duration * 1.06 + 180, tl.end + 120);
    };
    if (delay <= 0) ensure();
    return handle;
  }

  function objRun(it, opts, delay) {
    const el = it.el;
    let done = false;
    let cleanedMeasure = false;
    el.setAttribute('data-tg-measuring', '');
    el.setAttribute('data-tg-run', '');
    const run = generate(el, {
      ...opts,
      delay,
      onDone: () => { done = true; },
    });
    const total = delay + Math.max(opts.duration * 1.09, (opts.fadeAt || 0) + (opts.fadeIn || 0)) + 90;
    return {
      total,
      self: true,
      seek() {
        const l = el.__tGenLayer;
        if (l) {
          if (!l.classList.contains('tg-own')) l.classList.add('tg-own');
          if (!cleanedMeasure) {
            cleanedMeasure = true;
            el.removeAttribute('data-tg-measuring');
          }
        }
        if (done) return true;
      },
      end() {
        run.cancel();
        el.removeAttribute('data-tg-measuring');
        el.removeAttribute('data-tg-run');
        delete el.__tGenLayer;
        delete el.__tGen;
        cleanStyle(el);
      },
    };
  }

  function blurRun(it, delay) {
    const el = it.el;
    let fired = false;
    el.style.setProperty('--tg-delay', `${Math.round(delay)}ms`);
    if (it.kind === 'bfade') {
      el.setAttribute('data-tg-bfade', '');
    } else {
      el.style.setProperty('--tg-rise', `${it.rise}px`);
      el.style.setProperty('--tg-blur', `${it.blur}px`);
    }
    const kickId = requestAnimationFrame(() => {
      if (it.state !== 'run') return;
      fired = true;
      el.removeAttribute('data-tg-bwait');
      el.setAttribute('data-tg-bin', '');
    });
    const total = delay + BLUR_DUR + 40;
    return {
      total,
      self: true,
      seek(t) {
        if (fired && t >= total) return true;
      },
      end() {
        cancelAnimationFrame(kickId);
        clearBlurAttrs(el);
      },
    };
  }

  function settle(it) {
    if (it.state === 'run') {
      try { it.run?.end(); } catch (e) { console.warn('[trim-gen] end failed', e); }
      active.delete(it);
    }
    it.el.removeAttribute('data-tg-wait');
    it.el.removeAttribute('data-tg-measuring');
    it.el.removeAttribute('data-tg-run');
    clearBlurAttrs(it.el);
    it.state = 'done';
    it.run = null;
  }

  function start(it, delay = it.delay) {
    if (it.state !== 'wait') return;
    try {
      if (it.kind === 'head') it.run = textRun(it.el, HEAD_OPTS, delay);
      else if (it.kind === 'text') it.run = textRun(it.el, TEXT_OPTS, delay);
      else if (it.kind === 'note') it.run = textRun(it.el, NOTE_OPTS, delay);
      else if (it.kind === 'blur' || it.kind === 'bfade') it.run = blurRun(it, delay);
      else it.run = objRun(it, OBJ_OPTS, delay);
    } catch (e) {
      console.warn('[trim-gen] build failed', e);
      settle(it);
      return;
    }
    it.state = 'run';
    it.t0 = performance.now();
    if (!it.run.self) it.run.seek(0);
    if ((it.run.self && it.kind === 'obj') || (it.kind !== 'blur' && it.kind !== 'bfade' && delay <= 0)) {
      it.el.removeAttribute('data-tg-wait');
    }
    active.add(it);
    loop();
  }

  function triggerSection(secId, triggeredItem, { all = false } = {}) {
    const group = bySec.get(secId);
    if (!group) {
      if (triggeredItem) start(triggeredItem, 0);
      return;
    }
    const nearFold = innerHeight * 1.08;
    const ready = group.items.filter((it) => it.state === 'wait' && (all || secId === 'start' || it === triggeredItem || it.el.getBoundingClientRect().top <= nearFold));
    if (!ready.length) return;
    const minDelay = Math.min(...ready.map((it) => it.delay));
    for (const it of ready) start(it, Math.max(0, it.delay - minDelay));
  }

  function tick(now) {
    raf = 0;
    for (const it of [...active]) {
      const t = now - it.t0;
      if (t < 0) continue;
      const doneNow = it.run.seek(t);
      if (doneNow || t >= it.run.total) settle(it);
    }
    if (active.size) loop();
  }
  function loop() { if (!raf) raf = requestAnimationFrame(tick); }

  function teardownRegistry() {
    io?.disconnect();
    io = null;
    cancelAnimationFrame(raf);
    raf = 0;
    for (const it of items) {
      settle(it);
      it.el.removeAttribute('data-tg-obj');
      it.el.removeAttribute('data-tg-text');
    }
    items = [];
    bySec = new Map();
    byEl = new Map();
  }

  function buildRegistry({ skipHash = false } = {}) {
    teardownRegistry();
    mode = getMode();

    for (const id of SECS) {
      const sec = document.getElementById(id);
      if (!sec) continue;
      const list = mode === 'skeleton' ? collectSkeletonItems(sec, id) : collectBlurItems(sec, id);
      if (!list.length) continue;
      const tg = id === 'teams' ? sec.querySelector('.tg') : null;
      if (tg) tg.setAttribute('data-tg-obj', '');
      for (const it of list) {
        if (it.kind === 'obj') it.el.setAttribute('data-tg-obj', '');
        else if (it.kind === 'text' || it.kind === 'note') it.el.setAttribute('data-tg-text', '');
        items.push(it);
      }
      bySec.set(id, { sec, items: list });
    }
    byEl = new Map(items.map((it) => [it.el, it]));

    const landed = new Set();
    if (!skipHash && !reduced()) {
      const hash = location.hash;
      const t = hash && hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
      if (t) {
        const sec = t.closest('section, footer')?.id || t.id;
        const k = SECS.indexOf(sec);
        for (const it of items) if (k < 0 || SECS.indexOf(it.sec) <= k) landed.add(it);
      }
    }

    const nearDocBottom = () => scrollY + innerHeight >= document.documentElement.scrollHeight - Math.max(80, innerHeight * 0.12);
    if (!reduced()) {
      const atBot = nearDocBottom();
      for (const it of items) {
        if (landed.has(it)) continue;
        const top = it.el.getBoundingClientRect().top;
        if (top > innerHeight * 0.92 && !(atBot && top < innerHeight)) armItem(it);
      }
    }

    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const it = byEl.get(e.target);
        if (!it) continue;
        it.inView = e.isIntersecting;
        if (e.isIntersecting) {
          if (it.state === 'wait') triggerSection(it.sec, it);
        } else if (it.state === 'run') {
          const r = it.el.getBoundingClientRect();
          if (r.bottom < -20 || r.top > innerHeight + 20) settle(it);
        }
      }
    }, { rootMargin: ENTER });
    items.forEach((it) => io.observe(it.el));
  }

  function findVisibleSection() {
    const mid = innerHeight * 0.5;
    let best = null;
    let bestDist = Infinity;
    for (const id of SECS) {
      const group = bySec.get(id);
      if (!group) continue;
      const r = group.sec.getBoundingClientRect();
      if (r.bottom < 80 || r.top > innerHeight - 80) continue;
      const stage = group.sec.querySelector(':scope > .pin-stage') || group.sec;
      const sr = stage.getBoundingClientRect();
      const dist = Math.abs(sr.top + sr.height * 0.5 - mid);
      if (dist < bestDist) { bestDist = dist; best = id; }
    }
    return best;
  }

  function scrubSection(sec) {
    for (const el of sec.querySelectorAll('[data-tg-wait],[data-tg-bwait],[data-tg-bin],[data-tg-bfade],[data-tg-run],[data-tg-measuring]')) {
      el.removeAttribute('data-tg-wait');
      el.removeAttribute('data-tg-measuring');
      el.removeAttribute('data-tg-run');
      clearBlurAttrs(el);
    }
  }

  function refreshSection(secId, { rearmWaiting = false } = {}) {
    const group = bySec.get(secId);
    if (!group) return null;
    const hadWait = rearmWaiting && group.items.some((it) => it.state === 'wait');
    const secBelowFold = group.sec.getBoundingClientRect().top > innerHeight * 0.92;
    for (const it of group.items) {
      io?.unobserve(it.el);
      settle(it);
      it.el.removeAttribute('data-tg-obj');
      it.el.removeAttribute('data-tg-text');
    }
    // A live option switch rebuilds or swaps the active DOM (#uses cards; #teams rows/slots; #start variants):
    // clear any reveal attribute left on a node that the new layout no longer collects, so nothing stays at opacity 0.
    if (secId === 'uses' || secId === 'teams' || secId === 'start') scrubSection(group.sec);
    const fresh = mode === 'skeleton' ? collectSkeletonItems(group.sec, secId) : collectBlurItems(group.sec, secId);
    for (const it of fresh) {
      if (it.kind === 'obj') it.el.setAttribute('data-tg-obj', '');
      else if (it.kind === 'text' || it.kind === 'note') it.el.setAttribute('data-tg-text', '');
    }
    items = items.filter((it) => it.sec !== secId).concat(fresh);
    const nextGroup = { sec: group.sec, items: fresh };
    bySec.set(secId, nextGroup);
    byEl = new Map(items.map((it) => [it.el, it]));
    // When #uses or #start switches options live while already in view, keep all items settled so switched layouts
    // appear immediately with zero opacity-0 stuck elements; only re-arm if still below the fold and unrevealed.
    if (hadWait && !reduced() && ((secId !== 'uses' && secId !== 'start') || secBelowFold)) {
      for (const it of fresh) {
        if (it.el.getBoundingClientRect().top > innerHeight * 0.92) armItem(it);
      }
    }
    fresh.forEach((it) => io?.observe(it.el));
    return nextGroup;
  }

  function replaySection(secId) {
    if (reduced()) return;
    const group = bySec.get(secId);
    if (!group) return;
    // Re-collect live items for sections whose DOM or responsive layout may have changed since page load
    const target = (secId === 'teams' || secId === 'control' || secId === 'languages' || secId === 'uses' || secId === 'start')
      ? (refreshSection(secId) || group)
      : group;
    for (const it of target.items) {
      settle(it);
      armItem(it);
    }
    void target.sec.offsetWidth;
    triggerSection(secId, target.items[0], { all: true });
  }

  const markLanded = (hash) => {
    const t = hash && hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!t) return;
    const sec = t.closest('section, footer')?.id || t.id;
    const k = SECS.indexOf(sec);
    for (const it of items) {
      if (k < 0 || SECS.indexOf(it.sec) <= k) {
        if (it.state !== 'done') settle(it);
      }
    }
  };

  buildRegistry();

  let scrollRaf = 0;
  const onScroll = () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const atBot = scrollY + innerHeight >= document.documentElement.scrollHeight - Math.max(80, innerHeight * 0.12);
      for (const it of items) {
        if (it.state !== 'wait') continue;
        const r = it.el.getBoundingClientRect();
        if (r.bottom < 0) settle(it);
        else if (atBot && r.top < innerHeight) triggerSection(it.sec, it, { all: it.sec === 'start' });
      }
    });
  };
  const onClick = (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a) markLanded(a.getAttribute('href')); };
  const onHash = () => markLanded(location.hash);
  const onCodeChange = (e) => {
    const secId = e.detail?.section;
    const group = secId && bySec.get(secId);
    if (!group) return;
    // Settle only code-well items so the new tab's Decode plays cleanly without cutting short the title or tab stagger
    for (const it of group.items) {
      if (it.state !== 'done' && it.el.closest?.('.code')) settle(it);
    }
  };
  const refreshUses = () => {
    refreshSection('uses', { rearmWaiting: true });
    queueMicrotask(() => { if (!destroyed) refreshSection('uses', { rearmWaiting: true }); });
  };
  const refreshStart = () => {
    const startSec = document.getElementById('start');
    if (startSec) scrubSection(startSec);
    refreshSection('start', { rearmWaiting: true });
    queueMicrotask(() => {
      if (destroyed) return;
      if (startSec) scrubSection(startSec);
      refreshSection('start', { rearmWaiting: true });
    });
  };
  const onTweak = (e) => {
    const kind = e.detail?.kind;
    if (kind === 'teams') {
      refreshSection('teams', { rearmWaiting: true });
      return;
    }
    if (kind === 'uses') {
      refreshUses();
      return;
    }
    if (kind === 'footer') {
      refreshStart();
      return;
    }
    if (kind !== 'reveal' && kind !== 'all') return;
    const nextMode = getMode();
    const shouldReplay = Boolean(e.detail?.replay);
    if (nextMode !== mode) {
      buildRegistry({ skipHash: true });
    } else if (kind === 'all') {
      refreshSection('teams', { rearmWaiting: true });
      refreshUses();
      refreshStart();
    }
    if (shouldReplay) {
      const visible = findVisibleSection();
      if (visible) replaySection(visible);
    }
  };
  const footOptMo = new MutationObserver(() => {
    if (!destroyed) refreshStart();
  });
  footOptMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-footer-opt'] });
  const settleRunning = () => { for (const it of [...active]) settle(it); };

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', settleRunning);
  addEventListener('hashchange', onHash);
  document.addEventListener('click', onClick, true);
  document.addEventListener('adk:code-change', onCodeChange);
  document.addEventListener('u1:tweak', onTweak);

  window.__trimGen = {
    get mode() { return mode; },
    state: () => items.map((it) => `${it.sec}:${it.kind}:${it.state}`),
    sections: () => Object.fromEntries([...bySec.entries()].map(([id, g]) => [id, g.items.map((it) => ({ kind: it.kind, delay: it.delay, state: it.state, sel: it.el.className }))])),
    replay: (secId) => replaySection(secId || findVisibleSection()),
    get count() { return items.length; },
  };

  return {
    destroy() {
      destroyed = true;
      footOptMo.disconnect();
      teardownRegistry();
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', settleRunning);
      removeEventListener('hashchange', onHash);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('adk:code-change', onCodeChange);
      document.removeEventListener('u1:tweak', onTweak);
      cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
      delete window.__trimGen;
    },
  };
}

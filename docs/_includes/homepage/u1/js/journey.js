// Interactive Agents CLI lifecycle stepper & coding-agent session window (ported from google/agents-cli).
// Auto-advances smoothly while in view; a click or key press on any step hands control to the reader.
import { reduced } from './util.js';

export function init(section) {
  const root = section.querySelector('[data-ss]');
  if (!root) return;

  const steps = [...root.querySelectorAll('.ss-step')];
  const heads = steps.map((s) => s.querySelector('.ss-hd'));
  const wins = [...root.querySelectorAll('.ss-win')];
  if (!steps.length || !wins.length) return;

  const motion = 'IntersectionObserver' in window && !reduced();
  const READ = 1600, AUTO = 0.75, FAST = 0.4;
  const qAll = (p, s) => [...p.querySelectorAll(s)];
  const on = (el, c = 'is-in') => el?.classList.add(c);
  const off = (el, ...c) => el?.classList.remove(...c);
  let cur = 0;

  // Return loop SVG path: Observe's node back up to Evaluate's node in the left gutter.
  const ol = root.querySelector('.ss-steps');
  const ret = root.querySelector('.ss-ret');
  const lbl = root.querySelector('.ss-ret-lbl');
  const [pBase, pFill, pHead] = ret ? [...ret.querySelectorAll('path')] : [];
  const nodeY = (i) => {
    const n = steps[i].querySelector('.ss-node');
    return n.getBoundingClientRect().top - ol.getBoundingClientRect().top + n.offsetHeight / 2;
  };
  const drawRet = () => {
    if (!ret || !ol || getComputedStyle(ret).display === 'none') return;
    const g = steps[0].querySelector('.ss-node').getBoundingClientRect().left - ol.getBoundingClientRect().left;
    if (g <= 18) return;
    const y0 = nodeY(1), h = nodeY(3) - y0, w = g, r = 10, x = Math.max(4, w - 24);
    if (h <= 0) return;
    ret.style.top = `${y0}px`;
    ret.style.height = `${h}px`;
    ret.setAttribute('width', String(w));
    ret.setAttribute('height', String(h));
    ret.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const endX = w - 6;
    const d = `M${w - 4} ${h} H${x + r} Q${x} ${h} ${x} ${h - r} V${r} Q${x} 0 ${x + r} 0 H${endX}`;
    pBase.setAttribute('d', d);
    pFill.setAttribute('d', d);
    pHead.setAttribute('d', `M${endX - 4.5} -4 L${endX + 0.5} 0 L${endX - 4.5} 4`);
    ret.querySelector('linearGradient')?.setAttribute('y1', String(h));
    if (lbl) lbl.style.top = `${ol.clientHeight - 22}px`;
  };
  if ('ResizeObserver' in window && ol) new ResizeObserver(drawRet).observe(ol);

  // Deterministic PRNG for consistent typing cadence.
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chunks = (s) => {
    const out = [];
    let c = '';
    for (const t of s.match(/\s*[\w.]+|\s*[^\w\s]+|\s+/g) ?? []) {
      c += t;
      if (c.length >= 3 + rnd() * 5) { out.push(c); c = ''; }
    }
    if (c) out.push(c);
    return out;
  };

  let caret = null;
  const plan = (p) => {
    const S = [];
    let t = 0;
    const at = (fn, d = 0) => S.push([t + d, fn]);
    const wait = (ms) => { t += ms; };
    const strip = qAll(p, '.ss-sh .ss-ln');
    const body = p.querySelector('.ss-body');
    const say = (c, think) => {
      if (!c) return;
      if (think) { at(() => on(c, 'is-think')); wait(350); }
      at(() => { off(c, 'is-think'); on(c); });
      wait(think ? 200 : 250);
    };
    const follow = (el) => {
      if (!body || !el) return;
      const b = body.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (r.bottom > b.bottom - 12) body.scrollTop += r.bottom - b.bottom + 14;
    };

    const ask = p.querySelector('.ss-ask-t');
    const q = p.querySelector('.ss-you p')?.textContent ?? '';
    at(() => on(p.querySelector('.ss-ask'), 'is-typing'));
    let typed = '';
    for (const c of q.match(/[\s\S]{1,2}/g) ?? []) {
      typed += c;
      const v = typed;
      at(() => { if (ask) ask.textContent = v; });
      wait(55 + rnd() * 45);
    }
    wait(500);
    at(() => { if (ask) ask.textContent = ''; off(p.querySelector('.ss-ask'), 'is-typing'); });
    say(p.querySelector('.ss-you'), false);

    at(() => { const k = p.querySelector('.ss-skl'); on(k); follow(k); });
    wait(320);

    const tools = qAll(p, '.ss-tool');
    const tool = (i) => { at(() => { on(tools[i]); follow(tools[i]?.querySelector('.ss-tl')); }); wait(160); };

    if (p.querySelector('.ss-code')) {
      const lines = qAll(p, '.ss-code .line');
      tool(0);
      at(() => on(strip[0]));
      wait(240);
      at(() => on(strip[1]));
      wait(200);
      tool(1);
      lines.filter((l) => !l.classList.contains('ss-add')).forEach((l, k) => at(() => on(l), k * 10));
      wait(lines.length * 10 + 160);
      at(() => on(p, 'is-live'));
      lines.forEach((l, k) => {
        if (!l.classList.contains('ss-add')) return;
        if (!lines[k - 1]?.classList.contains('ss-add')) wait(130);
        const txt = l.textContent ?? '';
        let n = txt.length - txt.trimStart().length;
        const set = (v) => () => l.style.setProperty('--n', String(v));
        at(() => { off(caret, 'is-typing'); caret = l; set(n)(); on(l, 'is-typing'); on(l); follow(l); });
        wait(60);
        for (const c of chunks(txt.slice(n))) { n += c.length; at(set(n)); wait(30 + c.length * 6 + rnd() * 30); }
        wait(30 + rnd() * 40);
      });
      at(() => on(caret, 'is-rest'));
      wait(300);
      at(() => { off(caret, 'is-typing', 'is-rest'); off(p, 'is-live'); });
      wait(150);
    } else if (p.querySelector('.ss-term')) {
      tool(0);
      for (const el of qAll(p, '.ss-term > .ss-ln, .ss-term > .ss-rule')) {
        const cmd = el.classList.contains('ss-cmd');
        at(() => { on(el); follow(el); });
        const x = el.textContent ?? '';
        wait(cmd ? 300 : /\.\.\.|…|Booting|Building/.test(x) ? 400 : el.classList.contains('ss-rule') ? 500 : 35 + rnd() * 40);
      }
      wait(150);
      const card = p.querySelector('.ss-card');
      if (card) { tool(1); at(() => on(card, 'is-on'), 120); wait(1100); }
    } else {
      tool(0);
      at(() => on(strip[0]));
      wait(400);
      tool(1);
      for (const r of qAll(p, '.ss-span')) { at(() => { on(r); follow(r); }); wait(150); }
      wait(200);
    }

    const ag = p.querySelector('.ss-ag');
    say(ag, true);
    at(() => follow(ag));
    at(() => on(p, 'is-ok'));
    wait(450);
    at(() => {});
    return S;
  };

  const reset = (p, s) => {
    for (const e of [p, s]) { on(e, 'ss-snap'); on(e, 'ss-run'); }
    qAll(root, '.is-in, .is-on, .is-think, .is-typing').forEach((e) => {
      if (p.contains(e) || s.contains(e)) off(e, 'is-in', 'is-on', 'is-think', 'is-typing', 'is-rest');
    });
    off(p, 'is-ok', 'is-live');
    const askT = p.querySelector('.ss-ask-t');
    if (askT) askT.textContent = '';
    off(p.querySelector('.ss-ask'), 'is-typing');
    p.querySelectorAll('.ss-body').forEach((b) => { b.scrollTop = 0; });
    void p.offsetWidth;
    for (const e of [p, s]) off(e, 'ss-snap');
  };

  const finish = (p, s) => {
    for (const e of [p, s]) off(e, 'ss-run');
    qAll(p, '.is-think, .is-typing').forEach((e) => off(e, 'is-think', 'is-typing', 'is-rest'));
    qAll(s, '.is-think').forEach((e) => off(e, 'is-think'));
    off(p, 'is-live');
    const askT = p.querySelector('.ss-ask-t');
    if (askT) askT.textContent = '';
    off(p.querySelector('.ss-ask'), 'is-typing');
    caret = null;
  };

  let timers = [];
  let playing = -1;
  let ended = false;
  const mark = () => {
    steps.forEach((s, j) => s.classList.toggle('is-done', j < cur || (j === cur && ended)));
    const looped = !motion || (ended && cur === steps.length - 1);
    root.classList.toggle('ss-looped', looped);
  };

  const play = (i, k, done) => {
    timers.forEach(clearTimeout);
    timers = [];
    if (playing >= 0) finish(wins[playing], steps[playing]);
    playing = i;
    ended = false;
    reset(wins[i], steps[i]);
    seed = 1;
    const steps_ = plan(wins[i]);
    for (const [t, fn] of steps_) timers.push(window.setTimeout(fn, t * k));
    const end = steps_[steps_.length - 1][0] * k;
    timers.push(window.setTimeout(() => {
      finish(wins[i], steps[i]);
      playing = -1;
      ended = true;
      mark();
      done();
    }, end + 40));
    return end;
  };

  const select = (i, focus = false) => {
    cur = i;
    steps.forEach((s, j) => s.classList.toggle('is-cur', j === i));
    heads.forEach((h, j) => {
      if (j === i) h.setAttribute('aria-current', 'step');
      else h.removeAttribute('aria-current');
    });
    wins.forEach((p, j) => { p.classList.toggle('is-cur', j === i); p.inert = j !== i; });
    mark();
    if (focus) heads[i].focus();
  };

  let auto = motion, inView = false, started = false, pending = false, advance = 0;
  const arm = () => {
    clearTimeout(advance);
    if (auto && pending && inView) {
      advance = window.setTimeout(() => {
        pending = false;
        stage(cur === steps.length - 1 ? 1 : cur + 1, AUTO);
      }, READ);
    }
  };

  const stage = (i, k, focus = false) => {
    started = true;
    if (motion) {
      const ms = play(i, k, () => { if (auto) { pending = true; arm(); } });
      root.style.setProperty('--ss-t', `${Math.round(ms + READ)}ms`);
      root.classList.toggle('ss-auto', auto);
    }
    select(i, focus);
  };

  const stop = () => {
    if (!auto) return;
    auto = false;
    pending = false;
    clearTimeout(advance);
    root.classList.remove('ss-auto');
  };

  root.classList.add('ss-js');
  select(0);
  drawRet();
  if (motion) reset(wins[0], steps[0]);

  heads.forEach((h, i) => {
    h.addEventListener('mousedown', (e) => e.preventDefault());
    h.addEventListener('click', () => { stop(); if (i !== cur || !started) stage(i, FAST); });
    h.addEventListener('keydown', (e) => {
      const n = heads.length;
      const to = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % n
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i - 1 + n) % n
        : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
      if (to < 0) return;
      e.preventDefault();
      stage(to, FAST, true);
    });
  });
  root.addEventListener('keydown', stop);
  root.querySelectorAll('[data-ss-replay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stop();
      const idx = Number(btn.dataset.ssReplay);
      if (!Number.isNaN(idx)) stage(idx, FAST);
    });
  });

  if (motion) {
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting && e.intersectionRatio >= 0.34;
      root.classList.toggle('ss-paused', !inView);
      if (inView && !started) stage(0, AUTO);
      else if (inView) arm();
      else clearTimeout(advance);
    }, { threshold: [0, 0.35] }).observe(root);
  }
}

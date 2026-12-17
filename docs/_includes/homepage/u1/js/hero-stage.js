// u1 · hero Stage (Round 13): powers the two Stage hero modes alongside Classic:
//   stage-1        Grid     full-bleed, whisper-subtle architectural perspective drafting grid + pointer parallax on
//                           the Blueprint ADK emblem (.hs-mark) + centered lockup. The grid feathers out at the top
//                           (above the horizon) and at the bottom (into #how), so it has no frame and no seam.
//   stage-preview  Preview  the same Blueprint ADK emblem (no tilt) over a centered editorial lockup + the product
//                           preview slot (.hs-preview: the real Agent Command Center recording). The player and its
//                           Pause control live in js/hero-preview.js; this module only switches modes.
// Any other html[data-hero-opt] (classic, absent, or a Supahero 'sh-*' variant) keeps the stage hidden and inert.
// Colors come from tokens.css at run time (--ground-a, --ground-b, --ink, --ink-muted, --blue, --green,
// --hairline-strong), so Light and Dark tint the canvas with no extra code.
// Usage (main.js): import { init as initHeroStage } from './hero-stage.js'; initHeroStage(heroSection, ctx);
import { reduced as reducedNow, onReducedChange, clamp, damp, easeOut, smooth, onVisible } from './util.js';

const ARRIVE = 1.45;     // s: the perspective mesh arrival
const STILL_T = 7.5;     // s: the scene time painted under reduced motion
const MAX_PX = 6.2e6;    // backing-store pixel budget (keeps 27-inch screens at 60fps)
const root = document.documentElement;
// 'stage-1' | 'stage-preview' | 'classic' (absent or 'classic') | 'other' (a mode another module owns, e.g. 'sh-*').
const modeNow = () => {
  const opt = root.dataset.heroOpt || '';
  if (opt === 'stage-1' || opt === 'stage-preview') return opt;
  if (!opt || opt === 'classic') return 'classic';
  return 'other';
};
const isStaged = (m) => m === 'stage-1' || m === 'stage-preview';

export function init(section, ctx = {}) {
  if (!section) return null;
  if (section.__heroStage) return section.__heroStage;
  const stage = section.querySelector('[data-hero-stage]');
  if (!stage) return null;
  const isReduced = () => (typeof ctx.reduced === 'function' ? ctx.reduced() : reducedNow());
  const words = section.querySelector('[data-hero-words]');
  const canvas = stage.querySelector('[data-hs-canvas]');
  const mark = stage.querySelector('[data-hs-mark]');
  const pauseBtn = section.querySelector('[data-fx-pause]');

  let mode = 'classic';
  let onScreen = true;
  let userPaused = pauseBtn?.getAttribute('aria-pressed') === 'true';

  const bg = canvas && canvas.getContext ? createBackdrop(canvas, stage, mark, isReduced) : null;

  const meshLive = () => mode === 'stage-1' && onScreen && !document.hidden && !userPaused && !isReduced();
  const sync = () => { bg?.set(mode, meshLive()); };

  // Pause control: in stage-1 it pauses the perspective grid; stage-preview hides it (js/hero-preview.js owns the
  // preview's motion); in classic and any other mode it belongs to the live WebGL Blueprint ADK logo.
  const syncPauseBtn = () => {
    if (!pauseBtn) return;
    const hide = mode === 'stage-preview'
      ? true
      : mode === 'stage-1'
        ? isReduced()
        : (isReduced() || !section.querySelector('.fx--live'));
    if (pauseBtn.hidden !== hide) pauseBtn.hidden = hide;
  };
  if (pauseBtn) {
    new MutationObserver(() => {
      const p = pauseBtn.getAttribute('aria-pressed') === 'true';
      syncPauseBtn();
      if (p !== userPaused) { userPaused = p; sync(); }
    }).observe(pauseBtn, { attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
  }

  const applyMode = ({ switched = false } = {}) => {
    const was = mode;
    mode = modeNow();
    const staged = isStaged(mode);
    if (staged) {
      stage.removeAttribute('aria-hidden');
      words?.setAttribute('aria-hidden', 'true');
      section.setAttribute('aria-labelledby', 'hs-title');
    } else {
      stage.setAttribute('aria-hidden', 'true');
      // A mode another module owns ('other') names its own heading; only classic is restored here.
      if (mode === 'classic') { words?.removeAttribute('aria-hidden'); section.setAttribute('aria-labelledby', 'hero-title'); }
    }
    if (switched && staged && was !== mode && !isReduced()) {
      delete stage.dataset.hsEnter;
      void stage.offsetWidth;
      stage.dataset.hsEnter = '';
      setTimeout(() => { delete stage.dataset.hsEnter; }, 300);
    }
    syncPauseBtn();
    sync();
  };

  const offVisible = onVisible(stage, (v) => { onScreen = v; sync(); });
  const onVis = () => sync();
  document.addEventListener('visibilitychange', onVis);
  onReducedChange(() => { syncPauseBtn(); sync(); bg?.repaint(); });
  const mo = new MutationObserver((list) => {
    let themed = false; let moded = false;
    for (const m of list) {
      if (m.attributeName === 'data-hero-opt') moded = true;
      else themed = true;
    }
    if (moded) applyMode({ switched: true });
    if (themed) bg?.repaint({ palette: true });
  });
  mo.observe(root, { attributes: true, attributeFilter: ['data-hero-opt', 'data-theme', 'style'] });
  const onTweak = () => bg?.repaint({ palette: true, layout: true });
  document.addEventListener('u1:tweak', onTweak);
  document.addEventListener('u1:type', onTweak);

  applyMode();

  const api = {
    get mode() { return mode; },
    destroy() {
      offVisible();
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('u1:tweak', onTweak);
      document.removeEventListener('u1:type', onTweak);
      bg?.destroy();
      delete section.__heroStage;
    },
  };
  section.__heroStage = api;
  return api;
}

/* =====================================================================================================================
   Palette: resolve tokens to RGB through a probe element (handles hex, rgb() and color-mix()).
   ===================================================================================================================== */
function parseColor(s) {
  if (!s) return null;
  let m = s.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?/);
  if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4])];
  m = s.match(/color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+%?))?/);
  if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4])].map((v, i) => (i < 3 ? Math.round(clamp(v, 0, 255)) : v));
  return null;
}
function readPalette(probe) {
  const cs = getComputedStyle(probe);
  const get = (name, fb) => { probe.style.color = `var(${name})`; return parseColor(cs.color) || fb; };
  const p = {
    ground: get('--ground-a', [255, 255, 255, 1]),
    groundB: get('--ground-b', [250, 250, 250, 1]),
    ink: get('--ink', [10, 10, 10, 1]),
    muted: get('--ink-muted', [89, 89, 89, 1]),
    blue: get('--blue', [21, 88, 214, 1]),
    green: get('--green', [19, 115, 51, 1]),
    line: get('--hairline-strong', [0, 0, 0, 0.18]),
  };
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  p.dark = lum(p.ground) < 128;
  // Line strength per theme. Light: base alpha 0.058 of black on #ffffff (about rgb 240). Dark: 1.95x, so the base
  // alpha is about 0.113 of white on #000000 (about rgb 28-30): the same quiet but clearly visible read as Light.
  // (At 0.74 the dark lines painted rgb 11 on black and almost disappeared.)
  p.k = p.dark ? 1.95 : 1;
  // Pointer spotlight cap (ink alpha): Light 8%, Dark 15%, so the hover trace stays as visible as the lines it follows.
  p.spot = p.dark ? 0.15 : 0.08;
  return p;
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(4)})`;

/* =====================================================================================================================
   Backdrop: perspective drafting plane for stage-1 (Grid), plus subtle pointer parallax on the Blueprint ADK emblem.
   ===================================================================================================================== */
function createBackdrop(canvas, stage, mark, isReduced) {
  const g = canvas.getContext('2d', { alpha: true });
  const probe = document.createElement('i');
  probe.setAttribute('aria-hidden', 'true');
  Object.assign(probe.style, { position: 'absolute', width: '0', height: '0', overflow: 'hidden', visibility: 'hidden', pointerEvents: 'none' });
  stage.appendChild(probe);
  const painter = meshPainter();

  let W = 0; let H = 0; let dpr = 1;
  let mode = 'classic'; let live = false;
  let raf = 0; let last = 0; let clock = 0; let arriveAt = 0;
  let pal = readPalette(probe);
  let L = null;
  let shown = false;
  const ptr = { x: 0.5, y: 0.4, a: 0, tx: 0.5, ty: 0.4, ta: 0 };

  const applyTilt = () => {
    if (!mark) return;
    if (isReduced() || mode !== 'stage-1' || ptr.a < 0.005) {
      mark.style.setProperty('--bp-rx', '0deg');
      mark.style.setProperty('--bp-ry', '0deg');
      return;
    }
    const ry = ((ptr.x - 0.5) * 9 * ptr.a).toFixed(2);
    const rx = (-(ptr.y - 0.42) * 7 * ptr.a).toFixed(2);
    mark.style.setProperty('--bp-rx', `${rx}deg`);
    mark.style.setProperty('--bp-ry', `${ry}deg`);
  };

  const measure = () => {
    const r = stage.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) { W = 0; H = 0; return false; }
    W = Math.round(r.width); H = Math.round(r.height);
    const want = Math.min(2, window.devicePixelRatio || 1);
    dpr = Math.min(want, Math.sqrt(MAX_PX / (W * H)));
    const bw = Math.max(1, Math.round(W * dpr)); const bh = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    const box = (sel) => stage.querySelector(sel)?.getBoundingClientRect();
    const m = box('[data-hs-mark]');
    const t = box('.hs-title');
    const a = box('.hs-actions');
    const top = (m && m.height ? m.top : (t ? t.top : H * 0.22)) - r.top;
    const bottom = (a && a.height ? a.bottom : H * 0.72) - r.top;
    L = {
      cx: t ? (t.left + t.right) / 2 - r.left : W / 2,
      cy: (top + bottom) / 2,
      rx: Math.max(240, (t ? t.width : W * 0.5) * 0.68),
      ry: Math.max(170, (bottom - top) * 0.68),
    };
    return true;
  };

  const draw = () => {
    if (mode !== 'stage-1' || !W) return;
    const still = isReduced();
    const s = { W, H, dpr, t: still ? STILL_T : clock, arrive: still ? 1 : easeOut(clamp((clock - arriveAt) / ARRIVE)), ptr, pal, L, still };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    painter.draw(g, s);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    applyTilt();
    if (!shown) { shown = true; canvas.dataset.on = ''; }
  };

  const tick = (now) => {
    raf = 0;
    if (!live) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    clock += dt;
    ptr.x = damp(ptr.x, ptr.tx, 5, dt); ptr.y = damp(ptr.y, ptr.ty, 5, dt); ptr.a = damp(ptr.a, ptr.ta, 3.2, dt);
    draw();
    raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (live && !raf) raf = requestAnimationFrame(tick); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };

  const prep = () => {
    if (!measure()) return false;
    painter.resize({ W, H, dpr, pal, L });
    return true;
  };

  const ro = new ResizeObserver(() => {
    if (mode !== 'stage-1') return;
    if (prep() && !live) draw();
  });
  ro.observe(stage);
  document.fonts?.ready.then(() => { if (mode === 'stage-1' && prep() && !live) draw(); });

  const fine = matchMedia('(pointer: fine)');
  const onMove = (e) => {
    if (mode !== 'stage-1' || e.pointerType === 'touch' || !fine.matches || !W) return;
    const r = stage.getBoundingClientRect();
    ptr.tx = clamp((e.clientX - r.left) / r.width); ptr.ty = clamp((e.clientY - r.top) / r.height); ptr.ta = 1;
    if (ptr.a < 0.01) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
  };
  const onLeave = () => { ptr.ta = 0; };
  stage.addEventListener('pointermove', onMove, { passive: true });
  stage.addEventListener('pointerleave', onLeave, { passive: true });

  return {
    set(nextMode, nextLive) {
      const changed = nextMode !== mode;
      mode = nextMode;
      if (mode !== 'stage-1') { live = false; stop(); applyTilt(); return; }
      if (changed) { arriveAt = clock; ptr.a = 0; ptr.ta = 0; }
      const ok = prep();
      live = !!nextLive && ok;
      if (live) kick();
      else { stop(); if (ok) draw(); }
    },
    repaint({ palette = false, layout = false } = {}) {
      if (palette) pal = readPalette(probe);
      if (mode !== 'stage-1') return;
      if ((palette || layout) && !prep()) return;
      if (!live) draw();
    },
    destroy() { stop(); ro.disconnect(); probe.remove(); stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerleave', onLeave); },
  };
}

/* ---------- Erasers (destination-out): they lift paint toward the stage's own --ground-a ---------- */
// Smoothstep-shaped gradient stops, so a feather has no visible start or end line.
const EASE_STOPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
function clearEllipse(g, cx, cy, rx, ry, strength, inner = 0.48) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.translate(cx, cy);
  g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(0,0,0,${strength})`);
  gr.addColorStop(inner, `rgba(0,0,0,${strength * 0.84})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}
// Bottom feather: nothing at y0, full `strength` at y1 and below. At strength 1 the canvas is fully transparent at y1.
function clearBand(g, y0, y1, W, H, strength) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const u of EASE_STOPS) gr.addColorStop(u, `rgba(0,0,0,${(strength * smooth(u)).toFixed(4)})`);
  g.fillStyle = gr;
  g.fillRect(0, y0, W, Math.max(y1, H) - y0);
  g.restore();
}
// Top feather: full `strength` at y0 and above, fading smoothly to nothing at y1.
function clearBandTop(g, y0, y1, W, strength) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const u of EASE_STOPS) gr.addColorStop(u, `rgba(0,0,0,${(strength * (1 - smooth(u))).toFixed(4)})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, y1);
  g.restore();
}

/* ---------- stage-1 · Grid: refined, whisper-subtle perspective architectural drafting plane ----------
   Horizon rule: no paint may pool near the horizon. Depth rows crowd together as they recede (their spacing falls
   under 1px about 50px under it), and 1px lines that land on the same few pixel rows add up into a dark band. So:
     - base rows and ticks fade out by their own spacing (thin), and stop once that fade reaches 0;
     - the pointer spotlight is masked: it paints into a small offscreen layer (each line at most alpha 1, the
       verticals masked to 0 at and above hy + 24% depth, rows only where they sit >= 5px apart), takes the radial
       falloff through destination-in, and lands at globalAlpha <= pal.spot (8% ink in Light, 15% in Dark), so it can
       never exceed that cap anywhere;
     - its strength also eases out as the cursor nears the horizon (ptrFade), and the horizon hairline is drawn
       after the spotlight and the top feather, at one fixed alpha, so hovering never darkens it. */
function meshPainter() {
  const F = 1000;
  let sp = 84; let zb = F / sp; let hy = 120;
  let layer = null; let lg = null; // offscreen spotlight layer, created on first hover

  const spotLayer = (size) => {
    if (!layer) { layer = document.createElement('canvas'); lg = layer.getContext('2d', { alpha: true }); }
    if (!lg) return null;
    if (layer.width !== size || layer.height !== size) { layer.width = size; layer.height = size; }
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.globalCompositeOperation = 'source-over';
    lg.globalAlpha = 1;
    lg.clearRect(0, 0, size, size);
    return lg;
  };

  return {
    resize({ W, H }) {
      sp = clamp(W / 14.5, 62, 108);
      zb = F / sp;
      hy = Math.round(H * 0.14);
    },
    draw(g, { W, H, dpr, t, arrive, ptr, pal, L, still }) {
      const depth = H - hy;
      const base = 0.058 * pal.k;
      const camX = (ptr.x - 0.5) * 0.95 * ptr.a;
      const vpx = W / 2;
      const phase = still ? 0.35 : (t * 0.055) % 1;
      const Y = (z) => hy + (depth * zb) / z;
      const X = (wx, z) => vpx + ((wx - camX) * F) / z;
      const gapAt = (z) => (depth * zb) / (z * z); // px between neighbouring depth rows at depth z
      const zNear = zb * 0.72;
      const zFar = zb + 90;
      const fadeIn = (y) => smooth(clamp((y - hy) / (depth * 0.46)));
      const thin = (z) => smooth(clamp((gapAt(z) - 1.5) / 2.5)); // 0 at 1.5px spacing, 1 at 4px

      // Converging perspective verticals, growing smoothly from viewer toward horizon on arrival.
      const zEnd = zNear + (zFar - zNear) * arrive;
      const vPath = new Path2D();
      const J = Math.ceil((W / sp) * 1.9) + 2;
      for (let j = -J; j <= J; j++) {
        vPath.moveTo(X(j, zNear), Y(zNear));
        vPath.lineTo(X(j, zEnd), Y(zEnd));
      }
      const vg = g.createLinearGradient(0, hy, 0, H);
      vg.addColorStop(0, rgba(pal.line, 0));
      vg.addColorStop(0.42, rgba(pal.line, base));
      vg.addColorStop(1, rgba(pal.line, base));
      g.lineWidth = 1;
      g.strokeStyle = vg;
      g.stroke(vPath);

      // Perspective depth rows fading quietly into the horizon (and out by spacing before they can stack).
      const rows = [];
      let nRows = 0;
      for (let k = 0; k < 140; k++) {
        const z = zb + k - phase;
        if (z < zNear) continue;
        const y = Y(z);
        if (y - hy < 2.2) break;
        nRows++;
        const lod = thin(z);
        if (lod > 0) rows.push({ k, z, y, lod, gap: gapAt(z) });
      }
      nRows = nRows || 1;
      for (const r of rows) {
        r.reveal = clamp(arrive * 1.6 - r.k / nRows);
        const a = base * fadeIn(r.y) * r.reveal * r.lod;
        if (a < 0.002) continue;
        g.strokeStyle = rgba(pal.line, a);
        g.beginPath();
        g.moveTo(0, Math.round(r.y) + 0.5);
        g.lineTo(W, Math.round(r.y) + 0.5);
        g.stroke();
      }

      // Whisper-quiet datum + ticks on alternate intersections with a soft diagonal pulse.
      g.lineWidth = 1;
      const tick = (path, x, y, s) => { path.moveTo(x - s, y); path.lineTo(x + s, y); path.moveTo(x, y - s); path.lineTo(x, y + s); };
      for (const r of rows) {
        if (r.k % 2) continue;
        const fy = fadeIn(r.y);
        if (fy < 0.16 || r.y > H + 4) continue;
        const fk = fy * r.lod * arrive;
        const s = clamp((3.6 * zb) / r.z, 1.25, 3.8);
        const rowPath = new Path2D();
        for (let j = -J; j <= J; j += 2) {
          const x = X(j, r.z);
          if (x < -6 || x > W + 6) continue;
          const wave = still ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.52 - j * 0.42 - r.k * 0.31)), 20);
          if (wave < 0.03) { tick(rowPath, x, r.y, s); continue; }
          const lp = new Path2D();
          tick(lp, x, r.y, s * (1 + wave * 0.3));
          g.strokeStyle = rgba(mixRgb(pal.line, pal.blue, wave * 0.65), (base * 1.35 + wave * 0.22 * pal.k) * fk);
          g.stroke(lp);
        }
        g.strokeStyle = rgba(pal.line, base * 1.35 * fk);
        g.stroke(rowPath);
      }

      // Subtle pointer spotlight tracing the perspective lines under the cursor (masked; see the horizon rule above).
      if (ptr.a > 0.01) {
        const px = ptr.x * W; const py = ptr.y * H;
        const ptrFade = smooth(clamp((py - hy) / (depth * 0.30)));
        const amt = pal.spot * ptr.a * ptrFade * arrive;
        const R = clamp(W * 0.19, 170, 300);
        if (amt > 0.001 && py + R > hy + depth * 0.24) {
          const x0 = Math.floor((px - R) * dpr); const y0 = Math.floor((py - R) * dpr);
          const size = Math.ceil(2 * R * dpr) + 2;
          const s2 = spotLayer(size);
          if (s2) {
            s2.setTransform(dpr, 0, 0, dpr, -x0, -y0); // same CSS-pixel space as the main canvas
            s2.lineWidth = 1;
            // Verticals: alpha is 0 at and above hy + 24% depth, full from hy + 45% depth.
            const vf = s2.createLinearGradient(0, hy + depth * 0.24, 0, hy + depth * 0.45);
            vf.addColorStop(0, rgba(pal.line, 0));
            vf.addColorStop(1, rgba(pal.line, 1));
            s2.strokeStyle = vf;
            s2.stroke(vPath);
            // Rows: only clearly visible ones (fadeIn > 0.12) that sit >= 5px from their neighbour, eased in to 8px.
            for (const r of rows) {
              if (Math.abs(r.y - py) > R) continue;
              const fy = fadeIn(r.y);
              if (fy <= 0.12 || r.gap < 5) continue;
              const w = fy * smooth(clamp((r.gap - 5) / 3)) * r.reveal;
              if (w < 0.01) continue;
              s2.strokeStyle = rgba(pal.line, w);
              s2.beginPath();
              s2.moveTo(px - R - 2, Math.round(r.y) + 0.5);
              s2.lineTo(px + R + 2, Math.round(r.y) + 0.5);
              s2.stroke();
            }
            // Radial falloff around the cursor.
            s2.globalCompositeOperation = 'destination-in';
            const sg = s2.createRadialGradient(px, py, 0, px, py, R);
            sg.addColorStop(0, 'rgba(0,0,0,1)');
            sg.addColorStop(0.55, 'rgba(0,0,0,0.36)');
            sg.addColorStop(1, 'rgba(0,0,0,0)');
            s2.fillStyle = sg;
            s2.fillRect(px - R - 2, py - R - 2, 2 * R + 4, 2 * R + 4);
            s2.globalCompositeOperation = 'source-over';
            g.save();
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalAlpha = Math.min(pal.spot, amt);
            g.drawImage(layer, x0, y0);
            g.restore();
          }
        }
      }

      // Top feather: the grid's top ~18% (from the horizon down) fades cleanly to transparent, fully clear at and above
      // the horizon. No horizon hairline is drawn: on an uncontained, full-bleed hero a straight full-width rule there
      // read as a leftover container edge.
      clearBandTop(g, hy, hy + depth * 0.18, W, 1);

      // Clean radial clear behind the Blueprint ADK logo, headline, and CTAs + full bottom feather into #how.
      clearEllipse(g, L.cx, L.cy, L.rx, L.ry, 0.96, 0.48);
      clearBand(g, H * 0.78, H, W, H, 1.0);
    },
  };
}

function mixRgb(a, b, t) { return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)); }

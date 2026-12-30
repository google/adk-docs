// u1 · Draft blueprint & skeleton choreography for the Stage-1 Hero.
// Traces the Blueprint ADK emblem, headline, subtitle, and actions together on first visit.
import * as gen from '../vendor/transitions-dev/ui-generation.js';

export async function init(ctx) {
  const { root, reduced, fontsReady } = ctx;
  let alive = true;
  let runs = [];
  let bpTimer = 0;
  root.classList.add('draft-js');
  const arm = (which) => root.classList.add(`draft-${which}-armed`);

  const hero = root.querySelector('#hero');
  const stage = hero?.querySelector('[data-hero-stage]');
  const hsMark = stage?.querySelector('[data-hs-mark]');
  const hsTitle = stage?.querySelector('.hs-title');
  const hsSub = stage?.querySelector('.hs-sub');
  const hsActions = stage?.querySelector('.hs-actions');

  const stopRuns = () => {
    clearTimeout(bpTimer);
    bpTimer = 0;
    runs.forEach((r) => { try { r.cancel(); } catch { /* done */ } });
    runs = [];
  };

  const playBpMark = () => {
    if (!hsMark) return;
    if (reduced()) { hsMark.dataset.bpState = 'done'; return; }
    hsMark.dataset.bpState = 'arm';
    void hsMark.getBoundingClientRect();
    hsMark.dataset.bpState = 'draw';
    bpTimer = setTimeout(() => { if (hsMark) hsMark.dataset.bpState = 'done'; }, 1050);
  };

  const playHero = () => {
    stopRuns();
    if (reduced()) {
      if (hsMark) hsMark.dataset.bpState = 'done';
      return;
    }
    try {
      if (!hsTitle || !hsTitle.getClientRects().length) return;
      playBpMark();
      runs.push(gen.generate(hsTitle, {
        variant: 'text', duration: 760, delay: 0, fadeBy: 'word', fadeDelay: 32, fade: 150, fadeStagger: 38,
        guides: false, particles: true, focus: false, readout: false, parent: stage,
      }));
      if (hsSub) runs.push(gen.generate(hsSub, {
        variant: 'small-text', duration: 680, delay: 90, fadeBy: 'word', fadeDelay: 24, fade: 130, fadeStagger: 18,
        parent: stage,
      }));
      if (hsActions && hsActions.getClientRects().length) runs.push(gen.generate(hsActions, {
        variant: 'generation', duration: 640, delay: 160, fadeAt: 320, fadeIn: 240,
        dotSize: 1.6, dotGap: 4.8, headSize: 1.9, fieldDot: 0.85, fieldGap: 18, fieldStrength: 0.32, fieldLit: 0.56,
        rain: 0, maxParts: 16, keys: 2,
      }));
    } catch (err) { console.warn('[u1 look-draft] hero tracing failed', err); }
  };

  const destroy = () => {
    alive = false;
    stopRuns();
    root.classList.remove('draft-js', 'draft-hero-armed');
  };

  await fontsReady;
  if (!alive) return { destroy };

  const r = hero?.getBoundingClientRect();
  const heroOn = r && r.bottom > 0 && r.top < innerHeight;
  const alreadySeen = root.dataset.homeSeen === '1';
  if (heroOn && !reduced() && !alreadySeen) {
    playHero();
    try { sessionStorage.setItem('adk:home-seen', '1'); } catch { /* ignore */ }
    arm('hero');
    ctx.onHeroArmed?.({ armedAt: performance.now(), delay: true });
  } else {
    if (hsMark) hsMark.dataset.bpState = 'done';
    if (heroOn) { try { sessionStorage.setItem('adk:home-seen', '1'); } catch { /* ignore */ } }
    arm('hero');
    ctx.onHeroArmed?.({ armedAt: heroOn ? performance.now() : null, delay: false });
  }

  return { destroy };
}

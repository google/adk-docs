// u1 · deferred below-the-fold boot chunk: loads all non-hero sections, rail, controls, code-cards, and trim-gen
// in one code-split bundle right after the hero starts smoothly (zero contention with hero first paint & animation).
import { $$ } from './util.js';
import { init as initHow } from './how.js';
import { init as initTeams } from './teams.js';
import { init as initControl } from './control.js';
import { init as initOpen } from './open.js';
import { init as initJourney } from './journey.js';
import { init as initUses } from './uses.js';
import { init as initFaq } from './faq.js';
import { init as initFoot } from './foot.js';
import { init as initCodeCards } from './code-cards.js';
import { init as initCardHover } from './card-hover.js';
import { init as initRail } from './rail.js';
import { init as initTrimGen } from './trim-gen.js';

const MODULES = {
  how: initHow,
  teams: initTeams,
  control: initControl,
  open: initOpen,
  journey: initJourney,
  uses: initUses,
  faq: initFaq,
  foot: initFoot,
};

export async function bootRest(ctx) {
  const { root } = ctx;
  const tasks = [];
  for (const el of $$('[data-module]')) {
    const name = el.dataset.module;
    if (name === 'hero' || el.dataset.ready === '1') continue;
    const fn = MODULES[name];
    if (!fn) continue;
    tasks.push(Promise.resolve().then(() => fn(el, ctx)).then(
      () => { el.dataset.ready = '1'; },
      (err) => { console.warn(`[u1] module "${name}" failed`, err); el.dataset.ready = '0'; },
    ));
  }
  await Promise.all(tasks);
  try {
    await initCodeCards(document, ctx);
    root.dataset.codeCardsReady = '1';
  } catch (err) {
    console.warn('[u1] code-cards failed', err);
    root.dataset.codeCardsReady = '0';
  }
  try { initCardHover(document, ctx); } catch (err) { console.warn('[u1] card-hover failed', err); }
  try { initRail(); } catch (err) { console.warn('[u1] rail failed', err); }
  try { await initTrimGen(ctx); } catch (err) { console.warn('[u1] trim-gen failed', err); }
}

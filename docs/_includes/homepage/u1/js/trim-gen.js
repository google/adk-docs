// u1 · trim, gen family (round 10, lane trim-gen): the script half of the quiet cues in the other sections.
// main.js imports this file while a look of the gen family is on and calls init(ctx), with
// ctx = { root, reduced, fontsReady, announce }; it calls destroy() when the family changes. Leave nothing behind.
//
// What it does (notes/trim-gen.md has the reasons and the numbers):
// - js/trim-gen-build.js: each section headline between the hero and the footer builds once when it first scrolls
//   into view (look pixel: pixel text; look draft: glyph tracing); the logo table draws itself once.
// - js/trim-gen-marks.js: construction marks on the ruled containers on hover and keyboard focus.
// - The runtimes' stylesheets (vendor/transitions-dev) load through <link>s added here and removed on destroy.
import { createBuilds } from './trim-gen-build.js?v=c22';
import { createMarks } from './trim-gen-marks.js?v=c21';

const SHEETS = ['ui-generation.css', 'text-image-generation.css'];

export async function init(ctx) {
  const root = document.documentElement;
  const links = [];
  if (!document.getElementById('u1-styles')) {
    for (const f of SHEETS) {
      const href = new URL(`vendor/transitions-dev/${f}`, document.baseURI).href;
      if ([...document.head.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href)) continue;
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.setAttribute('data-trim-gen', '');
      document.head.appendChild(l);
      links.push(l);
    }
  }
  root.setAttribute('data-trim-gen', '');
  // the headline builds measure glyphs in the page's font: wait for it (main.js caps the wait at 1.2s)
  try { await ctx.fontsReady; } catch { /* build with what is there */ }
  let builds = null, marks = null;
  try { builds = createBuilds(ctx); } catch (e) { console.warn('[trim-gen] builds off', e); }
  try { marks = createMarks(ctx); } catch (e) { console.warn('[trim-gen] marks off', e); }
  return {
    destroy() {
      builds?.destroy(); marks?.destroy();
      links.forEach((l) => l.remove());
      root.removeAttribute('data-trim-gen');
    },
  };
}

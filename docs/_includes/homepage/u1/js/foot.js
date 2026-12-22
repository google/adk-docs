// u1 · foot: initializes the Blueprint CAD drafting footer (#start .foot-v--2).
import { init as initFootV2 } from './foot-v2.js';

export function init(foot, ctx = {}) {
  const panel = foot.querySelector('.foot-v--2');
  if (!panel) return;
  document.documentElement.dataset.footerOpt = '2';
  const ctrl = initFootV2(panel, ctx);
  ctrl?.onShow?.();
}

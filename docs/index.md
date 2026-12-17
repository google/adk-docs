---
title: Agent Development Kit (ADK)
hide:
  - navigation
  - toc
---
<!-- Homepage: sections live in _includes/homepage/u1/; styles live in stylesheets/homepage.css
     (scoped to #adk-home). Material header stays. -->
<!-- Homepage stylesheets and initial <html> boot attributes are loaded in
     overrides/main.html <head> so first paint is fully styled with zero flash. -->
{{% include '_includes/homepage/u1/_jsonld.md' %}}

<script>
(function () {
  var d = document.documentElement;
  // The homepage scripts are ES modules that run once per document and keep
  // listeners, WebGL loops and floating layers alive. Material's instant
  // navigation swaps page content without a reload, so arriving here from another
  // page, or leaving for one, loads that page in full instead.
  var entry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (entry && new URL(entry.name).pathname !== location.pathname) { location.reload(); return; }
  // Material also swaps in this page when it is already showing (the logo, site
  // name and Home tab all link here). The modules do not run again for the new
  // markup, so that swap leaves the page without its effects.
  if (window.__adkHomeBooted) { location.reload(); return; }
  window.__adkHomeBooted = true;
  // Avoid those swaps in the first place: links clicked on this page load the
  // next page in full. Material's instant navigation ignores links that have a
  // target, so same-site links get target="_self" just before the click lands.
  // In-page anchors, new tabs and modified clicks are left alone.
  document.addEventListener('click', function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!a || a.target || a.hasAttribute('download')) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    a.target = '_self';
  }, true);
  var home = location.pathname;
  document.addEventListener('DOMContentLoaded', function () {
    if (!window.document$) return;
    window.document$.subscribe(function () {
      if (location.pathname !== home) location.reload();
    });
  });

  // Production mode: the prototype's review Controls panel stays off.
  window.__U1_PROD__ = true;

  // The theme follows Material's palette toggle.
  var syncTheme = function () {
    var dark = document.body.getAttribute('data-md-color-scheme') === 'slate';
    var next = dark ? 'dark' : 'light';
    if (d.dataset.theme === next) return;
    d.setAttribute('data-theme-switching', '');
    d.dataset.theme = next;
    d.style.backgroundColor = dark ? '#000000' : '#ffffff';
    d.style.colorScheme = next;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { d.removeAttribute('data-theme-switching'); });
    });
  };
  syncTheme();
  new MutationObserver(syncTheme).observe(document.body, { attributes: true, attributeFilter: ['data-md-color-scheme'] });

  // Drop Material's typeset styles from the page body, and reserve the Material
  // header and tabs above the full-height hero.
  var article = document.querySelector('.md-content__inner');
  if (article) article.classList.remove('md-typeset');
  var chrome = function () {
    var main = document.querySelector('.md-main');
    var top = main ? main.getBoundingClientRect().top + window.scrollY : 0;
    d.style.setProperty('--adk-chrome-h', Math.max(0, Math.round(top)) + 'px');
  };
  chrome();
  addEventListener('resize', chrome, { passive: true });
  document.addEventListener('DOMContentLoaded', chrome);
  var hdr = document.querySelector('.md-header');
  if (hdr && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(chrome).observe(hdr);
  }
  var announce = document.querySelector('[data-md-component="announce"]');
  if (announce) new MutationObserver(chrome).observe(announce, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
})();
</script>

<div id="adk-home" class="no-copy no-select">
<div class="u1-main" id="main">

{{% include '_includes/homepage/u1/_hero.md' %}}

{{% include '_includes/homepage/u1/_how.md' %}}

{{% include '_includes/homepage/u1/_teams.md' %}}

{{% include '_includes/homepage/u1/_control.md' %}}

{{% include '_includes/homepage/u1/_deploy.md' %}}

{{% include '_includes/homepage/u1/_models.md' %}}

{{% include '_includes/homepage/u1/_standards.md' %}}

{{% include '_includes/homepage/u1/_languages.md' %}}

{{% include '_includes/homepage/u1/_uses.md' %}}

{{% include '_includes/homepage/u1/_faq.md' %}}

</div>

{{% include '_includes/homepage/u1/_footer.md' %}}

<p class="sr-only" role="status" aria-live="polite" data-announce></p>
</div>

<script>
  // Floating layers (the Get ADK card, section rail, Draft overlays) attach here,
  // a direct child of <body>, so the scoped homepage styles reach them.
  (function () {
    if (document.getElementById('adk-home-portal')) return;
    var portal = document.createElement('div');
    portal.id = 'adk-home-portal';
    document.body.appendChild(portal);
  })();
</script>
{{% include '_includes/homepage/u1/_modules.md' %}}

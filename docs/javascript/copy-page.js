// Material's analytics integration keeps gtag private, so push to the same
// dataLayer it uses after verifying cookie consent and initialization.
function mdTrack(action, url) {
  var consent = typeof __md_get === 'function' && __md_get('__consent');
  if (!consent || !consent.analytics || !Array.isArray(window.dataLayer)) return;
  (function () { window.dataLayer.push(arguments); })('event', 'view_markdown', {
    md_action: action,
    md_url: new URL(url, document.location.href).pathname,
    page_path: document.location.pathname,
  });
}

document.addEventListener('click', function(e) {
  var view = e.target.closest('[data-md-action="view"]');
  if (view) {
    mdTrack('view', view.getAttribute('href'));
    return;
  }

  var btn = e.target.closest('#copy-page-btn');
  if (!btn) return;
  mdTrack('copy', btn.dataset.url);

  var svg = btn.querySelector('svg');
  var orig = svg.innerHTML;
  var check = '<path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>';
  var x = '<path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>';

  fetch(btn.dataset.url)
    .then(function(r) { return r.text(); })
    .then(function(t) {
      navigator.clipboard.writeText(t);
      svg.innerHTML = check;
      setTimeout(function() { svg.innerHTML = orig; }, 1500);
    })
    .catch(function() {
      svg.innerHTML = x;
      setTimeout(function() { svg.innerHTML = orig; }, 1500);
    });
});

// Runs before the page draws (plain script in <head>) so the app opens in the right theme with no flash.
// js/theme.js owns the switch; this only reads the saved choice.
(function () {
  var t = null;
  try {
    t = localStorage.getItem('hotspot.theme.v1');
    if (!t) { // first run after the theme update: old Sun mode users land in Sunlight
      var s = JSON.parse(localStorage.getItem('hotspot.settings.v1') || '{}');
      if (s && s.hc) t = 'sun';
    }
  } catch (e) { /* storage blocked */ }
  if (t !== 'day' && t !== 'night' && t !== 'sun') {
    t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
  }
  document.documentElement.setAttribute('data-theme', t);
  var bar = { day: '#ffffff', night: '#1d1f22', sun: '#ffffff' }[t];
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', bar);
})();

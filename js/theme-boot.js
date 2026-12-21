// Runs before the page draws (plain script in <head>) so the app opens in the right theme with no flash.
// js/theme.js owns the switch; this only reads the saved choice. With Auto Night on (the default) and Day
// chosen, it opens in Night after sunset (middle of Florida; js/theme.js refines it from the map center).
(function () {
  var t = null, auto = true, ovr = null;
  try {
    t = localStorage.getItem('hotspot.theme.v1');
    if (!t) { // first run after the theme update: old Sun mode users land in Sunlight
      var s = JSON.parse(localStorage.getItem('hotspot.settings.v1') || '{}');
      if (s && s.hc) t = 'sun';
    }
    auto = localStorage.getItem('hotspot.theme.auto.v1') !== '0';
    ovr = JSON.parse(localStorage.getItem('hotspot.theme.override.v1') || 'null');
  } catch (e) { /* storage blocked */ }
  if (t !== 'day' && t !== 'night' && t !== 'sun') {
    t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
  }
  if (auto && t === 'day') {
    // same sun math as js/sun.js (sunElevation), at 28.5 N 82 W
    var R = Math.PI / 180, d = Date.now() / 86400000 - 10957.5;
    var g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
    var L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * d) * R;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    var ha = (((18.697374558 + 24.06570982441908 * d) % 24) * 15 - 82) * R - ra, la = 28.5 * R;
    var el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / R;
    var ph = el < -0.833 ? 'night' : 'day';
    t = ovr && ovr.phase === ph && (ovr.theme === 'day' || ovr.theme === 'night') ? ovr.theme : ph;
  }
  document.documentElement.setAttribute('data-theme', t);
  var bar = { day: '#ffffff', night: '#1d1f22', sun: '#ffffff' }[t];
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', bar);
})();

// Which arrangement of the screen to use (docs/UI-CHECK.md, "One arrangement per screen"). A plain script in <head>, so
// the page never draws one way and then jumps to another. Sets <html data-layout="...">; css/layouts.css does the rest.
//   phone       held upright: one thing at a time, on the bar at the bottom, near your thumb
//   phone-side  a phone on its side: panels down the left, the spot card down the right
//   tablet      the look everything else is measured against
//   desktop     a real mouse and a wide window: panels down the left, the spot card down the right, both open at once
(function () {
  var mq = function (q) { return window.matchMedia(q).matches; };
  // Chrome on a Galaxy tablet calls itself Linux, and a pen or a mouse plugged into it counts as a mouse. A tablet on a boat
  // keeps its big buttons, so Linux with a touch screen is a tablet.
  function mouse() {
    var ua = navigator.userAgent;
    return mq('(hover: hover) and (pointer: fine)') && !(navigator.maxTouchPoints > 0 && !/Windows|Macintosh/.test(ua));
  }
  function pick() {
    if (mq('(max-width: 640px) and (orientation: portrait)')) return 'phone';
    if (mq('(max-height: 500px) and (min-width: 560px)')) return 'phone-side';
    if (mq('(max-width: 640px)') && mq('(max-height: 640px)')) return 'phone'; // half of a phone's screen: wider than tall, still a phone
    return mouse() && mq('(min-width: 1000px)') ? 'desktop' : 'tablet';
  }
  function set() {
    var l = pick(), root = document.documentElement;
    if (root.getAttribute('data-layout') !== l) root.setAttribute('data-layout', l);
  }
  set();
  try { window.matchMedia('(pointer: fine)').addEventListener('change', set); } catch (e) { /* old browser */ } // the keyboard came off a touch laptop
  window.addEventListener('resize', set); // turning the phone, or making the window smaller
})();

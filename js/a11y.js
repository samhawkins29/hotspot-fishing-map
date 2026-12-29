// Keyboard, screen reader and zoom behavior shared by every sheet, side panel and menu (docs/UI-CHECK.md).
// Modules only have to toggle `hidden`; this file does the rest:
//   - a name and role for screen readers (its own aria-label, else its heading)
//   - focus moves into it when it opens and goes back to the button that opened it when it closes
//   - Escape, and Back on Android (js/back.js), close the top one (its own ✕ button is pressed, so each module's clean-up runs)
//   - Tab stays inside the two real dialogs (the start note and the tips)
//   - page zoom: people can enlarge the sheets with two fingers; once nothing is open the page goes back to
//     normal size, because two fingers on the map zoom the map and could not shrink the page again
import { initBack } from './back.js';

const BOX = '.sheet, .panel, .tools-menu';
const shown = (e) => !!e && e.isConnected && !e.hidden && e.getClientRects().length > 0;
const boxes = () => [...document.querySelectorAll(BOX)];
const openBoxes = () => boxes().filter(shown);

function name(box) {
  if (!box.hasAttribute('role')) box.setAttribute('role', 'dialog');
  if (box.hasAttribute('aria-label') || box.hasAttribute('aria-labelledby')) return;
  const h = box.querySelector('h1, h2, h3')?.textContent.trim();
  box.setAttribute('aria-label', h || 'Details');
}

export function initA11y() {
  const openers = new Map(); // box -> the element that had focus when it opened
  let last = null;           // the control used last (a menu row is hidden by the time its sheet opens)
  const was = new WeakSet(); // boxes known to be open

  /** Close the box on top. False when nothing is open. */
  function closeTop() {
    const top = openBoxes().sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0)).pop();
    top?.querySelector('.close-btn')?.click();
    if (top) queue(); // Back used up its watcher: look again, also when the card stayed open
    return !!top;
  }
  const back = initBack({ close: closeTop });

  function opened(box) {
    was.add(box);
    name(box);
    if (box.contains(document.activeElement)) return; // it chose its own field (Search)
    const a = document.activeElement;
    openers.set(box, shown(a) && a !== document.body ? a : last);
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  }
  function closed(box) {
    was.delete(box);
    const back = openers.get(box);
    openers.delete(box);
    const a = document.activeElement;
    if (a && a !== document.body && shown(a) && !box.contains(a)) return; // focus has already moved on
    if (openBoxes().length) return;
    // the row in a menu that has closed: go to the button of that menu instead
    const menu = back?.closest?.('.tools-menu');
    const to = shown(back) ? back : menu ? document.querySelector(`[aria-controls="${menu.id}"]`) : null;
    const go = [to, document.getElementById('btn-map')].find(shown); // phones: Maps, Layers and Views share one button
    if (to && go) go.focus({ preventScroll: true });
  }
  let queued = false;
  function check() {
    queued = false;
    for (const b of boxes()) {
      const s = shown(b);
      if (s && !was.has(b)) opened(b); else if (!s && was.has(b)) closed(b);
    }
    back.set(openBoxes().length > 0);
    if (!openBoxes().length && !document.querySelector('[aria-modal="true"]')) resetZoom();
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(check); } }
  new MutationObserver(queue)
    .observe(document.body, { attributes: true, attributeFilter: ['hidden'], subtree: true, childList: false });

  // enlarged by accident with nothing open (two fingers on the bar): back to normal once the fingers are off
  let zt = null;
  window.visualViewport?.addEventListener('resize', () => { clearTimeout(zt); zt = setTimeout(check, 500); });

  document.addEventListener('click', (e) => { const b = e.target.closest?.('button, a, [tabindex]'); if (b && !b.matches(BOX)) last = b; }, true);

  document.addEventListener('keydown', (e) => {
    const modal = [...document.querySelectorAll('[aria-modal="true"]')].filter(shown).pop();
    if (e.key === 'Escape') {
      if (modal) { modal.querySelector('[data-act="skip"]')?.click(); return; } // the start note needs an answer
      if (closeTop()) e.preventDefault(); // or js/back.js would hear the same key and close a second one
    } else if (e.key === 'Tab' && modal) {
      const f = [...modal.querySelectorAll('button, a[href], input, select, summary')].filter(shown);
      const edge = e.shiftKey ? f[0] : f[f.length - 1];
      const inside = modal.contains(document.activeElement);
      if (f.length && (!inside || document.activeElement === edge || (e.shiftKey && document.activeElement === modal))) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
    }
  }, true);
}

function resetZoom() {
  const vv = window.visualViewport, meta = document.querySelector('meta[name="viewport"]');
  if (!vv || vv.scale <= 1.01 || !meta) return;
  const free = meta.content;
  // the browser goes back to the starting scale when that changes; 1% for a moment, then the normal tag again
  meta.content = 'width=device-width, initial-scale=1.01, minimum-scale=1.01, maximum-scale=1.01, viewport-fit=cover';
  setTimeout(() => { meta.content = free; }, 300);
}

// Phone held upright: the map first (docs/UI-CHECK.md, "The phone screen"). Nothing floats on the map that you did not ask for.
//   - one bar across the top: where you leave from, and your position once GPS is on (css/layouts.css)
//   - one line on top of the bottom bar for the fish and the trolling route; tap a half to open its list, tap again to fold it
//   - one round button that finds you and follows the boat
//   - the spot card opens low; pull it up, or tap its handle, for the rest
// Only the phone layout shows these parts. Every other screen keeps its cards as they were.
//
// initPhoneScreen({ topSpots(), route(), findMe() }) -> { draw }
//   topSpots().line -> { title, text, badge, closed } or null, route().line -> { text } or null
import { iconSVG } from './icons.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initPhoneScreen({ topSpots, route, findMe }) {
  const $ = (id) => document.getElementById(id);
  const dock = document.createElement('div');
  dock.id = 'dock';
  dock.setAttribute('role', 'group');
  dock.setAttribute('aria-label', 'Fish and trolling route');
  dock.hidden = true;
  const me = document.createElement('button');
  me.type = 'button';
  me.id = 'find-me';
  me.innerHTML = iconSVG('gps');
  document.body.append(dock, me);

  let html = '';
  function draw() {
    const t = topSpots()?.line, r = route()?.line;
    const half = (id, open, title, text, extra = '') => `<button type="button" class="dock-half" data-dock="${id}" aria-expanded="${open}" aria-controls="${id}">`
      + `<span class="dock-txt"><b>${esc(title)}${extra}</b><small>${esc(text)}</small></span></button>`;
    const next = (t ? half('top-card', !!topSpots().isOpen, t.title, t.text, t.closed ? '<i class="dock-closed">Closed</i>' : t.badge || '') : '')
      + (r ? half('route-card', !!route().isOpen, 'Route', r.text) : '');
    dock.hidden = !next;
    dock.classList.toggle('is-two', !!(t && r));
    if (next === html) return;
    html = next;
    const had = dock.contains(document.activeElement) ? document.activeElement.dataset.dock : '';
    dock.innerHTML = next;
    if (had) dock.querySelector(`[data-dock="${had}"]`)?.focus({ preventScroll: true });
  }
  dock.addEventListener('click', (e) => {
    const id = e.target.closest('[data-dock]')?.dataset.dock;
    if (!id) return;
    const api = id === 'top-card' ? topSpots() : route(), open = !api.isOpen;
    if (id === 'top-card') api.setOpen(open); else if (open) api.unfold(); else api.fold();
    if (open) document.dispatchEvent(new CustomEvent('cardopen', { detail: { id } }));
  });
  document.addEventListener('cardline', draw);
  // everything that stands on the bottom edge of the map starts above the line
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--dock-h', `${dock.offsetHeight}px`);
    document.dispatchEvent(new CustomEvent('mobquick')); // js/cards.js: an open list moves with it, and stays under the red button
  }).observe(dock);

  me.addEventListener('click', findMe);
  const fb = $('btn-follow');
  const syncMe = () => {
    const on = fb.getAttribute('aria-pressed') === 'true';
    me.setAttribute('aria-pressed', String(on));
    me.setAttribute('aria-label', on ? 'Stop following the boat' : 'Find me and follow the boat');
  };
  new MutationObserver(syncMe).observe(fb, { attributes: true, attributeFilter: ['aria-pressed'] });
  syncMe();

  // ---- spot card: opens low, grows when you read on ----
  const card = $('info-sheet'), grip = document.createElement('button');
  grip.type = 'button';
  grip.className = 'grip';
  const tall = (v) => {
    card.classList.toggle('is-tall', v);
    grip.setAttribute('aria-expanded', String(v));
    grip.setAttribute('aria-label', v ? 'Make this card smaller' : 'Show more of this card');
    if (!v) card.scrollTop = 0;
    card.style.maxHeight = ''; document.dispatchEvent(new CustomEvent('mobquick')); // js/cards.js measures it again
  };
  card.prepend(grip);
  // pull it up to read on, down to make it low again, down once more to close it; a plain tap switches between the two
  let from = null, dragged = false;
  grip.addEventListener('pointerdown', (e) => { from = e.clientY; dragged = false; try { grip.setPointerCapture(e.pointerId); } catch { /* gone already */ } });
  grip.addEventListener('pointerup', (e) => {
    const d = from === null ? 0 : e.clientY - from;
    from = null;
    if (Math.abs(d) < 20) return;
    dragged = true;
    if (d < 0) { tall(true); card.scrollTop = 0; } else if (card.classList.contains('is-tall')) tall(false); else card.querySelector(':scope > .close-btn')?.click();
  });
  grip.addEventListener('pointercancel', () => { from = null; });
  grip.addEventListener('click', () => { if (dragged) { dragged = false; return; } tall(!card.classList.contains('is-tall')); });
  card.addEventListener('scroll', () => { if (card.scrollTop > 12 && !card.classList.contains('is-tall')) tall(true); }, { passive: true });
  new MutationObserver(() => { if (card.hidden) tall(false); }).observe(card, { attributes: true, attributeFilter: ['hidden'] });
  tall(false);

  draw();
  return { draw };
}

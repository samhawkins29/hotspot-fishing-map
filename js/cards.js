// Card rules: which cards and sheets may share the screen, so they never pile up on top of each other.
// Samuel (Dec 21): "Don't allow cards to pile up. Only ones that are useful together should open together."
// The full table with reasons is in docs/CARDS.md. In short:
//
//   Side sheets (Layers, Search, Views, Trip prep, Long trip, Fishing piers, Rigs, Guides, Boat checklist, Float plan, Best ramp, Fish to target now, My spots, Tides and solunar, Download this area, Install),
//   the rules sheet, the Fish on! sheet, Today and the Anchor alarm sheet: one at a time. Opening one closes the tap card and folds
//   Top spots and the route card to their title lines; they come back when the sheet closes.
//   Tap card + Layers or Search: useful together (switch a layer, tap again to read it), so the tap card
//   moves beside the panel when there is room (560 px); otherwise the older of the two closes.
//   Tap card + Top spots / route card: the two fold to their title lines while the tap card is open (hidden
//   if the tap card still covers them) and open again when it closes. Opening either of them yourself closes the tap card.
//   Top spots + route card: useful together (pick a spot, see the line), so both stay open when they fit
//   side by side; when they would overlap (phone, upright tablet), opening one folds the other.
//   Water temp box (the opened label at the top): folds back to its button when a card or sheet would cover it;
//   opening it closes a tap card it would sit on, and folds Top spots where they overlap (phone).
//
// initCards({ map, topSpots: () => api, route: () => api, satLabel: () => api, closeSheetsExcept(id), closeTap() })

const SIDE = ['layers-panel', 'search-panel', 'views-sheet', 'ramps-sheet', 'fishrank-sheet', 'spots-sheet', 'tides-sheet', 'trip-sheet', 'longtrip-sheet', 'piers-sheet', 'rigs-sheet', 'guides-sheet', 'checklist-sheet', 'floatplan-sheet', 'offline-sheet', 'install-sheet'];
const BOTTOM = ['rules-sheet', 'catch-sheet', 'today-sheet', 'anchor-sheet'];
const SHEETS = new Set([...SIDE, ...BOTTOM]);
const BESIDE_OK = new Set(['layers-panel', 'search-panel']); // may stay open beside the tap card
const TAP = 'info-sheet';
const BESIDE_MIN = 560; // px of map needed right of a panel for the tap card to sit beside it

export function initCards(opts) {
  const { map, closeSheetsExcept, closeTap } = opts;
  const topSpots = () => opts.topSpots?.() || null;
  const route = () => opts.route?.() || null;
  const el = (id) => document.getElementById(id);
  const visible = (id) => { const e = el(id); return !!e && !e.hidden && e.isConnected; };
  const folded = new Set(); // 'top' / 'route' folded by these rules, to open again later

  function fold(which) {
    const api = which === 'top' ? topSpots() : route();
    if (!api?.isOpen) return;
    if (which === 'top') api.setOpen(false); else api.fold();
    folded.add(which);
  }
  function foldBoth() { fold('top'); fold('route'); }
  // Nothing that covers them is open any more: open again what we folded.
  const banner = () => document.querySelector('.rp-banner');
  const bannerUp = () => { const b = banner(); return !!b && !b.hidden && b.isConnected; };
  // Best ramp banner in the same column as Top spots (phone, upright tablet): Top spots folds while it shows
  function bannerCovers() {
    const b = banner(), a = el('top-card');
    if (!bannerUp() || !a || a.hidden || window.innerWidth >= 1000) return false; // tablet held sideways: room for both
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    return r1.left < r2.right && r2.left < r1.right;
  }
  function restore() {
    if (visible(TAP) || [...SHEETS].some(visible) || (folded.has('top') && bannerCovers())) return;
    if (folded.has('top')) topSpots()?.setOpen(true);
    if (folded.has('route')) route()?.unfold();
    folded.clear();
    requestAnimationFrame(() => separate('top-card'));
  }

  // Top spots and the route card both open: fold the other one if they overlap on this screen.
  function separate(keep) {
    const a = el('top-card'), b = el('route-card');
    if (!a || !b || a.hidden || b.hidden || !topSpots()?.isOpen || !route()?.isOpen) return;
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    if (!(r1.left < r2.right && r2.left < r1.right)) return; // side by side: both may stay open
    if (keep === 'route-card') topSpots().setOpen(false); else route().fold();
  }

  // Nothing sits on top of Top spots or the route card: the ramp banner and the Views undo bar (bottom middle)
  // lift them up when they share a column, and in one column (phone, upright tablet) Top spots sits right above
  // the route card, never under it, so every title line stays in reach.
  function liftAbove(card, below) {
    const r = card.getBoundingClientRect();
    let floor = Infinity;
    for (const o of below) if (r.left < o.right && o.left < r.right && r.bottom > o.top - 8) floor = Math.min(floor, o.top);
    if (floor === Infinity) return;
    const topH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top-h')) || 0;
    card.style.bottom = `${Math.round(window.innerHeight - floor + 8)}px`;
    const room = floor - 8 - topH - 8; // on a phone the list leaves at least half the screen for the map
    card.style.maxHeight = `${Math.max(60, Math.round(window.innerWidth < 700 ? Math.min(room, window.innerHeight * 0.42) : room))}px`;
  }
  function stack() {
    const a = el('top-card'), b = el('route-card');
    for (const c of [a, b]) if (c) { c.style.bottom = ''; c.style.maxHeight = ''; }
    const bars = [...document.querySelectorAll('.vw-toast')].filter((t) => !t.hidden && t.isConnected).map((t) => t.getBoundingClientRect());
    if (b && !b.hidden) liftAbove(b, bars);
    if (a && !a.hidden) liftAbove(a, b && !b.hidden ? [...bars, b.getBoundingClientRect()] : bars);
    // nor under the red Man overboard button: a card that reaches it gets shorter and scrolls
    const q = el('mob-quick')?.getBoundingClientRect();
    if (q?.width) for (const c of [a, b]) {
      const r = c && !c.hidden ? c.getBoundingClientRect() : null;
      if (r && r.left < q.right && q.left < r.right && r.top < q.bottom + 8 && r.bottom > q.top) c.style.maxHeight = `${Math.max(60, Math.round(r.bottom - q.bottom - 8))}px`;
    }
  }
  document.addEventListener('mobquick', () => requestAnimationFrame(() => requestAnimationFrame(stack)));
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => requestAnimationFrame(stack));
    const watch = () => ['top-card', 'route-card'].forEach((id) => { const e = el(id); if (e) ro.observe(e); });
    watch();
  }

  // The tap card sits beside an open Layers/Search panel when there is room; otherwise the panel closes.
  // newest = the one just opened: when there's no room for both, the other one closes.
  function placeTap(newest = TAP) {
    const side = [...BESIDE_OK].find(visible);
    const body = document.body;
    if (!visible(TAP) || !side) { body.classList.remove('tap-beside'); return; }
    const right = el(side).getBoundingClientRect().right;
    if (window.innerWidth - right >= BESIDE_MIN) {
      document.documentElement.style.setProperty('--side-w', `${Math.round(right)}px`);
      body.classList.add('tap-beside');
    } else {
      body.classList.remove('tap-beside');
      if (newest === TAP) closeSheetsExcept(null); else closeTap();
    }
  }

  // A folded Top spots or route card that still sits under the tap card is hidden until the tap card closes,
  // so no half-covered title lines.
  function hideCovered() {
    const t = el(TAP);
    const tr = t && !t.hidden ? t.getBoundingClientRect() : null;
    for (const id of ['top-card', 'route-card']) {
      const c = el(id);
      if (!c) continue;
      c.classList.remove('under-tap');
      if (!tr || c.hidden) continue;
      const r = c.getBoundingClientRect();
      if (r.left < tr.right && tr.left < r.right && r.top < tr.bottom && tr.top < r.bottom) c.classList.add('under-tap');
    }
  }

  // Keep the tapped spot in sight: if the tap card covers it, slide the map up so the spot sits above the card.
  function keepTapInView() {
    const src = map.getSource('tap');
    const data = src?.serialize?.().data;
    const c = data?.geometry?.coordinates || data?.features?.[0]?.geometry?.coordinates;
    const sheet = el(TAP);
    if (!c || !sheet || sheet.hidden) return;
    const p = map.project(c);
    const r = sheet.getBoundingClientRect();
    if (p.y < r.top - 24 || p.x < r.left - 24 || p.x > r.right + 24) return;
    const topH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top-h')) || 0;
    const target = Math.max(topH + 40, r.top / 2);
    map.panBy([0, p.y - target], { duration: 350 });
  }

  // The opened water temp box and another card share screen space?
  function onSatBox(id) {
    const a = el('sat-badge'), b = el(id);
    if (!a?.classList.contains('is-open') || a.hidden || !b || b.hidden) return false;
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    return r1.left < r2.right && r2.left < r1.right && r1.top < r2.bottom && r2.top < r1.bottom;
  }

  function onShown(id) {
    requestAnimationFrame(() => { if (onSatBox(id)) opts.satLabel?.()?.foldLabel(); });
    if (id === TAP) {
      closeSheetsExcept([...BESIDE_OK]);
      foldBoth();
      placeTap(TAP);
      requestAnimationFrame(() => { keepTapInView(); hideCovered(); });
      return;
    }
    if (SHEETS.has(id)) {
      closeSheetsExcept([id]);
      if (!BESIDE_OK.has(id) || !visible(TAP)) closeTap();
      foldBoth();
      placeTap(id);
    }
  }
  function onHidden(id) {
    if (id === TAP || BESIDE_OK.has(id)) placeTap();
    if (id === TAP || SHEETS.has(id)) restore();
    if (id === TAP) hideCovered();
  }

  // The tap card grows when the fish text loads in (and on rotate): keep the spot in sight and re-check covers.
  if ('ResizeObserver' in window && el(TAP)) {
    let lastH = 0;
    new ResizeObserver(() => {
      const t = el(TAP);
      if (t.hidden) { lastH = 0; return; }
      const h = t.offsetHeight;
      if (Math.abs(h - lastH) < 8) return;
      lastH = h;
      requestAnimationFrame(() => {
        if (onSatBox(TAP)) opts.satLabel?.()?.foldLabel();
        keepTapInView(); hideCovered(); });
    }).observe(el(TAP));
  }

  document.addEventListener('cardclose', restore); // X on the water temp box: Top spots opens again if the box folded it
  // You opened Top spots or the route card yourself
  document.addEventListener('cardopen', (e) => {
    const id = e.detail?.id;
    if (id === 'sat-badge') { if (onSatBox(TAP)) closeTap(); if (onSatBox('top-card')) fold('top'); return; }
    folded.delete(id === 'top-card' ? 'top' : 'route');
    if (visible(TAP)) closeTap();
    requestAnimationFrame(() => separate(id));
  });

  const last = new Map();
  new MutationObserver((recs) => {
    const seen = new Set();
    for (const r of recs) {
      if (r.target.classList?.contains('rp-banner')) {
        if (!r.target.hidden && bannerCovers()) fold('top'); else if (r.target.hidden) restore();
        continue;
      }
      const id = r.target.id;
      if (!id || seen.has(id) || !(id === TAP || SHEETS.has(id))) continue;
      seen.add(id);
      const now = !r.target.hidden;
      if (last.get(id) === now) continue;
      last.set(id, now);
      now ? onShown(id) : onHidden(id);
    }
    // the ramp banner steps aside while a side sheet is open (it would cover the sheet's bottom rows)
    document.body.classList.toggle('sheet-open', SIDE.some(visible));
    // the Measure box waits while any sheet is open, so it never sits on top of one; the points stay on the map
    document.body.classList.toggle('any-sheet', [...SHEETS].some(visible));
    requestAnimationFrame(stack); // top/route cards show and hide as fish and routes change
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

  window.addEventListener('resize', () => { placeTap(); separate('route-card'); stack(); requestAnimationFrame(() => { keepTapInView(); hideCovered(); }); });
  return { separate, placeTap, stack };
}

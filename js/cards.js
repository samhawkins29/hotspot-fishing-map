// Card rules: which cards and sheets may share the screen, so they never pile up on top of each other.
// Samuel (Dec 21): "Don't allow cards to pile up. Only ones that are useful together should open together."
// The full table with reasons is in docs/CARDS.md. In short:
//
//   Side sheets (Layers, Search, Views, Trip prep, Long trip, Fishing piers, Rigs, Guides, Boat trouble, Boat checklist, Float plan, Best ramp, Fish to target now, My spots, Tides and solunar, Download this area, Install, Leaving from),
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
//   Desktop (js/layout-boot.js): panels sit down the left and the tap card down the right, so any panel may stay open beside
//   the tap card when 320 px of map is left between them, and Top spots (bottom left) stays open beside the tap card.
//
// initCards({ map, topSpots: () => api, route: () => api, satLabel: () => api, closeSheetsExcept(id), closeTap() })

const SIDE = ['layers-panel', 'search-panel', 'views-sheet', 'ramps-sheet', 'fishrank-sheet', 'spots-sheet', 'tides-sheet', 'trip-sheet', 'longtrip-sheet', 'piers-sheet', 'rigs-sheet', 'guides-sheet', 'boathelp-sheet', 'checklist-sheet', 'floatplan-sheet', 'offline-sheet', 'install-sheet', 'leaving-sheet'];
const BOTTOM = ['rules-sheet', 'catch-sheet', 'today-sheet', 'anchor-sheet'];
const SHEETS = new Set([...SIDE, ...BOTTOM]);
const BESIDE_OK = new Set(['layers-panel', 'search-panel']); // may stay open beside the tap card
const TAP = 'info-sheet';
const BESIDE_MIN = 560; // px of map needed right of a panel for the tap card to sit beside it
const DESK_MAP = 320; // px of map left between a panel and the tap card on a desktop
const desk = () => document.documentElement.dataset.layout === 'desktop';
const deskWide = () => desk() && window.innerWidth >= 1150; // room for the Top spots list, the spot and the tap card side by side
const oneColumn = () => document.documentElement.dataset.layout === 'phone';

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
  // which sheets may stay open beside the tap card on this screen
  const besideOk = () => (desk() ? [...SHEETS] : [...BESIDE_OK]);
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
    if ([...SHEETS].some(visible) || (folded.has('top') && bannerCovers())) return;
    if (visible(TAP)) { // desktop: a panel closed beside the tap card, so Top spots comes back; the route waits for the card
      if (deskWide() && folded.delete('top')) topSpots()?.setOpen(true);
      return;
    }
    if (folded.has('top')) topSpots()?.setOpen(true);
    if (folded.has('route')) route()?.unfold();
    folded.clear();
    requestAnimationFrame(() => separate('top-card'));
  }

  // Top spots and the route card both open: fold the other one if they overlap on this screen.
  function separate(keep) {
    // phone: they open in the same place on the bottom bar
    if (oneColumn()) { if (topSpots()?.isOpen && route()?.isOpen) { if (keep === 'route-card') topSpots().setOpen(false); else route().fold(); } return; }
    const a = el('top-card'), b = el('route-card');
    if (!a || !b || a.hidden || b.hidden || !topSpots()?.isOpen || !route()?.isOpen) return;
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    if (!(r1.left < r2.right && r2.left < r1.right)) return; // side by side: both may stay open
    if (keep === 'route-card') topSpots().setOpen(false); else route().fold();
  }

  // Nothing sits on top of Top spots or the route card: the ramp banner and the Views undo bar (bottom middle)
  // lift them up when they share a column, and in one column (phone, upright tablet) Top spots sits right above
  // the route card, never under it, so every title line stays in reach.
  // the lists end under the position box, and under the Go To bar while it is up
  const underTop = () => { const cs = getComputedStyle(document.documentElement); return Math.max(...['--top-h', '--goto-b'].map((v) => parseFloat(cs.getPropertyValue(v)) || 0)); };
  function liftAbove(card, below) {
    const r = card.getBoundingClientRect();
    let floor = Infinity;
    for (const o of below) if (r.left < o.right && o.left < r.right && r.bottom > o.top - 8) floor = Math.min(floor, o.top);
    if (floor === Infinity) return;
    const topH = underTop();
    card.style.bottom = `${Math.round(window.innerHeight - floor + 8)}px`;
    const tall = window.innerHeight > window.innerWidth ? window.innerHeight * 0.55 : Infinity; // a tablet held upright: as in css/layouts.css
    const room = Math.min(tall, floor - 8 - topH - 8); // on a phone the list leaves at least half the screen for the map
    card.style.maxHeight = `${Math.max(60, Math.round(window.innerWidth < 700 ? Math.min(room, window.innerHeight * 0.42) : room))}px`;
  }
  // Phone: an open list stands on the bottom bar (css/layouts.css) and takes at most half the screen. It ends under the red button.
  function stackPhone(...cards) {
    const q = el('mob-quick')?.getBoundingClientRect(), under = q?.width ? q.bottom : underTop();
    for (const [c, most, least] of [...cards.map((c) => [c, window.innerHeight * 0.48, 100]), [el(TAP), Infinity, 180]]) {
      if (!c) continue;
      c.style.maxHeight = '';
      const r = c.getBoundingClientRect();
      if (!r.height) continue;
      const room = Math.min(most, r.bottom - under - 8);
      if (r.height > room) c.style.maxHeight = `${Math.max(least, Math.round(room))}px`;
    }
  }
  function stack() {
    const a = el('top-card'); let b = el('route-card');
    for (const c of [a, b]) if (c) { c.style.bottom = ''; c.style.maxHeight = ''; c.style.visibility = ''; }
    if (oneColumn()) { stackPhone(a, b); return; }
    if (b && desk() && getComputedStyle(b).visibility === 'hidden') b = null; // it waits for the spot card: Top spots takes its place
    const bars = [...document.querySelectorAll('.vw-toast')].filter((t) => !t.hidden && t.isConnected).map((t) => t.getBoundingClientRect());
    if (b && !b.hidden) liftAbove(b, bars);
    const q = el('mob-quick')?.getBoundingClientRect();
    // phone: the open route leaves room for the Top spots line above it, and both stay under the red button
    if (oneColumn() && b && !b.hidden) {
      const topH = underTop();
      const from = (q?.width ? q.bottom : topH) + 8 + (a && !a.hidden ? (a.querySelector('.ts-head') || a).offsetHeight + 24 : 0);
      const r = b.getBoundingClientRect();
      // too little left to read (the Go To bar is up): fold it to its title line
      if (r.top < from && r.bottom - from < 160 && route()?.isOpen) { folded.delete('route'); route().fold(); } else if (r.top < from) b.style.maxHeight = `${Math.max(60, Math.round(r.bottom - from))}px`;
    }
    if (a && !a.hidden) liftAbove(a, b && !b.hidden ? [...bars, b.getBoundingClientRect()] : bars);
    // nor under the red Man overboard button: a card that reaches it gets shorter and scrolls
    if (q?.width) for (const c of [a, b]) {
      const r = c && !c.hidden ? c.getBoundingClientRect() : null;
      if (r && r.left < q.right && q.left < r.right && r.top < q.bottom + 8 && r.bottom > q.top) c.style.maxHeight = `${Math.max(60, Math.round(r.bottom - q.bottom - 8))}px`;
    }
    const t = el(TAP);
    if (t) {
      t.style.maxHeight = '';
      const r = t.getBoundingClientRect();
      if (q?.width && r.height && r.left < q.right && q.left < r.right && r.top < q.bottom + 8 && r.bottom > q.bottom) t.style.maxHeight = `${Math.max(180, Math.round(r.bottom - q.bottom - 8))}px`;
    }
    // a small phone with the Go To bar up can run out of room: a card that would still touch the red button waits
    for (const c of [a, b]) if (c) {
      const r = c.getBoundingClientRect();
      c.style.visibility = q?.width && r.height && r.left < q.right && q.left < r.right && r.top < q.bottom && r.bottom > q.top ? 'hidden' : '';
    }
  }
  // Tablet: a wide sheet or menu would cover the red button, so the button waits in the bar on the left (css/layouts.css). On a phone
  // it goes to the top bar whenever a sheet is open, without help from here.
  function dockMob() {
    const body = document.body, q = el('mob-quick');
    body.classList.remove('mob-dock');
    if (!q || q.hidden || document.documentElement.dataset.layout !== 'tablet') return;
    const a = q.getBoundingClientRect();
    const over = [...document.querySelectorAll('.sheet:not([hidden]), .panel:not([hidden]), .tools-menu:not([hidden])')].some((s) => {
      const b = s.getBoundingClientRect();
      return s.id !== TAP && b.width && a.left < b.right && b.left < a.right; // the width alone: a sheet grows as its text loads, and the button must not move under a finger
    });
    body.classList.toggle('mob-dock', over);
  }
  const grows = 'ResizeObserver' in window ? new ResizeObserver(() => dockMob()) : null; // a sheet gets taller as its text loads
  document.addEventListener('mobquick', () => { dockMob(); stack(); requestAnimationFrame(() => requestAnimationFrame(stack)); }); // now, and again once everything has settled
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => requestAnimationFrame(stack));
    const watch = () => ['top-card', 'route-card'].forEach((id) => { const e = el(id); if (e) ro.observe(e); });
    watch();
  }

  // The tap card sits beside an open Layers/Search panel when there is room; otherwise the panel closes.
  // newest = the one just opened: when there's no room for both, the other one closes.
  function placeTap(newest = TAP) {
    const side = besideOk().find(visible);
    const body = document.body;
    body.classList.toggle('spot-open', visible(TAP));
    if (!visible(TAP) || !side) { body.classList.remove('tap-beside'); return; }
    const right = el(side).getBoundingClientRect().right;
    if (window.innerWidth - right >= (desk() ? el(TAP).offsetWidth + DESK_MAP : BESIDE_MIN)) {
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
  // brought: the map was sent to this spot or turned with the screen, so also fetch a spot that is off the screen altogether.
  function keepTapInView(brought = false) {
    const src = map.getSource('tap');
    const data = src?.serialize?.().data;
    const c = data?.geometry?.coordinates || data?.features?.[0]?.geometry?.coordinates;
    const sheet = el(TAP);
    if (!c || !sheet || sheet.hidden) return;
    const p = map.project(c);
    const r = sheet.getBoundingClientRect();
    const cs = getComputedStyle(document.documentElement), px = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
    const topH = Math.max(px('--top-h'), px('--goto-b')), W = window.innerWidth, H = window.innerHeight;
    const lost = brought && (p.y < topH + 8 || p.y > H - px('--bottom-h') - 8 || p.x < px('--rail-w') + 8 || p.x > W - 8);
    if (!lost && (p.y < r.top - 24 || p.x < r.left - 24 || p.x > r.right + 24)) return;
    // desktop and a phone on its side: the card is tall and on the right, so the spot moves to the middle of the map left of it
    if (desk() || document.documentElement.dataset.layout === 'phone-side') {
      const left = desk() ? [...SHEETS, 'top-card'].filter(visible) : ['rail'];
      const from = Math.max(0, ...left.map((id) => el(id).getBoundingClientRect().right));
      map.panBy([Math.round(p.x - (from + r.left) / 2), lost ? Math.round(p.y - (topH + H) / 2) : 0], { duration: 350 });
      return;
    }
    const target = Math.max(topH + 40, r.top / 2);
    map.panBy([lost ? Math.round(p.x - (px('--rail-w') + W) / 2) : 0, p.y - target], { duration: 350 });
  }

  // The opened water temp box and another card share screen space?
  function onSatBox(id) {
    const a = el('sat-badge'), b = el(id);
    if (!a?.classList.contains('is-open') || a.hidden || !b || b.hidden) return false;
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    return r1.left < r2.right && r2.left < r1.right && r1.top < r2.bottom && r2.top < r1.bottom;
  }

  // A jump to a spot can end after the card opened
  let tapAt = 0;
  map.on('dragstart', () => { tapAt = 0; }); // you moved the map yourself: leave it there
  map.on('moveend', () => {
    if (visible(TAP) && performance.now() - tapAt < 2500) keepTapInView(true);
  });
  map.on('resize', () => { if (visible(TAP)) requestAnimationFrame(() => keepTapInView(true)); }); // the tablet or phone was turned

  function onShown(id) {
    if (id === TAP) tapAt = performance.now();
    requestAnimationFrame(() => { if (onSatBox(id)) opts.satLabel?.()?.foldLabel(); });
    if (id === TAP) {
      closeSheetsExcept(besideOk());
      if (deskWide()) fold('route'); else foldBoth();
      placeTap(TAP);
      requestAnimationFrame(() => { keepTapInView(); hideCovered(); });
      return;
    }
    if (SHEETS.has(id)) {
      closeSheetsExcept([id]);
      if (!besideOk().includes(id) || !visible(TAP)) closeTap();
      foldBoth();
      placeTap(id);
    }
  }
  function onHidden(id) {
    if (id === TAP || besideOk().includes(id)) placeTap(null); // swapping one panel for another: the new panel stays, not the older tap card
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
        stack(); keepTapInView(); hideCovered(); });
    }).observe(el(TAP));
  }

  // Go To started: you have picked your spot, so Top spots folds to its title line and stays that way until you open it
  document.addEventListener('gotostart', () => { folded.delete('top'); if (topSpots()?.isOpen) topSpots().setOpen(false); });
  document.addEventListener('cardclose', restore); // X on the water temp box: Top spots opens again if the box folded it
  // You opened Top spots or the route card yourself
  document.addEventListener('cardopen', (e) => {
    const id = e.detail?.id;
    if (id === 'sat-badge') { if (onSatBox(TAP)) closeTap(); if (onSatBox('top-card')) fold('top'); return; }
    folded.delete(id === 'top-card' ? 'top' : 'route');
    if (visible(TAP) && !(desk() && id === 'top-card')) closeTap();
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
      if ((last.get(id) || false) === now) continue; // hidden to start with: "hidden again" is no news
      last.set(id, now);
      now ? onShown(id) : onHidden(id);
    }
    // the ramp banner steps aside while a side sheet is open (it would cover the sheet's bottom rows)
    document.body.classList.toggle('sheet-open', SIDE.some(visible));
    // the Measure box waits while any sheet is open, so it never sits on top of one; the points stay on the map
    document.body.classList.toggle('any-sheet', [...SHEETS].some(visible));
    dockMob();
    for (const r of recs) if (grows && !r.target.hidden && r.target.matches?.('.sheet, .panel, .tools-menu')) grows.observe(r.target);
    requestAnimationFrame(stack); // top/route cards show and hide as fish and routes change
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

  window.addEventListener('resize', () => { dockMob(); placeTap(); separate('route-card'); stack(); requestAnimationFrame(() => { keepTapInView(); hideCovered(); }); });
  return { separate, placeTap, stack };
}

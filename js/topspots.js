// Top spots: when a fish is picked, outline the best-scoring zones and list the
// top few on screen so you don't have to tap around to find them.
//
// Best score first; spots within 3 points are about equal, so among those the shorter run goes first (js/close-calls.js).
// The highest score is always in the list too. The run is by water from your position when GPS shows you out on the water
// (or GPS is on and no place is picked), else from the inlet picked under Leaving from, else from the inlet nearest the middle of the list's view: always one place to leave
// from, so the runs compare. (The nearest inlet to each spot is used only when that reaches nothing, or for half of Florida.)
//
// const top = initTopSpots(map, { hotspots, cardEl, onPick(lon, lat, name), beforeLayerId, startFrom() });
//   waterNote(id, spots, center) -> { text, more, kind } or null: all of these spots are the wrong water for the fish (js/fish-water.js)
//   startFrom() -> { me: { lat, lon } | null, inlet: one of INLETS | null }
import { whenReady } from './map-ready.js';
import { GRID, SEASON_GATE } from './hotspot-engine.js';
import { HEAT_STOPS, seasonPillHTML } from './hotspots.js';
import { INLETS, inGulfStates, nearestInlet, pickedInlet } from './inlets.js';
import { noScores } from './staterules.js';
import { byCloseCall, CLOSE, EVEN, whyFirst } from './close-calls.js';
import { TOP_SCORE, PRIME } from './score-scale.js';
import { refreshBtnHTML, resultText, stampHTML } from './refresh.js';
import { moreHTML } from './more.js';
import { distanceNM, bearingDeg, viewBoxOf, viewMoved } from './geo.js';

const OUTLINE = 'topspots-outline';
const PTS = 'topspots-pts';
const MAX_LIST = 5, PHONE_LIST = 3;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const lonOf = (x) => GRID.west + x * GRID.step;
const latOf = (y) => GRID.north - y * GRID.step;

const RUN_CAP = 100; // nm: farther than this counts as no run at all
const shortName = (it) => it.name.replace(/\s*\(.*\)$/, '');
const atInlet = (it) => ({ name: shortName(it), lat: it.lat, lon: it.lon, start: it.exit || it });

export function initTopSpots(map, opts) {
  const { hotspots, cardEl, onPick } = opts;
  let shown = [];
  const phone = () => document.documentElement.dataset.layout === 'phone'; // folded, it is a line on the bottom bar (js/phone-screen.js)
  let open = !phone(), moreOpen = false;
  // X hides the card down to a small "Top spots" chip; tap the chip to bring it back.
  // Remembered on this device so it stays out of the way until you want it.
  const HIDE_KEY = 'hotspot.topspots.hidden.v1';
  let hidden = false;
  try { hidden = localStorage.getItem(HIDE_KEY) === '1'; } catch {}
  const setHidden = (v) => { hidden = v; try { localStorage.setItem(HIDE_KEY, v ? '1' : '0'); } catch {} renderCard(); };

  function ensureLayers() {
    if (!map.getSource(PTS)) map.addSource(PTS, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    if (!map.getLayer(PTS)) {
      map.addLayer({ id: OUTLINE, type: 'circle', source: PTS, paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 16, 10, 30, 13, 44], 'circle-color': 'rgba(0,0,0,0)',
        'circle-stroke-color': '#000', 'circle-stroke-width': 3, 'circle-stroke-opacity': 0.85 } }, opts.beforeLayerId);
      map.addLayer({ id: PTS, type: 'circle', source: PTS, paint: {
        'circle-radius': 13, 'circle-color': '#ffffff', 'circle-stroke-color': '#000', 'circle-stroke-width': 2 } }, opts.beforeLayerId);
      map.addLayer({ id: PTS + '-num', type: 'symbol', source: PTS, layout: {
        'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 15, 'text-allow-overlap': true, 'icon-allow-overlap': true },
      paint: { 'text-color': '#000' } }, opts.beforeLayerId);
    }
  }


  // Best spots in view: local peaks of the score grid inside the map view, best first,
  // at least SEP_NM apart. Works the same for wide blue-water zones and single reefs.
  // The cutoff follows the best water in view (90% of it, kept between 40 and 55) so a
  // fish that is around but not at its peak season still gets its best spots listed.
  // Spots that tie on the shown score are ordered by the worker's unrounded "fine" value
  // (taller relief, middle of the depth band, near the drop, more reefs close by), not by
  // where they happen to sit in the grid.
  const SEP_NM = 3, PEAK_R = 3, MIN_SHOW_MAX = 55, MIN_SHOW_MIN = 40;
  let minShow = MIN_SHOW_MAX;
  // A list goes on screen once it is final: scores, runs by water, and each spot moved to its reef and named. Until then
  // the one before it stays, or "Finding spots…" for a new fish, so rows never swap names and nothing says "no fish" too early.
  let pickSeq = 0, preparing = false, runsBusy = false;
  const finding = () => !!hotspots.waiting || (preparing && !shown.length);
  // The list stays put once shown (Samuel, Dec 21): panning doesn't re-rank it. It is picked for `listBox`
  // (the view when it was made); "Refresh for this view" shows once the map has moved well away from
  // `seenBox` (the list's view, or where a tap on a spot flew to). A new fish pick refreshes on its own.
  let listBox = null, seenBox = null, listKey = '', flying = false;
  let away = false, extras = []; // away: a tap on a spot flew the map there; extras: the inshore spots in the list
  const fishKey = () => hotspots.selected.slice().sort().join(',');
  const moved = () => !!(shown.length && seenBox && viewMoved(seenBox, viewBoxOf(map)));
  let pickedAt = 0, refreshing = false, flash = '', flashTimer = null; // refresh button on the card
  // Runs by water: { starts: [{ name, lat, lon, start }], D: nm per cell, from: which start }. The whole-coast one is
  // worked out once; yours is redone when the list is made again after you have moved.
  const EVERY = INLETS.map(atInlet);
  let coast = null, mine = [], runSeq = 0; // mine: from GPS (out on the water, or with nothing picked), then the picked inlet, then the inlet nearest the middle of the view
  const WIDE = 4; // degrees north to south: a list for more than this has no one inlet to leave from
  const PAST_NM = 20; // how far past the edge of the list's view to look for clearly better water
  let wrong = null;   // all of the list is the wrong water for this fish: { text, more, kind }
  let past = null;    // the best of it: { score, lat, lon, nm (from the nearest spot listed), dir }
  const near = (a, b) => a && b && distanceNM(a, b) < 0.5;
  const field = async (starts) => ({ starts, ...(await hotspots.runTo(starts.map((s) => s.start), RUN_CAP)) });
  async function loadRuns() {
    if (!hotspots.runTo) return;
    const seq = ++runSeq, { me = null, inlet = null } = opts.startFrom?.() || {};
    const b = listBox || viewBoxOf(map), mid = b.n - b.s > WIDE ? null : nearestInlet((b.n + b.s) / 2, (b.w + b.e) / 2);
    const want = [me && { name: 'you', lat: me.lat, lon: me.lon, start: me }, inlet && atInlet(inlet), mid && mid.id !== inlet?.id && atInlet(mid)].filter((w) => w && w.lon > GRID.west);
    const have = want.map((w) => mine.find((m) => m.starts[0].name === w.name && near(m.starts[0], w)));
    runsBusy = !(coast && have.length === mine.length && have.every(Boolean));
    if (!runsBusy) return;
    try {
      const all = coast || await field(EVERY), own = [];
      for (const [k, w] of want.entries()) own.push(have[k] || await field([w]));
      if (seq !== runSeq) return;
      coast = all; mine = own;
    } catch (e) { console.warn('runs by water', e); if (seq !== runSeq) return; }
    runsBusy = false;
    if (shown.length || preparing) pickVisible(false, false);
  }
  // the first of `mine` that reaches something in view, else the nearest inlet to each spot
  function runsFor(cand) {
    return mine.find((m) => cand.some(([, x, y]) => m.D[y * GRID.width + x] < Infinity)) || coast;
  }
  function runAt(R, x, y) {
    if (!R) return { run: Infinity, from: null };
    const i = y * GRID.width + x, n = R.from ? R.from[i] : 0, run = R.D[i];
    return { run, from: run < Infinity ? R.starts[n] : null };
  }
  /** Where to say a spot is: the run by water, or the straight line from the nearest inlet when there is no water route. */
  function whereOf(z) {
    if (z.from) return z.run < 1 ? `right by ${z.from.name}` : `${Math.round(z.run)} nm run, ${String(Math.round(bearingDeg(z.from, z)) % 360).padStart(3, '0')}°T from ${z.from.name}`;
    let best = null, bd = Infinity;
    for (const it of EVERY) { const d = distanceNM(it, z); if (d < bd) { bd = d; best = it; } }
    return `${Math.round(bd)} nm ${String(Math.round(bearingDeg(best, z)) % 360).padStart(3, '0')}°T from ${best.name}, straight line`;
  }

  function pickVisible(fresh = false, runs = true) {
    const seq = ++pickSeq;
    preparing = true;
    if (fishKey() !== listKey) shown = []; // another fish's spots
    if (fresh || !listBox) { listBox = viewBoxOf(map); seenBox = listBox; listKey = fishKey(); away = false; }
    if (runs) loadRuns(); // picks again when it is done
    if (hotspots.waiting) { shown = []; setPins(); renderCard(); return; } // update() picks when the scores are in
    const g = hotspots.scoreGrid();
    let list = [], ahead = null;
    const untested = !!noScores(pickedInlet());
    minShow = MIN_SHOW_MAX;
    if (g) {
      const b = listBox, W = GRID.width, H = GRID.height, sc = g.score, fn = g.fine;
      const fv = fn ? (i) => fn[i] : () => 0;
      const x0 = Math.max(0, Math.floor((b.w - GRID.west) / GRID.step)), x1 = Math.min(W - 1, Math.ceil((b.e - GRID.west) / GRID.step));
      const y0 = Math.max(0, Math.floor((GRID.north - b.n) / GRID.step)), y1 = Math.min(H - 1, Math.ceil((GRID.north - b.s) / GRID.step));
      const skip = (x) => untested && inGulfStates(lonOf(x)); // out of another state, Florida's scores stop at the line
      let best = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (sc[y * W + x] > best && !skip(x)) best = sc[y * W + x];
      minShow = Math.min(MIN_SHOW_MAX, Math.max(MIN_SHOW_MIN, Math.round(0.9 * best)));
      const cand = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const v = sc[y * W + x];
        if (!(v >= minShow) || skip(x)) continue;
        let peak = true;
        // compare only with cells inside the view, so a tied stretch of good water that
        // runs past the edge of the screen still gets a spot
        for (let dy = -PEAK_R; dy <= PEAK_R && peak; dy++) for (let dx = -PEAK_R; dx <= PEAK_R; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < x0 || yy < y0 || xx > x1 || yy > y1 || (!dx && !dy)) continue;
          const j = yy * W + xx, u = sc[j];
          if (u > v) { peak = false; break; }
          if (u === v) {
            const fu = fv(j), fi = fv(y * W + x);
            if (fu > fi || (fu === fi && (dy < 0 || (dy === 0 && dx < 0)))) { peak = false; break; }
          }
        }
        if (peak) cand.push([v, x, y, fv(y * W + x)]);
      }
      cand.sort((a, c) => c[0] - a[0] || c[3] - a[3]);
      const R = runsFor(cand), spot = ([v, x, y]) => ({ lon: lonOf(x), lat: latOf(y), score: v, peak: Math.round(v),
        fish: g.names[g.best[y * W + x]], fishId: g.ids?.[g.best[y * W + x]], ...runAt(R, x, y) });
      const all = cand.map(spot), top = all[0];
      if (top) all.sort(byCloseCall(top.score));
      for (const z of all) {
        if (list.some((q) => distanceNM(z, q) < SEP_NM)) continue;
        list.push(z);
        if (list.length >= MAX_LIST) break;
      }
      // the highest score stays in the list, even when closer spots fill it
      if (top && !list.some((z) => z.peak === top.peak)) {
        const far = list.filter((z) => distanceNM(z, top) >= SEP_NM);
        list = [...far.slice(0, MAX_LIST - 1), top].sort(byCloseCall(top.score));
      }
      why(list);
      ahead = untested ? null : betterPast(g, b, R, best);
    }
    // zoomed in on a bay or river: the detailed inshore spots come first
    // (only while the map still shows the list's view: somewhere else they are other water's spots)
    const bb = listBox;
    if (!away && !moved()) extras = opts.extraSpots?.() || [];
    const extra = extras.filter((z) => !(untested && inGulfStates(z.lon)) && z.lon >= bb.w && z.lon <= bb.e && z.lat >= bb.s && z.lat <= bb.n);
    if (extra.length) list = [...extra, ...list.filter((z) => !extra.some((x) => distanceNM(x, z) < 1))].slice(0, MAX_LIST);
    if (runsBusy) { renderCard(); return; } // loadRuns() picks again
    list = list.map((z) => ({ ...z }));
    const put = (l) => {
      if (seq !== pickSeq) return; // a newer list is on its way
      preparing = false;
      pickedAt = Date.now();
      past = ahead;
      shown = l.map((z, k) => Object.assign(z, { n: k + 1 }));
      wrong = wrongWater(shown);
      // never send someone from wrong water to more of the same
      if (past && wrong && wrong.kind !== 'ok' && opts.waterNote(hotspots.selected[0], [{ lat: past.lat, lon: past.lon, score: null }], past)?.kind === wrong.kind) past = null;
      setPins();
      renderCard();
    };
    if (!list.some((z) => !z.inshore) || !hotspots.snapSpots) { put(list); return; }
    renderCard();
    snapToReefs(list).then(put);
  }

  /** Water just past the view that scores clearly better (more than CLOSE points) than anything in it. null when there is none, no way
   *  there by water, or the view is already half of Florida. Never looks farther than PAST_NM past the edge. */
  function betterPast(g, b, R, best) {
    if (b.n - b.s > WIDE) return null;
    const W = GRID.width, H = GRID.height, dy = PAST_NM / 60, dx = dy / Math.cos((b.n + b.s) / 2 * Math.PI / 180);
    const x0 = Math.max(0, Math.floor((b.w - dx - GRID.west) / GRID.step)), x1 = Math.min(W - 1, Math.ceil((b.e + dx - GRID.west) / GRID.step));
    const y0 = Math.max(0, Math.floor((GRID.north - b.n - dy) / GRID.step)), y1 = Math.min(H - 1, Math.ceil((GRID.north - b.s + dy) / GRID.step));
    // how far past the edge a cell is, in nm (0 = in the view)
    const out = (lon, lat) => Math.hypot(Math.max(b.w - lon, lon - b.e, 0) / dx, Math.max(b.s - lat, lat - b.n, 0) / dy) * PAST_NM;
    const cand = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, v = g.score[i];
      if (!(v >= MIN_SHOW_MAX) || Math.round(v) - Math.round(best) <= CLOSE || (R && !(R.D[i] < Infinity))) continue;
      const nm = out(lonOf(x), latOf(y));
      if (nm > 0 && nm <= PAST_NM) cand.push({ score: v, lon: lonOf(x), lat: latOf(y), nm });
    }
    if (!cand.length) return null;
    // about equal to the best of it: the one nearest the screen
    const peak = cand.reduce((m, c) => Math.max(m, c.score), 0), top = cand.filter((c) => Math.round(peak) - Math.round(c.score) <= CLOSE).reduce((m, c) => (c.nm < m.nm ? c : m));
    // which way: from the middle of the view
    const brg = bearingDeg({ lat: (b.n + b.s) / 2, lon: (b.w + b.e) / 2 }, top);
    return { ...top, score: Math.round(top.score), dir: ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(brg / 45) % 8] };
  }

  // Say why each spot goes before the next one, and which one has the highest score when that isn't the first.
  function why(list) {
    const best = list.reduce((a, b) => (b.peak > a.peak ? b : a), list[0]), first = list[0];
    list.forEach((z, k) => { 
      const n = list[k + 1], w = n && whyFirst({ ...z, score: z.peak }, { ...n, score: n.peak });
      if (w) z.why = w === EVEN ? 'About even with the next one' : `Ahead of the next one: ${w}`;
    });
    if (!first || first.peak === best.peak || !(first.run < Infinity)) return;
    const nm = Math.round(best.run - first.run);
    first.why = `${best.peak - first.peak} point${best.peak - first.peak === 1 ? '' : 's'} under the best, ${nm < Infinity ? `${nm} nm closer` : 'much closer'}`;
    best.why = best.why ? `Highest score. ${best.why}` : 'Highest score';
  }

  /** Too close to the best score in the list to call, and not the best itself. */
  const sameAsTop = (z) => { const best = Math.max(...shown.map((q) => q.peak)); return z.peak < best && best - z.peak <= CLOSE; };

  /** What is at the spot: the reef or wreck, or the inshore habitat (without its depth: the card has the better one). */
  const nameOf = (z) => z.reef || cap((z.label || '').replace(/, ~\d+ ft$/, ''));

  // The refresh button: this view first (instant), then newer satellite data if there is any. New scores
  // come back through hotspots.onChange -> update().
  async function refreshNow() {
    if (refreshing) return;
    refreshing = true; clearTimeout(flashTimer); flash = 'Checking for newer satellite data…';
    pickVisible(true);
    renderCard();
    let res = { how: 'fail', age: '' };
    try { res = (await opts.refreshData?.()) || res; } catch (e) { console.warn('top spots refresh', e); }
    refreshing = false; flash = resultText(res, navigator.onLine !== false);
    renderCard();
    flashTimer = setTimeout(() => { flash = ''; renderCard(); }, 8000);
  }

  function setPins() {
    map.getSource(PTS)?.setData({ type: 'FeatureCollection', features: shown.map((z) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [z.lon, z.lat] }, properties: { n: String(z.n) } })) });
  }

  // Reef fish: put the pin on the reef or wreck that earns the score (the grid cell is ~0.6 nm).
  async function snapToReefs(list) {
    const off = list.filter((z) => !z.inshore);
    let res;
    try { res = await hotspots.snapSpots(off); } catch { return list; }
    let rescored = false;
    off.forEach((z, k) => {
      const p = res[k];
      if (!p) return;
      z.lon = p.lon; z.lat = p.lat; z.reef = p.name || ''; z.label = p.label || '';
      if (p.score && p.score !== z.peak) { z.peak = z.score = p.score; rescored = true; }
    });
    if (rescored) {
      // the reef's own number can change the order: best score first again, behind the inshore spots
      off.forEach((z) => { delete z.why; });
      off.sort(byCloseCall(Math.max(...off.map((z) => z.peak))));
      why(off);
    }
    return [...list.filter((z) => z.inshore), ...off];
  }

  /** Is all of what's on screen the wrong water for the fish picked? { text, more, kind } or null (js/fish-water.js). With an empty list
   *  it looks at the water in the view instead. One fish only: with several, most water is wrong for one of them. */
  function wrongWater(list) {
    const [id, other] = hotspots.selected, b = listBox;
    if (!id || other || !b || !opts.waterNote || b.n - b.s > WIDE) return null;
    let spots = list.map((z) => ({ lat: z.lat, lon: z.lon, score: z.peak }));
    if (!spots.length) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) spots.push({ lat: b.s + (b.n - b.s) * (i + 0.5) / 6, lon: b.w + (b.e - b.w) * (j + 0.5) / 6 });
    return opts.waterNote(id, spots, { lat: (b.n + b.s) / 2, lon: (b.w + b.e) / 2 });
  }

  // one line only: the wrong water leads, and the better water just past the edge follows it
  const pastHTML = (here) => `<div class="ts-past"><p class="ts-note">${wrong ? `${esc(wrong.text)} ` : ''}Better water just off your screen: <b>${past.score}</b>, about ${Math.max(1, Math.round(past.nm))} nm ${past.dir}. ${here}</p>
    <button type="button" class="ts-refresh ts-go">Show me</button></div>`;

  const wrongHTML = () => `<p class="ts-note ts-wrong">${esc(wrong.text)}</p>`;

  let line = null; // the folded card in one line, for the phone
  function renderCard() {
    drawCard();
    document.dispatchEvent(new CustomEvent('cardline'));
  }
  function drawCard() {
    line = null;
    if (!cardEl) return;
    const active = hotspots.selected.length && hotspots.item.on;
    cardEl.hidden = !active;
    if (!active) return;
    const fishNames = hotspots.selected.map((id) => hotspots.species.find((s) => s.id === id)?.common_name).filter(Boolean);
    const title = fishNames.length === 1 ? fishNames[0] : `${fishNames.length} fish`;
    cardEl.classList.toggle('is-folded', !open);
    cardEl.classList.toggle('is-hidden', hidden && !phone());
    if (hidden && !phone()) {
      cardEl.innerHTML = `<button type="button" class="ts-show" aria-label="Show top spots for ${esc(title)}">★ Top spots</button>`;
      return;
    }
    const busy = finding();
    const season = (z) => { const id = z.fishId || (fishNames.length === 1 ? hotspots.selected[0] : null); return id && !z.inshore && hotspots.seasonOf ? seasonPillHTML(hotspots.seasonOf(id, z.lon, z.lat), hotspots.peakOf ? hotspots.peakOf(id, z.lon, z.lat) : 1) : ''; };
    // the same season badge on every spot is said once, in the title
    // looking off Mississippi to Texas, where there is no list: Florida's spots and badge would only mislead
    const c1 = map.getCenter(), now = viewBoxOf(map), inView = shown.some((z) => z.lon >= now.w && z.lon <= now.e && z.lat >= now.s && z.lat <= now.n);
    const west = inView ? null : hotspots.westNote?.(c1.lng, c1.lat);
    const pills = busy || west ? [] : shown.map(season), same = pills.length && pills.every((p) => p === pills[0]);
    const sub = same && pills[0] ? pills[0] : shown.length && !busy && !west ? `${shown.length} top spot${shown.length === 1 ? '' : 's'}` : 'Top spots';
    const first = west ? null : shown[0];
    const special = opts.specialNote?.(hotspots.selected, first?.lon ?? c1.lng, first?.lat ?? c1.lat) || [];
    line = { title, badge: special.length ? '<i class="hs-season ts-special">Special rules</i>' : same ? pills[0] : '', closed: !!opts.closedNote?.(hotspots.selected, c1.lng, c1.lat),
      text: west ? west.line : busy ? 'Finding spots…' : !first ? 'No spots in view' : `No. 1: ${first.peak}${first.inshore || !(first.run < Infinity) ? '' : ` · ${Math.round(first.run)} nm run`}` };
    let rest = '', h = `<div class="ts-head"><button type="button" class="ts-toggle" aria-expanded="${open}" aria-label="Top spots: ${esc(title)}"><b>${esc(title)}</b>${sub.startsWith('<') ? sub : `<small>${sub}</small>`}</button>
      ${refreshBtnHTML({ cls: 'ts-again', tip: 'Refresh the top spots', busy: refreshing })}
      <button type="button" class="close-btn ts-close" aria-label="Close top spots">✕</button></div>`;
    if (open) {
      const hint = opts.extraHint?.();
      if (hint) h += `<p class="ts-note ts-hint">${esc(hint)}</p>`;
      const c0 = map.getCenter();
      const closed = opts.closedNote?.(hotspots.selected, c0.lng, c0.lat);
      if (closed) h += `<p class="ts-note ts-closed">${esc(closed)}</p>`;
      if (special.length) h += `<p class="ts-note ts-special">${esc(special.join(', '))}: special rules. Check ${esc(west?.agency || 'FWC')} and NOAA before you keep one. Tap a spot to read them.</p>`;
      if (west) h += `<p class="ts-note ts-west">${esc(west.text)}</p>`;
      else if (busy) h += '<p class="ts-note ts-finding" role="status">Finding spots…</p>';
      else if (!shown.length && hint) { /* the zoom-in hint says it all */ }
      else if (!shown.length) {
        const c = map.getCenter();
        const off = hotspots.selected.length === 1 ? hotspots.fishSeasonAt?.(hotspots.selected[0], c.lng, c.lat) : null;
        if (noScores(pickedInlet()) && inGulfStates(c.lng)) h += `<p class="ts-note">${esc(noScores(pickedInlet()))}</p>`;
        else if (past && !moved()) h += pastHTML(wrong ? '' : 'Nothing good in view.');
        else if (wrong && !moved() && !(off && off.season < SEASON_GATE)) h += wrongHTML();
        else h += off && off.season < SEASON_GATE
          ? `<p class="ts-note">Not their season here in ${esc(off.monthName)}.${off.best ? ` Best months here: ${esc(off.best)}.` : ''}</p>`
          : `<p class="ts-note">Nothing scores ${minShow}+ in view. Zoom out or pan to see more, or try another fish.</p>`;
      }
      else {
        if (moved()) h += '<button type="button" class="ts-refresh">Refresh for this view</button>';
        // one line for where, one for how far; why the first one is first stays in view, the rest is under "See more"
        const name = (z) => nameOf(z) || (z.inshore ? 'Inshore habitat' : whereOf(z).split(', ')[0]);
        const far = (z) => (z.inshore ? '' : z.reef || z.label ? whereOf(z) : whereOf(z).split(', ').slice(1).join(', '));
        const row = (z) => `<li><button type="button" data-n="${z.n}"><b class="ts-n">${z.n}</b>
          <span class="ts-what">${esc(name(z))}<small>${z.fish && fishNames.length > 1 ? `${esc(z.fish)} · ` : ''}${esc(far(z))}${sameAsTop(z) ? ' · about equal to the best' : ''}</small>${same ? '' : pills[z.n - 1]}${z.n === 1 && z.why ? `<small class="ts-why">${esc(z.why)}</small>` : ''}</span>
          <span class="ts-score">${z.peak}</span></button></li>`;
        // a phone shows the first few, the rest under "See more", so the map stays in sight
        const first = window.innerWidth < 700 ? shown.slice(0, PHONE_LIST) : shown;
        // say so when the best of it isn't much, so a list of low scores doesn't read as a list of hot spots
        const best = Math.max(...shown.map((z) => z.peak));
        // clearly better water just past the edge says more than "nothing very good here", so it takes that line's place
        if (past && !moved()) h += pastHTML(`The best here is ${best}.`);
        else if (wrong && !moved()) h += wrongHTML();
        else if (best < 75) h += `<p class="ts-note ts-slow">${best < 60 ? 'Slow here right now: the best in view is only fair water.' : 'Nothing very good in view right now. These are the best of it.'}</p>`;
        // a higher number further down reads as a mistake: say why it is there
        if (shown.some((z, i) => i && z.peak > shown[i - 1].peak)) h += `<p class="ts-note">Up to ${CLOSE} points apart is a tie: shorter run first.</p>`;
        h += `<ol class="ts-list">${first.map(row).join('')}</ol>`;
        if (first.length < shown.length) rest = `<ol class="ts-list">${shown.slice(first.length).map(row).join('')}</ol>`;
      }
    }
    if ((open && !busy) || flash) h += `<p class="ts-note ts-upd" role="status">${flash ? esc(flash) : stampHTML(pickedAt)}</p>`;
    if (open && !busy) {
      const grad = HEAT_STOPS.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', '), whys = shown.filter((z) => z.why && z.n > 1);
      h += moreHTML('See more', `${rest}${wrong && h.includes(esc(wrong.text)) ? `<p class="ts-note ts-wrong-why">${esc(wrong.more)}</p>` : ''}<div class="ts-legend"><span>${hotspots.minScore ?? 40}</span><i style="background:linear-gradient(90deg, ${grad})"></i><span>${TOP_SCORE}</span></div>
        <div class="ts-legend-cap"><span>Fair</span><span>Good</span><span>Best</span></div>
        <p class="ts-note">No spot scores over ${TOP_SCORE}, because nothing in fishing is a guarantee. ${PRIME} and up is rare: everything we check has to be right at that spot.</p>
        <p class="ts-note ts-key">Striped water = low confidence (thin research or old satellite data there): treat it as a rough guide.</p>
        <p class="ts-note">${moved() ? 'This list is for where the map was.' : `Best spots for this view. Scores within ${CLOSE} points are about equal, so the shorter run goes first.`} Tap one to go there.</p>
        ${whys.length ? `<ul class="ts-whys">${whys.map((z) => `<li><b>${z.n}.</b> ${esc(z.why)}</li>`).join('')}</ul>` : ''}`, { open: moreOpen, cls: 'ts-more' });
    }
    if (open && opts.clearFish) h += `<button type="button" class="dp-link ts-clear">Take ${esc(fishNames.length === 1 ? title.toLowerCase() : 'these fish')} off the map</button>`;
    cardEl.innerHTML = h;
  }

  // You opened the list: tell the card rules (js/cards.js) so cards that would cover it fold away
  const announceOpen = () => document.dispatchEvent(new CustomEvent('cardopen', { detail: { id: 'top-card' } }));

  cardEl?.addEventListener('toggle', (e) => { if (e.target.matches('.ts-more')) moreOpen = e.target.open; }, true); // stays open through a redraw
  cardEl?.addEventListener('click', (e) => {
    if (e.target.closest('.ts-close')) { if (phone()) { open = false; renderCard(); } else setHidden(true); return; }
    if (e.target.closest('.ts-show')) { open = true; setHidden(false); announceOpen(); return; }
    if (e.target.closest('.ts-toggle')) { open = !open; renderCard(); if (open) announceOpen(); return; }
    if (e.target.closest('.ts-clear')) { opts.clearFish(); return; }
    if (e.target.closest('.ts-again')) { refreshNow(); return; }
    if (e.target.closest('.ts-go')) {
      const p = past;
      if (!p) return;
      map.stop(); flying = true;
      map.once('moveend', () => { flying = false; pickVisible(true); }); // a fresh list with that water on screen
      map.easeTo({ center: [p.lon, p.lat], duration: 1200 });
      return;
    }
    if (e.target.closest('.ts-refresh')) { pickVisible(true); return; }
    const b = e.target.closest('button[data-n]');
    if (!b) return;
    const n = Number(b.dataset.n);
    const z = shown.find((s) => s.n === n);
    if (!z) return;
    map.stop();
    flying = away = true;
    // before flyTo: with animations off on the device, the move is over before flyTo returns
    map.once('moveend', () => { flying = false; seenBox = viewBoxOf(map); renderCard(); onPick?.(z.lon, z.lat, nameOf(z)); });
    map.flyTo({ center: [z.lon, z.lat], zoom: Math.max(map.getZoom(), z.inshore || z.label ? 12.5 : 9.5), duration: 1200 });
  });

  // new scores: a different fish pick makes a fresh list for the view on screen; new satellite data for the
  // same fish re-scores the same view (the list's place on the map stays where it was)
  function update() {
    pickVisible(fishKey() !== listKey);
  }

  const start = () => { ensureLayers(); update(); loadRuns(); };
  whenReady(map, start);
  hotspots.onChange(update);
  // panning: nothing listed yet -> list this view; otherwise keep the list and offer the refresh button
  map.on('moveend', () => {
    if (!hotspots.selected.length || flying) return;
    if (!shown.length) pickVisible(true); else renderCard();
  });
  // inshore spots arrive when zoomed into a bay: they belong to the view on screen
  // (after a tap on a spot the map is somewhere else on purpose, so the list stays as it was)
  opts.onExtraChange?.(() => {
    if (flying || !hotspots.scoreGrid() || (shown.length && (away || moved()))) renderCard();
    else pickVisible(true);
  });

  return {
    update, startChanged: loadRuns, listThisView: () => pickVisible(true), show: () => { open = true; setHidden(false); }, hide: () => setHidden(true), get spots() { return shown; },
    // fold to the title line or open the list again, without closing the card (used by js/cards.js)
    get isOpen() { return !!cardEl && !cardEl.hidden && open && (!hidden || phone()); },
    get line() { return line; },
    setOpen(v) { if (open !== !!v) { open = !!v; renderCard(); } },
  };
}

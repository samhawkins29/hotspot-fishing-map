// Top spots: when a fish is picked, outline the best-scoring zones and list the
// top few on screen so you don't have to tap around to find them.
//
// const top = initTopSpots(map, { hotspots, cardEl, onPick(lon, lat), beforeLayerId });
import { GRID } from './hotspot-engine.js';
import { HEAT_STOPS } from './hotspots.js';
import { INLETS } from './inlets.js';
import { distanceNM, bearingDeg, viewBoxOf, viewMoved } from './geo.js';

const OUTLINE = 'topspots-outline';
const PTS = 'topspots-pts';
const MAX_LIST = 5;
const MIN_CELLS = 1;          // a single reef or wreck can be a top spot for bottom fish
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lonOf = (x) => GRID.west + x * GRID.step;
const latOf = (y) => GRID.north - y * GRID.step;

/** Connected zones of top-tier cells. Threshold adapts to the scene: the top 10% of
 *  scored water, never below 75/100. Returns zones sorted best first. */
export function findZones(score, names, best) {
  const W = GRID.width, H = GRID.height, N = W * H;
  const hist = new Uint32Array(101);
  let n = 0;
  for (let i = 0; i < N; i++) if (score[i] > 0) { hist[Math.min(100, Math.round(score[i]))]++; n++; }
  if (!n) return { zones: [], mask: null, thr: 0 };
  let acc = 0, p90 = 100;
  for (let s = 100; s >= 0; s--) { acc += hist[s]; if (acc >= n * 0.1) { p90 = s; break; } }
  const thr = Math.max(70, Math.min(p90, 80)); // top 10% of scored water, kept between 70 and 80 so every coast gets spots
  const label = new Int32Array(N).fill(-1);
  const zones = [];
  const stack = [];
  for (let i = 0; i < N; i++) {
    if (label[i] !== -1 || !(score[i] >= thr)) continue;
    const id = zones.length;
    let cells = 0, peak = 0, peakI = i, sum = 0;
    label[i] = id; stack.push(i);
    while (stack.length) {
      const j = stack.pop();
      cells++; sum += score[j];
      if (score[j] > peak) { peak = score[j]; peakI = j; }
      const x = j % W, y = (j / W) | 0;
      // 8-neighbour so diagonal cells (and reefs a cell apart on the diagonal) join one zone
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) visit(yy * W + xx);
      }
    }
    zones.push({ id, cells, peak: Math.round(peak), mean: sum / cells, lon: lonOf(peakI % W), lat: latOf((peakI / W) | 0),
      fish: names && best ? names[best[peakI]] : null });
  }
  function visit(k) { if (label[k] === -1 && score[k] >= thr) { label[k] = zones.length; stack.push(k); } }
  const keep = new Set(zones.filter((z) => z.cells >= MIN_CELLS).map((z) => z.id));
  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (label[i] >= 0 && keep.has(label[i])) mask[i] = 1;
  const out = zones.filter((z) => keep.has(z.id))
    .sort((a, b) => b.peak - a.peak || b.mean - a.mean || b.cells - a.cells);
  return { zones: out, mask, thr };
}

function nearestInlet(lon, lat) {
  let best = null, bd = Infinity;
  for (const it of INLETS) {
    const d = distanceNM({ lon: it.lon, lat: it.lat }, { lon, lat });
    if (d < bd) { bd = d; best = it; }
  }
  return best ? { name: best.name.replace(/\s*\(.*\)$/, ''), nm: bd, brg: bearingDeg({ lon: best.lon, lat: best.lat }, { lon, lat }) } : null;
}

export function initTopSpots(map, opts) {
  const { hotspots, cardEl, onPick } = opts;
  let shown = [];
  let open = true;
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
  const SEP_NM = 3, PEAK_R = 3, MIN_SHOW_MAX = 55, MIN_SHOW_MIN = 40;
  let minShow = MIN_SHOW_MAX;
  // The list stays put once shown (Samuel, Dec 21): panning doesn't re-rank it. It is picked for `listBox`
  // (the view when it was made); "Refresh for this view" shows once the map has moved well away from
  // `seenBox` (the list's view, or where a tap on a spot flew to). A new fish pick refreshes on its own.
  let listBox = null, seenBox = null, listKey = '', flying = false;
  const fishKey = () => hotspots.selected.slice().sort().join(',');
  const moved = () => !!(shown.length && seenBox && viewMoved(seenBox, viewBoxOf(map)));
  function pickVisible(fresh = false) {
    if (fresh || !listBox) { listBox = viewBoxOf(map); seenBox = listBox; listKey = fishKey(); }
    const g = hotspots.scoreGrid();
    shown = [];
    minShow = MIN_SHOW_MAX;
    if (g) {
      const b = listBox, W = GRID.width, H = GRID.height, sc = g.score;
      const x0 = Math.max(0, Math.floor((b.w - GRID.west) / GRID.step)), x1 = Math.min(W - 1, Math.ceil((b.e - GRID.west) / GRID.step));
      const y0 = Math.max(0, Math.floor((GRID.north - b.n) / GRID.step)), y1 = Math.min(H - 1, Math.ceil((GRID.north - b.s) / GRID.step));
      let best = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (sc[y * W + x] > best) best = sc[y * W + x];
      minShow = Math.min(MIN_SHOW_MAX, Math.max(MIN_SHOW_MIN, Math.round(0.9 * best)));
      const cand = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const v = sc[y * W + x];
        if (!(v >= minShow)) continue;
        let peak = true;
        // compare only with cells inside the view, so a tied stretch of good water that
        // runs past the edge of the screen still gets a spot
        for (let dy = -PEAK_R; dy <= PEAK_R && peak; dy++) for (let dx = -PEAK_R; dx <= PEAK_R; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < x0 || yy < y0 || xx > x1 || yy > y1 || (!dx && !dy)) continue;
          const u = sc[yy * W + xx];
          if (u > v || (u === v && (dy < 0 || (dy === 0 && dx < 0)))) { peak = false; break; }
        }
        if (peak) cand.push([v, x, y]);
      }
      cand.sort((a, c) => c[0] - a[0]);
      for (const [v, x, y] of cand) {
        const lon = lonOf(x), lat = latOf(y);
        if (shown.some((z) => distanceNM({ lon, lat }, z) < SEP_NM)) continue;
        shown.push({ lon, lat, peak: Math.round(v), fish: g.names[g.best[y * W + x]] });
        if (shown.length >= MAX_LIST) break;
      }
    }
    // zoomed in on a bay or river: the detailed inshore spots come first
    const bb = listBox;
    const extra = (opts.extraSpots?.() || []).filter((z) => z.lon >= bb.w && z.lon <= bb.e && z.lat >= bb.s && z.lat <= bb.n);
    if (extra.length) shown = [...extra, ...shown].slice(0, MAX_LIST);
    shown = shown.map((z, k) => ({ ...z, n: k + 1, from: nearestInlet(z.lon, z.lat) }));
    map.getSource(PTS)?.setData({ type: 'FeatureCollection', features: shown.map((z) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [z.lon, z.lat] }, properties: { n: String(z.n) } })) });
    renderCard();
  }

  function renderCard() {
    if (!cardEl) return;
    const active = hotspots.selected.length && hotspots.item.on;
    cardEl.hidden = !active;
    if (!active) return;
    const fishNames = hotspots.selected.map((id) => hotspots.species.find((s) => s.id === id)?.common_name).filter(Boolean);
    const title = fishNames.length === 1 ? fishNames[0] : `${fishNames.length} fish`;
    cardEl.classList.toggle('is-hidden', hidden);
    if (hidden) {
      cardEl.innerHTML = `<button type="button" class="ts-show" aria-label="Show top spots for ${esc(title)}">★ Top spots</button>`;
      return;
    }
    const grad = HEAT_STOPS.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ');
    let h = `<div class="ts-head"><button type="button" class="ts-toggle" aria-expanded="${open}">★ Top spots: ${esc(title)}</button>
      <button type="button" class="close-btn ts-close" aria-label="Close top spots">✕</button></div>
      <div class="ts-legend"><span>${hotspots.minScore ?? 40}</span><i style="background:linear-gradient(90deg, ${grad})"></i><span>100</span></div>
      <div class="ts-legend-cap"><span>Fair</span><span>Good</span><span>Best</span></div>`;
    if (open) {
      h += '<p class="ts-note ts-key">Striped water = low confidence (thin research or old satellite data there): treat it as a rough guide.</p>';
      const hint = opts.extraHint?.();
      if (hint) h += `<p class="ts-note ts-hint">${esc(hint)}</p>`;
      const c0 = map.getCenter();
      const closed = opts.closedNote?.(hotspots.selected, c0.lng, c0.lat);
      if (closed) h += `<p class="ts-note ts-closed">${esc(closed)}</p>`;
      if (!shown.length && hint) { /* the zoom-in hint says it all */ }
      else if (!shown.length) {
        const c = map.getCenter();
        const off = hotspots.selected.length === 1 ? hotspots.fishSeasonAt?.(hotspots.selected[0], c.lng, c.lat) : null;
        h += off && off.season < 0.5
          ? `<p class="ts-note">Not their season here in ${esc(off.monthName)}.${off.best ? ` Best months here: ${esc(off.best)}.` : ''}</p>`
          : `<p class="ts-note">Nothing scores ${minShow}+ in view. Zoom out or pan to see more.</p>`;
      }
      else {
        if (moved()) h += '<button type="button" class="ts-refresh">Refresh for this view</button>';
        h += '<ol class="ts-list">' + shown.map((z) => `<li><button type="button" data-n="${z.n}"><b class="ts-n">${z.n}</b>
          <span>${z.peak}/100${z.fish && fishNames.length > 1 ? ` · ${esc(z.fish)}` : ''}<small>${z.inshore ? esc(z.label || 'inshore habitat') : z.from ? `${Math.round(z.from.nm)} nm ${String(Math.round(z.from.brg) % 360).padStart(3, '0')}°T from ${esc(z.from.name)}` : ''}</small></span></button></li>`).join('') + '</ol>';
        h += moved() ? '<p class="ts-note">This list is for where the map was. Tap a spot to go there.</p>'
          : '<p class="ts-note">Best spots for this view. Tap one to go there.</p>';
      }
    }
    cardEl.innerHTML = h;
  }

  // You opened the list: tell the card rules (js/cards.js) so cards that would cover it fold away
  const announceOpen = () => document.dispatchEvent(new CustomEvent('cardopen', { detail: { id: 'top-card' } }));

  cardEl?.addEventListener('click', (e) => {
    if (e.target.closest('.ts-close')) { setHidden(true); return; }
    if (e.target.closest('.ts-show')) { open = true; setHidden(false); announceOpen(); return; }
    if (e.target.closest('.ts-toggle')) { open = !open; renderCard(); if (open) announceOpen(); return; }
    if (e.target.closest('.ts-refresh')) { pickVisible(true); return; }
    const b = e.target.closest('button[data-n]');
    if (!b) return;
    const z = shown.find((s) => s.n === Number(b.dataset.n));
    if (!z) return;
    map.flyTo({ center: [z.lon, z.lat], zoom: Math.max(map.getZoom(), z.inshore ? 12.5 : 9.5), duration: 1200 });
    flying = true;
    map.once('moveend', () => { flying = false; seenBox = viewBoxOf(map); renderCard(); onPick?.(z.lon, z.lat); });
  });

  // Keep the stack readable: heat map under the breaks and route, top-spot marks on top.
  function order() {
    const ids = map.getStyle().layers.map((l) => l.id);
    const under = ['breaks-casing', 'route-casing'].map((id) => ids.indexOf(id)).filter((i) => i >= 0);
    if (map.getLayer('hotspots') && under.length) {
      const lowest = ids[Math.min(...under)];
      if (ids.indexOf('hotspots') > ids.indexOf(lowest)) map.moveLayer('hotspots', lowest);
    }
    const top = undefined; // above everything, so reef dots never hide the numbers
    for (const id of [OUTLINE, PTS, PTS + '-num']) if (map.getLayer(id)) map.moveLayer(id, top);
  }

  // new scores: a different fish pick makes a fresh list for the view on screen; new satellite data for the
  // same fish re-scores the same view (the list's place on the map stays where it was)
  function update() {
    pickVisible(fishKey() !== listKey);
    order();
  }

  const start = () => { ensureLayers(); update(); };
  if (map.isStyleLoaded()) start(); else map.once('load', start);
  hotspots.onChange(update);
  // panning: nothing listed yet -> list this view; otherwise keep the list and offer the refresh button
  map.on('moveend', () => {
    if (!hotspots.selected.length || flying) return;
    if (!shown.length) pickVisible(true); else renderCard();
  });
  // inshore spots arrive when zoomed into a bay: they belong to the view on screen
  opts.onExtraChange?.(() => { if (hotspots.scoreGrid()) pickVisible(!shown.length || !moved()); else renderCard(); });

  return {
    update, show: () => { open = true; setHidden(false); }, hide: () => setHidden(true), get spots() { return shown; },
    // fold to the title line or open the list again, without closing the card (used by js/cards.js)
    get isOpen() { return !!cardEl && !cardEl.hidden && open && !hidden; },
    setOpen(v) { if (open !== !!v) { open = !!v; renderCard(); } },
  };
}

// Top spots: when a fish is picked, outline the best-scoring zones and list the
// top few on screen so you don't have to tap around to find them.
//
// const top = initTopSpots(map, { hotspots, cardEl, onPick(lon, lat), beforeLayerId });
import { GRID } from './hotspot-engine.js';
import { HEAT_STOPS } from './hotspots.js';
import { INLETS } from './inlets.js';
import { distanceNM, bearingDeg } from './geo.js';

const OUTLINE = 'topspots-outline';
const PTS = 'topspots-pts';
const MAX_LIST = 5;
const MIN_CELLS = 4;          // ignore specks smaller than ~4 cells (~1.5 sq nm)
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
  const thr = Math.max(75, Math.min(p90, 95));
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
      if (x > 0) visit(j - 1); if (x < W - 1) visit(j + 1);
      if (y > 0) visit(j - W); if (y < H - 1) visit(j + W);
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
  let found = { zones: [], mask: null };
  let shown = [];
  let open = true;
  let lastScore = null;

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

  // (top zones are marked with numbered rings; a cell outline looked blocky up close)
  function drawOutline() {}

  function pickVisible() {
    const b = map.getBounds();
    shown = found.zones.filter((z) => b.contains([z.lon, z.lat])).slice(0, MAX_LIST);
    // zoomed in on a bay or river: the detailed inshore spots come first
    const extra = (opts.extraSpots?.() || []).filter((z) => b.contains([z.lon, z.lat]));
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
    const grad = HEAT_STOPS.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ');
    let h = `<button type="button" class="ts-toggle" aria-expanded="${open}">★ Top spots: ${esc(title)}</button>
      <div class="ts-legend"><span>${hotspots.minScore ?? 40}</span><i style="background:linear-gradient(90deg, ${grad})"></i><span>100</span></div>
      <div class="ts-legend-cap"><span>Fair</span><span>Good</span><span>Best</span></div>`;
    if (open) {
      const hint = opts.extraHint?.();
      if (hint) h += `<p class="ts-note ts-hint">${esc(hint)}</p>`;
      if (!shown.length && hint) { /* the zoom-in hint says it all */ }
      else if (!shown.length) h += `<p class="ts-note">${found.zones.length ? 'No top spots in view. Zoom out to see more.' : 'No top-rated water today. Tap the map for scores.'}</p>`;
      else {
        h += '<ol class="ts-list">' + shown.map((z) => `<li><button type="button" data-n="${z.n}"><b class="ts-n">${z.n}</b>
          <span>${z.peak}/100${z.fish && fishNames.length > 1 ? ` · ${esc(z.fish)}` : ''}<small>${z.inshore ? esc(z.label || 'inshore habitat') : z.from ? `${Math.round(z.from.nm)} nm ${String(Math.round(z.from.brg) % 360).padStart(3, '0')}° from ${esc(z.from.name)}` : ''}</small></span></button></li>`).join('') + '</ol>';
        h += '<p class="ts-note">Numbered rings mark the top-rated water. Tap a spot to go there.</p>';
      }
    }
    cardEl.innerHTML = h;
  }

  cardEl?.addEventListener('click', (e) => {
    if (e.target.closest('.ts-toggle')) { open = !open; renderCard(); return; }
    const b = e.target.closest('button[data-n]');
    if (!b) return;
    const z = shown.find((s) => s.n === Number(b.dataset.n));
    if (!z) return;
    map.flyTo({ center: [z.lon, z.lat], zoom: Math.max(map.getZoom(), z.inshore ? 12.5 : 9.5), duration: 1200 });
    map.once('moveend', () => onPick?.(z.lon, z.lat));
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

  function update() {
    const g = hotspots.scoreGrid();
    if (!g) {
      found = { zones: [], mask: null }; lastScore = null;
      drawOutline(); map.getSource(PTS)?.setData({ type: 'FeatureCollection', features: [] });
      shown = []; renderCard();
      return;
    }
    if (g.score !== lastScore) { lastScore = g.score; found = findZones(g.score, g.names, g.best); drawOutline(); }
    pickVisible();
    order();
  }

  const start = () => { ensureLayers(); update(); };
  if (map.isStyleLoaded()) start(); else map.once('load', start);
  hotspots.onChange(update);
  map.on('moveend', () => { if (found.zones.length || shown.length) pickVisible(); });
  opts.onExtraChange?.(() => { if (hotspots.scoreGrid()) pickVisible(); else renderCard(); });

  return { update, get spots() { return shown; } };
}

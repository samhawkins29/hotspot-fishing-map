// Trolling route ("wahoo line"): an automatic trolling line through the best hot
// spots and temperature breaks in the area on screen. It starts at the end nearest
// your inlet (or your position); the run out to it is drawn dashed and is not part
// of the GPX. Stops, S-turns and legs stay at or past the target fish's depth floor
// (100 ft for wahoo) and within a max distance of the nearest inlet (60 nm default).
// Redrawn as you pan and zoom. Fishing aid only. Not for navigation.
//
// const route = initRoute(map, { getHotspots, breaks, getMyPosition, getSST, depthAt, beforeLayerId });
//   route.item          panel row (toggle + opacity)
//   route.renderCard(el)
//   route.schedule()    replan soon (call when inputs change)
import { planRoute, makeWaterGraph, distNm, bearing } from './route-plan.js';
import { INLETS, DEFAULT_INLET } from './inlets.js';

const SRC = 'route';
const STORE = 'hotspot.route.v2';
const LENGTHS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100]; // trolling-line length, 0 = fit the view
// Max distance from the nearest inlet. 0 = auto: 60 nm, stretching to 100 nm only when nothing good is closer.
const REACH = [0, 20, 30, 40, 50, 60, 80, 100, 150];
const AUTO_REACH = 60, AUTO_REACH_MAX = 100;
const DEFAULT_FLOOR_FT = 100; // wahoo, when no fish is picked
// S-turns: about 20° each side of the edge's direction (wahoo crews' gentle swing), weaving
// 0.5 nm either side of it (inside the "couple of miles" NE Florida crews stay within).
// Leg length follows from those two: 1 nm across / tan(20°) = about 2.75 nm along per zig.
const S_SWING_NM = 0.5, S_HEADING_DEG = 20;
const S_ZIG_NM = (2 * S_SWING_NM) / Math.tan(S_HEADING_DEG * Math.PI / 180);
function sTurnCfg(sepNm) {
  const zigs = clamp(Math.round((sepNm * 0.8) / S_ZIG_NM), 1, 4);
  return { lengthNm: zigs * S_ZIG_NM, swingNm: S_SWING_NM, zigs };
}
const MIN_WATER_FT = 12;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brg3 = (b) => `${String(Math.round(b) % 360).padStart(3, '0')}°T`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function initRoute(map, opts) {
  const { getHotspots = () => null, breaks = null, getMyPosition = () => null, getSST = async () => null, depthAt } = opts;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })();
  const s = {
    on: saved.on ?? true, opacity: saved.opacity ?? 1,
    start: saved.start || 'auto',     // 'auto' | 'gps' | inlet id
    reach: saved.reach ?? 0,          // index into REACH
    len: saved.len ?? 0,              // index into LENGTHS
    sturns: saved.sturns ?? false,
    open: false,
  };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ on: s.on, opacity: s.opacity, start: s.start, reach: s.reach, len: s.len, sturns: s.sturns })); } catch { /* full */ } };
  let plan = null, lastInfo = null, sst = null, cardEl = null, timer = null, lastGpsPlan = null, note = '';

  const deeper = (ft) => (lon, lat) => { const d = depthAt(lon, lat); return d != null && d >= ft; };
  const isWater = deeper(MIN_WATER_FT);
  const graphs = new Map(); // water graph per depth floor
  // Waypoints must be at or past the floor. The runs between them may dip up to 10% shallower
  // (90 ft for wahoo) for a moment: good spots sit right on the drop, and a straight run between
  // two of them along a 100 ft edge always grazes a little shallower water.
  const LEG_DIP = 0.9;
  const legDeeper = (ft) => deeper(ft > MIN_WATER_FT ? Math.round(ft * LEG_DIP) : ft);
  const graphFor = (ft) => { if (!graphs.has(ft)) graphs.set(ft, makeWaterGraph(deeper(ft), ft > MIN_WATER_FT ? 0 : 0.8, legDeeper(ft))); return graphs.get(ft); };

  /** Base depth floor: the shallowest floor among the picked trolled fish (each fish's stops,
   *  S-turns and the legs between its stops keep its own floor). Wahoo's 100 ft when none is picked
   *  or the hot spots are off. */
  /** The route is only for trolled fish: hidden when every picked fish is a bottom, reef or inshore fish. */
  function trolled() {
    const hs = getHotspots();
    const picked = hs?.scoreGrid?.() ? (hs.selected || []) : [];
    if (!picked.length || !hs.isTrolled) return { ok: true, ids: picked };
    const ids = picked.filter((id) => hs.isTrolled(id));
    return { ok: ids.length > 0, ids };
  }
  let hiddenForFish = false;
  function lineFloor() {
    const hs = getHotspots();
    const picked = trolled().ids.map((id) => ({ id, ft: hs.depthMin?.(id) })).filter((x) => typeof x.ft === 'number');
    if (!picked.length) return { ft: hs?.depthMin?.('wahoo') ?? DEFAULT_FLOOR_FT, who: 'wahoo' };
    const m = picked.reduce((a, b) => (b.ft < a.ft ? b : a));
    const label = picked.map((x) => `${hs.speciesName?.(x.id) || x.id} ${Math.max(MIN_WATER_FT, x.ft)} ft+`).join(', ');
    return { ft: Math.max(MIN_WATER_FT, m.ft), who: hs.speciesName?.(m.id) || m.id, label };
  }
  const inletNm = (p) => INLETS.reduce((m, i) => Math.min(m, distNm(p, i)), Infinity);

  // ---------- layers ----------
  function ensureLayers() {
    if (map.getSource(SRC)) return;
    map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const before = opts.beforeLayerId && map.getLayer(opts.beforeLayerId) ? opts.beforeLayerId : undefined;
    const isLine = ['==', ['geometry-type'], 'LineString'];
    map.addLayer({ id: 'route-runin', type: 'line', source: SRC, filter: ['all', isLine, ['==', ['get', 'role'], 'runin']],
      layout: { 'line-cap': 'round' }, paint: { 'line-color': '#00222b', 'line-width': 2.5, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } }, before);
    map.addLayer({ id: 'route-casing', type: 'line', source: SRC, filter: ['all', isLine, ['==', ['get', 'role'], 'path']],
      layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#00222b', 'line-width': 8, 'line-opacity': 0.8 } }, before);
    map.addLayer({ id: 'route-line', type: 'line', source: SRC, filter: ['all', isLine, ['==', ['get', 'role'], 'path']],
      layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#00e5ff', 'line-width': 4 } }, before);
    map.addLayer({ id: 'route-leg-label', type: 'symbol', source: SRC, filter: ['all', isLine, ['==', ['get', 'role'], 'leg']],
      layout: { 'symbol-placement': 'line-center', 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 14,
        'text-allow-overlap': false, 'text-max-angle': 60, 'text-keep-upright': true },
      paint: { 'text-color': '#000', 'text-halo-color': '#bff7ff', 'text-halo-width': 2.5 } }, before);
    map.addLayer({ id: 'route-pts', type: 'circle', source: SRC, filter: ['all', ['==', ['geometry-type'], 'Point'], ['has', 'tag']],
      paint: { 'circle-radius': 12, 'circle-color': ['match', ['get', 'kind'], 'start', '#0b3d5c', 'end', '#0b3d5c', '#00e5ff'],
        'circle-stroke-color': '#00222b', 'circle-stroke-width': 2.5 } }, before);
    map.addLayer({ id: 'route-s-pts', type: 'circle', source: SRC, filter: ['all', ['==', ['geometry-type'], 'Point'], ['!', ['has', 'tag']]],
      minzoom: 8.5, paint: { 'circle-radius': 4, 'circle-color': '#00e5ff', 'circle-stroke-color': '#00222b', 'circle-stroke-width': 1.5 } }, before);
    map.addLayer({ id: 'route-pt-label', type: 'symbol', source: SRC, filter: ['all', ['==', ['geometry-type'], 'Point'], ['has', 'tag']],
      layout: { 'text-field': ['get', 'tag'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-allow-overlap': true, 'text-ignore-placement': true },
      paint: { 'text-color': ['match', ['get', 'kind'], 'start', '#fff', 'end', '#fff', '#00222b'] } }, before);
    apply();
  }
  const PARTS = [['route-runin', 'line-opacity', 0.8], ['route-casing', 'line-opacity', 0.8], ['route-line', 'line-opacity', 1], ['route-leg-label', 'text-opacity', 1],
    ['route-pts', 'circle-opacity', 1], ['route-s-pts', 'circle-opacity', 1], ['route-pt-label', 'text-opacity', 1]];
  function apply() {
    for (const [id, prop, f] of PARTS) {
      if (!map.getLayer(id)) continue;
      map.setLayoutProperty(id, 'visibility', s.on && !hiddenForFish ? 'visible' : 'none');
      map.setPaintProperty(id, prop, s.opacity * f);
    }
    if (cardEl) cardEl.hidden = !s.on || hiddenForFish;
  }

  // ---------- inputs ----------
  function viewBox() {
    const b = map.getBounds();
    const w = b.getWest(), e = b.getEast(), so = b.getSouth(), n = b.getNorth();
    const px = (e - w) * 0.04, py = (n - so) * 0.04; // stay off the very edge
    return { w: w + px, e: e - px, s: so + py, n: n - py };
  }
  const inBox = (p, bx) => p.lon >= bx.w && p.lon <= bx.e && p.lat >= bx.s && p.lat <= bx.n;

  function hotspotCandidates(bx, sepNm) {
    const hs = getHotspots()?.scoreGrid?.();
    if (!hs) return [];
    const { grid: G, score, best, names, ids } = hs;
    const hsApi = getHotspots();
    const minS = Math.max(hs.minScore || 40, 55);
    const blk = Math.max(2, Math.round((sepNm / 2) / 60 / G.step)); // block size in cells
    const x0 = clamp(Math.floor((bx.w - G.west) / G.step), 0, G.width - 1), x1 = clamp(Math.ceil((bx.e - G.west) / G.step), 0, G.width - 1);
    const y0 = clamp(Math.floor((G.north - bx.n) / G.step), 0, G.height - 1), y1 = clamp(Math.ceil((G.north - bx.s) / G.step), 0, G.height - 1);
    const out = [];
    for (let by = y0; by <= y1; by += blk) {
      for (let bxx = x0; bxx <= x1; bxx += blk) {
        let bi = -1, bs = 0;
        for (let y = by; y < Math.min(by + blk, y1 + 1); y++) {
          const o = y * G.width;
          for (let x = bxx; x < Math.min(bxx + blk, x1 + 1); x++) if (score[o + x] > bs) { bs = score[o + x]; bi = o + x; }
        }
        if (bi < 0 || bs < minS) continue;
        if (best && ids && best[bi] !== 255 && hsApi.isTrolled && !hsApi.isTrolled(ids[best[bi]])) continue;
        const lon = G.west + (bi % G.width) * G.step, lat = G.north - Math.floor(bi / G.width) * G.step;
        const who = best && best[bi] !== 255 ? names[best[bi]] : '';
        const floor = best && best[bi] !== 255 && ids ? hsApi.depthMin?.(ids[best[bi]]) : null;
        out.push({ lon, lat, value: bs / 100, kind: 'hotspot', floor, label: `Hot spot ${bs}/100${who ? ` (${who})` : ''}` });
      }
    }
    return out;
  }
  function hsAt(hs, lon, lat) {
    if (!hs) return 0;
    const G = hs.grid;
    const x = Math.round((lon - G.west) / G.step), y = Math.round((G.north - lat) / G.step);
    if (x < 0 || y < 0 || x >= G.width || y >= G.height) return 0;
    return hs.score[y * G.width + x] || 0;
  }
  function breakCandidates(bx, sepNm) {
    if (!breaks) return [];
    const hs = getHotspots()?.scoreGrid?.();
    const stepNm = Math.max(1, sepNm / 2);
    const out = [];
    for (const f of breaks.features) {
      const p = f.properties, c = f.geometry.coordinates;
      let acc = stepNm; // so the first in-view vertex is sampled
      for (let i = 1; i < c.length; i++) {
        const a = { lon: c[i - 1][0], lat: c[i - 1][1] }, b = { lon: c[i][0], lat: c[i][1] };
        acc += distNm(a, b);
        if (acc < stepNm || !inBox(b, bx)) continue;
        acc = 0;
        const v = clamp(0.45 + 0.08 * (p.dT - 3), 0.45, 0.75) + (p.key ? 0.25 : 0) + 0.3 * hsAt(hs, b.lon, b.lat) / 100;
        out.push({ lon: b.lon, lat: b.lat, value: Math.min(1.3, v), kind: 'break', axis: bearing(a, b),
          label: p.key ? `77°F break (${p.dT}°F change)` : `${p.t}°F break (${p.dT}°F change)` });
      }
    }
    return out;
  }
  function axisAt(lon, lat) {
    // direction of the isotherm (perpendicular to the temperature gradient)
    const g = sst;
    if (!g) return null;
    const dLon = (g.east - g.west) / (g.width - 1), dLat = (g.north - g.south) / (g.height - 1);
    const x = Math.round((lon - g.west) / dLon), y = Math.round((g.north - lat) / dLat);
    const v = (xx, yy) => (xx < 0 || yy < 0 || xx >= g.width || yy >= g.height ? NaN : g.data[yy * g.width + xx]);
    const gx = (v(x + 2, y) - v(x - 2, y)) / (4 * dLon * 60 * Math.cos(lat * Math.PI / 180));
    const gy = (v(x, y - 2) - v(x, y + 2)) / (4 * dLat * 60);
    if (!Number.isFinite(gx) || !Number.isFinite(gy) || Math.hypot(gx, gy) < 0.05) return null;
    return (Math.atan2(gx, gy) * 180 / Math.PI + 90 + 360) % 360;
  }

  function pickStart(bx) {
    const me = getMyPosition();
    if (s.start === 'gps' && me) return { lon: me.lon, lat: me.lat, name: 'My position' };
    const fixed = INLETS.find((i) => i.id === s.start);
    if (fixed) return fixed;
    if (me && inBox(me, bx)) return { lon: me.lon, lat: me.lat, name: 'My position' };
    const home = INLETS.find((i) => i.id === DEFAULT_INLET);
    if (home && inBox(home, bx)) return home;
    const c = { lon: (bx.w + bx.e) / 2, lat: (bx.s + bx.n) / 2 };
    return [...INLETS].sort((a, b) => distNm(c, a) - distNm(c, b))[0];
  }

  // ---------- planning ----------
  async function replan() {
    timer = null;
    if (!s.on) return;
    ensureLayers();
    if (depthAt(-81.0, 30.3) == null) { note = 'Loading depth data…'; renderCard(); schedule(1500); return; }
    const tr = trolled();
    if (hiddenForFish !== !tr.ok) { hiddenForFish = !tr.ok; apply(); }
    if (hiddenForFish) { plan = null; draw(); renderCard(); return; }
    if (s.sturns && !sst) { try { sst = await getSST(); } catch { sst = null; } }
    const bx = viewBox();
    const diag = distNm({ lon: bx.w, lat: bx.s }, { lon: bx.e, lat: bx.n });
    const budget = LENGTHS[s.len] || Infinity;
    const maxStops = clamp(Math.round(3 + diag / 50), 3, 10);
    const sepNm = clamp(diag / 14, 1, 20);
    const floor = lineFloor();
    const isDeep = deeper(floor.ft);
    const all = [...hotspotCandidates(bx, sepNm), ...breakCandidates(bx, sepNm)]
      .filter((c) => isDeep(c.lon, c.lat) && (!(c.floor > floor.ft) || deeper(c.floor)(c.lon, c.lat)));
    for (const c of all) c.port = inletNm(c);
    // stay close to port: prefer the nearest good water, stretch only if nothing is closer
    let reach = REACH[s.reach] || AUTO_REACH;
    let cands = all.filter((c) => c.port <= reach);
    if (!REACH[s.reach] && cands.length < 2) { reach = AUTO_REACH_MAX; cands = all.filter((c) => c.port <= reach); }
    cands = cands.map((c) => ({ ...c, value: c.value * (1 - 0.35 * (c.port / reach)) }));
    const start = pickStart(bx);
    const hsOn = !!getHotspots()?.scoreGrid?.();
    lastInfo = { floor, reach, candidates: cands.length };
    if (!cands.length) {
      plan = null; draw();
      note = all.length ? `No good water within ${reach} nm of an inlet in view. Raise "Max from port" or move the map.`
        : hsOn ? `No hot spots or breaks in ${floor.ft} ft+ water in view. Zoom out or move the map.`
          : `No temperature breaks in ${floor.ft} ft+ water in view. Pick a fish under Layers to add its hot spots, or zoom out.`;
      renderCard();
      return;
    }
    plan = planRoute({
      origin: start, candidates: cands, maxStops, maxNm: budget, minSepNm: sepNm,
      isWater, graph: graphFor(MIN_WATER_FT), isDeep, graphDeep: graphFor(floor.ft),
      deepFor: (c) => (c.floor > floor.ft ? deeper(c.floor) : isDeep),
      lineFloorFt: floor.ft, deepFloor: (ft) => ({ pred: legDeeper(ft), graph: graphFor(ft) }),
      isDeepLeg: legDeeper(floor.ft), legFor: (c) => legDeeper(Math.max(floor.ft, c.floor || 0)),
      sTurns: s.sturns ? sTurnCfg(sepNm) : null, axisAt,
    });
    if (start.name === 'My position') { const me = getMyPosition(); lastGpsPlan = me ? { ...me } : null; }
    note = plan.stops ? '' : 'Line length is too short for any stop. Slide it longer.';
    if (!hsOn && plan.stops) note = 'Using temperature breaks. Pick a fish under Layers to add its hot spots.';
    draw();
    renderCard();
  }
  function schedule(ms = 450) { clearTimeout(timer); timer = setTimeout(replan, ms); }

  function draw() {
    const src = map.getSource(SRC);
    if (!src) return;
    if (!plan) { src.setData({ type: 'FeatureCollection', features: [] }); return; }
    const feats = [];
    const line = plan.points.map((p) => [p.lon, p.lat]);
    feats.push({ type: 'Feature', properties: { role: 'path' }, geometry: { type: 'LineString', coordinates: line } });
    const r = plan.runIn;
    if (r?.path) {
      feats.push({ type: 'Feature', properties: { role: 'runin' }, geometry: { type: 'LineString', coordinates: r.path.map((p) => [p.lon, p.lat]) } });
      feats.push({ type: 'Feature', properties: { role: 'leg', label: `Run out ${r.nm.toFixed(1)} nm  ${brg3(r.brg)}` },
        geometry: { type: 'LineString', coordinates: r.path.map((p) => [p.lon, p.lat]) } });
    }
    for (const l of plan.legs) {
      if (!l.path || l.path.length < 2 || l.kind === 'sturns') continue;
      feats.push({ type: 'Feature', properties: { role: 'leg', label: `${l.nm.toFixed(1)} nm  ${brg3(l.brg)}` },
        geometry: { type: 'LineString', coordinates: l.path.map((p) => [p.lon, p.lat]) } });
    }
    for (const p of plan.points) {
      const tag = (p.kind === 's' && !p.name.endsWith('A')) || p.kind === 'turn' ? undefined : String(p.stop);
      feats.push({ type: 'Feature', properties: { kind: p.kind, ...(tag ? { tag } : {}) }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } });
    }
    src.setData({ type: 'FeatureCollection', features: feats });
  }

  // ---------- GPX ----------
  function gpxText() {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const x = (v) => esc(v);
    const pts = plan.points.map((p) => `  <rtept lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><name>${x(p.name)}</name>${p.desc ? `<desc>${x(p.desc)}</desc>` : ''}<sym>${p.kind === 'hotspot' || p.kind === 'break' || (p.kind === 's' && p.name.endsWith('A')) ? 'Fishing Area' : 'Waypoint'}</sym></rtept>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Hotspot Fishing Map" xmlns="http://www.topografix.com/GPX/1/1">
 <metadata><name>Hotspot route ${day}</name><desc>Fishing aid only. Not for navigation. Check the chart for shoals, traffic and closed areas before running this route on autopilot.</desc><time>${now.toISOString()}</time></metadata>
 <rte>
  <name>HOTSPOT ${day.slice(5)}</name>
  <desc>Trolling line, ${plan.stops} stops, ${plan.totalNm.toFixed(1)} nm${s.sturns ? ', with S-turns' : ''}, ${lastInfo ? x(lastInfo.floor.label || `${lastInfo.floor.ft} ft+ water`) : ''}.${plan.runIn && Number.isFinite(plan.runIn.nm) ? ` Run out from ${x(plan.runIn.from)}: ${plan.runIn.nm.toFixed(1)} nm at ${brg3(plan.runIn.brg)} (not in this route).` : ''}</desc>
${pts}
 </rte>
</gpx>
`;
  }
  function gpxFile() {
    const name = `hotspot-route-${new Date().toISOString().slice(0, 10)}.gpx`;
    return new File([gpxText()], name, { type: 'application/gpx+xml' });
  }
  function download() {
    if (!plan) return;
    const f = gpxFile();
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function share() {
    if (!plan) return;
    const f = gpxFile();
    try { await navigator.share({ files: [f], title: 'Fishing route', text: 'GPX route from Hotspot Fishing Map. Fishing aid only. Not for navigation.' }); } catch { /* cancelled */ }
  }
  const canShareFiles = () => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.gpx', { type: 'application/gpx+xml' })] }); } catch { return false; } };

  // ---------- card ----------
  function renderCard(el) {
    if (el) { cardEl = el; el.addEventListener('click', onCardClick); el.addEventListener('change', onCardChange); el.addEventListener('input', onCardInput); }
    if (!cardEl) return;
    cardEl.hidden = !s.on || hiddenForFish;
    const len = LENGTHS[s.len];
    const summary = plan && plan.stops
      ? `<strong>${plan.totalNm.toFixed(1)} nm</strong> line · ${plan.stops} stop${plan.stops === 1 ? '' : 's'}`
      : '<span class="muted">No route</span>';
    const inletOpts = INLETS.map((i) => `<option value="${i.id}"${s.start === i.id ? ' selected' : ''}>${esc(i.name)}</option>`).join('');
    const ri = plan?.runIn;
    const runLi = ri ? `<li class="rt-run"><span>Run out from ${esc(ri.from)} → ${esc(ri.to)}</span><b>${Number.isFinite(ri.nm) ? `${ri.nm.toFixed(1)} nm  ${brg3(ri.brg)}` : 'no water route'}</b></li>` : '';
    const reachV = REACH[s.reach];
    const legs = runLi + (plan ? plan.legs.map((l, i) => (l.kind === 'sturns'
      ? `<li class="rt-s">S-turns at ${esc(l.toTag)}: ${l.nm.toFixed(1)} nm weaving along ${brg3(l.brg)}</li>`
      : `<li><span>${esc(`→ ${l.toTag}: ${l.to}`)}</span><b>${Number.isFinite(l.nm) ? `${l.nm.toFixed(1)} nm  ${brg3(l.brg)}` : 'no water route'}</b></li>`)).join('') : '');
    const many = plan && plan.points.length > 50;
    cardEl.innerHTML = `
      <div class="rt-head">
        <button class="rt-toggle" data-act="toggle" aria-expanded="${s.open}">〰 Route  ${summary}</button>
        <button class="rt-gpx" data-act="gpx" ${plan && plan.stops ? '' : 'disabled'}>⬇ GPX</button>
      </div>
      ${note ? `<p class="rt-note">${esc(note)}</p>` : ''}
      <div class="rt-body" ${s.open ? '' : 'hidden'}>
        ${lastInfo ? `<p class="rt-from">Stays in ${esc(lastInfo.floor.label || `${lastInfo.floor.ft} ft+ water (${lastInfo.floor.who})`)}, within ${lastInfo.reach} nm of an inlet</p>` : ''}
        <label class="rt-row">Run out from
          <select data-k="start"><option value="auto"${s.start === 'auto' ? ' selected' : ''}>Auto (nearest inlet)</option><option value="gps"${s.start === 'gps' ? ' selected' : ''}>My position</option>${inletOpts}</select></label>
        <label class="rt-row rt-range">Max from port <output>${reachV ? `${reachV} nm` : `Auto (${AUTO_REACH} nm, up to ${AUTO_REACH_MAX})`}</output>
          <input type="range" data-k="reach" min="0" max="${REACH.length - 1}" step="1" value="${s.reach}"></label>
        <label class="rt-row rt-range">Line length <output>${len ? `${len} nm max` : 'Fit to map'}</output>
          <input type="range" data-k="len" min="0" max="${LENGTHS.length - 1}" step="1" value="${s.len}"></label>
        <label class="row-toggle rt-check"><input type="checkbox" data-k="sturns" ${s.sturns ? 'checked' : ''}> S-turns at each stop</label>
        <p class="small muted rt-hint">Weaves about 20° each side, back and forth across the edge. Keep turns gentle at speed and straighten out on a bite. Off = straight runs.</p>
        <ol class="rt-legs">${legs}</ol>
        <p class="small rt-agree">By saving or sharing this route you agree to the <a href="terms.html">Terms of Use</a>, including that it is not for navigation or autopilot use without checking every leg on an official chart.</p>
        <div class="rt-btns">
          <button class="wide-btn" data-act="gpx" ${plan && plan.stops ? '' : 'disabled'}>Save GPX route</button>
          ${canShareFiles() ? `<button class="wide-btn" data-act="share" ${plan && plan.stops ? '' : 'disabled'}>Share to Garmin app…</button>` : ''}
        </div>
        ${many ? '<p class="small muted">Over 50 points: some older Garmin units take only 50 per route. Turn off S-turns or shorten the line.</p>' : ''}
        <p class="rt-warn">Fishing aid only. Not for navigation. The route follows estimated depths and does not know about shoals, buoys, traffic or closed areas. Check it on the chart before using autopilot.</p>
      </div>`;
  }
  function onCardClick(e) {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'toggle') { s.open = !s.open; renderCard(); }
    else if (act === 'gpx') download();
    else if (act === 'share') share();
  }
  function onCardInput(e) {
    const k = e.target.dataset.k;
    if (k === 'len') {
      const v = LENGTHS[+e.target.value];
      e.target.parentElement.querySelector('output').textContent = v ? `${v} nm max` : 'Fit to map';
    } else if (k === 'reach') {
      const v = REACH[+e.target.value];
      e.target.parentElement.querySelector('output').textContent = v ? `${v} nm` : `Auto (${AUTO_REACH} nm, up to ${AUTO_REACH_MAX})`;
    }
  }
  function onCardChange(e) {
    const k = e.target.dataset.k;
    if (!k) return;
    if (k === 'sturns') s.sturns = e.target.checked;
    else if (k === 'len') s.len = +e.target.value;
    else if (k === 'reach') s.reach = +e.target.value;
    else s[k] = e.target.value;
    save();
    replan();
  }

  // ---------- wiring ----------
  map.on('moveend', () => schedule());
  breaks?.onChange?.(() => schedule(100));
  setInterval(() => {
    // follow the boat when the route starts from it
    const me = getMyPosition();
    if (!s.on || !me || !plan || plan.startName !== 'My position') return;
    if (!lastGpsPlan || distNm(me, lastGpsPlan) > 1) schedule(0);
  }, 15000);

  const item = {
    id: 'route', label: 'Trolling route (wahoo line)',
    get on() { return s.on; },
    get opacity() { return s.opacity; },
    setOn(v) { s.on = !!v; save(); ensureLayers(); apply(); if (s.on) schedule(0); renderCard(); },
    setOpacity(v) { s.opacity = clamp(v, 0, 1); save(); apply(); },
  };
  if (map.isStyleLoaded()) { ensureLayers(); schedule(300); } else map.once('load', () => { ensureLayers(); schedule(300); });

  return {
    item, renderCard, schedule,
    refreshSST() { sst = null; if (s.sturns) schedule(); },
    get plan() { return plan; },
    get info() { return lastInfo; },
    gpxText: () => (plan ? gpxText() : null),
  };
}

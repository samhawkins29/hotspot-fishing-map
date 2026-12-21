// Trolling route ("wahoo line"): an automatic trolling line through the best hot
// spots and temperature breaks in the area on screen. It starts at the end nearest
// your inlet (or your position); the run out to it is drawn dashed and is not part
// of the GPX. Waypoints sit in the target fish's core depth band (wahoo 120-300 ft,
// preferring 150-250) and legs never go under its safety floor (wahoo 110 ft) and within a max distance of the nearest inlet (60 nm default).
// Stays put once drawn: panning doesn't re-plan it; "Re-plan for this view" on the card does (and a new fish
// pick or a settings change re-plans for the view on screen). "Line settings" (the ⚙ button on the card) lets you turn the home port
// off (then the line is simply the best water on screen, with no run out: you run to it yourself),
// pick straight runs or S-turns (and their size), set one waypoint depth band for the whole line,
// the start point, max distance from port, line length and number of stops; Reset puts the defaults back.
// Fishing aid only. Not for navigation.
//
// const route = initRoute(map, { getHotspots, breaks, getMyPosition, getSST, depthAt, beforeLayerId });
//   route.item          panel row (toggle + opacity)
//   route.renderCard(el)
//   route.schedule()    replan soon (call when inputs change)
import { planRoute, makeWaterGraph, distNm, bearing, offset } from './route-plan.js';
import { INLETS, DEFAULT_INLET } from './inlets.js';
import { viewMoved } from './geo.js';

const SRC = 'route';
const STORE = 'hotspot.route.v2';
const LENGTHS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100]; // trolling-line length, 0 = auto
// Auto line length: about a fifth of the view, 12-30 nm, a day's troll. "Fit the view" used to allow any
// length and drew 120-200 nm lines that doubled back (captain back-check, Dec 2026).
const autoLen = (diagNm) => clamp(Math.round(diagNm / 5), 12, 30);
// Max distance from the nearest inlet. 0 = auto: 60 nm, stretching to 100 nm only when nothing good is closer.
const REACH = [0, 20, 30, 40, 50, 60, 80, 100, 150];
const AUTO_REACH = 60, AUTO_REACH_MAX = 100;
// S-turns: the default ("standard") is about 20° each side of the edge's direction (wahoo crews'
// gentle swing), weaving 0.5 nm either side of it (inside the "couple of miles" NE Florida crews
// stay within). Leg length follows from those two: 1 nm across / tan(20°) = about 2.75 nm per zig.
const S_SIZES = {
  tight: { swingNm: 0.25, deg: 15, label: 'Tight' },
  std: { swingNm: 0.5, deg: 20, label: 'Standard' },
  wide: { swingNm: 1, deg: 25, label: 'Wide' },
};
function sTurnCfg(sepNm, size = 'std') {
  const z = S_SIZES[size] || S_SIZES.std;
  const zigNm = (2 * z.swingNm) / Math.tan(z.deg * Math.PI / 180);
  const zigs = clamp(Math.round((sepNm * 0.8) / zigNm), 1, 4);
  return { lengthNm: zigs * zigNm, swingNm: z.swingNm, zigs };
}
const sHint = (size) => { const z = S_SIZES[size] || S_SIZES.std; return `About ${z.deg}° each side, ${z.swingNm} nm either side of the edge`; };
// Waypoint depth: 0 = each fish's own band (wahoo 120-300 ft). Others set one band for the whole line.
const DEPTHS = [null, [60, 120], [80, 150], [100, 200], [120, 300], [150, 250], [200, 400], [300, 600], [600, 1500]];
// Legs between waypoints keep a small safety margin above the band's top-of-ledge (120 -> 110 ft, like wahoo)
const legFloorOf = (lo) => Math.round((lo - Math.max(10, lo * 0.08)) / 5) * 5;
// Number of stops: 0 = auto (more on a wider view). At least 2, since one stop is not a line.
const STOPS = [0, 2, 3, 4, 5, 6, 8, 10];
const DEFAULTS = { start: 'auto', reach: 0, len: 0, sturns: false, runout: true, ssize: 'std', depth: 0, stops: 0 };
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
    runout: saved.runout ?? true,     // draw the dashed run out from port
    ssize: S_SIZES[saved.ssize] ? saved.ssize : 'std',
    depth: DEPTHS[saved.depth] !== undefined ? saved.depth : 0, // index into DEPTHS
    // index into STOPS. Settings saved before the 1-stop option was dropped (no "sv") hold an index into
    // the old list [0, 1, 2, 3, 4, 5, 6, 8, 10]: move them to the same number of stops (1 becomes 2)
    stops: (() => {
      if (saved.sv === 2) return STOPS[saved.stops] !== undefined ? saved.stops : 0;
      const n = [0, 1, 2, 3, 4, 5, 6, 8, 10][saved.stops] || 0;
      return n ? Math.max(1, STOPS.indexOf(n)) : 0;
    })(),
    open: false, setOpen: false,
  };
  const KEYS = Object.keys(DEFAULTS);
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...Object.fromEntries(['on', 'opacity', ...KEYS].map((k) => [k, s[k]])), sv: 2 })); } catch { /* full */ } };
  const changed = () => KEYS.some((k) => s[k] !== DEFAULTS[k]);
  let plan = null, lastInfo = null, sst = null, cardEl = null, timer = null, lastGpsPlan = null, note = '';
  // the view the line was planned for: new data (breaks, SST, GPS) re-plans inside it, panning doesn't
  let planBox = null, fishKey = null;
  const replanHere = () => { planBox = null; };

  const deeper = (ft) => (lon, lat) => { const d = depthAt(lon, lat); return d != null && d >= ft; };
  const isWater = deeper(MIN_WATER_FT);
  const graphs = new Map(); // water graph per waypoint floor
  // Depth bands per fish. Waypoints (stops, S-turns, detour turns) sit inside the fish's core band
  // (rules depth_ft.opt_min..opt_max). The runs between them never go shallower than the leg floor,
  // halfway between the fish's absolute minimum and its core minimum (a safety margin, no grazing).
  // Wahoo follows local captains: 120-300 ft, best 150-250 ft along the ledge, legs 110 ft or deeper.
  const BAND_OVERRIDES = { wahoo: { lo: 120, hi: 300, prefLo: 150, prefHi: 250, leg: 110 } };
  const legOf = new Map(); // waypoint floor -> leg floor, filled from the bands in use
  const legFt = (ft) => legOf.get(ft) ?? (ft > MIN_WATER_FT ? Math.round(ft * 0.92) : ft);
  const legDeeper = (ft) => deeper(legFt(ft));
  const graphFor = (ft) => {
    const k = `${ft}/${legFt(ft)}`;
    if (!graphs.has(k)) graphs.set(k, makeWaterGraph(deeper(ft), ft > MIN_WATER_FT ? 0 : 0.8, legDeeper(ft)));
    return graphs.get(k);
  };
  const inBand = (b) => (lon, lat) => { const d = depthAt(lon, lat); return d != null && d >= b.lo && d <= b.hi; };
  function bandFor(id) {
    const hs = getHotspots();
    const o = BAND_OVERRIDES[id];
    let b;
    if (o) b = { ...o };
    else {
      const r = hs?.depthBand?.(id);
      if (!r) return null;
      const lo = Math.max(MIN_WATER_FT, r.opt_min ?? r.min ?? MIN_WATER_FT);
      const hi = Math.max(lo + 20, r.opt_max ?? r.max ?? 25000);
      b = { lo, hi, prefLo: lo, prefHi: hi, leg: Math.max(MIN_WATER_FT, Math.round(((r.min ?? lo) + lo) / 2)) };
    }
    b.id = id; b.who = hs?.speciesName?.(id) || id;
    legOf.set(b.lo, Math.min(legOf.get(b.lo) ?? Infinity, b.leg));
    return b;
  }
  const WAHOO_DEFAULT = { lo: 120, hi: 300, prefLo: 150, prefHi: 250, leg: 110, id: 'wahoo', who: 'wahoo' };
  legOf.set(120, 110);

  /** The route is only for trolled fish: hidden when no fish is picked or every picked fish is a bottom, reef or inshore fish. */
  function trolled() {
    const hs = getHotspots();
    const picked = hs?.scoreGrid?.() ? (hs.selected || []) : [];
    // owner's rule (PR 7): no line until a trolled fish is picked; with nothing picked it used to draw a
    // stray 0 nm or 100+ nm wahoo line to a random break
    if (!picked.length) return { ok: false, ids: [] };
    if (!hs.isTrolled) return { ok: true, ids: picked };
    const ids = picked.filter((id) => hs.isTrolled(id));
    return { ok: ids.length > 0, ids };
  }
  let hiddenForFish = false;
  /** Bands of the picked trolled fish; the line band is the one with the shallowest waypoint floor
   *  (each fish's own stops, S-turns and the legs between its stops keep its own band).
   *  Wahoo's band when none is picked or the hot spots are off. */
  function lineBands() {
    const fix = DEPTHS[s.depth];
    if (fix) {
      const [lo, hi] = fix, leg = legFloorOf(lo);
      legOf.set(lo, Math.min(legOf.get(lo) ?? Infinity, leg));
      const b = { lo, hi, prefLo: lo, prefHi: hi, leg, id: 'custom', who: 'your setting' };
      return { line: b, bands: [b], byId: {} };
    }
    // a fish that is out of season here does not set the line depth (an out-of-season kingfish
    // used to drag every wahoo stop up to 50-107 ft)
    let ids = trolled().ids;
    const hs = getHotspots(), c = planBox ? { lng: (planBox.w + planBox.e) / 2, lat: (planBox.s + planBox.n) / 2 } : map.getCenter();
    if (hs?.fishSeasonAt && ids.length > 1) {
      const inSeason = ids.filter((id) => (hs.fishSeasonAt(id, c.lng, c.lat)?.season ?? 1) >= 0.5);
      if (inSeason.length) ids = inSeason;
    }
    const bands = ids.map(bandFor).filter(Boolean);
    if (!bands.length) return { line: WAHOO_DEFAULT, bands: [WAHOO_DEFAULT], byId: { wahoo: WAHOO_DEFAULT } };
    const line = bands.reduce((a, b) => (b.lo < a.lo ? b : a));
    return { line, bands, byId: Object.fromEntries(bands.map((b) => [b.id, b])) };
  }
  const bandLabel = (bands) => bands.map((b) => `${b.who} ${b.lo}–${b.hi >= 20000 ? '' : b.hi} ft`.replace('– ft', '+ ft')).join(', ');
  /** True when the water around a spot (0.5 and 1 nm out, 8 directions) is mostly at least the leg
   *  floor, so the spot is on a real ledge or edge and not a lone deep pixel in shallow water. */
  function solid(c, b) {
    let ok = 0;
    for (const r of [0.5, 1]) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, dLat = (r / 60) * Math.cos(a), dLon = (r / 60) * Math.sin(a) / Math.cos(c.lat * Math.PI / 180);
        const d = depthAt(c.lon + dLon, c.lat + dLat);
        if (d != null && d >= b.leg) ok++;
      }
    }
    return ok >= 10;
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
    opts.onState?.();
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
        const sid = best && best[bi] !== 255 && ids ? ids[best[bi]] : null;
        out.push({ lon, lat, value: bs / 100, kind: 'hotspot', sid, label: `Hot spot ${bs}/100${who ? ` (${who})` : ''}` });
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
    // a different set of trolled fish: plan for the view on screen
    const key = tr.ids.slice().sort().join(',');
    if (key !== fishKey) { fishKey = key; planBox = null; }
    if (s.sturns && !sst) { try { sst = await getSST(); } catch { sst = null; } }
    const bx = planBox || (planBox = viewBox());
    const diag = distNm({ lon: bx.w, lat: bx.s }, { lon: bx.e, lat: bx.n });
    const budget = LENGTHS[s.len] || autoLen(diag);
    const maxStops = STOPS[s.stops] || clamp(Math.round(3 + diag / 50), 3, 10);
    // spacing between stops; a short line length pulls stops closer so the line still has 2+ stops
    const sepNm = clamp(Math.min(diag / 14, budget / 3), 1, 20);
    const B = lineBands();
    const line = B.line;
    const floor = { ft: line.lo, who: line.who, label: bandLabel(B.bands) };
    const isDeep = deeper(line.lo);
    // every stop gets its fish's band (breaks use the line band); waypoints must sit inside it,
    // and the preferred part of the band (wahoo 150-250 ft) ranks higher
    const all = [];
    for (const c of [...hotspotCandidates(bx, sepNm), ...breakCandidates(bx, sepNm)]) {
      const b = (c.sid && B.byId[c.sid]) || line;
      const d = depthAt(c.lon, c.lat);
      if (d == null || d < b.lo || d > b.hi || !solid(c, b)) continue;
      const pref = d >= b.prefLo && d <= b.prefHi ? 1 : 0.7;
      all.push({ ...c, floor: b.lo, band: b, value: c.value * pref });
    }
    // wahoo stops stay on or within ~2 nm of the ledge (the 100-300 ft shelf-edge drop) when the ledge is in
    // view: the 120-300 ft band alone also matches mid-shelf humps 15-27 nm inside the ledge off Jax
    if (breaks?.ledgeAt) {
      const nearLedge = (c) => breaks.ledgeAt(c.lon, c.lat) || [1, 2].some((nm) => [0, 45, 90, 135, 180, 225, 270, 315].some((b) => { const q = offset(c, b, nm); return breaks.ledgeAt(q.lon, q.lat); }));
      const isWahoo = (c) => c.band?.id === 'wahoo';
      const ok = all.filter((c) => !isWahoo(c) || nearLedge(c));
      if (ok.some(isWahoo)) all.splice(0, all.length, ...ok);
    }
    for (const c of all) c.port = inletNm(c);
    // stay close to port: prefer the nearest good water, stretch only if nothing is closer
    let reach = REACH[s.reach] || AUTO_REACH;
    let cands = all.filter((c) => c.port <= reach);
    if (!REACH[s.reach] && cands.length < 2) { reach = AUTO_REACH_MAX; cands = all.filter((c) => c.port <= reach); }
    // with the home port on, water nearer an inlet ranks higher; with it off the best water wins
    if (s.runout) cands = cands.map((c) => ({ ...c, value: c.value * (1 - 0.35 * (c.port / reach)) }));
    const start = pickStart(bx);
    const hsOn = !!getHotspots()?.scoreGrid?.();
    lastInfo = { floor, reach, candidates: cands.length };
    // the picked fish have no hot spot good enough in view: no line (breaks alone used to draw a long line
    // for mahi and sailfish in December, when nothing scored 40+)
    if (hsOn && cands.length && !cands.some((c) => c.kind === 'hotspot')) {
      plan = null; draw();
      note = 'None of the fish you picked has a good spot in view right now, so there is no line. Zoom out, move the map or pick another fish.';
      renderCard();
      return;
    }
    if (!cands.length) {
      plan = null; draw();
      note = all.length ? `No good water within ${reach} nm of an inlet in view. Raise "Max from port" or move the map.`
        : hsOn ? `No hot spots or breaks in ${floor.ft} ft+ water in view. Zoom out or move the map.`
          : `No temperature breaks in ${floor.ft} ft+ water in view. Pick a fish under Layers to add its hot spots, or zoom out.`;
      renderCard();
      return;
    }
    // S-turns at two stops plus a run between them must fit the line length, or run it straight
    let sCfg = s.sturns ? sTurnCfg(sepNm, s.ssize) : null, sDropped = false;
    if (sCfg && Number.isFinite(budget)) {
      const sLen = sCfg.zigs * Math.hypot(sCfg.lengthNm / sCfg.zigs, 2 * sCfg.swingNm);
      if (2 * sLen + 1 > budget) { sCfg = null; sDropped = true; }
    }
    plan = planRoute({
      origin: start, candidates: cands, maxStops, maxNm: budget, minSepNm: sepNm,
      isWater, graph: graphFor(MIN_WATER_FT), isDeep, graphDeep: graphFor(line.lo),
      deepFor: (c) => inBand(c.band || line),
      lineFloorFt: line.lo, deepFloor: (ft) => ({ pred: legDeeper(ft), graph: graphFor(ft) }),
      isDeepLeg: legDeeper(line.lo), legFor: (c) => legDeeper((c.band || line).lo),
      sTurns: sCfg, axisAt, portFree: !s.runout,
    });
    if (start.name === 'My position') { const me = getMyPosition(); lastGpsPlan = me ? { ...me } : null; }
    note = !plan.stops ? 'Line length is too short for any stop. Slide it longer.'
      : plan.stops === 1 ? 'Only one good spot fits here, so there is no line to troll. Zoom out, move the map or make the line longer.'
        : !hsOn ? 'Using temperature breaks. Pick a fish under Layers to add its hot spots.'
          : s.runout && s.start === 'gps' && !getMyPosition() ? 'No GPS fix yet, so the line starts from the nearest inlet.'
            : sDropped ? 'Line length is too short for S-turns, so it runs straight. Make the line longer for S-turns.' : '';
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
    if (r?.path && s.runout) {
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
  <desc>Trolling line, ${plan.stops} stop${plan.stops === 1 ? '' : 's'}, ${plan.totalNm.toFixed(1)} nm${s.sturns ? ', with S-turns' : ''}, ${lastInfo ? `waypoints in ${x(lastInfo.floor.label)} water` : ''}.${s.runout && plan.runIn && Number.isFinite(plan.runIn.nm) ? ` Run out from ${x(plan.runIn.from)}: ${plan.runIn.nm.toFixed(1)} nm at ${brg3(plan.runIn.brg)} (not in this route).` : ''}</desc>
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
    if (!plan || plan.stops < 2) return;
    const f = gpxFile();
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function share() {
    if (!plan || plan.stops < 2) return;
    const f = gpxFile();
    try { await navigator.share({ files: [f], title: 'Fishing route', text: 'GPX route from Hotspot Fishing Map. Fishing aid only. Not for navigation.' }); } catch { /* cancelled */ }
  }
  const canShareFiles = () => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.gpx', { type: 'application/gpx+xml' })] }); } catch { return false; } };

  // ---------- card ----------
  const reachText = (i) => (REACH[i] ? `${REACH[i]} nm` : `Auto (${AUTO_REACH} nm, up to ${AUTO_REACH_MAX})`);
  const lenText = (i) => (LENGTHS[i] ? `${LENGTHS[i]} nm max` : 'Auto (12-30 nm)');
  const stopsText = (i) => (STOPS[i] ? String(STOPS[i]) : 'Auto');
  const seg = (act, cur, opts) => `<div class="rt-seg" role="group">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
  function settingsHtml() {
    const inletOpts = INLETS.map((i) => `<option value="${i.id}"${s.start === i.id ? ' selected' : ''}>${esc(i.name)}</option>`).join('');
    const depthOpts = DEPTHS.map((d, i) => `<option value="${i}"${s.depth === i ? ' selected' : ''}>${d ? `${d[0]}–${d[1]} ft` : 'Auto (each fish’s band)'}</option>`).join('');
    return `
      <div class="rt-set">
        <div class="rt-row">Pattern ${seg('pattern', s.sturns ? 's' : 'straight', [['straight', 'Straight'], ['s', 'S-turns']])}</div>
        ${s.sturns ? `<div class="rt-row">S-turn size ${seg('ssize', s.ssize, Object.entries(S_SIZES).map(([k, z]) => [k, z.label]))}</div>
        <p class="small muted rt-hint2">${esc(sHint(s.ssize))}. Narrows (or runs straight) where the edge is too thin. Straighten out on a bite.</p>` : ''}
        <div class="rt-row">Home port ${seg('port', s.runout ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}</div>
        <p class="small muted rt-hint2">${s.runout ? 'Plans from the inlet and shows the run out (dashed).' : 'Just the line: the best water on screen, no run out. You run to the start yourself.'}</p>
        ${s.runout ? `<label class="rt-row">Start near
          <select data-k="start"><option value="auto"${s.start === 'auto' ? ' selected' : ''}>Auto (nearest inlet)</option><option value="gps"${s.start === 'gps' ? ' selected' : ''}>My position</option>${inletOpts}</select></label>` : ''}
        <label class="rt-row">Waypoint depth
          <select data-k="depth">${depthOpts}</select></label>
        <label class="rt-row rt-range">Max from port <output>${reachText(s.reach)}</output>
          <input type="range" data-k="reach" min="0" max="${REACH.length - 1}" step="1" value="${s.reach}"></label>
        <label class="rt-row rt-range">Line length <output>${lenText(s.len)}</output>
          <input type="range" data-k="len" min="0" max="${LENGTHS.length - 1}" step="1" value="${s.len}"></label>
        <label class="rt-row rt-range">Stops <output>${stopsText(s.stops)}</output>
          <input type="range" data-k="stops" min="0" max="${STOPS.length - 1}" step="1" value="${s.stops}"></label>
        ${changed() ? '<button type="button" class="rt-reset" data-act="reset">Reset to defaults</button>' : ''}
      </div>`;
  }
  // A redraw replaces the card's HTML. While a picker is open or a slider is held, wait: replacing it
  // would close Android Chrome's picker (or drop the drag) before the choice lands.
  // You opened the card: tell the card rules (js/cards.js) so cards that would cover it fold away
  const announceOpen = () => document.dispatchEvent(new CustomEvent('cardopen', { detail: { id: 'route-card' } }));
  let pendingRender = false, holding = false;
  const busy = () => holding || (cardEl && cardEl.contains(document.activeElement) && document.activeElement.matches('.rt-set select'));
  function renderCard(el, force = false) {
    if (el) {
      cardEl = el; el.addEventListener('click', onCardClick); el.addEventListener('change', onCardChange); el.addEventListener('input', onCardInput);
      el.addEventListener('pointerdown', (e) => { if (e.target.matches?.('.rt-set input[type=range]')) holding = true; });
      const release = () => { if (!holding) return; holding = false; if (pendingRender) setTimeout(() => renderCard(), 0); };
      window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release);
      el.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !busy()) renderCard(); }, 0));
    }
    if (!cardEl) return;
    if (!force && busy()) { pendingRender = true; return; }
    pendingRender = false;
    cardEl.hidden = !s.on || hiddenForFish;
    // title: where it starts and how long, e.g. "From Mayport · 24.7 nm", with the stops under it
    const from = !s.runout ? 'Trolling line' : !plan ? 'Trolling route'
      : plan.startName === 'My position' ? 'From you' : `From ${String(plan.startName || 'port').replace(/\s*\(.*\)\s*$/, '')}`;
    const summary = plan && plan.stops > 1
      ? `<span class="rt-title"><strong>${esc(from)} · ${plan.totalNm.toFixed(1)} nm</strong><small>${plan.stops} stops${s.sturns ? ', S-turns' : ''}</small></span>`
      : `<span class="rt-title"><strong>Trolling route</strong><small>${plan && plan.stops === 1 ? '1 spot, no line' : 'No route'}</small></span>`;
    const movedAway = plan && plan.stops > 1 && planBox && viewMoved(planBox, viewBox());
    const ri = s.runout ? plan?.runIn : null;
    const runLi = ri ? `<li class="rt-run"><span>Run out from ${esc(ri.from)} → ${esc(ri.to)}</span><b>${Number.isFinite(ri.nm) ? `${ri.nm.toFixed(1)} nm  ${brg3(ri.brg)}` : 'no water route'}</b></li>` : '';
    const legs = runLi + (plan ? plan.legs.map((l) => (l.kind === 'sturns'
      ? `<li class="rt-s">S-turns at ${esc(l.toTag)}: ${l.nm.toFixed(1)} nm weaving along ${brg3(l.brg)}</li>`
      : `<li><span>${esc(`→ ${l.toTag}: ${l.to}`)}</span><b>${Number.isFinite(l.nm) ? `${l.nm.toFixed(1)} nm  ${brg3(l.brg)}` : 'no water route'}</b></li>`)).join('') : '');
    const many = plan && plan.points.length > 50;
    // keep the settings scroll position steady while re-rendering
    const top = cardEl.scrollTop;
    cardEl.innerHTML = `
      <div class="rt-head">
        <button class="rt-toggle" data-act="toggle" aria-expanded="${s.open}">${summary}</button>
        <button class="rt-gear" data-act="gear" aria-expanded="${s.open && s.setOpen}" aria-label="Line settings" title="Line settings">⚙${changed() ? '<span class="rt-gear-dot" aria-hidden="true"></span>' : ''}</button>
        <button class="rt-gpx" data-act="gpx" ${plan && plan.stops > 1 ? '' : 'disabled'}>⬇ GPX</button>
      </div>
      ${note ? `<p class="rt-note">${esc(note)}</p>` : ''}
      ${movedAway ? '<button type="button" class="rt-replan" data-act="replan">Re-plan for this view</button>' : ''}
      <div class="rt-body" ${s.open ? '' : 'hidden'}>
        ${lastInfo ? `<p class="rt-from">Waypoints in ${esc(lastInfo.floor.label)} water, legs never shallower than ${legFt(lastInfo.floor.ft)} ft, within ${lastInfo.reach} nm of an inlet${s.runout ? '' : '. Home port off: best water on screen, no run out'}</p>` : ''}
        <button type="button" class="rt-settings" data-act="settings" aria-expanded="${s.setOpen}">⚙ Line settings${changed() ? ' <span class="rt-dot">changed</span>' : ''}</button>
        ${s.setOpen ? settingsHtml() : ''}
        <ol class="rt-legs">${legs}</ol>
        <p class="small rt-agree">By saving or sharing this route you agree to the <a href="terms.html">Terms of Use</a>, including that it is not for navigation or autopilot use without checking every leg on an official chart.</p>
        <div class="rt-btns">
          <button class="wide-btn" data-act="gpx" ${plan && plan.stops > 1 ? '' : 'disabled'}>Save GPX route</button>
          ${canShareFiles() ? `<button class="wide-btn" data-act="share" ${plan && plan.stops > 1 ? '' : 'disabled'}>Share to Garmin app…</button>` : ''}
          ${opts.onShareLink ? `<button class="wide-btn" data-act="sharelink" ${plan && plan.stops > 1 ? '' : 'disabled'}>🔗 Share link</button>` : ''}
        </div>
        ${many ? '<p class="small muted">Over 50 points: some older Garmin units take only 50 per route. Switch to Straight or shorten the line under Line settings.</p>' : ''}
        <p class="rt-warn">Fishing aid only. Not for navigation. The route follows estimated depths and does not know about shoals, buoys, traffic or closed areas. Check it on the chart before using autopilot.</p>
      </div>`;
    cardEl.scrollTop = top;
  }
  function setAndReplan(k, v) { s[k] = v; save(); replanHere(); renderCard(null, true); replan(); }
  function onCardClick(e) {
    const btn = e.target.closest('[data-act]');
    const act = btn?.dataset.act;
    if (act === 'toggle') { s.open = !s.open; renderCard(null, true); if (s.open) announceOpen(); }
    else if (act === 'settings') { s.setOpen = !s.setOpen; renderCard(null, true); }
    else if (act === 'gear') { const show = !(s.open && s.setOpen); s.open = show || s.open; s.setOpen = show; renderCard(null, true); if (show) { cardEl.querySelector('.rt-settings')?.scrollIntoView({ block: 'nearest' }); announceOpen(); } }
    else if (act === 'port') { const v = btn.dataset.v === 'on'; if (v !== s.runout) setAndReplan('runout', v); }
    else if (act === 'pattern') { const v = btn.dataset.v === 's'; if (v !== s.sturns) setAndReplan('sturns', v); }
    else if (act === 'ssize') { if (btn.dataset.v !== s.ssize) setAndReplan('ssize', btn.dataset.v); }
    else if (act === 'reset') { Object.assign(s, DEFAULTS); save(); replanHere(); renderCard(null, true); replan(); }
    else if (act === 'replan') { replanHere(); replan(); }
    else if (act === 'gpx') download();
    else if (act === 'share') share();
    else if (act === 'sharelink' && plan) opts.onShareLink?.(plan);
  }
  function onCardInput(e) {
    const k = e.target.dataset.k, i = +e.target.value;
    const out = e.target.parentElement.querySelector('output');
    if (!out) return;
    if (k === 'len') out.textContent = lenText(i);
    else if (k === 'reach') out.textContent = reachText(i);
    else if (k === 'stops') out.textContent = stopsText(i);
  }
  function onCardChange(e) {
    const k = e.target.dataset.k;
    if (!k) return;
    holding = false;
    if (k === 'len' || k === 'reach' || k === 'stops' || k === 'depth') s[k] = +e.target.value;
    else s[k] = e.target.value;
    save();
    replanHere();
    renderCard(null, true);
    replan();
  }

  // ---------- wiring ----------
  // panning keeps the line; with no line yet, try again for the new view
  map.on('moveend', () => {
    if (!s.on || hiddenForFish) return;
    if (!plan || plan.stops < 2) { replanHere(); schedule(); } else renderCard();
  });
  breaks?.onChange?.(() => schedule(100));
  setInterval(() => {
    // follow the boat when the route starts from it
    const me = getMyPosition();
    if (!s.on || !s.runout || !me || !plan || plan.startName !== 'My position') return;
    if (!lastGpsPlan || distNm(me, lastGpsPlan) > 1) schedule(0);
  }, 15000);

  const item = {
    id: 'route', label: 'Trolling route (wahoo line)',
    get on() { return s.on; },
    get opacity() { return s.opacity; },
    setOn(v) { s.on = !!v; save(); ensureLayers(); if (s.on) replanHere(); apply(); if (s.on) schedule(0); renderCard(); },
    setOpacity(v) { s.opacity = clamp(v, 0, 1); save(); apply(); },
  };
  if (map.isStyleLoaded()) { ensureLayers(); schedule(300); } else map.once('load', () => { ensureLayers(); schedule(300); });

  return {
    item, renderCard, schedule,
    /** True when the line can show (on, and a trolled fish is picked). The Tools row reads ON only then. */
    get showing() { return s.on && !hiddenForFish && trolled().ok; },
    // fold to the one-line header or open again (used by js/cards.js so cards don't pile up)
    get isOpen() { return !!cardEl && !cardEl.hidden && !!s.open; },
    fold() { if (s.open) { s.open = false; renderCard(null, true); } },
    unfold() { if (!s.open) { s.open = true; renderCard(null, true); } },
    refreshSST() { sst = null; if (s.sturns) schedule(); },
    get plan() { return plan; },
    get info() { return lastInfo; },
    gpxText: () => (plan ? gpxText() : null),
    // Tools menu "Save route as GPX": open the route card at its Save buttons (the terms line sits right above them)
    openSave() {
      s.open = true; save(); renderCard(null, true); announceOpen();
      cardEl?.querySelector('.rt-btns')?.scrollIntoView({ block: 'nearest' });
    },
  };
}

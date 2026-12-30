// Inshore hot spots: when an inshore fish is picked (trout, redfish, sheepshead ...) and
// the map is zoomed in on a bay, river or the ICW, score every ~200 m cell of inshore
// water on mapped habitat (FWC seagrass, oyster bars, mangrove and salt marsh edges,
// NOAA charted docks, bridges, jetties and seawalls, channel drop-offs, inlets and
// chart depth), the season for the region, and water temperature.
//
// const inshore = await initInshore(map, { hotspots, getSST, beforeLayerId, onChange });
//   hotspots: controller from js/hotspots.js (picked fish, month, on/off, opacity)
//   getSST: async () => grid { north, south, west, east, width, height, data (°F, NaN = none) } or null
//   getModInputs: async () => ({ sstHist, sstDate, redTide }) or null (js/modifiers.js loadModInputs):
//     yesterday's SST for the 2-day cold-stress rule and red tide samples; optional
//   getTides: async () => tides_latest.json or null (optional; default: fetch data/sat/tides_latest.json)
//   now: () => ms (optional, for checks; default Date.now)
//
// Data: data/inshore/index.json + t_<tx>_<ty>.bin tiles (tools/build_inshore.py) and
// data/inshore-rules.json (per-species habitat affinities, depth and seasonal shifts).
// Scores are relative habitat suitability, not catch predictions.
import { compileRules, SEASON_GATE, rareText } from './hotspot-engine.js';
import { createInshoreModel, FEATURE_LABEL } from './inshore-model.js';
import { compileClosedAreas, areaIndexAt, areaCloses, areaLabel } from './closed-areas.js';
import { tideHTML } from './conditions.js';
import { fishCardHTML, loadTackle } from './fishcard.js';
import { renderMercator, showCanvas, makeLUT, readTwice } from './raster.js';
import { HEAT_STOPS, seasonPillHTML } from './hotspots.js';
import { TOP_SCORE, PRIME } from './score-scale.js';
import { catchLine } from './inshore-survey.js';
import { loadGuide, guideParts, guideRegion, catchLines } from './fishguide.js';

export { habitatScore, tieBreak, unknownIsFlat, stationStage, tidePosition, tideMult, restrictedLookup, seasonalParams } from './inshore-model.js';

const LAYER_ID = 'inshore';
export const INSHORE_MIN_ZOOM = 9;
const SHOW_MIN = 15;      // faint blue below the hot spot cut so the cold water reads as cold
const SPOT_MIN = 55;      // top spots must reach this
const SPOT_SEP_NM = 0.6;
const MAX_SPOTS = 5;
const MAX_SAME_REASON = 2; // Top spots: at most this many with the exact same short reason
// Tiles are 1 x 1 degree. At zoom 9 a 1280x800 tablet view touches 4-6 of them, a 2560x1440 desktop
// view up to 13 (Cedar Key; the old cap of 10 hid the layer there with no hint). Over this cap the
// layer asks for a little more zoom instead of loading half the state
const MAX_VIEW_TILES = 16;
const MAX_CACHED_TILES = 20; // decoded tiles kept (LRU), about 1-1.5 MB each at most
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function initInshore(map, opts) {
  const { hotspots } = opts;
  const base = opts.base || 'data/';
  const [index, R, rules, guide, salt, waters, best, grades, survey] = await Promise.all([
    fetch(base + 'inshore/index.json').then((r) => r.json()),
    fetch(base + 'inshore-rules.json').then((r) => r.json()),
    fetch(base + 'hotspot-rules.json').then((r) => r.json()),
    loadGuide(base),
    readTwice(base + 'salinity-zones.json', (r) => r.json()).catch(() => null), // fresh, mixed and salty water
    readTwice(base + 'fish-waters.json', (r) => r.json()).catch(() => null), // bay and beach fish far offshore
    readTwice(base + 'fish-best-water.json', (r) => r.json()).catch(() => null), // which side of the state line boats catch each fish on
    readTwice(base + 'source-grades.json', (r) => r.json()).catch(() => null), // how good each source is: a limit on the score
    readTwice(base + 'inshore-survey.json', (r) => r.json()).catch(() => null), // where FWC nets caught each fish
  ]);
  if (survey) R.survey = survey;
  if (salt) rules.salt = salt;
  if (waters) rules.waters = waters;
  if (best) rules.bestWater = best;
  if (grades) rules.trust = grades.trust;
  const C = compileRules(rules);
  // federal and sanctuary closed areas (e.g. Keys no-take zones, Dry Tortugas Research Natural Area):
  // no inshore hot spots for a fish the area closes, same as offshore
  const CA = compileClosedAreas(await fetch(base + 'closed-areas.json').then((r) => r.json()).catch(() => null), rules);
  const G = index.grid;
  // the scoring itself, shared with the hot spot worker so a spot has one score everywhere
  const model = createInshoreModel({ index, R, C, CA, base, now: opts.now, maxTiles: MAX_CACHED_TILES });
  const { loadTile, touch, tilesIn, cellOf, cellAt, evalCell, scoreTile, fineAt, shortReason, restrictedAt, nearestStation, lonOf, latOf, ids: inshoreIds } = model;
  const refreshTideNow = () => model.refreshTideNow(hotspots.month);
  const lut = makeLUT(HEAT_STOPS, 255);
  const listeners = new Set();
  let spots = [];
  let last = null; // { key, x0, y0, w, h, score, best, ids }
  let lastMs = 0;
  let tooMany = false; // more tiles in view than MAX_VIEW_TILES

  const activeIds = () => (hotspots.item.on ? hotspots.selected.filter((id) => inshoreIds.has(id)) : []);
  const visible = () => map.getZoom() >= INSHORE_MIN_ZOOM && activeIds().length > 0;

  // ---- drawing ----
  let seq = 0;
  async function update() {
    const my = ++seq;
    const t0 = performance.now();
    const ids = activeIds();
    tooMany = false;
    if (!visible()) {
      hide();
      spots = [];
      emit();
      return;
    }
    refreshTideNow();
    const b = map.getBounds();
    const w = Math.max(b.getWest(), G.west), e = Math.min(b.getEast(), G.west + G.width * G.step);
    const s = Math.max(b.getSouth(), G.north - G.height * G.step), n = Math.min(b.getNorth(), G.north);
    const list = tilesIn(w, s, e, n);
    let loaded;
    if (list.length > MAX_VIEW_TILES) { tooMany = true; hide(); last = null; spots = []; emit(); return; }
    try { loaded = await Promise.all(list.map(loadTile)); list.forEach((t) => touch(t.f)); } catch (err) { console.warn('inshore tiles unavailable', err); loaded = []; }
    if (my !== seq) return;
    const x0 = Math.max(0, Math.floor((w - G.west) / G.step)), x1 = Math.min(G.width - 1, Math.ceil((e - G.west) / G.step));
    const y0 = Math.max(0, Math.floor((G.north - n) / G.step)), y1 = Math.min(G.height - 1, Math.ceil((G.north - s) / G.step));
    const W = x1 - x0 + 1, H = y1 - y0 + 1;
    if (W <= 0 || H <= 0 || W * H > 6e6) { hide(); last = null; spots = []; emit(); return; }
    const score = new Uint8Array(W * H), best = new Uint8Array(W * H).fill(255);
    const month = hotspots.month;
    let any = false;
    for (const tile of loaded) {
      ids.forEach((id, si) => {
        const sc = scoreTile(tile, id, month);
        for (let i = 0; i < tile.N; i++) {
          const x = tile.ox + tile.lx[i] - x0, y = tile.oy + tile.ly[i] - y0;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const k = y * W + x;
          if (best[k] === 255 || sc[i] > score[k]) { score[k] = sc[i]; best[k] = si; }
          any = true;
        }
      });
    }
    last = { x0, y0, W, H, score, best, ids };
    if (!any) { hide(); spots = []; emit(); return; }
    const minS = hotspots.minScore ?? 40;
    const color = (k) => {
      const v = score[k];
      if (best[k] === 255 || v < SHOW_MIN) return 0;
      if (v < minS) return ((lut[0] & 0x00ffffff) | (Math.round(80 + 50 * (v - SHOW_MIN) / (minS - SHOW_MIN)) << 24)) >>> 0;
      const t = Math.max(0, Math.min(1, (v - minS) / (TOP_SCORE - minS)));
      return ((lut[Math.round(t * 255)] & 0x00ffffff) | (Math.round(170 + 85 * t) << 24)) >>> 0;
    };
    // cell centers -> grid def for renderMercator (row 0 = north)
    const gdef = { west: lonOf(x0), east: lonOf(x1), north: latOf(y0), south: latOf(y1), width: W, height: H };
    const rendered = renderMercator(gdef, color);
    showCanvas(map, LAYER_ID, rendered, opts.beforeLayerId, { 'raster-opacity': hotspots.item.opacity, 'raster-resampling': 'linear' });
    map.setLayoutProperty(LAYER_ID, 'visibility', 'visible');
    map.setPaintProperty(LAYER_ID, 'raster-opacity', Math.min(1, hotspots.item.opacity + 0.1));
    spots = findSpots(last);
    lastMs = Math.round(performance.now() - t0);
    emit();
  }
  function hide() { if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', 'none'); }

  function findSpots(r) {
    const { W, H, score, best, x0, y0, ids } = r;
    // shown scores stay whole numbers; equal scores are ranked by a small tie-break (habitat mix
    // within ~300 m, drop-off close by, depth near the middle of the fish's band)
    const fine = new Map();
    const rank = (k) => {
      let f = fine.get(k);
      if (f === undefined) { f = fineAt(x0 + (k % W), y0 + Math.floor(k / W), ids[best[k]], hotspots.month); fine.set(k, f); }
      return score[k] + f;
    };
    const cand = [];
    const PR = 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x, v = score[k];
      if (v < SPOT_MIN || best[k] === 255) continue;
      let peak = true;
      for (let dy = -PR; dy <= PR && peak; dy++) for (let dx = -PR; dx <= PR; dx++) {
        const xx = x + dx, yy = y + dy;
        if ((!dx && !dy) || xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const kk = yy * W + xx, u = score[kk];
        if (u < v || best[kk] === 255) continue;
        if (u > v) { peak = false; break; }
        const a = rank(k), b = rank(kk);
        if (b > a || (b === a && (dy < 0 || (dy === 0 && dx < 0)))) { peak = false; break; }
      }
      if (peak) cand.push([rank(k), x, y, v]);
    }
    cand.sort((a, c) => c[0] - a[0]);
    const out = [];
    const sameReason = new Map(), skipped = [];
    const cos = Math.cos(map.getCenter().lat * Math.PI / 180);
    for (const [, x, y, v] of cand) {
      const lon = lonOf(x0 + x), lat = latOf(y0 + y);
      if (out.some((z) => Math.hypot((z.lon - lon) * cos, z.lat - lat) * 60 < SPOT_SEP_NM)) continue;
      const id = ids[best[y * W + x]];
      // short reason ("oyster bar, drop-off, ~6 ft"); if ties remain, don't fill the list with one story
      const d = detailAt(lon, lat, id);
      const label = d ? shortReason(d) : '';
      const n = sameReason.get(label) || 0;
      const z = { lon, lat, peak: v, fish: C.byId[id]?.common || id, id, inshore: true, label };
      if (label && n >= MAX_SAME_REASON) { if (skipped.length < MAX_SPOTS) skipped.push(z); continue; }
      sameReason.set(label, n + 1);
      out.push(z);
      if (out.length >= MAX_SPOTS) break;
    }
    // too few different spots in view: fill up with the repeats rather than show a short list
    for (const z of skipped) {
      if (out.length >= MAX_SPOTS) break;
      if (!out.some((o) => Math.hypot((o.lon - z.lon) * cos, o.lat - z.lat) * 60 < SPOT_SEP_NM)) out.push(z);
    }
    out.sort((a, b) => b.peak - a.peak);
    return out;
  }

  const detailAt = (lon, lat, id) => model.detailAt(lon, lat, id, hotspots.month);
  function featureText(t) {
    if (t.inside) return 'on a seagrass bed';
    const m = t.d;
    const dist = !Number.isFinite(m) || m < 150 ? 'right here' : m < 1000 ? `${Math.round(m / 50) * 50} m away` : `${(m / 1852).toFixed(1)} nm away`;
    return `${FEATURE_LABEL[t.f]} ${dist}`;
  }

  /** "Falling tide (Mayport, low 2:14 PM): fish pull to channel edges and creek mouths (+8% here)." */
  function tideLine(t) {
    const name = String(t.station.name || 'nearest station').replace(/\s*\([^)]*\)/g, '').trim();
    const time = t.next.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const pct = Math.round((t.k - 1) * 100);
    const what = t.falling ? 'fish pull to channel edges, creek mouths and deeper holes' : 'fish push up onto marsh edges, oyster bars and grass flats';
    return `${t.falling ? 'Falling' : 'Rising'} tide (${name}, ${t.nextKind} ${time}): ${what}${pct ? ` (${pct > 0 ? '+' : ''}${pct}% here)` : ''}.`;
  }

  /** Info-sheet HTML for a tap, plus the ids it covered (so the offshore card can skip them). */
  async function explainAt(lon, lat) {
    const ids = activeIds();
    if (!ids.length) return null;
    const near = tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6); // two or more on a tile edge
    if (!near.length) return null;
    try { await Promise.all(near.map(loadTile)); } catch { return null; }
    const c = cellAt(lon, lat);
    if (!c) return null;
    const cell = cellOf(c.tile, c.i);
    const blockedBy = restrictedAt(c.lon, c.lat);
    if (blockedBy) {
      return { html: `<div class="hs"><div class="hs-card"><h3>Restricted area</h3><p class="hs-warn">${esc(blockedBy.name || 'Restricted area')} (${esc(blockedBy.rule || 'federal rule')}): no entering, anchoring or fishing. No hot spots are shown here.</p></div></div>`, ids };
    }
    const ak = areaIndexAt(CA, c.lon, c.lat);
    if (ak >= 0 && ids.every((id) => areaCloses(CA, ak, id, hotspots.month))) {
      const a = CA.areas[ak];
      return { html: `<div class="hs"><div class="hs-card"><h3>Closed area</h3><p class="hs-warn">${esc(a.name)} is closed to ${esc(a.label || 'fishing')}${a.months?.length && a.months.length < 12 ? ` in ${esc(areaLabel(a).slice(a.name.length + 2, -1))}` : ''}. No hot spots are shown here for the fish you picked.</p>${a.text ? `<p class="hs-small hs-shut-why">${esc(a.text)}</p>` : ''}</div></div>`, ids };
    }
    refreshTideNow();
    const results = ids.map((id) => ({ id, r: evalCell(C.byId[id], R.species[id], hotspots.month, c.lon, c.lat, cell, true) }))
      .filter((x) => x.r).sort((a, b) => b.r.score - a.r.score);
    if (!results.length) return null;
    const minS = hotspots.minScore ?? 40;
    const kb = await loadTackle(null, base);
    let h = '<div class="hs">';
    h += await tideHTML(lon, lat).catch(() => ''); // once per card: tide stage at the nearest station
    for (const { id, r } of results) {
      const spRule = R.species[id], raw = C.byId[id].raw;
      const cls = r.score >= PRIME ? 'prime' : r.score >= 75 ? 'very good' : r.score >= 60 ? 'good' : r.score >= minS ? 'fair' : 'low';
      const cold = r.lethal || r.coldStress;
      let warn = r.lethal ? '<p class="hs-warn">Cold stress: water near here is at or below the cold-kill level for this fish. Leave fish in their deep refuges alone.</p>' : '';
      warn += r.notes.map((n) => `<p class="${n.warn ? 'hs-warn' : 'hs-small'}">${esc(n.text)}${n.link ? ` <a href="${esc(n.link)}" target="_blank" rel="noopener">FWC red tide map</a>` : ''}</p>`).join('');
      if (r.tide && !cold) warn += `<p class="hs-small hs-tide">${esc(tideLine(r.tide))}</p>`;
      const top = r.terms.slice(0, 2), whyF = (f) => spRule.why_by_region?.[r.region]?.[f] ?? spRule.why?.[f];
      const why = top.length ? `${top.map((t) => featureText(t)).join(', ')}. ${top.map((t) => whyF(t.f)).filter(Boolean).join(' ')}`
        : 'no mapped grass, oysters, marsh edge, docks, bridges, rocks or drop-offs close by.';
      const seen = catchLine(raw.common_name.replace(/\s*\(.*\)$/, '').toLowerCase(), r.catches, r.catchYears);
      const lim = [];
      if (r.depthR < 0.6 && Number.isFinite(cell.depth)) lim.push(cell.depth < r.params.depth.opt_min ? `shallower than they like right now (chart depth band about ${Math.max(1, Math.round(cell.depth))} ft)` : `deeper than they like right now (chart depth band about ${Math.round(cell.depth)} ft)`);
      if (r.season < SEASON_GATE) lim.push('not their season in this area');
      else if (r.season < 0.6 && spRule.season_by_region?.[r.region]) lim.push('most of these fish are somewhere else this time of year');
      if (r.rare) lim.push(rareText(r.rare));
      if (r.pull < 0.85 && r.params.inletPull?.why) lim.push(r.params.inletPull.why);
      if (r.temp < 0.7 && Number.isFinite(r.sstF)) lim.push(`water near ${Math.round(r.sstF)}°F is outside their comfort range`);
      // tiles keep one depth per cell, mostly the middle of the chart's depth band (e.g. 12-18 ft -> ~15 ft)
      const spot = (r.params.why.length ? `<p class="hs-small">${esc(r.params.why.join(' '))}${r.cold ? ' (water is cold, so the winter pattern is used)' : ''}</p>` : '')
        + (seen ? `<p class="hs-small">${esc(seen)}</p>` : '')
        + `<p class="hs-small">Chart depth here: ${Number.isFinite(cell.depth) ? `about ${Math.max(1, Math.round(cell.depth))} ft at low tide (middle of the chart's depth band)` : 'unknown'}. Habitat maps: FWC-FWRI and NOAA charts.</p>`;
      h += fishCardHTML({ id, name: raw.common_name, score: r.score, cls, pill: seasonPillHTML(r.season), conf: spRule.confidence || 'medium', region: r.region, lon, lat, month: hotspots.month,
        warn, why, limiting: lim.join('; '), spot, reg: raw.regulatory_note, ...cardParts(raw, r.region, hotspots.month, cold, cell.depth, guideRegion(r.region, lon, lat)) }, { guide, kb, cold });
    }
    const links = (rules.regulations_reminder?.links || []).slice(0, 2);
    h += `<p class="hs-rules">Rules: confirm in the FWC Fish Rules app or with FWC and NOAA before you keep a fish. ${links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>`;
    h += '</div>';
    return { html: h, ids: results.map((x) => x.id) };
  }

  // the same folded parts as the offshore card: how to catch it, season and where to look, what it eats
  function cardParts(raw, region, month, cold = false, depth = null, area = region) {
    const web = hotspots.foodHTML?.(raw.id, region, month, depth); // the food web, from the same place as the offshore card
    const g = guideParts(guide, raw.id, area, month, { skipWants: !!web });
    const forage = (raw.forage || []).filter((f) => !f.months || f.months.includes(month)).flatMap((f) => f.items || []);
    const tech = (raw.techniques || []).filter((t) => (!t.months || t.months.includes(month)) && (!t.regions || !region || t.regions.includes(region)) && !catchLines(guide, raw.id, area, month).length);
    let how = '';
    if (tech.length && !cold) how += `<p><strong>How people catch them:</strong> ${esc(tech[0].text)}${tech[0].confidence ? ` <span class="hs-conf">(${esc(tech[0].confidence)} confidence)</span>` : ''}</p>`;
    if (raw.release_tip && !guide?.fish[raw.id]?.release) how += `<p><strong>Releasing:</strong> ${esc(raw.release_tip)}</p>`;
    how += g.how + '<p class="hs-small">Moving water around inlets, passes and creek mouths usually fishes best. Tide times are predictions; wind can change them.</p>';
    return { how, where: g.where, food: web || (forage.length ? `<p><strong>Feeding on now:</strong> ${esc([...new Set(forage)].join(', '))}.</p>` : '') };
  }

  function emit() { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

  async function refreshSST() {
    const get = async (fn) => { try { return (await fn?.()) || null; } catch { return null; } };
    const [sst, modInputs, tides] = [await get(opts.getSST), await get(opts.getModInputs),
      await get(opts.getTides || (() => fetch(base + 'sat/tides_latest.json').then((r) => (r.ok ? r.json() : null))))];
    model.setInputs({ sst, modInputs, tides });
  }

  let timer = null;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(update, 120); };
  map.on('moveend', schedule);
  hotspots.onChange(schedule);
  await refreshSST();
  schedule();
  // tide shading follows the clock while the map sits still (tablet left on the console):
  // every 10 minutes, redraw only when a station's stage has moved on
  if (typeof document !== 'undefined' && !opts.now) setInterval(() => {
    if (!model.hasTides || document.hidden) return;
    const was = model.tideSig; refreshTideNow();
    if (model.tideSig !== was) schedule();
  }, 600000);

  return {
    get spots() { return spots; },
    /** Score histogram of the cells in view (for checks). */
    histogram() { const h = new Array(11).fill(0); if (last) for (let k = 0; k < last.score.length; k++) if (last.best[k] !== 255) h[Math.min(10, Math.floor(last.score[k] / 10))]++; return h; },
    get active() { return visible(); },
    covers: (id) => inshoreIds.has(id),
    /** Chart depth (ft, low tide) of the inshore cell here if its tile is loaded, else null. */
    chartDepthAt(lon, lat) {
      const c = cellAt(lon, lat);
      if (!c) return null;
      const q = c.tile.planes[index.channels.indexOf('depth')][c.i];
      return q === 255 ? null : q / 4;
    },
    /** One-line hint for the top spots card when an inshore fish is picked but the map is zoomed out. */
    hint() {
      const ids = activeIds();
      if (ids.length && tooMany && map.getZoom() >= INSHORE_MIN_ZOOM) return 'Zoom in a little for inshore spots.';
      if (!ids.length || map.getZoom() >= INSHORE_MIN_ZOOM) return '';
      const names = ids.slice(0, 2).map((id) => (C.byId[id]?.common || id).replace(/\s*\(.*\)$/, '').toLowerCase());
      return `Zoom in on a bay, river or the ICW to see inshore spots for ${names.join(' and ')}${ids.length > 2 ? ' and more' : ''}.`;
    },
    speciesIds: [...inshoreIds],
    explainAt,
    /** Is this spot in a mapped bay, river or creek cell? (Trip reports round those spots more finely.) */
    async isInshore(lon, lat) {
      await Promise.all(tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6).map(loadTile));
      return !!cellAt(lon, lat);
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async refresh() { await refreshSST(); schedule(); },
    update: schedule,
    stats: () => ({ cells: index.cells, tiles: index.tiles.length, cached: model.tiles.size, ms: lastMs, tooMany }),
    /** Checks and dev scripts only: the real scoring path on cells of a tile. */
    _debug: { evalCell, cellOf, cellAt, loadTile, tilesIn, lonOf, latOf, fineAt, findSpots, scoreTile, update, refreshTideNow, nearestStation, rules: R, C, MAX_VIEW_TILES },
  };
}

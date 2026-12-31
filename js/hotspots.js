// Fish hot spots: per-species habitat scores drawn on the map, with plain-language reasons.
//
// const hs = await initHotspots(map, { getInputs, beforeLayerId });
//   getInputs: async () => ({ sst, front, chl, edge, chlAgeDays }) where each grid is
//     { north, south, west, east, width, height, data } (row 0 = north) or null:
//       sst   data Float32Array  °F, NaN = none
//       front data Int8Array     -100..100 (sign = warm/cold side), 0 = none
//       chl   data Float32Array  mg/m³, NaN = none
//       edge  data Uint8Array    0..100 chlorophyll-edge score, 255 = none
//       sarg  data Uint8Array    0..100 Sargassum (weedline) density, 255 = none (optional)
//     chlAgeDays: age in days of the chlorophyll image (lowers confidence when > 3)
//     sargDate: YYYY-MM-DD of the Sargassum image (shown on the card)
import { GRID, WEST_GRID, compileRules, regionOf, localSeason, localTier, subareaOf, packStructures, explainParts, SURVEY_CARD_NM, confName, SEASON_GATE, seasonBadge, SEASON_BADGE_TEXT } from './hotspot-engine.js';
import { areaLabel, compileClosedAreas, stayOutAt } from './closed-areas.js';
import { loadDepthGrid } from './depth.js';
import { readTwice, renderMercator, showCanvas, makeLUT, rgba } from './raster.js';
import { preloadConditions, speciesNotesHTML } from './conditions.js';
import { preloadClosedSeasons, closedSeasonHTML, closureFor, cardDate, isoDate } from './closed-seasons.js';
import { rulesBlock, rulesFold, keepAt, checkLabel, askWho } from './fishrules.js';
import { STATES, regionFor } from './staterules.js';
import { compileSurvey, surveyNear } from './survey.js';
import { foodNow, baitsNow, schoolsNow, sourcesOf } from './foodweb.js';
import { loadGuide, guideParts, guideRegion, catchLines, tempLines } from './fishguide.js';
import { fishCardHTML, stateCardHTML, loadTackle } from './fishcard.js';
import { initWestScores } from './hotspots-west.js';
import { moreHTML } from './more.js';
import { bottomBite } from './bottomtemp.js';
import { HEAT_STOPS } from './map-theme.js';
import { TOP_SCORE } from './score-scale.js';

const LAYER_ID = 'hotspots';
const REEF_MIN_VISITS = 3, REEF_FISH = 5, REEF_BAIT = 'tomtate'; // "This reef" card: visits before counts mean much, fish listed
// Small fish, or ones few people drop a line for: never one of the fish on that card, so they don't push snapper and grouper off it.
const REEF_SIDE = [REEF_BAIT, 'sand_perch', 'spottail_pinfish', 'bluestriped_grunt', 'french_grunt', 'margate', 'knobbed_porgy', 'whitebone_porgy', 'queen_triggerfish', 'atlantic_spadefish', 'african_pompano', 'lionfish'];
const STRUCT_MIN = 60; // structures scoring at least this get a ring
const GROUP_LABELS = {
  offshore_pelagic: 'Offshore (blue water)',
  coastal_pelagic: 'Coastal pelagics',
  reef_bottom: 'Reef and bottom fish',
  inshore: 'Inshore and flats',
};

// Trolled fish for the trolling route: blue-water pelagics (not swordfish, a deep-drop fish)
// plus the coastal pelagics that are mainly trolled. Bottom, reef and inshore fish never are.
const TROLLED = new Set(['king_mackerel', 'spanish_mackerel', 'cero', 'bluefish', 'little_tunny', 'great_barracuda']);
const NOT_TROLLED = new Set(['swordfish']);

// heat colors live with the other map colors (js/map-theme.js); re-exported for topspots.js and inshore.js
export { HEAT_STOPS };

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Small pill for the season this month: "Hot month" (0.75+) or "Slow month" (0.4-0.6), else ''. */
export function seasonPillHTML(season, peak = 1) {
  const b = seasonBadge(season, peak);
  return b ? `<span class="hs-season hs-season-${b}">${SEASON_BADGE_TEXT[b]}</span>` : '';
}

// Outlines of the federal closed areas and Keys sanctuary no-take zones, always shown: red dashed line + name.
function drawClosedAreas(map, data) {
  if (!data?.areas || map.getSource('closed-areas')) return;
  const features = data.areas.map((a) => ({ type: 'Feature', properties: { name: areaLabel(a), tag: a.tag || (a.rule === 'no_entry' ? 'no entry' : 'closed area') }, geometry: { type: 'Polygon', coordinates: [a.ring, ...(a.holes || [])] } }));
  map.addSource('closed-areas', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  const before = map.getLayer('tap-point') ? 'tap-point' : undefined;
  map.addLayer({ id: 'closed-areas-fill', type: 'fill', source: 'closed-areas', minzoom: 6, paint: { 'fill-color': '#c62828', 'fill-opacity': 0.06 } }, before);
  map.addLayer({ id: 'closed-areas-line', type: 'line', source: 'closed-areas', minzoom: 6, paint: { 'line-color': '#c62828', 'line-width': 2, 'line-dasharray': [4, 2] } }, before);
  map.addLayer({ id: 'closed-areas-label', type: 'symbol', source: 'closed-areas', minzoom: 8, layout: { 'text-field': ['concat', ['get', 'name'], '\n', ['get', 'tag']], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'symbol-placement': 'point' },
    paint: { 'text-color': '#b71c1c', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } }, before);
}

export async function initHotspots(map, opts = {}) {
  const getInputs = opts.getInputs || (async () => ({}));
  const base = opts.base || 'data/';
  // the water data takes the longest, so it is asked for first; nothing below waits for it until a score is wanted
  const firstInputs = readInputs();
  const [rules, structFC, grid, closedAreas, survey, web, fill, grades, guide, inshoreIndex, inshoreRules, salt, waters, best, inshoreSurvey] = await Promise.all([
    readTwice(base + 'hotspot-rules.json', (r) => r.json()),
    opts.structures || readTwice(base + 'structures.json', (r) => r.json()),
    loadDepthGrid(base), // the copy js/depth.js already reads for tapped depths
    // federal closed areas (MPAs, Oculina, Madison-Swanson...): optional, the map still works without them
    fetch(base + 'closed-areas.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // what survey crews caught on and around each reef: optional, reef fish fall back to habitat alone
    fetch(base + 'reef-survey.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // what each fish eats and where that food is by month (cards only, never the score)
    fetch(base + 'food-web.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // points spread over mapped reef and hard bottom: optional
    fetch(base + 'reef-fill.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // how good the source behind each rule value is: without it nothing counts as well sourced, so no score passes 74
    readTwice(base + 'source-grades.json', (r) => r.json()).catch(() => null),
    loadGuide(base), // what to look for by month (cards only, never the score)
    // bays, rivers and beaches: optional, without them the half-mile grid scores that water too
    fetch(base + 'inshore/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(base + 'inshore-rules.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // fresh, mixed and salty water: optional, without it sea fish score up the rivers
    readTwice(base + 'salinity-zones.json', (r) => r.json()).catch(() => null),
    // bay and beach fish that aren't caught far offshore: optional, without it they score out there on depth alone
    readTwice(base + 'fish-waters.json', (r) => r.json()).catch(() => null),
    readTwice(base + 'fish-best-water.json', (r) => r.json()).catch(() => null), // which side of the state line boats catch each fish on
    readTwice(base + 'inshore-survey.json', (r) => r.json()).catch(() => null), // where FWC nets caught each inshore fish
  ]);
  if (inshoreRules && inshoreSurvey) inshoreRules.survey = inshoreSurvey;
  if (salt) rules.salt = salt;
  if (waters) rules.waters = waters;
  if (best) rules.bestWater = best;
  if (grades) rules.trust = grades.trust;
  const C = compileRules(rules);
  const S = packStructures(structFC, fill);
  preloadConditions(base); // wind and tide files, cached for offline use
  preloadClosedSeasons(base); // closed-season notes (kept current by the daily FWC rules check)
  const { values: depthData, ...depthHdr } = grid;

  const worker = new Worker(new URL('./hotspot-worker.js', import.meta.url), { type: 'module' });
  // its file, or one it needs, was dropped on the way (index.html). A mistake inside the code comes with a message: opening again won't help that
  worker.onerror = (e) => { if (!e.message) window.helperMissing?.('Hot spots'); };
  let reqSeq = 0;
  const pending = new Map();
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'error') console.error('hotspot worker:', m.message);
    const p = pending.get(m.reqId ?? m.type);
    if (p) { pending.delete(m.reqId ?? m.type); m.type === 'error' ? p.reject(new Error(m.message)) : p.resolve(m); }
  };
  const call = (msg, transfer = []) => new Promise((resolve, reject) => {
    const reqId = msg.type === 'init' ? 'ready' : ++reqSeq;
    pending.set(reqId, { resolve, reject });
    worker.postMessage({ ...msg, reqId }, transfer);
  });
  // messages are handled in order, so nothing has to wait for the worker to finish setting up
  call({ type: 'init', rules, depth: { hdr: depthHdr, data: depthData }, structures: S, closedAreas, survey,
    inshore: inshoreIndex && inshoreRules ? { index: inshoreIndex, R: inshoreRules, base: new URL(base, document.baseURI).href } : null }).catch(() => {});
  drawClosedAreas(map, closedAreas);
  const V = compileSurvey(survey);

  // ---- state ----
  const state = {
    selected: new Set(),
    month: new Date().getMonth() + 1,
    on: true,
    opacity: 0.75,
    last: null, // last scored result
    lastFor: '', // the fish and month `last` is for
  };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => { try { fn(controller); } catch (e) { console.error(e); } });

  // ---- drawing ----
  // heat map: pale yellow (just made the cut) through orange to deep red (best water)
  const lut = makeLUT(HEAT_STOPS, 255);
  const gridDef = { north: GRID.north, south: GRID.south, west: GRID.west, east: GRID.east, width: GRID.width, height: GRID.height };
  // Reefs, wrecks and hard bottom that score well get a heat-colored ring, because a
  // reef fish hot spot is often a single structure, too small to see in the heat map.
  const STRUCT_ID = 'hotspot-structs';
  const heatExpr = ['interpolate', ['linear'], ['get', 's'], ...HEAT_STOPS.flatMap(([t, c]) => [C.minScore + t * (TOP_SCORE - C.minScore), c])];
  // Display only: the reef fish score is on the grid; the ring marks the reefs that earn it.
  // r.ring[k] (from the worker) = the cell score when structure k is a candidate for the fish that
  // scores best there, else 0, so no-take reefs and wrong-type structures never get a ring.
  function drawStructs(r) {
    const feats = [];
    if (r && r.ring && state.selected.size && state.on) {
      for (let k = 0; k < S.own; k++) { // no rings on fill points: they are area, not single spots
        const sc = r.ring[k];
        if (sc >= STRUCT_MIN) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [S.lon[k], S.lat[k]] }, properties: { s: sc } });
      }
    }
    ringLayer(STRUCT_ID, feats);
  }
  function ringLayer(id, feats) {
    const data = { type: 'FeatureCollection', features: feats };
    if (map.getSource(id)) map.getSource(id).setData(data);
    else {
      map.addSource(id, { type: 'geojson', data });
      map.addLayer({ id, type: 'circle', source: id, layout: { 'circle-sort-key': ['get', 's'] }, paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 5, 9, 9, 12, 13],
        'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': heatExpr,
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 10, 4],
      } });
    }
    map.setLayoutProperty(id, 'visibility', feats.length ? 'visible' : 'none');
  }

  function draw() {
    const r = state.last;
    drawStructs(r);
    if (!r || !state.selected.size) {
      if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', 'none');
      return;
    }
    const rendered = renderMercator(gridDef, heatColor(r.score, r.conf));
    showCanvas(map, LAYER_ID, rendered, opts.beforeLayerId, { 'raster-opacity': state.opacity, 'raster-resampling': 'linear' });
    map.setLayoutProperty(LAYER_ID, 'visibility', state.on ? 'visible' : 'none');
    map.setPaintProperty(LAYER_ID, 'raster-opacity', state.opacity);
  }
  function heatColor(score, conf) {
    const W = GRID.width;
    return (i) => {
      const s = score[i];
      if (!s) return 0;
      const t = Math.max(0, Math.min(1, (s - C.minScore) / (TOP_SCORE - C.minScore)));
      const c0 = lut[Math.round(t * 255)];
      const c = ((c0 & 0x00ffffff) | (Math.round(140 + 115 * t) << 24)) >>> 0;
      const lvl = conf[i];
      if (lvl >= 2) return c;
      if (lvl === 1) return ((c & 0x00ffffff) | (153 << 24)) >>> 0; // 60%
      // low confidence: faint diagonal hatching
      const x = i % W, y = (i / W) | 0;
      return (((c & 0x00ffffff) | (((x + y) % 6 < 3 ? 150 : 90) << 24)) >>> 0);
    };
  }
  // the same map off Mississippi, Louisiana and Texas, for the fish tested there: starts when somebody looks that far west
  const west = initWestScores(map, { rules, base, beforeLayerId: opts.beforeLayerId, picked: () => [...state.selected], month: () => state.month, on: () => state.on, opacity: () => state.opacity, color: heatColor,
    ringLayer: (id, spots) => ringLayer(id, spots.filter((p) => p.s >= STRUCT_MIN).map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { s: p.s } }))) });

  async function readInputs() {
    try { return (await getInputs()) || {}; } catch (e) { console.warn('hot spot inputs unavailable', e); return {}; }
  }
  // The water data the scores use. Asked for once and shared; every score, tap and ranking waits for it, so none is
  // ever worked out without it. Two refreshes at the same time: the later one's data ends up in the worker.
  let inputsJob = null, reading = firstInputs;
  function pushInputs() {
    const mine = sendInputs(reading || readInputs()).catch((e) => { if (inputsJob === mine) inputsJob = null; throw e; });
    reading = null;
    return (inputsJob = mine);
  }
  const inputsReady = async () => { let j; do { j = inputsJob || pushInputs(); await j; } while (inputsJob !== j); };
  let sent = Promise.resolve();
  async function sendInputs(from) {
    const before = sent;
    let done;
    sent = new Promise((r) => { done = r; });
    try {
      const inp = await from;
      await before; // in the order asked
      await giveInputs(inp);
    } finally { done(); }
  }
  async function giveInputs(inp) {
    const msg = { type: 'inputs', chlAgeDays: inp.chlAgeDays || 0, ledgeBreaks: inp.ledgeBreaks || [], sargDate: inp.sargDate || '' };
    const transfer = [];
    for (const k of ['sst', 'front', 'chl', 'edge', 'sarg']) {
      const g = inp[k];
      // copy so the caller's arrays stay usable on the main thread
      msg[k] = g && g.data ? { ...g, data: g.data.slice() } : null;
      if (msg[k]) transfer.push(msg[k].data.buffer);
    }
    // written modifiers (js/modifiers.js): daily SST history, date of the SST in use, red tide samples
    msg.sstHist = (inp.sstHist || []).filter((h) => h?.grid?.data).map((h) => ({ date: h.date, grid: { ...h.grid, data: h.grid.data.slice() } }));
    msg.sstHist.forEach((h) => transfer.push(h.grid.data.buffer));
    msg.sstDate = inp.sstDate || null;
    // chlorophyll cloud-gap fill (js/satellite.js loadChlBack): older value per cell + hours before today's image
    const cb = inp.chlBack;
    msg.chlBack = cb?.grid?.data && cb.lag ? { ...cb.grid, data: cb.grid.data.slice(), lag: cb.lag.slice() } : null;
    if (msg.chlBack) transfer.push(msg.chlBack.data.buffer, msg.chlBack.lag.buffer);
    msg.chlTime = inp.chlTime || null;
    msg.redTide = inp.redTide || null;
    // tide times for the inshore score, the same file the inshore card reads
    msg.tides = await fetch(base + 'sat/tides_latest.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    await call(msg, transfer);
  }

  let scoring = null, again = false;
  const wanted = () => `${[...state.selected].sort().join()}|${state.month}`;
  async function recompute() {
    west?.update();
    if (scoring) { again = true; return scoring; }
    scoring = (async () => {
      do {
        again = false;
        await inputsReady();
        if (!state.selected.size) { state.last = null; state.lastFor = ''; draw(); break; }
        const want = wanted();
        const res = await call({ type: 'score', ids: [...state.selected], month: state.month });
        state.last = res;
        state.lastFor = want;
        draw();
      } while (again);
    })();
    try { await scoring; } catch (e) {
      if (state.lastFor !== wanted()) { state.last = null; state.lastFor = wanted(); } // nobody is left waiting, or shown another fish's scores
      throw e;
    } finally { scoring = null; emit(); }
  }

  // ---- explanation HTML ----
  const regsText = rules.regulations_reminder?.text || '';
  const regsLinks = (rules.regulations_reminder?.links || []).slice(0, 2);
  // research bookkeeping like "(not verified)" or "(general knowledge, not sourced)" is for us, not the card
  const TAG_RE = /\s*\((?=[^)]*\b(?:verified|sourced|general|lead only|estimate)\b)[^)]*\)/gi;
  const clean = (t) => String(t || '').replace(TAG_RE, '').trim();
  // The fish card's folded parts, by question: how to catch it, season and where to look, what it eats (HTML)
  function speciesParts(sp, region, month, { cold = false, depth = null, area = region } = {}) {
    const raw = sp.raw, web1 = foodWebHTML(sp.id, region, month, depth, area);
    const g = guideParts(guide, sp.id, area, month, { skipWants: !!web1 });
    const forage = (raw.forage || []).filter((f) => !f.months || f.months.includes(month)).flatMap((f) => f.items || [])
      .map(clean).filter((f) => f && !/^not sourced$/i.test(f));
    const tech = (raw.techniques || []).filter((t) => (!t.months || t.months.includes(month)) && (!t.regions || !region || t.regions.includes(region)));
    // the graded guide line replaces the older unrated one
    const old = tech.length && !cold && !catchLines(guide, sp.id, area, month).length
      ? `<p><strong>How people catch them:</strong> ${esc(clean(tech[0].text))}${tech[0].confidence ? ` <span class="hs-conf">(${esc(tech[0].confidence)} confidence)</span>` : ''}</p>` : '';
    const rel = raw.release_tip && !guide?.fish[sp.id]?.release ? `<p><strong>Releasing:</strong> ${esc(raw.release_tip)}</p>` : '';
    return {
      how: old + rel + g.how,
      where: speciesNotesHTML(sp.id, month) + g.where + (raw.caveats ? `<p class="hs-small">${esc(raw.caveats)}</p>` : ''),
      food: web1 || (forage.length ? `<p><strong>Feeding on now:</strong> ${esc([...new Set(forage)].join(', '))}.</p>` : ''),
    };
  }
  // what it eats, which of that is around here now, does it follow its food, how it picks a reef
  function foodWebHTML(id, region, month, depth, area = region) {
    const f = web?.fish[id];
    if (!f) return '';
    const now = foodNow(web, id, region, month, depth), baits = baitsNow(web, id, region, month, depth, 3);
    let h = `<p><strong>Eats:</strong> ${esc(f.diet)}</p>`;
    if (now.length) h += `<p><strong>Food around here in ${MONTHS_LONG[month - 1]}:</strong> ${esc(now.slice(0, 5).map((x) => x.name).join(', '))}.${baits.length ? ` <strong>Bait that copies it:</strong> ${esc(baits.join('; '))}.` : ''}</p>`;
    h += `<p><strong>Does it follow its food?</strong> ${esc(f.follows_food || 'Not known. We found no study that says.')}</p>`;
    if (f.finds_its_rock) h += `<p><strong>How it picks a spot:</strong> ${esc(f.finds_its_rock)}</p>`;
    if (f.bottom_temp && !tempLines(guide, id, area).length) h += `<p><strong>Bottom temperature:</strong> ${esc(f.bottom_temp)}</p>`;
    if (f.feeds) h += `<p><strong>When and where it feeds:</strong> ${esc(f.feeds)}</p>`;
    const src = sourcesOf(web, id).map((s) => (s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">${esc(s.label)}</a>` : esc(s.label)));
    // whose stomachs: said last, in small print, so the food and the bait stay in view
    return h + `<p class="hs-small">Stomachs checked: ${esc(f.diet_basis.replace(/\.$/, ''))}.</p><p class="hs-small">From: ${src.join('; ')}.</p>`;
  }

  /**
   * "This reef in July": for a tapped reef, wreck or surveyed spot, whatever fish is picked. The reef fish that fit it
   * or were caught here, the bait for each this month, and the bait schools around. '' away from reefs and inside no-take zones.
   */
  async function reefHTML(lon, lat, depth, onReef, bottom = null) {
    const region = C.regions[regionOf(C, lon, lat)]?.id;
    if (!region || !web) return '';
    const month = state.month, near = surveyNear(V, region, lon, lat, depth, SURVEY_CARD_NM);
    if (!onReef && !near) return '';
    const ids = Object.keys(web.fish).filter((id) => !REEF_SIDE.includes(id) && C.byId[id]?.group === 'reef_bottom' && !C.byId[id].infoOnly);
    await inputsReady();
    const res = await call({ type: 'explain', lon, lat, ids, month });
    // caught here first (share of visits), then the fish whose habitat fits best
    const seen = (id) => (near?.visits >= REEF_MIN_VISITS ? (near.fish[id] || 0) / near.visits : 0);
    const rows = res.results.filter((r) => r.score >= C.minScore).sort((a, b) => seen(b.id) - seen(a.id) || b.fine - a.fine).slice(0, REEF_FISH);
    if (!rows.length) return '';
    const trap = near?.area.kind === 'trapcam', camera = near?.area.kind === 'camera', today = month === new Date().getMonth() + 1;
    // the published season dates, plus the closed-season calendar
    const ruleTag = (id) => {
      const k = keepAt(id, { region, lon, lat }, false, isoDate(cardDate(month)));
      if (k === 'closed' || closureFor(id, { region, lon, lat }, cardDate(month))) return ` <span class="hs-closed">Closed${today ? ' now' : ''}: release only</span>`;
      if (k === 'unset') return ' <span class="hs-closed">No season announced yet</span>';
      return k === 'check' && today ? ` <span class="hs-closed">${esc(checkLabel(id, { region, lon, lat }))}</span>` : '';
    };
    let h = '<ul class="hs-reef-list">' + rows.map((r) => {
      const count = seen(r.id) ? ` <span class="hs-conf">${trap ? 'caught or seen on' : 'seen on'} ${near.fish[r.id]} of ${near.visits} survey ${trap ? 'trap sets' : camera ? 'camera drops' : 'dives'}</span>` : '';
      return `<li><strong>${esc(C.byId[r.id].common)}</strong>${ruleTag(r.id)}${count}<br>Bait: ${esc(baitsNow(web, r.id, region, month, depth || r.depth).join('; ') || 'no data for this depth')}</li>`;
    }).join('') + '</ul>';
    if (seen(REEF_BAIT)) h += `<p><strong>Food living on this reef:</strong> tomtates, a small grunt that grouper and snapper eat, ${trap ? 'caught or seen on' : 'seen on'} ${near.fish[REEF_BAIT]} of ${near.visits} ${trap ? 'trap sets' : 'dives'}.</p>`;
    // today's model estimate says nothing about another month
    if (bottom && today) h += `<p><strong>Bottom water${bottom.old ? '' : ' now'}:</strong> about ${Math.round(bottom.f)} °F (NOAA model${bottom.old ? `, ${Math.round(bottom.ageH / 24)} days old` : ''}). ${esc(bottomBite(rows.map((r) => r.id)))}</p>`;
    const schools = schoolsNow(web, region, month, depth || rows[0].depth);
    h += schools.length ? `<p><strong>Bait schools usually around:</strong> ${esc(schools.map((s) => s.name + (s.level === 3 ? ' (peak)' : '')).join(', '))}. If you mark or catch them here, a live one is worth a drop.</p>`
      : '<p>No bait school is known to be common at this depth this month.</p>';
    h += `<p class="hs-small">${near ? `Survey counts are within ${SURVEY_CARD_NM} nm, ${near.area.years.join('-')}${trap ? ', spring to fall only, fish of any size' : camera ? '; only red, vermilion and lane snapper, gag and red grouper were listed' : '; for snappers, grouper, hogfish and triggerfish only good-sized fish count'}. ` : 'No survey crew has worked this spot; these fish are the best fit for its depth and bottom. '}Bait comes from stomach studies and where each food is by month; many months are estimates. With natural bait on a reef, use circle hooks.</p>`;
    return moreHTML(`This reef in ${MONTHS_LONG[month - 1]}: fish and bait`, h + rulesLine({ region, lon, lat }), { sub: true, cls: 'hs-reef' });
  }
  // see-and-release fish: the same folds as a scored fish, without a score
  function infoMore(sp, region) {
    const p = speciesParts(sp, region, state.month);
    return moreHTML('See more', moreHTML('How to handle it', p.how, { sub: true }) + moreHTML('Season and where to look', p.where, { sub: true }) + moreHTML('What it eats', p.food, { sub: true }));
  }
  // What "low / medium confidence" means, in one line
  const CONF_TEXT = {
    low: 'Low confidence: research on this fish is thin, or today\'s satellite data here is old or patchy, so treat the score as a rough guide.',
    medium: 'Medium confidence: studies and agency data cover this fish fairly well, but some values are estimates or today\'s data here is a bit old.',
    high: 'High confidence: well studied; the rule values come from strong sources.',
  };
  // written modifier notes (cold stress, red tide, upwelling, tarpon arrival, mullet run)
  function modNotesHTML(notes) {
    return (notes || []).map((n) => `<p class="${n.warn ? 'hs-warn' : 'hs-small'}">${esc(n.text)}${n.link ? ` <a href="${esc(n.link)}" target="_blank" rel="noopener">FWC red tide map</a>` : ''}</p>`).join('');
  }
  function rulesLine(water) {
    if (STATES[regionFor(water)]) return `<p class="hs-rules">Rules: confirm with ${esc(askWho(water))}, and NOAA for federal water, before you keep a fish.</p>`;
    return `<p class="hs-rules">Rules: confirm in the FWC Fish Rules app or with FWC and NOAA before you keep a fish. ${regsLinks.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>`;
  }

  async function explainAt(lon, lat, skip = null) {
    if (!state.selected.size || !state.on) return null;
    const ids = [...state.selected].filter((id) => !skip || !skip.includes(id));
    if (!ids.length) return null;
    await inputsReady();
    const res = await call({ type: 'explain', lon, lat, ids, month: state.month });
    const shown = res.results.filter((r) => !r.inshore && (r.score >= C.minScore || r.gateLethal < 1 || r.coldStress)).slice(0, rules.scoring.display?.max_species_per_cell_in_list || 5);
    const info = ids.map((id) => C.byId[id]).filter((sp) => sp?.infoOnly);
    const closedNote = res.closed?.ids.length
      ? `<p class="hs-warn"><strong>Closed area: ${esc(res.closed.name)}.</strong> ${esc(res.closed.text)} Closed here for: ${esc(res.closed.ids.map((id) => C.byId[id]?.common || id).join(', '))}. <span class="hs-small">(${esc(res.closed.cite)}; check ${/^FWC/.test(res.closed.cite) ? 'FWC' : 'NOAA Fisheries'} before fishing near the line.)</span></p>`
      : '';
    if (!shown.length && !info.length && !closedNote) return null;
    let h = '<div class="hs">' + closedNote;
    const kb = await loadTackle(grades, base);
    for (const r of shown) {
      const sp = C.byId[r.id];
      const p = explainParts(C, sp, r);
      const cold = p.cold || p.coldStress;
      let warn = p.cold ? '<p class="hs-warn">Cold stress: water here is near the cold-kill level for this fish. Please leave them alone until the water warms up.</p>' : '';
      warn += modNotesHTML(p.notes);
      // the FWC rules box shows open/closed for TODAY; planning another month needs the closed-season calendar
      if (state.month !== new Date().getMonth() + 1 || !rulesBlock(r.id, res.region)) warn += closedSeasonHTML(r.id, { region: res.region, lon, lat }, state.month);
      const parts = speciesParts(sp, res.region, state.month, { cold, depth: r.depth, area: guideRegion(res.region, lon, lat) });
      const spot = (!p.cold && r.structName && r.structDist < 1 ? `<p class="hs-small">Nearest matching structure: ${esc(r.structName)} (${r.structDist.toFixed(2)} nm).</p>` : '')
        + `<p class="hs-small">${esc(CONF_TEXT[String(p.confidence || '').toLowerCase()] || '')}</p>`;
      h += fishCardHTML({ id: r.id, name: p.name, score: p.score, cls: p.cls || 'low', pill: seasonPillHTML(r.season, r.badge === 'uncommon' ? 0 : 1), conf: p.confidence, region: res.region, lon, lat, month: state.month,
        warn, why: p.why.join(' '), limiting: p.cold ? '' : p.limiting, spot, reg: sp.raw.regulatory_note,
        ...parts, where: (p.season ? `<p>${esc(p.season)}</p>` : '') + parts.where }, { guide, kb, cold: p.cold });
    }
    for (const sp of info) {
      h += `<div class="hs-card hs-info"><h3>${esc(sp.common)}: ${esc(sp.raw.info_label || 'see and release')}</h3><p>${esc(sp.raw.info_only_note)}</p>${sp.raw.regulatory_note ? `<p class="hs-reg">${esc(sp.raw.regulatory_note)}</p>` : ''}${rulesFold(sp.id, { region: res.region, lon, lat })}${infoMore(sp, res.region)}</div>`;
    }
    h += rulesLine({ region: res.region, lon, lat }) + '</div>';
    return h;
  }

  /** What to say instead of a list of spots off Mississippi, Louisiana and Texas: { text, line (one line, for the phone), agency }, or null anywhere else. */
  function westNote(lon, lat) {
    const s = lon < WEST_GRID.east && STATES[regionFor({ region: null, lon, lat })];
    if (!s) return null;
    const list = (a) => a.join(', ').replace(/, ([^,]*)$/, ' and $1');
    const names = (yes) => list(C.species.filter((sp) => state.selected.has(sp.id) && !!west?.scored(sp.id, lon, lat) === yes).map((sp) => sp.common.toLowerCase()));
    const yes = names(true), no = names(false);
    return { agency: s.agency, line: !yes ? 'No score here yet' : west.failed ? 'Scores did not load' : 'No list here yet: tap a ring', text: [yes && west.failed && `The scores for ${yes} off ${s.name} did not load. They try again when you move the map with signal.`,
      yes && !west.failed && `The colors and rings on the map show where to look for ${yes} off ${s.name}. There is no list of spots here yet: tap a ring to see why it is there.`,
      no && `No scores off ${s.name} yet for ${no}: not tested on enough real catches there. Tap the map for what we know.`].filter(Boolean).join(' ') };
  }

  /** The picked fish off Alabama to Texas: what that state's research and captains say, its rules, and a score for the few fish tested there. [html per fish] */
  async function stateCards(lon, lat) {
    const water = { region: null, lon, lat }, st = regionFor(water);
    if (!state.on || !STATES[st]) return [];
    const kb = await loadTackle(grades, base), ids = [...state.selected];
    let lost = false;
    const got = await west?.explain(lon, lat, ids).catch((e) => { console.warn('western scores unavailable', e); lost = true; return null; }) || new Map();
    return C.species.filter((sp) => !sp.infoOnly && state.selected.has(sp.id)).map((sp) => {
      const r = got.get(sp.id), parts = speciesParts(sp, st, state.month);
      if (!(r?.score >= C.minScore)) return stateCardHTML({ id: sp.id, name: sp.common, st, stateName: STATES[st].name, area: st, month: state.month, water, low: !!west?.scored(sp.id, lon, lat), lost, ...parts }, { guide, kb });
      const p = explainParts(west.C, west.C.byId[sp.id], r);
      const spot = (r.structName && r.structDist < 1 ? `<p class="hs-small">Nearest matching structure: ${esc(r.structName)} (${r.structDist.toFixed(2)} nm).</p>` : '')
        + '<p class="hs-small">Depths were tested on real survey catches off this coast. Which rig or reef is best was not: survey nets and long lines stay off them.</p>';
      return fishCardHTML({ id: sp.id, name: `${sp.common} off ${STATES[st].name}`, score: p.score, cls: p.cls || 'low', pill: seasonPillHTML(r.season, r.badge === 'uncommon' ? 0 : 1), conf: p.confidence, region: st, lon, lat, month: state.month,
        warn: '', why: p.why.join(' '), limiting: p.limiting, spot, ...parts, where: `<p>${esc(p.season)}</p>${parts.where}` }, { guide, kb });
    }).sort((a, b) => b.includes('/100') - a.includes('/100')); // the ones with a score first
  }

  // ---- panel entries ----
  const species = C.species.map((sp) => ({ id: sp.id, common_name: sp.common, group: sp.group, zones: sp.zones, infoOnly: sp.infoOnly }));
  const groups = Object.entries(GROUP_LABELS).map(([id, label]) => ({ id, label, species: species.filter((s) => s.group === id).map((s) => s.id) }));

  const item = {
    id: 'hotspots', label: 'Fish hot spots',
    get on() { return state.on; },
    get opacity() { return state.opacity; },
    setOn(v) { state.on = !!v; if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', state.on && state.selected.size ? 'visible' : 'none'); drawStructs(state.last); west?.paint(); emit(); },
    setOpacity(v) { state.opacity = v; if (map.getLayer(LAYER_ID)) map.setPaintProperty(LAYER_ID, 'raster-opacity', v); west?.paint(); },
  };

  function speciesItems() {
    return C.species.map((sp) => {
      const raw = sp.raw;
      const forage = (raw.forage || []).flatMap((f) => f.items || []);
      return {
        id: sp.id,
        label: raw.common_name,
        group: sp.group,
        groupLabel: GROUP_LABELS[sp.group] || sp.group,
        infoOnly: sp.infoOnly,
        infoNote: sp.raw.info_label ? `Shown for information only (${sp.raw.info_label}).` : null,
        keywords: [raw.common_name, raw.scientific_name, GROUP_LABELS[sp.group], sp.group.replace('_', ' '), ...(sp.zones || []), ...forage.map(clean)].filter(Boolean).join(' ').toLowerCase(),
        get on() { return state.selected.has(sp.id); },
        setOn(v) { controller.toggleSpecies(sp.id, v); },
      };
    });
  }

  function suggestedSpecies(lon, lat, month = state.month) {
    const reg = regionOf(C, lon, lat);
    if (reg < 0) return [];
    return C.species
      .filter((sp) => !sp.infoOnly)
      .map((sp) => ({ id: sp.id, common_name: sp.common, group: sp.group, season: localSeason(C, sp, reg, lon, lat, month) }))
      .filter((s) => s.season >= SEASON_GATE) // every fish that can show on the map here this month
      .sort((a, b) => b.season - a.season || a.common_name.localeCompare(b.common_name))
      .slice(0, 8)
      .map((s) => ({ ...s, region: C.regions[reg].id }));
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // Season for one fish at a spot this month, and its best months there (e.g. "Apr–Jun").
  function fishSeasonAt(id, lon, lat, month = state.month) {
    const sp = C.byId[id];
    const reg = regionOf(C, lon, lat);
    if (!sp || reg < 0) return null;
    const arr = localTier(C, sp, reg, lon, lat) ? sp.season[reg] : new Array(12).fill(0);
    const top = Math.max(...arr);
    const runs = [];
    if (top >= 0.5) {
      for (let m = 0; m < 12; m++) {
        if (arr[m] < top * 0.8 || arr[m] < 0.5) continue; // only months that count as in season
        const last = runs.at(-1);
        if (last && last[1] === m - 1) last[1] = m; else runs.push([m, m]);
      }
      if (runs.length > 1 && runs[0][0] === 0 && runs.at(-1)[1] === 11) { const f = runs.shift(); runs.at(-1)[1] = f[1] + 12; }
    }
    const best = runs.length && runs.length < 4 && !(runs.length === 1 && runs[0][1] - runs[0][0] >= 11)
      ? runs.map(([a, b]) => (a === b ? MONTHS[a] : `${MONTHS[a]}–${MONTHS[b % 12]}`)).join(', ') : '';
    return { season: arr[month - 1] || 0, best, monthName: MONTHS_LONG[month - 1], region: C.regions[reg].id };
  }

  /** Region id/name at lon/lat and each species' season weight (0..1) there for the month. */
  function seasonAt(lon, lat, month = state.month) {
    const reg = regionOf(C, lon, lat);
    // local: caught-here tier (0 = not caught around here, hidden from the fish list); names: local fish names
    const values = {}, local = {}, names = {};
    for (const sp of C.species) {
      local[sp.id] = reg >= 0 ? localTier(C, sp, reg, lon, lat) : 1;
      values[sp.id] = reg >= 0 ? localSeason(C, sp, reg, lon, lat, month) : 0;
    }
    if (reg < 0) return { region: null, regionName: '', areaName: '', month, values, local, names };
    Object.assign(names, C.localNames[C.regions[reg].id] || {});
    const sub = subareaOf(C, reg, lon, lat);
    return { region: C.regions[reg].id, regionName: C.regions[reg].name, areaName: sub ? sub.name : C.regions[reg].name, month, values, local, names };
  }

  let debounce = null, quiet = null;
  let shut = null; // closed areas, compiled on the first tap
  const controller = {
    species, ruleSpecies: C.species.map((sp) => sp.raw), groups, item, speciesItems, minScore: C.minScore, suggestedSpecies, explainAt, stateCards, westNote, reefHTML, foodHTML: foodWebHTML, seasonAt, fishSeasonAt,
    regions: C.regions.map((r) => ({ id: r.id, name: r.name })),
    disclaimer: rules.disclaimer,
    get selected() { return [...state.selected]; },
    get month() { return state.month; },
    get lastStats() { return state.last ? { ms: state.last.ms, ids: state.last.ids } : null; },
    /** Shallowest depth (ft) the rules allow for a fish, or null. */
    depthMin(id) { const v = C.byId[id]?.raw?.depth_ft?.min; return typeof v === 'number' ? v : null; },
    /** True for fish people catch by trolling (the trolling route only shows for these). */
    isTrolled(id) {
      const sp = C.byId[id];
      if (!sp || sp.infoOnly) return false;
      if (TROLLED.has(id)) return true;
      if (NOT_TROLLED.has(id)) return false;
      return sp.group === 'offshore_pelagic';
    },
    /** Rules depth band for a fish: { min, opt_min, opt_max, max } in feet, or null. */
    depthBand(id) { const d = C.byId[id]?.raw?.depth_ft; return d ? { ...d } : null; },
    /** A fish's entry in data/hotspot-rules.json, or null. */
    rawOf(id) { return C.byId[id]?.raw || null; },
    speciesName(id) { return C.byId[id]?.common || id; },
    /**
     * Hot spot score for any fish at a spot this month, picked on the map or not (catch log).
     * -> { region, month, env: { depth, sstF, chl }, scores: [{ id, score, structName, structDist }] }
     */
    async scoreAt(lon, lat, ids, month = state.month) {
      const ok = (ids || []).filter((id) => C.byId[id]);
      await inputsReady();
      const res = await call({ type: 'explain', lon, lat, ids: ok, month });
      return {
        region: res.region, month, env: res.env || null, closed: res.closed || null,
        scores: (res.results || []).map((r) => ({ id: r.id, score: Math.round(r.score), structName: r.structName || null, structDist: Number.isFinite(r.structDist) ? r.structDist : null })),
      };
    },
    // Latest scores for the route planner and Top spots: { grid, score, fine, best, names } or null when
    // no fish is picked. fine = unrounded score x100 plus a small tie-break (orders spots that tie).
    scoreGrid() {
      const r = state.last;
      if (!r || !state.selected.size || !state.on) return null;
      return { grid: GRID, score: r.score, fine: r.fine || null, best: r.best, ids: r.ids, names: r.ids.map((id) => C.byId[id]?.common || id), minScore: C.minScore };
    },
    /** Are the scores for the fish and month picked now still being worked out? (New water data for the same fish doesn't count.) */
    get waiting() { return state.on && state.selected.size > 0 && state.lastFor !== wanted(); },
    /** For Top spots: the reef or wreck behind each point's score ([{lon, lat, name} | null]), when the
     *  best fish there scores on structure and the reef is within about one cell. */
    async snapSpots(points) {
      if (!points?.length || !state.selected.size) return points ? points.map(() => null) : [];
      await inputsReady();
      const res = await call({ type: 'snap', points: points.map((p) => ({ lon: p.lon, lat: p.lat, fishId: p.fishId || null })), ids: [...state.selected], month: state.month });
      return res.points || [];
    },
    /** Season value (0..1) for a fish at a spot this month, for badges. */
    seasonOf(id, lon, lat, month = state.month) {
      const sp = C.byId[id], reg = regionOf(C, lon, lat);
      return sp && reg >= 0 ? localSeason(C, sp, reg, lon, lat, month) : 0;
    },
    /** The fish's best month in the region at a spot (under 0.6 = "Uncommon here"). */
    peakOf(id, lon, lat) {
      const sp = C.byId[id], reg = regionOf(C, lon, lat);
      return sp && reg >= 0 ? sp.peak[reg] : 1;
    },
    /** Score fish over all of Florida without changing the map (Plan > Best ramp). Returns { score, ids } or null. */
    async scoreOnly(ids, month = state.month) {
      const ok = ids.filter((id) => C.byId[id] && !C.byId[id].infoOnly);
      if (!ok.length) return null;
      await inputsReady();
      const res = await call({ type: 'score', ids: ok, month });
      return { score: res.score, ids: res.ids };
    },
    /** Fish to target now: each fish's best trip from a start point { lat, lon } (js/fishrank.js), unordered.
     *  limitNm: farthest run to consider (the boat's range or the run you picked), or null. far: { score, run } of the best past it. */
    async rankFish(start, month, limitNm = null) {
      await inputsReady();
      const ids = C.species.filter((sp) => !sp.infoOnly).map((sp) => sp.id);
      return (await call({ type: 'rank', ids, month, start: { lat: start.lat, lon: start.lon }, limitNm: limitNm ?? Infinity })).rows;
    },
    /** Day planner: spots to choose from for each fish, [{ id, top, pastNm, far, spots: [{ score, run, lat, lon, name, ... }] }], best pick first.
     *  limitNm: farthest run to consider (the boat's range or the run you picked), or null. far: { score, run } of the best past it.
     *  long: look past the usual run for a fish caught in this area that has nothing closer (Plan my trip). */
    async daySpots(start, ids, month, limitNm = null, long = false) {
      await inputsReady();
      return (await call({ type: 'dayspots', ids, month, start: { lat: start.lat, lon: start.lon }, limitNm: limitNm ?? Infinity, long })).rows;
    },
    /** Rough miles by water between points: nm[i][j], null where no water route is found. */
    async legs(nodes) { return (await call({ type: 'legs', nodes: nodes.map(({ lat, lon }) => ({ lat, lon })) })).nm; },
    /** Run by water in nm to every hot spot cell from a point, or from the closest of several: { D, from } (Top spots). */
    runTo(starts, capNm) { return call({ type: 'run', starts: starts.map((s) => ({ lat: s.lat, lon: s.lon })), capNm }); },
    /** Water a boat may not enter or stop in at this point today: { name, tag, text } or null (tap card). */
    stayOutAt: (lon, lat) => stayOutAt(shut ||= compileClosedAreas(closedAreas, rules), lon, lat),
    /** Fish group id (offshore_pelagic, coastal_pelagic, reef_bottom, inshore). */
    groupOf(id) { return C.byId[id]?.group || null; },
    setSelected(ids) { state.selected = new Set(ids.filter((id) => C.byId[id])); if (state.selected.size) state.on = true; return recompute(); },
    toggleSpecies(id, v) {
      if (!C.byId[id]) return;
      const on = v ?? !state.selected.has(id);
      on ? state.selected.add(id) : state.selected.delete(id);
      if (on) state.on = true;
      clearTimeout(debounce);
      debounce = setTimeout(recompute, 150);
      emit();
    },
    setMonth(m) { state.month = Math.min(12, Math.max(1, m | 0)); return recompute(); },
    async refresh() {
      if (state.selected.size) { await pushInputs(); return recompute(); }
      // no fish picked: nothing to score, so several updates in a row (as the app opens) are read once
      inputsJob = null;
      clearTimeout(quiet);
      quiet = setTimeout(() => { if (!inputsJob) pushInputs().catch(() => {}); }, 400);
      emit();
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    confName,
    destroy() { worker.terminate(); if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID); if (map.getSource(LAYER_ID)) map.removeSource(LAYER_ID); },
  };
  pushInputs().catch(() => {}); // the fish list doesn't wait for the water data
  return controller;
}

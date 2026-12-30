// Fish scores off Mississippi, Louisiana and Texas (docs/WEST.md, "Scores"). The same engine and the same worker as Florida's, a second
// copy of it on the western depth grid, started only when somebody looks there. Which fish, months and depths: the "west" block of
// data/hotspot-rules.json. Nothing here is read by Florida's scores.
import { compileRules, packStructures, WEST_GRID } from './hotspot-engine.js';
import { readTwice, renderMercator, showCanvas } from './raster.js';
import { onWest } from './west.js';

/** Florida's rules with only the western fish, areas, months and depths in them. */
export function westRules(rules) {
  const w = rules.west, ids = w.regions.map((r) => r.id);
  const species = rules.species.filter((sp) => w.species[sp.id]).map((sp) => {
    const f = w.species[sp.id], own = (k) => Object.fromEntries(ids.filter((r) => f.areas[r]?.[k]).map((r) => [r, f.areas[r][k]]));
    const pan = sp.depth_ft_by_region?.PAN; // the closest tested water, unless the state has its own
    return { ...sp,
      season: own('season'),
      depth_ft_by_region: { ...(pan && Object.fromEntries(ids.map((r) => [r, pan]))), ...own('depth_ft') },
      // surface water says little about the bottom, and leaving it out lets these scores work with no satellite picture
      uses_sst_for_scoring: false, seasonal_depth: null,
      structure: { ...sp.structure, preferred_types: [...sp.structure.preferred_types, ...f.rigs] },
      why: { ...sp.why, ...(f.structure_why && { structure: f.structure_why }), season: '' },
      why_by_region: Object.fromEntries(ids.filter((r) => f.areas[r]).map((r) => [r, { season: f.areas[r].season_why, ...(f.areas[r].depth_why && { depth: f.areas[r].depth_why }) }])),
      caveats: '',
    };
  });
  const ss = rules.scoring.structure_scoring;
  return { ...rules, species, regions: w.regions, regional_species: {}, bestWater: null, waters: null, salt: null,
    region_assignment: { priority_order: ids, fallback_max_deg: 0 },
    scoring: { ...rules.scoring, structure_scoring: { ...ss, type_quality: { ...ss.type_quality, ...w.type_quality } } } };
}

/**
 * hs: { rules, base, beforeLayerId, picked() -> ids, month(), on(), opacity(), color(score, conf) -> fn(i), ringLayer(id, features) }
 * -> { C, scored(id, lon, lat), explain(lon, lat, ids), update(), paint() }, or null when the rules have no western fish.
 */
const SLOW_MS = 4000;
export function initWestScores(map, hs) {
  if (!hs.rules.west) return null;
  const LAYER = 'hotspots-west', RINGS = 'hotspot-structs-west';
  const rules = westRules(hs.rules), C = compileRules(rules);
  let ready = null, worker = null, S = null, seq = 0, last = null, job = 0;
  const waiting = new Map();
  let failed = false, late = false; // late: still coming, but too slow for a card to wait for
  /** Start over the next time it is asked for: a download or the worker did not come. */
  function drop(e) { worker?.terminate(); worker = null; ready = null; failed = true; late = false; for (const p of waiting.values()) p.reject(e); waiting.clear(); }
  const inTime = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => { late = true; no(new Error('took too long')); }, SLOW_MS); })]).finally(() => clearTimeout(t)); };
  const call = (msg) => new Promise((resolve, reject) => { const reqId = msg.type === 'init' ? 'ready' : ++seq; waiting.set(reqId, { resolve, reject }); worker.postMessage({ ...msg, reqId }); });

  function start() {
    ready ||= (async () => {
      const at = `${hs.base}west/`;
      const [hdr, buf, places] = await Promise.all([readTwice(`${at}depth.json`, (r) => r.json()), readTwice(`${at}depth.bin`, (r) => r.arrayBuffer()), readTwice(`${hs.base}gulf-places.json`, (r) => r.json())]);
      const view = new DataView(buf), data = new Uint16Array(hdr.width * hdr.height);
      for (let i = 0; i < data.length; i++) data[i] = view.getUint16(i * 2, true);
      S = packStructures(places);
      worker = new Worker(new URL('./hotspot-worker.js', import.meta.url), { type: 'module', name: 'west' });
      worker.onerror = (e) => { e.preventDefault?.(); drop(new Error('the scoring file did not load')); };
      worker.onmessage = ({ data: m }) => {
        const k = m.reqId ?? m.type, p = waiting.get(k);
        waiting.delete(k);
        if (m.type === 'error') { console.error('western scores:', m.message); p?.reject(new Error(m.message)); } else p?.resolve(m);
      };
      await call({ type: 'init', rules, depth: { hdr, data }, structures: S, closedAreas: null, survey: null, inshore: null });
      failed = late = false;
    })().catch((e) => { drop(e); throw e; });
    return ready;
  }

  const picked = () => hs.picked().filter((id) => C.byId[id]);
  async function update() {
    const mine = ++job, ids = picked();
    if (!ids.length) { last = null; paint(); return; }
    await start();
    const r = await call({ type: 'score', ids, month: hs.month() });
    if (mine !== job) return; // another fish or month was picked meanwhile
    last = r;
    paint();
  }
  function paint() {
    const show = !!last && hs.on();
    hs.ringLayer(RINGS, show ? [...last.ring].flatMap((s, k) => (s && S.lon[k] < WEST_GRID.east ? [{ lon: S.lon[k], lat: S.lat[k], s }] : [])) : []);
    if (last) showCanvas(map, LAYER, renderMercator(WEST_GRID, hs.color(last.score, last.conf)), hs.beforeLayerId, { 'raster-opacity': hs.opacity(), 'raster-resampling': 'linear' });
    if (!map.getLayer(LAYER)) return;
    map.setLayoutProperty(LAYER, 'visibility', show ? 'visible' : 'none');
    map.setPaintProperty(LAYER, 'raster-opacity', hs.opacity());
  }
  const area = (lon, lat) => (lon < WEST_GRID.east ? rules.regions.findIndex(({ bbox: [w, s, e, n] }) => lon >= w && lon <= e && lat >= s && lat <= n) : -1);
  let on = false;
  const safe = () => { if (on) update().catch((e) => console.warn('western scores unavailable', e)); };
  onWest(() => { on = true; safe(); });
  map.on('moveend', () => { if (failed && on && hs.on()) { failed = false; safe(); } }); // no signal then may be signal now
  return {
    C, update: safe, paint,
    get failed() { return failed || late; },
    /** Does this fish get a score in this water at all? */
    scored: (id, lon, lat) => { const r = area(lon, lat); return r >= 0 && !!C.byId[id]?.season[r].some((v) => v > 0); },
    /** Map id -> what evalCell says there; a fish that has no score there is missing. Fails when the files don't come in time: a card must not wait for them. */
    async explain(lon, lat, ids) {
      const mine = ids.filter((id) => C.byId[id]);
      if (!mine.length || area(lon, lat) < 0) return new Map();
      if (late) throw new Error('still loading');
      const r = await inTime(start().then(() => call({ type: 'explain', lon, lat, ids: mine, month: hs.month() })));
      return new Map(r.results.map((x) => [x.id, x]));
    },
  };
}

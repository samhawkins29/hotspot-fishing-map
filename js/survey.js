// What survey crews really caught on and around a spot (data/reef-survey.json), used to score reef fish.
// Reef fish come back to the same reefs year after year, so past catches rank spots better than depth and
// bottom type do. Method, sources and test results: docs/FOOD-WEB.md. Pure functions, no DOM.
//
// Data: { fish: [ids], use: { region: [ids whose score uses it] }, areas: [{ id, name, kind, years, regions }],
//         cells: [[area, lat*100, lon*100, visits, shallowest ft, deepest ft, [fish index, visits with that fish, ...]], ...] }

/** Catches count fully at the spot and fade with distance: a bell curve this wide (nm), cut off at 3 widths. */
export const REACH_NM = 1;
/** Visits' worth of "just average" mixed in, so one lucky visit can't make a spot. */
export const PRIOR_VISITS = 5;
/** Most the catches may replace the habitat estimate, with many visits right there. */
export const MAX_TRUST = 0.75;
/**
 * Habitat score of a typical good reef. A surveyed reef with only the usual catches is worth this much, the same as
 * a reef nobody has surveyed, so crews' reefs and the many they never visited stay on one scale.
 */
export const TYPICAL_HABITAT = 0.8;
const CUT = 3 * REACH_NM;

const cellKey = (la, lo) => la * 100000 - lo; // one number per 0.01 degree cell (Florida: lat > 0, lon < 0)
// Rough 0.1 degree squares: most of the water has no survey in reach, and this says so without looking at every cell around.
const SQ = 10, squareKey = (la, lo) => Math.floor(la * SQ) * 100000 - Math.floor(lo * SQ);
const cosd = (d) => Math.cos(d * Math.PI / 180);

/** Totals per 0.01 degree cell from single visits: rows of { area, lat, lon, depth (ft), fish: [ids] }. */
export function packVisits(rows, fish) {
  const at = new Map(), ix = new Map(fish.map((f, i) => [f, i]));
  for (const r of rows) {
    const la = Math.round(r.lat * 100), lo = Math.round(r.lon * 100), key = `${r.area},${la},${lo}`;
    if (!at.has(key)) at.set(key, [r.area, la, lo, 0, Infinity, 0, new Map()]);
    const c = at.get(key);
    c[3]++;
    c[4] = Math.min(c[4], r.depth);
    c[5] = Math.max(c[5], r.depth);
    for (const f of new Set(r.fish)) if (ix.has(f)) c[6].set(ix.get(f), (c[6].get(ix.get(f)) || 0) + 1);
  }
  return [...at.values()].map(([a, la, lo, n, d0, d1, m]) => [a, la, lo, n, d0, d1, [...m].sort((x, y) => x[0] - y[0]).flat()])
    .sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
}

/** Prepare the data for look-ups, or null when there is none. */
export function compileSurvey(raw) {
  if (!raw?.cells?.length) return null;
  const areas = raw.areas.map((a) => ({ ...a, cells: [], at: new Map(), squares: new Set(), visits: 0, hits: new Float64Array(raw.fish.length), good: new Map() }));
  for (const [a, la, lo, n, d0, d1, h] of raw.cells) {
    const A = areas[a], c = { lat: la / 100, lon: lo / 100, n, d0, d1, hits: new Map() };
    for (let i = 0; i < h.length; i += 2) { c.hits.set(h[i], h[i + 1]); A.hits[h[i]] += h[i + 1]; }
    A.visits += n;
    A.cells.push(c);
    A.at.set(cellKey(la, lo), c);
    // every square a spot in reach can be in: CUT is well under one square, so its box touches at most four
    const ry = CUT / 60 + 0.001, rx = CUT / 60 / cosd(c.lat + ry) + 0.001;
    for (const y of [c.lat - ry, c.lat + ry]) for (const x of [c.lon - rx, c.lon + rx]) A.squares.add(squareKey(y, x));
  }
  const areaOf = {};
  areas.forEach((A) => A.regions.forEach((r) => { areaOf[r] = A; }));
  return { fish: raw.fish, ix: new Map(raw.fish.map((f, i) => [f, i])), use: Object.fromEntries(Object.entries(raw.use).map(([r, ids]) => [r, new Set(ids)])), areas, areaOf, near: new Map() };
}

// surveyed cells within reach of a spot, with their weights; remembered for the last spots asked about
const NONE = [];
function nearCells(V, A, lon, lat) {
  if (!A.squares.has(squareKey(lat, lon))) return NONE;
  const key = `${A.id}|${Math.round(lon * 1000)}|${Math.round(lat * 1000)}`;
  if (V.near.has(key)) return V.near.get(key);
  const out = [], k = cosd(lat), ry = Math.ceil(CUT / 0.6), rx = Math.ceil(CUT / 0.6 / k);
  const la0 = Math.round(lat * 100), lo0 = Math.round(lon * 100);
  for (let la = la0 - ry; la <= la0 + ry; la++) for (let lo = lo0 - rx; lo <= lo0 + rx; lo++) {
    const c = A.at.get(cellKey(la, lo));
    if (!c) continue;
    const d = Math.hypot((c.lat - lat) * 60, (c.lon - lon) * 60 * k);
    if (d <= CUT) out.push({ c, d, w: Math.exp(-0.5 * (d / REACH_NM) ** 2) });
  }
  if (V.near.size > 60000) V.near.clear(); // about every cell within reach of a survey
  V.near.set(key, out);
  return out;
}

function rateFrom(A, near, f) {
  let n = 0, h = 0;
  for (const { c, w } of near) { n += w * c.n; h += w * (c.hits.get(f) || 0); }
  const usual = A.hits[f] / A.visits;
  return { visits: n, rate: (h + PRIOR_VISITS * usual) / (n + PRIOR_VISITS), usual };
}

// A visit says nothing about a spot far shallower or deeper than where the crew worked (the beach inside a reef).
// Loose on purpose: the app's depth grid is coarse.
const DEPTH_SLACK = 2, MIN_FT = 10; // under 10 ft on that grid is beach or flat more often than reef
const sameDepth = (near, depth) => (depth > 0 ? near.filter(({ c }) => depth * DEPTH_SLACK >= c.d0 && depth <= c.d1 * DEPTH_SLACK) : near);

// the rate at the area's best tenth of surveyed cells: going above it earns nothing more
function goodRate(V, A, f) {
  if (!A.good.has(f)) {
    const r = A.cells.map((c) => rateFrom(A, nearCells(V, A, c.lon, c.lat), f).rate).sort((a, b) => a - b);
    const x = 0.9 * (r.length - 1), i = Math.floor(x);
    A.good.set(f, r[i] + (x - i) * ((r[i + 1] ?? r[i]) - r[i]));
  }
  return A.good.get(f);
}

/** Does this fish's score use the survey in this region? */
export const usesSurvey = (V, id, region) => !!V?.use[region]?.has(id);

/**
 * Survey term for one fish at a spot, or null (not used here, or no visits in reach).
 * -> { s: how good the catches are (TYPICAL_HABITAT = usual, above 1 = far better), trust: 0..MAX_TRUST how much they count,
 *      onReef: 0..1 a crew worked right here, and they only work reef and hard bottom (1 within 0.5 nm, 0 at 1 nm) }
 */
export function surveyTerm(V, id, region, lon, lat, depth) {
  if (!usesSurvey(V, id, region)) return null;
  const A = V.areaOf[region], f = V.ix.get(id);
  if (!A || f == null || depth < MIN_FT) return null;
  const near = sameDepth(nearCells(V, A, lon, lat), depth);
  if (!near.length) return null;
  const { visits, rate, usual } = rateFrom(A, near, f);
  const good = goodRate(V, A, f), mark = (r) => 0.25 + 0.75 * Math.min(1, r / good);
  return { s: TYPICAL_HABITAT * mark(rate) / mark(usual), trust: MAX_TRUST * visits / (visits + PRIOR_VISITS), rate: Math.min(1, rate / good), onReef: Math.max(0, Math.min(1, 2 - 2 * Math.min(...near.map((x) => x.d)))) };
}

/** Mix the survey into a habitat score (0..1). `onStructure` (0..1) keeps open sand beside a good reef from being lifted. */
export function blendSurvey(habitat, t, onStructure = 1) {
  const c = t.trust * onStructure;
  return habitat > 0 ? habitat ** (1 - c) * t.s ** c : habitat;
}

/** Plain counts within a distance of a spot: { area, visits, fish: { id: visits with it }, usual: { id: share } } or null. */
export function surveyNear(V, region, lon, lat, depth, nm = 1) {
  const A = V?.areaOf[region];
  if (!A) return null;
  let visits = 0;
  const fish = {}, usual = {};
  for (const { c, d } of sameDepth(nearCells(V, A, lon, lat), depth)) {
    if (d > nm) continue;
    visits += c.n;
    for (const [f, h] of c.hits) fish[V.fish[f]] = (fish[V.fish[f]] || 0) + h;
  }
  if (!visits) return null;
  V.fish.forEach((id, f) => { usual[id] = A.hits[f] / A.visits; });
  return { area: { id: A.id, name: A.name, kind: A.kind, years: A.years }, visits, fish, usual };
}

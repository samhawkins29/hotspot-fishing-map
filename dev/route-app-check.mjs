// End-to-end check of the trolling route as the app runs it: node dev/route-app-check.mjs
// Runs the real js/route.js (replan, candidates, inlet pick, notes) on a stub map, with the app's own
// bilinear depth (js/depth.js depthAt) and ledge mask (js/ledge.js buildLedge). Hot spot scores are
// synthetic (wahoo-like 45-95 in 100-1200 ft water, zero in the Bahamas boxes like the engine) and
// temperature breaks are synthetic lines across each view. Views cover the Atlantic, Keys, SW Gulf,
// Big Bend, Panhandle and the Bahamas edge.
// Checks: every waypoint (stops, S-turns, TURN points) in 120-300 ft, every leg sampled every 0.01 nm
// at 110 ft or deeper, S-turns drawn when picked, at least one hot spot stop, nothing in the Bahamas
// boxes, at least 2 stops, stops in one direction (no doubling back), length inside the limit, and
// the first stop the end farthest from the inlet ("Go first to" turns it around), and
// dead-end inlets either fall back to an inlet that reaches deep water or say so.
// Options: --verbose (one line per view)
import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const VERBOSE = process.argv.includes('--verbose');

// ---------- browser stubs ----------
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.fetch = async (url) => {
  const u = new URL(String(url), ROOT);
  try {
    const buf = readFileSync(u);
    return { ok: true, status: 200, json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), text: async () => buf.toString('utf8') };
  } catch { return { ok: false, status: 404, json: async () => null, arrayBuffer: async () => new ArrayBuffer(0) }; }
};

const { loadDepthGrid, depthAt, getDepthGrid } = await import('../js/depth.js');
const { buildLedge } = await import('../js/ledge.js');
const { initRoute } = await import('../js/route.js');
const { INLETS } = await import('../js/inlets.js');
const { distNm, bearing } = await import('../js/route-plan.js');
const { compileClosedAreas, areaIndexAt, areaCloses } = await import('../js/closed-areas.js');
await loadDepthGrid(new URL('data/', ROOT).href);
const rules = JSON.parse(readFileSync(new URL('data/hotspot-rules.json', ROOT)));
const L = buildLedge(getDepthGrid(), undefined, rules.region_assignment?.exclude_boxes);
const EXCL = (rules.region_assignment?.exclude_boxes || []).map((b) => b.bbox);
const inExcl = (p) => EXCL.some(([w, s, e, n]) => p.lon >= w && p.lon <= e && p.lat >= s && p.lat <= n);
const CA = compileClosedAreas(JSON.parse(readFileSync(new URL('data/closed-areas.json', ROOT))), rules);
const MONTH = new Date().getMonth() + 1;
const closedForWahoo = (p) => { const k = areaIndexAt(CA, p.lon, p.lat); return k >= 0 && areaCloses(CA, k, 'wahoo', MONTH); };

// ---------- synthetic hot spots (engine grid 0.01°) ----------
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, step: 0.01, width: 1001, height: 801 };
const score = new Uint8Array(G.width * G.height), best = new Uint8Array(G.width * G.height).fill(255);
for (let y = 0; y < G.height; y++) {
  const lat = G.north - y * G.step;
  for (let x = 0; x < G.width; x++) {
    const lon = G.west + x * G.step;
    if (inExcl({ lon, lat })) continue;
    const d = depthAt(lon, lat);
    if (d == null || d < 100 || d > 1200 || closedForWahoo({ lon, lat })) continue; // the engine zeroes these too
    // smooth-ish field 45-95, best in 150-250 ft
    const n = 0.5 + 0.25 * Math.sin(lon * 23.1 + lat * 7.7) + 0.25 * Math.sin(lat * 31.3 - lon * 11.9);
    const pref = d >= 150 && d <= 250 ? 1 : d <= 400 ? 0.85 : 0.7;
    score[y * G.width + x] = Math.round(45 + 50 * n * pref);
    best[y * G.width + x] = 0;
  }
}
const hotspots = {
  selected: ['wahoo'],
  scoreGrid: () => ({ grid: G, score, best, ids: ['wahoo'], names: ['Wahoo'], minScore: 40 }),
  isTrolled: () => true,
  depthBand: () => ({ min: 60, opt_min: 120, opt_max: 600, max: 1200 }),
  speciesName: () => 'wahoo',
  fishSeasonAt: () => ({ season: 1 }),
};

// ---------- synthetic breaks: wavy north-south lines across each view ----------
function breaksFor(v) {
  const feats = [];
  for (const [i, fx] of [0.2, 0.45, 0.7, 0.9].entries()) {
    const c = [];
    for (let lat = v.s; lat <= v.n; lat += 0.03) c.push([v.w + (v.e - v.w) * fx + 0.08 * Math.sin(lat * 9 + i), lat]);
    feats.push({ type: 'Feature', properties: { t: 74 + i, dT: 3 + (i % 3), key: i === 1 }, geometry: { type: 'LineString', coordinates: c } });
  }
  return feats;
}
const breaks = { features: [], ledgeAt: (lon, lat) => L.at(lon, lat), onChange() {} };

// ---------- stub map ----------
let bounds = { w: -81.5, e: -80, s: 29.5, n: 31 };
let onData = null;
const sources = new Map(), layers = new Set();
const map = {
  getSource: (id) => sources.get(id),
  addSource: (id) => sources.set(id, { setData(d) { this.data = d; if (onData) { const f = onData; onData = null; f(d); } } }),
  addLayer: (l) => layers.add(l.id), getLayer: (id) => layers.has(id),
  setLayoutProperty() {}, setPaintProperty() {},
  getBounds: () => ({ getWest: () => bounds.w, getEast: () => bounds.e, getSouth: () => bounds.s, getNorth: () => bounds.n }),
  getCenter: () => ({ lng: (bounds.w + bounds.e) / 2, lat: (bounds.s + bounds.n) / 2 }),
  on() {}, once() {}, isStyleLoaded: () => false,
};

let gps = null;
function makeRoute(settings) {
  store.set('hotspot.route.v2', JSON.stringify({ on: true, sv: 2, ...settings }));
  sources.clear(); layers.clear();
  return initRoute(map, { getHotspots: () => hotspots, breaks, depthAt, getMyPosition: () => gps, getSST: async () => null });
}
async function run(route, v, extra = []) {
  bounds = v;
  breaks.features = [...breaksFor(v), ...extra];
  const done = new Promise((res) => { onData = res; });
  route.schedule(0);
  await Promise.race([done, new Promise((res) => setTimeout(res, 60000))]);
  await new Promise((res) => setTimeout(res, 0));
  return { plan: route.plan, note: route.note ?? '' };
}

// ---------- checks on one plan ----------
const inBand = (p) => { const d = depthAt(p.lon, p.lat); return d != null && d >= 120 && d <= 300; };
function legShallow(pts) {
  let bad = 0, min = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(distNm(a, b) / 0.01));
    for (let k = 0; k <= n; k++) {
      const d = depthAt(a.lon + (b.lon - a.lon) * k / n, a.lat + (b.lat - a.lat) * k / n);
      if (d == null || d < 110) bad++;
      if (d != null) min = Math.min(min, d); else min = 0;
    }
  }
  return { bad, min };
}
/** Stops ordered along the first -> last axis (0.5 nm slack). */
function doublesBack(plan) {
  // stop centers: the stop itself, or the middle of its S-turn pattern
  const st = [];
  for (const p of plan.points) {
    if (p.kind === 'hotspot' || p.kind === 'break') st.push(p);
    else if (p.kind === 's') {
      const g = plan.points.filter((q) => q.kind === 's' && q.stop === p.stop);
      if (g[0] === p) st.push({ lon: g.reduce((t, q) => t + q.lon, 0) / g.length, lat: g.reduce((t, q) => t + q.lat, 0) / g.length });
    }
  }
  if (st.length < 3) return false;
  const a = st[0], z = st[st.length - 1], ax = bearing(a, z) * Math.PI / 180;
  const along = (p) => distNm(a, p) * Math.cos(bearing(a, p) * Math.PI / 180 - ax);
  for (let i = 1; i < st.length; i++) if (along(st[i]) < along(st[i - 1]) - 0.5) return true;
  return false;
}

/** Two S-turn patterns over the same water (centers closer than half their lengths added up). */
function sOverlap(plan) {
  const g = new Map();
  for (const p of plan.points) if (p.kind === 's') { if (!g.has(p.stop)) g.set(p.stop, []); g.get(p.stop).push(p); }
  const pats = [...g.values()].map((ps) => ({ c: { lon: ps.reduce((t, q) => t + q.lon, 0) / ps.length, lat: ps.reduce((t, q) => t + q.lat, 0) / ps.length }, span: distNm(ps[0], ps[ps.length - 1]) }));
  for (let i = 0; i < pats.length; i++) for (let j = i + 1; j < pats.length; j++) if (distNm(pats[i].c, pats[j].c) < (pats[i].span + pats[j].span) / 2 - 0.1) return true;
  return false;
}
const T = { closed: 0, sDrawn: 0, views: 0, lines: 0, ptOff: 0, turnOff: 0, turnDeep: 0, turnN: 0, legBad: 0, minLeg: Infinity, sMissing: 0, sViews: 0, noHs: 0, excl: 0, oneStop: 0, back: 0, over: 0, noRun: 0, msgs: {} };
const fails = [];
function judge(name, v, r, cfg) {
  T.views++;
  const { plan, note } = r;
  const key = note ? note.split(/[.,]/)[0] : (plan?.stops ? 'line' : 'no line');
  T.msgs[key] = (T.msgs[key] || 0) + 1;
  if (!plan || !plan.points?.length) { if (VERBOSE) console.log(`  ${name}: no line. ${note}`); return null; }
  T.lines++;
  const off = plan.points.filter((p) => p.kind !== 'turn' && !inBand(p)).length;
  const turns = plan.points.filter((p) => p.kind === 'turn');
  const tOff = turns.filter((p) => !inBand(p)).length;
  const tDeep = turns.filter((p) => (depthAt(p.lon, p.lat) ?? 0) > 400).length;
  const leg = legShallow(plan.points);
  const stopsHs = plan.points.filter((p) => p.kind === 'hotspot' || (p.kind === 's' && /^HS/.test(p.name))).length;
  const exc = plan.points.filter(inExcl).length;
  const shut = plan.points.filter((p) => p.kind !== 'turn' && closedForWahoo(p)).length;
  if (shut) T.closed++;
  const sPts = plan.points.filter((p) => p.kind === 's').length;
  const back = doublesBack(plan) || sOverlap(plan);
  T.ptOff += off; T.turnOff += tOff; T.turnDeep += tDeep; T.turnN += turns.length; T.legBad += leg.bad; T.minLeg = Math.min(T.minLeg, leg.min);
  if (plan.stops < 2) { T.single = (T.single || 0) + 1; if (/Only one good spot/.test(note)) { if (VERBOSE) console.log(`  ${name}: one spot only. ${note}`); return plan; } }
  if (cfg.sturns) { T.sViews++; if (sPts) T.sDrawn++; if (!sPts && !/S-turns/.test(note)) T.sMissing++; }
  if (!stopsHs) T.noHs++;
  if (exc) T.excl++;
  // one stop is shown as a spot with "Only one good spot fits here" (no line, no GPX); anything else under 2 is a fault
  if (plan.stops < 2 && !/Only one good spot/.test(note)) T.oneStop++;
  if (back) T.back++;
  if (plan.totalNm > (cfg.maxLen ?? 30) + 0.01) T.over++;
  if (cfg.runout !== false && plan.runIn && !Number.isFinite(plan.runIn.nm)) T.noRun++;
  if (off || leg.bad || !stopsHs || exc || shut || plan.stops < 2 || back) fails.push(`${name}: off ${off}, legs<110 ${leg.bad}, hs stops ${stopsHs}, excl ${exc}, closed ${shut}, stops ${plan.stops}, back ${back}`);
  if (VERBOSE) console.log(`  ${name}: ${plan.stops} stops ${plan.totalNm.toFixed(1)} nm, from ${plan.startName}, run ${plan.runIn ? plan.runIn.nm.toFixed(1) : '-'} nm, S pts ${sPts}, turns ${turns.length} (${tOff} off band, ${tDeep} >400 ft), min leg ${leg.min} ft${note ? `. ${note}` : ''}`);
  return plan;
}

const box = (lon, lat, sx = 1.6, sy = 1.1) => ({ w: lon - sx / 2, e: lon + sx / 2, s: lat - sy / 2, n: lat + sy / 2 });
const VIEWS = {
  'Atlantic Mayport': box(-80.6, 30.3), 'Atlantic St Augustine': box(-80.5, 29.9), 'Atlantic Canaveral': box(-79.9, 28.4),
  'Atlantic Fort Pierce': box(-79.9, 27.45), 'Atlantic Jupiter': box(-79.85, 26.9, 1.2, 0.9), 'Atlantic Miami': box(-79.95, 25.8, 1.0, 0.8),
  'Atlantic wide Jax': box(-80.4, 30.0, 3.2, 2.2),
  'Keys Key Largo': box(-80.3, 25.0, 1.0, 0.7), 'Keys Islamorada': box(-80.55, 24.8, 1.0, 0.7), 'Keys Marathon': box(-81.05, 24.6, 1.0, 0.6),
  'Keys Key West': box(-81.8, 24.4, 1.2, 0.7),
  'SW Gulf Naples': box(-82.8, 25.9, 2.4, 1.6), 'SW Gulf Marco': box(-82.9, 25.5, 2.4, 1.6), 'SW Gulf Fort Myers': box(-83.2, 26.3, 2.4, 1.6),
  'Gulf Tampa': box(-83.6, 27.6, 2.4, 1.6),
  'Big Bend Steinhatchee': box(-84.2, 29.2, 2.4, 1.6), 'Big Bend Cedar Key': box(-84.0, 28.7, 2.4, 1.6),
  'Panhandle Destin': box(-86.4, 30.0, 1.6, 1.1), 'Panhandle Pensacola': box(-87.2, 30.0, 1.6, 1.1), 'Panhandle Panama City': box(-85.9, 29.8, 1.6, 1.1),
  'Panhandle Apalachicola': box(-85.4, 29.4, 1.6, 1.1),
};

const t0 = Date.now();
const CONFIGS = [
  { label: 'straight, home port on', s: {} },
  { label: 'S-turns standard', s: { sturns: true, ssize: 'std' }, sturns: true },
  { label: 'S-turns wide', s: { sturns: true, ssize: 'wide' }, sturns: true },
  { label: 'S-turns tight, 15 nm', s: { sturns: true, ssize: 'tight', len: 3 }, sturns: true, maxLen: 15 },
  { label: 'home port off', s: { runout: false }, runout: false },
];
// long lines on wide views: detours around shoals (TURN points), doubling back
const WIDE = {
  'wide NE Florida': box(-80.3, 29.8, 4, 3), 'wide SE Florida': box(-79.9, 26.6, 2.6, 2.4), 'wide Keys': box(-81.0, 24.6, 3.4, 1.6),
  'wide SW Gulf': box(-83.2, 26.0, 4, 3), 'wide Panhandle': box(-86.0, 29.7, 4, 2.2), 'wide Big Bend': box(-84.4, 29.0, 4, 2.6),
};
CONFIGS.push({ label: 'long 80 nm', s: { len: 10, stops: 7 }, maxLen: 80, views: WIDE },
  { label: 'long 100 nm S-turns', s: { len: 11, stops: 7, sturns: true }, maxLen: 100, sturns: true, views: WIDE },
  { label: 'auto, wide views', s: {}, views: WIDE });
for (const cfg of CONFIGS) {
  const route = makeRoute(cfg.s);
  console.log(`== ${cfg.label}`);
  for (const [name, v] of Object.entries(cfg.views || VIEWS)) judge(`${cfg.label} / ${name}`, v, await run(route, v), cfg);
}
// Bahamas edge: a strong break on the Bahamas bank edges, hot spots only on the Florida side (the engine
// scores nothing inside the Bahamas boxes). Before 2026-12-21, home port off drew lines of break stops only,
// all inside the Bahamas boxes, in 21 of these views.
{
  // a strong 77°F break along the Bahamas bank edges: the westmost solid 120-300 ft spot inside the boxes,
  // row by row (the kind of spot a home-port-off line off Bimini used to fill with break stops)
  const solidAt = (lon, lat) => { let ok = 0; for (const r of [0.5, 1]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const d = depthAt(lon + (r / 60) * Math.sin(a) / Math.cos(lat * Math.PI / 180), lat + (r / 60) * Math.cos(a)); if (d != null && d >= 110) ok++; } return ok >= 10; };
  const edge = [];
  for (let lat = 23.52; lat <= 27.6; lat += 0.02) {
    for (let lon = -80.6; lon <= -77.5; lon += 0.01) {
      if (!inExcl({ lon, lat })) continue;
      const d = depthAt(lon, lat);
      if (d != null && d >= 120 && d <= 300 && solidAt(lon, lat)) { edge.push([lon, lat]); break; }
    }
  }
  const bahamasBreak = [{ type: 'Feature', properties: { t: 77, dT: 6, key: true }, geometry: { type: 'LineString', coordinates: edge } }];
  console.log(`== Bahamas edge (${edge.length}-point break on the bank edge)`);
  for (const runout of [false, true]) {
    const route = makeRoute({ runout });
    for (const [name, v] of Object.entries({ 'off Bimini': box(-79.7, 25.0, 1.6, 1.12), 'Bimini close': box(-79.7, 25.2, 1.0, 0.7), 'Miami to Bimini': box(-79.7, 25.7, 1.2, 0.9),
      'off Grand Bahama': box(-79.3, 26.0, 1.6, 1.12), 'Palm Beach to Grand Bahama': box(-79.7, 26.4, 1.6, 1.12), 'Little Bahama Bank': box(-79.5, 27.0, 1.0, 0.7), 'Cay Sal': box(-80.2, 23.9, 1.4, 0.8) })) {
      judge(`Bahamas, home port ${runout ? 'on' : 'off'} / ${name}`, v, await run(route, v, bahamasBreak), { runout });
    }
  }
}
// Federal closed areas that close wahoo (Madison-Swanson, Steamboat Lumps, The Edges in Jan-Apr):
// a strong break straight through each one must not become a stop
{
  const thru = (lon0, lat0, lon1, lat1) => ({ type: 'Feature', properties: { t: 77, dT: 6, key: true }, geometry: { type: 'LineString', coordinates: Array.from({ length: 41 }, (_, i) => [lon0 + (lon1 - lon0) * i / 40, lat0 + (lat1 - lat0) * i / 40]) } });
  const extra = [thru(-85.73, 29.0, -85.73, 29.4), thru(-85.8, 29.2, -85.6, 29.2), thru(-84.7, 27.95, -84.7, 28.35), thru(-85.0, 28.2, -85.0, 28.9)];
  console.log('== closed areas');
  for (const runout of [true, false]) {
    const route = makeRoute({ runout, depth: 4 });
    for (const [name, v] of Object.entries({ 'Madison-Swanson': box(-85.7, 29.2, 1.2, 0.8), 'Steamboat Lumps and The Edges': box(-84.9, 28.4, 1.4, 1.0) })) {
      judge(`closed areas, home port ${runout ? 'on' : 'off'} / ${name}`, v, await run(route, v, extra), { runout });
    }
  }
}
// Dead-end inlets (no 12 ft water out to the band). Waypoint depth is fixed at 120-300 ft here so the
// ledge rule doesn't hide the line first. Start near fixed: a line from that inlet or "No deep-water route";
// Start near Auto: a line from another inlet (saying so) or "No deep-water route".
const dead = { largo: box(-80.3, 25.0, 1.0, 0.7), crystal: box(-83.6, 28.6, 2.4, 1.6), cedarkey: box(-83.8, 28.9, 2.4, 1.6), steinhatchee: box(-84.0, 29.4, 2.4, 1.6), carrabelle: box(-84.8, 29.5, 1.6, 1.1), marco: box(-82.4, 25.8, 2.4, 1.6) };
let deadOk = 0, deadN = 0;
console.log('== dead-end inlets');
for (const [id, v, mode] of [...Object.entries(dead).map(([k, b]) => [k, b, k]), ['largo', dead.largo, 'auto'], ['crystal', box(-83.1, 28.6, 3.4, 2.2), 'auto'], ['steinhatchee', box(-83.9, 29.5, 3.4, 2.2), 'auto']]) {
  const route = makeRoute({ start: mode, depth: 4 });
  const r = await run(route, v);
  deadN++;
  const named = INLETS.find((i) => i.id === id).name;
  const reached = r.plan?.stops >= 2 && r.plan.runIn && Number.isFinite(r.plan.runIn.nm) && (mode === 'auto' || r.plan.startName === named);
  const said = /No deep-water route from/.test(r.note);
  const tooShortMsg = /too short for any stop/.test(r.note);
  if ((reached || said) && !tooShortMsg) deadOk++;
  // Key Largo has an exit point past the reef: it must draw a line from Key Largo itself
  if (id === 'largo' && !(reached && r.plan.startName === named)) fails.push(`Key Largo (${mode}) did not start from Key Largo: ${r.note || 'no line'}`);
  console.log(`  ${id} (${mode === 'auto' ? 'Auto' : 'fixed'}): ${reached ? `line ${r.plan.stops} stops from ${r.plan.startName}, run out ${r.plan.runIn.nm.toFixed(1)} nm` : 'no line'}${r.note ? `. Note: ${r.note}` : ''}`);
  if (!(reached || said) || tooShortMsg) fails.push(`dead-end ${named}: ${r.note || 'no message'}`);
  if (r.plan?.points?.length) judge(`dead-end / ${id}`, v, r, {});
}
// "Leaving from" (js/inlets.js): the run starts where you said, also with Mayport on screen, until GPS shows you out past the inlet
{
  console.log('== leaving from a place you picked');
  const { pickPlace, pickInlet } = await import('../js/inlets.js');
  const { asPlace } = await import('../js/leaving.js');
  const ramps = JSON.parse(readFileSync(new URL('data/ramps.json', ROOT))).ramps, outs = JSON.parse(readFileSync(new URL('data/launches.json', ROOT))).rampOut;
  const placeOf = (re) => { const r = ramps.find((x) => re.test(x.name) && outs[x.id]); return asPlace({ kind: 'ramp', ...r, out: outs[r.id] }); };
  const say = (c, m) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) { fails.push(m); T.leave = (T.leave || 0) + 1; } };
  const NE = WIDE['wide NE Florida'];
  globalThis.document ||= new EventTarget();
  for (const [re, id, v] of [[/^Vilano/, 'staug', NE], [/^Vilano/, 'staug', VIEWS['Atlantic Mayport']], [/Scanlon Mayport/, 'mayport', NE], [/^Kennedy Point/, 'canaveral', WIDE['wide NE Florida']], [/Pennekamp/, 'largo', VIEWS['Keys Key Largo']]]) {
    const p = placeOf(re); pickPlace(p);
    const want = INLETS.find((i) => i.id === id), r = await run(makeRoute({}), v), L1 = r.plan?.leave;
    judge(`leaving from ${p.name}`, v, r, {});
    if (!r.plan) { say(new RegExp(want.name.replace(/\s*\(.*/, '')).test(r.note), `${p.name}: no line, and it says from where (${r.note})`); continue; }
    say(p.inlet === id && r.plan.startName === want.name && L1?.name === p.name, `${p.name} goes out ${r.plan.startName}`);
    const sail = r.plan.runIn.nm - (want.exit ? distNm(want, want.exit) : 0);
    say(Math.abs(L1.runNm - p.nm - sail) < 0.01 && L1.runNm >= distNm(want.exit || want, r.plan.points[0]), `  ${p.nm} nm to the inlet + ${sail.toFixed(1)} nm out = ${L1.runNm.toFixed(1)} nm`);
  }
  pickPlace(placeOf(/^Vilano/));
  for (const [where, lat, lon, from] of [['at home in Jacksonville', 30.29, -81.41, 'St. Augustine Inlet'], ['on the river at Mayport', 30.396, -81.429, 'St. Augustine Inlet'], ['8 nm off St. Augustine', 29.91, -81.12, 'My position']]) {
    gps = { lat, lon };
    const r = await run(makeRoute({}), NE);
    say(r.plan?.startName === from, `GPS on ${where}: from ${r.plan?.startName}`);
  }
  // farthest first, the switch, and GPS on the way back: the line must not turn around under you
  {
    gps = null;
    const seq = (p) => p.points.filter((q) => q.kind !== 'turn').map((q) => `${q.lon.toFixed(3)},${q.lat.toFixed(3)}`).join(' '), far = (await run(makeRoute({}), NE)).plan, near = (await run(makeRoute({ far: false }), NE)).plan;
    const staug = INLETS.find((i) => i.id === 'staug'), a = far.points[0], z = far.points.at(-1);
    say(distNm(staug, a) > distNm(staug, z), `goes to the far end first: stops ${far.points.map((q) => distNm(staug, q).toFixed(1)).join(', ')} nm out`);
    say(seq(near) === seq(far).split(' ').reverse().join(' '), 'Near end: the same stops the other way around');
    for (const [where, p] of [['at the far end', a], ['halfway back', far.points[far.points.length >> 1]], ['at the last stop', z]]) {
      gps = { lat: p.lat, lon: p.lon };
      const g = (await run(makeRoute({}), NE)).plan;
      say(g.startName === 'My position' && distNm(g.points[0], a) < 0.1, `GPS ${where}: the far stop is still number 1`);
    }
    gps = null;
    const s1 = (await run(makeRoute({ sturns: true }), NE)).plan, st = (n) => s1.points.filter((q) => q.kind === 's' && q.stop === n);
    const next = s1.points.find((q) => q.stop === 2), one = st(1);
    say(one.length && distNm(one.at(-1), next) < distNm(one[0], next), 'S-turns at the far stop end toward the next stop');
  }
  gps = null;
  // a start set in the old Line settings gives way to the place you pick now
  let r = await run(makeRoute({ start: 'mayport' }), NE);
  say(r.plan?.startName === 'St. Augustine Inlet', `an old "Start near: Mayport" gives way: from ${r.plan?.startName}`);
  const live = makeRoute({}); await run(live, NE);
  const next = new Promise((res) => setTimeout(res, 1500));
  pickPlace(placeOf(/Scanlon Mayport/));
  say(live.plan === null, 'picking another place takes the old line off at once');
  await next;
  say(/^Mayport/.test(live.plan?.startName), `and draws the new one: from ${live.plan?.startName}`);
  pickInlet('');
  r = await run(makeRoute({}), NE);
  say(/^Mayport/.test(r.plan?.startName) && !r.plan.leave, 'nothing picked: as before');
}
// Inlet points sit on charted water
const dry = INLETS.filter((i) => depthAt(i.lon, i.lat) == null).map((i) => i.id);
// exit points (reef gap, channel end): on 12 ft+ water and outside every closed area
for (const i of INLETS.filter((q) => q.exit)) {
  const d = depthAt(i.exit.lon, i.exit.lat);
  if (!(d >= 12)) fails.push(`${i.name} exit point reads ${d} ft (needs 12+)`);
  if (areaIndexAt(CA, i.exit.lon, i.exit.lat) >= 0) fails.push(`${i.name} exit point sits in a closed area`);
}

console.log('\n== totals');
console.log(`views ${T.views}, lines ${T.lines}`);
console.log(`waypoints outside 120-300 ft (not TURN): ${T.ptOff}`);
console.log(`TURN points: ${T.turnN}, outside 120-300 ft: ${T.turnOff}, deeper than 400 ft: ${T.turnDeep}`);
console.log(`leg samples under 110 ft at 0.01 nm: ${T.legBad} (shallowest ${T.minLeg} ft)`);
console.log(`S-turns picked but not drawn (and not explained): ${T.sMissing} of ${T.sViews}`);
console.log(`lines with no hot spot stop: ${T.noHs}, lines touching a Bahamas box: ${T.excl}, lines with a stop in a closed area that closes wahoo: ${T.closed}, lines under 2 stops: ${T.oneStop}`);
console.log(`S-turns drawn on ${T.sDrawn} of ${T.sViews} lines with S-turns picked; one-spot results (no line, says so): ${T.single || 0}`);
console.log(`lines that double back (or S-turn patterns over the same water): ${T.back}, lines over the length limit: ${T.over}, run outs with no water route: ${T.noRun}`);
console.log(`dead-end inlets handled: ${deadOk}/${deadN}; inlet points on land: ${dry.length ? dry.join(', ') : 'none'}`);
console.log('notes:', JSON.stringify(T.msgs));
console.log(`time ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const hard = T.ptOff + T.legBad + T.noHs + T.excl + T.closed + T.oneStop + T.back + T.over + T.sMissing + T.turnOff + (T.leave || 0) + (deadN - deadOk) + dry.length;
if (fails.length) console.log('\nproblems:\n  ' + fails.slice(0, 40).join('\n  '));
console.log(hard ? `\nFAIL (${hard})` : '\nPASS');
process.exit(hard ? 1 : 0);

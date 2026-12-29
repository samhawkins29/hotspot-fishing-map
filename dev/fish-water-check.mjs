// "You're looking in the wrong water for this fish" (js/fish-water.js): the facts are sound, the words come out right at places
// people know, and no line calls water wrong where the map calls it very good. Why: docs/SCORING.md, "Wrong water for this fish".
//
// Run: node dev/fish-water-check.mjs [--table] [--clash] [--held]     --clash: fish that score high in water the catches call wrong
//       --held: before and after for the fish held at fair past state waters
//       --table: the line for each fish in each kind of water off St. Augustine
import { readFileSync } from 'node:fs';
import { GRID, compileRules, packStructures, regionOf, rareOut } from '../js/hotspot-engine.js';
import { initFishWater, stateLineAt } from '../js/fish-water.js';
import { inshoreHarness, sstGrid } from './inshore-check.mjs';

const root = new URL('../', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const GOOD = 75, MAX_CLASH = 0.02; // a line may sit on no more than this share of a fish's good water
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const harness = await inshoreHarness({ sstF: 72 }); // also lets the worker read data files
const facts = json('data/fish-best-water.json'), waters = json('data/fish-waters.json'), rules = json('data/hotspot-rules.json');
rules.trust = json('data/source-grades.json').trust; rules.salt = json('data/salinity-zones.json'); rules.waters = waters; rules.bestWater = facts;
const C = compileRules(rules), { waterNote } = initFishWater({ facts, rules, waters }), past = stateLineAt(waters);

// ---- the facts ----
const fish = Object.entries(facts.species), areas = fish.flatMap(([id, f]) => Object.entries(f.areas || {}).map(([a, v]) => ({ id, a, ...v })));
ok(fish.every(([id]) => C.byId[id]), 'every fish listed is in the rules');
const rate = ([c, t]) => c / t;
ok(areas.every((v) => { const [lo, hi] = v.best === 'off' ? [v.near, v.off] : [v.off, v.near]; return lo[1] >= 300 && hi[1] >= 300 && (v.with || hi[0] >= 15) && rate(hi) >= (v.with ? 3 : 5) * rate(lo); }),
  `all ${areas.length} fish and areas: 300 boats on each side, 15 with the fish, and at least 5 times as often on the better side (3 times where a thin area leans on its neighbor)`);
const reviews = json('data/source-reviews.json').sources, grades = json('data/tip-grades.json').tips;
const tips = new Set([...json('data/expert-tips.json').tips, ...json('data/community-tips.json').tips].map((t) => t.id));
const notes = fish.flatMap(([id, f]) => (f.notes || []).map((n) => ({ id, ...n })));
const badSrc = notes.flatMap((n) => n.src).filter((s) => (s.startsWith('tip:') ? !tips.has(s.slice(4)) || !/^[ABC]/.test(grades[s.slice(4)]?.grade || '') : !reviews[s]));
ok(notes.every((n) => n.src.length && n.read) && !badSrc.length, `every line written by hand has a source graded A to C and the day it was read ${badSrc.join(', ')}`);
ok(facts.sources.every((s) => reviews[s]), 'the interviews are in the graded list');

// ---- places people know ----
const AT = { beach: [29.88, -81.25, 35], 'ten miles': [29.9, -81.05, 65], 'live bottom': [29.9, -80.55, 115], ledge: [29.9, -80.28, 220], blue: [29.9, -79.9, 1500] };
const kind = (id, month, p, area = 'NE') => waterNote({ id, area, month, spots: [{ lat: AT[p][0], lon: AT[p][1], depth: AT[p][2] }] })?.kind ?? null;
ok(kind('wahoo', 12, 'beach') === 'close' && kind('wahoo', 7, 'beach') === 'close', 'wahoo at the beach: too close');
ok(kind('wahoo', 7, 'live bottom') === 'shallow', 'wahoo in 115 ft in July: inside the ledge');
ok(kind('wahoo', 1, 'live bottom') === 'ok', 'wahoo in 115 ft in January: inside the ledge, and that can be right');
ok([1, 7].every((m) => kind('wahoo', m, 'ledge') === null), 'wahoo on the ledge: nothing to say');
ok([1, 4, 7, 10].every((m) => kind('cobia', m, 'blue') === 'deep'), 'cobia in the blue water: too deep');
ok([3, 4, 5].every((m) => kind('cobia', m, 'beach') === null), 'cobia at the beach in spring: nothing to say');
ok([1, 7].every((m) => ['beach', 'ten miles', 'live bottom'].every((p) => kind('black_sea_bass', m, p) === null)), 'black sea bass from the beach to 115 ft: nothing to say');
ok(waterNote({ id: 'gag', area: 'BIGBEND', month: 11, spots: [{ lat: 29.6, lon: -83.6, depth: 12 }] })?.kind !== 'close', 'gag close to shore in the Big Bend: boats after them do well there, so nothing about being too close');
const reef = [{ lat: 24.42, lon: -81.6, depth: 400 }];
ok(['king_mackerel', 'vermilion_snapper', 'greater_amberjack'].every((id) => waterNote({ id, area: 'KEYS', month: 12, spots: reef })?.kind !== 'close'), '400 ft off the Keys: never called too close to shore');
const two = ['beach', 'ledge'].map((p) => ({ lat: AT[p][0], lon: AT[p][1], depth: AT[p][2] }));
ok(waterNote({ id: 'wahoo', area: 'NE', month: 12, spots: two }) === null, 'a view with both wrong and right water: nothing to say');
ok(waterNote({ id: 'wahoo', area: 'NE', month: 12, spots: [] }) === null && waterNote({ id: 'silver_perch', area: 'NE', month: 12, spots: two.slice(0, 1) }) === null, 'nothing to look at, or too little known: nothing to say');
const all = [];
for (const [id] of fish) for (const area of ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN']) for (let m = 1; m <= 12; m++) for (const p of Object.keys(AT)) {
  const n = waterNote({ id, area, month: m, spots: [{ lat: AT[p][0], lon: AT[p][1], depth: AT[p][2] }] });
  if (n) all.push(n);
}
ok(all.length > 500 && all.every((n) => n.text.length <= 130 && !/undefined|NaN|null/.test(n.text + n.more) && n.src.length), `every line is short and whole (longest ${Math.max(...all.map((n) => n.text.length))} letters)`);
if (process.argv.includes('--table')) for (const [id] of fish) console.log(id.padEnd(26), Object.keys(AT).map((p) => `${p}: ${kind(id, 1, p) || '-'}/${kind(id, 7, p) || '-'}`).join('  '));

// ---- against the map's own scores, in water at the fish's best temperature ----
const waiting = new Map();
globalThis.postMessage = (m) => { waiting.get(m.reqId ?? m.type)?.(m); };
globalThis.onmessage = null;
let seq = 0;
await import('../js/hotspot-worker.js');
const send = (m) => new Promise((done, fail) => {
  const reqId = m.type === 'init' ? 'ready' : ++seq;
  waiting.set(reqId, (r) => (r.type === 'error' ? fail(new Error(r.message)) : done(r)));
  globalThis.onmessage({ data: { ...m, reqId } });
});
const dh = json('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root)), depth = Uint16Array.from({ length: dh.width * dh.height }, (_, i) => db.readUInt16LE(i * 2));
const init = (r) => send({ type: 'init', rules: r, depth: { hdr: dh, data: depth }, structures: packStructures(json('data/structures.json'), json('data/reef-fill.json')), closedAreas: json('data/closed-areas.json'), survey: null,
  inshore: { index: json('data/inshore/index.json'), R: json('data/inshore-rules.json'), base: 'data/' } });
await init(rules);
const step = (dh.north - dh.south) / (dh.height - 1), N = GRID.width * GRID.height, cell = new Array(N);
const clash = [];
let silent = true, good = 0, deepKnown = 0;
for (const [id] of fish) {
  const sp = C.byId[id];
  if (sp.infoOnly) continue;
  await send({ type: 'inputs', chlAgeDays: 0, sst: sstGrid(sp.sst ? (sp.sst.opt_min + sp.sst.opt_max) * 0.9 + 32 : 72), front: null, chl: null, edge: null });
  const by = {};
  for (const month of [1, 7]) {
    const { score } = await send({ type: 'score', ids: [id], month });
    for (let i = 0; i < N; i++) {
      if (!(score[i] >= GOOD) || harness.ins.speciesIds.includes(id) && harness.inshoreCell?.(i)) continue;
      const c = cell[i] ||= (() => {
        const lon = GRID.west + (i % GRID.width) * GRID.step, lat = GRID.north - Math.floor(i / GRID.width) * GRID.step;
        const x = Math.round((lon - dh.west) / step), y = Math.round((dh.north - lat) / step);
        return { lat, lon, depth: depth[y * dh.width + x], area: C.regions[regionOf(C, lon, lat)]?.id };
      })();
      const k = `${c.area}`, t = by[k] ||= { good: 0, bad: 0, kinds: {} };
      t.good++; good++;
      if (c.depth > 0) deepKnown++;
      const n = waterNote({ id, area: c.area, month, spots: [c] });
      if (waterNote({ id, area: c.area, month, spots: [{ ...c, score: score[i] }] })) silent = false;
      if (n && n.kind !== 'ok') { t.bad++; t.kinds[n.kind] = (t.kinds[n.kind] || 0) + 1; }
    }
  }
  for (const [a, t] of Object.entries(by)) if (t.bad > MAX_CLASH * t.good && t.bad >= 20) clash.push(`${id} ${a}: ${t.bad} of ${t.good} good squares ${JSON.stringify(t.kinds)}`);
}
if (process.argv.includes('--clash')) for (const c of clash) console.log('     ', c);
ok(good > 100000 && deepKnown > 0.98 * good, `looked at ${good.toLocaleString('en-US')} good squares, nearly all with a known depth`);
console.log(`note ${clash.length} fish and areas score 75 or more in water boats or depths call wrong. No line shows there; the score may need a look (docs/SCORING.md).`);
ok(silent, 'no line shows on a spot the map calls very good');

// ---- fish boats catch closer in: fair at best past the line, and nothing else moves ----
const held = C.species.filter((sp) => sp.rareOut?.some(Boolean) && !sp.infoOnly);
async function scores() {
  const out = {};
  for (const sp of held) {
    await send({ type: 'inputs', chlAgeDays: 0, sst: sstGrid(sp.sst ? (sp.sst.opt_min + sp.sst.opt_max) * 0.9 + 32 : 72), front: null, chl: null, edge: null });
    for (const m of [4, 10]) out[`${sp.id}|${m}`] = (await send({ type: 'score', ids: [sp.id], month: m })).score.slice();
  }
  return out;
}
const now = await scores();
await init({ ...rules, bestWater: undefined });
const was = await scores();
const EDGE = 40; // a square with inshore scoring shows the best small cell in it, which can sit just inside the line
const pastFor = (sp, r, m, i) => { // is grid square i past the line for this fish?
  const lon = GRID.west + (i % GRID.width) * GRID.step, lat = GRID.north - Math.floor(i / GRID.width) * GRID.step;
  const x = Math.round((lon - dh.west) / step), y = Math.round((dh.north - lat) / step);
  return !!rareOut(C, sp, r, m, Math.max(depth[y * dh.width + x], 100), lon, lat);
};
const onLine = (sp, r, m, i) => [-1, 1, -GRID.width, GRID.width].some((d) => !pastFor(sp, r, m, i + d));
let leaks = 0, others = 0, inBay = 0;
const table = {};
for (const [k, a] of Object.entries(now)) {
  const [id, m] = k.split('|'), sp = C.byId[id], b = was[k];
  for (let i = 0; i < N; i++) {
    if (!(b[i] >= 40)) continue;
    const lon = GRID.west + (i % GRID.width) * GRID.step, lat = GRID.north - Math.floor(i / GRID.width) * GRID.step, r = regionOf(C, lon, lat);
    const x = Math.round((lon - dh.west) / step), y = Math.round((dh.north - lat) / step), rare = r >= 0 && rareOut(C, sp, r, Number(m), depth[y * dh.width + x], lon, lat);
    if (rare) {
      if (a[i] >= 60) { leaks++; if (harness.ins.speciesIds.includes(id) && onLine(sp, r, Number(m), i)) inBay++; }
      const t = table[`${id} ${C.regions[r].id}`] ||= { very: 0, good: 0, fair: 0, best: 0, now: 0 };
      if (b[i] >= 75) t.very++; else if (b[i] >= 60) t.good++; else t.fair++;
      t.best = Math.max(t.best, b[i]); t.now = Math.max(t.now, a[i]);
    } else if (a[i] !== b[i]) others++;
  }
}
if (process.argv.includes('--held')) for (const [k, t] of Object.entries(table).sort()) console.log(`      ${k}: best ${t.best} -> ${t.now}, squares very good ${t.very}, good ${t.good}, fair ${t.fair}`);
ok(Object.keys(table).length > 5 && leaks === inBay && inBay <= EDGE, `fish boats catch closer in are fair at best past state waters (${leaks} squares are not, ${inBay} of them on the line itself, for fish with inshore scoring)`);
ok(others <= EDGE, `no other water changed (${others} squares did)`);

console.log(fails ? `${fails} fish water checks failed` : 'all fish water checks passed');
process.exit(fails ? 1 : 0);

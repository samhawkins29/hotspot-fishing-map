// The score scale (js/score-scale.js): how high scores go, what may lift them, and whether the top bands mean more fish.
//
// 1. Limits: no score past 95, a season's ceiling is never passed, missing satellite data never scores a spot higher.
// 2. How rare: every fish on the whole map, share of water in each band. The 90s must stay rare.
// 3. Catches: reef fish spots scored with survey catches from before 2021, then compared with what crews caught there from 2021 on
//    (SERFS traps, Keys divers). A higher band must have caught more, against the usual for that fish and area.
// The bands are judgment calls; part 3 is what backs them. It says nothing about trolled or inshore fish: no catches by spot exist.
//
// Run: node dev/score-scale-check.mjs [--month 12] [--to 2100 --from 2021]
import { GRID, compileRules, regionOf, scoreCeiling, evalCell } from '../js/hotspot-engine.js';
import { TOP_SCORE, PRIME, UNSEEN_MAX, weakestMax, sourceMax, catchMax, holdFine } from '../js/score-scale.js';
import { packVisits } from '../js/survey.js';
import { AREAS, USE, readVisits } from '../tools/food_web_2026_12/visits.mjs';
import { json, rank, scorer, send, start, topFifth } from './reef-survey/score.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const MONTH = arg('month', 12), FROM = arg('from', 2021), TO = arg('to', 2100);
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// ---- 1. limits ----
const steps = Array.from({ length: 101 }, (_, i) => i / 100);
ok([weakestMax, sourceMax, catchMax].every((f) => steps.every((v, i) => f(v) <= TOP_SCORE && (!i || f(v) >= f(steps[i - 1])))), `limits rise with the factor and stop at ${TOP_SCORE}`);
ok(weakestMax(0.89) < PRIME && weakestMax(0.9) === PRIME && weakestMax(0.49) < 75, 'the 90s need a main factor of 0.9, "very good" needs half');
ok(holdFine(97, 84) > holdFine(91, 84) && holdFine(97, 84) < 85, 'spots at the same limit keep their order');

const rules = { ...json('data/hotspot-rules.json'), trust: json('data/source-grades.json').trust }, C = compileRules(rules);
const S0 = { n: 0, lon: [], lat: [], depth: [], type: [], conf: [], notake: [], typeNames: [] };
let tried = 0, over = 0, helped = [];
for (const sp of C.species) for (const [lon, lat] of [[-80.3, 30.3], [-80.0, 26.6], [-81.8, 24.45], [-83.0, 26.5], [-86.5, 29.9]]) for (const depth of [50, 110, 200, 600, 1500]) for (const month of [2, 6, 12]) {
  const seen = { lon, lat, region: regionOf(C, lon, lat), depth, dBreak: 0, dSteep: 0, chlAgeDays: 0, sstF: 78, front: 0.9, chl: 0.15, edge: 0.8, hasSst: true, hasChl: true };
  const all = evalCell(C, sp, seen, month, null, S0);
  if (!all) continue;
  tried++;
  if (all.score > Math.min(TOP_SCORE, scoreCeiling(C, sp, seen, month))) over++;
  for (const [k, gone] of [['sst', { sstF: NaN }], ['front', { front: NaN }], ['chl', { chl: NaN, edge: NaN }]]) {
    if (!sp.main.includes(k) || (k === 'chl' && depth < C.chlMaskFt)) continue;
    for (const loaded of [true, false]) {
      const r = evalCell(C, sp, { ...seen, ...gone, hasSst: loaded, hasChl: loaded }, month, null, S0);
      if (r?.score > UNSEEN_MAX) helped.push(`${sp.id} ${k} ${r.score}`);
    }
  }
}
ok(tried > 1000 && !over, `no score passes its season's ceiling (${tried} tried)`);
ok(!helped.length, `a main factor nobody could see holds a spot to ${UNSEEN_MAX}${helped.length ? `: ${helped.slice(0, 3)}` : ''}`);

// ---- 2. how rare ----
start(rules, json('data/reef-survey.json'));
const today = new Date().toISOString().slice(0, 10), mild = (sstDate) => ({ type: 'inputs', chlAgeDays: 0, sst: { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 2, height: 2, data: new Float32Array(4).fill(80) }, sstDate, front: null, chl: null, edge: null });
const bands = [40, 60, 75, PRIME, 101], names = ['fair 40-59', 'good 60-74', 'very good 75-89', `prime ${PRIME}-${TOP_SCORE}`];
const count = [0, 0, 0, 0];
let top = 0;
for (const sp of C.species) {
  if (sp.infoOnly) continue;
  const { score } = send({ type: 'score', ids: [sp.id], month: MONTH });
  for (let i = 0; i < GRID.width * GRID.height; i++) { const s = score[i]; if (s < 40) continue; top = Math.max(top, s); count[s < 60 ? 0 : s < 75 ? 1 : s < PRIME ? 2 : 3]++; }
}
const n = count.reduce((a, b) => a + b);
console.log(`\nmonth ${MONTH}, no satellite data, all fish: ${count.map((c, k) => `${names[k]} ${(100 * c / n).toFixed(2)}%`).join(', ')}`);
ok(top <= TOP_SCORE, `highest score on the map: ${top}`);
ok(count[3] / n < 0.005, 'the 90s are under 1 in 200 of the colored water');
// a warm June day that suits many fish everywhere: no single fish may paint the map with 90s
send(mild(today));
const wide = [], cells = (id) => { const { score } = send({ type: 'score', ids: [id], month: 6 }); let all = 0, p = 0; for (const s of score) if (s >= 40) { all++; if (s >= PRIME) p++; } return [p, all]; };
for (const sp of C.species) { if (sp.infoOnly) continue; const [p, all] = cells(sp.id); if (p / all > 0.05) wide.push(`${sp.id} ${(100 * p / all).toFixed(1)}%`); }
ok(!wide.length, `80 degree water everywhere in June: no fish has over 5% of its water in the 90s${wide.length ? `: ${wide}` : ''}`);
send(mild('2020-01-01'));
ok(cells('blacktip_shark')[0] === 0 && cells('pinfish')[0] === 0, 'an old temperature image gives no 90s to fish that go by temperature');

// ---- 3. catches ----
const { visits, fish } = readVisits(), reef = rules.species.filter((s) => s.group === 'reef_bottom').map((s) => s.id);
start(rules, { fish, use: USE, areas: AREAS.map((a) => ({ ...a, years: [0, 0] })), cells: packVisits(visits.filter((v) => v.year < FROM), fish) });
// water temperature is not saved for those days: the same mild water everywhere, so it can't tell spots apart
send(mild(today));
const at = scorer(reef), test = visits.filter((v) => v.year >= FROM && v.year < TO && AREAS[v.area].kind !== 'camera'), e = test.map((v) => at(v.lon, v.lat, v.month));
const pool = names.map(() => ({ n: 0, hit: 0, usual: 0 }));
let areas = 0, r = 0, t = 0;
for (const region of ['NE', 'ECF', 'SE', 'KEYS']) for (const id of reef) {
  const rows = test.flatMap((v, i) => (e[i].region === region && !e[i].closed.has(id) ? [{ hit: v.fish.includes(id), score: e[i].score[id] ?? 0 }] : []));
  const hits = rows.filter((x) => x.hit).length;
  if (hits < 15) continue;
  areas++; r += rank(rows); t += topFifth(rows) / (hits / rows.length);
  for (const x of rows) { const k = bands.findIndex((b, j) => x.score >= b - 0.5 && x.score < bands[j + 1] - 0.5); if (k >= 0) { pool[k].n++; pool[k].hit += x.hit; pool[k].usual += hits / rows.length; } }
}
console.log(`\n${areas} reef fish and areas, crew visits from ${FROM} on: rank match ${(r / areas).toFixed(3)}, best fifth caught x${(t / areas).toFixed(2)} the usual`);
pool.forEach((p, k) => console.log(`  ${names[k].padEnd(16)} ${String(p.n).padStart(6)} visits, caught on ${(100 * p.hit / p.n).toFixed(1)}%, x${(p.hit / p.usual).toFixed(2)} the usual`));
const lift = pool.map((p) => p.hit / p.usual);
ok(pool[3].n >= 200 && lift[3] > 1.5, 'prime spots caught at least half again the usual');
ok(lift[0] < lift[1] && lift[1] < lift[2] && lift[2] < lift[3], 'each band caught more than the one below it');
// The floor was 0.65 when the test held 57 fish and areas (0.663 then). The trap cameras made it 80: on the same visits the settings
// before the catch tests of Dec 28 2026 rank 0.631 and the ones after 0.650 (tools/catch_tests_2026_12/README.md)
ok(r / areas > 0.64, 'spots are in the right order better than before the December catch tests (0.631)');

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1); }

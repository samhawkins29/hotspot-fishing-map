// Does "survey crews caught it here before" pick better reef spots for catches it has never seen?
//
// The survey part of the score is built from the EARLIER years only, then every LATER trap set or dive is scored
// with the real hot spot worker, with and without it. Rank: chance that a site where the fish was caught outscores
// one where it wasn't (0.50 = coin flip). Top 5th: catch rate in the app's best fifth of sites.
// Method and limits: docs/FOOD-WEB.md. No satellite images are used.
//
// Run: node dev/survey-history-check.mjs [--all]     --all also lists fish the app doesn't use it for
import { readFileSync } from 'node:fs';
import { GRID } from '../js/hotspot-engine.js';
import { packVisits } from '../js/survey.js';
import { AREAS, USE, readVisits } from '../tools/food_web_2026_12/visits.mjs';
import { root, json, start, send, scorer, rank, topFifth } from './reef-survey/score.mjs';

const TEST_FROM = 2021; // first held-back year; nothing in the app was set on later catches
const MIN_HITS = 15;
const all = process.argv.includes('--all');
const rules = json('data/hotspot-rules.json');
rules.trust = json('data/source-grades.json').trust; // as the app loads them
const reef = rules.species.filter((s) => s.group === 'reef_bottom').map((s) => s.id);
const { visits, fish } = readVisits();
const REGIONS = AREAS.filter((a) => a.kind !== 'camera').flatMap((a) => a.regions); // Gulf: dev/gulf-stations-check.mjs

const train = visits.filter((v) => v.year < TEST_FROM), test = visits.filter((v) => v.year >= TEST_FROM);
const use = Object.fromEntries(REGIONS.map((r) => [r, all ? reef : USE[r]]));
const surveyFrom = (rows) => ({ fish, use, areas: AREAS.map((a) => ({ ...a, years: [0, 0] })), cells: packVisits(rows, fish) });

const score = (withSurvey, rows = test) => { start(rules, withSurvey); const f = scorer(reef); return rows.map((v) => f(v.lon, v.lat, v.month)); };
const before = score(null), after = score(surveyFrom(train));
// harder: spots with no survey close by. 0.1 degree blocks (about 6 nm) in 4 sets; each set is scored with its own blocks' catches hidden
const fold = (v) => (Math.floor(v.lat * 10) & 1) * 2 + (Math.floor(v.lon * 10) & 1), apart = [];
for (let k = 0; k < 4; k++) {
  const at = test.map((v, i) => i).filter((i) => fold(test[i]) === k);
  score(surveyFrom(train.filter((v) => fold(v) !== k)), at.map((i) => test[i])).forEach((e, j) => { apart[at[j]] = e; });
}

const pct = (x) => `${Math.round(100 * x)}%`.padStart(4);
let bad = 0, sum = 0, n = 0, sumApart = 0, worseApart = 0;
for (const region of REGIONS) {
  console.log(`\n${region}\n  ${'fish'.padEnd(20)} caught   rank before > after   best fifth before > after   all sites   rank with blocks hidden`);
  for (const id of use[region]) {
    const rows = test.map((v, i) => ({ i, hit: v.fish.includes(id) })).filter(({ i }) => before[i].region === region && !before[i].closed.has(id));
    const hits = rows.filter((r) => r.hit).length;
    if (hits < MIN_HITS) { if (!all) { console.log(`  LOW ${id}: only ${hits} held-back catches`); bad++; } continue; }
    const of = (s) => rows.map(({ i, hit }) => ({ hit, score: s[i].score[id] ?? 0 }));
    const b = of(before), a = of(after), rb = rank(b), ra = rank(a), rx = rank(of(apart)), used = USE[region].includes(id);
    if (used) { sum += ra - rb; sumApart += rx - rb; worseApart += rx < rb; n++; }
    const low = used && ra < rb + 0.01;
    if (low) bad++;
    console.log(`  ${low ? 'LOW' : used ? 'ok ' : 'not'} ${id.padEnd(20)} ${String(hits).padStart(4)}     ${rb.toFixed(2)} > ${ra.toFixed(2)}          ${pct(topFifth(b))} > ${pct(topFifth(a))}               ${pct(hits / rows.length)}        ${rx.toFixed(2)}`);
  }
}
const mean = sum / n;
console.log(`\nMean rank gain ${mean.toFixed(3)} over ${n} fish and regions`);
console.log(`With every survey in the spot's own 6 nm block hidden: ${(sumApart / n).toFixed(3)}, and ${worseApart} of ${n} get worse. The gain is for reefs crews have worked, not new water`);
// how often a later visit catches the fish, by what earlier visits to the same 0.01 degree cell caught (2 or more of them)
console.log('\nLater visits that caught it: cells where half or more of the earlier visits did / none did');
for (const [area, id] of [[0, 'red_snapper'], [0, 'vermilion_snapper'], [0, 'black_sea_bass'], [0, 'red_porgy'], [0, 'gray_triggerfish'], [2, 'mutton_snapper'], [2, 'yellowtail_snapper']]) {
  const cell = (v) => `${Math.round(v.lat * 100)},${Math.round(v.lon * 100)}`, past = new Map(), out = { yes: [0, 0], no: [0, 0] };
  for (const v of train) if (v.area === area) { const c = past.get(cell(v)) || [0, 0]; c[0]++; c[1] += v.fish.includes(id); past.set(cell(v), c); }
  for (const v of test) {
    const c = v.area === area && past.get(cell(v));
    if (!c || c[0] < 2 || (c[1] && c[1] / c[0] < 0.5)) continue;
    const o = c[1] ? out.yes : out.no;
    o[0]++; o[1] += v.fish.includes(id);
  }
  console.log(`  ${AREAS[area].id} ${id.padEnd(20)} ${pct(out.yes[1] / out.yes[0])} of ${out.yes[0]}  /  ${pct(out.no[1] / out.no[0])} of ${out.no[0]}`);
}
// catches must never lift water no crew works: the beach and flats inside a reef
for (const id of ['mutton_snapper', 'hogfish', 'gray_snapper', 'lane_snapper']) {
  const lift = (w) => { start(rules, w); return send({ type: 'score', ids: [id], month: 7 }).score; };
  const a0 = lift(null), a1 = lift(surveyFrom(visits)), hdr = json('data/depth.json'), depth = readFileSync(new URL('data/depth.bin', root));
  let worst = 0;
  for (let i = 0; i < a0.length; i++) {
    if (a1[i] <= a0[i]) continue;
    const lon = GRID.west + (i % GRID.width) * GRID.step, lat = GRID.north - Math.floor(i / GRID.width) * GRID.step;
    const r = Math.round((hdr.north - lat) / (hdr.north - hdr.south) * (hdr.height - 1)), c = Math.round((lon - hdr.west) / (hdr.east - hdr.west) * (hdr.width - 1));
    if (depth.readUInt16LE((r * hdr.width + c) * 2) < 6) worst = Math.max(worst, a1[i] - a0[i]);
  }
  if (worst > 10) { bad++; console.log(`  LOW ${id}: a spot under 6 ft gained ${worst} points`); }
}
if (mean < 0.1) bad++;
console.log(bad ? `${bad} problem(s). A fish whose spots don't get better comes out of USE (tools/food_web_2026_12/visits.mjs)` : 'Every fish that uses survey catches gets better spots from them');
process.exit(bad ? 1 : 0);

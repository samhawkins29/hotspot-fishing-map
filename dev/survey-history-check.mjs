// Does "survey crews caught it here before" pick better reef spots for catches it has never seen?
//
// The survey part of the score is built from the EARLIER years only, then every LATER trap set or dive is scored
// with the real hot spot worker, with and without it. Rank: chance that a site where the fish was caught outscores
// one where it wasn't (0.50 = coin flip). Top 5th: catch rate in the app's best fifth of sites.
// Method and limits: docs/FOOD-WEB.md. No satellite images are used.
//
// Run: node dev/survey-history-check.mjs [--all]     --all also lists fish the app doesn't use it for
import { packVisits } from '../js/survey.js';
import { AREAS, USE, readVisits } from '../tools/food_web_2026_12/visits.mjs';
import { json, start, scorer, rank, topFifth } from './reef-survey/score.mjs';

const TEST_FROM = 2021; // first held-back year; nothing in the app was set on later catches
const MIN_HITS = 15;
const all = process.argv.includes('--all');
const rules = json('data/hotspot-rules.json');
const reef = rules.species.filter((s) => s.group === 'reef_bottom').map((s) => s.id);
const { visits, fish } = readVisits();
const REGIONS = Object.keys(USE);

const train = visits.filter((v) => v.year < TEST_FROM), test = visits.filter((v) => v.year >= TEST_FROM);
const use = Object.fromEntries(REGIONS.map((r) => [r, all ? reef : USE[r]]));
const survey = { fish, use, areas: AREAS.map((a) => ({ ...a, years: [0, 0] })), cells: packVisits(train, fish) };

const score = (withSurvey) => { start(rules, withSurvey); const f = scorer(reef); return test.map((v) => f(v.lon, v.lat, v.month)); };
const before = score(null), after = score(survey);

const pct = (x) => `${Math.round(100 * x)}%`.padStart(4);
let bad = 0, sum = 0, n = 0;
for (const region of REGIONS) {
  console.log(`\n${region}\n  ${'fish'.padEnd(20)} caught   rank before > after   best fifth before > after   all sites`);
  for (const id of use[region]) {
    const rows = test.map((v, i) => ({ i, hit: v.fish.includes(id) })).filter(({ i }) => before[i].region === region && !before[i].closed.has(id));
    const hits = rows.filter((r) => r.hit).length;
    if (hits < MIN_HITS) { if (!all) { console.log(`  LOW ${id}: only ${hits} held-back catches`); bad++; } continue; }
    const of = (s) => rows.map(({ i, hit }) => ({ hit, score: s[i].score[id] ?? 0 }));
    const b = of(before), a = of(after), rb = rank(b), ra = rank(a), used = USE[region].includes(id);
    if (used) { sum += ra - rb; n++; }
    const low = used && ra < rb + 0.01;
    if (low) bad++;
    console.log(`  ${low ? 'LOW' : used ? 'ok ' : 'not'} ${id.padEnd(20)} ${String(hits).padStart(4)}     ${rb.toFixed(2)} > ${ra.toFixed(2)}          ${pct(topFifth(b))} > ${pct(topFifth(a))}               ${pct(hits / rows.length)}`);
  }
}
const mean = sum / n;
console.log(`\nMean rank gain ${mean.toFixed(3)} over ${n} fish and regions`);
if (mean < 0.1) bad++;
console.log(bad ? `${bad} problem(s): a fish whose spots don't get better must come out of USE (tools/food_web_2026_12/visits.mjs)` : 'Every fish that uses survey catches gets better spots from them');
process.exit(bad ? 1 : 0);

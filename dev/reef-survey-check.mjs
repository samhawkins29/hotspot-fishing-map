// Do the app's better reef spots line up with where survey crews really caught the fish?
//
// Scores every survey site with the real hot spot worker and reports, per fish and region:
//   rank    chance that a site where the fish was caught outscores one where it wasn't (0.50 = coin flip)
//   top 5th catch rate in the app's best fifth of sites, next to the average
//   hidden  share of catch sites the app scores 0
// Only years held back when the depth ranges were set (SERFS 2021-22, Keys divers 2010-18). Gulf camera counts are at the end.
// No satellite images are used. What this can and can't tell: tools/reef_survey_2026_12/README.md
//
// Run: node dev/reef-survey-check.mjs [--rules other-rules.json] [--all]
//   --all lists every reef fish with 5+ catch sites, not only the guarded ones.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { root, json, start, scorer, rank, topFifth } from './reef-survey/score.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--rules');
const rules = at >= 0 ? JSON.parse(readFileSync(args[at + 1])) : json('data/hotspot-rules.json');
start(rules); // habitat only: survey catches in the score are tested in dev/survey-history-check.mjs

// lowest rank value allowed: about 0.03 under the value measured on 2026-12-22, so a later change can't quietly undo it.
// Three were lowered on 2026-12-23, when the test stopped counting survey spots worked only in the test years (score.mjs). With those
// spots left out of both, the old rounded spots give sea bass 0.87, tomtate 0.70, vermilion 0.53, the exact ones 0.83, 0.70, 0.51.
// With all spots in, as in the app, the exact ones give 0.88, 0.73, 0.53 against 0.87, 0.74, 0.55 before.
// Two Keys floors were lowered with the finer depths (js/bathy.js), each about the size of the noise: gray triggerfish from 0.48
// (value 0.52 to 0.48 on 58 sites, noise 0.04) and lane snapper from 0.57 (0.58 to 0.56 on 144 sites, noise 0.02).
// Keys lane snapper again on 2026-12-25 (0.55 to 0.54, noise 0.02): the stricter scale holds more reefs at the same limit when no catches
// are used. With catches, as in the app, they rank the same or better (dev/score-scale-check.mjs).
const FLOOR = {
  NE: { black_sea_bass: 0.80, red_porgy: 0.66, tomtate: 0.65, sand_perch: 0.65 },
  ECF: { tomtate: 0.67, vermilion_snapper: 0.48, gray_triggerfish: 0.52 },
  KEYS: { mutton_snapper: 0.51, lane_snapper: 0.52, rock_hind: 0.64, gray_triggerfish: 0.45 },
};
// catch sites the app may score 0, at most: divers see Keys triggerfish on shallow reefs that used to be hidden (57%)
const MAX_HIDDEN = { KEYS: { gray_triggerfish: 0.05 } };
const ids = rules.species.filter((s) => s.group === 'reef_bottom').map((s) => s.id);

const explain = scorer(ids);

const pct = (x) => `${(100 * x).toFixed(1)}%`;
let bad = 0;
for (const [file, from, regions] of [['serfs', 2021, ['NE', 'ECF']], ['rvc', 2010, ['KEYS']]]) {
  const { fish, rows } = JSON.parse(gunzipSync(readFileSync(new URL(`dev/reef-survey/${file}.json.gz`, root))));
  const sites = rows.filter((r) => r[0] >= from).map(([, month, lat, lon, , caught]) => ({ ...explain(lon, lat, month), caught: new Set(caught.map((i) => fish[i])) }));
  for (const region of regions) {
    const here = sites.filter((s) => s.region === region);
    console.log(`\n${region}: ${here.length} survey sites`);
    for (const id of args.includes('--all') ? ids : Object.keys(FLOOR[region])) {
      const open = here.filter((s) => !s.closed.has(id)).map((s) => ({ score: s.score[id] ?? 0, hit: s.caught.has(id) }));
      const hits = open.filter((r) => r.hit);
      if (hits.length < 5) continue;
      const v = rank(open), floor = FLOOR[region][id], hidden = hits.filter((r) => !r.score).length / hits.length;
      const low = (floor != null && v < floor) || hidden > (MAX_HIDDEN[region]?.[id] ?? 1);
      if (low) bad++;
      console.log(`  ${low ? 'LOW' : 'ok '} ${id.padEnd(20)} caught at ${String(hits.length).padStart(4)}  rank ${v.toFixed(2)}  top 5th ${pct(topFifth(open))} vs ${pct(hits.length / open.length)}  hidden ${pct(hidden)}`);
    }
  }
}
// Gulf: NOAA camera drops, 1995-2017, published only as a mean count per 10-minute square. Match = rank correlation
// between a square's mean app score and its fish count: 0 = no match, 1 = same order. Never used to set a range.
const MATCH_FLOOR = { red_grouper: [0.29, 0.31] }; // May, August; 0.23 and 0.31 with the old 150-330 ft spring range
const GULF_MONTHS = [5, 8];
const squares = JSON.parse(gunzipSync(readFileSync(new URL('dev/reef-survey/gulf.json.gz', root))));
/** Average ranks, ties sharing the middle. */
function ranks(a) {
  const order = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), out = [];
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j < order.length && order[j][0] === order[i][0]) j++;
    for (let k = i; k < j; k++) out[order[k][1]] = (i + j - 1) / 2;
    i = j;
  }
  return out;
}
function match(a, b) {
  const x = ranks(a), y = ranks(b), m = (a.length - 1) / 2;
  const dot = (p, q) => p.reduce((t, v, i) => t + (v - m) * (q[i] - m), 0);
  return dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y));
}
console.log(`\nGulf: ${squares.length} squares of NOAA camera drops`);
for (const id of Object.keys(squares[0].count)) {
  const v = GULF_MONTHS.map((month) => match(
    squares.map((q) => q.at.reduce((t, [lon, lat]) => t + (explain(lon, lat, month).score[id] ?? 0), 0) / q.at.length),
    squares.map((q) => q.count[id])));
  const low = MATCH_FLOOR[id]?.some((f, i) => v[i] < f);
  if (low) bad++;
  console.log(`  ${low ? 'LOW' : 'ok '} ${id.padEnd(20)} seen in ${String(squares.filter((q) => q.count[id] > 0).length).padStart(3)}  match ${v.map((x) => x.toFixed(2)).join(' May, ')} Aug`);
}
console.log(bad ? `\n${bad} below the floor or hiding too many catch sites` : '\nAll at or above the floor');
process.exit(bad ? 1 : 0);

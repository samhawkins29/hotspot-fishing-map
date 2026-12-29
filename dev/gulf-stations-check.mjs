// Do NOAA's Gulf reef camera catches pick better reef spots at stations they have never seen?
//
// The stations have no date, so instead of holding back years this hides a fifth of the stations at a time (all drops
// at one position together), scores them with the real worker from the other four fifths, and repeats. Then the harder
// test: every camera in the station's own 0.1 degree block (about 6 nm) hidden; the blocks beside it still count. Areas closed to fishing are left out (they score 0).
// The NMFS bottom longline is a separate survey that is not in the score: it must not get clearly worse.
//
// Run: node dev/gulf-stations-check.mjs [--all] [--no-spots]     --no-spots: without the camera spots on the map. --all also lists fish the app doesn't use the cameras for
import { packVisits } from '../js/survey.js';
import { AREAS, USE, readGulf } from '../tools/food_web_2026_12/visits.mjs';
import { json, start, scorer, rank, topFifth, onlyPlaces } from './reef-survey/score.mjs';

const REGIONS = ['PAN', 'BIGBEND', 'SW'], MONTH = 6, MIN_HITS = 15, all = process.argv.includes('--all');
const rules = json('data/hotspot-rules.json');
rules.trust = json('data/source-grades.json').trust; // as the app loads them
const { visits, fish } = readGulf('camera'), use = Object.fromEntries(REGIONS.map((r) => [r, all ? fish : USE[r]]));
const surveyFrom = (rows) => ({ fish, use, areas: AREAS.map((a) => ({ ...a, years: [0, 0] })), cells: packVisits(rows, fish) });
// The camera spots off the Panhandle are on the map because of these stations (tools/destin_places_2026_12), so the spots at a hidden station are hidden too.
const isSpot = (f) => f.properties.id.startsWith('DES-CAM'), deg = Math.PI / 180, SPOTS = !process.argv.includes('--no-spots');
const nm = (v, [lon, lat]) => Math.hypot((v.lat - lat) * 60, (v.lon - lon) * 60 * Math.cos(lat * deg));
const hideSpots = (rows) => onlyPlaces((f) => !isSpot(f) || (SPOTS && rows && !rows.some((v) => Math.abs(v.lat - f.geometry.coordinates[1]) < 0.003 && nm(v, f.geometry.coordinates) <= 0.1)));
const score = (survey, rows) => { start(rules, survey); const f = scorer(fish); return rows.map((v) => f(v.lon, v.lat, MONTH)); };
const hideFolds = (fold, n) => {
  const out = [];
  for (let k = 0; k < n; k++) {
    const at = visits.map((v, i) => i).filter((i) => fold(visits[i]) === k);
    hideSpots(at.map((i) => visits[i]));
    score(surveyFrom(visits.filter((v) => fold(v) !== k)), at.map((i) => visits[i])).forEach((e, j) => { out[at[j]] = e; });
  }
  return out;
};
const position = (v) => (Math.round(v.lat * 1e4) * 7919 + Math.round(-v.lon * 1e4) * 104729) % 5;
const block = (v) => (Math.floor(v.lat * 10) & 1) * 2 + (Math.floor(v.lon * 10) & 1);
hideSpots(null);
const before = score(null, visits), after = hideFolds(position, 5), apart = hideFolds(block, 4);

const pct = (x) => `${Math.round(100 * x)}%`.padStart(4);
let bad = 0, sum = 0, sumApart = 0, n = 0;
console.log(`${'area'.padEnd(8)} ${'fish'.padEnd(18)} seen at    rank habitat > with cameras (own block hidden)    best fifth    all sites`);
for (const region of REGIONS) for (const id of use[region]) {
  const rows = visits.map((v, i) => ({ i, hit: v.fish.includes(id) })).filter(({ i }) => before[i].region === region && !before[i].closed.has(id));
  const hits = rows.filter((r) => r.hit).length, used = USE[region].includes(id);
  if (hits < MIN_HITS) { console.log(`${region.padEnd(8)} ${id.padEnd(18)} only ${hits}`); bad += used; continue; }
  const of = (s) => rows.map(({ i, hit }) => ({ hit, score: s[i].score[id] ?? 0 })), [b, a, x] = [before, after, apart].map(of);
  const [rb, ra, rx] = [b, a, x].map(rank), low = used && ra < rb + 0.03;
  if (used) { sum += ra - rb; sumApart += rx - rb; n++; }
  bad += low;
  console.log(`${region.padEnd(8)} ${id.padEnd(18)} ${String(hits).padStart(4)} of ${String(rows.length).padEnd(5)}  ${rb.toFixed(2)} > ${ra.toFixed(2)} (${rx.toFixed(2)})      ${pct(topFifth(b))} > ${pct(topFifth(a))}    ${pct(hits / rows.length)}  ${low ? 'LOW' : used ? 'ok' : 'not used'}`);
}
console.log(`Mean rank gain ${(sum / n).toFixed(3)}; ${(sumApart / n).toFixed(3)} with the cameras in each station's own 6 nm block hidden (neighbouring blocks still count)`);

const line = readGulf('longline').visits;
hideSpots(null);
const l0 = score(null, line);
hideSpots([]);
const l1 = score(surveyFrom(visits), line);
console.log('\nSeparate longline survey, habitat > with cameras');
for (const region of REGIONS) for (const id of USE[region]) {
  const rows = line.map((v, i) => ({ i, hit: v.fish.includes(id) })).filter(({ i }) => l0[i].region === region && !l0[i].closed.has(id));
  if (rows.filter((r) => r.hit).length < MIN_HITS) continue;
  const [rb, ra] = [l0, l1].map((s) => rank(rows.map(({ i, hit }) => ({ hit, score: s[i].score[id] ?? 0 }))));
  if (ra < rb - 0.04) bad++;
  console.log(`${region.padEnd(8)} ${id.padEnd(18)} ${rb.toFixed(2)} > ${ra.toFixed(2)}${ra < rb - 0.04 ? '  LOW' : ''}`);
}
if (sum / n < 0.1 || sumApart < 0) bad++;
console.log(bad ? `${bad} problem(s)` : 'Gulf fish that use the cameras get better spots from them');
process.exit(bad ? 1 : 0);

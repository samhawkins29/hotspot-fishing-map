// Do the inshore scores find fish? FWC survey nets from 2015 to 2023, scored with the app's own code and a catch map
// made only from nets up to 2014, so no net is judged by its own catch. Inside one bay and one month:
//   rank match: how often a net that caught the fish sat on a higher score than one that didn't (0.5 = a coin flip)
//   best fifth: how many more nets caught it in the best-scored fifth of the water than usual (1 = no better)
// Passes when every fish on the catch map does better with it than on habitat alone. How and limits: docs/SCORING.md, "Inshore catches".
//
// Run: node dev/inshore-catch-check.mjs      (a few seconds)
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { inshoreHarness, root } from './inshore-check.mjs';

const open = (f) => JSON.parse(gunzipSync(readFileSync(new URL(`tools/inshore_catch_2026_12/${f}`, root))));
const T = open('nets-2015-2023.json.gz'), early = open('survey-until-2014.json.gz'), n = T.gx.length;
const now = JSON.parse(readFileSync(new URL('data/inshore-survey.json', root)));
const group = T.bay.map((b, i) => b * 12 + T.month[i]);

async function scores(survey) {
  const { dbg: D } = await inshoreHarness({ survey }), tile = T.gx.map((x, i) => Math.floor(T.gy[i] / 500) * 100 + Math.floor(x / 500));
  const order = [...T.gx.keys()].sort((a, b) => tile[a] - tile[b]), out = Object.fromEntries(T.fish.map((s) => [s, new Float64Array(n)]));
  let last = -1;
  for (const i of order) {
    const lon = D.lonOf(T.gx[i]), lat = D.latOf(T.gy[i]);
    if (tile[i] !== last) { await Promise.all(D.tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6).map(D.loadTile)); last = tile[i]; }
    const c = D.cellAt(lon, lat);
    if (!c) continue;
    const cell = D.cellOf(c.tile, c.i);
    for (const s of T.fish) if (D.rules.species[s]) out[s][i] = D.evalCell(D.C.byId[s], D.rules.species[s], T.month[i], c.lon, c.lat, cell, true)?.score ?? 0;
  }
  return out;
}

function judge(v, bit) {
  const by = new Map();
  for (let i = 0; i < n; i++) { if (!by.has(group[i])) by.set(group[i], []); by.get(group[i]).push(i); }
  let win = 0, pairs = 0, top = 0, usual = 0;
  for (const g of by.values()) {
    const hit = (i) => (T.caught[i] >> bit) & 1, a = g.filter(hit), b = g.filter((i) => !hit(i));
    for (const i of a) for (const j of b) win += v[i] > v[j] ? 1 : v[i] === v[j] ? 0.5 : 0;
    pairs += a.length * b.length;
    if (g.length < 10) continue;
    // ties share the places they cover
    const s = [...g].sort((x, y) => v[y] - v[x]), k = Math.round(g.length / 5), cut = v[s[k - 1]];
    const above = g.filter((i) => v[i] > cut), at = g.filter((i) => v[i] === cut), rate = (q) => (q.length ? q.filter(hit).length / q.length : 0);
    top += above.filter(hit).length + (k - above.length) * rate(at); usual += k * a.length / g.length;
  }
  return { match: win / pairs, lift: top / usual };
}

const before = await scores(null), after = await scores(early);
let fails = 0;
console.log(`${n} nets, 2015-2023.  rank match / best fifth against usual:  habitat alone -> with where nets caught it up to 2014`);
T.fish.forEach((s, bit) => {
  const caught = T.caught.filter((c) => (c >> bit) & 1).length, a = judge(before[s], bit), b = judge(after[s], bit), on = s in now.fish;
  const good = !on || (b.match > a.match && b.lift > a.lift);
  if (!good) fails++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${s.padEnd(18)} ${String(caught).padStart(5)} nets  ${a.match.toFixed(2)} / ${a.lift.toFixed(2)}${on ? `  ->  ${b.match.toFixed(2)} / ${b.lift.toFixed(2)}` : '   not on the catch map'}`);
});
console.log(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);

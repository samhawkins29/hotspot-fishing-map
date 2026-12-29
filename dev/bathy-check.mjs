// Finer depths (data/bathy, js/bathy.js) against depths measured by others: node dev/bathy-check.mjs
// Keys divers (Reef Visual Census) and SERFS trap crews wrote their own depth down at each site. Neither was used to build the
// depths, except that the divers' depths at the Dry Tortugas showed which of NOAA's two depth models to use there.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const ROOT = new URL('../', import.meta.url);
globalThis.fetch = async (u) => new Response(readFileSync(new URL(String(u), ROOT)));
const { loadDepthGrid, depthAt } = await import('../js/depth.js');
const { depthFine, depthNow } = await import('../js/bathy.js');
await loadDepthGrid();
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

for (const [name, file, floor] of [['Keys divers', 'rvc', 0.8], ['east Florida trap crews', 'serfs', 0.8]]) {
  const seen = new Map();
  for (const [, , lat, lon, ft] of JSON.parse(gunzipSync(readFileSync(new URL(`dev/reef-survey/${file}.json.gz`, ROOT)))).rows) if (ft) seen.set(`${lat},${lon},${ft}`, [lon, lat, ft]);
  const fine = [], coarse = [];
  for (const [lon, lat, ft] of [...seen.values()].sort((a, b) => a[0] - b[0])) {
    const d = await depthFine(lon, lat), c = depthAt(lon, lat);
    if (d.fine && d.avg && c) { fine.push(Math.abs(d.avg - ft)); coarse.push(Math.abs(c - ft)); }
  }
  const within = (a) => a.filter((v) => v <= 10).length / a.length;
  ok(fine.length > 0.95 * seen.size, `${name}: fine depth at ${fine.length} of ${seen.size} spots`);
  ok(within(fine) >= floor, `${name}: average within 10 ft at ${(100 * within(fine)).toFixed(0)}% of spots, typically ${mid(fine)} ft off (half-mile grid: ${(100 * within(coarse)).toFixed(0)}%, ${mid(coarse)} ft)`);
}

// A tapped depth is never more than NOAA's chart (tools/cap_depths.py): 5,300 depth numbers near the inlets
const chart = JSON.parse(readFileSync(new URL('dev/contours-soundings.json', ROOT))).points.sort((a, b) => a[0] - b[0]);
let read = 0, over = 0, before = 0, steep = 0;
for (const [lon, lat, ft] of chart) {
  const d = await depthFine(lon, lat);
  if (!d.fine || !d.ft) continue; // land on our grid
  read++; over += d.ft >= ft + 1 || d.ft > d.avg; before += d.avg >= ft + 1; steep += d.steep;
}
ok(read > 0.95 * chart.length && over === 0, `no tap says more water than the chart at ${read} of its depths near the inlets (the averages did at ${(100 * before / read).toFixed(0)}%)`);
ok(steep > 0.03 * read && steep < 0.4 * read, `${(100 * steep / read).toFixed(0)}% of them get the steep bottom warning`);
{
  // the chart tile did not load: the average answers and does not claim to be held to the chart
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => { if (/\/s_/.test(u)) throw new Error('no signal'); return real(u); };
  const { depthFine: weak } = await import('../js/bathy.js?weak');
  const w = await weak(-81.2, 30.35);
  ok(w.fine && !w.held && w.ft === w.avg, 'without the chart tile a tap falls back to the average and says so');
  globalThis.fetch = real;
}

// charted wrecks, rocks and obstructions that stand above the bottom (js/dangers.js)
const { dangersNear } = await import('../js/dangers.js');
const { marks } = JSON.parse(readFileSync(new URL('data/charted-dangers.json', ROOT)));
for (const [name, lat, lon, ft] of [['obstruction off Destin', 30.3142, -86.4224, 2], ['dangerous wreck off Key West', 24.6229, -81.9819, 3], ['fish haven off Palm Beach', 26.8951, -80.0490, 6], ['fish haven off Pompano Beach', 26.3073, -80.0712, 6]]) {
  const d = await depthFine(lon, lat), [m] = dangersNear(marks, { lon, lat }, d.ft);
  ok(m?.ft === ft && d.ft > ft + 10, `${name}: ${m?.ft} ft over it, ${m?.yards} yards from the tap (the bottom reads ${d.ft} ft)`);
}
ok(!dangersNear(marks, { lon: -81.0608, lat: 30.3508 }, 71).length, 'nothing charted at an empty spot off Mayport');
const [area] = marks.filter((m) => m[4] && m[3] != null);
ok(dangersNear([area], { lon: area[0], lat: area[1] }, 500)[0]?.yards === 0, 'inside a charted area counts as right here');

ok((await depthFine(-81.9, 28.5)).ft === null, 'land near Orlando has no depth');
const deep = await depthFine(-79.6, 30.2);
ok(!deep.fine && deep.ft > 1200, `past 1,200 ft the half-mile grid answers (${deep.ft} ft)`);
ok((await depthFine(-95, 27)).ft === null, 'outside the map there is no depth');
const here = await depthFine(-81.2, 30.35);
const box = depthNow(-81.2, 30.35);
ok(box.ft === here.ft && box.held === true, `the position box reads the same depth as a tap, held to the chart, off Mayport (${here.ft} ft)`);
// no step where two tiles meet (30.5 N, 81.5 W and so on)
let worst = 0;
for (let lon = -81.2; lon < -80.6; lon += 0.013) {
  const [a, b] = [await depthFine(lon, 30.50001), await depthFine(lon, 30.49999)];
  if (a.ft && b.ft) worst = Math.max(worst, Math.abs(a.ft - b.ft));
}
ok(worst <= 1, `tiles meet without a step (${worst} ft)`);
const minor = JSON.parse(readFileSync(new URL('data/contours.json', ROOT))).features;
ok([100, 200, 600, 1000, 1500].every((ft) => minor.some((f) => f.properties.depth_ft === ft && !f.properties.minor)), 'the five main depth lines are there');

console.log(fails ? `\n${fails} depth check(s) failed` : '\nAll depth checks passed');
process.exit(fails ? 1 : 0);

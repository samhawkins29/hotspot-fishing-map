// Does the western score rank real survey catches? Every set gets the score the app gives that spot; 0.5 = coin flip.
//   node tools/west_scores_2026_12/spot_test.mjs SETS.json      SETS.json from sets.py (NOAA longline 1995-2013, SEAMAP trawls 1987-2010)
import { readFileSync } from 'node:fs';
globalThis.name = 'west';
const { compileRules, packStructures, evalCell, buildStructIndex, regionOf } = await import('../../js/hotspot-engine.js');
const { westRules } = await import('../../js/hotspots-west.js');
const D = new URL('../../data/', import.meta.url), J = (p) => JSON.parse(readFileSync(new URL(p, D)));
const rules = J('hotspot-rules.json'); rules.trust = J('source-grades.json').trust;
const C = compileRules(westRules(rules)), S = packStructures(J('gulf-places.json')), h = J('west/depth.json'), b = readFileSync(new URL('west/depth.bin', D));
const v = (r, c) => b.readUInt16LE((r * h.width + c) * 2);
const auc = (rows) => { // chance that a set with the fish scores above one without
  const s = [...rows].sort((x, y) => x[0] - y[0]); let n = 0, sum = 0;
  for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) if (s[k][1]) { n++; sum += (i + j + 1) / 2; } i = j; }
  const m = s.length - n; return (sum - n * (n + 1) / 2) / (n * m);
};
const show = (a) => `${a.filter((r) => r[1]).length} of ${a.length}`;
const band = (sp, st) => sp.depthByRegion[C.regions.findIndex((r) => r.id === st)] || sp.depth;
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sets = JSON.parse(readFileSync(process.argv[2])).filter((s) => s.lon < -88.5);
for (const sp of C.species) {
  const idx = buildStructIndex(C, sp, S);
  for (const survey of ['longline', 'trawl']) for (const st of ['MS', 'LA', 'TX']) {
    const rows = sets.filter((s) => s.v === survey && s.st === st).map((s) => {
      const r = Math.round((h.north - s.lat) * (h.height - 1) / (h.north - h.south)), c = Math.round((s.lon - h.west) * (h.width - 1) / (h.east - h.west));
      let mn = 1e9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) mn = Math.min(mn, v(r + i, c + j));
      const e = evalCell(C, sp, { lon: s.lon, lat: s.lat, region: regionOf(C, s.lon, s.lat), depth: v(r, c), depthMin: mn, sstF: NaN, front: NaN, chl: NaN, edge: NaN }, 1, idx, S);
      return [e ? e.fine : 0, s.f.includes(sp.id), `${Math.round(s.lat * 4)},${Math.round(s.lon * 4)}`, v(r, c) >= band(sp, st).opt_min && v(r, c) <= band(sp, st).opt_max];
    });
    const n = rows.filter((r) => r[1]).length;
    if (n < 25 || !sp.season[C.regions.findIndex((r) => r.id === st)].some((x) => x > 0)) continue;
    const by = {}; for (const r of rows) (by[r[2]] ||= []).push(r);
    const g = Object.values(by), boot = Array.from({ length: 200 }, () => auc(g.flatMap(() => g[Math.floor(rnd() * g.length)]))).sort((x, y) => x - y);
    console.log(`${sp.id.padEnd(18)} ${st} ${survey.padEnd(8)} ${n} of ${rows.length} sets  ${auc(rows).toFixed(2)}  (${boot[5].toFixed(2)} to ${boot[194].toFixed(2)})  colored on the map: ${show(rows.filter((r) => r[0] >= C.minScore))} sets with it, others at the same depths ${show(rows.filter((r) => r[0] < C.minScore && r[3]))}`);
  }
}

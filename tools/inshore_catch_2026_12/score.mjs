// The app's own inshore score at each catch position, every inshore fish, with no satellite reading (temperature neutral).
// node tools/inshore_catch_2026_12/score.mjs in.csv out.csv [survey.json | none]    in: id,month,gx,gy
// survey: the catch map to use instead of data/inshore-survey.json (one built with --until, for a fair test), or none
import { readFileSync, writeFileSync } from 'node:fs';
import { inshoreHarness } from '../../dev/inshore-check.mjs';
const [, , inp, outp, survey] = process.argv;
const h = await inshoreHarness({ selected: ['red_drum'], month: 6, survey: survey && (survey === 'none' ? null : JSON.parse(readFileSync(survey, 'utf8'))) }), D = h.dbg;
const R = D.rules, ids = Object.keys(R.species);
const rows = readFileSync(inp, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
rows.sort((a, b) => (Math.floor(a[2] / 500) - Math.floor(b[2] / 500)) || (Math.floor(a[3] / 500) - Math.floor(b[3] / 500)));
const out = ['id,' + ids.flatMap((s) => [`${s}.score`, `${s}.hab`]).join(',')];
let last = '';
for (const [id, m, gx, gy] of rows) {
  const lon = D.lonOf(+gx), lat = D.latOf(+gy), near = D.tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6), key = near[0]?.f;
  if (key !== last) { await Promise.all(near.map(D.loadTile)); last = key; }
  const c = D.cellAt(lon, lat), cell = D.cellOf(c.tile, c.i);
  out.push(id + ',' + ids.map((s) => { const r = D.evalCell(D.C.byId[s], R.species[s], +m, c.lon, c.lat, cell, true); return r ? `${r.score},${r.hab.toFixed(4)}` : ','; }).join(','));
}
writeFileSync(outp, out.join('\n') + '\n');

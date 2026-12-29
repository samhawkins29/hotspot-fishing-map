// Which inshore cell (js/inshore-model.js) each catch position falls in, and what is mapped there.
// node tools/inshore_catch_2026_12/cells.mjs points.csv out.csv     points.csv: id,lon,lat (header row)
// A point off the grid takes the nearest cell within 3 cells (about 600 m); snap_m says how far it moved.
import { readFileSync, writeFileSync } from 'node:fs';
import { inshoreHarness } from '../../dev/inshore-check.mjs';
import { FEATURES } from '../../js/inshore-model.js';
import { regionOf } from '../../js/hotspot-engine.js';
const [, , inp, outp] = process.argv;
const h = await inshoreHarness({ selected: ['red_drum'], month: 6 }), D = h.dbg;
const rows = readFileSync(inp, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
for (const r of rows) r.k = `${Math.floor(+r[1] + 88.5)}_${Math.floor(31.5 - +r[2])}`; // keep one tile's points together
rows.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
const out = ['id,gx,gy,snap_m,region,depth,grass,' + FEATURES.join(',')];
const step = 0.002; let last = '';
for (const [id, a, b] of rows) {
  const lon = +a, lat = +b; if (!Number.isFinite(lon) || !Number.isFinite(lat) || a === '') continue;
  const near = D.tilesIn(lon - 0.007, lat - 0.007, lon + 0.007, lat + 0.007), key = near.map((t) => t.f).join();
  if (key !== last) { await Promise.all(near.map(D.loadTile)); last = key; }
  const cos = Math.cos(lat * Math.PI / 180);
  let best = null, bd = Infinity;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const c = D.cellAt(lon + dx * step, lat + dy * step); if (!c) continue;
    const m = dx || dy ? Math.hypot((c.lon - lon) * cos, c.lat - lat) * 111200 : 0;
    if (m < bd) { bd = m; best = c; }
  }
  if (!best) continue;
  const c = D.cellOf(best.tile, best.i), reg = regionOf(D.C, best.lon, best.lat);
  out.push([id, Math.round((best.lon + 88.5) / step - 0.5), Math.round((31.5 - best.lat) / step - 0.5), Math.round(bd), D.C.regions[reg]?.id ?? '', Number.isFinite(c.depth) ? c.depth : '', c.grass, ...FEATURES.map((f) => (Number.isFinite(c.d[f]) ? c.d[f] : ''))].join(','));
}
writeFileSync(outp, out.join('\n') + '\n');
console.log(rows.length, 'points,', out.length - 1, 'on the inshore grid');

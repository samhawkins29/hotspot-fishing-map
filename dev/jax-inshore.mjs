// Northeast Florida inshore check: scores every inshore cell between Fernandina and
// Matanzas with the app's real habitat code (js/inshore.js habitatScore) and prints
// the top spots per fish, labelled with the nearest named landmark, plus a summary
// of which habitat drives the heat.
//
// Run: node dev/jax-inshore.mjs [--month 12] [--sst 58] [--species sheepshead,southern_flounder]
//   --sst F   water temperature to assume everywhere (default: none, temperature term = 1)
import { readFileSync } from 'node:fs';
import { compileRules, regionOf, trap } from '../js/hotspot-engine.js';
import { habitatScore, seasonalParams, restrictedLookup } from '../js/inshore.js';

const root = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const month = Number(args.month || 12);
const sstF = args.sst ? Number(args.sst) : NaN;
const ids = String(args.species || 'sheepshead,southern_flounder,gulf_flounder,spotted_seatrout').split(',');
const BOX = [-81.85, 29.6, -81.15, 30.75]; // Matanzas to the St Marys

const rules = JSON.parse(readFileSync(new URL('data/hotspot-rules.json', root)));
const R = JSON.parse(readFileSync(new URL('data/inshore-rules.json', root)));
const C = compileRules(rules);
const restrictedAt = restrictedLookup(R.restricted_areas || []);
const index = JSON.parse(readFileSync(new URL('data/inshore/index.json', root)));
const G = index.grid;
const CH = Object.fromEntries(index.channels.map((c, i) => [c, i]));
const FEATURES = ['seagrass', 'oyster', 'marsh_edge', 'docks', 'bridges', 'hard_structure', 'inlet', 'channel_edge'];

// landmarks for labelling (approximate positions, for this report only)
const PLACES = [
  ['St Johns jetties (Mayport)', -81.385, 30.405], ['Mayport ferry / Fort George slip', -81.425, 30.393],
  ['Little Jetties / Wonderwood', -81.437, 30.392], ['Sisters Creek / Heckscher bridge', -81.452, 30.41],
  ['Fort George Inlet', -81.415, 30.44], ['Clapboard / Mill Cove', -81.5, 30.39], ['Blount Island', -81.52, 30.405],
  ['Dames Point Bridge', -81.556, 30.384], ['Dunn / Broward creek mouths', -81.6, 30.43], ['Trout River mouth', -81.64, 30.43],
  ['Downtown bridges (Main St/Hart)', -81.655, 30.32], ['Fuller Warren / Ortega', -81.68, 30.31], ['Buckman Bridge', -81.69, 30.19],
  ['Shands Bridge', -81.64, 29.98], ['Nassau Sound bridge (A1A)', -81.45, 30.52], ['Amelia River / Fernandina docks', -81.465, 30.67],
  ['Fernandina (St Marys) jetties', -81.41, 30.705], ['ICW at Pablo Creek / Beach Blvd', -81.43, 30.29], ['ICW at JTB / Palm Valley', -81.42, 30.24],
  ['Tolomato / Guana', -81.34, 30.03], ['Vilano bridge / St Augustine inlet', -81.295, 29.91], ['Bridge of Lions', -81.31, 29.892],
  ['St Augustine ICW south (Crescent/Moultrie)', -81.3, 29.82], ['Matanzas Inlet', -81.23, 29.715],
];
const nm = (lon1, lat1, lon2, lat2) => Math.hypot((lon1 - lon2) * Math.cos(lat1 * Math.PI / 180), lat1 - lat2) * 60;
const near = (lon, lat) => { let b = null, bd = 1e9; for (const [n, x, y] of PLACES) { const d = nm(lon, lat, x, y); if (d < bd) { bd = d; b = n; } } return `${b} (${bd.toFixed(1)} nm)`; };

const cells = [];
for (const t of index.tiles) {
  if (t.bbox[0] > BOX[2] || t.bbox[2] < BOX[0] || t.bbox[1] > BOX[3] || t.bbox[3] < BOX[1]) continue;
  const buf = readFileSync(new URL('data/inshore/' + t.f, root));
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.length);
  const Rn = dv.getUint32(0, true), N = dv.getUint32(4, true);
  const off = 8 + Rn * 6;
  let k = 0;
  for (let r = 0; r < Rn; r++) {
    const o = 8 + r * 6, row = dv.getUint16(o, true), c0 = dv.getUint16(o + 2, true), n = dv.getUint16(o + 4, true);
    for (let j = 0; j < n; j++, k++) {
      const gx = t.tx * G.tile + c0 + j, gy = t.ty * G.tile + row;
      const lon = G.west + (gx + 0.5) * G.step, lat = G.north - (gy + 0.5) * G.step;
      if (lon < BOX[0] || lon > BOX[2] || lat < BOX[1] || lat > BOX[3]) continue;
      if (restrictedAt(lon, lat)) continue; // federal restricted area: the app never scores these
      const v = (c) => buf[off + CH[c] * N + k];
      const d = {};
      for (const f of FEATURES) { const q = v(f); d[f] = q === 255 ? Infinity : q * index.dist_unit_m[f]; }
      const dq = v('depth');
      cells.push({ lon, lat, cell: { depth: dq === 255 ? NaN : dq / 4, grass: v('grass'), d } });
    }
  }
}
console.log(`NE inshore cells: ${cells.length}; month ${month}; SST ${Number.isFinite(sstF) ? sstF + ' F' : 'not used'}`);
const grassCells = cells.filter((c) => c.cell.grass > 0).length;
console.log(`cells inside mapped seagrass: ${grassCells}; within 600 m of seagrass: ${cells.filter((c) => c.cell.d.seagrass <= 600).length}`);

for (const id of ids) {
  const sp = C.byId[id], spRule = R.species[id];
  if (!sp || !spRule) { console.log(`\n${id}: not an inshore fish`); continue; }
  const sstC = (sstF - 32) * 5 / 9;
  let temp = 1;
  const bandF = spRule.sst_f_by_region?.NE; // every cell in this box is NE
  if (sp.sst && Number.isFinite(sstC)) temp = sp.lethal != null && sstC <= sp.lethal ? 0.3 : 0.35 + 0.65 * (bandF ? trap(sstF, bandF, 0) : trap(sstC, sp.sst, 0));
  const cold = spRule.cold_trigger_f != null && Number.isFinite(sstF) && sstF < spRule.cold_trigger_f;
  const scored = cells.map((c) => {
    const reg = regionOf(C, c.lon, c.lat);
    const season = reg < 0 ? 0 : (spRule.season_by_region?.[C.regions[reg].id]?.[month - 1] ?? sp.season[reg][month - 1]) || 0;
    const h = habitatScore(R, spRule, month, cold, c.cell, reg < 0 ? null : C.regions[reg].id);
    return { ...c, score: Math.round(100 * season * h.hab * temp), h, season };
  }).sort((a, b) => b.score - a.score);
  const p = seasonalParams(spRule, month, cold, 'NE');
  console.log(`\n=== ${id}  season NE ${scored[0]?.season}  temp x${temp.toFixed(2)}${cold ? ' (cold pattern)' : ''}  depth ${JSON.stringify(p.depth)}`);
  console.log(`   affinity ${FEATURES.map((f) => `${f} ${p.affinity[f] ?? 0}`).join(', ')}${p.inletPull ? `  inlet pull ${p.inletPull.near_m}-${p.inletPull.far_m} m floor ${p.inletPull.floor}` : ''}`);
  const hot = scored.filter((s) => s.score >= 55);
  console.log(`   cells >= 55: ${hot.length} (${(100 * hot.length / cells.length).toFixed(1)}%), >= 40: ${scored.filter((s) => s.score >= 40).length}`);
  const lead = {};
  for (const s of hot) { const f = s.h.terms[0]?.f || 'none'; lead[f] = (lead[f] || 0) + 1; }
  console.log(`   top habitat in hot cells: ${Object.entries(lead).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(', ')}`);
  const spots = [];
  for (const s of scored) {
    if (spots.length >= 10 || s.score < 40) break;
    if (spots.some((q) => nm(q.lon, q.lat, s.lon, s.lat) < 0.6)) continue;
    spots.push(s);
  }
  for (const s of spots) {
    const t = s.h.terms.slice(0, 3).map((x) => `${x.f}${Number.isFinite(x.d) ? '@' + Math.round(x.d) + 'm' : ''}`).join(' + ');
    console.log(`   ${String(s.score).padStart(3)}  ${s.lat.toFixed(3)},${s.lon.toFixed(3)}  ${Number.isFinite(s.cell.depth) ? s.cell.depth + ' ft' : '? ft'}  ${t}  | ${near(s.lon, s.lat)}`);
  }
}

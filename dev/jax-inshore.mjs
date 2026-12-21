// Northeast Florida inshore check: scores every inshore cell between Fernandina and
// Matanzas with the app's real scoring path (js/inshore.js evalCell through a stubbed map,
// so season weight, temperature, modifiers, tide and restricted areas match the app) and
// prints the top spots per fish, labelled with the nearest named landmark, plus a summary
// of which habitat drives the heat. Equal scores are ranked by the app's Top spots tie-break.
//
// Run: node dev/jax-inshore.mjs [--month 12] [--sst 58] [--species sheepshead,southern_flounder]
//        [--now 2026-12-21T14:00:00]
//   --sst F    water temperature to assume everywhere (default: none, temperature term = 1)
//   --now T    use data/sat/tides_latest.json at this time (default: no tide effect)
import { readFileSync } from 'node:fs';
import { tieBreak } from '../js/inshore.js';
import { inshoreHarness, root } from './inshore-check.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const month = Number(args.month || 12);
const sstF = args.sst ? Number(args.sst) : NaN;
const ids = String(args.species || 'sheepshead,southern_flounder,gulf_flounder,spotted_seatrout,red_drum').split(',');
const BOX = [-81.85, 29.6, -81.15, 30.75]; // Matanzas to the St Marys
const FEATURES = ['seagrass', 'oyster', 'marsh_edge', 'docks', 'bridges', 'hard_structure', 'inlet', 'channel_edge'];

const now = args.now ? Date.parse(args.now) : null;
const tides = now ? JSON.parse(readFileSync(new URL('data/sat/tides_latest.json', root))) : null;
const h = await inshoreHarness({ sstF, month, tides, now: now ?? Date.UTC(2000, 0, 1), selected: ids });
h.dbg.refreshTideNow();
const { evalCell, rules: R, C } = h.dbg;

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

const cells = await h.cellsIn(BOX);
console.log(`NE inshore cells: ${cells.length}; month ${month}; SST ${Number.isFinite(sstF) ? sstF + ' F' : 'not used'}; tide ${now ? new Date(now).toISOString() : 'not used'}`);
console.log(`cells inside mapped seagrass: ${cells.filter((c) => c.cell.grass > 0).length}; within 600 m of seagrass: ${cells.filter((c) => c.cell.d.seagrass <= 600).length}`);

for (const id of ids) {
  const sp = C.byId[id], spRule = R.species[id];
  if (!sp || !spRule) { console.log(`\n${id}: not an inshore fish`); continue; }
  const scored = [];
  for (const c of cells) {
    const r = evalCell(sp, spRule, month, c.lon, c.lat, c.cell, true);
    if (!r) continue; // restricted area or out of season / region
    scored.push({ ...c, r, score: r.score, rank: r.score + tieBreak(r.params, c.cell) });
  }
  scored.sort((a, b) => b.rank - a.rank);
  const top = scored[0]?.r;
  if (!top) { console.log(`\n=== ${id}: no scored cells`); continue; }
  const p = top.params;
  console.log(`\n=== ${id}  season NE ${top.season}  temp x${top.temp.toFixed(2)}${top.cold ? ' (cold pattern)' : ''}  depth ${JSON.stringify(p.depth)}`);
  console.log(`   affinity ${FEATURES.map((f) => `${f} ${p.affinity[f] ?? 0}`).join(', ')}${p.inletPull ? `  inlet pull ${p.inletPull.near_m}-${p.inletPull.far_m} m floor ${p.inletPull.floor}` : ''}`);
  const hot = scored.filter((s) => s.score >= 55);
  console.log(`   cells >= 55: ${hot.length} (${(100 * hot.length / cells.length).toFixed(1)}%), >= 40: ${scored.filter((s) => s.score >= 40).length}`);
  const lead = {};
  for (const s of hot) { const f = s.r.terms[0]?.f || 'none'; lead[f] = (lead[f] || 0) + 1; }
  console.log(`   top habitat in hot cells: ${Object.entries(lead).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(', ')}`);
  const spots = [];
  for (const s of scored) {
    if (spots.length >= 10 || s.score < 40) break;
    if (spots.some((q) => nm(q.lon, q.lat, s.lon, s.lat) < 0.6)) continue;
    spots.push(s);
  }
  for (const s of spots) {
    const t = s.r.terms.slice(0, 3).map((x) => `${x.f}${Number.isFinite(x.d) ? '@' + Math.round(x.d) + 'm' : ''}`).join(' + ');
    console.log(`   ${String(s.score).padStart(3)} (${s.rank.toFixed(2)})  ${s.lat.toFixed(3)},${s.lon.toFixed(3)}  ${Number.isFinite(s.cell.depth) ? s.cell.depth + ' ft' : '? ft'}  ${t}${s.r.tide ? `  tide x${s.r.tide.k.toFixed(2)}` : ''}  | ${near(s.lon, s.lat)}`);
  }
}

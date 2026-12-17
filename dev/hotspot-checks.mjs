// Unit checks for js/hotspot-engine.js against the README sanity numbers.
// Run: node dev/hotspot-checks.mjs
import { readFileSync } from 'node:fs';
import { compileRules, evalCell, regionOf, packStructures, buildStructIndex } from '../js/hotspot-engine.js';
const rules = JSON.parse(readFileSync(new URL('../data/hotspot-rules.json', import.meta.url)));
const C = compileRules(rules);
const reg = (id) => C.regions.findIndex((r) => r.id === id);
const F = (c) => c * 9 / 5 + 32;
const base = { front: NaN, chl: NaN, edge: NaN, chlAgeDays: 0 };
let fails = 0;
function check(name, got, want, tol = 2) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: got ${got}, README ${want}`);
}
const S0 = { n: 0, lon: [], lat: [], depth: [], type: [], conf: [], notake: [], typeNames: [] };
// 1. mahi SE May 27C 600 ft, no front (F=0); chl dropped
let sp = C.byId.dolphinfish;
let r = evalCell(C, sp, { ...base, lon: -79.9, lat: 26.5, region: reg('SE'), depth: 600, sstF: F(27), front: 0 }, 5, null, S0);
check('mahi SE May 27C 600ft no front', r?.score ?? 0, 78);
r = evalCell(C, sp, { ...base, lon: -79.9, lat: 26.5, region: reg('SE'), depth: 600, sstF: F(27), front: 1, chl: 0.08, edge: 1 }, 5, null, S0);
check('mahi with front + color edge', r?.score ?? 0, 100);
// 2. red snapper Panhandle wreck July
sp = C.byId.red_snapper;
const wreck = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [-86.5, 30.0] }, properties: { structure_type: 'vessel', confidence: 'high', depth_ft: 100 } }] };
const S = packStructures(wreck);
const idx = buildStructIndex(C, sp, S);
r = evalCell(C, sp, { ...base, lon: -86.5, lat: 30.0, region: reg('PAN'), depth: 100, sstF: F(26), front: 0 }, 7, idx, S);
check('red snapper PAN wreck July', r?.score ?? 0, 96);
r = evalCell(C, sp, { ...base, lon: -86.5 + 1 / 60 / Math.cos(30 * Math.PI / 180), lat: 30.0, region: reg('PAN'), depth: 100, sstF: F(26), front: 0 }, 7, idx, S);
check('red snapper 1 nm away', r?.score ?? 0, 39);
// 3. pompano NE April vs July
sp = C.byId.florida_pompano;
r = evalCell(C, sp, { ...base, lon: -81.38, lat: 30.3, region: reg('NE'), depth: 10, sstF: F(22), front: 0 }, 4, buildStructIndex(C, sp, S0.n ? S0 : packStructures({ features: [] })), packStructures({ features: [] }));
check('pompano NE April', r?.score ?? 0, 90, 6);
r = evalCell(C, sp, { ...base, lon: -81.38, lat: 30.3, region: reg('NE'), depth: 10, sstF: F(28), front: 0 }, 7, null, packStructures({ features: [] }));
check('pompano NE July', r?.score ?? 0, 45, 6);
// 4. kings ECF January 19C
sp = C.byId.king_mackerel;
r = evalCell(C, sp, { ...base, lon: -80.4, lat: 28.4, region: reg('ECF'), depth: 80, sstF: F(19), front: 0 }, 1, null, S0);
check('kings ECF January 19C', r?.score ?? 0, 0, 0);
// region assignment
console.log('region Mayport offshore', C.regions[regionOf(C, -80.6, 30.3)].id, '| Key West', C.regions[regionOf(C, -81.8, 24.5)].id, '| Destin', C.regions[regionOf(C, -86.5, 30.2)].id);
process.exit(fails ? 1 : 0);

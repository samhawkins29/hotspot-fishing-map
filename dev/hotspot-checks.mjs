// Unit checks for js/hotspot-engine.js against the README sanity numbers.
// Run: node dev/hotspot-checks.mjs
import { readFileSync } from 'node:fs';
import { compileRules, evalCell, regionOf, packStructures, buildStructIndex, explainParts } from '../js/hotspot-engine.js';
const rules = JSON.parse(readFileSync(new URL('../data/hotspot-rules.json', import.meta.url)));
rules.trust = JSON.parse(readFileSync(new URL('../data/source-grades.json', import.meta.url))).trust; // as the app loads them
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
// 1. mahi SE May 27C 600 ft, no front (F=0); chl dropped; on the shelf break (dBreak 0)
// (2026-12-18 science round: front floor 0.35 and a small shelf-break term moved "no front" from 78 to 76)
let sp = C.byId.dolphinfish;
let r = evalCell(C, sp, { ...base, lon: -79.9, lat: 26.5, region: reg('SE'), depth: 600, sstF: F(27), front: 0, dBreak: 0, dSteep: 0 }, 5, null, S0);
check('mahi SE May 27C 600ft no front', r?.score ?? 0, 67); // 76 before Dec 25, 2026: no break is a weak main factor (js/score-scale.js)
r = evalCell(C, sp, { ...base, lon: -79.9, lat: 26.5, region: reg('SE'), depth: 600, sstF: F(27), front: 1, chl: 0.08, edge: 1, dBreak: 0, dSteep: 0 }, 5, null, S0);
check('mahi with front + color edge', r?.score ?? 0, 91); // was 100: part of mahi's values has no strong source
// 1b. slope factor: wahoo NE in January at 200 ft with a front, on the drop vs 10 nm from it
sp = C.byId.wahoo;
const wa = { ...base, lon: -80.4, lat: 30.3, region: reg('NE'), depth: 200, sstF: F(24), front: 1, chl: 0.1, edge: 1 };
const wOn = evalCell(C, sp, { ...wa, dBreak: 0, dSteep: 0 }, 1, null, S0)?.score ?? 0;
const wOff = evalCell(C, sp, { ...wa, dBreak: 10, dSteep: 10 }, 1, null, S0)?.score ?? 0;
check('wahoo on the shelf break beats 10 nm away by 10+ points', wOn - wOff >= 10 ? 1 : 0, 1, 0);
// 1b2. ledge break: a 5°F break crossing the ledge right here boosts wahoo ~25%; 3 nm away does nothing
{
  const wl = { ...wa, front: 0.6, dBreak: 0.5, dSteep: 0.5 };
  const plain = evalCell(C, sp, { ...wl, dLB: Infinity, sLB: 0 }, 1, null, S0, true);
  const onLb = evalCell(C, sp, { ...wl, dLB: 0.1, sLB: 1, dTLB: 5 }, 1, null, S0, true);
  const farLb = evalCell(C, sp, { ...wl, dLB: 3, sLB: 1, dTLB: 5 }, 1, null, S0, true);
  // the extras multiplier (ledge bonus x modifiers) is 1.25 here; the shown score may hit the 100 cap
  check('wahoo ledge break boost ~25%', Math.round(100 * (onLb.extras / plain.extras - 1)), 25, 2);
  check('wahoo ledge break never lowers the score', onLb.score >= plain.score ? 1 : 0, 1, 0);
  check('wahoo ledge break 3 nm away: no boost', farLb.score - plain.score, 0, 0);
  const ex = explainParts(C, sp, onLb);
  check('wahoo card names the ledge break first', /crosses the ledge/.test(ex.why[0] || '') ? 1 : 0, 1, 0);
  console.log('   ', ex.why[0]);
}
// 1c. per-region depth band: amberjack NE core starts at 90 ft, so 70 ft scores below 120 ft
sp = C.byId.greater_amberjack;
const aj = (d) => evalCell(C, sp, { ...base, lon: -80.9, lat: 30.3, region: reg('NE'), depth: d, sstF: F(22), front: 0 }, 6, null, S0)?.score ?? 0;
check('amberjack NE 120 ft beats 70 ft', aj(120) > aj(70) ? 1 : 0, 1, 0);
// 2. red snapper Panhandle wreck July
sp = C.byId.red_snapper;
const wreck = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [-86.5, 30.0] }, properties: { structure_type: 'vessel', confidence: 'high', depth_ft: 100 } }] };
const S = packStructures(wreck);
const idx = buildStructIndex(C, sp, S);
r = evalCell(C, sp, { ...base, lon: -86.5, lat: 30.0, region: reg('PAN'), depth: 100, sstF: F(26), front: 0 }, 7, idx, S);
check('red snapper PAN wreck July', r?.score ?? 0, 84); // was 96: a wreck with no survey catches
r = evalCell(C, sp, { ...base, lon: -86.5 + 1 / 60 / Math.cos(30 * Math.PI / 180), lat: 30.0, region: reg('PAN'), depth: 100, sstF: F(26), front: 0 }, 7, idx, S);
check('red snapper 1 nm away (structure reach now 0.5 nm, tracking data)', r?.score ?? 0, 28);
// 3. pompano NE April vs July
sp = C.byId.florida_pompano;
r = evalCell(C, sp, { ...base, lon: -81.38, lat: 30.3, region: reg('NE'), depth: 10, sstF: F(22), front: 0 }, 4, buildStructIndex(C, sp, S0.n ? S0 : packStructures({ features: [] })), packStructures({ features: [] }));
check('pompano NE April', r?.score ?? 0, 90, 6);
const aprPomp = r?.score ?? 0;
r = evalCell(C, sp, { ...base, lon: -81.38, lat: 30.3, region: reg('NE'), depth: 10, sstF: F(28), front: 0 }, 7, null, packStructures({ features: [] }), true);
// 2026-12-21 season weight: a slow month (season 0.4-0.6) still shows its best water (was 45 when
// season multiplied the score); habitat ranks spots, the card says "Slow month"
check('pompano NE July (slow month, season weight)', r?.score ?? 0, 67, 6);
check('pompano NE July carries the Slow month badge', r?.badge === 'slow' ? 1 : 0, 1, 0);
check('pompano NE July still below April', (r?.score ?? 0) < aprPomp ? 1 : 0, 1, 0);
// 4. kings ECF January 19C
sp = C.byId.king_mackerel;
r = evalCell(C, sp, { ...base, lon: -80.4, lat: 28.4, region: reg('ECF'), depth: 80, sstF: F(19), front: 0 }, 1, null, S0);
check('kings ECF January 19C', r?.score ?? 0, 0, 0);
// 5. weedlines (Sargassum): lift S_front for weed fish only where weed was seen
{
  const mahi = C.byId.dolphinfish;
  const e = { ...base, lon: -79.9, lat: 26.5, region: reg('SE'), depth: 600, sstF: F(27), front: 0, dBreak: 0, dSteep: 0 };
  const plain = evalCell(C, mahi, e, 5, null, S0, true);
  const weed = evalCell(C, mahi, { ...e, sarg: 1, sargDate: '2026-06-03' }, 5, null, S0, true);
  check('mahi no weed data = unchanged', evalCell(C, mahi, { ...e, sarg: NaN }, 5, null, S0).score - plain.score, 0, 0);
  check('mahi clear water, no weed = unchanged', evalCell(C, mahi, { ...e, sarg: 0 }, 5, null, S0).score - plain.score, 0, 0);
  check('mahi on a dense weedline scores higher', weed.score > plain.score ? 1 : 0, 1, 0);
  check('mahi weed card line', /Weedline\/Sargassum nearby \(satellite, Jun 3\)/.test(explainParts(C, mahi, weed).why[0] || '') ? 1 : 0, 1, 0);
  const sail = C.byId.sailfish;
  const se = { ...e, region: reg('SE') };
  check('sailfish (not a weed fish) unchanged', (evalCell(C, sail, { ...se, sarg: 1 }, 1, null, S0)?.score ?? 0) - (evalCell(C, sail, se, 1, null, S0)?.score ?? 0), 0, 0);
}
// region assignment
console.log('region Mayport offshore', C.regions[regionOf(C, -80.6, 30.3)].id, '| Key West', C.regions[regionOf(C, -81.8, 24.5)].id, '| Destin', C.regions[regionOf(C, -86.5, 30.2)].id);
process.exit(fails ? 1 : 0);

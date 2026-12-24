// Close calls: does "within 5 points, take the shorter run" keep the fish and save the miles?
//
// Trap sets from 2021 and 2022 off northeast and east-central Florida, scored with survey catches from before 2021 only.
// From each port, each rule picks its best tenth of the trap sites within 55 nm by water. Reported: how many of those
// sets caught the fish, and the mean run. Before that, the rule itself on made-up spots.
// These are traps, not hooks, the ports share sites, and the 5 points were chosen on these same sets.
//
// Run: node dev/close-calls-check.mjs
import { GRID } from '../js/hotspot-engine.js';
import { waterRun } from '../js/fishrank-engine.js';
import { byCloseCall, callGroup, pickClose } from '../js/close-calls.js';
import { INLETS } from '../js/inlets.js';
import { packVisits } from '../js/survey.js';
import { AREAS, USE, gridDepth, readVisits } from '../tools/food_web_2026_12/visits.mjs';
import { json, start, scorer } from './reef-survey/score.mjs';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// ---- the rule ----
ok([100, 95, 94, 90, 89].map((s) => callGroup(s, 100)).join() === '0,0,1,1,2', '5 points down still counts as equal, 6 does not');
const spots = [{ score: 100, run: 43 }, { score: 95, run: 24 }, { score: 94, run: 2 }, { score: 97, run: Infinity }];
ok([...spots].sort(byCloseCall(100)).map((s) => s.score).join() === '95,100,97,94', 'nearest first inside a group, no water route last in it');
ok(pickClose(spots).run === 24 && pickClose([]) === null, 'one pick: the shortest run within 5 points');

// ---- on catches ----
const FISH = ['black_sea_bass', 'red_snapper', 'vermilion_snapper', 'gray_triggerfish', 'red_porgy', 'lane_snapper'];
const rules = json('data/hotspot-rules.json'), { visits, fish } = readVisits(), TEST_FROM = 2021;
rules.trust = json('data/source-grades.json').trust; // as the app loads them
start(rules, { fish, use: USE, areas: AREAS.map((a) => ({ ...a, years: [0, 0] })), cells: packVisits(visits.filter((v) => v.year < TEST_FROM), fish) });
const scoreAt = scorer(FISH);
const test = visits.filter((v) => AREAS[v.area].kind === 'trap' && v.year >= TEST_FROM).map((v) => ({ ...v, ...scoreAt(v.lon, v.lat, v.month) })).filter((v) => v.region);
const W = GRID.width, H = GRID.height, hdr = json('data/depth.json');
const depth = Float32Array.from({ length: W * H }, (_, i) => {
  const lon = GRID.west + (i % W) * GRID.step, lat = GRID.north - Math.floor(i / W) * GRID.step;
  return lon < hdr.west || lon > hdr.east || lat < hdr.south || lat > hdr.north ? NaN : gridDepth(lat, lon) || NaN;
});
const cell = (v) => Math.round((GRID.north - v.lat) / GRID.step) * W + Math.round((v.lon - GRID.west) / GRID.step);
const ports = INLETS.filter((i) => i.lon > -81.5 && i.lat > 27.4 && i.id !== 'matanzas').map((p) => waterRun(depth, p.exit || p, 70));
const RULES = {
  'highest score': () => (a, b) => b.score - a.score,
  'close calls': byCloseCall,
  'a charge of 1 point per 1.5 nm': () => (a, b) => (b.score - b.run / 1.5) - (a.score - a.run / 1.5),
  nearest: () => (a, b) => a.run - b.run,
};
const res = Object.fromEntries(Object.keys(RULES).map((k) => [k, []]));
for (const id of FISH) {
  const per = Object.fromEntries(Object.keys(RULES).map((k) => [k, []]));
  for (const D of ports) {
    const c = test.map((v) => ({ run: D[cell(v)], score: v.score[id] || 0, hit: v.fish.includes(id) })).filter((r) => r.run <= 55);
    if (c.length < 60 || c.filter((r) => r.hit).length < 8) continue;
    const n = Math.max(10, Math.round(c.length / 10)), best = Math.max(...c.map((r) => r.score));
    for (const [k, cmp] of Object.entries(RULES)) {
      const p = [...c].sort(cmp(best)).slice(0, n);
      per[k].push([p.filter((r) => r.hit).length / n, p.reduce((s, r) => s + r.run, 0) / n]);
    }
  }
  for (const k in per) if (per[k].length) res[k].push([0, 1].map((j) => per[k].reduce((s, r) => s + r[j], 0) / per[k].length));
}
const mean = (k, j) => res[k].reduce((s, r) => s + r[j], 0) / res[k].length;
console.log(`\n${test.length} trap sets, ${res['close calls'].length} fish`);
for (const k in RULES) console.log(`  ${k.padEnd(32)} caught ${(100 * mean(k, 0)).toFixed(1)}%   run ${mean(k, 1).toFixed(1)} nm`);
ok(mean('close calls', 0) > mean('highest score', 0) - 0.03, 'close calls keep the catch within 3 points of the highest scores');
ok(mean('close calls', 1) < mean('highest score', 1) - 3, 'and save 3 nm or more each way');
ok(mean('close calls', 0) > mean('a charge of 1 point per 1.5 nm', 0), 'and catch more than a charge per mile');

console.log(fails ? `\n${fails} FAILED` : '\nClose calls check passed');
process.exit(fails ? 1 : 0);

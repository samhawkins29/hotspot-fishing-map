// Which spot goes first: how much better must a farther spot score before it means more fish?
//
// Trap sets from 2021 and 2022 off northeast and east-central Florida, scored with survey catches from before 2021 only.
// 1. Pairs: from each port, every spot scoring 75+ against every lower-scored spot at least 10 nm closer, by score gap.
// 2. Lists: each rule picks its best tenth of the trap sites within 55 nm by water, then only its best 10.
// These are traps, not hooks, and the ports share sites. Ten picks are few, so expect noise.
//
// Run: node dev/close-calls-check.mjs
import { GRID } from '../js/hotspot-engine.js';
import { waterRun } from '../js/fishrank-engine.js';
import { byCloseCall, callGroup, pickClose, whyFirst } from '../js/close-calls.js';
import { INLETS } from '../js/inlets.js';
import { packVisits } from '../js/survey.js';
import { AREAS, USE, gridDepth, readVisits } from '../tools/food_web_2026_12/visits.mjs';
import { json, start, scorer } from './reef-survey/score.mjs';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// ---- the rule ----
ok([95, 92, 91, 89, 88].map((s) => callGroup(s, 95)).join() === '0,0,1,1,2', '3 points down is about equal, 4 is not');
const spots = [{ score: 90, run: 43 }, { score: 87, run: 24 }, { score: 86, run: 2 }, { score: 88, run: Infinity }];
ok([...spots].sort(byCloseCall(90)).map((s) => s.score).join() === '87,90,88,86', 'nearest first among about equal scores, a clearly better spot stays ahead of a closer one');
ok(/^better water today \(90 against 80\), but a 20 nm longer run$/.test(whyFirst({ score: 90, run: 30 }, { score: 80, run: 10 })) && /70% of trips against 40%/.test(whyFirst({ score: 87, run: 9, pct: 70 }, { score: 88, run: 5, pct: 40 }))
  && /^about equal scores \(87 and 90\), 19 nm shorter run/.test(whyFirst({ score: 87, run: 24 }, { score: 90, run: 43 }))
  && /about even/.test(whyFirst({ score: 87, run: 9 }, { score: 87, run: 9 })), 'why one goes before the next: only reasons that are true, else about even');
ok(pickClose(spots).run === 24 && pickClose([]) === null, 'one pick: the shortest run among those about equal to the best');

// ---- on catches ----
const FISH = ['black_sea_bass', 'red_snapper', 'vermilion_snapper', 'gray_triggerfish', 'red_porgy', 'lane_snapper'];
const rules = json('data/hotspot-rules.json'), { visits, fish } = readVisits(), TEST_FROM = 2021;
rules.trust = json('data/source-grades.json').trust; // as the app loads them
start(rules, { fish, use: USE, areas: AREAS.map((a) => ({ ...a, years: [0, 0] })), cells: packVisits(visits.filter((v) => v.year < TEST_FROM), fish) });
const scoreAt = scorer(FISH);
const test = visits.filter((v) => AREAS[v.area].kind === 'trapcam' && v.year >= TEST_FROM).map((v) => ({ ...v, ...scoreAt(v.lon, v.lat, v.month) })).filter((v) => v.region);
const W = GRID.width, H = GRID.height, hdr = json('data/depth.json');
const depth = Float32Array.from({ length: W * H }, (_, i) => {
  const lon = GRID.west + (i % W) * GRID.step, lat = GRID.north - Math.floor(i / W) * GRID.step;
  return lon < hdr.west || lon > hdr.east || lat < hdr.south || lat > hdr.north ? NaN : gridDepth(lat, lon) || NaN;
});
const cell = (v) => Math.round((GRID.north - v.lat) / GRID.step) * W + Math.round((v.lon - GRID.west) / GRID.step);
const ports = INLETS.filter((i) => i.lon > -81.5 && i.lat > 27.4 && i.id !== 'matanzas').map((p) => waterRun(depth, p.exit || p, 70));
const RULES = {
  'best score first': () => (a, b) => Math.round(b.score) - Math.round(a.score) || a.run - b.run,
  'about equal within 3 points': byCloseCall,
  'a charge of 1 point per 1.5 nm': () => (a, b) => (b.score - b.run / 1.5) - (a.score - a.run / 1.5),
  nearest: () => (a, b) => a.run - b.run,
};
/** Per rule: [share of its picks that caught the fish, mean run], averaged over ports, then fish. share = part of the sites picked, 10 at least. */
function tryRules(share) {
  const res = Object.fromEntries(Object.keys(RULES).map((k) => [k, []]));
  for (const id of FISH) {
    const per = Object.fromEntries(Object.keys(RULES).map((k) => [k, []]));
    for (const D of ports) {
      const c = test.map((v) => ({ run: D[cell(v)], score: v.score[id] || 0, hit: v.fish.includes(id) })).filter((r) => r.run <= 55);
      if (c.length < 60 || c.filter((r) => r.hit).length < 8) continue;
      const n = Math.max(10, Math.round(c.length * share)), best = Math.max(...c.map((r) => r.score));
      for (const [k, cmp] of Object.entries(RULES)) {
        const p = [...c].sort(cmp(best)).slice(0, n);
        per[k].push([p.filter((r) => r.hit).length / n, p.reduce((s, r) => s + r.run, 0) / n]);
      }
    }
    for (const k in per) if (per[k].length) res[k].push([0, 1].map((j) => per[k].reduce((s, r) => s + r[j], 0) / per[k].length));
  }
  return Object.fromEntries(Object.entries(res).map(([k, l]) => [k, [0, 1].map((j) => l.reduce((s, r) => s + r[j], 0) / l.length)]));
}
// ---- how big a gap means more fish ----
const GAPS = [[1, 3], [4, 6], [7, 100]], sum = GAPS.map(() => [0, 0, 0]);
for (const id of FISH) for (const D of ports) {
  const at = new Map(); // same score and run (2 nm steps) counted together
  for (const v of test) {
    const run = Math.floor(D[cell(v)] / 2) * 2, s = Math.round(v.score[id] || 0);
    if (!(run <= 70) || s < 60) continue;
    const k = `${s},${run}`, g = at.get(k) || { s, run, n: 0, hit: 0 };
    g.n++; g.hit += v.fish.includes(id); at.set(k, g);
  }
  for (const far of at.values()) if (far.s >= 75) for (const near of at.values()) {
    const k = GAPS.findIndex(([a, b]) => far.s - near.s >= a && far.s - near.s <= b);
    if (k < 0 || far.run - near.run < 10) continue;
    sum[k][0] += far.n * near.n; sum[k][1] += far.hit * near.n; sum[k][2] += near.hit * far.n;
  }
}
const gain = sum.map(([n, far, near], k) => {
  console.log(`gap of ${GAPS[k][0]}${k === 2 ? ' or more' : ` to ${GAPS[k][1]}`}: farther spot caught ${(100 * far / n).toFixed(0)}%, the nearer one ${(100 * near / n).toFixed(0)}%`);
  return (far - near) / n;
});
ok(gain[2] > 0.08 && gain[2] > gain[0] && gain[1] > 0, 'a clearly better score farther out caught more, and more than a gap within 3 points did');

const eq = 'about equal within 3 points', charge = 'a charge of 1 point per 1.5 nm';
for (const [name, share] of [['best tenth', 0.1], ['best 10', 0]]) {
  const r = tryRules(share);
  console.log(`\n${name} of ${test.length} trap sets within reach`);
  for (const k in r) console.log(`  ${k.padEnd(32)} caught ${(100 * r[k][0]).toFixed(1)}%   run ${r[k][1].toFixed(1)} nm`);
  for (const k of [charge, 'nearest']) ok(r[eq][0] > r[k][0], `${name}: our rule catches more than "${k}"`);
}

console.log(fails ? `\n${fails} FAILED` : '\nClose calls check passed');
process.exit(fails ? 1 : 0);

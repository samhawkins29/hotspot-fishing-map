// Which spot goes first: does "best score first, the run only settles a tie" catch more than going by distance?
//
// Trap sets from 2021 and 2022 off northeast and east-central Florida, scored with survey catches from before 2021 only.
// From each port, each rule picks its best tenth of the trap sites within 55 nm by water, then only its best 10. Reported: how
// many of those sets caught the fish, and the mean run. Before that, the rule itself on made-up spots.
// "3 points counted as equal" is the rule the app had on Dec 24, 2026. These are traps, not hooks, and the ports share sites. Ten picks
// are few, so expect noise.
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
ok([95, 94.6, 94, 90].map((s) => callGroup(s, 95)).join() === '0,0,1,5', 'only the same number on the card counts as a tie');
const spots = [{ score: 90, run: 43 }, { score: 90, run: 24 }, { score: 89, run: 2 }, { score: 90, run: Infinity }];
ok([...spots].sort(byCloseCall(90)).map((s) => s.run).join() === '24,43,Infinity,2', 'a closer spot never goes ahead of a better one, ties go to the shorter run, no water route last among them');
ok(/^better water today \(90 against 80\), 5 nm shorter/.test(whyFirst({ score: 90, run: 5 }, { score: 80, run: 10 })) && /70% of trips against 40%/.test(whyFirst({ score: 87, run: 9, pct: 70 }, { score: 88, run: 5, pct: 40 }))
  && /^better water today \(90 against 88\), but a 20 nm longer run$/.test(whyFirst({ score: 90, run: 30 }, { score: 88, run: 10 }))
  && /about even/.test(whyFirst({ score: 87, run: 9 }, { score: 87, run: 9 })) && !/shorter|better/.test(whyFirst({ score: 87, run: 9 }, { score: 88, run: 5 })), 'why one goes before the next: only reasons that are true, else about even');
ok(pickClose(spots).run === 24 && pickClose([]) === null, 'one pick: the best score, the shortest run among those tied for it');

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
const near3 = (s, best) => Math.max(0, Math.ceil((best - s.score) / 3) - 1);
const RULES = {
  'best score first': byCloseCall,
  '3 points counted as equal': (best) => (a, b) => near3(a, best) - near3(b, best) || a.run - b.run || b.score - a.score,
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
const top = 'best score first', near = '3 points counted as equal', charge = 'a charge of 1 point per 1.5 nm';
for (const [name, share] of [['best tenth', 0.1], ['best 10', 0]]) {
  const r = tryRules(share);
  console.log(`\n${name} of ${test.length} trap sets within reach`);
  for (const k in r) console.log(`  ${k.padEnd(32)} caught ${(100 * r[k][0]).toFixed(1)}%   run ${r[k][1].toFixed(1)} nm`);
  // on the best tenth the old 3 point rule came out even (32.5% each on Dec 25, 2026); on the short list it gave up fish
  ok(r[top][0] > r[near][0] - (share ? 0.01 : 0), `${name}: best score first catches ${share ? 'at least about as much as' : 'more than'} "${near}"`);
  for (const k of [charge, 'nearest']) ok(r[top][0] > r[k][0], `${name}: best score first catches more than "${k}"`);
}

console.log(fails ? `\n${fails} FAILED` : '\nClose calls check passed');
process.exit(fails ? 1 : 0);

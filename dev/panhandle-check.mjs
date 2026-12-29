// Are the Panhandle's yellowfin colored where and when longline boats really had them, winter included? And do the other
// Panhandle months, the deep rigs and the water west of Pensacola stay as set (tools/panhandle_2026_12)?
//
// The yellowfin depth and temperature were picked from 1992-1998; 1999-2005 is what counts. It checks which water is colored,
// NOT which colored spot is best. The months of the other fish were tested in tools/panhandle_2026_12/season_test.py.
//
// Run: node dev/panhandle-check.mjs
import { json, start, scorer } from './reef-survey/score.mjs';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
start(json('data/hotspot-rules.json'));
const ids = ['yellowfin_tuna', 'blackfin_tuna', 'gulf_kingfish', 'florida_pompano', 'bigeye_tuna', 'wahoo', 'red_snapper'];
const at = scorer(ids), score = (id, lon, lat, m) => at(lon, lat, m).score[id] ?? 0, Y = 'yellowfin_tuna';
const all = Array.from({ length: 12 }, (_, i) => i + 1);

const { cells } = json('tools/panhandle_2026_12/catch-cells.json');
for (const [period, name] of ['1992-1998', '1999-2005 (held back)'].entries()) for (const winter of [1, 0]) {
  const t = { color: [0, 0], blank: [0, 0] };
  for (const [p, w, la, lo, sets, hits] of cells) {
    if (p !== period || w !== winter) continue;
    const k = score(Y, lo / 10, la / 10, w ? 1 : 6) >= 40 ? 'color' : 'blank';
    t[k][0] += sets; t[k][1] += hits;
  }
  const share = ([n, h]) => (n ? h / n : 0);
  ok(share(t.color) > 2 * share(t.blank) && t.color[1] > 0.8 * (t.color[1] + t.blank[1]),
    `${name}, ${winter ? 'December to February' : 'March to November'}: a yellowfin on ${Math.round(100 * share(t.color))}% of ${t.color[0]} sets in colored water, ${Math.round(100 * share(t.blank))}% of ${t.blank[0]} in blank water`);
}
const horn = [-88.05, 28.87], open = [-87.75, 28.87], shelf = [-86.5, 29.95];
ok(all.every((m) => score(Y, ...horn, m) >= 40), `Horn Mountain rig: yellowfin shows in every month (${all.map((m) => Math.round(score(Y, ...horn, m))).join(' ')})`);
ok(all.every((m) => score(Y, ...horn, m) > score(Y, ...open, m)), 'the rig scores above open water of the same depth 16 nm away');
ok(all.every((m) => score(Y, ...horn, m) < 75), 'and never reads as a sure thing (under 75)');
ok(all.every((m) => score(Y, ...shelf, m) === 0), 'nothing on the shelf off Destin');
ok(at(-88.1, 30.0, 6).region == null && at(-88.05, 28.87, 6).region === 'PAN', 'shallow Alabama water stays unscored, the deep rigs count as Panhandle');
const months = (id, lon, lat) => all.filter((m) => score(id, lon, lat, m) > 0);
ok(months('blackfin_tuna', -86.6, 29.6).length === 12, 'blackfin tuna shows in every month on the edge');
const surf = [-86.51, 30.38];
ok([11, 12, 1, 2].every((m) => score('gulf_kingfish', ...surf, m) > score('gulf_kingfish', ...surf, 7)), 'whiting in the surf: cold months above July');
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);

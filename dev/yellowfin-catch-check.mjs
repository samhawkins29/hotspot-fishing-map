// Is the yellowfin color off east-central Florida over the water where longliners really had them?
//
// Compares the app's yellowfin score with NOAA longline sets (tools/yellowfin_2026_12). The depths were picked from
// 1992-1998; 1999-2005 is what counts here. It checks which water is colored, NOT which colored spot is best: the
// score can't rank spots inside the deep water. Also checks that the neighbors stay blank (Samuel's pick, Dec 24, 2026).
//
// Run: node dev/yellowfin-catch-check.mjs
import { json, start, scorer } from './reef-survey/score.mjs';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
start(json('data/hotspot-rules.json'));
const at = scorer(['yellowfin_tuna']), score = (lon, lat, m) => at(lon, lat, m).score.yellowfin_tuna ?? 0;

for (const [period, name] of ['1992-1998', '1999-2005 (held back)'].entries()) {
  const t = { color: [0, 0], blank: [0, 0] };
  for (const [p, la, lo, sets, hits] of json('tools/yellowfin_2026_12/catch-cells.json').cells) {
    if (p !== period) continue;
    const k = score(lo / 10, la / 10, 6) >= 40 ? 'color' : 'blank';
    t[k][0] += sets; t[k][1] += hits;
  }
  const share = ([n, h]) => h / n;
  ok(share(t.color) > 2 * share(t.blank), `${name}: a yellowfin on ${Math.round(100 * share(t.color))}% of ${t.color[0]} sets in colored water, ${Math.round(100 * share(t.blank))}% of ${t.blank[0]} in blank water`);
}
const deep = [-79.4, 28.5], months = Array.from({ length: 12 }, (_, i) => i + 1);
ok(months.every((m) => { const s = score(...deep, m); return s >= 40 && s <= 59; }), 'deep water off Canaveral: a low score (40 to 59) in every month');
ok(score(-79.95, 28.5, 6) === 0, 'nothing on the shelf edge off Canaveral, inside 1,000 ft');
ok(score(-79.4, 30.3, 6) === 0, 'Jacksonville stays blank');
ok(score(-79.6, 26.6, 6) === 0, 'southeast Florida stays blank');
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);

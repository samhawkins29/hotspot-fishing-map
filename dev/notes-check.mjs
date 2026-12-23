// Checks for the card notes: moon phase (js/moon.js), NDBC buoy parsing (tools/fetch_wind.py)
// and the wind line, tide predictions (tools/fetch_tides.py) and tide stage (js/conditions.js).
// Run: node dev/notes-check.mjs   (needs python3; uses the sample files in dev/samples/)
process.env.TZ = 'America/New_York';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moonAge, moonPhase, nextMoon, moonsInMonth, lunarNoteText, SYNODIC_DAYS } from '../js/moon.js';
import { windText, tideStage, tideText, compass, speciesNotesHTML } from '../js/conditions.js';

const root = fileURLToPath(new URL('..', import.meta.url));
let fails = 0;
function ok(name, cond, info = '') {
  if (!cond) fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? `: ${info}` : ''}`);
}
const days = (a, b) => Math.abs(+a - +b) / 86400000;

// ---- 1. moon ----
ok('reference new moon 2000-01-06 18:14 UTC has age 0', Math.min(moonAge(new Date(Date.UTC(2000, 0, 6, 18, 14))), SYNODIC_DAYS - moonAge(new Date(Date.UTC(2000, 0, 6, 18, 14)))) < 0.02);
// published 2026 phases (UTC, USNO): within about a day
const FULL_2026 = ['2026-01-03T10:03Z', '2026-03-03T11:38Z', '2026-05-31T08:45Z', '2026-08-28T04:18Z', '2026-12-24T01:28Z'];
const NEW_2026 = ['2026-01-18T19:52Z', '2026-02-17T12:01Z', '2026-08-12T17:37Z', '2026-12-09T00:52Z'];
for (const t of FULL_2026) {
  const want = new Date(t.replace('Z', ':00Z'));
  const got = nextMoon('full', new Date(+want - 5 * 86400000));
  ok(`full moon ${t.slice(0, 10)}`, days(got, want) <= 1.2, `got ${got.toISOString().slice(0, 16)} (${days(got, want).toFixed(2)} d off)`);
}
for (const t of NEW_2026) {
  const want = new Date(t.replace('Z', ':00Z'));
  const got = nextMoon('new', new Date(+want - 5 * 86400000));
  ok(`new moon ${t.slice(0, 10)}`, days(got, want) <= 1.2, `got ${got.toISOString().slice(0, 16)} (${days(got, want).toFixed(2)} d off)`);
}
const p = moonPhase(new Date('2026-12-24T03:00:00Z'));
ok('2026-12-24 is a full moon, ~100% lit', p.name === 'full moon' && p.lit > 0.97, `${p.name} ${(p.lit * 100).toFixed(0)}%`);
const q = moonPhase(new Date('2026-12-19T17:00:00Z'));
ok('2026-12-19 (first quarter was Dec 17): waxing gibbous', q.name === 'waxing gibbous' && q.lit > 0.65 && q.lit < 0.9, `${q.name} ${(q.lit * 100).toFixed(0)}%`);
ok('synodic month constant', Math.abs(SYNODIC_DAYS - 29.5306) < 0.001);
const may = moonsInMonth('full', 2026, 5);
ok('May 2026 has two full moons (May 1 and May 31)', may.length === 2 && may[0].getDate() <= 2 && may[1].getDate() >= 30, may.map((d) => d.toDateString()).join(', '));
const now = new Date('2026-12-19T17:00:00Z');
const sw = lunarNoteText('swordfish', 12, now);
ok('swordfish note today', /^Moon today: .*% lit\. Next full moon Dec 2[34]\. Swordfish swim shallower/.test(sw), sw);
const gol = lunarNoteText('goliath_grouper', 8, now);
ok('goliath note for August lists the new moon', /Moon in August 2027: new moon Aug \d+(?: and Aug \d+)?\. Goliath grouper spawn around the new moon/.test(gol), gol);
const mut = lunarNoteText('mutton_snapper', 6, now);
ok('mutton note for June lists the full moon', /June 2027: full moon Jun \d+.*full moon in late spring/.test(mut), mut);
ok('no lunar note for wahoo', lunarNoteText('wahoo', 12, now) === '');
ok('yellowfin wind note', /Calm days fish best for yellowfin/.test(speciesNotesHTML('yellowfin_tuna', 12, now)));
ok('sailfish wind note says "often"', /often bite best on the north wind after a cold front/.test(speciesNotesHTML('sailfish', 12, now)));
ok('no note for king mackerel', speciesNotesHTML('king_mackerel', 12, now) === '');

// ---- 2. NDBC buoys ----
const out = mkdtempSync(join(tmpdir(), 'notes-'));
const py = (args) => spawnSync('python3', args, { cwd: root, encoding: 'utf8' });
let r = py(['tools/fetch_wind.py', '--out', out, '--from-dir', 'dev/samples/ndbc', '--now', '2026-12-19T16:20:00Z']);
ok('fetch_wind.py runs on the samples', r.status === 0, r.stderr.trim().split('\n').pop());
const wind = JSON.parse(readFileSync(join(out, 'wind_latest.json')));
const by = Object.fromEntries(wind.stations.map((s) => [s.id, s]));
ok('41008 newest wind row: NE 7.7 m/s -> 15.0 kt, gust 19.0', by['41008']?.wspd_kt === 15 && by['41008'].wdir === 40 && by['41008'].gst_kt === 19, JSON.stringify(by['41008']));
ok('41008 waves from the newest row that has them (1.2 m -> 3.9 ft at 14:40)', by['41008']?.wvht_ft === 3.9 && by['41008'].t_wave === '2026-12-19T14:40:00Z');
ok('41112 (waves only) has seas and no wind', by['41112']?.wvht_ft === 3 && by['41112'].wspd_kt == null);
ok('SAUF1 skips the all-MM row; 9.0 m/s is a real reading, not a missing code', by['SAUF1']?.wspd_kt === 17.5 && by['SAUF1'].wdir === 350);
ok('41009 (2 days old) dropped', !by['41009']);
ok('compass 40 = NE, 350 = N, 225 = SW', compass(40) === 'NE' && compass(350) === 'N' && compass(225) === 'SW');
const t16 = Date.parse('2026-12-19T16:50:00Z');
let wt = windText(wind, 31.2, -80.6, t16);
ok('wind line near Grays Reef', wt === 'Nearest buoy (Grays Reef, 41008), 2 h ago: wind NE 15 kt, seas 4 ft.', wt);
wt = windText(wind, 30.75, -81.2, t16);
ok('off Fernandina: seas from the nearer CDIP buoy, wind from the nearest wind station', wt === 'Nearest buoy (Grays Reef, 41008), 2 h ago: wind NE 15 kt, seas 3 ft (Offshore Fernandina Beach, 41112, 2 h ago).', wt);
wt = windText(wind, 29.9, -81.2, t16);
ok('off St. Augustine: C-MAN wind (gusts shown when 5+ kt over), seas from 41112', /^Nearest buoy \(St\. Augustine Beach, SAUF1\), 3 h ago: wind N 18 kt, seas 3 ft \(Offshore Fernandina Beach, 41112, 2 h ago\)\.$/.test(wt), wt);
ok('far from any buoy (Dry Tortugas): no line', windText(wind, 24.6, -82.9, t16) === '');
ok('older than 6 h: no line', windText(wind, 31.2, -80.6, Date.parse('2026-12-19T21:30:00Z')) === '');
ok('missing file: no line', windText(null, 31.2, -80.6, t16) === '');

// ---- 3. tides ----
r = py(['tools/fetch_tides.py', '--out', out, '--from-dir', 'dev/samples/tides', '--now', '2026-12-19T18:00:00Z', '--min-stations', '1']);
ok('fetch_tides.py runs on the samples (skips the station that returned an error and the Georgia one)', r.status === 0);
const tides = JSON.parse(readFileSync(join(out, 'tides_latest.json')));
ok('2 Florida stations with predictions', tides.stations.length === 2 && !tides.stations.some((s) => s.id === '8670870'));
const may8720218 = tides.stations.find((s) => s.id === '8720218');
let st = tideStage(tides.base, may8720218.e, Date.parse('2026-12-19T18:00:00Z'));
ok('18:00 UTC: falling after the 16:09 UTC high', st && !st.rising && st.nextLow.toISOString() === '2026-12-19T22:18:00.000Z' && st.nextHigh.toISOString() === '2026-12-20T04:35:00.000Z');
st = tideStage(tides.base, may8720218.e, Date.parse('2026-12-19T12:00:00Z'));
ok('12:00 UTC: rising toward the 16:09 UTC high', st && st.rising && st.nextHigh.toISOString() === '2026-12-19T16:09:00.000Z');
let tt = tideText(tides, 30.39, -81.40, Date.parse('2026-12-19T12:00:00Z'));
ok('tide line at the Mayport jetties (local time)', tt === 'Tide (Mayport Bar Pilots Dock): rising, high 11:09 AM, low 5:18 PM.', tt);
tt = tideText(tides, 30.39, -81.40, Date.parse('2026-12-19T23:00:00Z'));
ok('evening: next low rolls to tomorrow', /rising, high 11:35 PM, low 5:44 AM tomorrow\.$/.test(tt), tt);
ok('far from any station: no line', tideText(tides, 27.0, -82.4, Date.parse('2026-12-19T12:00:00Z')) === '');
ok('past the end of the predictions: no line', tideText(tides, 30.39, -81.40, Date.parse('2027-01-10T12:00:00Z')) === '');
ok('missing file: no line', tideText(null, 30.39, -81.40) === '');

// station picking on a synthetic statewide list (~600 stations)
r = py(['-c', `
import sys, json, random; sys.path.insert(0, 'tools')
import fetch_tides as ft
random.seed(1)
st = []
for i in range(600):
    t = random.random()
    lat, lon = (30.7 - 6.2 * t, -81.4 + 1.3 * t) if i % 2 else (24.6 + 6 * t, -81.8 - 5.5 * t)
    st.append({'id': str(8700000 + i), 'name': 'Station %d' % i, 'lat': lat, 'lon': lon, 'harmonic': i % 5 == 0})
st.append({'id': '8720218', 'name': 'Mayport (Bar Pilots Dock)', 'lat': 30.398, 'lon': -81.428, 'harmonic': True})
st.append({'id': '8724580', 'name': 'Key West', 'lat': 24.55, 'lon': -81.81, 'harmonic': True})
p = ft.pick_stations(st)
print(json.dumps({'n': len(p), 'ids': [s['id'] for s in p]}))
`]);
const pick = JSON.parse(r.stdout || '{}');
ok('station picker caps at 80 and keeps must-have places', pick.n === 80 && pick.ids.includes('8720218') && pick.ids.includes('8724580'), `n=${pick.n}`);

console.log(fails ? `\n${fails} check(s) failed` : '\nAll notes checks passed');
process.exit(fails ? 1 : 0);

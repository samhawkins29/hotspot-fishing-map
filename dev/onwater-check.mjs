// On the water checks: NWS forecast parsing and the go / no-go call (on the fixtures in dev/samples/),
// share link round trip, Go To math against measure.js / geo.js, anchor drift trigger.
// node dev/onwater-check.mjs
import { readFileSync } from 'node:fs';
import { pickZone, parsePeriod, periodLine, alertsFor, goCall, limits, boatLine, feet, ageLine, sourceLine, sstTime, datePeriods, dayLabel, outlookDays, outlookLine } from '../js/forecast.js';
import { encodeShare, decodeShare, sharedGPX, MAX_SHARE_POINTS } from '../js/share.js';
import { navTo, etaMin, fmtEta, fmtXte, brg3 } from '../js/goto.js';
import { anchorCheck, FT_PER_NM } from '../js/mob.js';
import { buoyTempText } from '../js/conditions.js';
import { distanceNM, bearingDeg } from '../js/geo.js';

let fails = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------------------
// 1. Forecast text parsing (wording from real NWS marine zone forecasts)
// ---------------------------------------------------------------------------
{
  const p = parsePeriod('...SMALL CRAFT ADVISORY IN EFFECT THROUGH THIS EVENING... NE winds 20 to 25 kt with gusts up to 30 kt. Seas 6 to 8 ft, occasionally to 10 ft. Wave Detail: NE 7 ft at 9 seconds and E 3 ft at 5 seconds. Showers likely.');
  ok(p.dir === 'NE' && p.windLo === 20 && p.windHi === 25, `wind NE 20-25 (${p.dir} ${p.windLo}-${p.windHi})`);
  ok(p.gust === 30, 'gusts 30 kt, not counted as wind');
  ok(p.seasLo === 6 && p.seasHi === 8 && p.seasOcc === 10, 'seas 6-8 occasionally 10');
  ok(p.periodS === 9, 'period from Wave Detail (9 s)');
  ok(p.sca, 'small craft advisory headline seen');
}
{
  const p = parsePeriod('NE winds 10 to 15 kt, becoming E 5 to 10 kt after midnight. Seas 2 to 3 ft. Dominant period 8 seconds.');
  ok(p.windLo === 5 && p.windHi === 15, 'wind range across "becoming" (5-15)');
  ok(p.seasHi === 3 && p.periodS === 8, 'seas 3, dominant period 8');
}
{
  const p = parsePeriod('Variable winds less than 5 kt. Bay waters smooth.');
  ok(p.windLo === 0 && p.windHi === 5, 'variable winds less than 5 kt');
  ok(p.bay === 'smooth' && p.seasHi === 0, 'bay waters smooth -> 0 ft for the call');
  ok(/under 5 kt/.test(periodLine(p)) && /bay smooth/.test(periodLine(p)), `period line: ${periodLine(p)}`);
}
{
  const p = parsePeriod('S winds around 10 kt. Seas 2 ft or less.');
  ok(p.windHi === 10 && p.seasHi === 2, 'around 10 kt, seas 2 ft or less');
  const q = parsePeriod('SW winds 15 kt. Seas less than 1 foot.');
  ok(q.windHi === 15 && q.seasLo === 0 && q.seasHi === 1, 'seas less than 1 foot');
  const k = parsePeriod('Northeast winds 15 to 20 knots with gusts to around 25 knots. Seas 4 to 6 feet.');
  ok(k.windHi === 20 && k.gust === 25 && k.seasHi === 6 && k.dir === 'NE', `"knots", spelled-out direction, "gusts to around" (${k.dir} ${k.windHi} g${k.gust}, ${k.seasHi} ft)`);
  const b = parsePeriod('E winds 10 to 15 kt. Seas 2 to 3 ft, building to 4 to 5 ft in the afternoon.');
  ok(b.seasHi === 5, `"building to 4 to 5 ft" raises the top seas (${b.seasHi})`);
  const c = parsePeriod('SMALL CRAFT SHOULD EXERCISE CAUTION. N winds 15 to 20 kt. Seas 3 to 5 ft.');
  ok(c.caution && !c.sca, 'exercise caution seen, not an advisory');
}

// ---------------------------------------------------------------------------
// 2. Zones and the go / no-go call on the fixture file (tools/fetch_forecast.py --from-dir dev/samples/forecast)
// ---------------------------------------------------------------------------
const fc = JSON.parse(readFileSync(new URL('./samples/forecast_latest.json', import.meta.url), 'utf8'));
{
  const mayport = pickZone(fc, 30.40, -81.30);
  ok(mayport?.zone.id === 'AMZ452' && mayport.inside, `Mayport nearshore is in AMZ452 (${mayport?.zone.id})`);
  const ledge = pickZone(fc, 30.30, -80.55);
  ok(ledge?.zone.id === 'AMZ472' && ledge.inside, `the ledge 45 nm out is in AMZ472 (${ledge?.zone.id})`);
  const tampa = pickZone(fc, 27.75, -82.55);
  ok(tampa?.zone.id === 'GMZ830' && !tampa.inside, 'Tampa Bay picks the nearest zone point (no outline in fixture)');
  ok(pickZone(fc, 24.5, -70) === null, 'far out at sea: no zone');

  const z452 = mayport.zone, z472 = ledge.zone;
  const c1 = goCall({ periods: z452.periods, alerts: alertsFor(fc, 'AMZ452', Date.parse('2026-12-21T15:00:00Z')) });
  ok(c1.level === 'go', `AMZ452 today (seas 2-3, wind 10-15): Go (${c1.level}: ${c1.reason})`);
  const al = alertsFor(fc, 'AMZ472', Date.parse('2026-12-21T15:00:00Z'));
  ok(al.length === 1 && al[0].event === 'Small Craft Advisory', 'SCA alert found for AMZ472');
  ok(alertsFor(fc, 'AMZ472', Date.parse('2026-12-22T03:00:00Z')).length === 0, 'expired alert drops off');
  const c2 = goCall({ periods: z472.periods, alerts: al });
  ok(c2.level === 'stay' && /Small Craft Advisory/.test(c2.reason), `AMZ472 with SCA: Stay in (${c2.reason})`);
  const c2b = goCall({ periods: z472.periods, alerts: [] });
  ok(c2b.level === 'stay', 'AMZ472 without the alert: the SCA headline in the text still says stay in');
  const z454 = fc.zones.find((z) => z.id === 'AMZ454');
  const c3 = goCall({ periods: z454.periods, alerts: [] });
  ok(c3.level === 'think' && /seas (at times )?to 5 ft/i.test(c3.reason), `AMZ454 seas 3-5, wind 15-20: Think twice (${c3.reason})`);
  const c3b = goCall({ periods: z454.periods, alerts: [], user: { goSeas: 5, goWind: 20 } });
  ok(c3b.level === 'think' && /caution/i.test(c3b.reason), 'bigger boat numbers: within limits but "exercise caution" still says think twice');
  const bay = fc.zones.find((z) => z.id === 'GMZ830');
  ok(goCall({ periods: bay.periods }).level === 'go', 'Tampa Bay light chop, 5-10 kt: Go');
}
{
  // thresholds and buoy
  const P = (t) => [{ name: 'Today', text: t }];
  ok(goCall({ periods: P('E winds 10 kt. Seas 3 ft.') }).level === 'go', 'exactly 3 ft / 10 kt: Go (limits are inclusive)');
  ok(goCall({ periods: P('E winds 16 kt. Seas 2 ft.') }).level === 'think', '16 kt: Think twice');
  ok(goCall({ periods: P('E winds 25 kt. Seas 4 ft.') }).level === 'stay', '25 kt: Stay in');
  ok(goCall({ periods: P('E winds 10 kt. Seas 6 to 7 ft.') }).level === 'stay', 'seas 6-7: Stay in');
  ok(goCall({ periods: P('E winds 10 kt. Seas 2 ft.'), buoy: { windKt: 9, seasFt: 6.4 } }).level === 'stay', 'buoy reading 6.4 ft overrides a calm forecast');
  ok(goCall({ periods: P('E winds 10 kt. Seas 2 ft.'), alerts: [{ event: 'Special Marine Warning' }] }).level === 'stay', 'Special Marine Warning: Stay in');
  ok(goCall({ periods: P('E winds 10 kt. Seas 2 ft.'), alerts: [{ event: 'Gale Warning' }] }).level === 'stay', 'Gale Warning: Stay in');
  ok(goCall({ periods: P('E winds 10 kt. Seas 2 ft.'), alerts: [{ event: 'Marine Dense Fog Advisory' }] }).level === 'think', 'fog advisory: Think twice');
  ok(goCall({}).level === null, 'no data: no call');
  // wordings from real NWS forecasts that once hid the high number (safety back-check, Dec 25)
  const lvl = (text) => goCall({ periods: P(text) }).level, sea = (text) => { const p = parsePeriod(text); return [p.seasLo, p.seasHi, p.seasOcc].join(); };
  ok(sea('Seas 2 to 3 feet, then 5 to 7 feet after midnight.') === '2,7,' && lvl('S winds 10 kt. Seas 2 to 3 feet, then 5 to 7 feet after midnight.') === 'stay', '"then 5 to 7 feet" counts: Stay in');
  ok(sea('Seas 2 to 3 feet, except 3 to 5 feet, occasionally to 6 feet west of Cosgrove Shoal Light.') === '2,5,6', '"except" and "occasionally to" are both read');
  ok(sea('West of Cosgrove Shoal Light, seas 3 to 5 feet, occasionally to 6 feet, building to 5 to 7 feet, occasionally to 9 feet after midnight.') === '3,7,9', 'a sentence that starts with a place is read to the end');
  ok(lvl('S winds 10 kt. Seas 1 to 2 feet, occasionally up to 5 feet.') === 'think', '"occasionally up to 5 feet": Think twice');
  ok(sea('Seas 1 to 2 feet in the evening, then 1 foot or less. Wave Detail: East 7 feet at 9 seconds.') === '1,2,', 'calming seas and the wave detail do not raise it');
  ok(lvl('S winds 10 kt. Seas 2 ft. Showers and thunderstorms likely.') === 'think' && lvl('S winds 10 kt. Seas 2 ft. Some thunderstorms may be severe.') === 'think', 'thunderstorms likely or severe: Think twice');
  const maybe = goCall({ periods: P('S winds 10 kt. Seas 2 ft. A slight chance of thunderstorms.') });
  ok(maybe.level === 'go' && /Thunderstorms possible/.test(maybe.reason), 'a slight chance of storms: still Go, and it says so');
  ok(!/Thunderstorms/.test(goCall({ periods: P('S winds 10 kt. Seas 2 ft. Winds and seas higher in and near thunderstorms.') }).reason), 'the standing NWS line about seas near storms is not a storm forecast');
  ok(lvl('S winds 5 kt. Seas 1 ft. Areas of dense fog with visibility 1 NM or less.') === 'think' && lvl('S winds 5 kt. Seas 1 ft. Patchy fog.') === 'go', 'dense fog: Think twice, patchy fog: Go with a word about it');
  ok(lvl('SE winds 5 to 10 knots. Seas 2 to 3 feet. In the Gulf Stream, 5 to 8 feet.') === 'stay', 'feet in the sentence after the seas count too');
  ok(lvl('SE winds 5 to 10 knots. Seas 2 to 3 feet. Fog. Visibility below 1 mile.') === 'think', 'visibility below 1 mile in its own sentence: Think twice');
  ok(lvl('SE winds 5 to 10 kt. Seas 2 ft. Numerous tstms.') === 'think', 'offshore forecasts write tstms: still storms');
  ok(lvl('SE winds 5 to 10 knots. Seas 2 to 3 feet. No thunderstorms expected.') === 'go', '"No thunderstorms expected" is not a storm forecast');
  ok(goCall({ buoy: { windKt: 8, seasFt: 1.5 } }).level === 'think', 'buoy only makes a call, but never Go without a forecast');
  ok(goCall({ periods: P('E winds 10 kt. Seas 2 ft.'), alertsKnown: false }).level === 'think', 'alerts could not be checked: Think twice, not Go');
  ok(goCall({ periods: P('E winds 10 kt. Seas 2 ft.'), ageH: 20 }).level === 'think', 'forecast 20 h old: Think twice, not Go');
  ok(goCall({ periods: P('Winds light and variable. A chance of showers.') }).level === 'think', 'text with no wind or seas numbers: Think twice, not Go');
  const L = limits({ goSeas: 5, goWind: 22 });
  ok(L.staySeas === 7 && L.stayWind === 27, 'stay-in numbers move up with a bigger boat');
  ok(limits({ goSeas: 99, goWind: -3 }).goSeas === 10 && limits({ goWind: -3 }).goWind === 5, 'limits clamp to sane values');
  ok(sourceLine('2026-12-24T12:07:00-05:00') === 'National Weather Service forecast, issued Thu, Dec 24, 12:07 PM.' && sourceLine(null) === '', 'the forecast says who made it and when, by its own clock');
  const sat = goCall({ periods: [{ name: 'Saturday and Saturday Night', text: 'East winds 10 to 15 knots. Seas 3 to 5 feet, occasionally to 6 feet.' }] });
  ok(sat.reason === 'Seas at times to 6 ft Saturday, day and night.', `the odd big seas are said as "at times" (${sat.reason})`);
  ok(ageLine('2026-12-21T08:00:00Z', false, Date.parse('2026-12-21T14:00:00Z')) === 'Forecast from 6 h ago, no signal.', 'age line offline');
  ok(sstTime({ products: { a: { kind: 'sst', items: [{ time: '2026-12-20T09:00:00Z' }, { time: '2026-12-21T09:00:00Z' }] }, c: { kind: 'chl', items: [{ time: '2026-12-22T00:00:00Z' }] } } }) === '2026-12-21T09:00:00Z', 'newest SST time ignores chlorophyll');
}

{
  // every NWS day, with dates (names as NWS wrote them on Dec 23 2026, plus the later days it adds)
  const P = (names) => names.map((name) => ({ name, text: `${name}: N winds 10 kt. Seas 2 ft.` }));
  const names = ['Rest Of Today', 'Tonight', 'Thursday', 'Thursday Night', 'Friday', 'Friday Night', 'Saturday', 'Saturday Night', 'Sunday', 'Monday'];
  const at = '2026-12-23T09:48:00-05:00';
  const d = datePeriods(P(names), at, Date.parse('2026-12-23T15:00:00Z'));
  ok(d.map((x) => x.date.slice(8)).join() === '23,23,24,24,25,25,26,26,27,28', `10 periods get their dates (${d.map((x) => x.date.slice(8)).join()})`);
  const later = datePeriods(P(names), at, Date.parse('2026-12-25T14:00:00Z'));
  ok(later[0].name === 'Friday' && later.length === 6, 'saved forecast opened two days later starts at Friday, not "Today"');
  ok(datePeriods(P(names), at, Date.parse('2026-12-25T04:00:00Z'))[0].name === 'Thursday Night', '11 pm Thursday: Thursday Night is still on');
  ok(datePeriods(P(names), at, Date.parse('2026-12-29T02:00:00Z'))[0]?.name === 'Monday', 'a 24-hour last day lasts through its night');
  ok(datePeriods(P(names), at, Date.parse('2026-12-30T00:00:00Z')).length === 0, 'a run-out forecast has no periods left');
  const early = datePeriods(P(['Rest Of Tonight', 'Thursday', 'Thursday Night']), '2026-12-24T03:10:00-05:00', Date.parse('2026-12-24T12:00:00Z'));
  ok(early[0].name === 'Thursday' && early[0].date === '2026-12-24', 'issued 3 am Thursday: "Rest Of Tonight" is over by 7 am, Thursday is today');
  const mia = datePeriods(P(['Tonight', 'Thu', 'Thu Night', 'Christmas Day', 'Fri Night', 'Sat Through Sun Night']), '2026-12-23T14:41:00-05:00', Date.parse('2026-12-23T20:00:00Z'));
  ok(mia.map((x) => x.date.slice(8)).join() === '23,24,24,25,25,27', `short names, a holiday and a range (${mia.map((x) => x.date.slice(8)).join()})`);
  ok(datePeriods(P(['Today']), null)[0].date === null, 'no issue time: kept, without a date');
  const both = datePeriods(P(['Friday', 'Friday Night and Saturday', 'Saturday Night']), '2026-12-25T10:00:00-05:00', Date.parse('2026-12-27T00:00:00Z'));
  ok(both.length === 1 && both[0].name === 'Saturday Night', '"Friday Night and Saturday" is over by 7 pm Saturday');
  // word for word from NWS, Dec 23 2026
  const k = parsePeriod('South to southwest near 15 knots, becoming northwest to north 25 to 30 knots, then increasing to near 30 knots with frequent gusts to near 35 knots after midnight. Seas 2 to 4 feet, occasionally to 5 feet.');
  ok(k.dir === 'S' && k.windLo === 15 && k.windHi === 30 && k.gust === 35, `Key West wind with no word "winds" (${periodLine(k)})`);
  const fb = parsePeriod('South to southwest winds 10 to 15 knots, becoming northwest to north near 25 knots with frequent gusts to near 35 knots. Bay waters a light to moderate chop, becoming extremely rough.');
  ok(fb.bay === 'extremely rough' && fb.seasHi === 8, `Florida Bay: the worst water in the period counts (${periodLine(fb)})`);
  const bb = parsePeriod('S winds 10 to 15 kt with gusts up to 20 kt. A moderate chop.');
  ok(bb.bay === 'moderate chop' && bb.seasHi === 2, `Biscayne Bay: "A moderate chop." alone (${periodLine(bb)})`);
  const sub = parsePeriod('Northeast to east winds 20 to 25 knots, decreasing to near 20 knots. Seas subsiding to 6 to 9 feet, occasionally to 11 feet. A chance of showers.');
  ok(sub.seasLo === 6 && sub.seasHi === 9 && sub.seasOcc === 11, `"Seas subsiding to 6 to 9 feet" (${periodLine(sub)})`);
  const w = parsePeriod('Northeast winds 5 to 10 knots. Waves 1 foot or less. Wave Detail: Northwest 1 foot at 3 seconds. Protected waters a light chop.');
  ok(w.seasHi === 1, 'NWS Tallahassee writes "Waves 1 foot or less"');
}
{
  // NOAA wave model days: only after the NWS forecast ends
  const o = { zones: { AMZ452: { days: ['27', '28', '29', '30'].map((n) => ({ d: `2026-12-${n}`, w: [6, 14], dir: 'NE', s: [2, 3], p: 8 })) } } };
  const now = Date.parse('2026-12-27T17:00:00Z');
  ok(outlookDays(o, 'AMZ452', '2026-12-28', now).map((x) => x.d.slice(8)).join() === '29,30', 'model days start the day after the last NWS day');
  ok(outlookDays(o, 'AMZ452', null, now).length === 4 && outlookDays(null, 'AMZ452').length === 0, 'no NWS days: from today; no file: none');
  ok(outlookLine(o.zones.AMZ452.days[0]) === 'NE 6-14 kt · seas 2-3 ft · 8 s apart', `model line: ${outlookLine(o.zones.AMZ452.days[0])}`);
  ok(outlookLine({ w: [5, 9], dir: 'Variable' }) === 'Variable 5-9 kt', 'sheltered water: wind only');
  ok(dayLabel('2026-12-29') === 'Tue, Dec 29', 'day label has no time zone shift');
}

// ---------------------------------------------------------------------------
// 3. Share link round trip
// ---------------------------------------------------------------------------
{
  const pts = [
    { lat: 30.39612, lon: -81.39823, name: 'Mayport' },
    { lat: 30.2, lon: -80.55, name: 'Ledge 1' },
    { lat: 30.05, lon: -80.48, name: 'Ledge 2 ✓' },
    { lat: 24.55, lon: -81.8, name: '' },
  ];
  const h = encodeShare({ kind: 'route', points: pts, title: 'Wahoo line' });
  ok(/^share=1\.r\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]*$/.test(h), `link is URL-safe (${h.length} chars)`);
  const d = decodeShare('#' + h);
  ok(d && d.kind === 'route' && d.title === 'Wahoo line' && d.points.length === 4, 'decodes kind, title and count');
  ok(d.points.every((p, i) => near(p.lat, pts[i].lat, 1e-5) && near(p.lon, pts[i].lon, 1e-5)), 'coordinates within 1e-5 degree (~1 m)');
  ok(d.points.map((p) => p.name).join('|') === 'Mayport|Ledge 1|Ledge 2 ✓|', 'names round trip (UTF-8)');
  const s = decodeShare('https://x/app/#' + encodeShare({ kind: 'spot', points: [{ lat: 29.1, lon: -83.05 }] }));
  ok(s && s.kind === 'spot' && s.points.length === 1 && near(s.points[0].lon, -83.05, 1e-6) && s.title === '', 'spot link from a full URL, no names');
  ok(decodeShare('#share=1.r.!!!..') === null && decodeShare('#nothing') === null && decodeShare('#share=1.r.AA..') === null, 'bad links are ignored');
  const many = Array.from({ length: 300 }, (_, i) => ({ lat: 27 + i / 1000, lon: -80 - i / 1000 }));
  ok(decodeShare(encodeShare({ points: many })).points.length === MAX_SHARE_POINTS, `long routes cut at ${MAX_SHARE_POINTS} points`);
  const g = sharedGPX(d);
  ok(/Not for navigation/.test(g) && (g.match(/<rtept /g) || []).length === 4, 'shared GPX has the route and the "Not for navigation" line');
}

// ---------------------------------------------------------------------------
// 4. Go To math against measure.js (geo.js distanceNM / bearingDeg)
// ---------------------------------------------------------------------------
{
  const start = { lat: 30.4, lon: -81.4 }, target = { lat: 30.4, lon: -80.4 };
  const pos = { lat: 30.45, lon: -80.9 };
  const g = navTo(pos, target, start);
  ok(near(g.nm, distanceNM(pos, target), 1e-9) && near(g.brg, bearingDeg(pos, target), 1e-9), 'distance and bearing match measure.js math');
  ok(g.xteNm < 0 && near(Math.abs(g.xteNm), 3.0, 0.1), `3 nm north of an eastbound line: ${fmtXte(g.xteNm)} (left)`);
  const s2 = navTo({ lat: 30.35, lon: -80.9 }, target, start);
  ok(s2.xteNm > 0 && near(s2.xteNm, 3.0, 0.1), `3 nm south: ${fmtXte(s2.xteNm)} (right)`);
  ok(near(navTo({ lat: 30.4, lon: -80.9 }, target, start).xteNm, 0, 0.1), 'on the rhumb line: under 0.1 nm (great-circle bulge only)');
  ok(navTo(pos, target).xteNm === null, 'no start point: no cross-track');
  ok(near(etaMin(10, 20), 30, 1e-9) && etaMin(10, 0.2) === null, 'ETA 10 nm at 20 kn = 30 min; drifting = none');
  ok(fmtEta(30) === '30 min' && fmtEta(125) === '2 h 05' && fmtEta(null) === '--', 'ETA text');
  ok(brg3(359.7) === '000°T' && brg3(5) === '005°T', 'bearing text wraps at 360');
  const arrive = navTo({ lat: 30.4 + 0.09 / 60, lon: -80.4 }, target, start);
  ok(arrive.nm < 0.1, `0.09 nm out counts as arrived (${arrive.nm.toFixed(3)} nm)`);
}

// ---------------------------------------------------------------------------
// 5. Anchor drift trigger
// ---------------------------------------------------------------------------
{
  const a = { lat: 29.9, lon: -81.3 };
  const ftNorth = (ft) => ({ lat: a.lat + ft / FT_PER_NM / 60, lon: a.lon });
  const st = { outCount: 0 };
  let r = anchorCheck(a, ftNorth(100), 150, st);
  ok(!r.outside && !r.alarm && near(r.ft, 100, 1), `100 ft out on a 150 ft circle: fine (${r.ft.toFixed(0)} ft)`);
  r = anchorCheck(a, ftNorth(180), 150, st);
  ok(r.outside && !r.alarm, 'first fix outside: no alarm yet (one jumpy fix)');
  r = anchorCheck(a, ftNorth(190), 150, st);
  ok(r.alarm, 'second fix outside: alarm');
  r = anchorCheck(a, ftNorth(120), 150, st);
  ok(!r.alarm && st.outCount === 0, 'back inside: alarm clears and the count resets');
  anchorCheck(a, ftNorth(200), 150, st);
  ok(anchorCheck(a, ftNorth(140), 150, st).alarm === false, 'outside then inside: no alarm');
}

// ---- buoy water temp: the map is checked at the buoy, not at a spot 30 nm away ----
{
  const now = Date.now(), data = { stations: [{ id: 'X', name: 'Test', lat: 30, lon: -81.08, wtmp_f: 66.4, t_wtmp: new Date(now - 6e5).toISOString() }] };
  const map = (buoy) => (lon) => (Math.abs(lon + 81.08) < 0.01 ? buoy : 76.2);
  let b = buoyTempText(data, 30.2, -80.6, map(66.9), now, 112);
  ok(b && !b.warn, 'warm water offshore of a cool buoy is not a map error');
  b = buoyTempText(data, 30.2, -80.6, map(70.4), now, 112);
  ok(/At that buoy, the satellite map reads 4 °F warmer/.test(b.warn), 'a map that is off at the buoy still warns');
  ok(!buoyTempText(data, 30.2, -80.6, map(null), now, 112).warn, 'no map reading at the buoy: no warning');
}

{
  // the call for your boat: Coast Guard formula, normal and odd big seas, steep waves, wind by size
  const P = (t) => [{ name: 'Saturday', text: t }], go = (l, s, t, more = {}) => goCall({ periods: P(t), user: { lengthFt: l, sideIn: s }, ...more });
  const near = 'Northeast winds 10 to 15 knots. Seas 3 to 4 feet, occasionally to 5 feet. Wave Detail: Northeast 4 feet at 7 seconds.';
  const far = 'Northeast winds 10 to 15 knots. Seas 3 to 5 feet, occasionally to 6 feet. Wave Detail: Northeast 4 feet at 8 seconds.';
  ok(Math.abs(boatLine(28, 28) - 5.1333) < 0.001 && feet(boatLine(33, 28)) === '5.6' && feet(boatLine(20, 12)) === '3', 'the boat number: length / 10 + lowest side');
  const want = [[17, 18, 'stay', 'stay'], [24.75, 25, 'think', 'stay'], [28, 28, 'go', 'think'], [32.17, 28, 'go', 'think']];
  for (const [l, s, a, b] of want) ok(go(l, s, near).level === a && go(l, s, far).level === b, `${l} ft boat on Dec 26: ${a} inside 20 miles, ${b} past it (what Samuel approved)`);
  ok(goCall({ periods: P(near) }).level === 'think' && goCall({ periods: P(far) }).level === 'stay', 'no boat added: the same call as before');
  ok(goCall({ periods: P(far), user: { lengthFt: 28, sideIn: null } }).level === 'stay', 'only a length: the boat is not used');
  ok(go(20, 12, 'N winds 5 kt. Seas 3 ft.').level === 'stay', 'seas right at the number: Stay in');
  const steep = go(28, 28, 'N winds 10 kt. Seas 3 to 5 feet, occasionally to 6 feet. Wave Detail: North 5 feet at 5 seconds.');
  ok(steep.level === 'stay' && /steep/.test(steep.reason), `odd big waves that are steep: Stay in (${steep.reason})`);
  const st = go(40, 36, 'N winds 10 kt. Seas 3 to 4 feet. Wave Detail: North 4 feet at 4 seconds and east 2 feet at 9 seconds.');
  ok(st.level === 'think' && /4 ft at 4 seconds/.test(st.reason), `steep waves are never a Go (${st.reason})`);
  ok(parsePeriod('Seas 3 ft. Wave Detail: North 3 feet at 4 seconds.').steep === null && parsePeriod('Seas 5 ft, dominant period 5 seconds.').steep.ft === 5, 'steep only when the seconds are no more than the feet');
  ok(go(40, 36, 'N winds 10 kt. Seas 4 to 6 ft.').level === 'think' && go(28, 40, 'N winds 10 kt. Seas 5 ft.').level === 'think' && go(24, 40, 'N winds 10 kt. Seas 4 ft.').level === 'think', 'over the Go seas for its size, under its number: Think twice');
  ok(go(24, 30, 'N winds 21 kt. Seas 1 ft.').level === 'stay' && go(25, 30, 'N winds 21 kt. Seas 1 ft.').level === 'think' && go(25, 30, 'N winds 26 kt. Seas 1 ft.').level === 'stay', 'wind: over 20 kt under 25 ft, over 25 kt from 25 ft');
  ok(go(60, 70, 'N winds 5 kt. Seas 1 ft.', { alerts: [{ event: 'Small Craft Advisory' }] }).level === 'stay' && go(60, 70, 'N winds 5 kt. Seas 1 ft. Small Craft Advisory in effect.').level === 'stay', 'a small craft advisory beats any boat');
  ok(go(60, 70, 'N winds 5 kt. Seas 1 ft.', { alertsKnown: false }).level === 'think' && go(60, 70, 'N winds 5 kt. Seas 1 ft.', { ageH: 20 }).level === 'think' && go(60, 70, 'N winds 5 kt. Seas 1 ft. Dense fog.').level === 'think' && go(60, 70, 'N winds 5 kt. Showers.').level === 'think', 'old forecast, no alert check, fog, unread text: never Go for a big boat either');
  ok(go(28, 28, 'N winds 10 kt. Seas 2 ft.', { buoy: { seasFt: 5.4 } }).level === 'stay', 'the buoy counts as normal seas');
  ok(go(28, 28, 'N winds 10 kt. Occasional seas to 6 ft.').level === 'stay', 'only an "occasional" number: it counts in full');
  // found by an independent check, Dec 25
  ok(go(26, 24, 'North winds 10 to 15 knots. Bay waters rough.').level === 'think' && go(32, 40, 'North winds 10 to 15 knots. Bay waters very rough.').level === 'stay', 'rough bay waters: a bigger boat gets no more room');
  ok(go(30, 40, 'Northwest winds 20 to 25 knots with frequent gusts to gale force. Seas 3 to 5 feet.').level === 'stay', 'gusts "to gale force": Stay in');
  ok(go(30, 30, 'N winds 10 kt. Seas 4 feet. Dominant period 4 to 5 seconds.').level === 'think', 'a period given as a range: the short end counts');
  ok(go(28, 28, near).reason === "Seas to 4 ft, at times 5, wind to 15 kt. Your boat's limit is 5.1 ft." && /gusts 25/.test(go(30, 30, 'N winds 10 kt, gusts to 25 kt. Seas 2 ft.').reason), 'a Go says the odd big waves and the gusts');
  const both = goCall({ n: 2, periods: [...P('N winds 10 kt. Seas 3 ft. Wave Detail: North 3 feet at 3 seconds.'), ...P(far)], user: { lengthFt: 28, sideIn: 28 } });
  ok(both.level === 'think', 'steep waves in one period do not make another period\'s odd waves count');
  ok(limits({ lengthFt: 28, sideIn: 28, goSeas: 6, goWind: 25 }).goSeas === 4 && limits({ lengthFt: 28, sideIn: 28, goSeas: 6, goWind: 25 }).goWind === 15 && limits({ lengthFt: 28, sideIn: 28, goSeas: 2 }).goSeas === 2, 'numbers set by hand can only make the boat\'s call stricter');
}

{ // found by an independent check, Dec 29
  const P = (text) => [{ name: 'Today', text }], calm = P('N winds 5 kt. Seas 1 ft.');
  ok(goCall({ periods: P('Winds 10 to 15 kt with gusts to gale force. Seas 3 ft.') }).level === 'stay', 'gusts "to gale force" with no boat saved: Stay in');
  ok(goCall({ periods: calm, awayNm: 9 }).level === 'go' && goCall({ periods: calm, awayNm: 30 }).level === 'think' && goCall({ periods: P('N winds 30 kt. Seas 9 ft.'), awayNm: 30 }).level === 'stay', "a forecast borrowed from 30 nm away is never a Go, and still a Stay in");
  const z = { zones: [{ id: 'A', lat: 30, lon: -80, rings: [[[-81, 29.5], [-80, 29.5], [-80, 30.5], [-81, 30.5]]] }] };
  const hit = pickZone(z, 30, -79.5);
  ok(!hit.inside && Math.abs(hit.nm - 26) < 0.3, `distance to a zone is to its edge (${hit.nm.toFixed(1)} nm)`);
}

console.log(`\n${n - fails}/${n} passed`);
if (fails) process.exit(1);

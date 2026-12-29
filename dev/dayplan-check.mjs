// Day planner checks (Plan > Plan my trip, "My day"): node dev/dayplan-check.mjs
// Order, hours, miles, range, forecast for the date, closures, and that every line of data/slow-bite.json is sourced.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const realFetch = globalThis.fetch;
globalThis.fetch = async () => ({ ok: false });
const E = await import('../js/dayplan-engine.js');
const { fitStops, MIN_STOP } = E;
const B = await import('../js/boat.js');
const { pickClose } = await import('../js/close-calls.js');
const { setFishRules } = await import('../js/fishrules.js');
const { setClosedSeasons, keepOnDate } = await import('../js/closed-seasons.js');
globalThis.fetch = realFetch;
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const bite = json('slow-bite.json'), rules = json('hotspot-rules.json'), tipGrades = json('tip-grades.json').tips, grades = json('source-grades.json').sources, kb = json('tackle.json');
const ok = (m) => console.log('ok  ', m);

// ---- the data file ----
const ids = new Set(rules.species.map((s) => s.id)), regions = new Set([...rules.regions.map((r) => r.id), 'MIAMI', 'MIDGROUNDS', 'AL', 'MS', 'LA', 'TX']); // the last four wait for the map
const lines = ['slow', 'general', 'hours', 'day'].flatMap((part) => Object.entries(bite[part]).flatMap(([id, l]) => l.map((e) => ({ part, id, ...e }))));
for (const l of lines) {
  const at = `${l.part} ${l.id}`;
  assert.ok(!['slow', 'hours'].includes(l.part) || ids.has(l.id), `${at}: not a fish we have`);
  assert.ok(l.src?.length, `${at}: no source`);
  for (const s of l.src) {
    assert.ok(s.startsWith('tip:') ? tipGrades[s.slice(4)]?.use : grades[s]?.score >= 40, `${at}: ${s} is graded under C`);
    assert.ok(bite.sources[s]?.label && bite.sources[s].grade, `${at}: ${s} is not in the sources table`);
  }
  assert.ok(!l.regions || l.regions.every((r) => regions.has(r)), `${at}: unknown region`);
  assert.ok(!l.months || l.months.every((m) => m >= 1 && m <= 12), `${at}: bad month`);
  if (l.part !== 'hours') {
    assert.ok(l.text && l.text.length <= 220 && !/[\u2014\u2013\u2192]/.test(l.text), `${at}: text too long or has a long dash`);
    assert.ok(!/\b(bag|size) limit|\bper (person|angler)\b|minimum size/i.test(l.text), `${at}: a limit is typed in`);
  }
  // a number to move by has to be in the words of the line
  if (l.moveMin) assert.ok(l.text.includes(String(l.moveMin)) || (l.moveMin === 60 && /an hour/.test(l.text)), `${at}: moveMin ${l.moveMin} is not in its text`);
}
execFileSync('python3', ['-I', new URL('../tools/build_slow_bite.py', import.meta.url).pathname, '--check']);
ok(`${lines.length} slow-bite and best-hour lines, every one with a source graded C or better`);

// ---- sun and clock ----
const sun = E.sunTimes('2026-12-25', 30.4, -81.4); // Mayport: NOAA has 7:20 AM and 5:31 PM
assert.ok(Math.abs(sun.rise - 440) <= 3 && Math.abs(sun.set - 1051) <= 3, `Mayport sun ${E.clock(sun.rise)} ${E.clock(sun.set)}`);
assert.equal(E.sunTimes('2026-12-25', 30.4, -87.3).tz, 'America/Chicago');
assert.equal(E.clock(0), '12:00 AM'); assert.equal(E.clock(750), '12:30 PM'); assert.equal(E.span(95), '1 h 35 min'); assert.equal(E.span(60), '1 h');
ok('sunrise, sunset and clock times');

// ---- hours and slow bite ----
const H = (id, r, m) => E.hoursFor(bite, id, r, m, sun);
assert.deepEqual(H('wahoo', 'NE', 12).map((h) => [h.from, h.to]), [[sun.rise, 540], [sun.set - 120, sun.set]]);
assert.equal(H('king_mackerel', 'NE', 12).length, 0, 'summer hours stay in summer');
assert.equal(H('greater_amberjack', 'NE', 12).length, 0, 'no source, no hours');
assert.equal(E.moveAfter(E.slowLines(bite, 'vermilion_snapper', 'NE', 12, 'bottom')), 15);
const aj = E.slowLines(bite, 'greater_amberjack', 'NE', 12, 'bottom');
assert.ok(!aj.own && aj.lines.length, 'a bottom fish with no line of its own gets the general one, marked as such');
assert.equal(E.slowLines(bite, 'blue_marlin', 'NE', 12, 'troll').lines.length, 0, 'a gap stays a gap');
assert.deepEqual(E.trollSpeed(kb, 'wahoo', 'NE', 12), { min: 12, max: 18 });
assert.equal(E.trollSpeed(kb, 'king_mackerel', 'NE', 6), null, 'no sourced speed, no guess');
ok('best hours, slow-bite lines and trolling speeds, gaps included');

// ---- the order of the day ----
// a straight run east: wahoo 50 nm out, snapper 20, cobia 8
const far = [50, 20, 8], dist = (i, j) => Math.abs((i < 0 ? 0 : far[i]) - (j < 0 ? 0 : far[j]));
const stop = (id, x = {}) => ({ id, mins: null, hours: H(id, 'NE', 12), troll: id === 'wahoo', speed: id === 'wahoo' ? { max: 18 } : null, lineNm: null, ...x });
const spec = { stops: [stop('cobia'), stop('wahoo'), stop('vermilion_snapper')], dist: (i, j) => dist([2, 0, 1][i] ?? -1, [2, 0, 1][j] ?? -1), dockNm: 0, cruiseKn: 25, leave: 405, back: 900, order: null };
const p = E.planDay(spec);
assert.deepEqual(p.order.map((k) => spec.stops[k].id), ['wahoo', 'vermilion_snapper', 'cobia'], 'wahoo far out first, then work back in');
assert.equal(p.runNm, 100);
assert.equal(p.rows[0].from, 405 + 120);
assert.ok(p.rows.every((r, i) => !i || r.from >= p.rows[i - 1].to), 'stops do not overlap');
assert.ok(p.home <= 900 + 5 && p.lateMin === 0, `home by the back time, got ${p.home}`);
assert.ok(Math.abs(p.trollNm - (p.rows[0].mins / 60) * 18) < 1e-6 && Math.abs(p.dayNm - p.runNm - p.trollNm) < 1e-6, 'trolling miles count at the top sourced speed');
// golden tilefish bite 10 to 4: the run costs the same either way round, so the hours decide
const near = { stops: [stop('golden_tilefish', { hours: H('golden_tilefish', 'SE', 12) }), stop('wahoo', { hours: H('wahoo', 'SE', 12) })], dist: (i, j) => (i === j ? 0 : 10), dockNm: 0, cruiseKn: 25, leave: 390, back: 900 };
const q = E.planDay(near);
assert.deepEqual(q.order, [1, 0]); assert.equal(q.why, 'hours');
// no cruising speed: an order and miles, never made-up times
const s0 = E.planDay({ ...spec, cruiseKn: null });
assert.ok(s0.rows.every((r) => r.from === undefined && r.mins == null) && s0.home === null && s0.why === 'back');
assert.deepEqual(s0.uncounted, ['wahoo']); assert.equal(spec.stops[s0.order[0]].id, 'wahoo');
// your own order and times stand
const mine = E.planDay({ ...spec, order: [0, 2, 1], stops: spec.stops.map((s, i) => (i === 0 ? { ...s, mins: 90 } : s)) });
assert.deepEqual(mine.order, [0, 2, 1]); assert.equal(mine.rows[0].mins, 90); assert.equal(mine.why, 'yours');
assert.ok(E.planDay({ ...spec, back: 600 }).tight, 'says when there is no time');
assert.ok(E.planDay({ ...spec, stops: spec.stops.map((s) => ({ ...s, mins: 180 })) }).lateMin > 0, 'says when it runs late');
ok('order, hours and miles');

// ---- range ----
assert.equal(B.check(100), null, 'off by default');
B.saveBoat({ rangeOn: true, rangeNm: 300, cruiseKn: 25 });
assert.ok(Math.abs(B.usableNm() - 200) < 1e-9, 'a third stays in reserve, once');
assert.ok(B.check(200).fits && !B.check(201).fits && !B.check(150, { addNm: 60 }).fits);
assert.equal(B.check(150, { addNm: -40 }).needNm, 150, 'extra miles never make a day shorter');
B.saveBoat({ rangeOn: false }); assert.equal(B.check(500), null); assert.equal(B.loadBoat().rangeNm, 300, 'off keeps the number');
B.saveBoat({ rangeOn: true, rangeNm: 100 });
const c = E.cuts(spec, p);
assert.equal(spec.stops[c[0].k].id, 'wahoo'); assert.ok(c[0].fits && c[0].savesNm > 60);
B.saveBoat({ rangeNm: 'x' }); assert.equal(B.usableNm(), null, 'no number, no answer');
ok('range check, reserve taken once, what to cut');

// ---- picking a spot ----
assert.deepEqual(pickClose([{ score: 90, run: 40 }, { score: 87, run: 12 }, { score: 86, run: 2 }]), { score: 87, run: 12 });
ok('close calls go to the shorter run');

// ---- weather for the date ----
const per = (name, text) => ({ name, text });
const fc = { generated: '2026-12-21T09:00:00Z', alerts: [], zones: [{ id: 'Z1', name: 'Test waters', lat: 30.4, lon: -81.2, rings: [], updated: '2026-12-21T04:00:00-05:00',
  periods: [per('Today', 'E winds 5 to 10 kt. Seas 2 ft.'), per('Tonight', 'NE winds 25 to 30 kt. Seas 8 ft.'), per('Tue', 'E winds 5 to 10 kt. Seas 2 to 3 ft.'), per('Wed', 'SW winds 25 to 30 kt. Seas 6 to 8 ft.'),
    per('Wed Night', 'SW winds 10 kt. Seas 3 ft.'), per('Thursday and Thursday Night', 'E winds 5 to 10 kt. Seas 2 ft.')] }] };
const now = Date.parse('2026-12-21T12:00:00Z'), W = (date, x = {}) => E.weatherAt({ forecast: { ...fc, ...x }, outlook: null, date, lat: 30.4, lon: -81.2, now });
assert.equal(W('2026-12-22').call.level, 'go'); assert.equal(W('2026-12-23').call.level, 'stay');
assert.equal(W('2026-12-24').lines.length, 1, 'a day and night in one period still covers the day');
assert.equal(W('2026-12-21').call.level, 'go', 'tonight\'s wind is not today\'s');
assert.equal(W('2026-12-29').call, null); assert.equal(W('2026-12-29').from, null);
assert.equal(W('2026-12-22', { alerts: [{ event: 'Small Craft Advisory', zones: ['Z1'], ends: '2026-12-22T23:00:00Z' }] }).call.level, 'stay');
assert.equal(W('2026-12-22', { alerts: [{ event: 'Small Craft Advisory', zones: ['Z1'], ends: '2026-12-21T20:00:00Z' }] }).call.level, 'go');
const out = { cycle: '2026-12-21T06:00:00Z', zones: { Z1: { days: [{ d: '2026-12-27', w: [5, 10], dir: 'E', s: [1, 2], p: 8 }] } } };
const model = E.weatherAt({ forecast: fc, outlook: out, date: '2026-12-27', lat: 30.4, lon: -81.2, now });
assert.ok(model.from === 'model' && model.call === null, 'the model days get no Go');
assert.equal(E.dayCall([W('2026-12-22'), W('2026-12-23')]).level, 'stay', 'the worst spot decides');
assert.equal(E.dayCall([W('2026-12-22'), W('2026-12-29')]).level, 'think', 'a spot with no forecast is never a Go');
// near and far water, both "Stay in": the far one's bigger seas and the near one's stronger wind are both said, whatever the order
const spot = (id, lat, text) => ({ id, name: id, lat, lon: -81.2, rings: [], updated: '2026-12-21T04:00:00-05:00', periods: [per('Today', 'E winds 5 kt. Seas 2 ft.'), per('Tuesday and Tuesday Night', text)] });
const two = { generated: fc.generated, alerts: [], zones: [spot('NEAR', 30.4, 'NW winds 25 to 30 kt. Seas 4 to 6 ft, occasionally to 8 ft.'), spot('FAR', 29.4, 'NW winds 20 to 25 kt. Seas 5 to 8 ft, occasionally to 10 ft.')] };
const at = (lat) => E.weatherAt({ forecast: two, outlook: null, date: '2026-12-22', lat, lon: -81.2, now });
for (const l of [[at(30.4), at(29.4)], [at(29.4), at(30.4)]]) assert.equal(E.dayCall(l).reason, 'Seas at times to 10 ft Tuesday, day and night and wind to 30 kt Tuesday, day and night.');
// a run crosses water nobody stops in: a point every 8 nm or so, home again too, and none on land
const run = E.onTheWay([{ lat: 30.38, lon: -86.515 }, { lat: 29.229, lon: -87.781 }]);
assert.ok(run.length === 190 && run.every((p) => p.lat < 30.38 && p.lat > 29.22), `points on the way to the rigs: ${run.length}`);
assert.equal(E.onTheWay([{ lat: 30.4, lon: -81.4 }]).length, 0);
assert.equal(E.onTheWay([{ lat: 30.38, lon: -86.515 }, { lat: 29.229, lon: -87.781 }], () => false).length, 0);
{ // a stop well outside every forecast area can't make the day a Go on a neighbor's calm forecast
  const sq = { ...fc, zones: [{ ...fc.zones[0], rings: [[[-81.5, 30], [-81, 30], [-81, 30.8], [-81.5, 30.8]]], periods: fc.zones[0].periods.map((p) => ({ ...p, text: 'N winds 5 kt. Seas 1 ft.' })) }] };
  const w = (lon) => E.weatherAt({ forecast: sq, outlook: null, date: '2026-12-22', lat: 30.4, lon, now });
  assert.equal(E.dayCall([w(-81.2)]).level, 'go');
  assert.equal(E.dayCall([w(-81.2), w(-80.3)]).level, 'think');
}
ok('the forecast and the call follow the date, with the highest seas and wind of every stop');

// ---- closed fish ----
const fr = json('fish-rules.json');
setFishRules(fr); setClosedSeasons(json('closed-seasons.json'));
assert.equal(keepOnDate('gag', 'NE', false, '2027-02-10').state, 'closed', 'Atlantic gag in the grouper closure');
assert.notEqual(keepOnDate('red_drum', 'NE', false, '2027-02-10', true).state, 'open', 'no red drum from federal water');
setFishRules(null);
assert.equal(keepOnDate('wahoo', 'NE', false, '2027-02-10').state, null);
assert.ok(keepOnDate('wahoo', 'NE', false, '2027-02-10').text, 'rules we could not read are said out loud');
ok('closed fish are catch and release, and unknown is never open');

// ---- into the float plan ----
const { buildMessage } = await import('../js/floatplan.js');
const m = buildMessage({ where: '6:45 AM: leave Mayport\n8:45 AM to 11:00 AM: Wahoo', fromDay: true, leave: '2026-12-25T06:45', back: '2026-12-25T15:00', from: 'Mayport' });
assert.ok(m.body.includes('OUR PLAN FOR THE DAY:\n6:45 AM: leave Mayport') && m.body.includes('BACK BY: Fri, Dec 25'));
ok('the float plan carries the hours');
// fish we pick must fit one trip: points on a line, miles from the inlet
{
  const fit = (at, o) => fitStops({ stops: at.map(() => ({ mins: null, hours: [] })), dist: (a, b) => Math.abs((a < 0 ? 0 : at[a]) - (b < 0 ? 0 : at[b])), dockNm: 0, cruiseKn: 25, leave: 420, back: 900 }, o);
  assert.deepEqual(fit([12, 10, 8]), [0, 1, 2], 'three close stops all fit');
  assert.deepEqual(fit([12, -40, 10]), [0, 2], 'a stop far the other way is left out');
  assert.deepEqual(fit([70, -20, 60], { keepFirst: true }), [0, 2], 'a long wahoo run keeps the fish on the way home');
  assert.deepEqual(fit([85, 60], { keepFirst: true }), [0], `no room for ${MIN_STOP} minutes each: just the first`);
  assert.deepEqual(fit([70, 12]), [1], 'nothing says the far one must stay: fish close in');
}
console.log('\nAll day planner checks passed');

// Planned trips as the day gets closer (js/tripwatch.js): node dev/tripwatch-check.mjs
// The day's numbers in words, what counts as a change, and when our own spots may move. The app itself: dev/tripwatch-app-check.mjs
import assert from 'node:assert/strict';
const { daysTo, follows, dayNumbers, numbersLine, compareTrip } = await import('../js/tripwatch.js');
const { waveSeconds, weatherAt } = await import('../js/dayplan-engine.js');
const ok = (m) => console.log('ok  ', m);
const now = new Date(2026, 11, 29, 15).getTime(), H = 3600e3;

assert.equal(daysTo('2026-12-29', now), 0); assert.equal(daysTo('2027-01-02', now), 4); assert.equal(daysTo('2026-12-28', now), -1);
assert.equal(daysTo('2026-12-30', new Date(2026, 11, 29, 23, 50).getTime()), 1, 'late in the evening tomorrow is still tomorrow');
assert.ok(follows('2027-01-02', now) && follows('2027-01-05', now), 'within a week the spots follow the water');
assert.ok(!follows('2027-01-06', now) && !follows('2026-12-28', now), 'not further out, not once it has passed');
assert.ok(!follows('2026-12-29', now), 'never on the day itself');
ok('days to go, and no spot moves on the day itself');

assert.deepEqual(waveSeconds('Wave Detail: North 3 feet at 9 seconds and east 1 foot at 5 seconds.'), [9, 5]);
assert.deepEqual(waveSeconds('Dominant period 7 to 8 seconds.'), [7, 8]); assert.deepEqual(waveSeconds('Seas 2 feet.'), []);
const nums = [{ seasLo: 2, seasHi: 3, windLo: 5, windHi: 10, periods: [9, 5] }, { seasLo: 4, seasHi: 6, seasOcc: 8, windLo: 15, windHi: 20, gust: 25, periods: [] }];
assert.equal(numbersLine(dayNumbers(nums), 'nws'), 'Seas 2 to 6 ft, at times 8. Waves 5 to 9 seconds apart. Wind 5 to 20 kt, gusts to 25.');
assert.equal(numbersLine(dayNumbers([{ seasLo: 2, seasHi: 2, windLo: 5, windHi: 5, periods: [] }]), 'nws'), 'Seas 2 ft. NWS gives no time between waves for this day. Wind 5 kt.');
assert.match(numbersLine(dayNumbers([{ windLo: 5, windHi: 10, periods: [] }]), 'model'), /^No wave height given/);
assert.equal(numbersLine(dayNumbers([{ bay: 'choppy', seasLo: null, seasHi: 3, windLo: 5, windHi: 10, periods: [] }]), 'nws'), 'Bay waters choppy. Wind 5 to 10 kt.', 'a word for bay water is never turned into feet');
ok('the roughest numbers of the day with the time between waves, and a gap said as a gap');

const zone = { id: 'X', name: 'Test', lat: 30, lon: -81, updated: '2026-12-29T13:00:00-05:00', periods: [{ name: 'Tonight', text: 'East winds 5 knots. Seas 1 foot.' }, { name: 'Wednesday', text: 'East winds 10 to 15 knots. Seas 2 to 4 feet. Wave Detail: East 4 feet at 8 seconds.' }] };
const out = { cycle: '2026-12-29T12:00:00Z', zones: { X: { days: [{ d: '2027-01-08', w: [10, 14], dir: 'E', s: [3, 5], p: 7 }] } } };
const at = (date) => weatherAt({ forecast: { zones: [zone], alerts: [] }, outlook: out, date, lat: 30, lon: -81, now });
assert.equal(numbersLine(dayNumbers(at('2026-12-30').nums), 'nws'), 'Seas 2 to 4 ft. Waves 8 seconds apart. Wind 10 to 15 kt.');
assert.equal(at('2027-01-08').from, 'model'); assert.equal(at('2027-01-08').call, null, 'the model never makes a call'); assert.deepEqual(dayNumbers(at('2027-01-08').nums).period, [7, 7]);
assert.deepEqual([at('2027-01-20').from, at('2027-01-20').nums], [null, []]);
ok('numbers from NWS, then the model, then none');

const was = { at: now - 72 * H, from: 'nws', level: 'go', seas: 3, wind: 10, spots: { wahoo: { sst: 78, score: 85 } }, keep: { wahoo: 'open' } }, T = (x, w = {}) => compareTrip({ ...was, ...w }, { ...was, ...x });
assert.deepEqual(T({}), []);
assert.deepEqual(T({ seas: 4, wind: 14, spots: { wahoo: { sst: 76, score: 80 } } }), [], 'small changes are not news');
assert.deepEqual(T({ level: 'stay' }).map((c) => [c.kind, c.tone, c.short]), [['call', 'bad', 'Stay in now, was Go']]);
assert.equal(T({ level: 'go' }, { level: 'think' })[0].tone, 'good');
assert.match(T({ level: 'think' }, { level: null, from: 'model' })[0].text, /now reaches your day/);
assert.equal(T({ seas: 9 }, { from: 'model', level: 'go' }).length, 0, 'model numbers are never held against forecaster numbers');
assert.match(T({ level: null, from: null, seas: null })[0].text, /get a fresh one/, 'a call that went missing is said');
assert.equal(T({ seas: 6 })[0].tone, 'bad'); assert.equal(T({ seas: 1 })[0].tone, 'good');
assert.deepEqual(['closed', 'check'].map((k) => T({ keep: { wahoo: k } })[0].tone), ['bad', 'bad']);
assert.equal(T({ keep: { wahoo: null } }).length, 0, 'not knowing is not news of a closure');
assert.match(T({ spots: { wahoo: { sst: 74, score: 60 } } })[0].text, /reads 74 °F. It read 78 .* now scores 60, was 85/);
assert.match(T({ spots: { wahoo: { sst: 78, score: 0 } } })[0].text, /Nothing points to wahoo there now/);
assert.equal(T({ spots: { wahoo: { sst: null, score: null } } }).length, 0, 'no reading, nothing to say');
assert.deepEqual(T({ level: 'stay', spots: { wahoo: { sst: 78, score: 95 } }, keep: { wahoo: 'closed' } }).map((c) => c.kind), ['call', 'rule', 'water'], 'the most serious first');
assert.equal(T({ keep: { wahoo: 'closed' } }, { keep: { wahoo: null } })[0].tone, 'bad', 'closed is said when we did not know before');
ok('what counts as a change');
console.log('\nAll planned trip checks passed');

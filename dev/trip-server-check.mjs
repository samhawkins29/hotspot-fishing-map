// Trip reports: what is kept and what is dropped, who can save, delete and read, and that the app and the
// privacy pages agree on whether sharing is on. Runs the real server code.   node dev/trip-server-check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../server/reports/worker.js';
import { cleanTrip, GRID, TRIP_SCHEMA } from '../js/trip-format.js';
import { addCatches } from '../js/tripshare.js';
import { REPORTS_URL } from '../js/reports-url.js';
import { makeEnv } from './d1-stand-in.mjs';

const today = new Date().toISOString().slice(0, 10), A = 'a'.repeat(64), B = 'b'.repeat(64);
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const trip = (n = 1, more = {}) => ({
  schema: TRIP_SCHEMA, id: id(n), date: today, rules: 'abcdef012345', sat: true, consent: 1, angler: 'Samuel', device: 'x',
  places: [{ lat: 30.3456789, lon: -80.9123456, grid: GRID.open, hours: 2, picked: 'app', method: 'bottom', depth_ft: 121.4, notes: 'secret', mark_name: 'My reef',
    fish: [{ id: 'red_snapper', target: true, caught: 0, score: 71 }, { id: 'gag', target: false, caught: 2, score: 'closed' }] }], ...more,
});

// ---- what is kept ----
const c = cleanTrip(trip()), text = JSON.stringify(c);
assert.ok(!/Samuel|secret|My reef|30\.3456|80\.9123/.test(text), 'name, notes, mark and exact spot are dropped');
assert.deepEqual([c.places[0].lat, c.places[0].lon], [30.344, -80.912]);
assert.equal(c.places[0].fish[0].caught, 0, 'a zero stays a zero');
assert.equal(c.places[0].fish[1].score, 'closed');
assert.deepEqual(cleanTrip(c), c, 'cleaning twice changes nothing');
for (const g of Object.values(GRID)) for (let v = 24; v < 31; v += 0.0137) {
  const p = cleanTrip(trip(1, { places: [{ ...trip().places[0], lat: v, grid: g }] })).places[0];
  assert.ok(Math.abs(p.lat - v) <= g / 2 + 1e-3, 'rounded to the nearest step');
}
const place = trip().places[0];
for (const bad of [null, {}, trip(1, { id: 'x' }), trip(1, { date: '2020-01-01' }), trip(1, { places: [] }), trip(1, { consent: 0 }), trip(1, { places: [{ ...place, lat: 45 }] }),
  trip(1, { places: [{ ...place, grid: 0.0001 }] }), trip(1, { places: [{ ...place, hours: null }] }), trip(1, { places: [{ ...place, fish: [{ id: 'Bob Smith!', caught: 1 }] }] })])
  assert.equal(cleanTrip(bad), null);

// ---- catches fill in the report ----
let made = 0;
const fresh = () => ({ date: today, catches: [], spots: [{ lat: null, lon: null, caught: {}, fish: [] }] });
const at = (lat, lon, species_id, count = 1, day = today) => ({ id: `c${++made}`, lat, lon, species_id, count, time_local: `${day} 09:00` });
const logged = [at(30.3, -80.9, 'gag', 2), at(30.301, -80.9, 'gag'), at(30.4, -80.9, 'other:bob_spot'), at(30.3, -80.9, 'gag', 1, '2026-01-01')], d = addCatches(fresh(), logged), s = d.spots;
assert.equal(s.length, 2); assert.equal(s[0].caught.gag, 3); assert.deepEqual(s[1].caught, { other: 1 }, 'typed fish names are not sent');
addCatches(d, [...logged, at(30.3, -80.9, 'gag')]);
assert.equal(s[0].caught.gag, 4, 'a later catch is added, the earlier ones are not counted again');
assert.deepEqual(addCatches(fresh(), logged, new Set(d.catches)).spots[0].caught, {}, 'catches in a sent report are not used twice');
assert.equal(cleanTrip(trip()).places[0].depth_ft, 120, 'depth is rounded');

// ---- the server ----
const env = makeEnv(), ORIGIN = 'https://app.example';
const call = async (path, body, o = {}) => {
  const r = await worker.fetch(new Request(`https://r.example${path}`, { method: o.method || 'POST', headers: { origin: ORIGIN, ...o.headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env);
  return { code: r.status, cors: r.headers.get('access-control-allow-origin'), body: r.status === 204 ? null : await r.json() };
};
const read = (key = 'read-me') => call('/v1/export', undefined, { method: 'GET', headers: { authorization: `Bearer ${key}` } });
const saved = await call('/v1/trips', { key: A, trip: trip() });
assert.deepEqual([saved.code, saved.cors], [200, ORIGIN]);
assert.equal((await call('/v1/trips', { key: A, trip: trip() })).code, 200, 'sent twice on a weak signal');
let all = await read();
assert.equal(all.body.trips.length, 1, '...is kept once');
assert.ok(!JSON.stringify(all.body).includes(A) && !/Samuel|secret/.test(JSON.stringify(all.body)), 'the phone\'s code and extras are not kept');
assert.equal((await call('/v1/trips', { key: B, trip: trip() })).code, 409, 'nobody can overwrite another phone\'s report');
assert.equal((await call('/v1/delete', { key: B, id: id(1) })).body.deleted, 0, '...or delete it');
assert.equal((await call('/v1/delete', { key: B })).body.deleted, 0);
for (const key of ['', 'wrong', 'undefined']) assert.equal((await read(key)).code, 401);
env.READ_KEY = undefined; assert.equal((await read('undefined')).code, 401, 'no key set: nobody reads'); env.READ_KEY = 'read-me';
assert.equal((await call('/v1/trips', { key: A, trip: trip(2) }, { headers: { origin: 'https://evil.example' } })).code, 403);
assert.equal((await call('/v1/trips', 'not json')).code, 400);
assert.equal((await call('/v1/trips', { key: 'short', trip: trip(2) })).code, 400);
assert.equal((await call('/v1/trips', { key: A, trip: {} })).code, 422);
assert.equal((await call('/v1/trips', 'x'.repeat(20000))).code, 400);
assert.equal((await call('/v1/trips', undefined, { method: 'OPTIONS' })).code, 204);
for (let n = 2; n <= 20; n++) assert.equal((await call('/v1/trips', { key: A, trip: trip(n) })).code, 200);
assert.equal((await call('/v1/trips', { key: A, trip: trip(21) })).code, 429, 'one phone, 20 a day');
assert.equal((await call('/v1/trips', { key: B, trip: trip(30) })).code, 200, '...others go on');
assert.equal((await call('/v1/delete', { key: A, id: id(3) })).body.deleted, 1);
assert.equal((await call('/v1/delete', { key: A })).body.deleted, 19);
all = await read();
assert.deepEqual(all.body.trips.map((t) => t.id), [id(30)]);

assert.equal((await call('/v1/trips', { key: A, trip: trip(3) })).code, 410, 'a late copy of a deleted report is refused');
assert.equal((await call('/v1/delete', { key: A, id: id(40) })).body.deleted, 0);
assert.equal((await call('/v1/trips', { key: A, trip: trip(40) })).code, 410, '...also when the delete came first');
assert.equal((await call('/v1/trips', { key: B, trip: trip(40) })).code, 200, 'nobody can block another phone\'s report');
env.LIMIT = { limit: async () => ({ success: false }) }; assert.equal((await call('/v1/trips', { key: B, trip: trip(41) })).code, 429, 'too fast'); delete env.LIMIT;

// ---- the app says what is true ----
const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
for (const p of ['terms.html', 'privacy.html']) assert.ok(file(p).includes('id="trips"') && /AI tools/.test(file(p)), `${p} explains trip reports and AI`);
assert.ok(REPORTS_URL === '' || /^https:\/\/[a-z0-9.-]+$/.test(REPORTS_URL), 'REPORTS_URL is empty or a plain https address with no slash at the end');
assert.ok(!/READ_KEY\s*=\s*["'][^"']/.test(file('server/reports/wrangler.toml')), 'no key in the repo');
console.log(`trip server checks passed (sharing is ${REPORTS_URL ? 'ON' : 'off: no report address yet'})`);

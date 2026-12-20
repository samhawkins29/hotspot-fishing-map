// Catch log export checks: record shape, CSV columns and escaping, GPX disclaimer, merge tool round trip.
// node dev/catchlog-check.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const { newRecord, toCSV, toGPX, toJSON, CSV_COLUMNS, catchLine, SCHEMA } = await import('../js/catchlog.js');

store['hotspot.catch.angler'] = 'Samuel';
const t = new Date('2026-12-20T19:14:00Z');
const a = newRecord({ lon: -80.9123456, lat: 30.3456789, source: 'gps', acc: 8.4, speciesId: 'wahoo', speciesName: 'Wahoo' }, t);
assert.equal(a.schema, SCHEMA);
assert.equal(a.angler, 'Samuel');
assert.equal(a.lat, 30.345679);
assert.equal(a.gps_accuracy_m, 8);
assert.ok(a.lat_dm.includes('N') && a.lon_dm.includes('W'), a.lat_dm + ' ' + a.lon_dm);
assert.ok(a.conditions.moon_phase && Number.isFinite(a.conditions.moon_lit_pct));
a.conditions = { ...a.conditions, depth_ft: 165, sst_f: 74.2, tide_stage: 'rising' };
a.hotspot = { score: 82, region: 'NE', month: 12, fish_on_map: ['wahoo'] };
a.structure = { name: 'Amberjack Hole', type: 'natural_bottom', dist_nm: 0.31 };
a.notes = 'Ballyhoo, "pink" skirt, 7 kts\nsecond line';
a.kept = true;
const b = newRecord({ lon: -81.2, lat: 30.1, source: 'mark', markName: '=SUM(A1)', speciesId: 'other:tripletail', speciesName: 'Tripletail' }, t);
const gone = { schema: SCHEMA, id: 'zzz', deleted: true, time_utc: t.toISOString(), updated_utc: t.toISOString() };

const csv = toCSV([a, b, gone]);
const lines = csv.trim().split('\r\n');
assert.equal(lines[0], CSV_COLUMNS.join(','));
assert.ok(csv.includes('"Ballyhoo, ""pink"" skirt, 7 kts\nsecond line"'), 'notes quoted');
assert.ok(csv.includes('"=SUM(A1)"'), 'formula-looking text quoted');
assert.ok(!csv.includes('zzz'), 'deleted catches left out of CSV');
assert.ok(csv.includes(',kept,'));

const gpx = toGPX([a, b, gone], t);
assert.ok(gpx.includes('Fishing aid only. Not for navigation.'));
assert.equal((gpx.match(/<wpt /g) || []).length, 2);
assert.ok(gpx.includes('&quot;pink&quot;'));
assert.match(catchLine(a), /165 ft · 74.2 °F · hot spot 82\/100 · rising tide/);

// merge tool: two exports, an edit and a delete
const dir = mkdtempSync(join(tmpdir(), 'catches-'));
const a2 = { ...a, notes: 'edited', updated_utc: '2026-12-21T00:00:00Z' };
writeFileSync(join(dir, 'one.json'), toJSON([a, b], { angler: 'Samuel' }));
writeFileSync(join(dir, 'two.json'), toJSON([a2, { schema: SCHEMA, id: b.id, deleted: true, updated_utc: '2026-12-21T00:00:00Z' }]));
const out = join(dir, 'out');
execFileSync('python3', ['-I', 'tools/merge_catches.py', dir, '--out', out], { stdio: 'pipe' });
const merged = JSON.parse(readFileSync(join(out, 'catches.json'), 'utf8')).catches;
assert.equal(merged.length, 1);
assert.equal(merged[0].notes, 'edited');
const mcsv = readFileSync(join(out, 'catches.csv'), 'utf8');
assert.equal(mcsv.split(/\r?\n/)[0], CSV_COLUMNS.join(','), 'Python and JS CSV columns match');
const rep = readFileSync(join(out, 'report.md'), 'utf8');
assert.match(rep, /\| Wahoo \| 1 \| 1 \| 82 \| 100% \| 100% \| 100% \|/);
// CSV export also merges
const d2 = mkdtempSync(join(tmpdir(), 'catches-csv-'));
writeFileSync(join(d2, 'x.csv'), toCSV([a, b]));
execFileSync('python3', ['-I', 'tools/merge_catches.py', d2, '--out', join(d2, 'out')], { stdio: 'pipe' });
assert.equal(JSON.parse(readFileSync(join(d2, 'out', 'catches.json'), 'utf8')).catches.length, 2);
console.log('catch log checks passed');

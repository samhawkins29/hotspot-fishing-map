// Every fish from every Florida port (docs/DAY-PLAN.md, "Every fish"): node dev/every-fish-check.mjs [--month 12] [--ports destin,mayport]
// Runs the real worker's day planner search. A fish that is caught in an area in that month must get a spot, however long the run, or be on the
// short list of fish with no water that scores. No satellite files are read, so only season, depth and structure count. About half a minute.
import { readFileSync } from 'node:fs';
import { compileRules, packStructures, regionOf, localTier, localSeason, SEASON_GATE } from '../js/hotspot-engine.js';
import { INLETS } from '../js/inlets.js';
import { LONG_GROUPS, LONG_RUN, LONG_MIN, coastSide, runParams } from '../js/fishrank-engine.js';

const root = new URL('../', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const month = Number(args.month || 12), ports = args.ports?.split(',') || ['stmarys', 'mayport', 'canaveral', 'evergl', 'keywest', 'marco', 'tampa', 'clearwater', 'apalach', 'destin', 'pensacola'];
let fails = 0, last = null;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
globalThis.postMessage = (m) => { last = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { last = null; globalThis.onmessage({ data: m }); if (last?.type === 'error') throw new Error(last.message); return last; };
const rules = { ...json('data/hotspot-rules.json'), trust: json('data/source-grades.json').trust }, C = compileRules(rules), dh = json('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: packStructures(json('data/structures.json'), json('data/reef-fill.json')), closedAreas: json('data/closed-areas.json'), survey: json('data/reef-survey.json') });
send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });
const at = (id) => { const i = INLETS.find((x) => x.id === id); return i.exit || i; };
const spots = (port, ids, x = {}) => new Map(send({ type: 'dayspots', ids, month, start: at(port), limitNm: Infinity, long: true, ...x }).rows.map((r) => [r.id, r]));

const kb = json('data/tackle.json').species;
ok(rules.species.every((s) => kb[s.id]), `all ${rules.species.length} fish have tackle notes, so all of them are in the planner's list`);
for (const port of ports) {
  const i = at(port), reg = regionOf(C, i.lon, i.lat);
  const here = C.species.filter((sp) => !sp.infoOnly && LONG_GROUPS.has(sp.group) && localTier(C, sp, reg, i.lon, i.lat) && localSeason(C, sp, reg, i.lon, i.lat, month) >= SEASON_GATE);
  const got = spots(port, here.map((s) => s.id)), none = here.filter((s) => !got.get(s.id).spots.length && !got.get(s.id).weak).map((s) => s.id), weak = here.filter((s) => got.get(s.id).weak && !got.get(s.id).spots.length);
  const far = here.map((s) => got.get(s.id)).filter((r) => r.spots[0]?.run > runParams(r.group).maxRun);
  // skipjack and sailfish: no water there scores without a temperature break to go by, and this check has none
  ok(none.every((id) => ['skipjack_tuna', 'sailfish'].includes(id)), `${port}: ${here.length - none.length - weak.length} of ${here.length} offshore and bottom fish around in month ${month} get a spot${none.length ? `; none for ${none.join(', ')}` : ''}${weak.length ? `; only poor water far out for ${weak.map((s) => s.id).join(', ')}` : ''}${far.length ? `; long runs: ${far.map((r) => `${r.id} ${Math.round(r.spots[0].run)} nm`).join(', ')}` : ''}`);
  ok(far.every((r) => r.spots.every((s) => s.run <= LONG_RUN && s.score >= LONG_MIN - 3 && ['keys', coastSide(C.regions[reg].id)].includes(coastSide(s.region)))), `${port}: long runs only to good water on the same coast, within ${LONG_RUN} nm`);
}
// the ask that started it (Samuel, Dec 30, 2026): swordfish out of Destin
const sw = spots('destin', ['swordfish']).get('swordfish');
ok(sw.spots[0]?.score >= 70 && sw.spots[0].run < 70 && sw.spots[0].depth >= 800, `swordfish out of Destin: ${sw.spots[0]?.score} of 100, ${Math.round(sw.spots[0]?.run)} nm, ${Math.round(sw.spots[0]?.depth)} ft`);
const short = spots('tampa', ['swordfish'], { limitNm: 60 }).get('swordfish');
ok(!short.spots.length && short.pastNm > 100, `swordfish out of Tampa Bay with a 60 nm limit: no spot, and how far it is (${Math.round(short.pastNm)} nm)`);
ok(!spots('tampa', ['swordfish'], { long: false }).get('swordfish').spots.length, 'other tools (the trolling route) keep the usual run');
ok(!spots('destin', ['mutton_snapper']).get('mutton_snapper').spots.length, 'a fish hardly ever caught out of Destin gets no far-off spot');
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);

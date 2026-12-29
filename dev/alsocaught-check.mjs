// "Focus on" card check (js/alsocaught.js): what else a trip for one fish can bring. About 50 s.
//
// Run: node dev/alsocaught-check.mjs [--show destin --month 12]   (--show prints the card's words for the best fish from that inlet)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { compileRules, packStructures } from '../js/hotspot-engine.js';
import { orderFish, SIDE_FISH } from '../js/fishrank-engine.js';
import { INLETS } from '../js/inlets.js';
import { suggest, alsoHTML, worthSaying, countsFor, MIN_PCT } from '../js/alsocaught.js';

const root = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const ok = (m) => console.log(`ok   ${m}`);
const json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const d = { also: json('data/also-caught.json'), two: json('data/two-fish.json'), tips: json('data/expert-tips.json'), community: json('data/community-tips.json'), grades: json('data/tip-grades.json') };

// ---- the files ----
const species = new Set(json('data/hotspot-rules.json').species.map((s) => s.id)), grades = json('data/source-grades.json').sources;
let counts = 0;
for (const [r, fish] of Object.entries(d.also.regions)) for (const [id, f] of Object.entries(fish)) for (const c of [f.year, ...f.months].filter(Boolean)) {
  counts++;
  assert.ok(species.has(id) && f.months.length === 12 && c[0] >= 30 && c[0] <= f.year[0], `${r} ${id}`);
  for (const [o, n] of Object.entries(c[1])) assert.ok(d.also.worth.includes(o) && n >= 3 && n <= c[0], `${r} ${id} ${o}`);
}
ok(`${counts} counts, 30 boats or more behind each`);
execFileSync('python3', ['-I', new URL('tools/build_two_fish.py', root).pathname, '--check']);
for (const e of [...d.two.ways, ...d.two.trade]) {
  assert.ok(e.src.length && e.text.length <= 220 && !/[\u2014\u2013\u2192]/.test(e.text) && e.fish.every((f) => species.has(f)), e.text);
  for (const s of e.src) assert.ok(d.two.sources[s] && (s.startsWith('tip:') ? d.grades.tips[s.slice(4)]?.use : grades[s]?.score >= 40), `${s} is graded under C`);
}
ok(`${d.two.ways.length + d.two.trade.length} ways to fish, every one with a source graded C or better`);

// ---- the rules, on made-up fish ----
const R = (id, group = 'offshore_pelagic', season = 0.8) => ({ id, group, season, region: 'PAN' });
const fake = { also: { worth: ['a', 'b', 'c', 'e', 'f', 'g'], regions: { PAN: { a: { year: [100, { a: 20, b: 30, c: 9, e: 40, f: 4 }], months: Array(12).fill(null) } } } } };
const f = suggest(fake, { id: 'a', month: 12, rows: [R('a'), R('b'), R('c', 'reef_bottom'), R('e', 'reef_bottom'), R('f'), R('g', 'offshore_pelagic', 0.1)], trolled: (id) => 'abfg'.includes(id), keep: (r) => (r.id === 'e' ? 'closed' : 'open') });
assert.deepEqual([f.pct, f.same.map((o) => o.id), f.stop.map((o) => o.id), f.shut.map((o) => o.id), f.hardly], [20, ['b'], ['c'], ['e'], ['f']]);
assert.equal(suggest(fake, { id: 'b', month: 12, rows: [R('b')] }), null, 'no counts, no card');
ok('most often caught first, closed fish kept out, out of season left out, rare ones said to be rare, no numbers no card');
assert.equal(countsFor(d.also, 'PAN', 'wahoo', 12).year, true);
assert.equal(countsFor(d.also, 'SE', 'wahoo', 12).year, false);
ok('a thin month uses the whole year and says so');

// ---- every inlet, through the real scores ----
let last = null;
globalThis.postMessage = (m) => { last = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { last = null; globalThis.onmessage({ data: m }); if (last?.type === 'error') throw new Error(last.message); return last; };
const rules = { ...json('data/hotspot-rules.json'), trust: json('data/source-grades.json').trust }, C = compileRules(rules), S = packStructures(json('data/structures.json'), json('data/reef-fill.json'));
const dh = json('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S, closedAreas: json('data/closed-areas.json'), survey: json('data/reef-survey.json') });

send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });
const ids = C.species.filter((s) => !s.infoOnly).map((s) => s.id), name = (id) => rules.species.find((s) => s.id === id).common_name.replace(/\s*\(.*\)$/, '');
const trolled = (id) => ['offshore_pelagic', 'coastal_pelagic'].includes(rules.species.find((s) => s.id === id)?.group), rowsAt = (i, month) => send({ type: 'rank', ids, month, start: i.exit || i }).rows;
const card = (s, month) => alsoHTML(s, d, { name, month, trolls: trolled(s.id), act: () => ({ attr: '', on: false }) });
const words = (h) => h.replace(/<(p|h3|summary|button)[ >]/g, '\n<$1 ').replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ');
if (args.show) {
  const month = Number(args.month) || new Date().getMonth() + 1, rows = rowsAt(INLETS.find((i) => i.id === args.show), month);
  const top5 = orderFish(rows.filter((r) => !SIDE_FISH.has(r.id))).open.slice(0, 5).map((r) => r.id);
  const best = args.fish || top5.find((id) => worthSaying(suggest(d, { id, rows, month, trolled }))) || top5[0];
  console.log(`five best: ${top5.join(', ')}`);
  console.log(words(card(suggest(d, { id: best, rows, month, trolled }), month)) || `nothing to add for ${best}`);
  process.exit(0);
}
const tally = {};
for (const i of INLETS) for (const month of [2, 7, 12]) {
  const rows = rowsAt(i, month), top = orderFish(rows.filter((r) => !SIDE_FISH.has(r.id))).open.slice(0, 10);
  const t = (tally[top[0].region] ||= [0, 0]);
  t[1]++; t[0] += top.slice(0, 5).some((r) => worthSaying(suggest(d, { id: r.id, rows, month, trolled })));
  top.forEach((r) => {
    const s = suggest(d, { id: r.id, rows, month, trolled });
    if (!s) return;
    for (const o of [...s.same, ...s.stop]) assert.ok((o.said || o.pct >= MIN_PCT) && o.id !== r.id && rows.some((x) => x.id === o.id && x.season >= 0.4), `${i.id} ${month} ${r.id} ${o.id}`);
    assert.ok(!/undefined|NaN|null/.test(card(s, month)), `${i.id} ${month} ${r.id}`);
  });
}
ok(`all ${INLETS.length} inlets in Feb, Jul and Dec: only fish in reach, in season and really caught. A card among the five best: ${Object.entries(tally).map(([r, [a, b]]) => `${r} ${a}/${b}`).join(', ')}`);

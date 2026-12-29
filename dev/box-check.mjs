// "Your box" in Plan my trip (js/box-limits.js, js/yourbox.js): node dev/box-check.mjs
// Every limit line FWC and NOAA give today is either read right or left out, and the adding up never comes out over a limit.
//   node dev/box-check.mjs --unread [old rules file]   lists the fish it can't add up, for the daily rules job (only new ones with a file)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const realFetch = globalThis.fetch;
globalThis.fetch = async () => ({ ok: false });
const L = await import('../js/box-limits.js'), F = await import('../js/fishrules.js'), Y = await import('../js/yourbox.js');
const { keepOnDate } = await import('../js/closed-seasons.js');
const { SIDE_FISH, watersOf } = await import('../js/fishrank-engine.js');
globalThis.fetch = realFetch;
const data = JSON.parse(readFileSync(new URL('../data/fish-rules.json', import.meta.url)));
// sharks, bait, billfish and catch-and-release fish are never in a box; bluefin limits change in season; the last two have rules by zone
const LEFT_OUT = new Set([...SIDE_FISH, 'sailfish', 'blue_marlin', 'white_marlin', 'shortfin_mako', 'bluefin_tuna', 'goliath_grouper', 'tarpon', 'bonefish', 'permit',
  // rules and guide only, no hot spots, so Your box never offers them
  'warsaw_grouper', 'speckled_hind']);
const unread = (d) => Object.values(d.species).filter((s) => !LEFT_OUT.has(s.id)).flatMap((s) => [...s.places.flatMap((p) => p.bag || []), s.hms?.bag].filter((x) => x && !L.readLine(x)).map((x) => `${s.id}: "${x}"`));

if (process.argv[2] === '--unread') {
  const old = process.argv[3] ? new Set(unread(JSON.parse(readFileSync(process.argv[3], 'utf8')))) : new Set();
  const now = unread(data).filter((x) => !old.has(x));
  if (now.length) console.log(['', '## Bag limits "Your box" can\'t add up', 'Plan my trip leaves these fish out of the total until js/box-limits.js knows the new words.', '', ...now.map((x) => `- ${x}`), ''].join('\n'));
  process.exit(0);
}
const ok = (m) => console.log('ok  ', m);
const left = unread(data);
assert.deepEqual(left, [], 'bag limits we can not read');
ok('every bag limit of every fish we would put in a box can be read');

// today, so nothing is stale: the age has its own test below
const day = new Date(), isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fresh = (at = isoOf(day)) => { const d = JSON.parse(JSON.stringify(data)); d.checked_date = at; for (const s of Object.values(d.species)) s.checked = at; return d; };
F.setFishRules(fresh());

// ---- the words, against made-up numbers so a change at FWC never breaks this ----
const rule = (t) => L.readLine(t)?.rule;
assert.deepEqual(rule('7 per person or 40 per vessel, whichever is less'), { per: 7, boat: 40, more: false });
assert.deepEqual(rule('2 fish per person or 10 per vessel, whichever is greater.'), { per: 2, boat: 10, more: true });
assert.deepEqual(rule('3 per person (included in the 9 per harvester per day state snapper aggregate bag limit)'), { per: 3, groups: [{ id: 'snapper', per: 9 }] });
assert.deepEqual(rule('5 per person (not included in the 10 snapper aggregate bag limit)'), { per: 5, groups: [] });
assert.deepEqual(L.readLine('Federal: 10/person within 20 reef fish aggregate'), { scope: 'federal', rule: { per: 10, groups: [{ id: 'reef', per: 20 }] } });
for (const odd of ['5 per person except on Sundays', '5 per person within the 10 mystery aggregate', '5 per person, 1 over 30"', 'Closed until further notice', '5 per person or 9', 'up to you']) assert.equal(L.readLine(odd), null, `"${odd}" must not be read`);
ok('words it knows are read whole; anything extra leaves the fish out');

// ---- adding up ----
const sn = (id, per, g = 10) => ({ id, rules: [{ per, groups: [{ id: 'snapper', per: g }] }] });
let b = L.crewBox([sn('a', 5), sn('b', 10)], 3);
assert.equal(b.total, 30); assert.deepEqual(b.fish.map((f) => f.takes), [15, 15]);
b = L.crewBox([{ id: 'x', rules: [{ per: 2, boat: 10, more: true }] }], 3); assert.equal(b.total, 10);
b = L.crewBox([{ id: 'x', rules: [{ per: 2, boat: 10, more: true }] }], 6); assert.equal(b.total, 12);
b = L.crewBox([{ id: 'x', rules: [{ per: 5, boat: 30, more: false }] }], 8); assert.equal(b.total, 30);
b = L.crewBox([{ id: 'x', rules: [{ per: 1 }, { boat: 2 }] }, { id: 'y', unread: 'why' }], 4); assert.equal(b.total, 2); assert.deepEqual(b.uncounted, ['y']);
b = L.crewBox([{ id: 'x', rules: [{ weight: true }] }], 4); assert.equal(b.total, 0); assert.ok(b.fish[0].unread);
assert.deepEqual(L.addsToBox([sn('a', 10), sn('b', 5), { id: 'c', rules: [{ per: 1 }] }], 2).map((x) => x.id), ['a', 'c'], 'a fish that shares a used-up limit adds nothing');
ok('person, boat and shared limits');

// Same answer as trying every split, for shared limits inside each other
for (let t = 0; t < 300; t++) {
  const rnd = (n) => Math.floor(Math.random() * n), crew = 1 + rnd(3), g = [1 + rnd(4), 1 + rnd(3)];
  const fish = [0, 1, 2].map((i) => ({ id: `f${i}`, rules: [{ per: 1 + rnd(3), boat: rnd(2) ? 1 + rnd(5) : null, groups: i < 2 ? [{ id: 'out', per: g[0] }, ...(i ? [{ id: 'in', per: g[1] }] : [])] : [] }] }));
  const cap = (i) => Math.min(fish[i].rules[0].per * crew, fish[i].rules[0].boat ?? 99);
  let best = 0;
  for (let x = 0; x <= cap(0); x++) for (let y = 0; y <= Math.min(cap(1), g[1] * crew); y++) if (x + y <= g[0] * crew) best = Math.max(best, x + y + cap(2));
  assert.equal(L.crewBox(fish, crew).total, best);
}
ok('300 made-up crews: the total is the best legal split, never more');

// ---- real rules at real spots ----
const at = { ne: { region: 'NE', lon: -80.9, lat: 30.3, shore: 30 }, neState: { region: 'NE', lon: -81.38, lat: 30.3, shore: 0.5 }, pan: { region: 'PAN', lon: -86.5, lat: 29.9, shore: 25 } };
const rules = (id, s) => Y.rulesAt(id, s, isoOf(day));
const max = (id, s, crew = 4) => L.crewBox([rules(id, s)], crew).fish[0];
const fed = data.federal_bag;
assert.equal(max('scamp', at.ne).max, 4 * fed.atlantic.find((g) => g.id === 'scamp').per, 'scamp in federal water goes by the federal limit');
assert.ok(max('scamp', at.ne).max < max('scamp', at.neState).max, 'the federal limit does not count in state water');
assert.ok(max('gray_snapper', at.ne).max <= max('gray_snapper', at.neState).max, 'never more offshore than the state lets you bring in');
assert.ok(max('white_grunt', at.pan).unread, 'a limit in pounds is not turned into fish');
const gulf = L.crewBox(['vermilion_snapper', 'lane_snapper', 'gray_triggerfish'].map((id) => rules(id, at.pan)), 2);
assert.equal(gulf.total, 2 * fed.gulf[0].per, 'Gulf reef fish share one federal limit');
for (const c of ['atlantic', 'gulf']) for (const g of fed[c]) { assert.ok(g.url.startsWith('https://') && g.per > 0); for (const id of g.fish) assert.ok(data.species[id], id); }
ok('federal shared limits: only offshore, and only ever lower');

// ---- what a second reader found (Dec 29) ----
const gulfKeys = { region: 'KEYS', lon: -81.9, lat: 24.95, shore: 20 }, winter = '2026-12-30', hog = (iso, crew) => L.crewBox([Y.rulesAt('hogfish', gulfKeys, iso)], crew).fish[0].max;
assert.equal(keepOnDate('hogfish', { region: 'SW', lon: -81.9, lat: 24.95 }, false, winter).state, 'closed', 'hogfish south of 25 09 N goes by the Atlantic season on the Gulf side too');
assert.notEqual(keepOnDate('hogfish', { region: 'SW', lon: -82.8, lat: 26.5 }, false, winter).state, 'closed', 'and north of it by the Gulf one');
assert.equal(hog('2027-06-01', 4), 4, 'one each there');
for (const [x, y, s] of [['southern_flounder', 'gulf_flounder', at.neState]]) assert.equal(L.crewBox([rules(x, s), rules(y, s)], 2).total, max(x, s, 2).max, `${x} and ${y} share one limit`);
for (const id of ['golden_tilefish', 'almaco_jack']) assert.ok(max(id, at.pan).unread, `${id}: a limit in pounds is never swapped for the shared one`);
const near = { region: 'PAN', lon: -86.5, lat: 30.35, shore: 2 }, two = (spots) => Y.yourBox(['lane_snapper', 'vermilion_snapper'].map((id, i) => ({ id, spot: spots[i], keep: { state: 'open' } })), 1, isoOf(day)).total;
assert.equal(two([near, at.pan]), 20, 'fish from state water count once the boat goes on to federal water'); assert.equal(two([near, near]), 30);
assert.equal(watersOf({ region: 'KEYS', lon: -81.6, lat: 25, shore: 8.5 }).region, 'KEYS', 'near the Gulf line off Monroe County: the Keys rules');
ok('Keys hogfish, flounder, limits in pounds, a trip in both waters');

// ---- old or missing rules never add up ----
F.setFishRules(fresh(isoOf(new Date(+day - 6 * 864e5)))); assert.ok(rules('vermilion_snapper', at.ne).unread, 'six days old');
{ const d = fresh(); d.species.vermilion_snapper.checked = '2026-01-01'; F.setFishRules(d); assert.ok(rules('vermilion_snapper', at.ne).unread, 'this one fish is old'); }
{ const d = fresh(); delete d.federal_bag; F.setFishRules(d); assert.ok(rules('vermilion_snapper', at.ne).unread && !rules('vermilion_snapper', at.neState).unread, 'no federal limits saved'); }
{ const d = fresh(); d.species.vermilion_snapper.places.forEach((p) => { p.season = ['Open when the moon is right']; p.status_state = 'unknown'; }); F.setFishRules(d); assert.ok(rules('vermilion_snapper', at.ne).unread, 'a season nobody could read'); }
F.setFishRules(null); assert.ok(rules('vermilion_snapper', at.ne).unread, 'no file');
F.setFishRules(fresh());
ok('stale, missing or unread rules: left out, with the reason');

// ---- closed and special fish ----
const box = Y.yourBox([{ id: 'vermilion_snapper', spot: at.ne, keep: { state: 'open' } }, { id: 'red_grouper', spot: at.ne, keep: { state: 'closed' } }, { id: 'red_snapper', spot: at.ne, keep: { state: 'check', text: 'x', terms: { links: [{ label: 'Declare', url: 'https://x' }] } } },
  { id: 'cobia', spot: at.ne, keep: { state: null, text: 'unknown' } }, { id: 'wahoo', spot: null, keep: null }], 2, isoOf(day));
assert.deepEqual(box.rows.map((r) => r.kind), ['open', 'closed', 'first', 'check', 'check']);
assert.equal(box.total, box.rows[0].max, 'only fish that are open count'); assert.equal(box.more, box.rows[2].max, 'a declared trip counts apart');
assert.equal(Y.boxLine(box.rows[1], 2), '', 'no number beside a closed fish');
const html = Y.boxHTML(box, { name: (x) => x, open: true });
assert.ok(/Let it go/.test(html) && /MyFWC\.com before you keep/.test(html) && /not what to expect/.test(html));
ok('closed fish never count, a fish you must declare is apart, and it always says to check with FWC');

// Gulf red snapper: private boats by FWC's season, and only then
const gs = { region: 'PAN', lon: at.pan.lon, lat: at.pan.lat }, d2 = fresh(), p = d2.species.red_snapper.places.find((x) => x.coasts.includes('gulf'));
Object.assign(p, { status_state: 'open', status_federal: 'open', ahead: [{ from: '2099-01-01', state: 'unset', federal: 'unset' }] }); F.setFishRules(d2);
assert.equal(keepOnDate('red_snapper', gs, false, isoOf(day)).state, 'open');
Object.assign(p, { status_state: 'closed', status_federal: 'closed' }); assert.equal(keepOnDate('red_snapper', gs, false, isoOf(day)).state, 'closed');
Object.assign(p, { status_state: 'open', status_federal: 'unknown' }); assert.equal(keepOnDate('red_snapper', gs, false, isoOf(day)).state, 'check');
F.setFishRules(fresh());
ok('Gulf red snapper goes by the private boat season');

// ---- what people want ----
const W = JSON.parse(readFileSync(new URL('../data/most-wanted.json', import.meta.url)));
for (const [r, fish] of Object.entries(W.regions)) for (const [id, f] of Object.entries(fish)) assert.ok(data.species[id] && f.boats >= 30 && f.kept >= 0 && f.kept <= 100 && f.avg >= 0, `${r} ${id}`);
Y.setWanted({ regions: { NE: { vermilion_snapper: { boats: 100, kept: 50, avg: 9 }, black_sea_bass: { boats: 300, kept: 40, avg: 2 }, cobia: { boats: 4, kept: 50, avg: 20 }, wahoo: { boats: 200, kept: 1, avg: 0 }, sheepshead: { boats: 150, kept: 30, avg: 3 } } } });
const row = (id, score = 80) => ({ id, score, ...at.ne });
assert.deepEqual(Y.pickBox([row('vermilion_snapper'), row('black_sea_bass'), row('cobia'), row('wahoo'), row('sheepshead', 40)], 2, isoOf(day)), ['black_sea_bass', 'vermilion_snapper'],
  'most wanted first, then by how many come home; not a rare catch, one that goes back, or poor water');
ok('picks: most wanted first, then what fills a box');

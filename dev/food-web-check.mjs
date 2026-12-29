// Checks data/food-web.json (what each fish eats, where and when that food is around) and the look-ups in js/foodweb.js.
// Run: node dev/food-web-check.mjs
import { readFileSync } from 'node:fs';
import { preyLevel, foodNow, baitsNow, schoolsNow, sourcesOf } from '../js/foodweb.js';

const J = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const web = J('data/food-web.json'), rules = J('data/hotspot-rules.json');
const REGIONS = rules.regions.map((r) => r.id), ids = new Set(rules.species.map((s) => s.id));
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('BAD', msg); } };

for (const [id, p] of Object.entries(web.prey)) {
  check(p.name && p.where && p.group && (p.bait || !p.around), `${id}: needs name, where, group, and bait when its months are known`);
  check(['measured', 'paper', 'estimate'].includes(p.basis), `${id}: basis`);
  if (p.of) { check(p.of.every((k) => web.prey[k]?.around) && !p.around, `${id}: a family needs known kinds and no months of its own`); continue; }
  if (!p.around) { check(/left blank/.test(p.note || '') && !p.depth_ft, `${id}: no months, so its note has to say so`); continue; }
  for (const r of REGIONS) check(/^[0-3]{12}$/.test(p.around[r] || ''), `${id}: ${r} needs 12 month levels 0-3`);
  for (let m = 1; m <= 12; m++) check(p.depth_ft.some((b) => !b.months || b.months.includes(m)), `${id}: no depth for month ${m}`);
  for (const b of p.depth_ft) check(b.ft[0] < b.ft[1], `${id}: depth band`);
}
const eaten = new Set();
for (const [id, f] of Object.entries(web.fish)) {
  check(ids.has(id), `${id}: not a fish in the hot spot rules`);
  check(f.eats.length && (f.eats.some((e) => e.amount === 'main') || /no amounts/i.test(f.diet_basis)), `${id}: no main food`);
  for (const e of f.eats) { eaten.add(e.prey); check(web.prey[e.prey], `${id}: unknown food ${e.prey}`); check(['main', 'some', 'little'].includes(e.amount), `${id}: amount ${e.amount}`); }
  // null = no source says: the card then says "not known" or leaves the line out
  check(['stays', 'moves', 'follows', null].includes(f.moves), `${id}: moves`);
  check(f.diet && f.diet_basis && [f.follows_food, f.finds_its_rock].every((t) => t === null || t), `${id}: missing text`);
  check(sourcesOf(web, id).length === f.src.length && f.src.length > 0, `${id}: sources`);
  // fish whose foods all have months always have something to eat somewhere they are scored
  if (f.moves !== 'follows' && f.eats.every((e) => web.prey[e.prey].around)) for (let m = 1; m <= 12; m++) check(REGIONS.every((r) => foodNow(web, id, r, m).length), `${id}: nothing to eat in month ${m}`);
}
for (const id of Object.keys(web.prey)) check(eaten.has(id), `${id}: nothing eats it`);
for (const [id, s] of Object.entries(web.sources)) check(s.title && (!s.url || /^https:/.test(s.url)), `source ${id}`);
const used = new Set([...Object.values(web.prey), ...Object.values(web.fish)].flatMap((x) => x.src));
for (const k of used) check(web.sources[k], `unknown source ${k}`);
for (const k of Object.keys(web.sources)) check(used.has(k), `source ${k} is not used`);
// every fish in the app has an entry, or is listed here as one with no diet study we could read
const NO_DIET = ['yellowedge_grouper', 'blackfin_snapper', 'jolthead_porgy', 'cero'];
for (const id of ids) check(!!web.fish[id] !== NO_DIET.includes(id), `${id}: needs a food web entry, or a line in NO_DIET`);
// the fish Samuel asked for first
for (const id of ['red_snapper', 'vermilion_snapper', 'gray_triggerfish', 'gag', 'red_grouper', 'black_grouper', 'scamp', 'snowy_grouper']) check(web.fish[id], `${id} is missing`);
// size, bag and season limits only ever come from data/fish-rules.json
check(!/bag limit|size limit|minimum size|\bper person\b|closed season/i.test(JSON.stringify(web)), 'typed fishing limits');

// known seasons and places
const at = (p, r, m, d) => preyLevel(web.prey[p], r, m, d);
check(at('round_scad', 'NE', 7, 80) > 0 && at('round_scad', 'NE', 2, 50) === 0 && at('round_scad', 'NE', 2, 180) > 0, 'cigar minnows pull off the inner shelf in winter');
check(at('ballyhoo', 'KEYS', 12, 40) === 3 && at('ballyhoo', 'KEYS', 6, 40) < 3, 'Keys ballyhoo peak in winter');
check(at('menhaden', 'NE', 7, 30) > 0 && at('menhaden', 'NE', 7, 150) === 0, 'pogies are a beach bait');
check(schoolsNow(web, 'NE', 8, 90).some((p) => /cigar/.test(p.name)), 'cigar minnows on a 90 ft reef off Jacksonville in August');
check(baitsNow(web, 'red_snapper', 'NE', 6, 100).length === 2, 'two baits for red snapper');

check(at('mullet', 'NE', 9, 10) === 3 && at('mullet', 'NE', 1, 10) === 2, 'mullet peak in September around Jacksonville and stay all winter');
check(foodNow(web, 'king_mackerel', 'NE', 8, 60).some((f) => f.id === 'sardine_herring_mix' && f.baits.length), 'a family of baits takes its months and bait from its kinds');
check(baitsNow(web, 'king_mackerel', 'NE', 7, 40, 9).some((b) => /pog/i.test(b)), 'pogies for kingfish on the beach in July');
check(!baitsNow(web, 'bluefin_tuna', 'NE', 1, 330).length, 'no bait from a food it hardly eats');
check(!baitsNow(web, 'lionfish', 'KEYS', 6, 60).length, 'no hook bait for lionfish');
check(!foodNow(web, 'red_drum', 'NE', 10, 5).some((f) => f.id === 'sand_dollars'), 'a food nobody counted by month is never shown as around now');

console.log(`${Object.keys(web.fish).length} fish, ${Object.keys(web.prey).length} foods, ${Object.keys(web.sources).length} sources`);
for (const [id, r, m, d] of [['red_snapper', 'NE', 1, 90], ['red_snapper', 'NE', 7, 90], ['red_snapper', 'NE', 7, 210], ['gag', 'ECF', 12, 100], ['yellowtail_snapper', 'KEYS', 1, 60], ['gray_triggerfish', 'PAN', 6, 100], ['scamp', 'NE', 7, 200]]) console.log(`  ${id} ${r} month ${m} ${d} ft: ${baitsNow(web, id, r, m, d, 3).join('; ')}`);
console.log(bad ? `${bad} problem(s)` : 'Food web OK');
process.exit(bad ? 1 : 0);

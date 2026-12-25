// Checks the tackle knowledge base (data/tackle.json) and the trip prep engine.
//   node dev/tackle-check.mjs
// - every fish in data/hotspot-rules.json has a tackle entry, and no extras
// - every rig, setup, profile and source a fish names exists; every source has a type
// - no size/bag/season limits typed into tackle text (they come only from data/fish-rules.json)
// - circle-hook wording for sharks and reef fish; descending device for reef fish
// - a sample rundown for every fish in every region builds, with rods, rigs and release gear
import { readFileSync } from 'node:fs';
import { buildRundown, seasonWord, resolveFish, fishForKind, tipsFor, anglerTipsFor, rigBookFor, pickSize, gradedRig, MAX_FISH } from '../js/tripprep-engine.js';
import { rigArtHTML } from '../js/rig-art.js';

const kb = JSON.parse(readFileSync(new URL('../data/tackle.json', import.meta.url)));
const rules = JSON.parse(readFileSync(new URL('../data/hotspot-rules.json', import.meta.url)));
let fails = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };

const ruleIds = rules.species.map((s) => s.id);
for (const id of ruleIds) if (!kb.species[id]) fail(`no tackle entry for ${id}`);
for (const id of Object.keys(kb.species)) if (!ruleIds.includes(id)) fail(`tackle entry for unknown fish ${id}`);

const src = new Set(kb.sources.map((s) => s.id));
for (const s of kb.sources) if (!s.type || !s.title) fail(`source ${s.id} missing type/title`);
// every outside source is rated (docs/SOURCE-RATINGS.md)
const grades = JSON.parse(readFileSync(new URL('../data/source-grades.json', import.meta.url))).sources;
for (const s of kb.sources) if (s.type !== 'project' && !grades[s.id]) fail(`source ${s.id} has no grade: add it to data/source-reviews.json and run tools/grade_sources.py`);
{
  const g = { source_grades: { good: { grade: 'C', score: 55 }, poor: { grade: 'D', score: 30 } }, sources: [{ id: 'good' }, { id: 'poor' }, { id: 'own' }] };
  const weak = (sources, basis = 'sourced') => gradedRig(g, { basis, sources }).weak;
  if (!weak(['poor']) || weak(['poor', 'good']) || weak(['poor', 'own']) || weak(['poor'], 'estimate')) fail('gradedRig: a rig is weak only when every source is graded under C');
}
const checkRefs = (where, o) => {
  for (const r of o.rigs || []) if (!kb.rigs[r]) fail(`${where}: unknown rig ${r}`);
  for (const s of o.setups || []) if (!kb.setups[s]) fail(`${where}: unknown setup ${s}`);
  for (const s of o.sources || []) if (!src.has(s)) fail(`${where}: unknown source ${s}`);
  if (o.basis && !['sourced', 'estimate'].includes(o.basis)) fail(`${where}: bad basis ${o.basis}`);
};
for (const [k, v] of Object.entries(kb.species)) { checkRefs(`fish ${k}`, v); if (v.profile && !kb.profiles[v.profile]) fail(`fish ${k}: unknown profile ${v.profile}`); }
for (const [k, v] of Object.entries(kb.profiles)) checkRefs(`profile ${k}`, v);
for (const [k, v] of Object.entries(kb.rigs)) { checkRefs(`rig ${k}`, v); if (!v.parts?.length || !v.steps?.length) fail(`rig ${k}: needs parts and steps`); if (!(v.sources || []).length) fail(`rig ${k}: no source`); }
// Rig sizes: matched hook, leader, line and weight per size; fish and sources must exist
for (const [k, v] of Object.entries(kb.rigs)) {
  if (!v.sizes) continue;
  const ids = new Set();
  for (const s of v.sizes) {
    if (!s.id || !s.label || !s.parts?.length) fail(`rig ${k}: size needs id, label and parts`);
    if (ids.has(s.id)) fail(`rig ${k}: duplicate size ${s.id}`);
    ids.add(s.id);
    for (const f of s.fish || []) if (!ruleIds.includes(f)) fail(`rig ${k} size ${s.id}: unknown fish ${f}`);
    checkRefs(`rig ${k} size ${s.id}`, s);
    if (!(s.sources || []).length) fail(`rig ${k} size ${s.id}: no source`);
  }
  if (v.default_size && !ids.has(v.default_size)) fail(`rig ${k}: default_size ${v.default_size} is not a size`);
}
// Look-alike fish (kingfish and wahoo): a full table, and every rig named for one or both says who it is for
for (const c of kb.compare || []) {
  checkRefs(`compare ${c.id}`, { sources: c.sources });
  if (!c.title || !c.short || !c.both || !c.sources?.length) fail(`compare ${c.id}: needs title, short, both, sources`);
  for (const f of c.fish) {
    if (!ruleIds.includes(f) || !c.cols[f]) fail(`compare ${c.id}: bad fish ${f}`);
    for (const r of c.rows) if (!r.what || !r[f]) fail(`compare ${c.id}: row "${r.what}" has no ${f}`);
    for (const r of kb.species[f].rigs) if (r !== 'sabiki' && !c.rigs[`tackle:${r}`]) fail(`compare ${c.id}: ${f} rig ${r} doesn't say who it is for`);
  }
  const bookIds = JSON.parse(readFileSync(new URL('../data/rigbook.json', import.meta.url))).rigs;
  for (const [k, w] of Object.entries(c.rigs)) {
    const [kind, rid] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    if (kind === 'tackle' ? !kb.rigs[rid] : !bookIds.some((b) => b.id === rid)) fail(`compare ${c.id}: no such rig ${k}`);
    if (!w.tag || !w.note || !w.for?.length || w.for.some((f) => !c.fish.includes(f))) fail(`compare ${c.id}: ${k} needs for, tag, note`);
  }
  for (const b of bookIds) if (b.species.every((s) => c.fish.includes(s)) && !c.rigs[`book:${b.id}`]) fail(`compare ${c.id}: Rig Book rig ${b.id} doesn't say who it is for`);
}
const chickenRig = { id: 'chicken', ...kb.rigs.chicken };
if (pickSize(chickenRig, 'black_sea_bass')?.id !== 'light') fail('sea bass should get the light chicken rig');
if (pickSize(chickenRig, 'red_snapper')?.id !== 'standard') fail('chicken rig default should be standard');
if (pickSize(chickenRig, 'black_sea_bass', { 'black_sea_bass:chicken': 'heavy' })?.id !== 'heavy') fail('picked size should win');
const sized = buildRundown(kb, rules, { date: '2026-12-21', region: 'NE', fish: ['black_sea_bass', 'red_snapper'], sizes: { 'red_snapper:knocker_heavy': 'finesse' } });
if (!sized.fish[0].rigs.find((r) => r.id === 'chicken')?.parts.some((x) => /1\/0-2\/0/.test(x))) fail('sea bass chicken rig should show 1/0-2/0 hooks');
if (sized.fish[1].rigs.find((r) => r.id === 'knocker_heavy')?.size !== 'finesse') fail('picked knocker size not used');
console.log(`rig sizes: ${Object.values(kb.rigs).filter((r) => r.sizes).length} rigs with ${Object.values(kb.rigs).reduce((a, r) => a + (r.sizes?.length || 0), 0)} sizes`);

for (const [k, v] of Object.entries(kb.setups)) { checkRefs(`setup ${k}`, v); for (const f of ['rod', 'reel', 'line', 'leader']) if (!v[f]) fail(`setup ${k}: missing ${f}`); }

// No legal limits typed into tackle text (inches, bag counts, season dates)
const LIMIT = /\b\d+\s*(?:-|to)?\s*\d*\s*(?:inch|inches|in\.)\s*(?:fork|total|minimum)|\bbag limit\b|\bper person\b|\bper vessel\b|\bper boat\b/i;
const walk = (o, path) => {
  if (typeof o === 'string') { if (LIMIT.test(o)) fail(`limit-like text at ${path}: ${o.slice(0, 90)}`); return; }
  if (Array.isArray(o)) o.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
};
walk({ species: kb.species, profiles: kb.profiles, rigs: kb.rigs, setups: kb.setups, release: kb.release, gear_rules: kb.gear_rules, night_before: kb.night_before }, 'tackle');

// Shark and reef safety wording
if (!/non-offset, non-stainless circle/i.test(kb.gear_rules.shark)) fail('shark gear rule must say non-offset, non-stainless circle hooks');
if (!/descending device/i.test(kb.gear_rules.reef.atlantic) || !/descending device/i.test(kb.gear_rules.reef.gulf)) fail('reef gear rules must mention the descending device');
if (!/circle hook/i.test(kb.gear_rules.reef.keys || '') || !/descending device/i.test(kb.gear_rules.reef.keys)) fail('Keys reef gear rule must cover both coasts: circle hook and descending device');
if (buildRundown(kb, rules, { date: '2027-01-10', region: 'KEYS', fish: ['hogfish'] }).fish[0].gearRule !== kb.gear_rules.reef.keys) fail('Keys fish must show the Keys gear rule, not one coast');
// A baited jig head for reef fish needs a circle hook in the Gulf and north of 28 N, and the season words must match the map's
for (const [id, r] of Object.entries(kb.rigs)) if (/jig head/i.test(r.parts?.join(' ')) && (r.sources || []).includes('fwc_gear') && !/circle hook/i.test([...r.parts, ...r.steps].join(' '))) fail(`rig ${id}: baited jig head without a circle hook`);
for (const [v, key] of [[1, 'peak'], [0.6, 'fair'], [0.5, 'slow'], [0.3, 'off']]) if (seasonWord(v).key !== key) fail(`season ${v} should be ${key}, as on the map`);
if (!kb.release.reef_bottom.some((x) => /descending device/i.test(x))) fail('reef release gear must include a descending device');

// Every fish, every region: a rundown builds
const regions = rules.regions.map((r) => r.id);
let built = 0;
for (const id of ruleIds) {
  const t = resolveFish(kb, id);
  if (id !== 'striped_mullet' && (!t.setups.length || !t.rigs.length)) fail(`${id}: no setups or rigs after profile merge`);
  if (!t.focus.length) fail(`${id}: nothing to focus on`);
  for (const region of regions) {
    const r = buildRundown(kb, rules, { date: '2026-12-21', region, fish: [id] });
    if (r.fish.length !== 1) { fail(`${id} ${region}: rundown did not build`); continue; }
    const f = r.fish[0];
    if (!f.release.length) fail(`${id}: no release gear`);
    if (f.group === 'reef_bottom' && !f.gearRule) fail(`${id}: reef fish without the gear rule`);
    built++;
  }
}

// Picker: kinds sort by season; MAX_FISH respected
const off = fishForKind(kb, rules, 'offshore', 'NE', 12);
if (!off.length || off.some((s, i) => i && s.season > off[i - 1].season)) fail('offshore fish list not sorted by season');
const big = buildRundown(kb, rules, { date: '2026-12-21', region: 'NE', fish: ruleIds.slice(0, 9) });
if (big.fish.length !== MAX_FISH) fail(`rundown should cap at ${MAX_FISH} fish`);

// Captain tips filter (data/expert-tips.json rules): hide conflicts/retired, pending experts, other regions/months
const fakeTips = {
  experts: [{ id: 'a', name: 'Capt. A' }, { id: 'p', name: 'Capt. P', owner_review_status: 'pending' }],
  sources: [{ id: 's', url: 'https://example.org' }],
  tips: [
    { id: 't1', expert_id: 'a', source_ids: ['s'], species: ['wahoo'], regions: ['NE'], months: [12], category: 'rig', claim: 'ok', review: { status: 'unchecked' } },
    { id: 't2', expert_id: 'a', species: ['wahoo'], regions: [], months: [], category: 'timing', claim: 'ok general', review: { status: 'agrees' } },
    { id: 't3', expert_id: 'a', species: ['wahoo'], regions: [], months: [], category: 'rig', claim: 'bad', review: { status: 'conflicts' } },
    { id: 't4', expert_id: 'p', species: ['wahoo'], regions: [], months: [], category: 'rig', claim: 'pending', review: { status: 'agrees' } },
    { id: 't5', expert_id: 'a', species: ['wahoo'], regions: ['KEYS'], months: [], category: 'rig', claim: 'keys', review: { status: 'agrees' } },
    { id: 't6', expert_id: 'a', species: ['wahoo'], regions: [], months: [6], category: 'rig', claim: 'june', review: { status: 'agrees' } },
  ],
};
const tf = tipsFor(fakeTips, 'wahoo', 'NE', 12).map((t) => t.claim);
if (tf.join('|') !== 'ok|ok general') fail(`captain tips filter wrong: ${tf.join('|')}`);
// zero trust for captains: with grades loaded, only use=true tips show
const tg = tipsFor(fakeTips, 'wahoo', 'NE', 12, 4, { tips: { t1: { use: false, score: 10, grade: 'F' }, t2: { use: true, score: 45, grade: 'C' } } }).map((t) => t.claim);
if (tg.join('|') !== 'ok general') fail(`graded captain tips filter wrong: ${tg.join('|')}`);
try {
  const real = JSON.parse(readFileSync(new URL('../data/expert-tips.json', import.meta.url)));
  const n = ruleIds.reduce((a, id) => a + tipsFor(real, id, 'NE', 12).length, 0);
  console.log(`captain tips: ${n} ungraded across all fish for NE in December`);
  try {
    const g = JSON.parse(readFileSync(new URL('../data/tip-grades.json', import.meta.url)));
    const ng = ruleIds.reduce((a, id) => a + tipsFor(real, id, 'NE', 12, 4, g).length, 0);
    console.log(`captain tips: ${ng} shown with zero-trust grades for NE in December`);
  } catch { /* no grades */ }
} catch { console.log('captain tips: data/expert-tips.json not present (optional)'); }

// Rig Book rigs (data/rigbook.json, copied by tools/import_rigbook.py): fish exist, regions valid, drawings build,
// no limit text, and the ranking puts Samuel's own rigs first
const book = JSON.parse(readFileSync(new URL('../data/rigbook.json', import.meta.url)));
const regionIds = new Set(rules.regions.map((r) => r.id));
for (const r of book.rigs) {
  for (const sp of r.species) if (!ruleIds.includes(sp)) fail(`rig book ${r.id}: unknown fish ${sp}`);
  for (const g of r.regions) if (!regionIds.has(g)) fail(`rig book ${r.id}: unknown region ${g}`);
  if (r.parts.length - 1 !== r.connections.length) fail(`rig book ${r.id}: connections must be one fewer than parts`);
  if (!/<svg[^>]*>.*<\/svg>/s.test(rigArtHTML(r))) fail(`rig book ${r.id}: drawing did not build`);
  if (r.origin !== 'samuel' && !(r.sources || []).length) fail(`rig book ${r.id}: researched rig without a source`);
}
walk({ rigbook: book.rigs }, 'rigbook');
const bw = rigBookFor(book, 'wahoo', 'NE');
if (bw[0]?.origin !== 'samuel') fail(`rig book: Samuel's wahoo rig should come first, got ${bw[0]?.id}`);
if (rigBookFor(book, 'wahoo', 'NE', 9).some((r) => r.regions.length && !r.regions.includes('NE'))) fail('rig book: rig from another area shown');
const covered = ruleIds.filter((id) => regions.some((g) => rigBookFor(book, id, g).length));
console.log(`rig book: ${book.rigs.length} rigs, ${covered.length} fish get at least one (NE wahoo: ${bw.map((r) => r.name).join(', ')})`);

// Forum/club tips (zero trust): only graded use=true, right region/month, best first
const fakeCom = {
  posters: [{ id: 'f', handle: 'reelguy' }], communities: [{ id: 'c', name: 'Club' }],
  sources: [{ id: 's', community_id: 'c', url: 'https://example.org' }],
  tips: [
    { id: 'u1', poster_id: 'f', source_ids: ['s'], species: ['wahoo'], regions: ['NE'], months: [12], claim: 'good' },
    { id: 'u2', poster_id: 'f', source_ids: ['s'], species: ['wahoo'], regions: ['NE'], months: [12], claim: 'ungraded' },
    { id: 'u3', poster_id: 'f', source_ids: ['s'], species: ['wahoo'], regions: ['KEYS'], months: [], claim: 'keys' },
    { id: 'u4', poster_id: 'f', source_ids: ['s'], species: ['wahoo'], regions: [], months: [], claim: 'general' },
  ],
};
const fakeGrades = { tips: { u1: { use: true, score: 50, grade: 'C' }, u2: { use: false, score: 10, grade: 'F' }, u3: { use: true, score: 90, grade: 'A' }, u4: { use: true, score: 70, grade: 'B' } } };
const af = anglerTipsFor(fakeCom, fakeGrades, 'wahoo', 'NE', 12).map((t) => t.claim);
if (af.join('|') !== 'good|general') fail(`angler tips filter wrong: ${af.join('|')}`);
try {
  const com = JSON.parse(readFileSync(new URL('../data/community-tips.json', import.meta.url)));
  const gr = JSON.parse(readFileSync(new URL('../data/tip-grades.json', import.meta.url)));
  const n = ruleIds.reduce((a, id) => a + anglerTipsFor(com, gr, id, 'NE', 12).length, 0);
  console.log(`angler tips: ${n} graded tips shown across all fish for NE in December`);
} catch { console.log('angler tips: data/community-tips.json not present (optional)'); }

// Sample: NE December wahoo + blackfin + sheepshead
const s = buildRundown(kb, rules, { date: '2026-12-21', region: 'NE', fish: ['wahoo', 'blackfin_tuna', 'sheepshead'] });
const w = s.fish[0];
if (!w.troll.length) fail('NE December wahoo should show the trolling plan');
console.log(`Sample NE ${s.date}: ${s.fish.map((f) => `${f.name} (${f.seasonWord.key})`).join(', ')}`);
console.log(`  wahoo rigs: ${w.rigs.map((r) => r.name).join(', ')}`);
console.log(`  wahoo trolling: ${w.troll.map((t) => `${t.method}: ${t.line}`).join(' | ')}`);
console.log(`  pack: ${s.pack.rods.length} rods, ${s.pack.rigs.length} rigs, ${s.pack.bait.length} baits; night before: ${s.nightBefore.length} items`);
const est = Object.values(kb.species).filter((v) => (v.basis || kb.profiles[v.profile]?.basis) === 'estimate').length;
console.log(`${ruleIds.length} fish (${est} typical-practice only), ${Object.keys(kb.rigs).length} rigs, ${Object.keys(kb.setups).length} setups, ${kb.sources.length} sources; ${built} rundowns built`);
console.log(fails ? `${fails} problem(s)` : 'tackle checks passed');
process.exit(fails ? 1 : 0);

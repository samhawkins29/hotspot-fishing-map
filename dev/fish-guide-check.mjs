// Fish guide (data/fish-guide.json) and source grades (data/source-grades.json).
// Run: node dev/fish-guide-check.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { compileRules } from '../js/hotspot-engine.js';
import { tipsFor } from '../js/tripprep-engine.js';
import { guideParts, nowLines, withSlow } from '../js/fishguide.js';

const json = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const guide = json('fish-guide.json'), rules = json('hotspot-rules.json'), grades = json('source-grades.json'), reviews = json('source-reviews.json').sources;
const tipGrades = json('tip-grades.json').tips, values = json('value-sources.json').fish;
const ids = rules.species.map((s) => s.id), regions = [...rules.regions.map((r) => r.id), 'MIAMI', 'MIDGROUNDS'];
const WAITING = ['AL', 'MS', 'LA', 'TX']; // states the map does not cover yet: their lines are on file and must not show
let bad = 0;
const check = (name, problems) => { console.log(problems.length ? 'FAIL' : 'PASS', '', name, problems.slice(0, 8).join(' | ')); bad += problems.length ? 1 : 0; };
const lines = Object.entries(guide.fish).flatMap(([id, f]) => Object.entries(f).flatMap(([part, list]) => list.map((e) => ({ id, part, ...e }))));

check('every fish in the rules has an entry, and no extras', [...ids.filter((i) => !guide.fish[i]), ...Object.keys(guide.fish).filter((i) => !ids.includes(i))]);
const PARTS = ['why', 'wants', 'look', 'catch', 'when', 'bigger', 'release', 'year', 'temp', 'follows'];
check('parts are ' + PARTS.join(', '), lines.filter((l) => !PARTS.includes(l.part)).map((l) => l.id + ' ' + l.part));
check('every line has text and a source', lines.filter((l) => !l.text || !l.src?.length).map((l) => l.id + ': ' + l.text));
check('every source is graded C or better', lines.flatMap((l) => l.src.filter((s) => (s.startsWith('tip:') ? !tipGrades[s.slice(4)]?.use : !(grades.sources[s]?.score >= 40))).map((s) => l.id + ' ' + s)));
check('month lines name real months and regions', lines.filter((l) => (l.part === 'year' && !(l.months?.length && l.months.every((m) => m >= 1 && m <= 12))) || (l.regions && !(l.regions.length && l.regions.every((r) => regions.includes(r) || WAITING.includes(r))))).map((l) => l.id + ': ' + l.text));
check('no size, bag or season limits typed in', lines.filter((l) => /\b(bag|size) limit|\bper (person|angler|day)\b|minimum size|\d+\s*(in|inch|inches|")\s*(fork|total|minimum)|season (opens|closes)/i.test(l.text)).map((l) => l.id + ': ' + l.text));
check('no guesses worded as fact', lines.filter((l) => /\bestimate\b|not verified|not sourced|probably our/i.test(l.text)).map((l) => l.id + ': ' + l.text));
check('no long dashes', lines.filter((l) => /[\u2014\u2192]/.test(l.text)).map((l) => l.id + ': ' + l.text));
check('lines are short enough for the card', lines.filter((l) => l.text.length > 220).map((l) => l.id + ' ' + l.text.length));
check('every value source is on file', Object.entries(values).flatMap(([i, v]) => Object.values(v).flat().filter((s) => !reviews[s]).map((s) => i + ' ' + s)));

const tips = json('expert-tips.json'), inFlorida = (l) => !l?.length || l.some((r) => regions.includes(r));
const leaks = [];
for (const id of ids) for (const region of regions) for (let m = 1; m <= 12; m++) for (const t of tipsFor(tips, id, region, m, 999)) if (!inFlorida(t.regions)) leaks.push(`${t.id} in ${region}`);
check('tips from states the map does not cover stay hidden', leaks);
withSlow(guide, json('slow-bite.json')); // the cards carry the slow-bite lines too (checked in dev/dayplan-check.mjs)
// the card: every fish, region and month gives clean text, and says so where nothing is known
const broken = [];
for (const id of ids) for (const region of regions) for (let m = 1; m <= 12; m++) {
  const parts = guideParts(guide, id, region, m), h = parts.how + parts.where;
  if (/undefined|null|NaN/.test(h) || !h) broken.push(`${id} ${region} ${m}`);
  // the line in view is only a first sentence, so "See more" must carry every line in full
  const plainText = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = guide.fish[id], here = (l) => (l || []).filter((e) => (!e.regions || e.regions.includes(region)) && (!e.months || e.months.includes(m)));
  if ([...nowLines(guide, id, region, m), ...['look', 'why', 'follows', 'wants', 'temp', 'catch', 'slow', 'when', 'bigger', 'release'].flatMap((k) => here(f[k]))].some((e) => !h.includes(plainText(e.text)))) broken.push(`${id} ${region} ${m} loses a line`);
  if (Object.values(f).flat().some((e) => e.regions?.every((r) => WAITING.includes(r)) && h.includes(plainText(e.text)))) broken.push(`${id} ${region} ${m} shows a line from a state off the map`);
  const shown = new Set(Object.values(f).flat().filter((e) => !e.regions || e.regions.includes(region)).map((e) => e.text));
  const stray = Object.values(f).flat().find((e) => e.regions && !e.regions.includes(region) && !shown.has(e.text) && ![...shown].some((t) => t.includes(e.text)) && h.includes(plainText(e.text)));
  if (stray) broken.push(`${id} ${region} ${m} shows a ${stray.regions} line: ${stray.text.slice(0, 60)}`);
  if (!nowLines(guide, id, region, m).length && !/No good source found yet/.test(h)) broken.push(`${id} ${region} ${m} hides a gap`);
}
check('every card reads clean and shows its gaps', broken);
// Alabama to Texas: a state's card has its own lines and general ones, never another area's. 'PAN+AL' is Alabama's water with scores
const west = [];
for (const id of ids) for (const st of [...WAITING, 'PAN+AL']) for (let m = 1; m <= 12; m++) {
  const parts = guideParts(guide, id, st, m), h = parts.how + parts.where, own = st.split('+').pop();
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (/undefined|null|NaN/.test(h) || !h) west.push(`${id} ${st} ${m}`);
  for (const [part, list] of Object.entries(guide.fish[id])) if (Array.isArray(list) && part !== 'shared') for (const e of list) {
    if (!e.text) continue;
    const month = !e.months || e.months.includes(m) || !['year', 'catch', 'slow'].includes(part), shown = h.includes(esc(e.text));
    if (e.regions?.includes(own) && month && !shown) west.push(`${id} ${st} ${m} loses: ${e.text.slice(0, 50)}`);
    if (e.regions && shown && !e.regions.some((r) => st.split('+').includes(r)) && !Object.values(guide.fish[id]).flat().some((x) => x !== e && x.text === e.text)) west.push(`${id} ${st} ${m} borrows: ${e.text.slice(0, 50)}`);
  }
}
check('Alabama to Texas show their own lines and nobody else\'s', west);
check('the card says what to do when it is slow', /If it's slow:<\/strong> If nothing bites after 15 minutes/.test(guideParts(guide, 'vermilion_snapper', 'NE', 12).how) ? [] : ['vermilion snapper line missing']);

// the score: an unsourced value counts less, never more, and no trust at all leaves the rules as they are
const plain = compileRules(rules), rated = compileRules({ ...rules, trust: grades.trust });
const wrong = [];
for (const id of ids) for (const [k, w] of Object.entries(plain.byId[id].w)) {
  const r = rated.byId[id].w[k];
  if (!(r <= w + 1e-9 && r >= w / 2 - 1e-9)) wrong.push(`${id} ${k} ${w} -> ${r}`);
}
check('source grades keep each weight between half and full', wrong);

for (const [tool, name] of [['grade_sources.py', 'source grades'], ['build_fish_guide.py', 'fish guide sources']]) {
  let out = ''; try { execFileSync('python3', ['-I', new URL('../tools/' + tool, import.meta.url).pathname, '--check']); } catch (e) { out = String(e.stdout || e.message); }
  check(name + ' are up to date', out ? [out.trim()] : []);
}
const known = (part) => ids.filter((i) => guide.fish[i][part]).length;
console.log(`\n${lines.length} lines. Fish with a source for: food ${known('wants')}, temperature ${known('temp')}, what to look for ${known('look')}, where by month ${known('year')} of ${ids.length}`);
process.exit(bad ? 1 : 0);

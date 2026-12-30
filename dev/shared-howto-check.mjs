// How-to lines and captain tips shared between areas (data/shared-howto.json, docs/SHARED-HOWTO.md).
// Run: node dev/shared-howto-check.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { catchLines, sharedLines, topTip, guideParts, withShared } from '../js/fishguide.js';
import { tipsFor } from '../js/tripprep-engine.js';

const json = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const shared = json('data/shared-howto.json'), rules = json('data/hotspot-rules.json'), lib = json('data/expert-tips.json'), grades = json('data/tip-grades.json');
const caught = json('tools/share_howto/caught.json').fish, inshore = json('data/inshore-rules.json').species, plain = json('data/fish-guide.json');
const guide = withShared(json('data/fish-guide.json'), shared);
const sp = Object.fromEntries(rules.species.map((s) => [s.id, s])), regions = rules.regions.map((r) => r.id), tip = Object.fromEntries(lib.tips.map((t) => [t.id, t]));
let bad = 0;
const check = (name, p) => { console.log(p.length ? 'FAIL' : 'PASS', '', name, p.slice(0, 6).join(' | ')); bad += p.length ? 1 : 0; };
// every place a line or tip is sent: fish, area, month
const lines = Object.entries(shared.fish).flatMap(([id, l]) => l.flatMap((e) => e.to.flatMap((to) => e.months.map((m) => ({ id, to, m, from: e.from, text: e.text, e })))));
const tips = Object.entries(shared.tips).flatMap(([t, f]) => Object.entries(f).flatMap(([id, a]) => Object.entries(a).flatMap(([to, ms]) => ms.map((m) => ({ id, to, m, from: tip[t]?.regions || [], text: t, t })))));
const all = [...lines, ...tips], say = (x) => `${x.id} ${x.to} ${x.m} ${x.text.slice(0, 40)}`;

check('every line still stands word for word in the fish guide', lines.filter((x) => !plain.fish[x.id].catch.some((e) => e.text === x.text)).map(say));
check('nothing is sent to its own area, or to an area with no season on file', all.filter((x) => x.from.includes(x.to) || !regions.includes(x.to) || !sp[x.id].season[x.to]).map(say));
const season = (x) => Math.max(sp[x.id].season[x.to][x.m - 1], inshore[x.id]?.season_by_region?.[x.to]?.[x.m - 1] || 0);
check('the fish shows there that month, and dock interviews found it', all.filter((x) => season(x) < 0.4 || !(caught[x.id]?.[x.to]?.[x.m - 1] >= 5)).map(say));
check('a tip for certain months stays in them', tips.filter((x) => tip[x.t].months.length && !tip[x.t].months.includes(x.m)).map(say));
check('every line names a captain or crew and a port', lines.filter((x) => !x.e.who || !x.e.port || /not given|\(/.test(x.e.port)).map(say));
check('no rules, limits or closures travel', lines.filter((x) => /\brule|limit|season (opens|closes)|legal/i.test(x.text)).map(say));
check('only tips that pass the grades', tips.filter((x) => !grades.tips[x.t]?.use || tip[x.t].place_bound).map(say));

const wrong = [], mixed = [];
for (const id of Object.keys(guide.fish)) for (const r of regions) for (let m = 1; m <= 12; m++) {
  const own = catchLines(guide, id, r, m).some((e) => e.regions), s = sharedLines(guide, id, r, m), top = topTip(guide, id, r, m), how = guideParts(guide, id, r, m).how;
  if (own && (s.length || top?.from)) wrong.push(`${id} ${r} ${m}`);
  if (s.length && !(how.includes('From other ports') && s.every((e) => how.includes(e.port)))) wrong.push(`${id} ${r} ${m} no credit`);
  const t = tipsFor({ ...lib, shared, grades }, id, r, m, 99), first = t.findIndex((x) => x.from);
  if (first >= 0 && t.slice(first).some((x) => !x.from)) mixed.push(`${id} ${r} ${m}`);
}
check('own-area lines win, and a shared one always names the port', wrong);
check('captain tips: own area first, then the shared ones', mixed);
check('without the file the cards are as before', regions.filter((r) => sharedLines(plain, 'wahoo', r, 5).length));
let out = ''; try { execFileSync('python3', ['-I', new URL('../tools/share_howto/build.py', import.meta.url).pathname, '--check']); } catch (e) { out = String(e.stdout || e.message); }
check('shared how-to is up to date', out ? [out.trim()] : []);
console.log(`\n${Object.values(shared.fish).flat().length} lines, ${Object.keys(shared.tips).length} tips`);
process.exit(bad ? 1 : 0);

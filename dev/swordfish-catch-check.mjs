// Does the swordfish layer light up the water where swordfish were really caught?
//
// Compares the app's swordfish score with catch per 1,000 hooks in NOAA's longline logbooks (35,000 sets,
// tools/swordfish_2026_12). The rules were set on 1992-1998; 1999-2005 was held back and is what counts here.
// Only bottom depth, drop-offs and season can be tested: there are no satellite images for those years in the app.
//   Match:   -1 to 1, how well the score ranks 0.1 degree squares by catch (0 = no better than guessing)
//   Best:    catch per 1,000 hooks in the best-scored fifth of the fishing, next to the whole region
//   Months:  the same match for the season line, over the 12 months
// Most deep Gulf sets were tuna trips, which makes deep water look worse for swordfish than it is. So the Gulf is also shown
// for sets that caught no tuna (PAN*, SW*). Nearly all of those were already over the good band, so they can't rank it well.
//
// Run: node dev/swordfish-catch-check.mjs [--train]     --train shows 1992-1998 too
import { GRID } from '../js/hotspot-engine.js';
import { json, start, send } from './reef-survey/score.mjs';

const MIN_SETS = 3;             // squares with fewer sets are too noisy to rank
const MIN_SQUARES = 40;         // a region with fewer (NE) is shown but can't fail the check
const GULF = ['SW', 'PAN'];
const data = json('tools/swordfish_2026_12/longline-cells.json'), old = json('tools/swordfish_2026_12/before.json');
const now = json('data/hotspot-rules.json'), trust = json('data/source-grades.json').trust;

function before() {
  const r = structuredClone(now);
  r.species = r.species.map((s) => (s.id === 'swordfish' ? old.species : s));
  for (const [reg, tier] of Object.entries(old.tiers)) {
    for (const t of ['common', 'occasional', 'rare']) r.regional_species.regions[reg][t] = r.regional_species.regions[reg][t].filter((x) => x !== 'swordfish');
    r.regional_species.regions[reg][tier].push('swordfish');
  }
  return { ...r, trust: { ...trust, swordfish: old.trust } };
}
/** Average score over a square and its edges: the logbook positions are rounded to miles, and the gear drifts. */
function squareScores(rules) {
  start(rules);
  const { score } = send({ type: 'score', ids: ['swordfish'], month: 10 }), memo = new Map();
  return (la, lo) => {
    const key = `${la},${lo}`;
    if (!memo.has(key)) {
      const cx = Math.round((lo / 10 - GRID.west) / GRID.step), cy = Math.round((GRID.north - la / 10) / GRID.step);
      let sum = 0, n = 0;
      for (let y = Math.max(0, cy - 5); y <= Math.min(GRID.height - 1, cy + 5); y++) for (let x = Math.max(0, cx - 5); x <= Math.min(GRID.width - 1, cx + 5); x++) { sum += score[y * GRID.width + x]; n++; }
      memo.set(key, sum / n);
    }
    return memo.get(key);
  };
}
const ranks = (a) => {
  const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), out = [];
  for (let i = 0; i < o.length;) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) out[o[k][1]] = (i + j - 1) / 2; i = j; }
  return out;
};
function match(a, b) {
  const x = ranks(a), y = ranks(b), mean = (a.length - 1) / 2;
  let xy = 0, xx = 0, yy = 0;
  x.forEach((v, i) => { xy += (v - mean) * (y[i] - mean); xx += (v - mean) ** 2; yy += (y[i] - mean) ** 2; });
  return xx && yy ? xy / Math.sqrt(xx * yy) : 0;
}
const rate = (rows) => 1000 * rows.reduce((s, r) => s + r.fish, 0) / rows.reduce((s, r) => s + r.hooks, 0);
/** Catch rate over the best-scored fifth of the hooks; squares tied at the edge share the rest. */
function bestFifth(rows) {
  const want = rows.reduce((s, r) => s + r.hooks, 0) / 5, by = new Map();
  for (const r of rows) { const g = by.get(r.score) || { hooks: 0, fish: 0 }; g.hooks += r.hooks; g.fish += r.fish; by.set(r.score, g); }
  let hooks = 0, fish = 0;
  for (const [, g] of [...by].sort((a, b) => b[0] - a[0])) { const part = Math.min(1, (want - hooks) / g.hooks); hooks += part * g.hooks; fish += part * g.fish; if (hooks >= want - 1e-6) break; }
  return 1000 * fish / hooks;
}

// regions by the app's own rule, once
start(now);
const regionAt = new Map();
const regionOfSquare = (la, lo) => { const k = `${la},${lo}`; if (!regionAt.has(k)) regionAt.set(k, send({ type: 'explain', ids: ['swordfish'], lon: lo / 10, lat: la / 10, month: 10 }).region); return regionAt.get(k); };
const base = data.cells.map(([period, la, lo, ...n]) => {
  const region = regionOfSquare(la, lo), row = (reg, [sets, hooks, fish]) => ({ period, la, lo, region: reg, sets, hooks, fish });
  return GULF.includes(region) ? [row(region, n), row(`${region}*`, n.slice(3))] : [row(region, n)];
}).flat().filter((r) => r.region && r.sets >= MIN_SETS);
const scores = { before: squareScores(before()), now: squareScores(now) };

let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('BAD', msg); } };
const pad = (v, n = 7) => String(v).padStart(n);
for (const period of process.argv.includes('--train') ? [0, 1] : [1]) {
  console.log(period ? '\nHeld-back years 1999-2005' : '\n1992-1998 (the rules were set on these)');
  console.log('region  squares    sets | match: before    now | per 1,000 hooks: region  best before  best now | months: before   now');
  const all = { before: [], now: [] };
  for (const reg of ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'PAN', 'SW*', 'PAN*']) {
    const noTuna = reg.endsWith('*');
    const rows = base.filter((r) => r.period === period && r.region === reg);
    if (rows.length < 8) { console.log(`${reg.padEnd(6)} ${pad(rows.length)}         too few squares`); continue; }
    const res = {};
    for (const k of ['before', 'now']) {
      const s = rows.map((r) => ({ ...r, score: scores[k](r.la, r.lo) }));
      res[k] = { match: match(s.map((r) => r.score), s.map((r) => r.fish / r.hooks)), best: bestFifth(s) };
      if (!noTuna) all[k].push(...s);
    }
    const byMonth = noTuna ? [] : data.months[reg][period], keep = byMonth.map((m, i) => i).filter((i) => byMonth[i][0] >= 10);
    const months = (sp) => (keep.length < 8 ? null : match(keep.map((i) => sp.season[reg][i]), keep.map((i) => byMonth[i][2] / byMonth[i][1])));
    const mo = [months(old.species), months(now.species.find((s) => s.id === 'swordfish'))].map((v) => (v == null ? '-' : v.toFixed(2)));
    console.log(`${reg.padEnd(6)} ${pad(rows.length)} ${pad(rows.reduce((s, r) => s + r.sets, 0))} | ${pad(res.before.match.toFixed(2), 13)} ${pad(res.now.match.toFixed(2), 6)} | ${pad(rate(rows).toFixed(0), 23)} ${pad(res.before.best.toFixed(0), 12)} ${pad(res.now.best.toFixed(0), 9)} | ${pad(mo[0], 14)} ${pad(mo[1], 5)}`);
    if (period && reg === 'PAN') check(res.now.match > 0.2 && res.now.match > res.before.match, `${reg}: the score no longer follows the catches`);
    if (period && rows.length >= MIN_SQUARES) check(res.now.match > res.before.match - 0.05, `${reg}: worse than before`);
  }
  const m = Object.fromEntries(['before', 'now'].map((k) => [k, match(all[k].map((r) => r.score), all[k].map((r) => r.fish / r.hooks))]));
  console.log(`all     ${pad(all.now.length, 6)} ${pad(all.now.reduce((s, r) => s + r.sets, 0))} | ${pad(m.before.toFixed(2), 13)} ${pad(m.now.toFixed(2), 6)} | ${pad(rate(all.now).toFixed(0), 23)} ${pad(bestFifth(all.before).toFixed(0), 12)} ${pad(bestFifth(all.now).toFixed(0), 9)} |`);
  if (period) check(m.now > m.before, 'the whole map is no better than before');
}
if (bad) { console.log(`${bad} problems`); process.exit(1); }
console.log('\nSwordfish catch check passed');

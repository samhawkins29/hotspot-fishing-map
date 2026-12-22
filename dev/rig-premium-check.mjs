// Checks the premium version of every rig (data/rig-premium.json, js/rig-premium.js).
//   node dev/rig-premium-check.mjs
// - every trip prep rig and every Rig Book rig has a premium version, or says why both are the same
// - every swap points at a part of the right kind, and changes something; the everyday rig is never changed
// - every brand shown makes the size on the rig, at both ends of a range (or another shown brand covers that end)
// - hardware is rated at or above the heaviest line tied to it; rings above the leader
// - titanium is never haywire twisted and never keeps a steel wire's joint; cable sleeves match the chart
// - every premium rig draws, with no undefined or NaN; every source and upgrade id exists and is used
// - wording: nothing calls the everyday rig cheap, basic, low grade and so on (Samuel, Dec 22)
import { readFileSync } from 'node:fs';
import { premiumRig, hookSizes, lbSizes } from '../js/rig-premium.js';
import { rigArtHTML, setRigParts, setRigKnots, knotFor } from '../js/rig-art.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const data = read('data/rig-premium.json'), tackle = read('data/tackle.json'), book = read('data/rigbook.json'), sizing = read('data/rig-sizing.json');
setRigParts(read('data/rig-parts.json')); setRigKnots(read('data/rig-knots.json'));
let fails = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };

const KIND = { titanium: ['wire'], titanium7: ['wire'], cable480: ['wire'], sharkcable: ['wire'], swivelbb: ['swivel', 'snap-swivel'], snapbb: ['snap-swivel'], swivelsmall: ['swivel'],
  threeway: ['three-way-swivel'], circle: ['hook'], circlelight: ['hook'], livebait: ['hook'], shortbait: ['hook'], treble4x: ['hook'], biggame: ['hook'], wahoohook: ['hook'],
  fluoro: ['fluoro'], hardmono: ['mono'], assist: ['assist-hook'], kitering: ['release-clip'], corkti: ['float'], sabiki: ['sabiki'], jighead: ['jig'], bucktail: ['jig'], plughooks: ['lure'] };
const JOINT_ONLY = new Set(['chafecrimp', 'rings']);
const LINES = new Set(['braid', 'mono', 'fluoro', 'wire']);

// ---- library ----
const usedSrc = new Set(), usedUp = new Set();
const src = (id, at) => { if (!data.sources[id]?.url?.startsWith('https://')) fail(`${at}: unknown source ${id}`); usedSrc.add(id); };
for (const [id, u] of Object.entries(data.upgrades)) {
  if (!u.name || !u.better || !u.brands?.length || !u.src?.length) fail(`upgrade ${id}: needs name, better, brands, src`);
  if (!KIND[id] && !JOINT_ONLY.has(id)) fail(`upgrade ${id}: not known to this check`);
  u.src.forEach((s) => src(s, `upgrade ${id}`));
  u.brands.forEach((b) => { if (b.src) src(b.src, `upgrade ${id} brand ${b.name}`); if (b.lo != null && !b.range) fail(`upgrade ${id} brand ${b.name}: needs a range`); });
}
const LOW = /\b(cheap|cheaper|budget|low[- ]?(grade|end)|basic|inferior|entry[- ]level|poor man|second[- ]rate|lesser|bargain|beginner)\b/i;
const words = (o, at) => { if (typeof o === 'string') { if (LOW.test(o)) fail(`${at}: talks the everyday rig down: ${o.slice(0, 90)}`); } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k !== 'sources') words(v, `${at}.${k}`); };
words({ names: data.names, upgrades: data.upgrades, rigs: data.rigs }, 'rig-premium');

// ---- rigs ----
const all = [];
for (const [id, r] of Object.entries(tackle.rigs)) for (const s of r.sizes?.length ? r.sizes : [{ id: null, art: r.art }]) all.push([`tackle:${id}`, s.art, s.id]);
for (const r of book.rigs) for (const s of r.sizes?.length ? r.sizes : [{ ...r, id: null }]) all.push([`book:${r.id}`, { parts: s.parts, connections: s.connections, name: r.name }, s.id]);
const keys = new Set(all.map((x) => x[0]));
for (const k of Object.keys(data.rigs)) if (!keys.has(k)) fail(`${k}: no such rig`);
const maxLb = (p) => (p && LINES.has(p.type) ? Math.max(0, ...lbSizes(p.size)) : 0);
const PASS = new Set(['sinker', 'bead', 'float', 'light', 'release-clip']);
const lineSide = (arr) => { for (const q of arr) { if (LINES.has(q?.type)) return q; if (!PASS.has(q?.type)) return null; } return null; };
let same = 0, prem = 0, swapsN = 0;

for (const [key, art, sid] of all) {
  const at = `${key}${sid ? `/${sid}` : ''}`;
  const spec = data.rigs[key];
  if (!spec) { fail(`${at}: no premium version and no reason`); continue; }
  const before = JSON.stringify(art);
  const r = premiumRig(data, key, art, sid);
  if (JSON.stringify(art) !== before) fail(`${at}: the everyday rig was changed`);
  (spec.src || []).forEach((s) => src(s, at));
  if (r?.same) { same++; continue; }
  if (!r?.swaps.length) { fail(`${at}: nothing swapped`); continue; }
  prem++; swapsN += r.swaps.length;
  if (r.art.parts.length !== art.parts.length) fail(`${at}: part count changed`);
  const set = spec.sizes?.[sid] || spec;
  for (const s of set.swap || []) for (const pos of s.at) {
    const [i, j] = pos.split('b').map(Number);
    const p = pos.includes('b') ? r.art.parts[i]?.branch?.parts?.[j] : r.art.parts[i];
    if (!p) { fail(`${at}: no part at ${pos}`); continue; }
    if (!KIND[s.use]?.includes(p.type) && !data.upgrades[s.use].on) fail(`${at}: ${s.use} on a ${p.type} (${p.label})`);
  }
  for (const s of set.joints || []) for (const pos of s.at) if (!r.art.connections[Number(pos)]) fail(`${at}: no joint ${pos}`);
  Object.values(set.swap || {}).forEach((s) => usedUp.add(s.use)); (set.joints || []).forEach((s) => s.use && usedUp.add(s.use));

  const each = (list, cons, parent, name) => list.forEach((p, i) => {
    const pa = `${name} ${p.label}`;
    if (p.premium) {
      const ranged = p.premium.brands.filter((b) => b.lo != null);
      const v = ranged[0]?.unit === 'hook' ? hookSizes(p.size) : lbSizes(p.size);
      // the ends of the size range must each be made by a shown brand; an example ("e.g. ...") is matched by its rating below
      if (ranged.length && !/e\.g\./.test(p.size || '')) for (const x of [Math.min(...v), Math.max(...v)]) if (v.length && !ranged.some((b) => x >= b.lo && x <= b.hi)) fail(`${pa}: no brand shown makes ${p.size}`);
      if (/swivel/.test(p.type)) {
        const need = Math.max(0, ...[lineSide(list.slice(0, i).reverse()), lineSide(list.slice(i + 1)), p.branch?.parts?.[0], i === 0 ? parent : null].map(maxLb));
        const rate = Math.max(0, ...lbSizes(String(p.size || '').split('e.g.').pop()));
        if (need && !rate) fail(`${pa}: needs a rating (line is ${need} lb)`);
        if (rate && rate < need) fail(`${pa}: rated ${rate} lb on ${need} lb line`);
        const ex = String(p.size || '').match(/e\.g\. SPRO(?: Power Swivel)? (#\S+) (ball-bearing|snap swivel|\()/);
        if (ex) {
          const type = { 'ball-bearing': /ball-bearing \(welded/, 'snap swivel': /^snap/, '(': /power swivel/ }[ex[2]];
          if (!sizing.swivels.some((s) => s.brand.startsWith('SPRO') && s.swivelSize === ex[1] && type.test(s.type) && parseInt(s.lbTest, 10) === rate)) fail(`${pa}: ${p.size} is not in the chart`);
        }
      }
    }
    if (p.branch) each(p.branch.parts, p.branch.connections, p, `${name} branch`);
  });
  each(r.art.parts, r.art.connections, null, at);
  // titanium joints
  r.art.connections.forEach((c, i) => {
    const pair = [r.art.parts[i], r.art.parts[i + 1]];
    if (pair.some((p) => p.type === 'wire' && /titanium/i.test(p.label)) && !pair.some((p) => p.type === 'release-clip')) {
      if (!/clinch|albright|own wire/i.test(c.name || '')) fail(`${at} joint ${i}: titanium needs a clinch or Albright, has "${c.name}"`);
      if (knotFor(c, ...pair)?.knot.id === 'haywire-twist') fail(`${at} joint ${i}: haywire guide on titanium`);
      if (/4-turn/.test(c.name) && knotFor(c, ...pair)) fail(`${at} joint ${i}: a 4-turn clinch must not open the 5-wrap improved clinch guide`);
    }
    if (c.premium && c.size && data.upgrades.rings.name === c.premium.name) {
      const leader = lineSide(r.art.parts.slice(0, i + 1).reverse());
      for (const x of [...c.size.matchAll(/\((\d+) lb\)/g)]) if (Number(x[1]) <= maxLb(leader)) fail(`${at} joint ${i}: ring ${x[1]} lb is not above the ${maxLb(leader)} lb leader`);
    }
    const cable = c.size?.match(/^(\S+ \([\d.]+ mm\)).*for (\d+) lb cable/);
    if (cable && c.premium) {
      const row = sizing.crimps.find((x) => x.line === 'cable' && x.sleeve === cable[1]);
      const n = (row?.lbRange.split('(')[0].match(/\d+/g) || []).map(Number);
      if (!row || Number(cable[2]) < Math.min(...n) || Number(cable[2]) > Math.max(...n)) fail(`${at} joint ${i}: sleeve ${c.size} is not charted for that cable`);
    }
  });
  const html = rigArtHTML({ ...r.art, name: art.name || key }, {});
  for (const [li] of html.matchAll(/<li>.*?<\/li>/gs)) if (/titanium/i.test(li) && /haywire/i.test(li)) fail(`${at}: the cut list allows for a haywire twist on titanium`);
  if (!/<svg[^>]*>.*<\/svg>/s.test(html) || /undefined|NaN/.test(html)) fail(`${at}: did not draw cleanly`);
}
for (const id of Object.keys(data.upgrades)) if (!usedUp.has(id)) fail(`upgrade ${id} is never used`);
for (const id of Object.keys(data.sources)) if (!usedSrc.has(id)) fail(`source ${id} is never used`);
console.log(`rig premium: ${keys.size} rigs, ${prem} premium drawings (${swapsN} upgrades), ${same} the same either way, ${Object.keys(data.upgrades).length} kinds of upgrade, ${Object.keys(data.sources).length} sources`);
if (fails) { console.log(`${fails} problem(s)`); process.exit(1); }
console.log('rig premium: all checks passed');

// Checks the tappable rig drawings (js/rig-art.js), their part text (data/rig-parts.json) and the drawable rigs.
//   node dev/rig-art-check.mjs
// - every trip prep rig (data/tackle.json) has art: one per rig, or one whole set per size option
// - every Rig Book rig (data/rigbook.json) and every trip prep rig draws, with one tap target per part and joint
// - every part type has a "what is it, why it's used" entry; every variant regex compiles; every source id exists
// - connections are one fewer than parts (branches too)
// - numbers in a drawing's sizes and lengths appear in that rig's (or size option's) sourced parts text, unless the
//   value was matched from the Rig Book's sourced charts (sizeFrom: "chart")
// - matched sets: every swivel, snap swivel and three-way is rated at or above the heaviest line tied to it;
//   every crimp sleeve is charted for its leader; single-strand wire is never crimped
// - parts sit in the right order: hooks, baits, lures and bank sinkers end a line; swivels never end a line;
//   sliding sinkers have something below them; a main line is at the top
// - size ladders (light -> heavy) never step down in hook size or leader strength
// - no size, bag or season limits in the part text
import { readFileSync } from 'node:fs';
import { rigArtHTML, setRigParts, explainPart, explainJoint, hookScale } from '../js/rig-art.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const tackle = read('data/tackle.json');
const book = read('data/rigbook.json');
const parts = read('data/rig-parts.json');
const sizing = read('data/rig-sizing.json');
setRigParts(parts);
let fails = 0, warns = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };
// Rig Book rigs are Samuel's curated copy: a mismatch there is reported (fix it in the Rig Book), not a failure here
let bookMode = false;
const flag = (m) => (bookMode ? (warns++, console.log('RIG BOOK', m)) : fail(m));

// ---- the part text ----
const LIMIT = /\b\d+\s*(?:-|to)?\s*\d*\s*(?:inch|inches|in\.)\s*(?:fork|total|minimum)|\bbag limit\b|\bper person\b|\bper vessel\b|\bper boat\b|\bslot\b|\bclosed season\b|\bopen season\b/i;
const walk = (o, path) => {
  if (typeof o === 'string') { if (LIMIT.test(o)) fail(`limit-like text at ${path}: ${o.slice(0, 90)}`); return; }
  if (Array.isArray(o)) o.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
};
walk(parts, 'rig-parts');
const srcOk = (ids, at) => { if (!ids?.length) fail(`${at}: no sources`); for (const s of ids || []) if (!parts.sources[s]?.url) fail(`${at}: unknown source ${s}`); };
for (const [t, e] of Object.entries(parts.types)) {
  if (!e.name || !e.what || !e.why) fail(`rig-parts type ${t}: needs name, what, why`);
  srcOk(e.src, `rig-parts ${t}`);
  for (const v of e.variants || []) {
    try { new RegExp(v.match, 'i'); } catch { fail(`rig-parts ${t}: bad regex ${v.match}`); }
    if (!v.name || !v.what || !v.why) fail(`rig-parts ${t}/${v.match}: needs name, what, why`);
    srcOk(v.src, `rig-parts ${t}/${v.name}`);
  }
}
for (const k of ['knot', 'loop', 'crimp', 'clip']) { if (!parts.joins[k]?.what) fail(`rig-parts joins.${k} missing`); srcOk(parts.joins[k]?.src, `joins.${k}`); }
for (const n of parts.joins.named) { try { new RegExp(n.match, 'i'); } catch { fail(`joins ${n.match}: bad regex`); } srcOk(n.src, `joins ${n.name}`); }

// ---- the rigs ----
const LINES = new Set(['braid', 'mono', 'fluoro', 'wire', 'lead-core']);
const HARDWARE = new Set(['swivel', 'snap-swivel', 'three-way-swivel']);
const JOIN_TYPES = new Set(['knot', 'loop', 'crimp', 'clip', null]);
const maxLb = (p) => {
  if (!p || !LINES.has(p.type) || !p.size) return null;
  const m = [...String(p.size).matchAll(/(\d[\d,]*)\s*(?:-\s*(\d[\d,]*))?\s*lb/g)].map((x) => Number((x[2] || x[1]).replace(',', '')));
  return m.length ? Math.max(...m) : null;
};
const ratingOf = (s) => { const m = String(s || '').match(/(\d+)\s*lb/); return m ? Number(m[1]) : null; };
const nums = (s) => (String(s || '').match(/\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g) || []).map((x) => x.replace(/\s/g, ''));

function checkChain(list, cons, at, ctx) {
  if (list.length - 1 !== cons.length && !ctx.branch) fail(`${at}: ${list.length} parts but ${cons.length} joints`);
  if (ctx.branch && cons.length !== list.length) fail(`${at}: branch needs one joint per part`);
  list.forEach((p, i) => {
    const pa = `${at} part ${i + 1} (${p.label})`;
    if (!parts.types[p.type]) fail(`${pa}: no explanation for type "${p.type}"`);
    const e = explainPart(p);
    if (!e.what || !e.why) fail(`${pa}: card would be empty`);
    const last = i === list.length - 1;
    const next = list[i + 1];
    // order
    if (p.type === 'bait' && !last) flag(`${pa}: bait must end the line`);
    if (p.type === 'hook' && next && !['bait', 'wire', 'hook', 'swivel'].includes(next.type)) flag(`${pa}: only bait or a stinger (wire, swivel, hook) can sit below a hook (found ${next.type})`);
    // assist hooks hang from the head of a jig, or (an optional pair) from its tail ring
    if (p.type === 'assist-hook' && next?.type !== 'jig' && list[i - 1]?.type !== 'jig') flag(`${pa}: assist hooks hang from the head or tail of a jig`);
    if (p.type === 'assist-hook' && list[i - 1]?.type === 'jig' && !last) flag(`${pa}: tail assist hooks end the line`);
    if (p.type === 'assist-hook' && /tail/i.test(p.label) && list[i - 1]?.type !== 'jig') flag(`${pa}: tail hooks must hang below the jig`);
    if (p.type === 'assist-hook' && list[i - 1]?.type === 'jig' && !/tail/i.test(p.label)) flag(`${pa}: assist hooks below the jig should be labeled as tail hooks (the main pair goes at the head)`);
    if (p.type === 'jig' && next && !['lure', 'bait', 'assist-hook'].includes(next.type)) flag(`${pa}: only a soft tail, bait or tail assist hooks go below a jig`);
    if (p.type === 'sinker' && /bank|teardrop|pyramid|sputnik|ball|drop weight/i.test(p.label) && !last) flag(`${pa}: a bank, ball or pyramid sinker ends the line`);
    if (p.type === 'sinker' && /egg|slid/i.test(p.label) && last) flag(`${pa}: a sliding sinker needs something below it`);
    if (HARDWARE.has(p.type) && last && !p.branch) flag(`${pa}: a swivel can't end the line`);
    if (/main line/i.test(p.label) && i !== 0 && !ctx.bookRig) flag(`${pa}: the main line goes at the top`);
    if (!ctx.branch && i === 0 && !LINES.has(p.type) && !ctx.bookRig) fail(`${pa}: a rig starts with the line from the reel`);
    // numbers must come from the sourced text
    if (ctx.text && p.sizeFrom !== 'chart') {
      const has = (n) => new RegExp(`(^|[^\\d/.])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d/.]*\\d)`).test(ctx.text);
      for (const n of [...nums(p.size), ...nums(p.length)]) if (!has(n)) fail(`${pa}: "${n}" is not in the sourced parts text`);
      // size sets: a number with a unit ("40 lb", "12-16 oz") must appear with that unit in the text (each end of a range)
      if (ctx.sizeSet) for (const v of [p.size, p.length]) for (const m of String(v || '').matchAll(/(\d[\d/.]*)(?:\s*-\s*(\d[\d/.]*))?\s*(lb|oz|ft|in|g|mm)\b/g)) {
        for (const n of [m[1], m[2]].filter(Boolean)) {
          const e = n.replace(/[./]/g, '\\$&');
          const re = new RegExp(`(^|[^\\d/.])(${e}(\\s*(-|to)\\s*[\\d/.]+)?|[\\d/.]+\\s*(-|to)\\s*${e})\\s*${m[3]}\\b`);
          if (!re.test(ctx.text)) fail(`${pa}: "${n} ${m[3]}" is not in the rig's own text`);
        }
      }
    }
    // matched hardware
    if (HARDWARE.has(p.type)) {
      // the line on each side, looking past sliding sinkers, beads, floats and lights clipped in between
      const PASS = new Set(['sinker', 'bead', 'float', 'light']);
      const lineSide = (arr) => { for (const q of arr) { if (LINES.has(q?.type)) return q; if (!PASS.has(q?.type)) return null; } return null; };
      const near = [lineSide(list.slice(0, i).reverse()), lineSide(list.slice(i + 1)), p.branch?.parts?.[0], ctx.branch && i === 0 ? ctx.parent : null].map(maxLb).filter(Boolean);
      const need = near.length ? Math.max(...near) : null;
      const r = ratingOf(p.size);
      if (need && r != null && r < need) flag(`${pa}: rated ${r} lb but tied to ${need} lb line`);
      // the chart example ("e.g. SPRO #4 snap swivel (100 lb)") must be rated above the line: the sizing chart's rule
      const ex = String(p.size || '').match(/\((\d+) lb\)\s*$/);
      if (need && ex && Number(ex[1]) <= need) flag(`${pa}: chart example rated ${ex[1]} lb, not above the ${need} lb line`);
      if (need && r == null && p.size != null && (!ctx.bookRig || ctx.sizeSet)) fail(`${pa}: no lb rating (should be matched from the chart to ${need} lb)`);
    }
    if (p.branch) checkChain(p.branch.parts || [], p.branch.connections || [], `${pa} branch`, { ...ctx, branch: true, parent: p });
  });
  cons.forEach((c, i) => {
    const ca = `${at} joint ${i + 1}`;
    if (!JOIN_TYPES.has(c?.type ?? null)) fail(`${ca}: unknown joint type ${c?.type}`);
    if (!explainJoint(c).what) fail(`${ca}: card would be empty`);
    const pair = ctx.branch ? [i ? list[i - 1] : ctx.parent, list[i]] : [list[i], list[i + 1]];
    if (c?.type === 'crimp') {
      if (pair.some((x) => x?.type === 'wire' && !/cable|strand/i.test(x.label))) flag(`${ca}: single-strand wire gets a haywire twist, not a crimp`);
      const m = c.size && c.sizeFrom === 'chart' && !ctx.bookRig ? c.size.match(/for (\d+) lb (cable|mono)/) : null;
      if (c.size && c.sizeFrom === 'chart' && !ctx.bookRig) {
        const row = m && sizing.crimps.find((r) => r.line === m[2] && c.size.startsWith(`${r.sleeve} ${r.sleeveType}`));
        if (!row) fail(`${ca}: crimp sleeve "${c.size}" not found in the chart`);
        else {
          const ns = (row.lbRange.split('(')[0].match(/\d+/g) || []).map(Number);
          const hi = Math.max(...ns), lo = row.lbRange.startsWith('up to') ? 0 : Math.min(...ns);
          if (Number(m[1]) > hi || Number(m[1]) < lo) fail(`${ca}: sleeve ${row.sleeve} is charted for ${row.lbRange}, not ${m[1]} lb`);
        }
      }
    }
    // Rig Book size sets: a chart-matched sleeve ("Hi-Seas Grand Slam 2.3 mm ...", "Jinkai size E") must be charted
    // for the leader it crimps (some named sleeve covers its lb)
    if (ctx.sizeSet && c?.type === 'crimp' && c.sizeFrom === 'chart') {
      const lb = Math.max(0, ...pair.map(maxLb).filter(Boolean));
      const named = sizing.crimps.filter((r) => r.line === 'mono' && (c.size.includes(r.sleeve.replace(/^\d.*?\((.*)\)$/, '$1')) && (r.brand.startsWith('Hi-Seas') ? c.size.includes(r.sleeve.split(' (')[0]) : r.brand === 'Jinkai' && new RegExp(`${r.sleeve.replace(/[()/]/g, '.')}(?![A-Z])`).test(c.size))));
      if (!named.length) fail(`${ca}: sleeve "${c.size}" not found in the chart`);
      else if (lb && !named.some((r) => { const ns = (r.lbRange.match(/\d+/g) || []).map(Number); return Math.max(...ns) >= lb && Math.min(...ns) <= lb * 1.5; })) fail(`${ca}: no named sleeve is charted for ${lb} lb`);
    }
    const above = ctx.branch ? [ctx.parent, ...list.slice(0, i + 1)] : list.slice(0, i + 2);
    if (/haywire/i.test(c?.name || '') && !above.some((x) => x?.type === 'wire')) flag(`${ca}: haywire twist with no wire`);
  });
}

function drawOk(rig, at) {
  const html = rigArtHTML(rig);
  if (!/<svg[^>]*>.*<\/svg>/s.test(html)) fail(`${at}: drawing did not build`);
  if (/undefined|NaN/.test(html)) fail(`${at}: drawing has undefined or NaN`);
  const count = (list) => list.reduce((a, p) => a + 1 + (p.branch ? count(p.branch.parts || []) + (p.branch.parts || []).length : 0), 0);
  const want = count(rig.parts) + rig.parts.length - 1;
  const got = (html.match(/class="ra-hit[ "]/g) || []).length;
  if (got !== want) fail(`${at}: ${got} tap targets, expected ${want}`);
}

let drawn = 0;
for (const [id, r] of Object.entries(tackle.rigs)) {
  const sets = r.sizes?.length ? r.sizes.map((s) => [s.id, s.art, s.parts]) : [[null, r.art, r.parts]];
  for (const [sid, art, text] of sets) {
    const at = `tackle ${id}${sid ? `/${sid}` : ''}`;
    if (!art?.parts?.length) { fail(`${at}: no art`); continue; }
    checkChain(art.parts, art.connections || [], at, { text: (text || []).join(' | ').replace(/\s*\/\s*/g, '/') });
    drawOk({ ...art, name: r.name }, at);
    drawn++;
  }
}
bookMode = true;
for (const r of book.rigs) {
  checkChain(r.parts, r.connections, `rigbook ${r.id}`, { bookRig: true });
  drawOk(r, `rigbook ${r.id}`);
  drawn++;
}
bookMode = false;

// Rig Book size sets (the drop-down on Rig Book rigs): new data, so mismatches here fail. Every number in a set must
// appear in that rig's own Rig Book text (part sizes, lengths, notes, connection notes, "sources differ" notes), unless
// matched from the chart; hardware must be rated for the heaviest line; the first set is the rig as written.
let bookSets = 0;
for (const r of book.rigs.filter((x) => x.sizes?.length)) {
  const allP = (ps) => ps.flatMap((p) => [p, ...(p.branch?.parts || [])]);
  const text = [...allP(r.parts).flatMap((p) => [p.label, p.size, p.length, p.notes, p.why]), ...r.connections.flatMap((c) => [c.name, c.notes]),
    ...(r.differ || []), r.notes, r.summary, r.verified].filter(Boolean).join(' | ').replace(/\s*\/\s*/g, '/');
  if (r.sizes[0].id !== 'all' || JSON.stringify(r.sizes[0].parts) !== JSON.stringify(r.parts)) fail(`rigbook ${r.id}: first size set must be the rig as written`);
  const ids = new Set();
  for (const sz of r.sizes) {
    const at = `rigbook ${r.id}/${sz.id}`;
    if (ids.has(sz.id)) fail(`${at}: duplicate size id`); ids.add(sz.id);
    if (!sz.label || !sz.for) fail(`${at}: needs a label and a "for" line`);
    if (sz.parts.length !== r.parts.length || sz.connections.length !== r.connections.length) fail(`${at}: parts or joints differ in count from the rig`);
    checkChain(sz.parts, sz.connections, at, { bookRig: true, sizeSet: true, text });
    drawOk({ ...r, parts: sz.parts, connections: sz.connections }, at);
    bookSets++; drawn++;
  }
}

// size ladders: light -> heavy never steps down in hook size or leader strength
const LADDERS = ['knocker_heavy', 'chicken', 'deep_drop_tandem', 'surf_dropper', 'live_flatline'];
const allParts = (art) => art.parts.flatMap((p) => [p, ...(p.branch?.parts || [])]);
for (const id of LADDERS) {
  const r = tackle.rigs[id];
  let prevHook = 0, prevLeader = 0;
  for (const s of r.sizes) {
    const ps = allParts(s.art);
    const hook = Math.max(...ps.filter((p) => p.type === 'hook').map((p) => hookScale(p.size)));
    const leader = Math.max(0, ...ps.filter((p) => LINES.has(p.type) && !/main/i.test(p.label)).map(maxLb).filter(Boolean));
    if (hook + 1e-9 < prevHook) fail(`ladder ${id}/${s.id}: hook is smaller than the lighter size before it`);
    if (leader && leader < prevLeader) fail(`ladder ${id}/${s.id}: leader is lighter than the size before it`);
    prevHook = hook; prevLeader = leader || prevLeader;
  }
}

const types = new Set([...Object.values(tackle.rigs).flatMap((r) => (r.sizes?.length ? r.sizes.map((s) => s.art) : [r.art])), ...book.rigs].flatMap((a) => allParts(a).map((p) => p.type)));
console.log(`rig art: ${drawn} drawings checked (${Object.keys(tackle.rigs).length} trip prep rigs incl. size sets, ${book.rigs.length} Rig Book rigs, ${bookSets} Rig Book size sets), ${types.size} part types, ${Object.keys(parts.types).length} explained`);
if (warns) console.log(`${warns} Rig Book mismatch(es) to fix in the Rig Book (shown as drawn; not failures here)`);
if (fails) { console.log(`${fails} problem(s)`); process.exit(1); }
console.log('rig art: all checks passed');

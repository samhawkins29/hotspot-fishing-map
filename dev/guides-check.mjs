// Checks the guides (Plan > Guides): data/guides/index.json and one data/guides/<id>.json per guide.
//   node dev/guides-check.mjs
// - every guide in the index has a file whose id matches, with title, summary and sections
// - every block uses a known type; picks have options with blocks
// - every source a block cites is in the guide's sources map, with a title, type and link
// - a port list covers every inlet once, so it can follow "Leaving from"
// - rig ids exist in data/tackle.json or Samuel's Rig Book (data/rigbook.json)
// - rules ids exist in data/fish-rules.json; links to other guides point at guides in the index (warning if not)
// - no size/bag/season limits typed into guide text (they come only from data/fish-rules.json)
// - any guide with a rules or fwc block, or that talks about rules, shows the FWC disclaimer
// - every guide renders to HTML with no "undefined"
import { readFileSync, existsSync } from 'node:fs';
import { guideHTML } from '../js/guides.js';
import { INLETS } from '../js/inlets.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const index = read('data/guides/index.json');
const tackle = read('data/tackle.json');
const book = existsSync(new URL('../data/rigbook.json', import.meta.url)) ? read('data/rigbook.json') : { rigs: [] };
const fishRules = read('data/fish-rules.json');
const bookIds = new Set(book.rigs.map((r) => r.id));
const ids = new Set(index.guides.map((g) => g.id));
let fails = 0, warns = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };
const warn = (m) => { warns++; console.log('warn', m); };

const BLOCK_KEYS = new Set(['h', 'p', 'list', 'steps', 'table', 'tip', 'warn', 'verdict', 'fwc', 'rigs', 'rules', 'region', 'pick', 'guide', 'src']);
const SRC_TYPES = new Set(['agency', 'academic', 'magazine', 'guide', 'project', 'forum', 'video']);
const LIMIT = /\b\d+\s*(?:-|to)?\s*\d*\s*(?:inch|inches|in\.)\s*(?:fork|total|minimum)|\bbag limit\b|\bper person\b|\bper vessel\b|\bper boat\b/i;

function checkBlocks(blocks, where, g, seen) {
  if (!Array.isArray(blocks) || !blocks.length) fail(`${where}: no blocks`);
  (blocks || []).forEach((b, i) => {
    const at = `${where}[${i}]`;
    const keys = Object.keys(b);
    if (!keys.length) fail(`${at}: empty block`);
    for (const k of keys) if (!BLOCK_KEYS.has(k)) fail(`${at}: unknown block type "${k}"`);
    if (b.table && (!b.table.head?.length || !b.table.rows?.every((r) => r.length === b.table.head.length))) fail(`${at}: table rows must match head`);
    for (const s of b.src || []) {
      if (!g.sources?.[s]) fail(`${at}: unknown source ${s}`);
      else seen.add(s);
    }
    for (const r of b.rigs || []) if (!tackle.rigs[r] && !bookIds.has(r)) fail(`${at}: unknown rig ${r} (not in tackle.json or rigbook.json)`);
    for (const r of b.rules || []) if (!fishRules.species[r]) fail(`${at}: no fish rules for ${r}`);
    if (b.region && (!b.rules || !['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN'].includes(b.region))) fail(`${at}: region needs rules and a region id`);
    if (b.guide && !ids.has(b.guide.id)) warn(`${at}: links to guide "${b.guide.id}" that isn't in index.json (link is hidden until it is)`);
    if (b.pick) {
      if (!b.pick.key || !b.pick.label || !b.pick.options?.length) fail(`${at}: pick needs key, label, options`);
      const optIds = new Set();
      for (const o of b.pick.options || []) {
        if (!o.id || !o.label) fail(`${at}: pick option needs id and label`);
        if (optIds.has(o.id)) fail(`${at}: duplicate pick option ${o.id}`);
        optIds.add(o.id);
        checkBlocks(o.blocks, `${at}.pick.${o.id}`, g, seen);
      }
      // a port list follows "Leaving from", so every inlet must lead to exactly one port
      if (b.pick.key === 'port') {
        const near = b.pick.options.flatMap((o) => o.near || []);
        for (const i of INLETS) if (near.filter((n) => n === i.id).length !== 1) fail(`${at}: inlet ${i.id} is in ${near.filter((n) => n === i.id).length} ports, needs 1`);
        // a port with a `state` waits for the map to reach it: its inlets may not exist yet, and then it must not show
        for (const o of b.pick.options) for (const n of o.near || []) if (!o.state && !INLETS.some((i) => i.id === n)) fail(`${at}: no inlet ${n}`);
        const html = guideHTML({ ...g, sections: [{ id: 'x', title: 'x', blocks: [b] }] }, { tackle: { rigs: [] }, index, picks: {}, open: new Set(['x']) });
        for (const o of b.pick.options) if (html.includes(`value="${o.id}"`) !== (o.near || []).some((n) => INLETS.some((i) => i.id === n))) fail(`${at}: ${o.id} shows without an inlet on the map, or is missing`);
      }
    }
  });
}

const walk = (o, path) => {
  if (typeof o === 'string') { if (LIMIT.test(o)) fail(`limit-like text at ${path}: ${o.slice(0, 90)}`); return; }
  if (Array.isArray(o)) o.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
};

for (const entry of index.guides) {
  if (!/^[a-z0-9_-]+$/.test(entry.id)) { fail(`bad guide id ${entry.id}`); continue; }
  if (!entry.title || !entry.summary) fail(`index ${entry.id}: needs title and summary`);
  const file = `data/guides/${entry.id}.json`;
  if (!existsSync(new URL(`../${file}`, import.meta.url))) { fail(`missing ${file}`); continue; }
  const g = read(file);
  if (g.id !== entry.id) fail(`${file}: id ${g.id} doesn't match index`);
  if (!g.title || !g.sections?.length) fail(`${file}: needs title and sections`);
  for (const [k, s] of Object.entries(g.sources || {})) {
    if (!s.title || !s.url) fail(`${file}: source ${k} needs title and url`);
    if (!SRC_TYPES.has(s.type)) fail(`${file}: source ${k} has bad type ${s.type}`);
  }
  const secIds = new Set();
  const seen = new Set();
  for (const s of g.sections || []) {
    if (!s.id || !s.title) fail(`${file}: section needs id and title`);
    if (secIds.has(s.id)) fail(`${file}: duplicate section ${s.id}`);
    secIds.add(s.id);
    checkBlocks(s.blocks, `${entry.id}.${s.id}`, g, seen);
  }
  for (const k of Object.keys(g.sources || {})) if (!seen.has(k)) warn(`${file}: source ${k} is never cited`);
  walk(g, entry.id);
  const text = JSON.stringify(g);
  const hasRules = /"(rules|fwc)":/.test(text);
  if (/\b(size limit|season|license|FWC)\b/i.test(text) && /\brules?\b/i.test(text) && !hasRules) warn(`${file}: mentions rules but has no fwc block (shows the confirm-with-FWC disclaimer)`);
  let html = '';
  try { html = guideHTML(g, { tackle, book, index: ids, picks: {} }); } catch (e) { fail(`${file}: render threw ${e.message}`); }
  if (/undefined|\[object Object\]/.test(html)) fail(`${file}: rendered HTML contains undefined/[object Object]`);
  if (hasRules && !/Fish Rules app|MyFWC/i.test(html)) fail(`${file}: rules shown without the FWC confirm disclaimer`);
  console.log(`ok ${entry.id}: ${g.sections.length} sections, ${Object.keys(g.sources || {}).length} sources, ${Math.round(html.length / 1024)} KB of HTML`);
}

console.log(fails ? `\n${fails} problem(s), ${warns} warning(s)` : `\nAll guide checks passed (${index.guides.length} guides, ${warns} warning(s))`);
process.exit(fails ? 1 : 0);

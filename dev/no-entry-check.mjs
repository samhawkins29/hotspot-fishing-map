// State and federal waters nobody, or no motorboat, may enter (tools/no_entry_2026_12 ids fwc_ and fed_, tools/keys_2026_12/key_west_bases.py ids navy_, in data/closed-areas.json):
// every outline has a rule, a source and a date; no bay hot spot scores inside while it is closed; the ones closed part of the
// year score again when open; no public ramp sits inside; a tap says it is closed. Prints how many showed hot spots before.
// Run: node dev/no-entry-check.mjs
import { readFileSync } from 'node:fs';
import { inshoreHarness, root } from './inshore-check.mjs';
import { compileClosedAreas, areaIndexAt, stayOutAt } from '../js/closed-areas.js';

const J = (f) => JSON.parse(readFileSync(new URL(f, root)));
const data = J('data/closed-areas.json'), rules = J('data/hotspot-rules.json');
const ours = data.areas.filter((a) => /^(fwc|fed|navy)_/.test(a.id));
let fail = 0;
const check = (label, ok, got = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${got === '' ? '' : `(${got})`}`); if (!ok) fail++; };
check('every outline has a known rule, a source and a date', ours.length >= 50 && ours.every((a) => ['no_entry', 'no_motorboats', 'no_stopping'].includes(a.rule) && data.rules[a.rule] && /2026-/.test(a.cite) && a.source && a.text), ours.length);

const only = compileClosedAreas({ ...data, areas: ours }, rules);
const inside = J('data/ramps.json').ramps.filter((r) => areaIndexAt(only, r.lon, r.lat) >= 0);
check('no ramp inside', !inside.length, inside.map((r) => r.name).join(', '));

const ids = Object.keys(J('data/inshore-rules.json').species);
const h = await inshoreHarness({ selected: ids });
const files = globalThis.fetch;
const before = await (async () => { // the same model with these areas taken out
  const { initInshore } = await import('../js/inshore.js');
  globalThis.fetch = async (u) => (String(u).endsWith('closed-areas.json') ? { ok: true, status: 200, json: async () => ({ ...data, areas: data.areas.filter((a) => !ours.includes(a)) }) } : files(u));
  const ins = await initInshore(h.map, { hotspots: h.hs, base: 'data/', getSST: async () => null, getModInputs: async () => null, getTides: async () => null, now: () => Date.now() });
  globalThis.fetch = files;
  return ins._debug;
})();
const all = compileClosedAreas(data, rules);
let leaks = 0, reopened = 0, seasonal = 0, tapped = 0, tapOk = 0;
const showed = [];
for (const [k, a] of only.areas.entries()) {
  const cells = (await h.cellsIn(a.bbox)).filter((c) => areaIndexAt(only, c.lon, c.lat) === k && all.areas[areaIndexAt(all, c.lon, c.lat)].id === a.id);
  if (!cells.length) continue;
  const shut = a.months || [1, 4, 7, 10], open = a.months ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => !a.months.includes(m)) : [];
  const top = async (dbg, months) => {
    let mx = 0, who = '';
    const tiles = new Map();
    for (const c of cells) { const t = `${c.tile.ox},${c.tile.oy}`; if (!tiles.has(t)) tiles.set(t, []); tiles.get(t).push(c); }
    for (const list of tiles.values()) {
      const b = [list[0].lon, list[0].lat, list[0].lon, list[0].lat];
      for (const t of dbg.tilesIn(...b)) {
        const tile = await dbg.loadTile(t);
        if (tile.ox !== list[0].tile.ox || tile.oy !== list[0].tile.oy) continue;
        for (const m of months) for (const id of ids) { const s = dbg.scoreTile(tile, id, m); for (const c of list) if (s[c.i] > mx) { mx = s[c.i]; who = `${id} month ${m}`; } }
      }
    }
    return [mx, who];
  };
  const [now] = await top(h.dbg, shut), [was, who] = await top(before, shut);
  if (now > 0) { leaks++; console.log('  leak', a.id, now); }
  if (was >= 40) showed.push(`${a.name}: ${who}, ${was}`);
  if (open.length && (await top(before, open))[0] > 0) { seasonal++; if ((await top(h.dbg, open))[0] > 0) reopened++; }
  h.hs.month = shut[0]; h.view.zoom = 11;
  const card = await h.ins.explainAt(cells[0].lon, cells[0].lat);
  h.view.zoom = 0; tapped++;
  if (/Closed area|Restricted area/.test(card?.html || '') && card.html.includes(a.name.replace(/'/g, '&#39;').slice(0, 5))) tapOk++;
}
check('no hot spot inside while closed', leaks === 0, `${leaks} leaks`);
check('closed part of the year: scores again when open', seasonal > 0 && reopened === seasonal, `${reopened} of ${seasonal}`);
check('a tap says it is closed', tapOk === tapped, `${tapOk} of ${tapped}`);
console.log(`\nShowed a hot spot (40 or more) while closed, before this list: ${showed.length} of ${tapped} with bay cells\n  ${showed.join('\n  ')}`);
// Key West: boats may pass through Fleming Key Cut and the Bight channel, so those never say "no entry"
const at = (la, lo, m = 1) => stayOutAt(all, lo, la, new Date(2027, m - 1, 15))?.tag || '';
const cuts = [[24.5671, -81.7953], [24.5664, -81.7920], [24.5678, -81.7980], [24.5637, -81.8007]].map(([a, b]) => at(a, b));
check('Fleming Key Cut and Key West Bight: pass through, no stopping', cuts.every((t) => t === 'no stopping'), cuts.join(', '));
check('Fleming Key and the Boca Chica airfield zone: no entry', at(24.5765, -81.8005) === 'no entry' && at(24.6, -81.6955) === 'no entry');
check('open water off Key West, and a no-take reef, say nothing', at(24.59, -81.82) === '' && at(24.50, -81.70) === '');
const winter = data.areas.find((a) => a.months?.includes(1) && !a.months.includes(7) && ['no_entry', 'no_motorboats'].includes(a.rule)), W = compileClosedAreas({ ...data, areas: [winter] }, rules);
const [wx, wy] = [winter.ring.reduce((s, p) => s + p[0], 0) / winter.ring.length, winter.ring.reduce((s, p) => s + p[1], 0) / winter.ring.length];
if (areaIndexAt(W, wx, wy) === 0) check('a winter zone speaks up in January, not in July', stayOutAt(W, wx, wy, new Date(2027, 0, 15)) && !stayOutAt(W, wx, wy, new Date(2027, 6, 15)), winter.name);
if (fail) { console.log(`${fail} failed`); process.exit(1); }

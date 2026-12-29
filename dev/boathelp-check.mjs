// Tools > Boat trouble (docs/BOAT-HELP.md): every step has a source we list, the safety steps are there and in order,
// the notes fit the boat and engine picked, and an old position is never read out as where you are now.
// Run: node dev/boathelp-check.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.dispatchEvent ||= () => true;
const { mine, stepNotes, sourcesFor, script, CALLS } = await import('../js/boathelp.js');
const { loadBoat, saveBoat } = await import('../js/boat.js');
const { iconSVG } = await import('../js/icons.js');
const d = JSON.parse(readFileSync('data/boat-help.json', 'utf8'));
const T = Object.fromEntries(d.troubles.map((t) => [t.id, t]));
const all = d.troubles.flatMap((t) => t.steps.map((s, i) => ({ t: t.id, i, s, at: `${t.id} step ${i + 1}` })));

// sources: known, complete, all used
const used = new Set();
const src = (ids, at) => { assert.ok(ids?.length, `${at}: no source`); for (const id of ids) { assert.ok(d.sources[id], `${at}: unknown source ${id}`); used.add(id); } };
for (const { s, at } of all) src(s.src, at);
for (const c of [...d.care, ...Object.values(d.schedule), ...d.kit]) src(c.src, c.title || 'schedule');
src(d.callSrc, 'call');
for (const b of d.boats) { if (b.notes) src(b.src, b.name); else assert.ok(b.about, `${b.name}: say what we haven't read`); for (const id of b.src) used.add(id); }
for (const [id, s] of Object.entries(d.sources)) {
  assert.ok(s.title && /^https:\/\//.test(s.url) && /^[A-F]$/.test(s.grade), `source ${id} is incomplete`);
  assert.ok(used.has(id), `source ${id} is never used`);
}

// keys point at something
const engines = new Set(d.engines.map((e) => e.id)), notes = new Set(d.boats.flatMap((b) => Object.keys(b.notes || {})));
for (const { s, at } of all) {
  for (const e of Object.keys(s.eng || {})) assert.ok(engines.has(e), `${at}: engine ${e}`);
  if (s.boat) assert.ok(notes.has(s.boat), `${at}: no boat has a "${s.boat}" note`);
  if (s.see) assert.ok(s.see === 'call' || T[s.see], `${at}: see ${s.see}`);
}
const asked = new Set(all.map(({ s }) => s.boat).filter(Boolean));
for (const n of notes) assert.ok(asked.has(n), `boat note "${n}" never shows`);
for (const t of d.troubles) { assert.ok(t.title && t.sub && t.icon && t.end, `${t.id} is incomplete`); assert.ok(iconSVG(t.icon), `${t.id}: icon ${t.icon}`); }
const ids = d.kit.flatMap((g) => g.items.map(([id]) => id));
assert.equal(new Set(ids).size, ids.length, 'kit ids are unique');
for (const [e, k] of Object.entries(d.kitEngine)) { assert.ok(engines.has(e)); for (const id of Object.keys(k)) assert.ok(ids.includes(id), `kit note ${id}`); }
assert.ok(!/undefined|TODO|—/.test(JSON.stringify(d)), 'no leftovers or em dashes in the words');

// safety
const at = (t, re) => T[t].steps.findIndex((s) => re.test(s.do));
for (const t of ['fire', 'water']) { const i = T[t].steps.findIndex((s) => s.see === 'call'); assert.ok(i >= 0 && i <= 2, `${t}: the call comes in the first three steps`); assert.ok(T[t].call, t); }
assert.ok(at('fire', /MAYDAY/) < at('fire', /Fight it/), 'call before fighting a fire');
for (const t of ['crank', 'start', 'dies']) { assert.match(T[t].steps[0].do, /drift/, t); assert.match(T[t].steps[1].do, /Smell gas/, `${t}: gas check before anything with the key`); }
for (const { s, at: where } of all) {
  if (/under the engine cover|\bprop\b|spark plugs/i.test(`${s.do}`)) assert.ok(s.warn, `${where}: needs a moving parts or hot engine warning`);
  if (/battery (cables|terminals|switch)/i.test(s.do)) assert.match(s.warn || '', /engine is running/, `${where}: battery warning`);
}

// notes fit the boat; nothing hidden when the engine isn't picked
saveBoat({ make: 'cobia320', engineMake: 'suzuki', engines: 2 });
assert.deepEqual([loadBoat().make, loadBoat().engineMake, loadBoat().engines], ['cobia320', 'suzuki', 2], 'boat is kept');
const me = mine(d, loadBoat()), hot = T.hot.steps[0];
assert.deepEqual(stepNotes(hot, me, d).map((n) => n.who), ['Suzuki']);
assert.equal(stepNotes(hot, mine(d, {}), d).length, Object.keys(hot.eng).length, 'no engine picked: every brand shows');
assert.ok(stepNotes(T.crank.steps.find((s) => s.boat === 'parallel'), me, d).some((n) => n.who === 'Cobia 320 CC'));
assert.ok(!stepNotes(T.oil.steps.at(-1), mine(d, { engines: 1 }), d).some((n) => n.who === 'Two engines'), 'no twin advice on a single');
assert.ok(sourcesFor(T.crank, me).includes('cobbat'));

// the radio call
const now = 1e12, pos = { lat: 30.21, lon: -80.62, t: now };
for (const k of Object.keys(CALLS)) for (const p of [pos, null]) assert.ok(!/undefined|null|NaN/.test(script(k, { pos: p, now }).join(' ')), k);
assert.match(script('mayday', { pos, now }).join(' '), /^MAYDAY, MAYDAY, MAYDAY.*My position is 30° 12\.600' N/);
assert.match(script('mayday', { pos: { ...pos, t: now - 11 * 60000 }, now }).join(' '), /last known position, 11 min ago/, 'an old position says it is old');
console.log(`Boat trouble ok: ${d.troubles.length} lists, ${all.length} steps, ${Object.keys(d.sources).length} sources, ${ids.length} kit items`);

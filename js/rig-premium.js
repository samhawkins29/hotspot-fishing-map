// Everyday or premium: the same rig drawn with better parts (data/rig-premium.json). No DOM here, so
// dev/rig-premium-check.mjs can test it in Node. Drawing and cards live in js/rig-art.js.
//
// Samuel's wording rule (Dec 22): the everyday rig must never sound second-rate. Premium is "just a little bit better".
//
// premiumRig(data, 'tackle:kingfish_stinger', art, sizeId) -> { art, swaps, note } | { same } | null
//   art: a copy of the drawing with the swapped parts marked `premium: { ... }`; the original is never changed

const HOOK = /(?:No\.\s*(\d+)|(\d+)\/0)/g;
/** Hook sizes on one scale: 4/0 = 4, No. 1 = 0, No. 4 = -3. */
export function hookSizes(size) { return [...String(size || '').matchAll(HOOK)].map((m) => (m[2] ? Number(m[2]) : 1 - Number(m[1]))); }
/** Every lb number in a size, both ends of a range ("30-40 lb" -> [30, 40]). */
export function lbSizes(size) {
  return [...String(size || '').matchAll(/(\d+)(?:\s*-\s*(\d+))?\s*lb/g)].flatMap((m) => [m[1], m[2]].filter(Boolean).map(Number));
}
/** Brands that make this size (a brand with no size range listed always shows). Empty: no brand we found makes it. */
export function brandsFor(up, size) {
  return up.brands.filter((b) => {
    if (b.lo == null) return true;
    const v = b.unit === 'hook' ? hookSizes(size) : lbSizes(size);
    return !v.length || v.some((x) => x >= b.lo && x <= b.hi);
  });
}

const cite = (data, ids) => [...new Set((ids || []).filter(Boolean))].map((id) => data.sources[id]).filter(Boolean);

function partAt(parts, at) {
  const m = String(at).match(/^(\d+)(?:b(\d+))?$/);
  const p = m && parts[Number(m[1])];
  return m && m[2] != null ? p?.branch?.parts?.[Number(m[2])] : p;
}

export function premiumRig(data, key, rig, sizeId = null) {
  const spec = data?.rigs?.[key];
  if (!spec || !rig?.parts?.length) return null;
  if (spec.same) return { same: spec.same, src: cite(data, spec.src) };
  const set = spec.sizes?.[sizeId] || spec;
  const art = JSON.parse(JSON.stringify(rig));
  const swaps = [];
  const info = (use, size) => { const u = data.upgrades[use]; return { name: u.name, better: u.better, tip: u.tip || '', brands: brandsFor(u, size), src: cite(data, [...u.src, ...brandsFor(u, size).map((b) => b.src)]) }; };
  // wire is cut to a length, so each piece of wire gets its own line, named by what it is
  const add = (use, size, length, label = '') => {
    const id = `${use}|${size || ''}|${label ? `${length || ''}|${label}` : ''}`;
    const had = swaps.find((s) => s.id === id);
    if (had) { had.count++; return; }
    swaps.push({ id, count: 1, size: size || '', length: length || '', ...info(use, size), ...(label ? { name: label } : {}) });
  };
  for (const s of set.swap || []) for (const at of s.at) {
    const p = partAt(art.parts, at);
    if (!p) continue;
    // a size set can turn a fluorocarbon leader into mono (or the other way): the upgrade then doesn't apply
    const only = data.upgrades[s.use].on;
    if (only && (s.type || p.type) !== only) continue;
    if (!brandsFor(data.upgrades[s.use], s.size ?? p.size).length) continue;
    for (const k of ['type', 'label', 'size', 'length']) if (s[k] !== undefined) p[k] = s[k];
    // the Rig Book's note and chart match describe the everyday part
    delete p.notes;
    if (s.size !== undefined) { delete p.sizeFrom; }
    p.premium = info(s.use, p.size);
    add(s.use, p.size, p.length, p.type === 'wire' ? p.label : '');
  }
  for (const s of set.joints || []) for (const at of s.at) {
    const c = art.connections[Number(at)];
    if (!c) continue;
    for (const k of ['type', 'name', 'size', 'sizeFrom', 'notes']) if (s[k] !== undefined) c[k] = s[k];
    if (s.use) { c.premium = info(s.use, c.size); add(s.use, s.size); }
  }
  return { art, swaps, note: (spec.sizes?.[sizeId]?.note ?? spec.note) || '', src: cite(data, spec.src),
    titanium: swaps.some((s) => /titanium/i.test(s.name) && !/cork/i.test(s.name)) };
}

/** "Titanium wire, 30-40 lb: AFW Titanium Tooth Proof or Knot 2 Kinky" for a list or the print sheet. */
export function swapLine(s) {
  const size = s.size && s.size.replace(/^Rated above \d+ lb, e\.g\. /, '');
  return `${s.name}${size ? `, ${size}` : ''}${s.length ? `, ${s.length}` : ''}: ${s.brands.map((b) => b.name).join(' or ')}`;
}

// ---- One choice for every rig, kept on the device ----
const BUILD_KEY = 'hotspot.rigbuild.v1';
let build = null, dataP = null, DATA = null;
export function getBuild() {
  if (!build) { try { build = localStorage.getItem(BUILD_KEY) === 'premium' ? 'premium' : 'everyday'; } catch { build = 'everyday'; } }
  return build;
}
export function setBuild(v) {
  build = v === 'premium' ? 'premium' : 'everyday';
  try { localStorage.setItem(BUILD_KEY, build); } catch { /* storage blocked: kept for this visit */ }
}
/** Load data/rig-premium.json once. Optional: without it the rigs show as everyday, with no switch. */
export function loadPremium() {
  if (!dataP) dataP = fetch('data/rig-premium.json').then((r) => { if (!r.ok) throw new Error('rig-premium ' + r.status); return r.json(); })
    .then((j) => { DATA = j; return j; }).catch(() => { dataP = null; return null; });
  return dataP;
}
/**
 * What to draw for a rig with the choice in effect: { art, build }. Pass build to rigArtHTML as opts.build
 * (the Everyday / Premium switch and the list of better parts); undefined when the data isn't loaded.
 */
export function buildView(key, art, sizeId = null) {
  const r = art && premiumRig(DATA, key, art, sizeId);
  if (!r) return { art };
  if (r.same) return { art, build: { same: r.same, src: r.src } };
  const on = getBuild();
  return { art: on === 'premium' ? r.art : art, build: { on, names: DATA.names, ...(on === 'premium' ? { swaps: r.swaps, note: r.note, src: r.src, titanium: r.titanium } : {}) } };
}

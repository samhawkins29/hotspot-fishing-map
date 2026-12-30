// Trip prep engine: turns the tackle knowledge base (data/tackle.json) plus the hot spot rules
// (data/hotspot-rules.json) into a rundown for one trip: date, region and up to 4 fish.
// No DOM here, so dev/tackle-check.mjs can test it in Node. Rendering lives in js/tripprep.js.
//
// Size, bag and season limits never come from here; js/tripprep.js adds the daily FWC/NOAA block.

import { STATES } from './staterules.js';
import { SEASON_GATE, SEASON_HOT, SEASON_SLOW_BELOW } from './hotspot-engine.js';

export const MAX_FISH = 4;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NEW_WATER = new Set(Object.keys(STATES)); // no seasons, depths or temperatures tested there yet, so none is given
const GULF = new Set(['SW', 'BIGBEND', 'PAN', ...NEW_WATER]);
const uniq = (a) => [...new Set(a.filter(Boolean))];

/** Coast for a region id: 'gulf' or 'atlantic'. */
export const coastOf = (region) => (GULF.has(region) ? 'gulf' : 'atlantic');

/** Species tackle entry with its profile merged in (species fields win). */
export function resolveFish(kb, id) {
  const sp = kb.species?.[id];
  if (!sp) return null;
  const prof = (sp.profile && kb.profiles?.[sp.profile]) || {};
  const pick = (k) => (sp[k] !== undefined ? sp[k] : prof[k] !== undefined ? prof[k] : []);
  return {
    id,
    setups: pick('setups'), rigs: pick('rigs'), baits: pick('baits'), lures: pick('lures'),
    focus: pick('focus'), variations: pick('variations'),
    basis: sp.basis || prof.basis || 'estimate',
    sources: uniq([...(sp.sources || []), ...(sp.profile ? prof.sources || [] : [])]),
  };
}

/** Season weight (0..1) of a fish in a region for a month (1-12), from the hot spot rules. */
export function seasonOf(rulesSp, region, month) {
  const arr = rulesSp?.season?.[region];
  return Array.isArray(arr) ? arr[month - 1] || 0 : 0;
}

/** Season dot: the same four steps as the map's fish list (js/panel.js, js/hotspot-engine.js). */
export const seasonKey = (v) => (v >= SEASON_HOT ? 'peak' : v >= SEASON_SLOW_BELOW ? 'fair' : v >= SEASON_GATE ? 'slow' : 'off');
const SEASON_TEXT = { peak: 'Hot month: the fish are around', fair: 'Fair month: some fish around', slow: 'Slow month: few fish around', off: 'Not around now' };

/** Season words for a fish this month, matching the map. best = its best month in the region, rare = hardly ever caught there. */
export function seasonWord(v, best = 1, rare = false) {
  if (rare) return { key: 'off', text: 'Rarely caught here' };
  const key = seasonKey(v);
  return { key, text: key !== 'off' && best < SEASON_SLOW_BELOW ? 'Uncommon here' : SEASON_TEXT[key] };
}

/** Best months in a region, like "Nov–Mar", or ''. */
export function bestMonths(rulesSp, region) {
  const arr = rulesSp?.season?.[region];
  if (!Array.isArray(arr)) return '';
  const top = Math.max(...arr);
  if (top < 0.4) return '';
  const runs = [];
  for (let m = 0; m < 12; m++) {
    if (arr[m] < top * 0.8) continue;
    const last = runs.at(-1);
    if (last && last[1] === m - 1) last[1] = m; else runs.push([m, m]);
  }
  if (runs.length > 1 && runs[0][0] === 0 && runs.at(-1)[1] === 11) { const f = runs.shift(); runs.at(-1)[1] = f[1] + 12; }
  if (!runs.length || runs.length > 3 || (runs.length === 1 && runs[0][1] - runs[0][0] >= 11)) return runs.length ? 'all year' : '';
  return runs.map(([a, b]) => (a === b ? MONTHS[a] : `${MONTHS[a]}–${MONTHS[b % 12]}`)).join(', ');
}

/** Fish list for the picker: fish of a kind, sorted by how much they're around. */
export function fishForKind(kb, rules, kind, region, month) {
  const k = kb.kinds?.[kind];
  const out = [];
  for (const sp of rules.species || []) {
    if (!kb.species[sp.id]) continue;
    const inKind = !k || k.groups.includes(sp.group) || (k.also || []).includes(sp.id);
    if (!inKind) continue;
    out.push({ id: sp.id, name: sp.common_name.replace(/\s*\(.*\)$/, ''), group: sp.group, season: seasonOf(sp, region, month) });
  }
  return out.sort((a, b) => b.season - a.season || a.name.localeCompare(b.name));
}

/** Which kind of trip a fish group most belongs to. */
export function kindOfGroup(group) {
  return { offshore_pelagic: 'offshore', reef_bottom: 'reef', coastal_pelagic: 'nearshore', inshore: 'inshore' }[group] || 'offshore';
}

// drop internal source codes like "(source fs_hst_grant)" or "(tht_slow_wahoo, CJFL)" from library notes
const cleanNote = (t) => String(t || '').replace(/\s*\((?:source\s+)?[a-z0-9]+_[a-z0-9_]+[^)]*\)/gi, '').replace(/\s+\./g, '.').trim();
const inMonths = (months, m) => !Array.isArray(months) || !months.length || months.includes(m);

// Someone who won a tournament on this fish goes ahead of the rest (Samuel, Dec 24); wins are checked in published results.
const wonOn = (e, id) => (e.wins || []).filter((w) => w.species === id).sort((a, b) => b.year - a.year)[0] || null;

// Captain tips (data/expert-tips.json, optional): rules in docs/EXPERT-TIPS.md. Hide tips under review as
// conflicts or retired and experts whose owner review is pending. Zero trust (Samuel, Dec 20): when grades
// (data/tip-grades.json) are loaded, only tips graded use (C or better) are shown. Tips never change limits or scores.
// A tip from another area shows after the local ones, with the captain's port, where data/shared-howto.json says season, depth,
// bait and water match (docs/SHARED-HOWTO.md).
const TIP_ORDER = { rig: 0, tackle: 1, bait: 2, technique: 3, depth: 4, timing: 5, location: 6, fight: 7, release: 8, boat_handling: 9, safety: 10 };
export function tipsFor(tips, id, region, month, max = 4, grades = tips?.grades) {
  if (!tips?.tips?.length) return [];
  const graded = grades?.tips || null;
  const experts = new Map((tips.experts || []).map((e) => [e.id, e]));
  const sources = new Map((tips.sources || []).map((x) => [x.id, x]));
  const shared = tips.shared?.tips || {}, ours = (t) => !t.regions?.length || t.regions.includes(region);
  const port = (e) => String(e.home_port || '').replace(/^Fishes |,? (FL|AL|MS|LA|TX)\b| ?\([^)]*\)|;.*/g, '').trim();
  return tips.tips
    .filter((t) => (t.species || []).includes(id))
    .filter((t) => !graded || graded[t.id]?.use)
    .filter((t) => !['conflicts', 'retired'].includes(t.review?.status))
    .filter((t) => { const e = experts.get(t.expert_id); return e && e.owner_review_status !== 'pending'; })
    .filter((t) => (ours(t) ? !t.months?.length || t.months.includes(month) : shared[t.id]?.[id]?.[region]?.includes(month)))
    .map((t) => ({ t, rank: (ours(t) ? 0 : 100) + (t.regions?.includes(region) ? 0 : 10) + (TIP_ORDER[t.category] ?? 11) + (t.review?.status === 'agrees' ? -0.5 : 0) - (wonOn(experts.get(t.expert_id), id) ? 1 : 0) - (graded ? graded[t.id].score / 1000 : 0) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, max)
    .map(({ t }) => ({
      who: experts.get(t.expert_id).name, from: ours(t) ? '' : port(experts.get(t.expert_id)), won: wonOn(experts.get(t.expert_id), id), summary: t.summary || '', claim: t.claim || '', quote: t.quote || '',
      category: t.category, source: (t.source_ids || []).map((x) => sources.get(x)).find((x) => x?.url) || null,
      grade: graded ? graded[t.id].grade : null, label: graded ? graded[t.id].label : null,
      id: t.id, species: t.species, regions: t.regions || [], months: t.months || [],
    }));
}

// Rig Book rigs (data/rigbook.json, optional; copied from Samuel's Rig Book by tools/import_rigbook.py).
// Samuel's own rigs first, then rigs where this fish is the main target, then popular before captain before advanced.
const TIER_ORDER = { popular: 0, captain: 1, advanced: 2 };
export function rigBookFor(book, id, region, max = 3) {
  if (!book?.rigs?.length) return [];
  return book.rigs
    .filter((r) => (r.species || []).includes(id) && (!r.regions?.length || r.regions.includes(region)))
    .map((r) => ({ r, rank: (r.origin === 'samuel' ? 0 : 10) + Math.min(r.species.indexOf(id), 3) + (TIER_ORDER[r.tier] ?? 1) * 0.5 }))
    .sort((a, b) => a.rank - b.rank || a.r.name.localeCompare(b.r.name))
    .slice(0, max)
    .map(({ r }) => r);
}

/**
 * A Rig Book rig drawn with the size set the person picked (sizes["book:<id>"], shared by every fish). Rig Book size
 * sets are whole matched sets ({ id, label, for, parts, connections }); the first is the rig as written ("Full range").
 * Adds sizeId, sizeLabel (empty for the full range), sizeFor and sizeSets (for the drop-down).
 */
export function bookRigSized(r, pick) {
  if (!r?.sizes?.length) return r;
  const s = r.sizes.find((x) => x.id === pick) || r.sizes[0];
  return { ...r, parts: s.parts, connections: s.connections, sizeId: s.id, sizeFor: s.for || '',
    sizeLabel: s.id === r.sizes[0].id ? '' : s.label, sizeSets: r.sizes.map(({ id, label, for: f }) => ({ id, label, for: f })) };
}

// Forum, club and store tips (data/community-tips.json + data/tip-grades.json, optional). Zero trust: only tips
// whose grade says use (score 40+, not disputed) are shown, best score first. Rules in docs/TIP-TRUST.md.
export function anglerTipsFor(com, grades, id, region, month, max = 2) {
  if (!com?.tips?.length || !grades?.tips) return [];
  const posters = new Map((com.posters || []).map((p) => [p.id, p]));
  const comms = new Map((com.communities || []).map((c) => [c.id, c]));
  const sources = new Map((com.sources || []).map((x) => [x.id, x]));
  return com.tips
    .map((t) => ({ t, g: grades.tips[t.id] }))
    .filter(({ t, g }) => g?.use && (t.species || []).includes(id))
    .filter(({ t }) => !t.regions?.length || t.regions.includes(region))
    .filter(({ t }) => !t.months?.length || t.months.includes(month))
    .sort((a, b) => (b.t.regions?.includes(region) ? 1 : 0) - (a.t.regions?.includes(region) ? 1 : 0) || b.g.score - a.g.score)
    .slice(0, max)
    .map(({ t, g }) => {
      const p = posters.get(t.poster_id) || {};
      const src = (t.source_ids || []).map((x) => sources.get(x)).find((x) => x?.url) || null;
      return {
        who: p.name || p.handle || 'An angler', where: comms.get(src?.community_id)?.name || '',
        grade: g.grade, label: g.label, summary: t.summary || '', claim: t.claim || '', quote: t.quote || '',
        category: t.category, source: src, id: t.id, species: t.species, regions: t.regions || [], months: t.months || [],
      };
    });
}

// How-to guides (data/guides/<id>.json, Plan > Guides) that fit a fish, picked from its rigs, rods and group.
export const GUIDE_TITLES = {
  'slow-pitch': 'Slow pitch jigging', 'jigging-styles': 'Jigging styles', 'bottom-fishing': 'Bottom fishing',
  'deep-dropping': 'Deep dropping', trolling: 'Trolling', 'kite-fishing': 'Kite fishing', 'live-bait': 'Live bait',
  'fishing-styles': 'Ways to fish', swordfish: 'Swordfish', grouper: 'Grouper, every kind', sailfish: 'Sailfish', marlin: 'Blue and white marlin',
};
/** Fish with a guide of their own (data/guides/). The fish card and trip prep link to it. */
export const FISH_GUIDES = { swordfish: 'swordfish', sailfish: 'sailfish', blue_marlin: 'marlin', white_marlin: 'marlin',
  ...Object.fromEntries(['gag', 'red_grouper', 'black_grouper', 'scamp', 'goliath_grouper', 'snowy_grouper', 'yellowedge_grouper', 'yellowfin_grouper', 'red_hind', 'rock_hind', 'graysby'].map((id) => [id, 'grouper'])) };
export function guidesFor(f) {
  const g = new Set();
  const rigIds = new Set([...(f.rigs || []).map((r) => r.id), ...(f.bookRigs || []).map((r) => r.id)]);
  const kinds = new Set((f.rigs || []).map((r) => r.kind));
  if (FISH_GUIDES[f.id]) g.add(FISH_GUIDES[f.id]);
  const deep = (f.setups || []).some((s) => s.id === 'deep_drop' || s.id === 'sword') || [...rigIds].some((id) => /deep|sword|tilefish/.test(id));
  if (deep) g.add('deep-dropping');
  else if (f.group === 'reef_bottom' || kinds.has('bottom')) g.add('bottom-fishing');
  if (rigIds.has('slow-pitch-jig')) g.add('slow-pitch');
  if ([...rigIds].some((id) => /jig/.test(id) && id !== 'slow-pitch-jig' && id !== 'jig_soft' && id !== 'jighead_shrimp' && id !== 'pompano_jig')) g.add('jigging-styles');
  if (kinds.has('troll') || (f.troll || []).length) g.add('trolling');
  if (rigIds.has('kite_bait') || [...rigIds].some((id) => /kite/.test(id))) g.add('kite-fishing');
  if (kinds.has('live') || rigIds.has('sabiki')) g.add('live-bait');
  return [...g].slice(0, 4).map((id) => ({ id, title: GUIDE_TITLES[id] }));
}

/**
 * Size options for a rig (light / standard / heavy and so on). Each size has matched parts: hook, leader, line and
 * weight together. Default: the size the person picked for this fish (sizes[`${fish}:${rig}`]), else the size whose
 * `fish` list has this fish, else the rig's default_size, else the first size.
 */
export function pickSize(rig, fishId, chosen = {}) {
  const sizes = rig?.sizes;
  if (!sizes?.length) return null;
  const want = chosen[`${fishId}:${rig.id}`];
  return sizes.find((s) => s.id === want)
    || sizes.find((s) => (s.fish || []).includes(fishId))
    || sizes.find((s) => s.id === rig.default_size)
    || sizes[0];
}
export function sizedRig(rig, fishId, chosen = {}) {
  const size = pickSize(rig, fishId, chosen);
  if (!size) return rig;
  return { ...rig, parts: size.parts, art: size.art || rig.art, size: size.id, sizeLabel: size.label, sizeFor: size.for || '', basis: size.basis || rig.basis,
    sources: [...new Set([...(rig.sources || []), ...(size.sources || [])])] };
}

// Look-alike fish whose rigs get mixed up (kb.compare, e.g. kingfish and wahoo): a side-by-side table, plus who each
// rig is for. Depth and water temp come from the hot spot rules, so they never drift from the map.
export function compareFor(kb, rules, id, region = '') {
  const c = (kb.compare || []).find((x) => x.fish.includes(id));
  if (!c) return null;
  const rs = c.fish.map((f) => (rules.species || []).find((s) => s.id === f));
  const range = (o, unit) => (o?.opt_min != null && o?.opt_max != null ? `${Math.round(o.opt_min)}-${Math.round(o.opt_max)}${unit}` : '');
  const live = (NEW_WATER.has(region) ? [] : [['Best bottom depth', 'depth_ft', ' ft'], ['Best water temp', 'sst_f', ' °F']])
    .map(([what, k, unit]) => ({ what, cells: rs.map((s) => range(s?.[k], unit)) })).filter((r) => r.cells.every(Boolean));
  return { id: c.id, title: c.title, short: c.short, both: c.both, cols: c.fish.map((f) => c.cols[f]),
    rows: [...c.rows.map((r) => ({ what: r.what, cells: c.fish.map((f) => r[f]) })), ...live], rigs: c.rigs,
    sources: citedSources(kb, c.sources) };
}

// A source graded under C backs nothing on its own (docs/SOURCE-RATINGS.md, data/source-grades.json).
const USE_AT = 40;
/** Sources by id, each with its grade when the grades file is loaded (kb.source_grades). */
export function citedSources(kb, ids) {
  return ids.map((s) => (kb.sources || []).find((x) => x.id === s)).filter(Boolean)
    .map((s) => { const g = kb.source_grades?.[s.id]; return g ? { ...s, grade: g.grade, score: g.score } : s; });
}
/** A rig with its graded sources. weak: sourced, but every source is graded under C. Our own notes and the Rig Book
 *  carry no grade, so a rig that also rests on them is not called weak. */
export function gradedRig(kb, rig) {
  const cited = citedSources(kb, rig.sources || []);
  return { ...rig, cited, weak: rig.basis !== 'estimate' && cited.length > 0 && cited.every((s) => s.score != null && s.score < USE_AT) };
}

/** Rundown for one fish. */
export function fishRundown(kb, rules, id, region, month, tips = null, book = null, chosen = {}) {
  const rs = (rules.species || []).find((s) => s.id === id);
  const t = resolveFish(kb, id);
  if (!rs || !t) return null;
  const season = seasonOf(rs, region, month);
  const techniques = (rs.techniques || [])
    .filter((x) => (!x.regions || x.regions.includes(region)) && inMonths(x.months, month))
    .map((x) => x.text);
  const troll = (kb.trolling || [])
    .filter((x) => x.region === region && String(x.species).split('|').includes(id) && inMonths(x.months, month))
    .map((x) => {
      const bits = [];
      const rng = (a, b, unit) => (a != null && b != null ? `${a}-${b}${unit}` : a != null ? `${a}+${unit}` : b != null ? `up to ${b}${unit}` : '');
      const sp = rng(x.speed_kn?.min, x.speed_kn?.max, ' kt');
      const dp = rng(x.bottom_depth_ft?.min, x.bottom_depth_ft?.max, ' ft');
      const tf = rng(x.sst_f?.best_min ?? x.sst_f?.min, x.sst_f?.best_max ?? x.sst_f?.max, ' °F');
      if (sp) bits.push(sp);
      if (dp) bits.push(`over ${dp} of bottom`);
      if (tf) bits.push(`water ${tf}`);
      return { method: String(x.method || '').replace(/_/g, ' '), line: bits.join(', '), timing: x.timing || '', spread: cleanNote(x.spread_note), sources: x.sources || [] };
    });
  const isShark = /shark|bonnethead|hammerhead|mako/.test(id);
  const group = rs.group;
  const release = uniq([...(isShark ? kb.release.shark : kb.release[group] || [])]);
  let gearRule = '';
  if (group === 'reef_bottom') gearRule = kb.gear_rules.reef[region === 'KEYS' ? 'keys' : coastOf(region)]; // the Keys have both coasts' rules
  if (isShark) gearRule = kb.gear_rules.shark;
  const temp = NEW_WATER.has(region) ? null : rs.offshore_sst_f_by_region?.[region] || rs.sst_f;
  const sst = temp && rs.uses_sst_for_scoring !== false ? { min: temp.opt_min, max: temp.opt_max } : null;
  // same order as the hot spot engine: this month's depth band, then this region's, then the general one
  const band = NEW_WATER.has(region) ? null : rs.seasonal_depth?.find((x) => x.months.includes(month) && (!x.regions || x.regions.includes(region)))
    || rs.depth_ft_by_region?.[region] || rs.depth_ft;
  const depth = band ? { min: band.opt_min ?? band.min, max: band.opt_max ?? band.max } : null;
  return {
    id, name: rs.common_name, group, kind: kindOfGroup(group),
    season, seasonWord: NEW_WATER.has(region) ? { key: 'none', text: 'Season not tested here yet' } : seasonWord(season, Math.max(0, ...(rs.season?.[region] || [])), !!rules.regional_species?.regions?.[region]?.rare?.includes(id)), best: bestMonths(rs, region),
    sst, depth,
    forage: uniq((rs.forage || []).filter((f) => inMonths(f.months, month)).flatMap((f) => f.items || [])).slice(0, 4),
    focus: uniq([...t.focus, ...techniques]).slice(0, 5),
    troll,
    setups: t.setups.map((s) => ({ id: s, ...kb.setups[s] })).filter((s) => s.name),
    rigs: t.rigs.map((r) => ({ id: r, ...kb.rigs[r] })).filter((r) => r.name).map((r) => gradedRig(kb, sizedRig(r, id, chosen)))
      .sort((a, b) => a.weak - b.weak), // rigs with a well graded source first, otherwise in the order listed
    baits: t.baits, lures: t.lures, variations: t.variations,
    releaseTip: rs.release_tip || '', release, gearRule,
    tips: tipsFor(tips, id, region, month),
    bookRigs: rigBookFor(book, id, region).map((r) => bookRigSized(r, chosen[`book:${r.id}`])),
    guides: [],
    compare: compareFor(kb, rules, id, region),
    anglers: anglerTipsFor(tips?.community, tips?.grades, id, region, month),
    basis: t.basis,
    sources: citedSources(kb, t.sources),
  };
}

/** What kinds of "night before" notes a fish's rigs call for. */
function prepKinds(f) {
  const k = new Set();
  for (const r of f.rigs) {
    if (r.kind === 'troll') k.add('troll');
    if (r.id === 'sword_night') k.add('deep');
    if (r.kind === 'live' || r.id === 'sabiki') k.add('live');
    if (r.kind === 'bottom' || r.kind === 'chum') k.add(r.id.startsWith('deep') || r.id.startsWith('sword_') ? 'deep' : 'bottom');
    if (r.kind === 'surf') k.add('surf');
    if ((r.kind === 'float' || r.kind === 'lure') && f.kind === 'inshore') k.add('inshore');
  }
  if (f.setups.some((s) => s.id === 'deep_drop' || s.id === 'sword')) k.add('deep');
  return k;
}

/**
 * Whole trip: { date, month, region, regionName, coast, fish: [fishRundown...], pack, nightBefore }.
 * trip = { date: 'YYYY-MM-DD', region, fish: [ids] }; book = data/rigbook.json (optional)
 */
export function buildRundown(kb, rules, trip, tips = null, book = null) {
  const [y, m, d] = String(trip.date).split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const month = date.getMonth() + 1;
  const reg = (rules.regions || []).find((r) => r.id === trip.region) || { id: trip.region, name: STATES[trip.region]?.name || trip.region };
  const fish = (trip.fish || []).slice(0, MAX_FISH).map((id) => fishRundown(kb, rules, id, reg.id, month, tips, book, trip.sizes || {})).filter(Boolean);
  for (const f of fish) f.guides = guidesFor(f);
  // Pack list: rods, rig parts (one line per rig, deduped), bait, release gear
  const rods = [];
  const seenSetup = new Set();
  for (const f of fish) for (const s of f.setups) if (!seenSetup.has(s.id)) { seenSetup.add(s.id); rods.push({ ...s, for: fish.filter((x) => x.setups.some((y) => y.id === s.id)).map((x) => x.name) }); }
  const rigs = [];
  const seenRig = new Set();
  const rigKey = (r) => `${r.id}:${r.size || ''}`;
  for (const f of fish) for (const r of f.rigs) if (!seenRig.has(rigKey(r))) { seenRig.add(rigKey(r)); rigs.push({ ...r, for: fish.filter((x) => x.rigs.some((y) => rigKey(y) === rigKey(r))).map((x) => x.name) }); }
  const bookRigs = [];
  const seenBook = new Set();
  for (const f of fish) for (const r of f.bookRigs) if (!seenBook.has(r.id)) { seenBook.add(r.id); bookRigs.push({ ...r, for: fish.filter((x) => x.bookRigs.some((y) => y.id === r.id)).map((x) => x.name) }); }
  const bait = uniq(fish.flatMap((f) => f.baits));
  const lures = uniq(fish.flatMap((f) => f.lures));
  const release = uniq(fish.flatMap((f) => f.release));
  const kinds = new Set(['all']);
  for (const f of fish) for (const k of prepKinds(f)) kinds.add(k);
  const order = ['all', 'troll', 'live', 'bottom', 'deep', 'inshore', 'surf'];
  const nightBefore = uniq(order.filter((k) => kinds.has(k)).flatMap((k) => kb.night_before[k] || []));
  return { date: trip.date, dateObj: date, month, region: reg.id, regionName: reg.name, coast: coastOf(reg.id), fish, pack: { rods, rigs, bookRigs, bait, lures, release }, nightBefore };
}

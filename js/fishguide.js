// The hows, whats and whys per fish (data/fish-guide.json): why it's there, what it wants, what to look for, how to catch
// it, water temperature, and where it is by month and region. Every line has a graded source. Where no source says anything, the card says so instead of guessing.

import { stateAt } from './staterules.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let guideP = null, biteP = null;

/** data/slow-bite.json: what to do when the bite is slow, best hours as clock times, and their sources (or null). */
export function loadBite(base = 'data/') {
  biteP ??= fetch(base + 'slow-bite.json').then((r) => (r.ok ? r.json() : null)).catch(() => { biteP = null; return null; });
  return biteP;
}

/** Put each fish's slow-bite lines beside its other guide lines, as `slow`. */
export function withSlow(guide, bite) {
  if (!guide || !bite) return guide;
  for (const [id, lines] of Object.entries(bite.slow)) if (guide.fish[id]) guide.fish[id].slow = lines;
  guide.sources = { ...bite.sources, ...guide.sources };
  return guide;
}

/** Put each fish's how-to lines from other areas beside its own, as `shared` (data/shared-howto.json, docs/SHARED-HOWTO.md). */
export function withShared(guide, shared) {
  if (guide && shared) for (const [id, lines] of Object.entries(shared.fish)) if (guide.fish[id]) guide.fish[id].shared = lines;
  return guide;
}

/** The guide file, or null when it can't be read (the card then shows without it). */
export function loadGuide(base = 'data/') {
  guideP ??= Promise.all([fetch(base + 'fish-guide.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), loadBite(base),
    fetch(base + 'shared-howto.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)]).then(([g, b, s]) => withShared(withSlow(g, b), s));
  return guideP;
}

const SMALL = ['MIAMI', 'MIDGROUNDS']; // small areas inside the map's own, see guideRegion
// lines for this region; one written for this region comes before one for all of Florida, then one that names its months
const near = (e) => (e.regions ? 2 : 0) + (e.regions?.some((r) => SMALL.includes(r)) ? 2 : 0) + (e.months ? 1 : 0);
const inArea = (e, region) => String(region).split('+').some((r) => e.regions.includes(r));
const here = (list, region) => (list || []).filter((e) => !e.regions || inArea(e, region)).sort((a, b) => near(b) - near(a));

// Alabama, Mississippi, Louisiana and Texas. 'PAN+AL' is Alabama's water inside the Panhandle's area of the map, 'LA' water with no scores yet.
const WEST = new Set(['AL', 'MS', 'LA', 'TX']);
const stateOf = (region) => String(region).split('+').find((r) => WEST.has(r)) || null;
/** Where, when and what: a state's own lines instead of the Panhandle's when it has any. How-to lines (here) keep both, the state's first. */
const place = (list, region) => {
  const st = stateOf(region), all = here(list, region);
  if (!st) return all;
  const own = all.some((e) => e.regions?.includes(st));
  return all.filter((e) => (e.regions ? !own || e.regions.includes(st) : region !== st || !FLORIDA.test(e.text)))
    .sort((a, b) => !!b.regions?.includes(st) - !!a.regions?.includes(st));
};
const FLORIDA = /Florida|Keys|Gulf Stream/; // a general line that is about Florida's water says nothing off Texas

/**
 * The region the guide lines are picked for. Miami and Biscayne Bay lie across the map's Keys and Southeast areas, so that water also gets the lines
 * written for MIAMI, and nobody in Key West or Stuart sees them. The same for the Florida Middle Grounds
 * (MIDGROUNDS, a box round the outline in 50 CFR 622.74), far out in the Big Bend. Off Alabama to Texas the state's own lines come in. Seasons and scores keep the map's own region.
 */
export function guideRegion(region, lon, lat) {
  const st = stateAt(lon, lat);
  if (st) return region && !WEST.has(region) ? `${region}+${st}` : st;
  if ((region === 'KEYS' || region === 'SE') && lat > 25.2 && lat < 26 && lon > -80.45) return `${region}+MIAMI`;
  if (region === 'BIGBEND' && lat > 28.18 && lat < 28.71 && lon > -84.45 && lon < -84) return `${region}+MIDGROUNDS`;
  return region;
}

/** Where the fish is in this region and month. */
export function nowLines(guide, id, region, month) {
  // no area on a line = all of Florida
  return place((guide?.fish[id]?.year || []).filter((e) => e.months.includes(month) && (e.regions || !WEST.has(region))), region);
}

/** How to catch it here this month. */
export function catchLines(guide, id, region, month) {
  const st = stateOf(region), own = (e) => !!(st && e.regions?.includes(st));
  return here(guide?.fish[id]?.catch, region).filter((e) => !e.months || e.months.includes(month)).sort((a, b) => own(b) - own(a));
}

/** How captains catch it in other areas with the same season, depth, bait and water. Only when nobody here has said how for this month. */
export function sharedLines(guide, id, region, month, max = 2) {
  if (catchLines(guide, id, region, month).some((e) => e.regions)) return [];
  const areas = String(region).split('+');
  return (guide?.fish[id]?.shared || []).filter((e) => e.months.includes(month) && e.to.some((r) => areas.includes(r))).slice(0, max);
}

/** The how-to line in view on the tap card: { text, from }, one written for this region or month, else a captain's from another area
 *  with that area as `from` (the captain and port are under See more). null when there is none. */
export function topTip(guide, id, region, month) {
  const e = catchLines(guide, id, region, month)[0];
  if (e && near(e)) return { text: e.text, from: '' };
  const s = sharedLines(guide, id, region, month, 1)[0];
  return s ? { text: s.text, from: s.area } : null;
}

/** The first thing to look for here (in view on the tap card). A line for other months stays under "See more". */
export const lookFor = (guide, id, region, month) => place((guide?.fish[id]?.look || []).filter((e) => !e.months || !month || e.months.includes(month)), region)[0]?.text || '';

/** Is any line about this fish in this state? (data for a card without a score) */
export const hasState = (guide, id, st) => Object.values(guide?.fish[id] || {}).some((l) => Array.isArray(l) && l.some((e) => e.regions?.includes(st)));

const SAYS_WHEN = new RegExp(`${MONTHS.map((m) => `\\b${m}`).join('|')}|[Ww]inter|[Ss]pring|[Ss]ummer|\\b[Ff]all\\b|[Cc]old`);
/** "October: " in front of a line for other months than this one, unless its own words say when. */
const otherMonths = (e, month) => {
  if (!e.months || e.months.includes(month) || SAYS_WHEN.test(e.text)) return '';
  const m = e.months, ends = (step) => m.filter((x) => !m.includes((x + step + 11) % 12 + 1)); // where each run of months starts and stops
  const stops = ends(1), next = (x) => { while (!stops.includes(x)) x = x % 12 + 1; return x; };
  return `${ends(-1).map((a) => (next(a) === a ? MONTHS[a - 1] : `${MONTHS[a - 1]} to ${MONTHS[next(a) - 1]}`)).join(' and ')}: `;
};

/** The water temperatures it likes here. */
export const tempLines = (guide, id, region) => place(guide?.fish[id]?.temp, region);

/** Every line, sorted by question, each part with its sources and their grades: { how, where } (HTML, '' when empty).
 *  `skipWants`: the food block already says what it eats in general, so only what is true of this area is added. */
export function guideParts(guide, id, region, month, { skipWants = false } = {}) {
  const f = guide?.fish[id];
  if (!f) return { how: '', where: '' };
  const now = nowLines(guide, id, region, month), look = place(f.look, region), temp = place(f.temp, region), missing = [];
  const other = sharedLines(guide, id, region, month).map((e) => ({ ...e, text: `${e.text} (${e.who}, home port ${e.port}, fishing ${e.area}.)` }));
  const part = (rows) => {
    const used = [], h = rows.map(([label, list]) => {
      if (!list?.length) return '';
      used.push(...list.flatMap((e) => e.src));
      return `<p><strong>${label}:</strong> ${esc(list.map((e) => otherMonths(e, month) + e.text).join(' '))}</p>`;
    }).join('');
    const src = [...new Set(used)].map((s) => guide.sources[s]).filter(Boolean)
      .map((s) => `${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label)} (${esc(s.grade)})`);
    return { h, src: src.length ? `<p class="hs-small">Sources, graded A to C by how far we trust them: ${[...new Set(src)].join('; ')}.</p>` : '' };
  };
  const gap = (list) => (list.length ? `<p class="hs-small">No good source found yet for ${esc(list.join(', or '))}.</p>` : '');
  const slow = here(f.slow, region).filter((e) => !e.months || e.months.includes(month));
  const how = part([['How to catch it', catchLines(guide, id, region, month)], ['From other ports, same season, depth and bait', other], ['If it\'s slow', slow], ['Best time', place(f.when, region)],
    ['Bigger ones', place(f.bigger, region)], ['Letting it go', here(f.release, region)]]);
  const where = part([[`${MONTHS[month - 1]} here`, now], ['Look for', look], ['Why it\'s there', place(f.why, region)], ['Does it stay or move', place(f.follows, region)],
    ['What it wants', skipWants && !stateOf(region) ? null : place(f.wants, region).filter((e) => !skipWants || e.regions)], ['Water temperature', temp]]);
  if (!now.length) missing.push(`where it is here in ${MONTHS[month - 1]}`);
  if (!look.length) missing.push('what to look for');
  if (!temp.length) missing.push('the water temperature it likes');
  return { how: how.h + gap(slow.length ? [] : ['what to do when the bite is slow']) + how.src, where: where.h + gap(missing) + where.src };
}

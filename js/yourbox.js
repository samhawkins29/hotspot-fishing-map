// "Your box" in Plan my trip (js/tripprep.js): how many fish this crew may keep of the fish in the trip, what boats here really bring
// home, and which fish to pick when you ask to fill the box. The adding up is in js/box-limits.js; docs/DAY-PLAN.md, "Fill the box".
import { bagWords, tripTodo, termsLinks, disclaimerHTML } from './fishrules.js';
import { boxRules, crewBox, addsToBox } from './box-limits.js';
import { watersOf, STATE_WATERS_ONLY } from './fishrank-engine.js';
import { keepOnDate } from './closed-seasons.js';
import { STATES, gulf, regionFor } from './staterules.js';

const CREW_KEY = 'hotspot.crew.v1', MAX_CREW = 20;
const WANT = 6;        // the most wanted fish we choose among
const MIN_AVG = 0.1;   // boats that kept fewer than 1 in 10 trips don't fill a box (tarpon, bonefish and most snook go back)
const SHARE = 0.05;    // and at least 1 boat for every 20 after the most wanted one, or a side catch like croaker would lead the list
const GOOD = 60;       // the day planner's own line for a good spot
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const AREA = { NE: 'Northeast Florida', ECF: 'the Space Coast', SE: 'Southeast Florida', KEYS: 'the Keys', SW: 'Southwest Florida', BIGBEND: 'the Big Bend', PAN: 'the Panhandle' };

let job = null, wanted = null;
/** What boats go for and keep (NOAA dock interviews). Optional: without it the box still adds up. */
export const loadWanted = () => (job ||= fetch('data/most-wanted.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => (wanted = j)).catch(() => { job = null; return null; }));
export const setWanted = (d) => { wanted = d; }; // dev checks
const wantedOf = (region, id) => wanted?.regions?.[region]?.[id] || null;

export const loadCrew = () => { try { return Math.min(MAX_CREW, Math.max(1, Math.round(Number(localStorage.getItem(CREW_KEY))) || 2)); } catch { return 2; } };
export const saveCrew = (n) => { const v = Math.min(MAX_CREW, Math.max(1, n)); try { localStorage.setItem(CREW_KEY, String(v)); } catch { /* storage blocked */ } return v; };
const people = (n) => (n === 1 ? '1 person' : `${n} people`);

const inStateAt = (s) => watersOf({ region: s.region, lon: s.lon, lat: s.lat, shore: s.shore ?? Infinity }).inState;
/** What bounds this fish at this spot on this date. outside: another stop is in federal water, where the fish already on board count too. */
export function rulesAt(id, spot, date, outside = false) {
  const w = watersOf({ id, region: spot.region, lon: spot.lon, lat: spot.lat, shore: spot.shore ?? Infinity });
  const bag = bagWords(id, { region: w.region, lon: spot.lon, lat: spot.lat }, date);
  return { id, bag, ...boxRules(bag, w.inState && !outside, Number(date.split('-')[1])) };
}

/**
 * A fish on board has to be legal at every stop of the trip, not only where it was caught. stops: the other fish's spots.
 * -> { clash: 'why it can't be counted' } or { rules: the other stops' limits, where another state's count }.
 */
function aboard(id, spot, stops, date, outside) {
  const rules = [], seen = new Set([`${spot.lon},${spot.lat}`]), mine = gulf(id, spot);
  for (const s of stops) {
    if (seen.has(`${s.lon},${s.lat}`)) continue;
    seen.add(`${s.lon},${s.lat}`);
    const w = watersOf({ id, region: s.region, lon: s.lon, lat: s.lat, shore: s.shore ?? Infinity }), at = { region: w.region, lon: s.lon, lat: s.lat }, theirs = gulf(id, s);
    const k = keepOnDate(id, at, w.inState, date, STATE_WATERS_ONLY.has(id)), st = STATES[regionFor(at)]?.name;
    const where = `${w.inState ? `in ${st || 'Florida'} state water` : 'in federal water'}, at another of your stops`;
    if (k.state === 'closed' || (k.state === 'check' && STATE_WATERS_ONLY.has(id) && !w.inState)) return { clash: `You may not have one on board ${where}. Leave it out, or fish that stop before you catch one.` };
    if (!mine && !theirs) continue; // two stops in Florida: its bag limits are the same rule read twice
    if (k.state !== 'open' && !k.terms) return { clash: `We can't tell if you may have one on board ${where}. ${k.text}` };
    const r = rulesAt(id, s, date, outside);
    if (r.unread) return { clash: `We can't tell how many you may have on board ${where}: ${r.unread}.` };
    rules.push(...r.rules);
  }
  return { rules };
}

/**
 * Fish to fill the box, best first. rows: fish in reach that are open to keep and in season (js/tripprep.js filters them).
 * The one most boats here go for comes first, then the other wanted ones by how many a boat brings home, minus any that add nothing
 * because they share a used-up limit. All of them with good water.
 */
export function pickBox(rows, crew, date) {
  const list = rows.map((r) => ({ r, w: wantedOf(r.region, r.id) })).filter(({ r, w }) => w && w.avg >= MIN_AVG && r.score >= GOOD)
    .sort((a, b) => b.w.boats - a.w.boats).slice(0, WANT).filter((x, _, a) => x.w.boats >= SHARE * a[0].w.boats);
  const [first, ...rest] = list, order = first ? [first, ...rest.sort((a, b) => b.w.avg - a.w.avg || b.w.boats - a.w.boats)] : [];
  // one that can't be on board with those before it is no help
  const fits = [];
  for (const x of order) if (fits.every((y) => !aboard(x.r.id, x.r, [y.r], date, false).clash && !aboard(y.r.id, y.r, [x.r], date, false).clash)) fits.push(x);
  return addsToBox(fits.map(({ r }) => rulesAt(r.id, r, date, fits.some((x) => !inStateAt(x.r)))).filter((x) => !x.unread), crew).map((x) => x.id);
}

/** Add up the trip. fish: [{ id, spot, keep }] in fishing order, keep = keepOnDate()'s answer. */
export function yourBox(fish, crew, date) {
  const outside = fish.some((f) => f.spot && !inStateAt(f.spot));
  const at = fish.map((f) => {
    if (!f.spot) return { ...f, unread: 'no spot for it in reach' };
    const r = { ...f, ...rulesAt(f.id, f.spot, date, outside) };
    if (r.unread || !['open', 'check'].includes(f.keep?.state)) return r;
    const o = aboard(f.id, f.spot, fish.filter((x) => x !== f && x.spot).map((x) => x.spot), date, outside);
    return o.clash ? { ...r, clash: o.clash, keep: { state: 'check', text: o.clash } } : { ...r, rules: [...r.rules, ...o.rules] };
  });
  // open ones first, so a fish that needs a declared trip never takes from them
  const open = at.filter((f) => f.keep?.state === 'open'), first = at.filter((f) => f.keep?.state === 'check' && f.keep.terms?.links);
  const base = crewBox(open, crew), all = crewBox([...open, ...first], crew);
  const rows = at.map((f) => {
    const r = all.fish.find((x) => x.id === f.id), kind = open.includes(f) ? 'open' : first.includes(f) ? 'first' : f.keep?.state === 'closed' ? 'closed' : 'check';
    return { ...f, ...(r || {}), kind };
  });
  return { rows, crew, total: base.total, more: all.total - base.total, groups: all.groups.filter((g) => g.fish.length > 1), missed: rows.filter((r) => r.kind === 'check' || (r.unread && r.kind !== 'closed')).length };
}

const each = (r, crew) => (crew > 1 && r.per && r.per * crew === r.max ? ` (${r.per} each)` : '');
const sizeText = (r) => {
  const s = (r.bag?.size || []).map((x) => x.trim().replace(/^Slot limit: /i, '').replace(/\bTL\b/g, 'total length')).filter(Boolean);
  if (!s.length) return '';
  return s.every((x) => /^(none|no minimum size limit)\b/i.test(x)) ? 'No minimum size.' : `Size: ${s.map((x) => (/^none\b/i.test(x) ? 'no minimum' : x)).join('; ')}.`;
};
/** One line for a stop card: how many, and how big. '' when it is closed or we can't tell (the card already says why). */
export function boxLine(r, crew) {
  if (r?.clash) return `Not counted. ${r.clash}`;
  if (!r || !['open', 'first'].includes(r.kind)) return '';
  return `${r.unread ? `Not added up: ${r.unread}. Read the rule before you keep one.` : `Up to ${r.max}${crew > 1 && r.boat === r.max && r.per * crew !== r.max ? ' for the whole boat' : ` for ${people(crew)}${each(r, crew)}`}.`} ${sizeText(r)}`.trim();
}
const headline = (b) => (b.total ? `up to ${b.total} fish` : b.more ? `up to ${b.more} fish if you declare the trip` : 'nothing we can add up');

function rowHTML(r, b, name) {
  const w = wantedOf(r.spot?.region, r.id);
  const real = w ? `<small>Of ${w.boats.toLocaleString('en-US')} boats after it in ${esc(AREA[r.spot.region] || 'this area')}, ${w.kept}% kept at least one. On average a boat kept ${w.avg}.</small>` : '<small>Too few boats were asked about it here to say how many they keep.</small>';
  const what = r.kind === 'closed' ? '<b>Let it go.</b> Closed on your date.'
    : r.kind === 'check' ? `<b>Not counted.</b> ${esc(r.keep?.text || 'Check the rule first.')}`
      : `${esc(boxLine(r, b.crew))}${r.kind === 'first' ? ` <b>Only if you do this first:</b> ${termsLinks(r.keep.terms, { only: true })}` : ''}`;
  return `<li><b>${esc(name(r.id))}</b> ${what}${r.kind === 'closed' ? '' : real}</li>`;
}
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const shared = (b, name) => b.groups.filter((g) => Number.isFinite(g.max)).map((g) => `${cap(list(g.fish.map((id) => name(id).toLowerCase())))} share one limit: ${g.max} in all for ${people(b.crew)}.`);

/** Step 1's one line, with everything under it. planned: the rows are in the day plan's order. */
export function boxHTML(b, { name, open, planned }) {
  const permit = [...new Set(b.rows.filter((r) => ['open', 'first'].includes(r.kind) && r.bag?.permit).map((r) => r.bag.permit))];
  const todo = [...new Map(b.rows.filter((r) => ['open', 'first'].includes(r.kind) && r.spot).flatMap((r) => tripTodo(r.id, { region: r.spot.region, lon: r.spot.lon, lat: r.spot.lat })).map((t) => [t.t, t])).values()];
  return `<details class="more bx" data-tp-fold="box"${open ? ' open' : ''}><summary><span>Your box: ${esc(headline(b))} <small>for ${people(b.crew)}</small></span></summary><div class="more-body">
    <div class="onw-step" role="group" aria-label="People fishing"><span>People fishing</span><button type="button" class="onw-stepbtn" data-bx-crew="-1" aria-label="One less"${b.crew > 1 ? '' : ' disabled'}>−</button><output>${b.crew}</output><button type="button" class="onw-stepbtn" data-bx-crew="1" aria-label="One more"${b.crew < MAX_CREW ? '' : ' disabled'}>+</button></div>
    <p>This is the most the rules allow on a private boat for one day, not what to expect.${b.missed ? ' Fish marked "not counted" or "not added up" are left out.' : ''}</p>
    <ol class="bx-list">${b.rows.map((r) => rowHTML(r, b, name)).join('')}</ol>
    ${shared(b, name).map((t) => `<p>${esc(t)}</p>`).join('')}
    ${b.total && b.more ? `<p>Up to ${b.more} more if you declare the trip first.</p>` : ''}
    <p>${planned && b.rows.length > 1 ? 'That is the order to fish them. ' : ''}When one fish's limit is full, go on to the next. Step 2 has the spots and times, step 3 the rigs and bait.</p>
    ${permit.map((t) => `<p class="tp-gear">${esc(t.replace(/\.$/, ''))}.</p>`).join('')}
    ${todo.map((t) => `<p class="tp-gear">${esc(t.t)} <a href="${esc(t.u)}" target="_blank" rel="noopener">How</a></p>`).join('')}
    <help-note class="small muted">"Boats after it" are NOAA's interviews at the dock, all year, 2015 to 2025. Some of those years had closed seasons or other limits. Where state and federal limits differ and the spot isn't clearly in state water, the smaller one counts.</help-note>
    ${[...new Set(b.rows.filter((r) => r.spot).map((r) => disclaimerHTML({ region: r.spot.region, lon: r.spot.lon, lat: r.spot.lat })))].join('') || disclaimerHTML()}</div></details>`;
}
/** Plain lines for the sheet you print. */
export const boxText = (b, name) => [`Your box, ${people(b.crew)}: ${headline(b)}. The most the rules allow, not what to expect.`,
  ...b.rows.map((r) => `${name(r.id)}: ${r.kind === 'closed' ? 'closed on your date, let it go' : r.kind === 'check' ? `not counted. ${r.keep?.text || 'Check the rule first.'}` : `${boxLine(r, b.crew)}${r.kind === 'first' ? ` ${r.keep.text}` : ''}`}`), ...shared(b, name)];

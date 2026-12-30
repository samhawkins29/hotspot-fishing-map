// Size, bag and season rules for each fish, read from data/fish-rules.json.
// That file is rebuilt every morning by .github/workflows/fish-rules.yml from FWC and NOAA Fisheries pages
// (tools/fetch_fish_rules.py). Rules are shown in FWC's / NOAA's own words, always with the reminder to
// confirm in the FWC Fish Rules app or with FWC/NOAA, because a copy can be wrong or out of date.

import { STATES, gulf, loadStates, onStates, stateFiles } from './staterules.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STALE_DAYS = 3; // after this, never say "open": a quota or an emergency rule may have closed it since

let data = null;
export const fishRulesReady = fetch('data/fish-rules.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => { data = j; return j; })
  .catch(() => null);

export function fishRulesData() { return data; }
export function setFishRules(d) { data = d; } // dev checks
/** Days since the rules were checked when that is too old to say open or closed (Infinity = none saved), else 0. */
export function rulesStale() { const a = ageDays(); return a > STALE_DAYS ? a : 0; }

function ageDays() {
  if (!data?.checked_date) return Infinity;
  const [y, m, d] = data.checked_date.split('-').map(Number);
  const checked = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - checked) / 86400000);
}

const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => isoOf(new Date());

/**
 * Open or closed on a date. The daily job writes the answer for the day it ran, plus "ahead": the dates the answer
 * changes by the published season dates (tools/fetch_fish_rules.py). Applying them here keeps the card right at midnight
 * on January 1, offshore with no signal and for a trip next month. o: a place or NOAA row. key: status_state |
 * status_federal | status. -> 'open' | 'closed' | 'unknown' | 'unset' (that season has not been announced yet).
 */
function on(o, key, iso) {
  let v = o?.[key];
  const k = key.replace('status_', '');
  for (const a of o?.ahead || []) if (a.from <= iso && a[k]) v = a[k];
  // no season announced for today means nobody may keep one today
  return v === 'unset' && iso <= today() ? 'closed' : v;
}

// The FWC management region a point is in, by the lines on FWC's redfish, snook and trout pages (read 2026-12-24):
// Lytle Ave in New Smyrna Beach (29 01.755 N), the Martin / Palm Beach line, 26 15.227 N, 27 04.727 N, State Road 64, Fred Howard Park
// (28 09.350 N) and 84 20.800 W. Good to about a mile: rivers that belong to a neighbor region are not split out.
export function fwcRegion(region, lon, lat) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  if (region === 'KEYS') return 'Southwest Region';
  if (['NE', 'ECF', 'SE'].includes(region)) return lat > 29.0292 ? 'Northeast Region' : lat > 26.97 ? 'Indian River Lagoon Region' : 'Southeast Region';
  if (!['SW', 'BIGBEND', 'PAN'].includes(region)) return null;
  if (lat > 28.1558) return lon < -84.3467 ? 'Panhandle Region' : 'Big Bend Region';
  return lat > 27.497 ? 'Tampa Bay Region' : lat > 27.0788 ? 'Sarasota Bay Region' : lat > 26.2538 ? 'Charlotte Harbor Region' : 'Southwest Region';
}
// Every function below takes the water as an app region id ('NE') or, better, a point: { region, lon, lat }.
const waterOf = (w) => (w && typeof w === 'object' ? w : { region: w });

function niceDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function appLinks() {
  const a = data?.fish_rules_app;
  if (!a) return '';
  return `<a href="${esc(a.android)}" target="_blank" rel="noopener">Fish Rules app (Android)</a> · `
    + `<a href="${esc(a.ios)}" target="_blank" rel="noopener">iPhone</a>`;
}

export function disclaimerHTML(water = null) {
  const g = water && gulf(null, water);
  if (g) return stateDisclaimer(g);
  const age = ageDays();
  const when = data ? `Checked ${esc(niceDate(data.checked_date))}${age > 0 && age < Infinity ? ` (${age} day${age === 1 ? '' : 's'} ago)` : ''}. ` : '';
  return `<p class="fr-disc">${when}Copied automatically from FWC and NOAA once a day, so it can be wrong, out of date or miss an emergency change. `
    + `<strong>Always confirm in the FWC Fish Rules app or at MyFWC.com before you keep a fish.</strong> ${appLinks()}</p>`;
}

// Pick the rules that apply where the user tapped
// main: the rules that count here. Several only when FWC splits the fish by region and there is no point to choose by.
function placesFor(rec, water) {
  const { region, lon, lat } = waterOf(water);
  const rc = data.region_coast?.[region];
  const coast = rc?.coast;
  const all = rec.places || [];
  if (!coast) return { main: all.slice(0, 1), more: all.slice(1) };
  let here = all.filter((p) => p.coasts.includes(coast));
  if (rec.regional) {
    const exact = fwcRegion(region, lon, lat);
    const hits = (exact ? [exact] : rc.fwc_regions || []).map((n) => all.find((p) => p.label === n)).filter(Boolean);
    if (hits.length) return { main: hits, more: all.filter((p) => !hits.includes(p)), coast };
  }
  // the coast's own block first, federal-only blocks after
  here = here.sort((a, b) => (/^federal/i.test(a.label) - /^federal/i.test(b.label)) || (a.coasts.length - b.coasts.length));
  const main = here.filter((p) => !/^federal/i.test(p.label));
  return { main: main.length ? main : here.slice(0, 1), more: [...here.filter((p) => !main.includes(p)), ...all.filter((p) => !here.includes(p))], coast };
}

function lines(label, arr) {
  const v = (arr || []).filter(Boolean);
  return v.length ? `<div class="fr-row"><span class="fr-k">${label}</span> <span>${v.map(esc).join('<br>')}</span></div>` : '';
}

// Size rows: the rules file says "None" when there is no minimum (wahoo, for example). Say it in plain
// words ("No minimum size") instead of "Size: None". Wording only: the value itself still comes from the file.
const NONE_RE = /^none\b[.:;,\s]*/i;
function sizeLines(arr) {
  const v = (arr || []).filter(Boolean).map(String);
  if (!v.length) return '';
  if (v.every((x) => NONE_RE.test(x.trim()))) {
    const rest = v.map((x) => x.trim().replace(NONE_RE, '')).filter(Boolean);
    return `<div class="fr-row fr-nomin"><span class="fr-k">No minimum size</span>${rest.length ? ` <span>${rest.map(esc).join('<br>')}</span>` : ''}</div>`;
  }
  return lines('Size', v.map((x) => (NONE_RE.test(x.trim()) ? x.trim().replace(NONE_RE, 'No minimum size. ').trim() : x)));
}

// Regions with word for word the same rules share one block
function sameRules(places) {
  const by = new Map();
  for (const p of places) {
    const k = JSON.stringify([p.size, p.bag, p.season]);
    if (by.has(k)) by.get(k).label += `, ${p.label}`; else by.set(k, { p, label: p.label });
  }
  return [...by.values()];
}

function placeHTML(p, showLabel, label = p.label) {
  let h = '';
  p = { ...p, season: (p.season || []).filter((x) => !/^season applies to:$/i.test(x)) }; // the list after it isn't on FWC's page as text
  if (showLabel && label) h += `<div class="fr-place">${esc(label)}</div>`;
  h += sizeLines(p.size) + lines('Bag', p.bag) + lines('Season', p.season);
  return h;
}

function badge(status, where, terms) {
  if (status === 'closed') return `<span class="fr-badge fr-closed">Closed now${where ? ` in ${esc(where)}` : ''}</span>`;
  if (status === 'open' && terms) return `<span class="fr-badge fr-closed">Special terms${where ? ` in ${esc(where)}` : ''}</span>`;
  if (status === 'open') return `<span class="fr-badge fr-open">Open now${where ? ` in ${esc(where)}` : ''}</span>`;
  return '';
}

const isFed = (p) => /^federal/i.test(p.label);
const fedBlocks = (rec, coast) => (coast ? (rec.places || []).filter((p) => isFed(p) && p.coasts.includes(coast)) : []);
// One answer for the places that count: the shared one, or 'varies' when FWC's regions differ and we have no point
function agree(rec, main, key, iso) {
  const v = new Set((rec.regional ? main : main.slice(0, 1)).map((p) => on(p, key, iso)));
  return v.size > 1 ? 'varies' : [...v][0];
}
/** Everything the short answers need, or null when the rules file is missing or doesn't list the fish. */
// Hogfish south of 25°09' N on the Gulf side go by the Keys and Atlantic rules, in state and federal water (FWC's hogfish page; NOAA's 2017 final rule)
const HOG_LINE = (id, w) => id === 'hogfish' && w?.region === 'SW' && Number.isFinite(w.lat) && w.lat < 25.15;
function look(id, water, iso) {
  const rec = data?.species?.[id];
  if (!rec) return null;
  const { main, coast } = placesFor(rec, HOG_LINE(id, water) ? { ...water, region: 'KEYS' } : water);
  if (!main.length) return null;
  const noaa = coast ? rec.federal?.[coast] || [] : [];
  return { rec, main, coast, noaa, stale: ageDays() > STALE_DAYS, state: agree(rec, main, 'status_state', iso), federal: agree(rec, main, 'status_federal', iso),
    // a separate federal block (the tilefish) counts too: those fish live far outside state waters
    fedShut: fedBlocks(rec, coast).some((b) => on(b, 'status_federal', iso) === 'closed'), noaaShut: noaa.some((n) => on(n, 'status', iso) === 'closed'),
    terms: main.map((p) => p.terms).find(Boolean) };
}

// Is keeping this fish closed where the region is? true / false, or null when unknown (no data, rules not re-checked
// for a few days, or a fish the rules file doesn't list). A date that is closed by the calendar stays closed however old the file is.
// Used for the short "Closed to keeping now" labels on the fish list and the Top spots card.
export function closedNow(id, water, iso = today()) {
  if (gulf(id, water)) { const k = keepAt(id, water, false, iso); return k === 'closed' ? true : k === 'open' ? false : null; }
  const l = look(id, water, iso);
  if (!l) return null;
  if (l.state === 'closed' || l.federal === 'closed' || l.fedShut) return true;
  return l.stale ? null : false;
}

// NOAA's Gulf red snapper row is the charter season; it sends private anglers to the state's season, which FWC's page gives for state and federal waters
const PRIVATE = /^private anglers follow the state/;
/**
 * May this fish be kept at one spot today (or on iso, 'YYYY-MM-DD')? 'closed' | 'check' (special terms, or FWC's regions differ:
 * read them first) | 'unset' (no season announced for that date yet) | 'open' | null (stale or no rules).
 * inState = the spot is clearly inside state waters. Anywhere else a closure on either side counts, because a boat in
 * federal waters comes home through state waters.
 */
export function keepAt(id, water, inState, iso = today()) {
  const g = gulf(id, water);
  return g ? keepOff(id, g, inState, iso) : keepFL(id, water, inState, iso);
}
function keepFL(id, water, inState, iso) {
  const l = look(id, water, iso);
  if (!l) return null;
  if (l.state === 'closed' || (!inState && (l.federal === 'closed' || l.fedShut || l.noaaShut))) return 'closed';
  if (l.stale) return null;
  if (l.state === 'unset' || (!inState && l.federal === 'unset')) return 'unset';
  if (l.terms || l.state === 'varies' || (!inState && l.federal === 'varies')) return 'check';
  // NOAA's table gives words instead of dates (red snapper: declared trips only), or a quota can shut it any day (bluefin)
  if ((!inState && l.noaa.some((n) => on(n, 'status', iso) === 'unknown' && n.recreational && !(l.federal === 'open' && PRIVATE.test(n.status_why || '')))) || /closes when/i.test(l.rec.hms?.bag || '')) return 'check';
  return 'open';
}

// Today's open/closed in one word, using the same badges as rulesBlock: 'open', 'closed', 'mixed'
// (state and federal waters differ, or one is unknown), 'varies' (FWC's regions differ) or null when stale or unknown.
export function rulesStatus(id, water) {
  if (gulf(id, water)) { const k = keepAt(id, water, false); return k === 'unset' ? 'closed' : k; }
  const l = look(id, water, today());
  if (!l) return null;
  const st = [l.state, l.fedShut || (l.noaa[0] && on(l.noaa[0], 'status', today()) === 'closed') ? 'closed' : l.federal];
  if (st.every((x) => x === 'closed')) return 'closed';
  if (l.stale) return null;
  if (st.includes('varies')) return 'varies';
  if (st.every((x) => x === 'open')) return 'open';
  return st.some((x) => x === 'closed' || x === 'open') ? 'mixed' : null;
}

/** Today's answer as a small label: open, closed, or read the terms first ('' when unknown). onlyStop: '' when it is simply open. */
export function rulesChip(id, water, { onlyStop = false } = {}) {
  const st = rulesStatus(id, water);
  if (st === 'check') return `<span class="hs-closed" data-fr-chip="${esc(JSON.stringify({ id, water: pointOf(water) }))}">${esc(checkLabel(id, water))}</span>`;
  if (st === 'closed') return '<span class="hs-closed">Closed now: release only</span>';
  if (st === 'varies') return '<span class="hs-closed">Depends on the area: read the rules</span>';
  if (st === 'mixed') return '<span class="hs-closed">State and federal waters differ</span>';
  if (st === 'open' && keepAt(id, water, false) === 'check') return `<span class="hs-closed">${CHECK_LABEL}</span>`;
  return st === 'open' && !onlyStop ? `<span class="hs-open">Open now${privateOpen(id, water) ? ' on private boats' : ''}</span>` : '';
}
export const CHECK_LABEL = 'Special terms: read them first';

/**
 * What you must do before you may keep this fish at this spot on a date it is open: { text, short, url, links: [{ label, url }], until }, or null.
 * until: the last day of the season published so far. Null when it is closed that day, because then there is nothing to declare.
 */
export function termsFor(id, water, iso = today()) {
  if (gulf(id, water)) return null;
  const l = look(id, water, iso);
  if (!l?.terms || l.state !== 'open') return null;
  const p = l.main.find((x) => x.terms), end = (p.ahead || []).find((a) => a.from > iso && a.state && a.state !== 'open');
  return { ...l.terms, until: end ? niceDate(isoOf(new Date(new Date(`${end.from}T12:00`) - 86400000))) : '' };
}
/** Its links, what to do first. only: just the first one. */
export function termsLinks(t, { only = false } = {}) {
  return (t.links || []).slice(0, only ? 1 : 9).map((x) => `<a class="fr-do" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)} ›</a>`).join(' ');
}

/** Is this fish open by a season that is only for private boats (Gulf red snapper)? Charter boats have their own. */
export const privateOpen = (id, water, iso = today()) => !gulf(id, water) && !!look(id, water, iso)?.noaa.some((x) => PRIVATE.test(x.status_why || '')) && keepAt(id, water, false, iso) === 'open';

/**
 * The words that say how many of a fish may be kept at a spot, for adding up a crew's box (js/box-limits.js): FWC's bag lines, the federal
 * HMS line, and the shared federal limits it falls under. null = the rules file is missing or doesn't list the fish.
 * stale: this fish was not re-checked for a few days. season: FWC gives a season here that the daily job could not read.
 */
export function bagWords(id, water, iso = today()) {
  const g = gulf(id, water);
  // out in federal water and home to Florida, it is Florida's and NOAA's limits
  if (g && floridaOnly(g)) water = FL_HOME;
  else if (g) return gulfBag(id, g, iso);
  return floridaBag(id, water, iso);
}
function floridaBag(id, water, iso) {
  const l = look(id, water, iso);
  if (!l) return null;
  const { rec, main, coast } = l, fed = fedBlocks(rec, coast);
  const age = rec.checked ? Math.round((Date.now() - new Date(`${rec.checked}T00:00`)) / 86400000 - 0.5) : Infinity;
  return { places: [...main.map((p) => ({ ...p, federal: /federal waters$/i.test(p.label) && !/state/i.test(p.label) })), ...fed.map((p) => ({ ...p, federal: true }))],
    hms: rec.hms?.bag || '', extra: data.federal_bag ? (data.federal_bag[coast] || []).filter((g) => g.fish.includes(id)) : null,
    shared: (data.state_bag || []).filter((g) => g.fish.includes(id)),
    stale: l.stale || age > STALE_DAYS, season: main.some((p) => p.season?.length && p.status_state === 'unknown'),
    size: [...new Set([...main, ...fed].flatMap((p) => p.size || []))], permit: (main.flatMap((p) => p.notes || []).find((x) => /hms angling permit.*required/i.test(x) && !/not required in state or/i.test(x)) || '').split('. ')[0] };
}
/** The free sign-up some reef fish need on a private boat: { text, url } when one of these fish is on FWC's list, else null. */
export const reefAngler = (ids) => (data?.reef_angler && ids.some((id) => data.reef_angler.fish.includes(id)) ? data.reef_angler : null);

// "Closes Jan 1" / "Opens Mar 1": the next change within SOON_DAYS, so nobody plans past the end of a season
const SOON_DAYS = 45;
function nextChange(p) {
  const now = on(p, 'status_state', today()), end = isoOf(new Date(Date.now() + SOON_DAYS * 86400000));
  const a = (p.ahead || []).find((x) => x.from > today() && x.from <= end && (x.state ?? now) !== now);
  if (!a) return '';
  const day = niceDate(a.from);
  if (a.state === 'closed') return `Closes ${day}.`;
  if (a.state === 'open') return `Opens ${day}, by the dates published so far.`;
  return now === 'open' ? `Last day of the announced season: ${niceDate(isoOf(new Date(new Date(`${a.from}T12:00`) - 86400000)))}.` : '';
}

// The rules block folded under one line that still says open or closed today (fish tap cards).
// The confirm-with-FWC line stays outside, on the card.
export function rulesFold(id, water) {
  const g = gulf(id, water);
  if (g) return stateFold(id, water, g);
  const body = rulesBlock(id, water);
  if (!body) return '';
  // something to do before you go (declare the trip) stays in view, with its link
  const t = termsFor(id, water), first = t?.links ? `<p class="hs-warn fr-first">You may keep one ${esc(t.short[0].toLowerCase() + t.short.slice(1))} ${termsLinks(t, { only: true })}</p>` : '';
  return `${first}<details class="more hs-rules-fold"><summary>Rules: size, bag, season ${rulesChip(id, water)}</summary><div class="more-body">${body}</div></details>`;
}

// HTML block for a species card. water = app region id (NE, ECF, SE, KEYS, SW, BIGBEND, PAN), a point { region, lon, lat } or null.
export function rulesBlock(id, water) {
  const g = gulf(id, water);
  if (g) return stateBlock(id, water, g);
  if (!data) return '';
  const rec = data.species?.[id];
  if (!rec) return `<div class="fr">${disclaimerHTML()}</div>`;
  const fresh = ageDays() <= STALE_DAYS;
  const { main, more, coast } = placesFor(rec, water), l = look(id, water, today());
  let h = '<div class="fr">';
  h += `<div class="fr-head">Rules${coast ? ` (${coast === 'gulf' ? 'Gulf' : 'Atlantic'} side)` : ''}`;
  // old rules can still say closed (the season dates say so), never open
  const show = (st, where) => (fresh || st === 'closed' ? badge(st, where, l?.terms) : '');
  if (l) {
    if (l.state === 'varies' || l.federal === 'varies') h += ' <span class="fr-badge fr-closed">Depends on the area</span>';
    else h += l.state === l.federal ? ` ${show(l.state, '')}` : ` ${show(l.state, 'state waters')} ${show(l.federal, 'federal waters')}`;
    if (l.noaa[0] && on(l.noaa[0], 'status', today()) === 'closed' && l.federal !== 'closed') h += ` ${show('closed', 'federal waters (NOAA)')}`;
  }
  h += '</div>';
  if (!fresh && main[0]) h += '<p class="fr-stale">These rules have not been re-checked for a few days, so open or closed may have changed.</p>';
  if (l?.terms) h += `<p class="hs-warn">${esc(l.terms.text)} ${l.terms.links && l.state === 'open' ? `${termsLinks(l.terms)} ` : ''}<a href="${esc(l.terms.url)}" target="_blank" rel="noopener">FWC page</a></p>`;
  for (const g of sameRules(main)) {
    h += placeHTML(g.p, main.length > 1 || rec.regional, g.label);
    const next = nextChange(g.p);
    if (next) h += `<p class="hs-small"><strong>${esc(next)}</strong></p>`;
  }
  if (rec.hms) h += `<div class="fr-place">Federal HMS rules (NOAA)</div>` + sizeLines([rec.hms.size]) + lines('Bag', [rec.hms.bag]);
  // shared federal limits FWC's page leaves out or hasn't caught up with (scamp: 1, while FWC still says 3)
  for (const g of (data.federal_bag?.[coast] || []).filter((x) => x.fish.includes(id))) {
    h += `<div class="fr-row"><span class="fr-k">Federal waters</span> <span>${g.per} per person, ${esc(g.name)} together${g.each ? `, and ${g.each} of any one` : ''}. <a href="${esc(g.url)}" target="_blank" rel="noopener">${esc(g.label)}</a></span></div>`;
  }
  const notes = [...new Set(main.flatMap((p) => p.notes || []))].slice(0, 2);
  if (notes.length) h += `<p class="hs-small">${notes.map(esc).join(' ')}</p>`;
  const other = coast === 'gulf' ? /atlantic/i : coast === 'atlantic' ? /gulf/i : null;
  const notices = (rec.notices || []).filter((n) => !other || !other.test(n.title) || /gulf and atlantic|atlantic and gulf/i.test(n.title));
  if (notices.length) {
    h += `<p class="fr-notice"><strong>Recent rule notices:</strong> ${notices.slice(0, 2).map((n) =>
      `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.id ? `${n.id}: ` : '')}${esc(n.title)}</a>`).join(' · ')}</p>`;
  }
  const fedRows = coast ? (rec.federal?.[coast] || []) : Object.values(rec.federal || {}).flat();
  if (more.length || fedRows.length) {
    h += '<details class="more more-sub"><summary>Other areas and federal closures</summary>';
    for (const p of more) h += `<div class="fr-place">${esc(p.label || p.coasts.map((c) => (c === 'gulf' ? 'Gulf' : 'Atlantic')).join(' and '))}</div>` + placeHTML(p, false);
    for (const f of fedRows) h += `<div class="fr-place">Federal waters, NOAA closures: ${esc(f.species)}</div>` + lines(['open', 'closed'].includes(f.status) ? 'Closed' : 'NOAA table', [f.recreational || 'none listed']);
    h += '</details>';
  }
  const links = [`<a href="${esc(rec.url)}" target="_blank" rel="noopener">FWC rules page</a>`, ...(rec.links || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`)];
  h += `<p class="hs-small">${links.join(' · ')}</p>`;
  h += disclaimerHTML() + '</div>';
  return h;
}

/** Fish open today only after you do something first (declare the trip), for the rules sheet: [{ id, coast, short, until, links }]. */
export function termsNow() {
  const out = [];
  for (const [id, rec] of Object.entries(data?.species || {})) {
    for (const p of rec.places || []) {
      if (!p.terms?.links) continue;
      const region = Object.keys(data.region_coast || {}).find((r) => p.coasts.includes(data.region_coast[r].coast));
      const t = termsFor(id, region);
      if (t) out.push({ id, coast: p.coasts.length > 1 ? '' : p.coasts[0] === 'gulf' ? 'Gulf side' : 'Atlantic side', ...t });
    }
  }
  return out;
}

// Recent rule change notices for the rules sheet (js/rules-sheet.js), newest first in each list: [{ url, t }]
export function rulesNotices() {
  if (!data) return [];
  return [...(data.notices?.fwc_executive_orders || []).slice(0, 4).map((e) => ({ ...e, t: `FWC ${e.id}: ${e.title}` })),
    ...(data.notices?.noaa_bulletins || []).slice(0, 4).map((b) => ({ ...b, t: `NOAA ${b.date}: ${b.title}` }))];
}

// ---------------------------------------------------------------------------
// Off Alabama, Mississippi, Louisiana and Texas (js/staterules.js). Which rules count for a spot there:
//   in a state's water    that state's, and the state you go home to when it is another one
//   in federal water      NOAA's, and the state you go home to (the state it is off, when nothing near is picked)
// Never "open" on a guess: no file yet, words that changed, a state read by hand or a fish the state doesn't list all say "check".
// ---------------------------------------------------------------------------
const FL_HOME = { region: 'PAN', lon: -87.3, lat: 30.2 }; // home through Pensacola's water
const ORDER = ['closed', 'unset', 'check', 'open'];
const worst = (a) => ORDER.find((x) => a.includes(x)) || 'check';
const pointOf = (w) => (w && typeof w === 'object' ? { region: w.region, lon: w.lon, lat: w.lat } : w);
const floridaOnly = (g) => g.land === 'FL' && g.water === 'federal' && !g.near;
const nameOf = (st) => (st === 'FL' ? 'Florida' : STATES[st].name);
const book = (st) => stateFiles().rules?.states?.[st] || null;
/** The states whose rules count at this spot, the one you are off first. */
function counts(g, inState) {
  const water = g.water || (inState ? 'state' : 'line'), land = g.land || g.st;
  return [...new Set([...(water === 'federal' ? [] : [g.st]), ...(g.near ? [g.near] : []), land])];
}
const inWindow = ([from, to], iso) => {
  if (from.length > 5) return iso >= from && (!to || iso <= to);
  const d = iso.slice(5);
  return from <= to ? d >= from && d <= to : d >= from || d <= to;
};
const noaaGulf = (id) => data?.species?.[id]?.federal?.gulf || [];
/** What NOAA's table says about private boats in Gulf federal water: 'open' | 'closed' | 'unset' | 'check'. */
function noaaSays(id, iso) {
  if (id === 'red_drum' || id === 'goliath_grouper') return 'closed'; // 50 CFR 622.92: none from federal water
  const rows = noaaGulf(id).filter((n) => !PRIVATE.test(n.status_why || ''));
  const st = rows.map((n) => on(n, 'status', iso));
  if (st.includes('closed')) return 'closed';
  if (st.includes('unset')) return 'unset';
  if (rulesStale() || st.some((x) => x !== 'open') || /closes when|prohibited/i.test(data?.species?.[id]?.hms?.bag || '')) return 'check';
  return 'open';
}
const daysOld = (iso) => Math.floor((Date.now() - new Date(`${iso}T00:00`)) / 86400000);
/** One state's answer for a fish on a date: { is: 'open' | 'closed' | 'unset' | 'check', why }. */
function stateSays(st, id, iso, federal) {
  const b = book(st), r = b?.species?.[id];
  if (!b) return { is: 'check', why: 'wait' };
  if (!r) return { is: 'check', why: 'unlisted' };
  if (r.changed) return { is: 'check', why: 'changed' };
  if ((r.closed || []).some((w) => inWindow(w, iso)) || (federal && r.fed?.closed || []).some((w) => inWindow(w, iso))) return { is: 'closed' };
  if (r.follows) { const n = noaaSays(id, iso); if (n !== 'open') return { is: n, why: 'noaa' }; }
  if (b.by_hand) return { is: 'check', why: 'hand' };
  if (r.sure === false) return { is: 'check', why: 'sure' };
  return daysOld(r.checked) > STALE_DAYS ? { is: 'check', why: 'stale' } : { is: 'open' };
}
function keepOff(id, g, inState, iso) {
  const out = g.water ? g.water !== 'state' : !inState, a = [];
  for (const st of counts(g, inState)) a.push(st === 'FL' ? keepFL(id, g.st === 'FL' ? g.at : FL_HOME, !out, iso) || 'check' : stateSays(st, id, iso, out).is);
  if (out && g.st !== 'FL') a.push(noaaSays(id, iso));
  // carrying it home past a state that may not allow it on board: read that first
  if (g.land && carryOf(id, g, iso).length) a.push('check');
  return worst(a);
}
/** The states on the way home that limit having this fish on board: [{ st, t, u }]. Only while that state isn't simply open. */
const carryOf = (id, g, iso = today()) => g.pass.filter((s) => s === 'TX' || stateSays(s, id, iso, false).is !== 'open')
  .flatMap((s) => (book(s)?.carry || []).filter((c) => c.fish.includes(id)).map((c) => ({ st: s, ...c })));

/** Sign-ups and reports for one fish on a trip: Florida's reef fish sign-up, or those of the state you land in. [{ t, u }] */
export function tripTodo(id, water) {
  const g = gulf(id, water), land = g ? g.land || g.st : 'FL', fl = land === 'FL' && reefAngler([id]);
  return fl ? [{ t: fl.text, u: fl.url }] : land === 'FL' ? [] : (book(land)?.todo || []).filter((t) => t.fish.includes(id)).slice(0, 1);
}
/** bagWords() where another state's rules count: every state that counts, and NOAA's Gulf limits. The smaller number wins. */
function gulfBag(id, g, iso) {
  const at = counts(g, g.water === 'state'), out = { places: [], gulf: [], hms: '', extra: [], shared: [], size: [], permit: '' };
  if (at.includes('FL')) {
    const fl = floridaBag(id, g.st === 'FL' ? g.at : FL_HOME, iso);
    if (!fl) return fl;
    Object.assign(out, fl, { gulf: [], extra: fl.extra || [] });
  }
  for (const st of at.filter((x) => x !== 'FL')) {
    const r = book(st)?.species?.[id], name = nameOf(st);
    if (!book(st)) return { unread: `${name}'s rules are not loaded yet` };
    if (!r?.bag) return { unread: `${name}'s page gives no limit for it` };
    if (r.changed) return { unread: `${name} changed its page` };
    if (daysOld(r.checked) > STALE_DAYS) out.stale = true;
    out.gulf.push({ bag: r.bag });
    if (r.fed?.bag) out.gulf.push({ bag: r.fed.bag, federal: true });
    if (r.size) out.size.push(r.size);
    // one limit for every kind of flounder, so both count toward it
    const fl = ['southern_flounder', 'gulf_flounder'];
    if (fl.includes(id)) out.shared = [...out.shared.filter((x) => x.id !== 'flounder'), { id: 'flounder', name: 'flounder', fish: fl }];
  }
  const f = stateFiles().rules.federal?.[id], hms = data?.species?.[id]?.hms;
  if (f?.bag) out.gulf.push({ bag: f.bag, federal: true });
  if (f?.size && g.water !== 'state') out.size.push(f.size);
  if (hms?.bag) out.hms = String(hms.bag).replace(/ ?\(FWC:[^)]*\)| ?Florida state waters:[^.]*\./g, '').trim();
  if (g.water !== 'state' && !f && !hms) return { unread: 'we have no federal limit for it' };
  out.size = [...new Set(out.size)];
  return out;
}

/** Why it says "check", in a few words. */
export function checkLabel(id, water) {
  const g = gulf(id, water);
  if (!g) return CHECK_LABEL;
  const by = g.land ? carryOf(id, g).filter((c) => c.st !== g.land) : [];
  if (by.length) return `Read ${by.map((c) => `${STATES[c.st].name}'s`).join(' and ')} rule first`;
  const st = counts(g, false).filter((s) => s !== 'FL').find((s) => stateSays(s, id, today(), false).is === 'check');
  if (!st) return CHECK_LABEL;
  const why = stateSays(st, id, today(), false).why, name = STATES[st].name;
  return why === 'unlisted' ? `No ${name} limit found: ask first` : why === 'changed' ? `${name} changed its page: read it first` : why === 'noaa' || why === 'sure' ? 'Season not clear: ask first' : `Check with ${name} first`;
}
/** Who to ask about a spot, for "Check ..." lines outside the rules box. */
export function askWho(water) {
  const g = gulf(null, water);
  return g ? [...new Set([g.st, g.land || g.st, g.near || g.st])].map((s) => (s === 'FL' ? 'FWC' : STATES[s].agency)).join(' and ') : 'the FWC Fish Rules app';
}

const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
function stateDisclaimer(g) {
  const who = [...new Set([g.st, g.land || g.st, g.near || g.st])], lines2 = who.map((s) => {
    if (s === 'FL') return 'MyFWC.com';
    const b = book(s);
    return `${link(STATES[s].link, STATES[s].agency)}${b?.phone ? ` (${esc(b.phone)})` : ''}`;
  });
  const when = who.map(book).filter(Boolean).map((b) => (b.by_hand ? `${esc(b.name)}'s rules were copied by AI on ${esc(niceDate(b.checked))}. They are not re-checked, because its site does not let our daily check in. ` : `${esc(b.name)} checked ${esc(niceDate(b.checked))}. `)).join('');
  return `<p class="fr-disc">${when}Our copy can be wrong, out of date or miss an emergency change. <strong>Always confirm with ${lines2.join(' and ')}, and NOAA for federal water, before you keep a fish.</strong> ${appLinks()}</p>`;
}

const waitAttr = (id, water, kind) => `data-fr-wait="${esc(JSON.stringify({ id, water: pointOf(water), kind }))}"`;
function waiting(id, water, g, kind) {
  const n = STATES[g.st] || STATES[g.land] || STATES[g.near], bad = stateFiles().failed;
  if (!bad) loadStates();
  return `<div class="fr" ${waitAttr(id, water, kind)}><div class="fr-head">Rules off ${esc(n.name)}</div><p class="hs-warn">${bad ? `${esc(n.name)}'s rules are not on this device.` : `Loading ${esc(n.name)}'s rules.`} ${g.st === 'FL' ? 'They count here too.' : "Florida's rules do not apply here."} Check with ${link(n.link, n.agency)} before you keep a fish.</p></div>`;
}
// Cards drawn before the files came: fill them in where they stand
onStates(() => {
  if (typeof document === 'undefined') return;
  for (const el of document.querySelectorAll('[data-fr-wait]')) {
    const w = JSON.parse(el.dataset.frWait), html = w.kind === 'fold' ? rulesFold(w.id, w.water) : rulesBlock(w.id, w.water);
    el.outerHTML = html;
  }
  for (const el of document.querySelectorAll('[data-fr-chip]')) { const w = JSON.parse(el.dataset.frChip); el.outerHTML = rulesChip(w.id, w.water); }
  document.dispatchEvent(new CustomEvent('staterules'));
});

function stateRow(st, id, r) {
  const n = STATES[st].name;
  if (!r) return `<p class="hs-small">${esc(book(st).unlisted || `${n}'s page gives no limit for this fish. That is not the same as no limit, so ask ${STATES[st].agency} first.`)}</p>`;
  if (r.changed) return `<p class="hs-warn">${esc(n)} changed this part of its page, so we took our copy down${r.now ? `. It now reads: "${esc(r.now)}"` : '.'} ${link(r.url, 'Read it there')} first.</p>`;
  const season = r.season || (r.follows ? `${n}'s water opens and closes with federal water` : '');
  return sizeLines([r.size]) + lines('Bag', [r.bag]) + lines('Season', [season]) + (r.note ? `<p class="hs-small">${esc(r.note)}</p>` : '');
}
function noaaRow(id, st) {
  const f = stateFiles().rules.federal?.[id], hms = data?.species?.[id]?.hms, fed = book(st)?.species?.[id]?.fed;
  let h = fed ? sizeLines([fed.size]) + lines('Bag', [fed.bag]) + lines('Season', [fed.season]) : f ? sizeLines([f.size]) + lines('Bag', [f.bag]) : '';
  if (hms) h += sizeLines([hms.size]) + lines('Bag', [String(hms.bag || '').replace(/ ?\(FWC:[^)]*\)| ?Florida state waters:[^.]*\./g, '')]);
  if (!h) h = '<p class="hs-small">We have no federal limit written down for this fish in the Gulf. Ask NOAA before you keep one.</p>';
  const src = noaaGulf(id);
  if (!fed) for (const n of src) h += PRIVATE.test(n.status_why || '') ? lines('Season', ['Private boats go by the season of the state they land in']) : lines(['open', 'closed'].includes(n.status) ? 'Closed' : 'NOAA table', [n.recreational || 'none listed']);
  const links2 = [f && link(f.url, id === 'red_drum' ? '50 CFR 622.92' : 'Federal rule: sizes'), f && id !== 'red_drum' && link(f.bag_url, 'bags'), src[0] && link(src[0].url, 'NOAA closures')].filter(Boolean);
  return h + (links2.length ? `<p class="hs-small">${links2.join(' · ')}</p>` : '');
}

function stateHead(id, water, g) {
  const home = g.land && g.land !== g.st ? `, landing in ${nameOf(g.land)}` : '', k = keepAt(id, water, false);
  const b = k === 'closed' ? '<span class="fr-badge fr-closed">Closed now</span>' : k === 'open' ? '<span class="fr-badge fr-open">Open now</span>' : `<span class="fr-badge fr-closed">${esc(k === 'unset' ? 'No season announced' : checkLabel(id, water))}</span>`;
  return `<div class="fr-head">Rules ${g.st === 'FL' ? 'in' : 'off'} ${esc(nameOf(g.st))}${esc(home)} ${b}</div>`;
}
/** What has to stay in view: the warning about carrying it past a state, and what to do before landing it. */
function stateFirst(id, g) {
  const c = carryOf(id, g), todo = tripTodo(id, g.at);
  return c.map((x) => `<p class="hs-warn">${esc(x.t)} ${link(x.u, 'Source')}</p>`).join('') + todo.map((t) => `<p class="hs-warn">${esc(t.t)} ${link(t.u, 'How')}</p>`).join('');
}
function stateBlock(id, water, g, first = true) {
  if (!stateFiles().rules) return waiting(id, water, g, 'block');
  const n = STATES[g.st], who = counts(g, false), land = g.land || g.st, reach = g.water, hms = data?.species?.[id]?.hms;
  const miles = stateFiles().rules.reef.includes(id) ? 9 : n?.all;
  const where = g.near ? `This spot is within a mile of the line between ${nameOf(g.st)} and ${nameOf(g.near)}, so go by both states' rules.`
    : !n ? `You land in ${nameOf(land)}, so its rules count too.` : reach === 'state' ? `This spot is in ${n.name} state water, which reaches ${miles} nautical miles out for this fish.`
    : reach === 'federal' ? `This spot is in federal water. ${n.name}'s own water ends ${miles} nautical miles out for this fish.`
    : reach === 'line' ? 'This spot is within a mile of a state or federal line, so go by every rule below.' : `${n.name}'s own water reaches ${miles} nautical miles out for this fish. Past that it is federal water.`;
  let h = `<div class="fr">${stateHead(id, water, g)}<p class="hs-small">${esc(where)}</p>${first ? stateFirst(id, g) : ''}`;
  const part = (st) => {
    if (st === 'FL') {
      const rec = data?.species?.[id], p = rec ? placesFor(rec, g.st === 'FL' ? g.at : FL_HOME).main[0] : null;
      return `<div class="fr-place">Florida${land === 'FL' && g.st !== 'FL' ? ', where you land' : ''}</div>${p ? placeHTML(p, false) + (nextChange(p) ? `<p class="hs-small"><strong>${esc(nextChange(p))}</strong></p>` : '') : '<p class="hs-small">No Florida rule on this device.</p>'}<p class="hs-small">You need a Florida saltwater license to land fish in Florida, wherever you caught them, and fish must be landed whole. ${link('https://myfwc.com/license/recreational/saltwater-fishing/', 'FWC licenses')}${rec ? ` · ${link(rec.url, 'FWC rules page')}` : ''}</p>`;
    }
    const r = book(st).species[id];
    return `<div class="fr-place">${esc(STATES[st].name)}${st === land && st !== g.st ? ', where you land' : ' state water'}</div>${stateRow(st, id, r)}<p class="hs-small">${link(r?.url || STATES[st].link, `${STATES[st].name} rules page`)}</p>`;
  };
  h += who.map(part).join('');
  const fed = `<div class="fr-place">Federal water</div>${noaaRow(id, land)}`;
  if (g.water !== 'state' || hms) h += `${fed}${stateFiles().rules.reef.includes(id) ? gearLine() : ''}<p class="hs-small">A fish from federal water has to meet the federal rule and the rule where you land it. When they differ, the stricter one is the safe one.</p>`;
  else if (who.length > 1) h += '<p class="hs-small">Where the two states differ, the stricter rule is the safe one.</p>';
  if (!g.land && !g.near) h += '<p class="hs-small">Going home to another state? Pick where you leave from at the top of the map, and that state\'s rules show here too.</p>';
  const rest = [...new Set([g.st, land, g.near])].filter((s) => s && s !== 'FL'), out = who.includes(g.st) ? '' : part(g.st);
  h += `<details class="more more-sub"><summary>${esc(rest.map((s) => STATES[s].name).join(' and '))}: licenses and more</summary>${out}${g.water === 'state' && !hms ? fed : ''}`
    + rest.map((s) => book(s).lines.map((l) => `<p class="hs-small"><strong>${esc(rest.length > 1 ? `${STATES[s].name}, ${l.k.toLowerCase()}` : l.k)}:</strong> ${esc(l.t)} ${link(l.u, 'Source')}</p>`).join('')
      + (book(s).news.length ? `<p class="fr-notice"><strong>${esc(STATES[s].name)} news:</strong> ${book(s).news.slice(0, 3).map((x) => link(x.url, x.t)).join(' · ')}</p>` : '')).join('') + '</details>';
  return h + stateDisclaimer(g) + '</div>';
}
const gearLine = () => { const x = stateFiles().rules.gear; return `<p class="hs-small">${esc(x.t)} ${link(x.u, 'Source')}</p>`; };
function stateFold(id, water, g) {
  if (!stateFiles().rules) return waiting(id, water, g, 'fold');
  return `${stateFirst(id, g)}<details class="more hs-rules-fold"><summary>Rules: size, bag, season ${rulesChip(id, water)}</summary><div class="more-body">${stateBlock(id, water, g, false)}</div></details>`;
}

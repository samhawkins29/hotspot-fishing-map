// Size, bag and season rules for each fish, read from data/fish-rules.json.
// That file is rebuilt every morning by .github/workflows/fish-rules.yml from FWC and NOAA Fisheries pages
// (tools/fetch_fish_rules.py). Rules are shown in FWC's / NOAA's own words, always with the reminder to
// confirm in the FWC Fish Rules app or with FWC/NOAA, because a copy can be wrong or out of date.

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

export function disclaimerHTML() {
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
export const privateOpen = (id, water, iso = today()) => !!look(id, water, iso)?.noaa.some((x) => PRIVATE.test(x.status_why || '')) && keepAt(id, water, false, iso) === 'open';

/**
 * The words that say how many of a fish may be kept at a spot, for adding up a crew's box (js/box-limits.js): FWC's bag lines, the federal
 * HMS line, and the shared federal limits it falls under. null = the rules file is missing or doesn't list the fish.
 * stale: this fish was not re-checked for a few days. season: FWC gives a season here that the daily job could not read.
 */
export function bagWords(id, water, iso = today()) {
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
  const body = rulesBlock(id, water);
  if (!body) return '';
  // something to do before you go (declare the trip) stays in view, with its link
  const t = termsFor(id, water), first = t?.links ? `<p class="hs-warn fr-first">You may keep one ${esc(t.short[0].toLowerCase() + t.short.slice(1))} ${termsLinks(t, { only: true })}</p>` : '';
  return `${first}<details class="more hs-rules-fold"><summary>Rules: size, bag, season ${rulesChip(id, water)}</summary><div class="more-body">${body}</div></details>`;
}

// HTML block for a species card. water = app region id (NE, ECF, SE, KEYS, SW, BIGBEND, PAN), a point { region, lon, lat } or null.
export function rulesBlock(id, water) {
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

// Size, bag and season rules for each fish, read from data/fish-rules.json.
// That file is rebuilt every morning by .github/workflows/fish-rules.yml from FWC and NOAA Fisheries pages
// (tools/fetch_fish_rules.py). Rules are shown in FWC's / NOAA's own words, always with the reminder to
// confirm in the FWC Fish Rules app or with FWC/NOAA, because a copy can be wrong or out of date.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STALE_DAYS = 3; // after this, hide open/closed badges: the dates may have moved on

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
function placesFor(rec, region) {
  const rc = data.region_coast?.[region];
  const coast = rc?.coast;
  const all = rec.places || [];
  if (!coast) return { main: all.slice(0, 1), more: all.slice(1) };
  let here = all.filter((p) => p.coasts.includes(coast));
  if (rec.regional) {
    const want = rc.fwc_regions || [];
    const hit = want.map((n) => all.find((p) => p.label === n)).find(Boolean);
    if (hit) return { main: [hit], more: all.filter((p) => p !== hit), coast };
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

function placeHTML(p, showLabel) {
  let h = '';
  if (showLabel && p.label) h += `<div class="fr-place">${esc(p.label)}</div>`;
  h += sizeLines(p.size) + lines('Bag', p.bag) + lines('Season', p.season);
  return h;
}

function badge(status, where) {
  if (status === 'closed') return `<span class="fr-badge fr-closed">Closed now${where ? ` in ${esc(where)}` : ''}</span>`;
  if (status === 'open') return `<span class="fr-badge fr-open">Open now${where ? ` in ${esc(where)}` : ''}</span>`;
  return '';
}

// Is keeping this fish closed today where the region is? true / false, or null when unknown
// (no data, rules not re-checked for a few days, or a fish the rules file doesn't list).
// Used for the short "Closed to keeping now" labels on the fish list and the Top spots card.
export function closedNow(id, region) {
  if (!data || ageDays() > STALE_DAYS) return null;
  const rec = data.species?.[id];
  if (!rec) return null;
  const p = placesFor(rec, region).main[0];
  if (!p) return null;
  // a separate federal block (the tilefish) counts too: those fish live far outside state waters
  return p.status_state === 'closed' || p.status_federal === 'closed' || fedBlocks(rec, region).some((b) => b.status_federal === 'closed');
}

const isFed = (p) => /^federal/i.test(p.label);
const fedBlocks = (rec, region) => { const c = data.region_coast?.[region]?.coast; return c ? (rec.places || []).filter((p) => isFed(p) && p.coasts.includes(c)) : []; };

/**
 * May this fish be kept at one spot today? 'closed' | 'check' (NOAA has special terms: read them first) | 'open' |
 * null (stale or no rules). inState = the spot is clearly inside state waters. Anywhere else a closure on either
 * side counts, because a boat in federal waters comes home through state waters.
 */
export function keepAt(id, region, inState) {
  if (!data || ageDays() > STALE_DAYS) return null;
  const rec = data.species?.[id];
  if (!rec) return null;
  const { main, coast } = placesFor(rec, region);
  const p = main[0];
  if (p?.status_state === 'closed') return 'closed';
  const noaa = coast ? rec.federal?.[coast] || [] : [];
  if (!inState && (p?.status_federal === 'closed' || fedBlocks(rec, region).some((b) => b.status_federal === 'closed') || noaa.some((n) => n.status === 'closed'))) return 'closed';
  // NOAA's table gives words instead of dates (red snapper: declared trips only), or a quota can shut it any day (bluefin)
  if ((!inState && noaa.some((n) => n.status === 'unknown' && n.recreational)) || /closes when/i.test(rec.hms?.bag || '')) return 'check';
  return 'open';
}

// Today's open/closed in one word, using the same badges as rulesBlock: 'open', 'closed', 'mixed'
// (state and federal waters differ, or one is unknown) or null when stale or unknown.
export function rulesStatus(id, region) {
  if (!data || ageDays() > STALE_DAYS) return null;
  const rec = data.species?.[id];
  if (!rec) return null;
  const { main, coast } = placesFor(rec, region);
  const p = main[0];
  if (!p) return null;
  const st = [p.status_state, p.status_federal];
  const fed = coast ? (rec.federal?.[coast] || [])[0] : null;
  if (fed?.status === 'closed' || fedBlocks(rec, region).some((b) => b.status_federal === 'closed')) st[1] = 'closed';
  if (st.every((x) => x === 'closed')) return 'closed';
  if (st.every((x) => x === 'open')) return 'open';
  return st.some((x) => x === 'closed' || x === 'open') ? 'mixed' : null;
}

/** Today's answer as a small label: open, closed, or read NOAA first ('' when unknown). onlyStop: '' when it is simply open. */
export function rulesChip(id, region, { onlyStop = false } = {}) {
  const st = rulesStatus(id, region);
  if (st === 'closed') return '<span class="hs-closed">Closed now: release only</span>';
  if (st === 'mixed') return '<span class="hs-closed">State and federal waters differ</span>';
  if (st === 'open' && keepAt(id, region, false) === 'check') return '<span class="hs-closed">Read NOAA\'s terms first</span>';
  return st === 'open' && !onlyStop ? '<span class="hs-open">Open now</span>' : '';
}

// The rules block folded under one line that still says open or closed today (fish tap cards).
// The confirm-with-FWC line stays outside, on the card.
export function rulesFold(id, region) {
  const body = rulesBlock(id, region);
  if (!body) return '';
  return `<details class="more hs-rules-fold"><summary>Rules: size, bag, season ${rulesChip(id, region)}</summary><div class="more-body">${body}</div></details>`;
}

// HTML block for a species card. region = app region id (NE, ECF, SE, KEYS, SW, BIGBEND, PAN) or null.
export function rulesBlock(id, region) {
  if (!data) return '';
  const rec = data.species?.[id];
  if (!rec) return `<div class="fr">${disclaimerHTML()}</div>`;
  const fresh = ageDays() <= STALE_DAYS;
  const { main, more, coast } = placesFor(rec, region);
  let h = '<div class="fr">';
  h += `<div class="fr-head">Rules${coast ? ` (${coast === 'gulf' ? 'Gulf' : 'Atlantic'} side)` : ''}`;
  if (fresh && main[0]) {
    const p = main[0];
    const sameFed = p.status_state === p.status_federal;
    h += ' ' + badge(p.status_state, sameFed ? '' : 'state waters');
    if (!sameFed) h += ' ' + badge(p.status_federal, 'federal waters');
  }
  if (fresh && coast) {
    const fed = (rec.federal?.[coast] || [])[0];
    if (fed && fed.status === 'closed' && main[0]?.status_federal !== 'closed') h += ' ' + badge('closed', 'federal waters (NOAA)');
  }
  h += '</div>';
  if (!fresh && main[0]) h += '<p class="fr-stale">These rules have not been re-checked for a few days, so open or closed may have changed.</p>';
  for (const p of main) h += placeHTML(p, main.length > 1 || rec.regional);
  if (rec.hms) h += `<div class="fr-place">Federal HMS rules (NOAA)</div>` + sizeLines([rec.hms.size]) + lines('Bag', [rec.hms.bag]);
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
    for (const f of fedRows) h += `<div class="fr-place">Federal waters, NOAA closures: ${esc(f.species)}</div>` + lines('Closed', [f.recreational || 'none listed']);
    h += '</details>';
  }
  const links = [`<a href="${esc(rec.url)}" target="_blank" rel="noopener">FWC rules page</a>`, ...(rec.links || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`)];
  h += `<p class="hs-small">${links.join(' · ')}</p>`;
  h += disclaimerHTML() + '</div>';
  return h;
}

// Extra content for the "Check the rules" sheet: freshness, recent notices, app links
export function rulesSheetHTML() {
  if (!data) return '';
  let h = disclaimerHTML();
  const n = [...(data.notices?.fwc_executive_orders || []).slice(0, 4).map((e) => ({ ...e, t: `FWC ${e.id}: ${e.title}` })),
    ...(data.notices?.noaa_bulletins || []).slice(0, 4).map((b) => ({ ...b, t: `NOAA ${b.date}: ${b.title}` }))];
  if (n.length) {
    h += '<h3>Recent rule change notices</h3><ul>' + n.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)}</a></li>`).join('') + '</ul>';
  }
  return h;
}

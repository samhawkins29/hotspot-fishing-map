// Trip prep (Plan > Plan my trip), in three steps: 1 Fish (day, where you leave from, up to 4 fish, picked for you until you
// choose your own), 2 My day (a spot for each fish, order, hours, weather, miles; js/dayplan.js) and 3 Get ready (checklist,
// float plan, maps to save, pack list, and each fish's rods, rigs to tie, bait and lures, what to focus on, release gear and
// the rules block, folded). Print it or save it as PDF: one to two pages.
//
// Knowledge base: data/tackle.json (sources listed per rig, setup and fish). Fish seasons, water temps,
// depths and technique notes come from data/hotspot-rules.json. Limits come only from the daily
// FWC/NOAA copy (js/fishrules.js). Rig Book rigs (parts, knots, why notes) come from data/rigbook.json, copied
// from Samuel's Rig Book by tools/import_rigbook.py. Every rig is drawn by js/rig-art.js: tap a part to see what it is
// and why it's used; rigs with size options get a Size drop-down that redraws the whole matched set. Everything works offline once the files are cached.
//
// initTripPrep({ map, hotspots, ...day planner hooks }) -> { open({ fish, ramp, tab }), close(), toggle() }
//   open({ fish: ['wahoo'] }) puts that fish in the trip and shows the day (the 'plantrip' event in js/app.js)
// The planned trip is saved in localStorage 'hotspot.tripprep.v1' (the day plan is its `day`) and announced with a
// 'tripprep' event on document, so the float plan can show where the trip is going. Trips you save: 'hotspot.days.v1', each
// { key, name, saved, trip }; the trip being planned knows which one it came from (trip.plan = { key, name }), so you can save changes to it.
import { buildRundown, fishForKind, kindOfGroup, bestMonths, seasonKey, MAX_FISH } from './tripprep-engine.js';
import { rulesBlock, fishRulesReady, termsLinks } from './fishrules.js';
import { STATES, askAgency, noScores } from './staterules.js';
import { moonPhase } from './moon.js';
import { rigArtHTML, bindRigArt } from './rig-art.js';
import { loadPremium, buildView, swapLine } from './rig-premium.js';
import { openGuide } from './guides.js';
import { compileRules, regionOf, localTier, localSeason, SEASON_GATE } from './hotspot-engine.js';
import { fromButtonHTML, nearestInlet, pickedPlace, pickInlet, pickPlace, portById } from './inlets.js';
import { placeOfRamp } from './leaving.js';
import { loadBoat } from './boat.js';
import { loadOdds } from './fishrank.js';
import { orderFish, anglerOdds, runParams, SIDE_FISH, SPECIAL_TRIP } from './fishrank-engine.js';
import { initDayPlan } from './dayplan.js';
import { daysTo, WATCH_DAYS, SCORE_PTS } from './tripwatch.js';
import { initDrive } from './drive.js';
import { loadAlso, suggest, worthSaying, alsoHTML } from './alsocaught.js';
import { loadWanted, loadCrew, saveCrew, pickBox, yourBox, boxHTML, boxLine, boxText } from './yourbox.js';

export const TRIP_KEY = 'hotspot.tripprep.v1';
// rig sizes the person picked ({ 'fish:rig': sizeId }); kept across trips
const DAYS_KEY = 'hotspot.days.v1', MAX_DAYS = 40;
const TABS = [['fish', 'Fish'], ['day', 'My day'], ['ready', 'Get ready']];
const SIZES_KEY = 'hotspot.tripprep.sizes.v1';
export const loadSizes = () => { try { return JSON.parse(localStorage.getItem(SIZES_KEY)) || {}; } catch { return {}; } };
/** Remember a size picked in Plan > Rigs ('fish:rig' or 'book:rig'); Trip prep shows the same one. */
export function saveSize(key, id) { try { localStorage.setItem(SIZES_KEY, JSON.stringify({ ...loadSizes(), [key]: id })); } catch { /* storage blocked */ } }
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return iso(d); };
// the group we pick from for each kind of trip (offshore adds one trolled fish)
const MAIN_GROUP = { offshore: 'reef_bottom', reef: 'reef_bottom', nearshore: 'coastal_pelagic', inshore: 'inshore' };
const DOT = { peak: 'tp-dot-peak', fair: 'tp-dot-fair', slow: 'tp-dot-slow', off: 'tp-dot-off', none: 'tp-dot-none' };

let kbP = null, rulesP = null, tipsP = null, bookP = null, gradesP = null;
/** The tackle knowledge base, fish rules, tips, Rig Book rigs and the premium parts. Shared with Plan > Rigs (js/rigs.js). */
export function loadData() {
  if (!kbP) kbP = fetch('data/tackle.json').then((r) => { if (!r.ok) throw new Error('tackle ' + r.status); return r.json(); }).catch((e) => { kbP = null; throw e; });
  if (!rulesP) rulesP = fetch('data/hotspot-rules.json').then((r) => { if (!r.ok) throw new Error('rules ' + r.status); return r.json(); }).catch((e) => { rulesP = null; throw e; });
  // captain tips are optional: the rundown works without them
  // forum/club tips and their zero-trust grades ride along on the same object (docs/TIP-TRUST.md)
  const opt = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!tipsP) tipsP = Promise.all([opt('data/expert-tips.json'), opt('data/community-tips.json'), opt('data/tip-grades.json'), opt('data/shared-howto.json')])
    .then(([e, community, grades, shared]) => (e || community ? { ...(e || {}), community, grades, shared } : null));
  // Rig Book rigs (Samuel's rig diagrams) are optional too
  if (!bookP) bookP = opt('data/rigbook.json');
  // source grades (docs/SOURCE-RATINGS.md) are optional: without them the links show with no letter
  if (!gradesP) gradesP = opt('data/source-grades.json');
  const graded = Promise.all([kbP, gradesP]).then(([kb, g]) => { if (g) kb.source_grades = g.sources; return kb; });
  return Promise.all([graded, rulesP, tipsP, bookP, fishRulesReady, loadPremium(), loadWanted()]);
}

const loadDays = () => { try { return JSON.parse(localStorage.getItem(DAYS_KEY)) || []; } catch { return []; } };
const storeDays = (list) => { try { localStorage.setItem(DAYS_KEY, JSON.stringify(list.slice(0, MAX_DAYS))); return true; } catch { return false; } };
const ownName = (t) => `${(t.day.fish || t.fishNames || []).join(', ')} out of ${t.day.fromName}`;
/** Save a trip: over the one named by key, else as a new one on top. -> the saved entry, or null when the list is full or this device would not save it. */
function keepTrip(t, { key = null, name = '' } = {}) {
  const days = loadDays(), n = days.findIndex((d) => d.key === key);
  const e = { key: n >= 0 ? key : `t${Date.now().toString(36)}`, name: name || days[n]?.name || ownName(t), saved: new Date().toISOString(), trip: JSON.parse(JSON.stringify(t)) };
  e.trip.plan = { key: e.key, name: e.name };
  if (n < 0 && days.length >= MAX_DAYS) return null; // never push out a trip you saved
  if (n >= 0) days[n] = e; else days.unshift(e);
  return storeDays(days) ? e : null;
}
/** A planned day has passed: keep it, unless it came from a saved trip or the same fish from the same place is there already. */
function keepPassed(t) {
  const same = (d) => d.key === t.plan?.key || (d.trip.day?.from === t.day.from && [...d.trip.fish].sort().join() === [...t.fish].sort().join());
  if (!loadDays().some(same)) keepTrip(t);
}

function loadTrip() {
  try {
    const t = JSON.parse(localStorage.getItem(TRIP_KEY));
    if (t && t.date && t.date >= iso(new Date())) return t;
    // the day has passed: a day you planned goes to your saved days, so you can use it again
    if (t?.day?.text) { keepPassed(t); localStorage.removeItem(TRIP_KEY); }
  } catch { /* storage blocked */ }
  return null;
}

const list = (arr, cls = '') => (arr && arr.length ? `<ul class="tp-list ${cls}">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
const typical = (o) => (o.basis === 'estimate' ? ' <span class="tp-typ">typical</span>' : o.weak ? ' <span class="tp-typ" title="Every source for this rig is graded under C">thin source</span>' : '');

function sourcesHTML(srcs) {
  if (!srcs.length) return '';
  return `<p class="tp-src">Sources: ${srcs.map((s) => (s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title)) + (s.grade ? ` <span class="tp-grade" title="Source grade, A best to F">${esc(s.grade)}</span>` : '')).join(' · ')}</p>`;
}

const won = (t) => (t.won ? ` (won the ${t.won.year} ${esc(t.won.event)})` : '');
function tipsHTML(tips, printing) {
  if (!tips?.length) return '';
  const src = (t) => (t.source?.url ? ` <a class="tp-tip-src" href="${esc(t.source.url)}" target="_blank" rel="noopener">source</a>` : '');
  if (printing) return `<p class="tp-inline"><b>What the captains say:</b> ${tips.slice(0, 2).map((t) => `${esc(t.who)}${t.from ? ` (${esc(t.from)})` : ''}${won(t)}: ${esc(t.summary || t.claim)}`).join('; ')}</p>`;
  return `<h4>What the captains say</h4><ul class="tp-list tp-tips">${tips.map((t) => `<li><b>${esc(t.who)}</b>${t.from ? ` (${esc(t.from)}: same season, depth and bait as here)` : ''}${won(t)}<b>:</b> ${esc(t.claim || t.summary)}${t.quote ? ` <i>"${esc(t.quote)}"</i>` : ''}${t.grade ? ` <span class="tp-typ" title="${esc(t.label)}">grade ${esc(t.grade)}</span>` : ''}${src(t)}</li>`).join('')}</ul>
    <p class="tp-muted">Public advice in our own words, credited with a link. These captains have not reviewed or endorsed this app.</p>`;
}

const RIG_BOOK = 'https://samhawkins29.github.io/Rig-Book/';
const partLine = (p, short = false) => {
  const bits = [p.size, p.length].map((v) => (v === null ? (short ? '' : 'not set') : v)).filter(Boolean);
  const kind = { braid: 'braid', mono: 'mono', fluoro: 'fluorocarbon', wire: 'wire' }[p.type];
  const label = kind && !new RegExp(kind.slice(0, 4), 'i').test(p.label) ? `${p.label} (${kind})` : p.label;
  return `${label}${p.count > 1 ? ` (x${p.count})` : ''}${bits.length ? `: ${bits.join(', ')}` : ''}`;
};
const knots = (r) => [...new Set([...(r.connections || []), ...(r.parts || []).flatMap((p) => p.branch?.connections || [])]
  .map((c) => c.name).filter((n) => n && !/not specified/i.test(n)))];
// the everyday or premium version of a rig (one choice for every rig, js/rig-premium.js)
const view = (r) => (r.connections ? buildView(`book:${r.id}`, r, r.sizeId) : buildView(`tackle:${r.id}`, r.art, r.size));
const swapText = (r) => { const s = view(r).build?.swaps; return s ? ` <b>Premium:</b> ${esc(s.map(swapLine).join('; '))}.` : ''; };
function art(rig, opts) {
  try { return rigArtHTML(rig, opts); } catch (e) { console.warn('rig drawing', rig?.name, e); return ''; }
}

/** Who a rig is for ("Wahoo rig") and what to change for the other fish, when two fish's rigs get mixed up. */
function whoHTML(cmp, key, printing) {
  const w = cmp?.rigs?.[key];
  if (!w) return '';
  return printing ? ` [${esc(w.tag)}]` : `<p class="tp-who"><span class="tp-who-tag${w.for.length > 1 ? ' tp-who-both' : ''}">${esc(w.tag)}</span> ${esc(w.note)}</p>`;
}
/** The side-by-side table (kingfish rig or wahoo rig). */
export function compareHTML(c, printing) {
  if (!c) return '';
  if (printing) return `<p class="tp-inline"><b>${esc(c.title)}</b> ${esc(c.short)} ${c.rows.filter((r) => /wire|treble hooks/i.test(r.what)).map((r) => `<b>${esc(r.what)}:</b> ${c.cols.map((n, i) => `${esc(n)} ${esc(r.cells[i])}`).join('; ')}.`).join(' ')}</p>`;
  return `<details class="tp-cmp" open><summary>${esc(c.title)}</summary>
    <p>${esc(c.short)}</p>
    <table><thead><tr><th scope="col"><span class="tp-sr">What</span></th>${c.cols.map((n) => `<th scope="col">${esc(n)}</th>`).join('')}</tr></thead>
    <tbody>${c.rows.map((r) => `<tr><th scope="row">${esc(r.what)}</th>${r.cells.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="tp-cmp-both">${esc(c.both)}</p>${sourcesHTML(c.sources)}</details>`;
}

/** One Rig Book rig: name, who it's from, drawing, knots, notes. */
export function bookRigCard(r, cmp) {
  const who = r.origin === 'samuel' ? 'Samuel\'s rig' : r.captain ? esc(r.captain) : '';
  const v = view(r);
  const k = knots(v.art);
  const more = [
    r.notes ? `<p>${esc(r.notes)}</p>` : '',
    r.differ?.length ? `<p><b>Sources differ:</b></p>${list(r.differ)}` : '',
    r.verified ? `<p class="tp-muted">Checked: ${esc(r.verified)}</p>` : '',
    sourcesHTML(r.sources || []),
  ].join('');
  return `<div class="tp-book">
      <p class="tp-book-name"><b>${esc(r.name)}</b>${who ? ` <span class="tp-book-who">${who}</span>` : ''}</p>
      ${whoHTML(cmp, `book:${r.id}`)}
      ${r.summary ? `<p class="tp-muted">${esc(r.summary)}</p>` : ''}
      ${art(v.art, { build: v.build, key: `book|${r.id}`, sizes: r.sizeSets, size: r.sizeId, sizeFor: r.sizeFor })}
      ${k.length ? `<p class="tp-inline"><b>Knots:</b> ${esc(k.join(', '))}</p>` : ''}
      ${r.guessed_fish ? '<p class="tp-muted">The Rig Book doesn\'t name a fish for this rig yet; we matched it.</p>' : ''}
      ${more ? `<details class="tp-how"><summary>Notes and sources</summary>${more}</details>` : ''}
      <a class="tp-btn tp-book-link" href="${RIG_BOOK}#/rig/${encodeURIComponent(r.id)}" target="_blank" rel="noopener">Step through in Rig Book</a>
  </div>`;
}

/** Rig Book rigs for one fish (diagram, parts, knots, who it's from, link to step through it). */
function bookRigsHTML(rigs, printing, cmp) {
  if (!rigs?.length) return '';
  // Rig Book rigs with size sets come already drawn with the picked set (tripprep-engine bookRigSized)
  if (printing) return `<p class="tp-inline"><b>From the Rig Book:</b> ${rigs.map((r) => `${esc(r.name)}${whoHTML(cmp, `book:${r.id}`, true)}${r.sizeLabel ? `, ${esc(r.sizeLabel)}` : ''} (${esc(r.parts.map((p) => partLine(p, true)).join('; '))})${swapText(r)}`).join(' · ')}</p>`;
  const cards = rigs.map((r) => bookRigCard(r, cmp)).join('');
  const capt = rigs.some((r) => r.captain && r.origin !== 'samuel') ? ' Captains are credited for the rig they published; they have not reviewed or endorsed this app.' : '';
  return `<h4>From the Rig Book</h4>${cards}<help-note class="tp-muted">Rigs from Samuel's Rig Book. A part with no size shown isn't pinned down yet.${capt}</help-note>`;
}

function anglersHTML(tips, printing) {
  if (!tips?.length || printing) return '';
  const src = (t) => (t.source?.url ? ` <a class="tp-tip-src" href="${esc(t.source.url)}" target="_blank" rel="noopener">source</a>` : '');
  return `<h4>What local anglers report</h4><ul class="tp-list tp-tips">${tips.map((t) => `<li><b>${esc(t.who)}</b>${t.where ? ` (${esc(t.where)})` : ''}: ${esc(t.claim || t.summary)} <span class="tp-typ" title="${esc(t.label)}">grade ${esc(t.grade)}</span>${src(t)}</li>`).join('')}</ul>
    <help-note class="tp-muted">Forum, club and shop posts in our own words. Shown only after checking against the app's science and other anglers.</help-note>`;
}

/** One tackle rig (data/tackle.json, already sized with sizedRig): name, drawing, parts list, how to tie and fish it. */
export function tackleRigCard(r, { fishId, cmp = null, printing = false }) {
  // the drawing carries the size drop-down; picking a size redraws the whole matched set (hook, leader, line, weight, hardware)
  const v = view(r);
  const drawing = () => (r.art ? art({ ...v.art, name: r.name }, { build: v.build, key: `${fishId}|${r.id}`, sizes: r.sizes, size: r.size, sizeFor: r.sizeFor }) : '');
  return `<div class="tp-rig"><b>${esc(r.name)}</b>${printing && r.sizeLabel ? ` (${esc(r.sizeLabel)})` : ''}${typical(r)}${whoHTML(cmp, `tackle:${r.id}`, printing)}${printing
    ? `: ${esc(r.parts.join('; '))}.${swapText(r)}`
    : `${drawing()}<details class="tp-how"><summary>Parts list, how to tie and fish it</summary>${v.build?.swaps ? '<p class="tp-muted">This is the everyday list. Swap in the ★ parts shown under the drawing.</p>' : ''}${list(r.parts, 'tp-parts')}${list(r.steps)}${v.build?.titanium ? '<p class="tp-muted">With titanium, tie a 4-turn clinch knot wherever these steps say haywire twist.</p>' : ''}${r.when ? `<p class="tp-muted">${esc(r.when)}</p>` : ''}${sourcesHTML(r.cited || [])}</details>`}</div>`;
}

/** One fish's section of the rundown. */
function fishHTML(f, region, printing, showCompare = true, open = true) {
  const season = `<span class="tp-dot ${DOT[f.seasonWord.key]}" aria-hidden="true"></span>${esc(f.name)} <span class="tp-season">${esc(f.seasonWord.text)}</span>`;
  // on screen each fish is one line until you open it; its drawings are made then
  if (!open) return `<details class="more tp-gearfold" data-tp-fold="gear-${esc(f.id)}"><summary><span>${season}</span></summary></details>`;
  const facts = [];
  if (f.best) facts.push(`Best here: ${esc(f.best)}`);
  if (f.sst && f.sst.min != null) facts.push(`Water ${Math.round(f.sst.min)}–${Math.round(f.sst.max)} °F`);
  if (f.depth && f.depth.min != null) facts.push(`Bottom ${f.depth.min}–${f.depth.max} ft`);
  if (f.forage.length) facts.push(`Eating ${esc(f.forage.join(', '))}`);
  // print is a compact 1-2 page sheet: inline lists, no tying steps, rod details only in the pack list
  const inline = (label, arr) => (arr.length ? `<p class="tp-inline"><b>${label}:</b> ${arr.map(esc).join('; ')}</p>` : '');
  const block = (label, arr) => (printing ? inline(label, arr) : arr.length ? `<h4>${label}</h4>${list(arr)}` : '');
  const timing = f.troll.find((t) => t.timing)?.timing || '';
  const troll = f.troll.map((t) => `<li><b>${esc(t.method)}:</b> ${esc(t.line)}${!printing && t.timing ? `. ${esc(t.timing)}` : ''}${t.spread && !printing ? ` <span class="tp-muted">${esc(t.spread)}</span>` : ''}</li>`).join('');
  const rods = printing
    ? inline('Rod and reel', f.setups.map((s) => s.name))
    : f.setups.length ? `<h4>Rod and reel</h4><ul class="tp-list">${f.setups.map((s) => `<li><b>${esc(s.name)}</b>${typical(s)}: ${esc(s.rod)}; ${esc(s.reel)}; ${esc(s.line)}; leader ${esc(s.leader)}.</li>`).join('')}</ul>` : '';
  const rigs = f.rigs.map((r) => tackleRigCard(r, { fishId: f.id, cmp: f.compare, printing })).join('');
  const [top, end] = printing ? [`<section class="tp-fish"><h3>${season}</h3>`, '</section>']
    : [`<details class="more tp-gearfold" data-tp-fold="gear-${esc(f.id)}" open><summary><span>${season}</span></summary><div class="more-body tp-gearbody">`, '</div></details>'];
  return `${top}
    ${facts.length ? `<p class="tp-facts">${facts.join(' · ')}</p>` : ''}
    ${f.focus.length ? `<h4>Focus on</h4>${list(printing ? f.focus.slice(0, 3) : f.focus)}` : ''}
    ${troll ? `<h4>Trolling plan for this area and month</h4><ul class="tp-list">${troll}</ul>${printing && timing ? `<p class="tp-inline"><b>When:</b> ${esc(timing)}</p>` : ''}` : ''}
    ${rods}
    ${showCompare ? compareHTML(f.compare, printing) : ''}
    ${rigs ? `<h4>Rigs to tie</h4>${rigs}` : ''}
    ${bookRigsHTML(f.bookRigs, printing, f.compare)}
    ${!printing && f.guides?.length ? `<p class="tp-guides"><b>How-to guides:</b> ${f.guides.map((g) => `<button type="button" class="tp-guide-btn" data-tp-guide="${esc(g.id)}">${esc(g.title)} ›</button>`).join(' ')}</p>` : ''}
    ${block('Bait', f.baits)}
    ${block('Lures', f.lures)}
    ${block('What else people use', f.variations)}
    ${tipsHTML(f.tips, printing)}
    ${anglersHTML(f.anglers, printing)}
    ${printing ? '' : '<h4>Release and gear rules</h4>'}
    ${f.gearRule && !STATES[region] ? `<p class="tp-gear">${esc(f.gearRule)} <span class="tp-muted">Copied 2026-12-20; confirm with FWC.</span></p>` : ''}
    ${printing ? '' : list(f.release)}
    ${f.releaseTip ? `<p${printing ? ' class="tp-inline"' : ''}>${printing ? '<b>Release:</b> ' : ''}${esc(f.releaseTip)}</p>` : ''}
    <div class="tp-rules">${rulesBlock(f.id, region)}</div>
    ${f.basis === 'estimate' ? '<p class="tp-muted">Tackle for this fish is typical Florida practice; we have not checked it against a published source yet.</p>' : ''}
    ${sourcesHTML(f.sources)}
  ${end}`;
}

const packList = (label, arr, printing) => (!arr.length ? '' : printing
  ? `<p class="tp-inline"><b>${label}:</b> ${arr.map(esc).join('; ')}</p>` : `<h4>${label}</h4>${list(arr)}`);

/** The whole rundown. On screen the pack list comes first and each fish is folded: isOpen(fold id) says which are open. */
export function rundownHTML(r, { printing = false, isOpen = () => false } = {}) {
  if (!r.fish.length) return '';
  const day = r.dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const moon = moonPhase(new Date(r.dateObj.getFullYear(), r.dateObj.getMonth(), r.dateObj.getDate(), 12));
  const p = r.pack;
  const packRods = p.rods.map((s) => `<li><b>${esc(s.name)}</b> (${esc(s.for.join(', '))})${printing ? `: ${esc(s.rod)}; ${esc(s.reel)}; ${esc(s.line)}, leader ${esc(s.leader)}` : ''}</li>`).join('');
  const rodLines = p.rods.map((s) => `<li><b>${esc(s.name)}:</b> ${esc(s.line)}, leader ${esc(s.leader)}</li>`).join('');
  const packRigs = [...p.rigs, ...(p.bookRigs || [])].map((x) => `<li><b>${esc(x.name)}</b>${x.sizeLabel ? `, ${esc(x.sizeLabel)}` : ''} (${esc(x.for.join(', '))})</li>`).join('');
  const fish = r.fish.map((f, i) => fishHTML(f, r.region, printing, !r.fish.slice(0, i).some((x) => x.compare && x.compare.id === f.compare?.id), printing || isOpen(`gear-${f.id}`))).join('');
  const count = (n, one) => (n ? `${n} ${one}${n > 1 ? 's' : ''}` : ''), sum = [count(p.rods.length, 'rod'), count(p.rigs.length + (p.bookRigs || []).length, 'rig'), count(p.bait.length, 'bait')].filter(Boolean).join(', ');
  const [packTop, packEnd] = printing ? ['<section class="tp-pack"><h3>Pack list</h3>', '</section>']
    : [`<details class="more" data-tp-fold="pack"${isOpen('pack') ? ' open' : ''}><summary><span>Pack list <small>${esc(sum || 'What to bring')}</small></span></summary><div class="more-body">`, '</div></details>'];
  const pack = `${packTop}
      ${packRods ? `<h4>Rods and reels</h4><ul class="tp-list">${packRods}</ul>` : ''}
      ${packRigs ? `<h4>Rigs to tie, two of each</h4><ul class="tp-list">${packRigs}</ul>` : ''}
      ${packList('Bait to get', p.bait, printing)}
      ${printing ? packList('Lures', p.lures, printing) + packList('Release gear', p.release, printing)
    : `${rodLines ? `<h4>Line and leader</h4><ul class="tp-list">${rodLines}</ul>` : ''}${packList('Lures', p.lures)}${packList('Release gear', p.release)}`}
    ${packEnd}`;
  const before = printing ? `<section class="tp-night"><h3>The night before</h3>${list(r.nightBefore)}</section>`
    : `<details class="more" data-tp-fold="night"${isOpen('night') ? ' open' : ''}><summary>The night before</summary>${list(r.nightBefore)}</details>`;
  const west = askAgency(r.region); // Alabama to Texas
  const foot = `<p class="tp-foot">Tackle advice is a starting point from FWC, Florida Sportsman and other public sources, not a guarantee. Limits are copied daily from ${west || 'FWC'} and NOAA and can be wrong or out of date: confirm ${west ? `with ${west}` : 'in the FWC Fish Rules app'} before you keep a fish. <b>Fishing aid only. Not for navigation.</b></p>`;
  if (!printing) {
    return `<div class="tp-doc">${pack}
      <h3 class="tp-h">Rigs, bait and rules for each fish</h3>${fish}
      <p class="tp-muted">${west ? '' : '"Hot month" and "slow month" mean when the fish are around, not legal seasons. '}Open a fish to check its rules.</p>
      ${before}${foot}</div>`;
  }
  return `<div class="tp-doc">
    <header class="tp-head">
      <h2 class="tp-title">Trip plan: ${esc(day)}</h2>
      <p class="tp-sub">${esc(r.regionName)} · ${esc(r.fish.map((f) => f.name.replace(/\s*\(.*\)$/, '')).join(', '))} · Moon: ${esc(moon.name)}, ${Math.round(moon.lit * 100)}% lit</p>
      <p class="tp-muted">${west ? '' : '"Hot month" and "slow month" mean when the fish are around, not legal seasons. '}Check the rules block for each fish.</p>
    </header>
    ${fish}${pack}${before}${foot}
  </div>`;
}

export function initTripPrep({ map, hotspots, keepOn = () => ({ state: null, text: '' }), opensAfter = () => '', openFloatPlan, openChecklist, openOffline, openFishRank, readyState = () => ({}), getMe = () => null, waterStamp = () => '', onNews = () => {}, ...hooks }) {
  let kb = null, rules = null, tips = null, book = null, err = '', C = null, tab = 'fish', rundown = null, picking = false, pickNote = '', pickSeq = 0;
  const folds = new Set(); // sections you opened (data-tp-fold); they stay open when the sheet is drawn again
  const saved = loadTrip();
  let trip = saved || { date: tomorrow(), region: null, fish: [], kind: null };
  trip.sizes = { ...loadSizes(), ...(trip.sizes || {}) };
  // auto: we pick the fish, and pick again when the place, month or kind of trip changes, until you tap a fish yourself
  trip.auto ??= !trip.fish.length;

  const sheet = document.createElement('section');
  sheet.id = 'trip-sheet';
  sheet.className = 'sheet views-sheet trip-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Plan my trip');
  document.body.appendChild(sheet);

  // the walkthrough's middle steps; they read the trip here and keep their part in trip.day
  const isOpen = (id) => folds.has(id);
  const road = initDrive({ getTrip: () => trip, change: save, redraw: () => { if (!sheet.hidden) render(); }, isOpen, getMe,
    place: () => planner.place() || (trip.day?.from ? null : pickedPlace()), day: () => planner.dock });
  const planner = initDayPlan({ map, hotspots, keepOn, isOpen, roadHTML: road.outHTML, homeHTML: road.homeHTML, whyNot: (id) => noPlan(id)?.text || '', saveHTML: keepHTML, floatSent: () => !!readyState().floatSent, ...hooks, getTrip: () => trip, change: save, redraw: () => { if (!sheet.hidden) render(); }, data: () => ({ kb, rules, rundown }), boxLine: (id) => { const b = box(); return b ? boxLine(b.rows.find((x) => x.id === id), b.crew) : ''; },
    hide: () => { sheet.hidden = true; }, show: () => { sheet.hidden = false; render(); } });

  if (!saved) planner.onMap.forget(); // that day is over: a new one starts on a clear map
  planner.drawTrip();

  /** Seasons, gear and rules follow the water off the inlet you leave from. */
  function setFrom(id) {
    const p = pickedPlace();
    trip.day = { ...trip.day, from: id, place: p?.inlet === id ? p : null, order: null };
    setRegion();
  }
  /** The part of the state whose seasons this trip uses. An inlet can be picked before the rules have loaded, so opening the trip asks again. */
  function setRegion() {
    const i = planner.inlet(), r = C ? regionOf(C, i.lon, i.lat) : -1;
    if (i.state) trip.region = i.state; // its own tips and rules; Florida's seasons stay out
    else if (r >= 0) trip.region = C.regions[r].id;
  }

  const savedTrip = () => { save(); try { return JSON.parse(localStorage.getItem(TRIP_KEY)) || trip; } catch { return trip; } };
  function save() {
    const names = trip.fish.map((id) => (rules?.species.find((s) => s.id === id)?.common_name || id).replace(/\s*\(.*\)$/, ''));
    const reg = rules?.regions.find((r) => r.id === trip.region);
    const rec = { date: trip.date, region: trip.region, regionName: reg?.name || STATES[trip.region]?.name || trip.region, fish: trip.fish, auto: trip.auto, goal: trip.goal, crew: loadCrew(), picked: trip.picked, fishNames: names, kind: trip.kind, sizes: trip.sizes || {}, day: trip.day, drive: trip.drive, plan: trip.plan, look: trip.look, swapped: trip.swapped, saved: new Date().toISOString() };
    try { localStorage.setItem(TRIP_KEY, JSON.stringify(rec)); localStorage.setItem(SIZES_KEY, JSON.stringify(trip.sizes || {})); } catch { /* storage blocked */ }
    keepLookSaved();
    planner.drawTrip(); // the stops on the map follow every change
    document.dispatchEvent(new CustomEvent('tripprep', { detail: rec }));
  }

  /** The saved copy of this trip shares its last look, so the same news isn't told twice. */
  function keepLookSaved() {
    const days = trip.plan && trip.look ? loadDays() : [], d = days.find((x) => x.key === trip.plan.key);
    // only while they are the same trip: with other fish or spots the saved one could never be compared again
    if (d && d.trip.date === trip.date && d.trip.look?.at !== trip.look.at && planner.lookKey(d.trip) === trip.look.key) { d.trip.look = trip.look; storeDays(days); }
  }
  function month() { return Number(trip.date.split('-')[1]) || new Date().getMonth() + 1; }

  function chip(s) {
    const on = trip.fish.includes(s.id), tag = tagOf(s.id);
    const key = untested() ? 'none' : seasonKey(s.season);
    return `<button type="button" class="rp-fish tp-fish-chip${on ? ' on' : ''}" data-tp-fish="${esc(s.id)}" aria-pressed="${on}"><span class="tp-dot ${DOT[key]}" aria-hidden="true"></span>${esc(s.name)}${tag ? ` <small>${esc(tag)}</small>` : ''}${on ? '<span class="tp-off" aria-hidden="true">✕</span>' : ''}</button>`;
  }

  /** One line for what is asked once: speed and range. */
  function boatFold() {
    const b = loadBoat();
    const sum = [b.cruiseKn ? `${b.cruiseKn} knots` : 'add your speed', b.rangeOn && b.rangeNm ? `${b.rangeNm} nm range` : ''].filter(Boolean).join(' · ');
    return `<details class="more tp-boat" data-tp-fold="boat"${isOpen('boat') ? ' open' : ''}><summary><span>My boat <small>${esc(sum)}</small></span></summary>
      ${planner.boatHTML()}</details>`;
  }

  /** Off Alabama to Texas: no scores or seasons yet, so nothing is picked for you and no month is called good or slow. */
  const untested = () => noScores(planner.inlet());
  function pickerHTML() {
    if (!picking) findLeftOut(); // the place, day or range may have changed since the fish were looked up
    const kinds = Object.entries(kb.kinds);
    if (isOpen('add') || trip.fish.some((id) => !nearRow(id))) lookFarther();
    const mine = trip.fish.map((id) => {
      const sp = rules.species.find((s) => s.id === id);
      return sp ? chip({ id, name: sp.common_name.replace(/\s*\(.*\)$/, ''), season: (sp.season?.[trip.region] || [])[month() - 1] || 0 }) : '';
    }).join('');
    return `
      <div class="tp-row tp-when">
        <div class="tp-field tp-fromrow"><span>Leaving from</span>${fromButtonHTML('trip-sheet', planner.fromName())}</div>
        <label class="tp-field"><span>Day</span><input type="date" class="vw-name tp-date" value="${esc(trip.date)}" min="${esc(iso(new Date()))}"></label>
        ${planner.runHTML()}
      </div>
      <div class="rp-scope tp-kinds" role="group" aria-label="Kind of trip">${kinds.map(([id, k]) => `<button type="button" data-tp-kind="${esc(id)}" aria-pressed="${trip.kind === id}">${esc(k.label)}</button>`).join('')}</div>
      <h3 class="tp-h">Your fish</h3>
      ${untested() ? `<p class="small no-scores">${esc(untested())} Pick your fish. You get the gear, the rules and what captains there say.</p>` : `<div class="rp-scope tp-goal" role="group" aria-label="Pick fish for me by">${[['score', 'Best scores'], ['box', 'Fill the box']].map(([id, l]) => `<button type="button" data-tp-pick="${id}" aria-pressed="${trip.auto && (trip.goal || 'score') === id}">${l}</button>`).join('')}</div>`}
      ${picking ? '<p class="rp-busy">Checking the water for the best fish…</p>' : mine ? `<div class="rp-fishes tp-mine">${mine}</div>` : ''}
      ${pickNote && !picking ? `<p class="small tp-picknote" role="status">${esc(pickNote)}</p>` : ''}
      ${picking ? '' : noPlanHTML() + planner.shortRunHTML(fitsRun()) + firstHTML()}
      ${addHTML()}
      ${picking ? '' : focusHTML() + yourBoxHTML() + leftOutHTML()}
      ${boatFold()}`;
  }
  // ---- every fish in the app, from any port (docs/DAY-PLAN.md, "Every fish") ----
  // fish with no good water inside the usual run, looked for farther out once the list is opened: key like near, id -> its row from daySpots
  let reach = { key: '', rows: new Map(), busy: '' }, find = '';
  const reachKey = () => `${nearKey()}|${waterStamp()}`;
  const nearRow = (id) => (near.key === nearKey() && near.rows.find((r) => r.id === id)) || null;
  const farRow = (id) => (reach.key === reachKey() && reach.rows.get(id)) || null;
  /** Caught from this port in this month? { rare, season } by the same lists the scores use. */
  function around(id) {
    const i = planner.inletStart(), sp = C.byId[id], r = regionOf(C, i.lon, i.lat);
    return { rare: r >= 0 && !localTier(C, sp, r, i.lon, i.lat), season: localSeason(C, sp, r, i.lon, i.lat, month()) };
  }
  async function lookFarther() {
    const hs = hotspots?.(), key = reachKey();
    if (!hs || untested() || near.key !== nearKey() || reach.key === key || reach.busy === key) return;
    reach.busy = key;
    const ids = Object.keys(kb.species).filter((id) => C.byId[id] && !C.byId[id].infoOnly && !nearRow(id) && (planner.limitNm() != null || around(id).season >= SEASON_GATE)); // with a limit, any of them may have water just past it
    try {
      const rows = ids.length ? await hs.daySpots(planner.inletStart(), ids, month(), planner.limitNm(), true) : [];
      if (key === reachKey()) reach = { key, rows: new Map(rows.map((r) => [r.id, r])), busy: '' };
    } catch (e) { console.warn('fish farther out', e); }
    if (reach.busy === key) reach.busy = '';
    if (!sheet.hidden && tab === 'fish' && !picking) drawFish();
  }
  /**
   * Why this fish can't be planned from here on this day, in one line, or '' when it can (or the answer isn't in yet).
   * -> { kind: 'info' | 'rare' | 'month' | 'far' | 'water', text, tag }
   */
  function noPlan(id) {
    const sp = C?.byId[id];
    if (!sp || untested()) return null;
    const port = planner.portName(), name = fishName(id);
    if (sp.infoOnly) return { kind: 'info', tag: '', text: `${String(sp.raw.info_only_note).split(/(?<=\.)\s/)[0]} The app has no spots for it.` };
    // a stop in the day, or no answer yet for this place, month and range: say nothing rather than something old
    if (nearRow(id) || near.key !== nearKey() || (trip.fish.includes(id) && trip.day?.spots?.[id])) return null;
    const r = farRow(id);
    if (!r && planner.limitNm() != null) return null;
    if (r && !r.spots.length && r.pastNm != null) return { kind: 'far', tag: `${Math.round(r.pastNm)} nm out`, text: `The nearest good water for ${name.toLowerCase()} is about ${Math.round(r.pastNm)} nm out of ${port}${r.far && r.far.run - r.pastNm >= 5 ? ` and the best about ${Math.round(r.far.run)} nm` : ''}. That is farther than ${planner.limitIsRun() ? 'the run you picked' : 'your boat\'s range allows, with a third kept in reserve'}.` };
    const { rare, season } = around(id);
    if (rare) return { kind: 'rare', tag: '', text: `${name} is hardly ever caught out of ${port}, so the app has no spots for it from here.` };
    if (season < SEASON_GATE) {
      const months = bestMonths(sp.raw, trip.region), best = months === 'all year' ? '' : months;
      return { kind: 'month', tag: best, text: `Few ${best ? `or no ${name.toLowerCase()} are around ${port} in ${monthName()}. Best months here: ${best}.` : `${name.toLowerCase()} are caught out of ${port} in any month.`}` };
    }
    if (!r || r.spots.length) return null;
    if (r.weak) return { kind: 'water', tag: '', text: `The best water for ${name.toLowerCase()} out of ${port} right now is about ${Math.round(r.weak.run)} nm away and scores only ${r.weak.score} of 100, so we don't plan that run.` };
    return { kind: 'water', tag: '', text: `${name} can be around ${port} in ${monthName()}, but no water in reach scores well enough right now.` };
  }
  const monthName = () => new Date(2026, month() - 1, 15).toLocaleDateString(undefined, { month: 'long' });
  /** The word on a chip: how far when it is past the usual run, closed on that day, else what noPlan says. */
  function tagOf(id) {
    if (untested() || !C) return '';
    const no = noPlan(id);
    if (no) return no.tag;
    const spot = nearRow(id) || farRow(id)?.spots[0];
    if (!spot) return '';
    return [spot.run > runParams(spot.group || C.byId[id].group).maxRun ? `${Math.round(spot.run)} nm out` : '', keepOn(id, spot, trip.date).state === 'closed' ? 'closed' : ''].filter(Boolean).join(', ');
  }
  /** A fish in your trip that can't be planned: said right under your fish. Past the run you picked has its own box (planner.shortRunHTML). */
  function noPlanHTML() {
    const out = trip.fish.map(noPlan).filter((n) => n && !(n.kind === 'far' && planner.limitIsRun()));
    return out.length ? `<div class="tp-left" role="status">${out.map((n) => `<p>${esc(n.text)}</p>`).join('')}</div>` : '';
  }
  const everyFish = () => fishForKind(kb, rules, null, trip.region, month());
  /** Every other fish, one tap away; in view while the trip has none. */
  function addHTML() {
    const open = isOpen('add') || (!trip.fish.length && !picking), kind = fishForKind(kb, rules, trip.kind, trip.region, month()).filter((s) => !trip.fish.includes(s.id) && !noPlan(s.id));
    const names = untested() ? '' : `${kind.slice(0, 2).map((s) => s.name.toLowerCase()).join(', ')}${kind.length ? ' and ' : ''}every other fish`;
    return `<details class="more" data-tp-fold="add"${open ? ' open' : ''}><summary><span>Add any fish${names ? ` <small>${esc(names)}</small>` : ''}</span></summary><div class="more-body">
      <input type="search" class="vw-name tp-find" placeholder="Find a fish" aria-label="Find a fish" autocomplete="off" value="${esc(find)}">
      <p class="small muted tp-hint">Tap to add or take off, up to ${MAX_FISH}.${untested() ? '' : ' <span class="tp-dot tp-dot-peak"></span> peak <span class="tp-dot tp-dot-fair"></span> fair <span class="tp-dot tp-dot-slow"></span> slow this month here.'}</p>
      <div class="tp-every" aria-live="polite">${everyHTML()}</div>
      ${untested() ? '' : '<button type="button" class="dp-link" data-tp-rank>See every fish ranked for today</button>'}</div></details>`;
  }
  const ALSO = { dolphinfish: 'dorado', cobia: 'ling', greater_amberjack: 'aj' }; // names people type that aren't in ours
  const chips = (list) => `<div class="rp-fishes">${list.map(chip).join('')}</div>`;
  /** The fish list: what you typed, else this kind of trip, the other kinds, and the ones that can't be planned with the reason. */
  function everyHTML() {
    const all = everyFish(), fold = (id, title, body) => `<details class="more" data-tp-fold="${id}"${isOpen(id) ? ' open' : ''}><summary>${title}</summary><div class="more-body">${body}</div></details>`;
    const words = find.toLowerCase().split(/\s+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
    if (words.length) {
      const hit = all.filter((s) => { const sp = rules.species.find((x) => x.id === s.id), text = `${sp.common_name} ${sp.scientific_name} ${ALSO[s.id] || ''}`.toLowerCase(); return words.every((w) => text.includes(w)); });
      return hit.length ? hit.slice(0, 12).map((s) => `<div class="tp-hit">${chip(s)}${noPlan(s.id) ? `<p class="small">${esc(noPlan(s.id).text)}</p>` : ''}</div>`).join('') + (hit.length > 12 ? '<p class="small muted">Type more letters to see the rest.</p>' : '')
        : '<p class="small">No match. Try another name, or just a few letters.</p>';
    }
    const left = all.filter((s) => !trip.fish.includes(s.id)), inKind = new Set(fishForKind(kb, rules, trip.kind, trip.region, month()).map((s) => s.id));
    const can = left.filter((s) => !noPlan(s.id)), cannot = left.filter((s) => noPlan(s.id));
    if (untested()) for (const l of [can]) l.sort((a, b) => a.name.localeCompare(b.name));
    const mine = can.filter((s) => inKind.has(s.id)), others = can.filter((s) => !inKind.has(s.id));
    const byKind = Object.entries(kb.kinds).map(([id, k]) => [k.label, others.filter((s) => kindOfGroup(s.group) === id)]).filter(([, l]) => l.length);
    const HEAD = [['far', 'Too far for this trip'], ['water', 'No good water in reach right now'], ['month', `Not around in ${monthName()} (best months beside the name)`], ['rare', `Hardly ever caught out of ${planner.portName()}`], ['info', 'Protected, or a bait fish: no spots in the app']];
    return `${mine.length ? chips(mine) : '<p class="small muted">No other fish of this kind can be planned from here this month.</p>'}
      ${byKind.length ? fold('others', `Other kinds of fish (${others.length})`, byKind.map(([l, list]) => `<h4>${esc(l)}</h4>${chips(list)}`).join('')) : ''}
      ${cannot.length ? fold('cannot', `Can't be planned from here on this day (${cannot.length})`, HEAD.map(([k, l]) => [l, cannot.filter((s) => noPlan(s.id).kind === k)]).filter(([, x]) => x.length).map(([l, x]) => `<h4>${esc(l)}</h4>${chips(x)}`).join('')
        + '<p class="small muted">You can still add one, get its gear and rules, and pick your own spot on the map.</p>') : ''}`;
  }
  /** The list alone, so typing in Find a fish never loses its place. */
  function drawFish() { const el = sheet.querySelector('.tp-every'); if (el && document.activeElement?.classList.contains('tp-find')) el.innerHTML = everyHTML(); else render(); }

  /** Step 3: what is left to do before you leave, then the pack list and each fish's gear. */
  function readyHTML() {
    const st = readyState(), c = st.checklist;
    const row = (act, title, note, done) => `<button type="button" class="dp-alt tp-todo${done ? ' tp-done' : ''}" data-tp-act="${act}"><b>${done ? '✓ ' : ''}${title}</b><small>${esc(note)}</small></button>`;
    // each fish you may keep only after doing something first (red snapper: declare the trip)
    const first = trip.fish.map((id) => [id, keepOnTrip(id).terms]).filter(([, t]) => t?.links)
      .map(([id, t]) => `<a class="dp-alt tp-todo" href="${esc(t.links[0].url)}" target="_blank" rel="noopener"><b>${esc(fishName(id))}: ${esc(t.links[0].label.toLowerCase())} ›</b><small>You may keep one only if you do this first. It's a website, so do it while you have signal.</small></a>`).join('');
    return `<div class="tp-todos">
        ${first}
        ${row('float', 'Float plan', st.floatSent ? 'Opened in your email or text app. Tap to say you\'re back.' : trip.day?.text ? 'Filled in from your day. Send it to someone ashore.' : 'Tell someone ashore where you\'re going.', st.floatSent)}
        ${row('checklist', 'Boat checklist', c ? `${c.done} of ${c.total} done` : 'Tick it off at the dock', c && c.total > 0 && c.done === c.total)}
        ${row('offline', 'Save the maps', 'Download the area for when there is no signal')}
      </div>
      <div class="tp-out">${rundownHTML(rundown, { isOpen })}</div>
      <div class="tp-actions"><button type="button" class="tp-btn" data-tp-print>Print the plan or save as PDF</button></div>`;
  }

  // every fish in reach of this inlet with its best spot, kept until the place, month or range changes
  let near = { key: '', rows: [] };
  const nearKey = () => [planner.inlet().id, month(), Math.round(planner.limitNm() ?? -1)].join('|');
  async function rankHere(hs) {
    const key = nearKey(), stamp = waterStamp(), rows = near.key === key && near.stamp === stamp ? near.rows : await hs.rankFish(planner.inletStart(), month(), planner.limitNm());
    also ||= await loadAlso();
    near = { key, rows, stamp };
    return rows;
  }
  /** Your trip was picked earlier: look again so step 1 can still say which fish were left out. */
  let asking = '', waiting = 0;
  function findLeftOut() {
    const hs = hotspots?.(), key = nearKey();
    if (near.key === key || asking === key || sheet.hidden || untested()) return;
    if (!hs) { clearTimeout(waiting); waiting = setTimeout(findLeftOut, 1000); return; }
    asking = key;
    rankHere(hs).then(() => { if (asking === key) asking = ''; if (!sheet.hidden && tab === 'fish' && !picking) render(); }).catch((e) => { console.warn('fish left out', e); });
  }
  /** Good fish inside the run you picked, any kind, open to keep as far as we know: up to four to tap. */
  function fitsRun() {
    if (near.key !== nearKey() || !kb || untested()) return [];
    const rows = near.rows.filter((r) => r.season >= 0.4 && kb.species[r.id] && !trip.fish.includes(r.id) && !SIDE_FISH.has(r.id) && !SPECIAL_TRIP[r.id]
      && !planner.wrongFor(r.id, r) && !['closed', 'check'].includes(keepOn(r.id, r, trip.date).state));
    return orderFish(rows).open.slice(0, 4).map((r) => chip({ id: r.id, name: fishName(r.id), season: r.season }));
  }
  const fishName = (id) => (rules.species.find((s) => s.id === id)?.common_name || id).replace(/\s*\(.*\)$/, '');
  /** The first of your fish with a second one to hope for on the same trip: what, how often, and how to fish for both (js/alsocaught.js). */
  let also = null;
  function focusHTML() {
    if (near.key !== nearKey() || !also) return '';
    const trolled = (id) => hotspots().isTrolled(id);
    for (const id of trip.fish) {
      const s = suggest(also, { id, rows: near.rows, month: month(), trolled, keep: (r) => keepOn(r.id, r, trip.date).state });
      if (worthSaying(s)) return alsoHTML(s, also, { trolls: trolled(id), month: month(), name: fishName, fold: ['data-tp-fold="also"', 'data-tp-fold="also-more"'], open: [isOpen('also'), isOpen('also-more')], act: (f) => ({ attr: `data-tp-fish="${esc(f)}" aria-pressed="${trip.fish.includes(f)}"`, on: trip.fish.includes(f) }) });
    }
    return '';
  }
  /** In season and in reach, but closed or with terms on that day, so we never pick it for you. */
  function leftOut() {
    if (near.key !== nearKey()) return [];
    const groups = [MAIN_GROUP[trip.kind], trip.kind === 'offshore' ? 'offshore_pelagic' : ''];
    return near.rows.filter((r) => r.season >= 0.4 && groups.includes(r.group) && kb.species[r.id] && !trip.fish.includes(r.id) && !SIDE_FISH.has(r.id) && !SPECIAL_TRIP[r.id])
      .map((r) => ({ id: r.id, spot: r, ...keepOn(r.id, r, trip.date) })).filter((r) => ['closed', 'check'].includes(r.state));
  }
  /** A fish in your trip that you may keep only after doing something first (declare the trip): always in view. */
  function firstHTML() {
    return near.key !== nearKey() ? '' : trip.fish.map((id) => ({ id, ...keepOnTrip(id) })).filter((r) => r.terms?.links)
      .map((r) => `<div class="tp-left"><p><b>${esc(fishName(r.id))}:</b> ${esc(r.text)}</p><p>${termsLinks(r.terms)}</p></div>`).join('');
  }
  /** The fish we left out. The row itself says which one you can keep once you have done something (declare the trip); the reasons are inside. */
  function leftOutHTML() {
    const out = leftOut(), todo = out.filter((r) => r.terms?.links), rest = out.filter((r) => !r.terms?.links);
    const add = (r, label) => `<button type="button" class="tp-btn" data-tp-fish="${esc(r.id)}">${label}</button>`;
    const why = (r) => {
      if (r.state !== 'closed') return r.text;
      const day = opensAfter(r.id, r.spot, trip.date);
      return `closed on your date. ${day ? `Opens ${day}.` : 'No opening date published yet.'}`;
    };
    if (!out.length) return '';
    const sum = todo.length ? todo.map((r) => `${fishName(r.id)}: ${r.terms.links[0].label.toLowerCase()} first, then you may keep one`).join('. ')
      : `${out.slice(0, 3).map((r) => fishName(r.id).toLowerCase()).join(', ')}${out.length > 3 ? ` and ${out.length - 3} more` : ''}`;
    return `<details class="more" data-tp-fold="left"${isOpen('left') ? ' open' : ''}><summary><span>Fish we left out (${out.length}) <small>${esc(sum)}</small></span></summary><div class="more-body">${todo.map((r) => `<div class="tp-left"><p><b>${esc(fishName(r.id))}: not picked for you.</b> ${esc(r.text)}</p><p>${termsLinks(r.terms, { only: true })}</p>${add(r, `Add ${esc(fishName(r.id).toLowerCase())}`)}</div>`).join('')}${rest.map((r) => `<div class="tp-left tp-left-row"><p><b>${esc(fishName(r.id))}:</b> ${esc(why(r))}</p>${add(r, 'Add')}</div>`).join('')}<p class="small">A closed fish is catch and release only. Dates are the ones published so far: check the FWC Fish Rules app.</p></div></details>`;
  }
  /** Where this fish would be caught on this trip: its stop, else its best spot in reach. */
  const spotOf = (id) => trip.day?.spots?.[id] || (near.key === nearKey() && near.rows.find((r) => r.id === id)) || null;
  /** How many of your fish the crew may keep, in the order you fish them (js/yourbox.js). null until the spots are known. */
  function box() {
    const plan = planner.plan, ids = plan ? [...plan.order.map((k) => plan.list[k].id), ...trip.fish].filter((id, n, a) => trip.fish.includes(id) && a.indexOf(id) === n) : trip.fish;
    if (!ids.length || !ids.some(spotOf)) return null;
    const at = (id) => { const s = spotOf(id); return s && { ...s, region: s.region || trip.region }; };
    return yourBox(ids.map((id) => ({ id, spot: at(id), keep: at(id) ? keepOn(id, at(id), trip.date) : null })), loadCrew(), trip.date);
  }
  const yourBoxHTML = () => { const b = box(); return b ? boxHTML(b, { name: fishName, open: isOpen('box'), planned: !!planner.plan }) : ''; };
  /** What you must do before you may keep a fish on this trip, at its best spot near your inlet. */
  function keepOnTrip(id) {
    const spot = spotOf(id);
    return spot ? keepOn(id, { region: trip.region, ...spot }, trip.date) : { state: null };
  }

  /** Fish for the kind of trip: the best scores in reach, in season and open to keep on that day as far as we know. */
  async function pickForMe() {
    const my = ++pickSeq, hs = hotspots?.();
    delete trip.swapped;
    if (untested()) { trip.auto = false; pickNote = ''; picking = false; changedFish(); return; }
    if (!hs) { // the scores are still loading: keep asking while the sheet is open
      picking = true; render();
      setTimeout(() => { if (my !== pickSeq) return; if (sheet.hidden) picking = false; else pickForMe(); }, 1000);
      return;
    }
    picking = true; pickNote = ''; render();
    const key = pickKey();
    try {
      const got = await bestFish(hs, my);
      if (!got) return;
      const { fits, far, fill } = got;
      trip.fish = fits;
      trip.auto = true; trip.picked = key;
      if (trip.day) { trip.day.order = null; trip.day.mins = {}; }
      pickNote = trip.fish.length && fill ? 'Of the fish boats here go for most, these fill a box best. The water looks good for them, they look open to keep on that day and they fit in one trip.' + far
        : fill ? 'None of the fish boats here bring home most have good water in reach and look open to keep. Try Best scores or another kind of trip.' : trip.fish.length ? 'The best scores in reach that look open to keep on that day and fit in one trip.' : 'Nothing of this kind scores in reach and looks open to keep. Try another kind of trip.';
    } catch (e) { if (my !== pickSeq) return; console.warn('trip prep picks', e); pickNote = 'Could not check the fish just now. Tap a fish below, or try again in a moment.'; trip.auto = false; }
    picking = false; changedFish();
  }
  /** The fish we would pick right now: { fits, far, fill, rows }, or null when something newer was asked meanwhile. */
  async function bestFish(hs, my) {
    const [ranked, odds] = await Promise.all([rankHere(hs), loadOdds()]);
    if (my !== pickSeq) return null;
    for (const r of ranked) r.odds = anglerOdds(odds, r.region, r.id, month());
    const rows = orderFish(ranked.filter((r) => r.season >= 0.4 && kb.species[r.id]
      && !SIDE_FISH.has(r.id) && !SPECIAL_TRIP[r.id] && !planner.wrongFor(r.id, r) && !['closed', 'check'].includes(keepOn(r.id, r, trip.date).state))).open;
    const of = (test, n) => rows.filter(test).slice(0, n).map((r) => r.id);
    const group = (g) => (r) => r.group === g;
    const from = MAIN_GROUP[trip.kind], trolled = (r) => hs.isTrolled(r.id) && r.group === 'offshore_pelagic';
    // fill the box: the fish boats here go for and bring home the most of, instead of the best scores
    const fill = trip.goal === 'box' ? (test, n) => pickBox(rows.filter(test), loadCrew(), trip.date).slice(0, n) : null;
    const big = trip.kind === 'offshore' ? (fill || of)(trolled, 1) : [];
    const rest = (fill || of)(from ? group(from) : () => true, 5).filter((id) => !big.includes(id));
    let fits = await planner.fitFish([...big, ...rest], big.length > 0), far = '';
    // a box of one far-off trolling fish is a poor box: take the fish that do fit together, and say so
    if (fill && big.length && fits.length < 2) {
      const near = await planner.fitFish(rest);
      if (near.length > 1) { far = ` ${fishName(big[0])} is too far out to fit with them${loadBoat().cruiseKn ? '' : ' at the slow speed we assume. Set your speed under My boat and it may fit'}.`; fits = near; }
    }
    return my === pickSeq ? { fits, far, fill: !!fill, rows } : null;
  }
  /**
   * The day is close and the fish are ours: look again with the newest water and rules. They change only for a good reason: one closed,
   * one has no good water in reach any more, or another scores SCORE_PTS more. The page says so, with the old fish one tap away. -> true when they changed
   */
  async function refreshFish() {
    const hs = hotspots?.();
    if (!hs || untested() || !trip.auto || !trip.fish.length || picking || !planner.following()) return false;
    if (trip.fish.some((id) => { const s = trip.day?.spots?.[id]; return s && (s.auto === false || s.line); })) return false; // you picked a spot for one: this day is yours
    const my = ++pickSeq, mine = trip, cur = [...trip.fish], got = await bestFish(hs, my);
    if (!got?.fits.length || trip !== mine || !trip.auto) return false;
    const { fits } = got, row = (id) => near.rows.find((r) => r.id === id), names = (ids) => ids.map(fishName).join(' and ');
    const out = cur.filter((id) => !fits.includes(id)), add = fits.filter((id) => !cur.includes(id));
    const shut = out.filter((id) => keepOnTrip(id).state === 'closed'), gone = out.filter((id) => !row(id) && !shut.includes(id));
    const best = [...add].sort((a, b) => row(b).score - row(a).score)[0], worst = [...out].filter(row).sort((a, b) => row(a).score - row(b).score)[0];
    const gain = trip.goal !== 'box' && best && worst ? row(best).score - row(worst).score : 0;
    if (!shut.length && !gone.length && gain < SCORE_PTS) return false;
    const why = [shut.length ? `${names(shut)}: closed to keeping on your day.` : '', gone.length ? `The newest water has nothing good in reach for ${names(gone).toLowerCase()}.` : '',
      !shut.length && !gone.length ? `With the newest water ${fishName(best).toLowerCase()} scores ${Math.round(row(best).score)} and ${fishName(worst).toLowerCase()} ${Math.round(row(worst).score)}.` : ''].filter(Boolean).join(' ');
    const first = trip.swapped || { fish: cur, order: trip.day?.order, mins: trip.day?.mins };
    planner.keepLook(() => {
      trip.fish = fits;
      trip.swapped = [...first.fish].sort().join() === [...fits].sort().join() ? undefined : { ...first, why };
      if (trip.day) { trip.day.order = null; trip.day.mins = {}; }
    });
    save(); render();
    return true;
  }
  const pickKey = () => [planner.inlet().id, month(), trip.kind, Math.round(planner.limitNm() ?? -1), ...(trip.goal === 'box' ? ['box', trip.date, loadBoat().cruiseKn || 0] : [])].join('|');
  /** The place, month or kind changed: new picks if the fish are ours, else keep yours. */
  function refresh() {
    if (kb && trip.auto && trip.picked !== pickKey()) pickForMe(); else { changedFish(); findLeftOut(); }
  }
  function changedFish() { save(); render(); planner.compute(); }

  let naming = '', saveNote = '', typed = {}; // the saved trip being renamed; the answer to a save; names being typed (the sheet can be drawn again meanwhile)
  /** Top of step 1: the trips you saved, one tap to use again on a new day. */
  function savedHTML() {
    const days = loadDays();
    if (!days.length) return '';
    const when = (d) => `${daysTo(d.trip.date) >= 0 ? 'Planned for' : 'Last planned for'} ${new Date(`${d.trip.date}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    const one = (d, n) => `<li class="tp-savedrow"><button type="button" class="dp-alt" data-tp-load="${n}"><b>${esc(d.name)}</b><small>${esc([d.trip.day?.fromName, when(d)].filter(Boolean).join(' · '))}</small></button>
      ${naming === d.key ? `<div class="tp-actions"><input type="text" class="vw-name tp-rename" maxlength="60" aria-label="New name" value="${esc(typed['tp-rename'] ?? d.name)}"><button type="button" class="tp-btn tp-print" data-tp-named>Save name</button><button type="button" class="tp-btn" data-tp-drop="${n}">Delete this trip</button></div>`
    : `<button type="button" class="tp-btn" data-tp-name="${esc(d.key)}" aria-label="Rename or delete ${esc(d.name)}">Edit</button>`}</li>`;
    return `<details class="more" data-tp-fold="saved"${isOpen('saved') ? ' open' : ''}><summary>Use a saved trip (${days.length})</summary><div class="more-body"><p class="small">Tap one to use it again. Your place, fish, spots and stops come with it. The weather, tides and rules are looked up new for the day you pick.</p><ul class="tp-savedlist">${days.map(one).join('')}</ul></div></details>`;
  }
  /** End of step 2: save the trip under a name, over the old one or as another. */
  function keepHTML() {
    const p = loadDays().some((d) => d.key === trip.plan?.key) ? trip.plan : null;
    return `<details class="more" data-tp-fold="save"${isOpen('save') || saveNote ? ' open' : ''}><summary><span>${p ? `Saved trip: ${esc(p.name)} <small>Save your changes, or save it as a new trip</small>` : 'Save this trip <small>Use it again any day</small>'}</span></summary><div class="more-body">
      <label class="tp-field"><span>Name</span><input type="text" class="vw-name tp-savename" maxlength="60" value="${esc(typed['tp-savename'] ?? p?.name ?? '')}" placeholder="${esc(trip.day?.text ? ownName(savedTrip()) : 'My trip')}"></label>
      <div class="tp-actions">${p ? '<button type="button" class="tp-btn tp-print" data-tp-save="over">Save changes</button><button type="button" class="tp-btn" data-tp-save="new">Save as a new trip</button>' : '<button type="button" class="tp-btn tp-print" data-tp-save="new">Save this trip</button>'}</div>
      ${saveNote ? `<p class="dp-note" role="status">${esc(saveNote)}</p>` : '<p class="small">Use it again any day, change what you like, and keep the rest.</p>'}</div></details>`;
  }

  let tapped = null; // a fold tapped a moment ago: its 'toggle' comes later, and a sheet drawn in between must not shut it again
  function render() {
    const scroll = sheet.scrollTop;
    if (tapped) { if (tapped.open) folds.add(tapped.id); else folds.delete(tapped.id); tapped = null; }
    let body, bar = '';
    if (err) body = `<p class="warn">${esc(err)}</p>`;
    else if (!kb) body = '<p class="rp-busy">Loading tackle notes…</p>';
    else {
      rundown = buildRundown(kb, rules, trip, tips, book);
      if (!trip.fish.length) tab = 'fish';
      const at = TABS.findIndex(([id]) => id === tab), next = TABS[at + 1];
      bar = `<div class="rp-scope dp-tabs" role="group" aria-label="Steps">${TABS.map(([id, l], n) => `<button type="button" data-tp-tab="${id}" aria-pressed="${id === tab}"${id === 'fish' || trip.fish.length ? '' : ' disabled'}><small>${n + 1}</small> ${l}</button>`).join('')}</div>`;
      body = { fish: () => savedHTML() + pickerHTML(), day: () => planner.dayHTML(),
        ready: readyHTML }[tab]();
      if (next && trip.fish.length) body += `<div class="tp-actions dp-next"><button type="button" class="tp-btn tp-print" data-tp-tab="${next[0]}">Next: ${next[1]} ›</button></div>`;
    }
    sheet.innerHTML = `<button type="button" class="close-btn" data-tp-close aria-label="Close">✕</button>
      <h2>Plan my trip</h2>
      ${bar}${body}`;
    sheet.scrollTop = scroll;
  }
  function go(to) { tab = to; sheet.scrollTop = 0; render(); sheet.scrollTop = 0; if (!planner.ready) planner.compute(); }

  async function ensure() {
    if (kb) return;
    try {
      [kb, rules, tips, book] = await loadData();
      err = '';
      C ??= compileRules(rules);
      if (!portById(trip.day?.from)) setFrom(planner.inlet().id); else setRegion();
      if (!trip.kind || !kb.kinds[trip.kind]) trip.kind = 'offshore';
    } catch (e) {
      console.error(e);
      err = 'Could not load the tackle notes. Open the app once with signal so it can save them for offline use.';
    }
    render();
    if (!err) await start();
  }

  function print() {
    const r = buildRundown(kb, rules, trip, tips, book), b = box();
    let page = document.getElementById('trip-print');
    if (!page) { page = document.createElement('div'); page.id = 'trip-print'; document.body.appendChild(page); }
    // the day plan goes on top of the sheet you print
    page.innerHTML = (trip.day?.text ? `<section class="tp-night dp-print"><h3>My day</h3>${[...road.lines(), ...trip.day.text.split('\n')].map((l) => `<p class="tp-inline">${esc(l)}</p>`).join('')}</section>` : '')
      + (b ? `<section class="tp-night"><h3>Your box</h3>${boxText(b, fishName).map((l) => `<p class="tp-inline">${esc(l)}</p>`).join('')}</section>` : '') + rundownHTML(r, { printing: true });
    document.documentElement.classList.add('tp-printing');
    const done = () => { document.documentElement.classList.remove('tp-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-tp-close]')) { close(); return; }
    if (road.click(e)) return;
    if (planner.click(e)) { if (e.target.closest('[data-dp-date]') && trip.auto && trip.picked !== pickKey()) pickForMe(); return; }
    const tb = e.target.closest('[data-tp-tab]');
    if (tb) {
      if (tb.dataset.fish) { folds.add(`gear-${tb.dataset.fish}`); go('ready'); sheet.querySelector(`[data-tp-fold="gear-${CSS.escape(tb.dataset.fish)}"]`)?.scrollIntoView(); return; }
      if (tb.dataset.fold) folds.add(tb.dataset.fold);
      go(tb.dataset.tpTab); if (tb.dataset.fold) sheet.querySelector(`[data-tp-fold="${tb.dataset.fold}"]`)?.scrollIntoView({ block: 'nearest' }); return;
    }
    const goal = e.target.closest('[data-tp-pick]')?.dataset.tpPick;
    if (goal) { trip.goal = goal === 'box' ? 'box' : undefined; trip.auto = true; if (goal === 'box') folds.add('box'); pickForMe(); return; }
    const crew = e.target.closest('[data-bx-crew]')?.dataset.bxCrew;
    if (crew) {
      saveCrew(loadCrew() + Number(crew)); save(); render();
      const b = sheet.querySelector(`[data-bx-crew="${crew}"]`); (b?.disabled ? sheet.querySelector(`[data-bx-crew="${-crew}"]`) : b)?.focus({ preventScroll: true });
      return;
    }
    const todo = e.target.closest('[data-tp-act]')?.dataset.tpAct;
    if (todo) { ({ float: openFloatPlan, checklist: openChecklist, offline: openOffline })[todo]?.(); return; }
    if (e.target.closest('[data-tp-unswap]')) {
      planner.keepLook(() => { trip.fish = trip.swapped.fish; trip.auto = false; if (trip.day) { trip.day.order = trip.swapped.order || null; trip.day.mins = trip.swapped.mins || {}; } delete trip.swapped; });
      changedFish();
      return;
    }
    if (e.target.closest('[data-tp-rank]')) { openFishRank?.(); return; }
    const sv = e.target.closest('[data-tp-save]');
    if (sv) {
      const said = sheet.querySelector('.tp-savename')?.value.trim().slice(0, 60) || '', old = sv.dataset.tpSave === 'over' ? trip.plan?.key : null;
      // a copy under the old name would leave two you can't tell apart
      const name = !old && trip.plan && said === trip.plan.name ? `${said} (copy)` : said;
      road.pin();
      const got = keepTrip(savedTrip(), { key: old, name });
      if (got) { typed = {}; trip.plan = { key: got.key, name: got.name }; save(); }
      saveNote = got ? `Saved on this device as "${got.name}". It's at the top of step 1.` : loadDays().length >= MAX_DAYS ? `You have ${MAX_DAYS} saved trips, which is all this can hold. Delete one at the top of step 1, then save again.` : 'This device would not save it: its storage is full or blocked.';
      render();
      return;
    }
    const ld = e.target.closest('[data-tp-load]'), dr = e.target.closest('[data-tp-drop]'), nm = e.target.closest('[data-tp-name]');
    if (nm) { naming = naming === nm.dataset.tpName ? '' : nm.dataset.tpName; typed = {}; render(); sheet.querySelector('.tp-rename')?.focus(); return; }
    if (e.target.closest('[data-tp-named]')) {
      const days = loadDays(), d = days.find((x) => x.key === naming), v = sheet.querySelector('.tp-rename').value.trim().slice(0, 60);
      if (d && v) { d.name = v; storeDays(days); if (trip.plan?.key === d.key) { trip.plan.name = v; save(); } }
      naming = ''; typed = {}; render(); return;
    }
    if (ld) {
      const from = loadDays()[Number(ld.dataset.tpLoad)], t = JSON.parse(JSON.stringify(from.trip));
      t.plan = { key: from.key, name: from.name };
      saveNote = ''; typed = {};
      pickSeq++; picking = false; // fish still being picked for the trip on the screen must not land in this one
      // a day that has passed opens on tomorrow, with fresh weather, tides and times
      trip = { ...t, date: t.date >= iso(new Date()) ? t.date : tomorrow(), sizes: { ...loadSizes(), ...(t.sizes || {}) }, auto: false };
      if (t.crew) saveCrew(t.crew); // the same people as last time
      if (trip.day?.from) sharing(() => (trip.day.place ? pickPlace(trip.day.place) : pickInlet(trip.day.from)));
      hooks.undoLine?.(); // a line drawn for the last trip
      planner.reset(); save(); go('day');
      return;
    }
    if (dr) { naming = ''; if (loadDays()[Number(dr.dataset.tpDrop)]?.key === trip.plan?.key) { delete trip.plan; save(); } storeDays(loadDays().filter((_, n) => n !== Number(dr.dataset.tpDrop))); render(); return; }
    const k = e.target.closest('[data-tp-kind]');
    if (k) { trip.kind = k.dataset.tpKind; pickNote = ''; if (trip.auto) refresh(); else { save(); render(); } return; }
    const f = e.target.closest('[data-tp-fish]');
    if (f) {
      const id = f.dataset.tpFish;
      let full = '';
      if (trip.fish.includes(id)) trip.fish = trip.fish.filter((x) => x !== id);
      else { const off = trip.fish.length >= MAX_FISH ? trip.fish[0] : null; trip.fish = [...trip.fish, id].slice(-MAX_FISH); find = ''; if (off) full = `${MAX_FISH} fish is the most for one trip, so ${fishName(off).toLowerCase()} came off to make room.`; }
      trip.auto = false; pickSeq++; picking = false; // yours now
      if (trip.day) trip.day.order = null;
      pickNote = full;
      changedFish();
      return;
    }
    if (e.target.closest('[data-tp-print]')) { print(); return; }
    const gd = e.target.closest('[data-tp-guide]');
    if (gd) { openGuide(gd.dataset.tpGuide); return; }
    if (e.target.closest('[data-tp-clear]')) {
      const from = trip.day?.from;
      hooks.undoLine?.();
      trip = { date: tomorrow(), region: trip.region, fish: [], kind: trip.kind, goal: trip.goal, sizes: trip.sizes, auto: true };
      saveNote = ''; typed = {};
      if (from) setFrom(from);
      planner.reset(); pickNote = ''; folds.clear(); save(); go('fish'); pickForMe();
      return;
    }
  });
  // rig drawings: tap a part for its card; the Size drop-down saves the pick for this fish and redraws
  bindRigArt(sheet, {
    onBuild: render,
    onSize(key, sizeId) {
      const [fishId, rigId] = key.split('|');
      if (!fishId || !rigId) return;
      trip.sizes = { ...(trip.sizes || {}), [`${fishId}:${rigId}`]: sizeId }; save(); render();
    },
  });
  sheet.addEventListener('input', (e) => {
    if (road.input(e)) return;
    if (e.target.classList.contains('tp-find')) { find = e.target.value; drawFish(); return; }
    for (const c of ['tp-savename', 'tp-rename']) if (e.target.classList.contains(c)) typed[c] = e.target.value;
  });
  sheet.addEventListener('change', (e) => {
    if (road.change(e)) return;
    if ('dpRun' in e.target.dataset && planner.change(e)) { refresh(); return; }
    if (planner.change(e)) { if (e.target.dataset.dpBoat && trip.auto && trip.picked !== pickKey()) pickForMe(); return; }
    if (e.target.classList.contains('tp-date')) { trip.date = e.target.value || tomorrow(); refresh(); }
  });

  // a section you open stays open when the sheet is drawn again; a fish's gear is drawn when you open it
  sheet.addEventListener('click', (e) => {
    const d = e.target.closest('summary')?.parentElement;
    if (d?.dataset.tpFold && !e.defaultPrevented) tapped = { id: d.dataset.tpFold, open: !d.open };
  });
  sheet.addEventListener('toggle', (e) => {
    const id = e.target.dataset?.tpFold;
    if (id && tapped?.id === id) tapped = null;
    if (!id || e.target.open === folds.has(id)) return;
    if (e.target.open) folds.add(id); else folds.delete(id);
    if (e.target.open && id === 'add') lookFarther();
    if (e.target.open && (id.startsWith('gear-') || id === 'drive' || id === 'wash')) render();
  }, true);
  // "Leaving from" is one answer for the whole app (js/inlets.js)
  let loadingDay = false;
  const sharing = (fn) => { loadingDay = true; try { fn(); } finally { loadingDay = false; } };
  document.addEventListener('inletchange', (e) => {
    if (loadingDay) return;
    const c = map.getCenter(), id = e.detail || nearestInlet(c.lat, c.lng).id;
    if (id === trip.day?.from && (trip.day.place?.id || '') === (pickedPlace()?.id || '')) return;
    setFrom(id);
    if (!sheet.hidden) refresh(); else if (trip.fish.length) save();
  });

  function open({ fish = [], ramp = null, tab: to = null } = {}) {
    trip.sizes = { ...(trip.sizes || {}), ...loadSizes() };
    // a fish handed over joins the ones you chose; it replaces the ones we picked
    const want = [...new Set([...(trip.auto ? [] : trip.fish), ...fish])].slice(-MAX_FISH);
    if (fish.length && want.join() !== trip.fish.join()) {
      trip.fish = want;
      if (trip.day) { trip.day.order = null; delete trip.day.text; }
      planner.reset();
    }
    if (fish.length) { trip.auto = false; pickSeq++; picking = false; pickNote = ''; }
    handedRamp = ramp;
    sheet.hidden = false;
    planner.opened();
    tab = to || (fish.length || (trip.fish.length && trip.day?.text) ? 'day' : 'fish');
    sheet.scrollTop = 0;
    render();
    if (kb) start(); else ensure();
  }
  let handedRamp = null;
  /** Everything is loaded: take over a ramp handed to us, pick fish if they are ours to pick, work out the day. */
  async function start() {
    const ramp = handedRamp || trip.day?.ramp; // day.ramp: a trip saved before ramps and marinas were one list
    if (ramp) {
      handedRamp = null;
      if (trip.day) delete trip.day.ramp;
      const p = await placeOfRamp(ramp);
      if (p) { sharing(() => pickPlace(p)); setFrom(p.inlet); }
    }
    if (trip.fish.length) save();
    if (trip.auto && (trip.picked !== pickKey() || !trip.fish.length)) pickForMe();
    else { await planner.compute(); findLeftOut(); if (await refreshFish()) await planner.compute(); }
  }
  /**
   * The app was opened or is back on the screen: look at every trip in the coming week again and tell the map what changed (onNews).
   * The trip being planned gets the whole look (weather, rules, spots, fish); a saved one its weather, and the rest when you open it.
   */
  async function check() {
    const el = document.activeElement, due = (t) => t?.fish?.length && t.day?.text && daysTo(t.date) >= 0 && daysTo(t.date) <= WATCH_DAYS;
    if (picking || (!sheet.hidden && sheet.contains(el) && el.matches('input, select, textarea'))) return;
    const found = [];
    if (due(trip)) {
      if (kb) await start(); else await ensure();
      const items = planner.news;
      if (trip.swapped) items.push({ kind: 'fish', tone: 'info', short: `New fish: ${trip.fish.map(fishName).join(', ').toLowerCase()}` });
      if (items.length) found.push({ id: 'now', date: trip.date, name: '', items });
    }
    const days = loadDays(), looks = {};
    for (const d of days) {
      if (!due(d.trip) || (d.key === trip.plan?.key && d.trip.date === trip.date)) continue;
      const { items, look } = await planner.checkSaved(d.trip);
      if (look) looks[d.key] = look;
      if (items.length) found.push({ id: d.key, date: d.trip.date, name: d.name, items });
    }
    found.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    // read again: you may have saved or deleted one meanwhile
    if (Object.keys(looks).length) storeDays(loadDays().map((d) => (looks[d.key] && planner.lookKey(d.trip) === looks[d.key].key ? { ...d, trip: { ...d.trip, look: looks[d.key] } } : d)));
    onNews(found);
  }
  /** From the map's bar: the day, or the list of saved trips when it is one of those. */
  function openNews(news) { if (news.name) folds.add('saved'); open({ tab: news.name ? 'fish' : 'day' }); }
  function close() { sheet.hidden = true; }
  return { open, close, check, openNews, tapStop: (pt) => planner.tapStop(pt), onMap: planner.onMap, toggle() { sheet.hidden ? open() : close(); }, get trip() { return { ...trip }; }, get tab() { return tab; }, savedTrip: saved };
}

// Fish to target now (Plan > Fish to target now): every fish in reach of one inlet, best trip first,
// using the same scores as the hot spot map. Works offline (all data is already on the device).
//
// initFishRank({ map, hotspots, ready, keep(id, { region, lon, lat }, inState), stale(), imageLine(), onShow(pick) }) -> { open(), close() }
//   ready: promise that settles when today's fishing rules have loaded
//   keep -> 'closed' | 'check' | 'open' for the water the fish's best spot is in (state or federal, Atlantic or Gulf)
//   stale -> days since the rules on this device were checked, when too old to trust, else 0
//   imageLine -> "Water temp from Dec 22, water color from Dec 20." or ''
//   onShow -> put the fish and the spot on the map (js/ramps.js showTrip)
//
// Scoring: rank() in js/hotspot-worker.js and js/fishrank-engine.js. See docs/SCORING.md.
import { fromButtonHTML, pickedInlet, nearestInlet, shortInlet as short } from './inlets.js';
import { orderFish, watersOf, anglerOdds, SIDE_FISH } from './fishrank-engine.js';
import { seasonPillHTML } from './hotspots.js';
import { placeName } from './ramps.js';
import { whyFirst } from './close-calls.js';
import { usableNm } from './boat.js';
import { checkLabel } from './fishrules.js';
import { STATES, askAgency, regionFor, noScores } from './staterules.js';
import { loadAlso, suggest, worthSaying, alsoHTML } from './alsocaught.js';

const FIRST = 5; // fish shown before "Show more"
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KINDS = [['all', 'All'], ['offshore_pelagic', 'Offshore'], ['reef_bottom', 'Reef / bottom'], ['coastal_pelagic', 'Nearshore'], ['inshore', 'Inshore']];

// how often boats after each fish caught one (tools/angler_odds_2026_12); the list works without it
let oddsJob = null;
export const loadOdds = () => (oddsJob ||= fetch('data/angler-odds.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { oddsJob = null; return null; }));

export function initFishRank({ map, hotspots, ready, keep, stale = () => 0, imageLine = () => '', onShow }) {
  let kind = 'all', more = false, details = false, about = false, busy = false, err = '', result = null, seq = 0;

  const also = new Set(); // the open folds of the Focus on card

  const sheet = document.createElement('section');
  sheet.id = 'fishrank-sheet';
  sheet.className = 'sheet views-sheet fishrank-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Fish to target now');
  document.body.appendChild(sheet);

  const near = () => { const c = map.getCenter(); return nearestInlet(c.lat, c.lng); };
  const inlet = () => pickedInlet() || near();

  const plain = (id) => hotspots().speciesName(id).replace(/\s*\(.*\)$/, '');
  function row(r, n, next) {
    const hs = hotspots();
    const why = next && whyFirst({ ...r, pct: r.odds?.pct }, { ...next, pct: next.odds?.pct });
    const runTxt = r.run < 1 ? 'right by the inlet' : `${Math.round(r.run)} nm run`;
    return `<li><button type="button" class="fk-row" data-fish="${esc(r.id)}"><b class="rp-rank">${n}</b>
      <span class="fk-main"><b>${esc(hs.speciesName(r.id).replace(/\s*\(.*\)$/, ''))}</b> ${seasonPillHTML(r.season, hs.peakOf(r.id, r.lon, r.lat))}
      ${result.keep.get(r.id) === 'check' ? `<span class="fk-check">⚠ ${STATES[regionFor(r)] ? esc(checkLabel(r.id, r)) : 'Special rules: check FWC and NOAA before you keep one'}</span>` : ''}<small>${esc(runTxt)}${r.run < 1 ? '' : `, ${esc(placeName(r))}`}</small>${r.odds ? `<small class="fk-odds">Boats after them caught one on <b>${r.odds.pct}%</b> of trips</small>` : ''}${why && details ? `<small class="ts-why">Ahead of the next one: ${esc(why)}</small>` : ''}</span>
      <span class="fk-score">${r.score}<small>/100</small></span></button></li>`;
  }
  const list = (rows, start = 1) => `<ol class="fk-list" start="${start}">${rows.map((r, i) => row(r, start + i, rows[i + 1])).join('')}</ol>`;
  const fold = (title, note, rows) => (rows.length
    ? `<details class="rp-more"><summary>${esc(title)} (${rows.length})</summary><p class="small muted">${esc(note)}</p>${list(rows)}</details>` : '');

  function resultsHTML() {
    if (noScores(inlet())) return `<p class="rp-none no-scores">${esc(noScores(inlet()))} For what you may keep there, open Tools &gt; Fishing rules.</p>`;
    if (busy) return '<p class="rp-busy">Checking every fish against today\'s water…</p>';
    if (err) return `<p class="warn">${esc(err)}</p>`;
    if (!result) return '';
    const rows = result.rows.filter((r) => kind === 'all' || r.group === kind);
    const isClosed = (id) => result.keep.get(id) === 'closed';
    const { open: main, closed } = orderFish(rows.filter((r) => !SIDE_FISH.has(r.id)), isClosed);
    const side = orderFish(rows.filter((r) => SIDE_FISH.has(r.id)), isClosed).open;
    const cut = more ? main : main.slice(0, FIRST);
    const old = stale();
    const warn = old ? `<p class="warn">${Number.isFinite(old) ? `The fishing rules on this device are ${old} days old` : 'No fishing rules are saved on this device'}, so fish that are closed may be in this list. Check the FWC Fish Rules app.</p>` : '';
    // the first of the five best that is open to keep and has a second fish to hope for, and what else that trip can bring (js/alsocaught.js)
    const trolled = (id) => hotspots().isTrolled(id);
    const s = result.also && main.slice(0, FIRST).filter((m) => result.keep.get(m.id) === 'open').map((m) => suggest(result.also, { id: m.id, rows: result.rows, month: result.month, trolled, keep: (r) => result.keep.get(r.id) })).find(worthSaying);
    const card = s ? alsoHTML(s, result.also, { trolls: trolled(s.id), month: result.month, open: [also.has('card'), also.has('more')], fold: ['data-fk-also="card"', 'data-fk-also="more"'], name: plain, act: (id) => ({ attr: `data-fish="${esc(id)}"`, on: false }) }) : '';
    let h = warn + card + (main.length ? list(cut)
      : `<p class="rp-none">No ${kind === 'all' ? '' : `${esc(KINDS.find((k) => k[0] === kind)[1].toLowerCase())} `}fish scores in reach of ${esc(short(result.from))} today. Try another kind or another inlet.</p>`);
    if (main.length) h += `<button type="button" class="dp-link" data-fk-details aria-pressed="${details}">${details ? 'Hide the reasons' : 'Why this order?'}</button>`;
    if (main.length > cut.length) h += `<button type="button" class="rp-btn fk-more">Show ${main.length - cut.length} more</button>`;
    h += fold('Closed to keeping now: release only', 'Good water for them, but harvest is closed today where their best spot is.', closed);
    h += fold('Sharks, bait and small fish', 'Around too, but few people plan a trip for them.', side);
    return h;
  }

  function render() {
    const scroll = sheet.scrollTop;
    const west = noScores(inlet()) && askAgency(inlet().state), img = west ? '' : imageLine(), lim = west ? null : reach(); // no list there, so nothing about one
    sheet.innerHTML = `
      <button type="button" class="close-btn" data-fk-close aria-label="Close">✕</button>
      <h2>Fish to target now</h2>
      ${west ? '' : `<help-note class="small muted vw-intro">Best first. Scores within 3 points count as equal, so the fish caught more often or the shorter run goes first. Tap one to see its spot.</help-note>`}
      <div class="fk-from"><span>Leaving from</span>${fromButtonHTML('fishrank-sheet', pickedInlet() ? '' : `Nearest: ${short(near())}`)}</div>
      ${west ? '' : `<div class="rp-fishes" role="group" aria-label="Kind of fish">${KINDS.map(([id, l]) => `<button type="button" class="rp-fish${kind === id ? ' on' : ''}" data-kind="${id}" aria-pressed="${kind === id}">${esc(l)}</button>`).join('')}</div>`}
      ${lim == null ? '' : `<p class="small muted">Only spots within ${Math.floor(lim)} nm: your boat's range out and back with a third kept in reserve. It leaves out wind, seas and current. Change it in Plan my trip.</p>`}
      <div class="rp-results" aria-live="polite">${resultsHTML()}</div>
      ${west ? '' : `<details class="more"${about ? ' open' : ''} data-fk-about><summary>See more: how the scores work</summary><div class="more-body"><p class="small">The better score goes first, however long the run. Scores within 3 points are about equal, so the fish boats really catch more often goes first, or the shorter run. The score is how well the water suits the fish, not a promise of a bite. The trip numbers are from NOAA dockside interviews, 2015 to 2025: private and charter boats in this part of Florida at this time of year that said they were after that fish, counting fish let go. No number means too few trips to say. Runs are rough distances by water.</p></div></details>`}
      <p class="small muted">${img ? `${esc(img)} ` : ''}${west ? '' : 'Scores leave out wind and seas: check Plan &gt; Weather and tides. '}Confirm seasons and limits ${west ? `with ${west}` : 'in the FWC Fish Rules app or with FWC'} and NOAA. Fishing aid only. Not for navigation.</p>`;
    sheet.scrollTop = scroll;
  }

  /** Farthest run out and back that the boat's range allows, or null when the range check is off (Trip prep, js/boat.js). */
  const reach = () => { const u = usableNm(); return u == null ? null : u / 2; };

  /** Every fish from an inlet: { rows, keep: fish id -> 'closed' | 'check' | 'open' }. */
  async function rankFrom(start, month) {
    const hs = hotspots();
    if (!hs) throw new Error('hot spots not loaded');
    const [rows, odds, alsoData] = await Promise.all([hs.rankFish(start.exit || start, month, reach()), loadOdds(), loadAlso(), ready]);
    for (const r of rows) r.odds = anglerOdds(odds, r.region, r.id, month);
    return { from: start, rows, month, also: alsoData, keep: new Map(rows.map((r) => { const w = watersOf({ ...r, id: r.id }); return [r.id, keep(r.id, { region: w.region, lon: r.lon, lat: r.lat }, w.inState)]; })) };
  }
  /** The best open fish from an inlet with good water (60 or more), for Best ramp when the picked fish is slow there. */
  async function goodFrom(start, month, n = 5) {
    if (noScores(start)) return [];
    const { rows, keep: k } = await rankFrom(start, month);
    return orderFish(rows.filter((r) => r.score >= 60 && !SIDE_FISH.has(r.id)), (id) => k.get(id) !== 'open').open.slice(0, n);
  }

  async function run() {
    const my = ++seq;
    busy = true; err = ''; render();
    if (noScores(inlet())) { busy = false; result = null; render(); return; }
    const start = inlet(), month = new Date().getMonth() + 1; // always today, whatever month the map shows
    // opened before the scores are in: wait for them while the sheet is open
    for (let n = 0; !hotspots() && n < 60; n++) { await new Promise((r) => setTimeout(r, 500)); if (my !== seq || sheet.hidden) return; }
    try {
      const res = await rankFrom(start, month);
      if (my !== seq) return;
      result = res;
    } catch (e) {
      if (my !== seq) return;
      console.warn('fish ranking', e);
      result = null;
      err = 'The fish scores are still loading. Close this and try again in a moment.';
    }
    busy = false;
    render();
  }

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-fk-close]')) { close(); return; }
    const k = e.target.closest('[data-kind]');
    if (k) { kind = k.dataset.kind; more = false; render(); return; }
    if (e.target.closest('[data-fk-details]')) { details = !details; render(); return; }
    if (e.target.closest('.fk-more')) { more = true; render(); return; }
    const f = e.target.closest('[data-fish]');
    const r = f && result?.rows.find((x) => x.id === f.dataset.fish);
    if (r) { close(); onShow({ ...r, from: result.from }); }
  });
  sheet.addEventListener('toggle', (e) => { if ('fkAbout' in (e.target.dataset || {})) about = e.target.open; const f = e.target.dataset?.fkAlso; if (f) also[e.target.open ? 'add' : 'delete'](f); }, true);

  function open() { more = false; sheet.scrollTop = 0; sheet.hidden = false; run(); }
  function close() { sheet.hidden = true; }
  return { open, close, goodFrom, get result() { return result; } };
}

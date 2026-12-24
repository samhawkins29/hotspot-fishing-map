// Fish to target now (Tools > Fish to target now): every fish in reach of one inlet, best trip first,
// using the same scores as the hot spot map. Works offline (all data is already on the device).
//
// initFishRank({ map, hotspots, ready, keep(id, region, inState), stale(), imageLine(), onShow(pick) }) -> { open(), close() }
//   ready: promise that settles when today's fishing rules have loaded
//   keep -> 'closed' | 'check' | 'open' for the water the fish's best spot is in (state or federal, Atlantic or Gulf)
//   stale -> days since the rules on this device were checked, when too old to trust, else 0
//   imageLine -> "Water temp from Dec 22, water color from Dec 20." or ''
//   onFrom -> a different "Leaving from" was picked
//   onShow -> put the fish and the spot on the map (js/ramps.js showTrip)
//
// Scoring: rank() in js/hotspot-worker.js and js/fishrank-engine.js. See docs/SCORING.md.
import { INLETS } from './inlets.js';
import { orderFish, watersOf, anglerOdds, SIDE_FISH } from './fishrank-engine.js';
import { seasonPillHTML } from './hotspots.js';
import { placeName } from './ramps.js';
import { distanceNM } from './geo.js';

const FROM_KEY = 'hotspot.fishrank.from.v1';
const FIRST = 8; // fish shown before "Show more"
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KINDS = [['all', 'All'], ['offshore_pelagic', 'Offshore'], ['reef_bottom', 'Reef / bottom'], ['coastal_pelagic', 'Nearshore'], ['inshore', 'Inshore']];
const short = (it) => it.name.replace(/\s*\(.*\)$/, '');

// how often boats after each fish caught one (tools/angler_odds_2026_12); the list works without it
let oddsJob = null;
const loadOdds = () => (oddsJob ||= fetch('data/angler-odds.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { oddsJob = null; return null; }));

/** The inlet picked in "Leaving from", or null for the nearest one. Top spots measures its runs from here too. */
export function pickedInlet() {
  try { return INLETS.find((i) => i.id === localStorage.getItem(FROM_KEY)) || null; } catch { return null; }
}

export function nearestInlet(lat, lon) {
  let best = INLETS[0], bd = Infinity;
  for (const it of INLETS) { const d = distanceNM({ lon: it.lon, lat: it.lat }, { lon, lat }); if (d < bd) { bd = d; best = it; } }
  return best;
}

export function initFishRank({ map, hotspots, ready, keep, stale = () => 0, imageLine = () => '', onShow, onFrom = () => {} }) {
  let from = pickedInlet()?.id || ''; // '' = nearest to the map
  let kind = 'all', more = false, busy = false, err = '', result = null, seq = 0;

  const sheet = document.createElement('section');
  sheet.id = 'fishrank-sheet';
  sheet.className = 'sheet views-sheet fishrank-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Fish to target now');
  document.body.appendChild(sheet);

  const near = () => { const c = map.getCenter(); return nearestInlet(c.lat, c.lng); };
  const inlet = () => INLETS.find((i) => i.id === from) || near();

  function row(r, n) {
    const hs = hotspots();
    const runTxt = r.run < 1 ? 'right by the inlet' : `${Math.round(r.run)} nm run`;
    return `<li><button type="button" class="fk-row" data-fish="${esc(r.id)}"><b class="rp-rank">${n}</b>
      <span class="fk-main"><b>${esc(hs.speciesName(r.id).replace(/\s*\(.*\)$/, ''))}</b> ${seasonPillHTML(r.season, hs.peakOf(r.id, r.lon, r.lat))}
      ${result.keep.get(r.id) === 'check' ? '<span class="fk-check">⚠ Special rules: check FWC and NOAA before you keep one</span>' : ''}<small>${esc(runTxt)}${r.run < 1 ? '' : `, ${esc(placeName(r))}`}</small>${r.odds ? `<small class="fk-odds">Boats after them caught one on <b>${r.odds.pct}%</b> of trips</small>` : ''}</span>
      <span class="fk-score">${r.score}<small>/100</small></span></button></li>`;
  }
  const list = (rows, start = 1) => `<ol class="fk-list" start="${start}">${rows.map((r, i) => row(r, start + i)).join('')}</ol>`;
  const fold = (title, note, rows) => (rows.length
    ? `<details class="rp-more"><summary>${esc(title)} (${rows.length})</summary><p class="small muted">${esc(note)}</p>${list(rows)}</details>` : '');

  function resultsHTML() {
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
    let h = warn + (main.length ? list(cut)
      : `<p class="rp-none">No ${kind === 'all' ? '' : `${esc(KINDS.find((k) => k[0] === kind)[1].toLowerCase())} `}fish scores in reach of ${esc(short(result.from))} today. Try another kind or another inlet.</p>`);
    if (main.length > cut.length) h += `<button type="button" class="rp-btn fk-more">Show ${main.length - cut.length} more</button>`;
    h += fold('Closed to keeping now: release only', 'Good water for them, but harvest is closed today where their best spot is.', closed);
    h += fold('Sharks, bait and small fish', 'Around too, but few people plan a trip for them.', side);
    return h;
  }

  function render() {
    const auto = near(), scroll = sheet.scrollTop;
    const img = imageLine();
    sheet.innerHTML = `
      <button type="button" class="close-btn" data-fk-close aria-label="Close">✕</button>
      <h2>Fish to target now</h2>
      <help-note class="small muted vw-intro">Best bets first, from the season and today's water. Fish that boats really catch more often go first, and close calls go to the shorter run.</help-note>
      <label class="fk-from"><span>Leaving from</span><select data-fk-from>
        <option value="">Nearest: ${esc(short(auto))}</option>
        ${INLETS.map((i) => `<option value="${esc(i.id)}"${from === i.id ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}
      </select></label>
      <div class="rp-fishes" role="group" aria-label="Kind of fish">${KINDS.map(([id, l]) => `<button type="button" class="rp-fish${kind === id ? ' on' : ''}" data-kind="${id}" aria-pressed="${kind === id}">${esc(l)}</button>`).join('')}</div>
      <div class="rp-results" aria-live="polite">${resultsHTML()}</div>
      <help-note class="small muted rp-foot">Tap a fish to see its spot. The score is how well the water suits the fish, not a promise of a bite. The trip numbers are from NOAA dockside interviews, 2015 to 2025: private and charter boats in this part of Florida at this time of year that said they were after that fish, counting fish let go. Where today's water is good (60 or more), fish with a number are put in order by it. No number means too few trips to say. Runs are rough distances by water.</help-note>
      <p class="small muted">${img ? `${esc(img)} ` : ''}Scores leave out wind and seas: check Tools &gt; Today. Confirm seasons and limits in the FWC Fish Rules app or with FWC and NOAA. Fishing aid only. Not for navigation.</p>`;
    sheet.scrollTop = scroll;
  }

  async function run() {
    const my = ++seq;
    busy = true; err = ''; render();
    const start = inlet(), month = new Date().getMonth() + 1; // always today, whatever month the map shows
    try {
      const hs = hotspots();
      if (!hs) throw new Error('hot spots not loaded');
      const [rows, odds] = await Promise.all([hs.rankFish(start.exit || start, month), loadOdds(), ready]);
      if (my !== seq) return;
      for (const r of rows) r.odds = anglerOdds(odds, r.region, r.id, month);
      result = { from: start, rows, keep: new Map(rows.map((r) => { const w = watersOf(r); return [r.id, keep(r.id, w.region, w.inState)]; })) };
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
    if (e.target.closest('.fk-more')) { more = true; render(); return; }
    const f = e.target.closest('[data-fish]');
    const r = f && result?.rows.find((x) => x.id === f.dataset.fish);
    if (r) { close(); onShow({ ...r, from: result.from }); }
  });
  sheet.addEventListener('change', (e) => {
    if (!e.target.matches('[data-fk-from]')) return;
    from = e.target.value;
    try { localStorage.setItem(FROM_KEY, from); } catch { /* storage blocked */ }
    more = false;
    onFrom();
    run();
  });

  function open() { more = false; sheet.scrollTop = 0; sheet.hidden = false; run(); }
  function close() { sheet.hidden = true; }
  return { open, close, get result() { return result; } };
}

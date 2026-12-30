// Best ramp (Plan > Best ramp): pick a fish, the app finds the best water for it in Florida right
// now and the boat ramp to launch from. Works offline (ramp file and water distances are cached).
//
// initRamps({ map, hotspots, showFish(id), goodFrom(inlet, month), beforeLayerId }) -> { open(), close(), toggle() }
//   goodFrom -> the best open fish from an inlet, for when the picked one is slow
//   hotspots() -> hot spot controller (scoreOnly, species, seasonAt, speciesName, groupOf)
//   showFish(id) -> turns the hot spot layer on for that fish (keeps the Layers panel in step)
//   onClear()    -> Clear on the banner: puts back the fish that were showing before (app.js)
//
// Scoring lives in js/ramps-engine.js; data in data/ramps.json + data/ramps-sea.bin built by
// tools/build_ramps.py from the FWC Florida Boat Ramp Inventory. See docs/RAMPS.md.
import { GRID } from './hotspot-engine.js';
import { rankRamps, pickDistinct, decodeSea, distNM } from './ramps-engine.js';
import { CLOSE, whyFirst } from './close-calls.js';
import { fromButtonHTML, pickedInlet, nearestInlet, portsFor, shortInlet } from './inlets.js';
import { noScores } from './staterules.js';
import { bearingDeg, formatLatLon } from './geo.js';
import { closedSeasonHTML } from './closed-seasons.js';

const WASH_KEY = 'hotspot.rampWash.v1';
const SRC = 'ramp-pick';
const SLOW = 60; // best score near the inlet under this: say the fish is slow there and offer others
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const compass = (deg) => COMPASS[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
// one point per region to tell which fish are around this month somewhere in Florida
const REGION_PTS = [[30.4, -81.2], [28.5, -80.4], [26.5, -80.0], [24.7, -81.0], [26.5, -82.2], [29.5, -83.5], [30.2, -86.5]];

export function loadMarks() { try { return new Set(JSON.parse(localStorage.getItem(WASH_KEY)) || []); } catch { return new Set(); } }
export function saveMarks(s) { try { localStorage.setItem(WASH_KEY, JSON.stringify([...s])); } catch { /* storage blocked */ } }

/** "about 52 nm east of Mayport" for a point. */
/** "about 40 nm east of Mayport": from the nearest inlet, or from the one you name. */
export function placeName(pt, from = null) {
  let best = null, bd = Infinity;
  for (const it of from ? [from] : portsFor(pt.lon)) { const d = distNM(pt.lat, pt.lon, it.lat, it.lon); if (d < bd) { bd = d; best = it; } }
  if (!best) return formatLatLon(pt.lat, pt.lon);
  const name = best.name.replace(/\s*\(.*\)$/, '');
  if (bd < 3) return `near ${name}`;
  return `about ${Math.round(bd)} nm ${compass(bearingDeg({ lon: best.lon, lat: best.lat }, pt))} of ${name}`;
}
function inletAt(pt) {
  if (!pt) return '';
  let best = null, bd = 6;
  for (const it of portsFor(pt.lon)) { const d = distNM(pt.lat, pt.lon, it.lat, it.lon); if (d < bd) { bd = d; best = it; } }
  return best ? best.name.replace(/\s*\(.*\)$/, '') : '';
}

/** Plain list of what a ramp has, from FWC's inventory. */
export function rampFacts(r) {
  const f = [];
  if (r.lanes) f.push(`${r.lanes} lane${r.lanes > 1 ? 's' : ''}`);
  if (r.cond && !/unknown/i.test(r.cond)) f.push(r.cond.trim().toLowerCase());
  if (r.trailers != null) f.push(r.trailers ? `${r.trailers} trailer spots` : 'no trailer parking listed');
  if (r.dock && !/^(no|none|unknown)/i.test(r.dock)) f.push(r.dock.toLowerCase().replace(/docks?$/, 'dock'));
  else if (r.dock && /^no/i.test(r.dock)) f.push('no dock');
  if (r.restroom && /flush|portable|compost/i.test(r.restroom)) f.push(`${r.restroom.toLowerCase().replace(' toilet', '')} restrooms`);
  else if (r.restroom && /no/i.test(r.restroom)) f.push('no restrooms');
  if (r.lights) f.push('lights');
  if (r.fee === 'No') f.push('free');
  else if (r.fee === 'Yes') f.push(/^\$/.test(r.rate || '') ? `fee ${r.rate}` : r.feeAmt ? `fee $${Number.isInteger(r.feeAmt) ? r.feeAmt : r.feeAmt.toFixed(2)}${r.rate ? ' ' + (r.rate.length > 20 ? r.rate : r.rate.toLowerCase()) : ''}` : 'fee');
  if (r.hours && !/unknown/i.test(r.hours)) f.push(/24/.test(r.hours) ? 'open 24 h' : r.hours);
  if (r.marina) f.push('in a marina');
  return f;
}

export function initRamps({ map, hotspots, showFish, onClear, goodFrom, beforeLayerId }) {
  let data = null, sea = null, loading = null;
  let marks = loadMarks();
  // Starts near the inlet you leave from. "All of Florida" lasts until the app closes: as a default it sent people across the state.
  let scope = 'near', from = null, instead = null; // instead: what is good from there when the picked fish is slow
  const folds = new Set(); // ramp cards with "See more" open
  const CHIPS = 12; // fish shown before "More fish"
  let planFor = null; // what "Plan this trip" on the banner hands over
  const planBtn = '<button type="button" class="vw-undo rp-plan">Plan this trip</button>';
  let fish = null, query = '', result = null, busy = false, err = '';

  const sheet = document.createElement('section');
  sheet.id = 'ramps-sheet';
  sheet.className = 'sheet views-sheet ramps-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Best ramp');
  document.body.appendChild(sheet);

  const banner = document.createElement('div');
  banner.className = 'vw-toast rp-banner';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  document.body.appendChild(banner);

  function load() {
    if (!loading) {
      loading = Promise.all([
        fetch('data/ramps.json').then((r) => { if (!r.ok) throw new Error('ramps ' + r.status); return r.json(); }),
        fetch('data/ramps-sea.bin').then((r) => { if (!r.ok) throw new Error('ramps-sea ' + r.status); return r.arrayBuffer(); }),
      ]).then(([d, buf]) => { data = d; sea = decodeSea(buf, d.blocks.width, d.blocks.height); })
        .catch((e) => { loading = null; throw e; });
    }
    return loading;
  }

  function fishList() {
    const hs = hotspots();
    if (!hs) return { now: [], rest: [] };
    const seas = REGION_PTS.map(([lat, lon]) => hs.seasonAt(lon, lat).values);
    const all = hs.species.filter((s) => !s.infoOnly).map((s) => ({ id: s.id, name: s.common_name, group: s.group,
      season: Math.max(...seas.map((v) => v[s.id] || 0)) }));
    const q = query.trim().toLowerCase();
    const hit = (s) => !q || s.name.toLowerCase().includes(q) || s.id.replace(/_/g, ' ').includes(q);
    const list = all.filter(hit).sort((a, b) => b.season - a.season || a.name.localeCompare(b.name));
    return { now: list.filter((s) => s.season >= 0.4), rest: list.filter((s) => s.season < 0.4) }; // 0.4 = shows on the map (SEASON_GATE)
  }

  function chip(s) {
    return `<button type="button" class="rp-fish${fish === s.id ? ' on' : ''}" data-fish="${esc(s.id)}" aria-pressed="${fish === s.id}">${esc(s.name.replace(/\s*\(.*\)$/, ''))}</button>`;
  }

  // inlet warnings (data/ramp-barriers.json "caution"): the ramp's way out passes one
  function cautionAt(c) {
    if (c.via !== 'exit' || !c.exitAt) return '';
    const hit = (data?.caution || []).find((k) => distNM(k.lat, k.lon, c.exitAt.lat, c.exitAt.lon) <= (k.radius_nm || 3));
    return hit ? hit.text : '';
  }

  const start = () => { const c = map.getCenter(); return pickedInlet() || nearestInlet(c.lat, c.lng); };

  function card(c, i, sp, hs, kind, next) {
    const r = c.ramp;
    const inlet = c.via === 'exit' ? inletAt(c.exitAt) : '';
    const runTxt = c.run < 1 ? 'right by the ramp' : `about ${Math.round(c.run)} nm by water${inlet ? `, out ${inlet}` : ''}`;
    const facts = rampFacts(r);
    const reg = c.spot ? hs.seasonAt(c.spot.lon, c.spot.lat).region : null;
    const closed = c.spot ? closedSeasonHTML(sp.id, reg, hs.month) : '';
    const wash = r.washdown === true
      ? `<li class="rp-good">💧 Washdown: yes. <a href="${esc(r.extraSrc)}" target="_blank" rel="noopener">source</a>${r.fishClean ? ' Fish cleaning station too.' : ''}</li>`
      : c.washMine ? '<li class="rp-good">💧 Washdown: yes (you marked it on this device).</li>'
        : `<li class="rp-muted">💧 Washdown: not in public records.${r.fishClean ? ' Fish cleaning station listed.' : ''}</li>`;
    const down = (result?.bestReach ?? 0) - c.score;
    const sum = kind === 'best' ? '' : `${down <= 0 ? 'best water in reach' : down <= CLOSE ? `about equal to the best in reach (${result.bestReach})` : `${down} points under the best in reach (${result.bestReach})`}`;
    const beat = !next ? '' : next.far && !c.far && next.group === c.group ? `no long drive from ${shortInlet(from)}` : whyFirst({ ...c, q: c.ramp.q }, { ...next, q: next.ramp.q });
    const dir = `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}`;
    const marked = marks.has(r.id);
    return `<div class="rp-card">
      <div class="rp-head"><span class="rp-rank">${kind === 'best' ? '★' : i + 1}</span><div><b>${esc(r.name)}</b>
        <span class="rp-where">${esc([r.city, r.county ? r.county + ' County' : ''].filter(Boolean).join(', '))}${r.water ? ' · ' + esc(r.water) : ''}</span></div></div>
      <ul class="rp-why">
        <li>🎣 ${esc(sp.name)} water <b>${c.score}/100</b>, ${esc(runTxt)}.</li>
        ${c.far ? `<li class="rp-warn">🚗 A drive first: about ${Math.round(c.away * 1.15)} miles from ${esc(shortInlet(from))} in a straight line, longer by road.</li>` : ''}
        ${cautionAt(c) ? `<li class="rp-warn">⚠ ${esc(cautionAt(c))}</li>` : ''}
        ${r.keysBay && sp.group !== 'inshore' && data?.keys_bayside_text ? `<li class="rp-warn">⚠ ${esc(data.keys_bayside_text)}</li>` : ''}
        ${r.note2 ? `<li class="rp-warn">⚠ ${esc(r.note2)}</li>` : ''}
        ${r.statusNote ? `<li class="rp-muted">FWC note: ${esc(r.statusNote)}${r.statusNote.length > 197 ? '…' : ''}</li>` : ''}
      </ul>
      ${closed}
      <div class="rp-btns">
        <button type="button" class="rp-btn rp-show" data-show="${kind}:${i}">Show on map</button>
        <a class="rp-btn" href="${dir}" target="_blank" rel="noopener">Directions</a>
      </div>
      <details class="more" data-rp-fold="${esc(r.id)}"${folds.has(r.id) ? ' open' : ''}><summary>See more about this ramp</summary><div class="more-body">
      <ul class="rp-why">
        <li>🚤 ${esc(facts.join(' · ') || 'FWC lists few details for this ramp')}</li>
        ${wash}
        ${r.approx ? `<li class="rp-muted">The creek or canal from this ramp isn't on the charts; about ${r.approx} nm was added for it.</li>` : ''}
      </ul>
      ${sum ? `<p class="rp-sum">Why it ranks here: ${esc(sum)}.${beat ? ` Ahead of the next one: ${esc(beat)}.` : ''}</p>` : ''}
        ${r.washdown === true ? '' : `<button type="button" class="rp-btn rp-wash" data-wash="${esc(r.id)}" aria-pressed="${marked}">${marked ? '✓ Has washdown' : 'It has a washdown'}</button>`}
      </div></details>
    </div>`;
  }

  // the picked fish is slow from here: what is good from the same inlet now
  function insteadHTML() {
    if (scope !== 'near' || !instead?.length) return '';
    return `<p class="rp-sum">Good from ${esc(shortInlet(from))} now:</p><div class="rp-fishes">${instead.map((r) => `<button type="button" class="rp-fish" data-fish="${esc(r.id)}">${esc(hotspots().speciesName(r.id).replace(/\s*\(.*\)$/, ''))} ${r.score}</button>`).join('')}</div>`;
  }

  function resultsHTML() {
    if (busy) return '<p class="rp-busy">Finding the best water and ramps…</p>';
    if (err) return `<p class="warn">${esc(err)}</p>`;
    if (!result || !fish) return '';
    const hs = hotspots();
    const sp = { id: fish, name: hs.speciesName(fish).replace(/\s*\(.*\)$/, ''), group: hs.groupOf(fish) };
    const { top, list, best, minSpot } = result;
    if (!top || !list.length) {
      return `<p class="rp-none">${esc(sp.name)}: ${scope === 'near' ? `slow near ${esc(shortInlet(from))}` : 'nothing scores anywhere in Florida'} this month with today's water.${scope === 'near' ? ' Tap All of Florida to see where they are good.' : ''}</p>${insteadHTML()}`;
    }
    const picks = pickDistinct(list, 3);
    const areas = (result.areas?.length ? result.areas : [top]).map((a) => `${a.score}/100 ${placeName(a, scope === 'near' ? from : null)}`);
    const where = areas.length > 1 ? `${areas.slice(0, -1).join('; ')} and ${areas.at(-1)}` : areas[0];
    let h = `<div class="rp-top"><b>Best ${esc(sp.name)} water ${scope === 'near' ? `near ${esc(shortInlet(from))}` : 'in Florida'} right now:</b> ${esc(where)}.`;
    if (minSpot < 55) h += ` <span class="rp-muted">Nothing scores high today, so fair water (${minSpot}+) is shown.</span>`;
    h += '</div>';
    if (scope === 'near' && result.bestReach < SLOW) h += `<p class="rp-none">${esc(sp.name)} are slow near ${esc(shortInlet(from))} right now.</p>${insteadHTML()}`;
    const b0 = best[0];
    const sameAsFirst = b0 && picks[0] && b0.ramp.id === picks[0].ramp.id;
    if (b0 && !sameAsFirst) {
      h += `<h3>Closest ramp to that water</h3>${card(b0, 0, sp, hs, 'best')}`;
      h += `<h3>Best trips <span class="rp-muted">(best water first; about equal scores go to the shorter run)</span></h3>`;
    } else h += '<h3>Best ramps</h3>';
    h += picks.map((c, i) => card(c, i, sp, hs, 'list', picks[i + 1])).join('');
    return h;
  }

  function render() {
    // best-season fish first; the rest wait under "More fish" (a search shows every match, and the picked fish stays in sight)
    const all = fishList(), first = query ? all.now : all.now.filter((s, i) => i < CHIPS || s.id === fish);
    const now = first, rest = [...all.now.filter((s) => !first.includes(s)), ...all.rest];
    const scroll = sheet.scrollTop;
    sheet.innerHTML = `
      <button type="button" class="close-btn" data-rp-close aria-label="Close">✕</button>
      <h2>Best ramp for a fish</h2>
      <help-note class="small muted vw-intro">Pick a fish. The app finds the best water for it right now (today's water temp, color, breaks, depth, reefs and the season), then the ramp to launch from.</help-note>
      <div class="rp-scope" role="group" aria-label="Where to look">
        <button type="button" data-scope="near" aria-pressed="${scope === 'near'}">Near ${esc(shortInlet(start()))}</button>
        <button type="button" data-scope="state" aria-pressed="${scope === 'state'}">All of Florida</button>
      </div>
      ${scope === 'near' ? `<div class="fk-from"><span>Leaving from</span>${fromButtonHTML('ramps-sheet', pickedInlet() ? '' : `Nearest: ${shortInlet(start())}`)}</div>` : ''}
      <input type="search" class="vw-name rp-search" placeholder="Search fish (cobia, grouper, tuna…)" value="${esc(query)}" aria-label="Search fish">
      <div class="rp-fishes">${now.map(chip).join('') || (query ? '' : '<span class="small muted">Loading fish…</span>')}</div>
      ${rest.length ? `<details class="more" data-rp-fold="fish"${query || folds.has('fish') ? ' open' : ''}><summary>${now.length ? 'More fish' : 'Fish'} (${rest.length})</summary><div class="rp-fishes">${rest.map(chip).join('')}</div></details>` : ''}
      <div class="rp-results" aria-live="polite">${scope === 'near' && noScores(start()) ? `<p class="rp-none no-scores">${esc(noScores(start()))} Every ramp we know there is under Leaving from.</p>` : resultsHTML()}</div>
      <help-note class="small muted rp-foot">Ramp details are from the FWC Florida Boat Ramp Inventory (FWC inspections). Some fees and closures are from the city, county or park that runs the ramp and can change, so check before you tow. No free public ramp ratings allow reuse, so there are no star ratings. Washdown is listed for only a few ramps: tap "It has a washdown" for ones you know (saved on this device). Runs are rough distances by water.</help-note>
      <p class="small muted">Fishing aid only. Not for navigation. Check the FWC Fish Rules app for seasons and limits.</p>`;
    sheet.scrollTop = scroll;
  }

  async function run() {
    const hs = hotspots();
    if (!hs || !fish) return;
    if (scope === 'near' && noScores(start())) { busy = false; result = null; render(); return; }
    busy = true; err = ''; render();
    try {
      await load();
      const s = await hs.scoreOnly([fish]);
      if (!s) throw new Error('This fish has no hot spot rules.');
      from = start(); instead = null;
      result = rankRamps(data, sea, s.score, GRID, { group: hs.groupOf(fish), center: scope === 'near' ? { lat: from.lat, lon: from.lon } : null, washMarks: marks });
      if (scope === 'near' && !(result.bestReach >= SLOW)) instead = (await goodFrom?.(from, hs.month).catch(() => null))?.filter((r) => r.id !== fish);
    } catch (e) {
      console.error(e);
      err = 'Could not load the ramp data. Open the app once with signal so it can save it for offline use.';
      result = null;
    }
    busy = false;
    render();
    sheet.querySelector('.rp-results')?.scrollIntoView({ block: 'nearest' });
  }

  function clearMap() {
    map.getSource(SRC)?.setData({ type: 'FeatureCollection', features: [] });
    banner.hidden = true;
    onClear?.();
  }
  function ensureLayers() {
    if (map.getSource(SRC)) return;
    map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const before = beforeLayerId && map.getLayer(beforeLayerId) ? beforeLayerId : undefined;
    map.addLayer({ id: 'ramp-pick-line', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': '#000', 'line-width': 2.5, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } }, before);
    map.addLayer({ id: 'ramp-pick-pt', type: 'circle', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': ['match', ['get', 'k'], 'spot', 16, 9], 'circle-color': ['match', ['get', 'k'], 'spot', 'rgba(0,0,0,0)', '#ff6a00'],
        'circle-stroke-color': '#000', 'circle-stroke-width': 3 } }, before);
    map.addLayer({ id: 'ramp-pick-label', type: 'symbol', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-offset': [0, 1.6], 'text-anchor': 'top', 'text-max-width': 12 },
      paint: { 'text-color': '#000', 'text-halo-color': '#fff', 'text-halo-width': 2 } });
  }
  /** Show both ends of the run; Top spots then lists the water on screen (js/app.js), not where the map was. */
  function fit(pts) {
    const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1]);
    map.stop();
    map.once('moveend', () => document.dispatchEvent(new CustomEvent('tripshown')));
    map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 90, maxZoom: 12, duration: 800 });
  }
  async function show(c) {
    const hs = hotspots();
    close();
    await showFish(fish);
    ensureLayers();
    const r = c.ramp;
    const feats = [{ type: 'Feature', properties: { k: 'ramp', label: `Launch: ${r.name}` }, geometry: { type: 'Point', coordinates: [r.lon, r.lat] } }];
    if (c.spot) {
      feats.push({ type: 'Feature', properties: { k: 'spot', label: `${hs.speciesName(fish).replace(/\s*\(.*\)$/, '')} ${c.score}/100` }, geometry: { type: 'Point', coordinates: [c.spot.lon, c.spot.lat] } });
      // dashed line only across open water (from where the ramp reaches open water to the spot)
      if (c.exitAt) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[c.exitAt.lon, c.exitAt.lat], [c.spot.lon, c.spot.lat]] } });
    }
    map.getSource(SRC).setData({ type: 'FeatureCollection', features: feats });
    fit([[r.lon, r.lat], ...(c.spot ? [[c.spot.lon, c.spot.lat]] : [])]);
    banner.innerHTML = `<span>Launch at ${esc(r.name)}${c.spot ? `, ${Math.round(c.run)} nm to ${c.score}/100 water. Tap the ring for why.` : ''}</span>${planBtn}<button type="button" class="vw-undo rp-clear">Clear</button>`;
    planFor = { fish: [fish], ramp: r.id };
    banner.hidden = false;
  }
  // Fish to target now (js/fishrank.js): the same markers and Clear banner, from an inlet instead of a ramp
  async function showTrip({ id, from, lon, lat, score, run: nm, spot = '' }) {
    const hs = hotspots();
    close();
    await showFish(id);
    ensureLayers();
    const at = [lon, lat]; // already on the reef or wreck behind the score (rank in js/hotspot-worker.js)
    const name = hs.speciesName(id).replace(/\s*\(.*\)$/, ''), port = from.name.replace(/\s*\(.*\)$/, '');
    map.getSource(SRC).setData({ type: 'FeatureCollection', features: [
      { type: 'Feature', properties: { k: 'ramp', label: port }, geometry: { type: 'Point', coordinates: [from.lon, from.lat] } },
      { type: 'Feature', properties: { k: 'spot', label: `${name} ${score}/100` }, geometry: { type: 'Point', coordinates: at } },
    ] });
    fit([[from.lon, from.lat], at]);
    banner.innerHTML = `<span>${esc(name)}: ${score}/100 water, ${nm < 1 ? 'right by' : `${Math.round(nm)} nm from`} ${esc(port)}${spot ? ` at ${esc(spot)}` : ''}. Tap the ring for why.</span>${planBtn}<button type="button" class="vw-undo rp-clear">Clear</button>`;
    planFor = { fish: [id] };
    banner.hidden = false;
  }
  banner.addEventListener('click', (e) => {
    if (e.target.closest('.rp-clear')) clearMap();
    if (e.target.closest('.rp-plan')) { banner.hidden = true; document.dispatchEvent(new CustomEvent('plantrip', { detail: planFor })); }
  });

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-rp-close]')) { close(); return; }
    const sc = e.target.closest('[data-scope]');
    if (sc) { scope = sc.dataset.scope; if (fish) run(); else render(); return; }
    const f = e.target.closest('[data-fish]');
    if (f) { fish = f.dataset.fish; run(); return; }
    const w = e.target.closest('[data-wash]');
    if (w) {
      const id = w.dataset.wash;
      marks.has(id) ? marks.delete(id) : marks.add(id);
      saveMarks(marks);
      run();
      return;
    }
    const s = e.target.closest('[data-show]');
    if (s && result) {
      const [kind, i] = s.dataset.show.split(':');
      const c = kind === 'best' ? result.best[0] : pickDistinct(result.list, 3)[+i];
      if (c) show(c);
    }
  });
  sheet.addEventListener('toggle', (e) => {
    const id = e.target.dataset?.rpFold;
    if (id) { if (e.target.open) folds.add(id); else folds.delete(id); }
  }, true);
  sheet.addEventListener('input', (e) => {
    if (!e.target.classList.contains('rp-search')) return;
    query = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const inp = sheet.querySelector('.rp-search');
    inp.focus(); try { inp.setSelectionRange(pos, pos); } catch { /* */ }
  });

  function open() { banner.hidden = true; render(); sheet.hidden = false; if (fish && scope === 'near' && from && from.id !== start().id) run(); else load().catch(() => {}); }
  function close() { sheet.hidden = true; }
  return { open, close, toggle() { sheet.hidden ? open() : close(); }, showTrip, clearMap, get result() { return result; } };
}

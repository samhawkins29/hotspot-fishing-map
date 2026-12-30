// Storm warnings on the map (Layers > Weather now), live from the National Weather Service (api.weather.gov), checked every
// 5 minutes while the app is on screen. On by default: it is small (about 60 KB) and draws nothing when there is nothing.
//   red    storm warnings, drawn exactly as NWS drew them (special marine, severe thunderstorm, tornado, extreme wind)
//          (tsunami warnings count as red but are for land zones, so they are named, not drawn)
//   orange wind warnings for whole marine zones (gale, storm, tropical storm, hurricane), zone outlines from
//          data/sat/forecast_latest.json
// A warning that starts later is drawn and named with its time. One we have no outline for is named under the row.
// Small craft advisories (most of the coast on a windy winter day), watches and statements aren't drawn; a tap lists them. No signal never reads as "no warnings".
//
// parseAlerts(json, zones) -> [{ id, event, level: 2|1|0, from, until, rings, text }]   activeAt(list, lon, lat, now) (pure)
// const w = initWarnings(map, { getMyPosition(), beforeId() }) -> { item, tapHTML(lon, lat), start() }
import { mapChip } from './map-chips.js';
import { onWest, westOn, withWest } from './west.js';
import { inRing, pickZone, OFFSHORE_NOTE } from './forecast.js';

export const URL_ALERTS = 'https://api.weather.gov/alerts/active?area=FL,AL,MS,LA,TX,AM,GM'; // Florida to Texas and the Atlantic and Gulf marine zones
const KEY = 'hotspot.warnings.v1', MIN = 60000;
const EVERY_MIN = 5, RETRY_MIN = 1, LATE_MIN = 15;
const STORM = /^(special marine|severe thunderstorm|tornado|extreme wind|tsunami) warning$/i;
const WIND = /^(gale|storm|hurricane|hurricane force wind|tropical storm|hazardous seas|heavy freezing spray) warning$/i;
const OTHER = /tsunami (watch|advisory)|storm surge (warning|watch)|high surf (warning|advisory)|dense smoke advisory|low water advisory|tropical cyclone local statement|small craft advisory|brisk wind advisory|marine weather statement|special weather statement|dense fog advisory|(?<!winter )\b(gale|storm|hurricane force wind|hurricane|tropical storm|tornado|severe thunderstorm|hazardous seas) watch/i;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const until = (t, now = Date.now()) => (new Date(t).toDateString() === new Date(now).toDateString() ? clock(t) : new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }));

// wind warnings by strength, for the words, the color of a zone and the line on the map
const rank = (a) => (a.level === 2 ? 5 : !a.level ? 0 : /hurricane/i.test(a.event) ? 4 : /tropical|^storm/i.test(a.event) ? 3 : /gale/i.test(a.event) ? 2 : 1);
// zones worth naming in the words under the row: the Gulf from Louisiana east, and the Atlantic off Florida and Georgia (not the Carolinas, Puerto Rico).
// Once the map has been west of Florida (js/west.js), all of the Gulf and the states on it
const NEAR = /^(GMZ[03-9]|AMZ[04-6]|FL)/, NEAR_WEST = /^(GMZ|AMZ[04-6]|FL|AL|MS|LA|TX)/;
const levelOf = (event) => (STORM.test(event) ? 2 : WIND.test(event) ? 1 : OTHER.test(event) ? 0 : -1);

/** NWS alerts -> the ones a boat cares about, each with its outline (its own, or its marine zones'). Throws if it isn't an alert list. */
export function parseAlerts(json, zones = []) {
  if (!Array.isArray(json?.features)) throw new Error('not an alert list');
  const byId = new Map(zones.map((z) => [z.id, z.rings || []])), out = [];
  for (const f of json.features) {
    const p = f.properties || {}, level = levelOf(p.event || '');
    if (level < 0 || p.status !== 'Actual' || p.messageType === 'Cancel') continue;
    const g = f.geometry, own = g?.type === 'Polygon' ? [g.coordinates[0]] : g?.type === 'MultiPolygon' ? g.coordinates.map((c) => c[0]) : null;
    const rings = own || (p.geocode?.UGC || []).flatMap((id) => byId.get(id) || []);
    const end = Date.parse(p.ends || p.expires);
    out.push({ id: p.id || f.id, event: p.event, level, from: Date.parse(p.onset || p.effective || p.sent) || 0, until: Number.isFinite(end) ? end : Infinity, rings, area: String(p.areaDesc || ''), near: !(p.geocode?.UGC || []).length || p.geocode.UGC.some((id) => (westOn() ? NEAR_WEST : NEAR).test(id)), text: [p.description, p.instruction].filter(Boolean).join('\n\n') });
  }
  return out;
}
const live = (a, now) => a.until > now;
const begun = (a, now) => a.from <= now;
/** Alerts covering a spot, the most serious first; ones that start later are included. */
export const activeAt = (list, lon, lat, now = Date.now()) => list.filter((a) => live(a, now) && a.rings.some((r) => inRing(lon, lat, r))).sort((a, b) => b.level - a.level || a.from - b.from);

/** What to draw: storms as they are, and each marine zone once, under its strongest wind warning. One that starts later is drawn too, with its time. */
export function shapes(list, now = Date.now()) {
  const zone = new Map(), out = [];
  const feature = (a, ring) => ({ type: 'Feature', properties: { event: begun(a, now) ? a.event : `${a.event} from ${until(a.from, now)}`, level: a.level }, geometry: { type: 'Polygon', coordinates: [ring] } });
  for (const a of list) {
    if (!live(a, now) || !a.level) continue;
    for (const r of a.rings) {
      if (a.level === 2) { out.push(feature(a, r)); continue; }
      const k = JSON.stringify([r.length, r[0], r[r.length >> 1]]), had = zone.get(k);
      if (!had || begun(a, now) - begun(had.a, now) > 0 || (begun(a, now) === begun(had.a, now) && rank(a) > rank(had.a))) zone.set(k, { a, r });
    }
  }
  return { type: 'FeatureCollection', features: [...[...zone.values()].map(({ a, r }) => feature(a, r)), ...out] };
}

/** "Gale Warning, 2 Special Marine Warnings": the worst first. */
function names(list) {
  const n = new Map();
  for (const a of [...list].sort((x, y) => rank(y) - rank(x))) n.set(a.event, (n.get(a.event) || 0) + 1);
  return [...n].map(([e, k]) => (k > 1 ? `${k} ${e}s` : e)).join(', ');
}
/** The words under the row: every warning that is out, also one that starts later or that we can't draw. */
export function summary(list, now = Date.now()) {
  const w = list.filter((a) => a.level && a.near && live(a, now)), on = w.filter((a) => a.rings.length && begun(a, now)), later = w.filter((a) => a.rings.length && !begun(a, now)), blind = w.filter((a) => !a.rings.length);
  if (!w.length) return `No storm or wind warnings now, ${westOn() ? 'Texas' : 'Louisiana'} to Florida.`;
  return [on.length && `Out now: ${names(on)}.`, later.length && `Later: ${names(later)}, from ${until(Math.min(...later.map((a) => a.from)), now)}.`,
    blind.length && `Not on the map, no outline: ${names(blind)}${blind[0].area ? ` (${blind.map((a) => a.area).join('; ').slice(0, 160)})` : ''}.`].filter(Boolean).join(' ');
}

export function initWarnings(map, opts = {}) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const st = { on: saved.on ?? true, opacity: saved.opacity ?? 1, list: null, zones: [], checked: 0, perf: 0, feedAt: 0, failed: false, busy: false, nextAt: 0, drawn: '' };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: st.on, opacity: st.opacity })); } catch { /* storage blocked */ } };
  const PAINT = [['warnings-fill', 'fill-opacity', ['match', ['get', 'level'], 2, 0.25, 0.07]], ['warnings-line', 'line-opacity', 1], ['warnings-label', 'text-opacity', 1]];

  // Time goes by the Weather Service's own clock plus the time since we asked, so a wrong clock on the device can't hide a warning
  const since = () => Math.max(Date.now() - st.checked, performance.now() - st.perf);
  const time = () => (st.checked ? st.feedAt + since() : Date.now());

  const due = () => Date.now() >= st.nextAt || st.nextAt - Date.now() > EVERY_MIN * MIN; // the second: the clock was set back

  async function check() {
    if (!st.on || st.busy) return;
    st.busy = true;
    try {
      const zones = st.zones.length ? st.zones : fetch('data/sat/forecast_latest.json', { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)).then((d) => withWest('forecast_latest.json', d)).then((d) => d?.zones || [], () => []);
      const r = await fetch(URL_ALERTS, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = await r.json(), at = Date.now(), perf = performance.now();
      st.zones = await zones; // a slow zone file never holds the warnings up for long: they are drawn from their own outlines
      st.list = parseAlerts(json, st.zones);
      const feed = Date.parse(json.updated);
      st.feedAt = Math.abs(feed - at) > 3 * MIN ? feed : at; // NaN compares false: no time in the feed, use ours
      st.checked = at; st.perf = perf; st.failed = false;
    } catch (e) { st.failed = true; console.warn('storm warnings unavailable:', e?.message); }
    st.busy = false;
    if (st.again) { st.again = false; st.zones = []; check(); return; }
    st.nextAt = Date.now() + (st.failed ? RETRY_MIN : EVERY_MIN) * MIN;
    draw();
  }

  function draw() {
    const fc = shapes(st.on && st.list ? st.list : [], time()), sig = JSON.stringify(fc);
    if (!map.getSource('warnings') && fc.features.length) {
      map.addSource('warnings', { type: 'geojson', data: fc });
      const color = ['match', ['get', 'level'], 2, '#e00000', '#e87500'];
      map.addLayer({ id: 'warnings-fill', type: 'fill', source: 'warnings', paint: { 'fill-color': color } });
      map.addLayer({ id: 'warnings-line', type: 'line', source: 'warnings', layout: { 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': ['match', ['get', 'level'], 2, 3.5, 2.5] } });
      map.addLayer({ id: 'warnings-label', type: 'symbol', source: 'warnings', filter: ['any', ['==', ['get', 'level'], 2], ['>=', ['zoom'], 7]],
        layout: { 'text-field': ['get', 'event'], 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'level'], 2, 17, 13], 'text-max-width': 8, 'symbol-sort-key': ['-', 0, ['get', 'level']] },
        paint: { 'text-color': ['match', ['get', 'level'], 2, '#a80000', '#8a4500'], 'text-halo-color': '#ffffff', 'text-halo-width': 2.2 } });
      st.drawn = sig;
    } else if (map.getSource('warnings') && sig !== st.drawn) { st.drawn = sig; map.getSource('warnings').setData(fc); }
    const before = opts.beforeId?.();
    for (const [id, prop, v] of PAINT) {
      if (!map.getLayer(id)) continue;
      map.setPaintProperty(id, prop, typeof v === 'number' ? v * st.opacity : ['*', st.opacity, v]);
      map.setLayoutProperty(id, 'visibility', st.on ? 'visible' : 'none');
      if (before) map.moveLayer(id, before); // stays on top of breaks and the route
    }
    ui();
  }

  // ---- words: under the row in Layers, and on the map when it matters where you are ----
  const chip = mapChip('warn-chip', 'alert');
  const el = document.createElement('div');
  el.className = 'rd-box';
  el.innerHTML = '<p class="rd-now"></p><p class="small muted">Needs signal, and can miss wind warnings past 60 nm. Keep a VHF weather channel on.</p>';

  const late = () => !st.checked || since() > LATE_MIN * MIN;
  function ui() {
    const now = time(), says = el.querySelector('.rd-now');
    el.hidden = !st.on;
    says.textContent = !st.checked ? (st.failed ? 'Warnings could not be checked: no signal, or the Weather Service is not answering.' : 'Checking for warnings…')
      : late() ? `Not checked since ${until(st.checked)}. There may be new warnings.${st.list.some((a) => a.level && a.near && live(a, now)) ? ` Known then: ${summary(st.list, now)}` : ''}`
        : `${summary(st.list, now)} Checked ${clock(st.checked)}.${st.zones.length ? '' : ' Wind warnings can\'t be drawn right now.'}${Math.abs(st.feedAt - st.checked) > 5 * MIN ? ' The clock on this device is wrong.' : ''}`;
    says.classList.toggle('bad', st.checked ? late() || st.list.some((a) => a.level && a.near && live(a, now)) : st.failed);
    const me = st.on && opts.getMyPosition?.(), here = me && st.list ? activeAt(st.list, me.lon, me.lat, now).filter((a) => a.level).sort((a, b) => begun(b, now) - begun(a, now) || rank(b) - rank(a))[0] : null;
    const text = here ? `⚠ ${here.event} where you are${begun(here, now) ? '' : ` from ${until(here.from, now)}`}${Number.isFinite(here.until) ? `, until ${until(here.until, now)}` : ''}${late() ? `. Last checked ${until(st.checked)}` : ''}` : me && st.failed && late() ? `Storm warnings not checked${st.checked ? ` since ${until(st.checked)}` : ''}: no signal` : '';
    chip.hidden = !text; chip.classList.toggle('bad', !!here);
    if (chip.textContent !== text) chip.textContent = text;
  }

  onWest(() => { st.zones = []; if (!st.on) return; if (st.busy) st.again = true; else if (st.checked || st.failed) check(); }); // now with the outlines of the western zones
  setInterval(() => { if (st.on) { if (!document.hidden && due()) check(); else draw(); } }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.on) { draw(); if (due()) check(); } });
  window.addEventListener('online', () => { if (st.on && st.failed) check(); });
  ui();

  return {
    start: check,
    swatches: [{ label: 'Storm warning', color: '#e00000' }, { label: 'Gale warning or stronger', color: '#e87500', line: true }],
    item: {
      id: 'warnings', label: 'Storm warnings', attach: el,
      get on() { return st.on; },
      get opacity() { return st.opacity; },
      setOn(v) { st.on = !!v; save(); draw(); if (st.on && due()) check(); },
      setOpacity(v) { st.opacity = Math.max(0.2, Math.min(1, v)); save(); draw(); },
    },
    /** Tap card: every warning, advisory, watch and statement covering a spot. */
    tapHTML(lon, lat) {
      if (!st.on) return '';
      if (!st.list) return `<p class="small sst-warn">Storm warnings ${st.failed ? 'could not be checked' : 'are not checked yet'}.</p>`;
      const now = time(), far = pickZone(st, lat, lon)?.zone?.offshore;
      return activeAt(st.list, lon, lat, now).map((a) => `<div class="warn wx-alert${a.level === 2 ? ' wx-storm' : ''}">⚠ <b>${esc(a.event)}</b>${begun(a, now) ? '' : ` from ${esc(until(a.from))}`}${Number.isFinite(a.until) ? ` until ${esc(until(a.until))}` : ''}
        <details><summary>What the Weather Service says</summary><p class="small wx-text">${esc(a.text)}</p></details></div>`).join('')
        + (late() ? `<p class="small sst-warn">Storm warnings not checked since ${esc(until(st.checked))}.</p>` : '')
        + (far ? `<p class="small muted wx-far">${esc(OFFSHORE_NOTE)}</p>` : '');
    },
  };
}

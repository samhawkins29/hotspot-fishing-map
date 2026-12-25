// Today card (Plan > Today; also once a day on the first open): NWS marine forecast for the zone at the
// map center, the nearest buoy now, next tides, moon, how old the water temp is, and a rough small-boat call
// ("Go", "Think twice", "Stay in") with the reason. The call is a rough guide, not a safety decision.
//
// Offline: the service worker keeps the last forecast_latest.json, outlook_latest.json, wind_latest.json and tides_latest.json, so the
// card shows the cached copy with its age ("Forecast from 6 h ago, no signal"). With no cached forecast at
// all it says plainly that the forecast needs a signal.
//
// const today = initToday({ map, getManifest });  today.open(); today.maybeShowDaily(); today.close()
import { pickZone, parsePeriod, periodLine, alertsFor, goCall, limits, ageLine, sstTime, datePeriods, dayLabel, outlookDays, outlookLine, FORECAST_OLD_H, DEFAULT_LIMITS } from './forecast.js';
import { windText, tideText, distNM } from './conditions.js';
import { moonPhase, nextMoon } from './moon.js';

const SEEN_KEY = 'hotspot.today.seen';
const LIMITS_KEY = 'hotspot.today.limits.v1';
const REFETCH_MS = 20 * 60 * 1000;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NO_SIGNAL = "This needs a signal; it doesn't work offline.";

const files = {};
async function load(name) {
  const c = files[name];
  if (c && c.data && Date.now() - c.at < REFETCH_MS) return c.data;
  try {
    const r = await fetch('data/sat/' + name);
    if (!r.ok) throw new Error(r.status);
    files[name] = { at: Date.now(), data: await r.json() };
  } catch {
    if (!c) files[name] = { at: 0, data: null };
  }
  return files[name].data;
}

/** Nearest fresh buoy numbers for the call: { windKt, gustKt, seasFt } or null. */
export function buoyNow(wind, lat, lon, now = Date.now()) {
  const fresh = (t) => t && now - Date.parse(t) < 6 * 3600e3;
  let w = null, v = null, bw = 60, bv = 60;
  for (const s of wind?.stations || []) {
    const d = distNM(lat, lon, s.lat, s.lon);
    if (s.wspd_kt != null && fresh(s.t) && d < bw) { bw = d; w = s; }
    if (s.wvht_ft != null && fresh(s.t_wave) && d < bv) { bv = d; v = s; }
  }
  if (!w && !v) return null;
  return { windKt: w?.wspd_kt ?? null, gustKt: w?.gst_kt ?? null, seasFt: v?.wvht_ft ?? null };
}

/** The go numbers set on the Today card. */
export const userLimits = () => { try { return JSON.parse(localStorage.getItem(LIMITS_KEY)) || {}; } catch { return {}; } };

export function initToday({ map, getManifest = () => null, getMyPosition = () => null, gpsOn = () => false, openTides = null }) {
  const sheet = document.createElement('section');
  sheet.id = 'today-sheet';
  sheet.className = 'sheet onw-sheet today-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Today');
  document.body.appendChild(sheet);
  let adjustOpen = false, textOpen = false, moreOpen = false;

  async function render() {
    // use your GPS spot when GPS is on and fresh, else the map center (and say so)
    const me = gpsOn() ? getMyPosition() : null;
    const useMe = !!(me && Number.isFinite(me.lat) && Number.isFinite(me.lon));
    const c = map.getCenter();
    const lat = useMe ? me.lat : c.lat, lon = useMe ? me.lon : c.lng;
    const [fc, wind, tides, outlook] = await Promise.all([load('forecast_latest.json'), load('wind_latest.json'), load('tides_latest.json'), load('outlook_latest.json')]);
    let manifest = getManifest();
    if (!manifest) manifest = await load('manifest.json');
    const online = navigator.onLine !== false;
    const L = limits(userLimits());
    const hit = pickZone(fc, lat, lon);
    const zone = hit?.zone;
    const alerts = zone ? alertsFor(fc, zone.id) : [];
    const buoy = buoyNow(wind, lat, lon);
    // age from when NWS issued this zone's forecast (falls back to when the data job ran)
    const issued = zone?.updated || fc?.generated || null;
    const fcAgeH = issued ? (Date.now() - Date.parse(issued)) / 3600e3 : null;
    const periods = datePeriods(zone?.periods, issued); // the ones not over yet
    const call = goCall({ periods, alerts, buoy, user: userLimits(),
      ageH: Number.isFinite(fcAgeH) ? fcAgeH : 0, alertsKnown: !zone || fc?.alerts != null });

    let h = `<button class="close-btn" data-act="close" aria-label="Close">✕</button><h2>☀ Today</h2>`;
    h += `<p class="small muted td-where">${useMe ? 'For the water where you are (GPS).' : 'For the water at the map center. Turn on GPS to use where you are.'}</p>`;
    h += '<p class="small"><b>Fishing aid only. Not for navigation.</b></p>'; // the start note no longer shows every day
    // the call
    const lvl = call.level || 'none';
    h += `<div class="td-call td-${lvl}" role="status"><b>${esc(call.label)}</b><span>${esc(call.reason)}</span></div>`;
    h += `<p class="small muted td-rough">Rough small-boat guide: go at seas ${L.goSeas} ft or less and wind ${L.goWind} kt or less; stay in at ${L.staySeas} ft, ${L.stayWind} kt or any small craft advisory. You're the captain: check the full NWS forecast and look at the water.</p>`;
    // alerts
    if (alerts.length) h += alerts.map((a) => `<p class="td-alert">⚠ <b>${esc(a.event)}</b>${a.ends ? ` until ${esc(new Date(a.ends).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}` : ''}</p>`).join('');
    else if (zone && fc?.alerts === null) h += '<p class="small muted">Marine alerts could not be checked on the last update.</p>';
    // forecast periods
    if (zone) {
      const name = String(zone.name || zone.id).replace(/\s+/g, ' ');
      h += `<h3>Marine forecast <span class="small muted">${esc(name)}${hit.inside ? '' : `, nearest zone (${Math.round(hit.nm)} nm)`}</span></h3>`;
      const row = (name, date, line) => `<li><b>${esc(name)}${date ? ` <span class="td-date">${esc(date)}</span>` : ''}</b><span>${esc(line)}</span></li>`;
      if (periods.length) {
        h += '<ul class="td-periods">' + periods.map((p) => row(p.name, p.date && dayLabel(p.date).slice(5), periodLine(parsePeriod(p.text)))).join('') + '</ul>';
        h += `<button type="button" class="td-fold" data-act="text" aria-expanded="${textOpen}">${textOpen ? '▾' : '▸'} Full forecast text</button>`;
        if (textOpen) h += periods.map((p) => `<p class="small"><b>${esc(p.name)}:</b> ${esc(p.text)}</p>`).join('') + `<p class="small muted">Word for word from NWS, zone ${esc(zone.id)}.</p>`;
      } else h += '<p class="warn">Every day in the saved NWS forecast is over. Get a fresh one when you have a signal.</p>';
      const age = ageLine(issued, online);
      h += `<p class="small ${fcAgeH > FORECAST_OLD_H ? 'warn' : 'muted'}">${esc(age)}${fcAgeH > FORECAST_OLD_H ? ' This is old: check again when you have a signal.' : ''}</p>`;
      // the days after NWS forecasters stop: NOAA's own model, kept apart and folded
      const later = outlookDays(outlook, zone.id, periods.at(-1)?.date);
      if (later.length) {
        h += `<button type="button" class="td-fold" data-act="more" aria-expanded="${moreOpen}">${moreOpen ? '▾' : '▸'} More days, to ${esc(dayLabel(later.at(-1).d))} (computer model)</button>`;
        if (moreOpen) {
          h += '<p class="small warn">NWS forecasters stop at about 5 days. These days come straight from NOAA\'s wave model with no forecaster checking them. Use them to spot a likely good stretch, then wait for the NWS forecast. They change a lot from day to day, and the model often reads lower than NWS.</p>';
          h += '<ul class="td-periods td-model">' + later.map((x) => row(dayLabel(x.d), '', outlookLine(x))).join('') + '</ul>';
          h += `<p class="small muted">6 am to 6 pm each day, at one spot in this zone.${outlook.zones[zone.id].wind_only ? ' Wind only: the model can\'t see seas in sheltered water.' : ''} NOAA GFS-Wave, run ${esc(new Date(outlook.cycle).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' }))}.</p>`;
        }
      }
    } else if (!fc) {
      h += `<p class="warn">No marine forecast saved on this device yet. ${online ? 'It loads with the next data update.' : NO_SIGNAL}</p>`;
    } else {
      h += '<p class="small muted">No NWS marine zone near the map center. Move the map to the water you plan to fish.</p>';
    }
    // buoy, tide, moon, water temp
    const rows = [];
    const wt = windText(wind, lat, lon);
    if (wt) rows.push(['Buoy now', wt.replace(/^Nearest buoy \(([^,]+), ([^)]+)\)/, '$1 ($2)')]);
    else if (!wind && !online) rows.push(['Buoy now', NO_SIGNAL]);
    const tt = tideText(tides, lat, lon);
    if (tt) rows.push(['Tide', tt.replace(/^Tide \(([^)]*)\)/, '$1')]);
    const mp = moonPhase();
    const nf = nextMoon('full'), nn = nextMoon('new');
    const next = nf < nn ? ['full', nf] : ['new', nn];
    rows.push(['Moon', `${mp.name}, ${Math.round(mp.lit * 100)}% lit. Next ${next[0]} moon ${next[1].toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}.`]);
    const st = sstTime(manifest);
    if (st) {
      const hrs = (Date.now() - Date.parse(st)) / 3600e3;
      rows.push(['Water temp', `Newest satellite reading ${hrs < 48 ? `${Math.round(hrs)} h` : `${Math.round(hrs / 24)} days`} old.`]);
    } else rows.push(['Water temp', online ? 'No satellite reading yet.' : `No satellite reading saved. ${NO_SIGNAL}`]);
    h += `<dl class="kv td-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
    if (openTides) h += '<button type="button" class="td-fold" data-act="tides">▸ Tide table and solunar times</button>';
    // adjust
    h += `<button type="button" class="td-fold" data-act="adjust" aria-expanded="${adjustOpen}">${adjustOpen ? '▾' : '▸'} Adjust the go numbers for your boat</button>`;
    if (adjustOpen) {
      h += `<div class="td-adjust">
        <div class="onw-step" role="group" aria-label="Go if seas at most"><span>Seas up to</span>
          <button type="button" class="onw-stepbtn" data-act="seas-" aria-label="Less">−</button><output>${L.goSeas} ft</output>
          <button type="button" class="onw-stepbtn" data-act="seas+" aria-label="More">+</button></div>
        <div class="onw-step" role="group" aria-label="Go if wind at most"><span>Wind up to</span>
          <button type="button" class="onw-stepbtn" data-act="wind-" aria-label="Less">−</button><output>${L.goWind} kt</output>
          <button type="button" class="onw-stepbtn" data-act="wind+" aria-label="More">+</button></div>
        <button type="button" class="td-reset" data-act="reset">Back to ${DEFAULT_LIMITS.goSeas} ft / ${DEFAULT_LIMITS.goWind} kt</button></div>`;
    }
    h += `<p class="small"><a href="https://www.weather.gov/marine/" target="_blank" rel="noopener">Full NWS marine forecast</a>${online ? '' : ` <span class="muted">(${esc(NO_SIGNAL)})</span>`}</p>`;
    h += '<p class="small muted">Forecast and alerts: NOAA National Weather Service. Buoys: NOAA NDBC. Tides: NOAA CO-OPS.</p>';
    const top = sheet.scrollTop;
    sheet.innerHTML = h;
    sheet.scrollTop = top;
  }

  function setLimit(k, d) {
    const u = { ...limits(userLimits()) };
    const next = { goSeas: u.goSeas, goWind: u.goWind };
    next[k] = next[k] + d;
    const L = limits(next);
    try { localStorage.setItem(LIMITS_KEY, JSON.stringify({ goSeas: L.goSeas, goWind: L.goWind })); } catch { /* storage blocked */ }
    render();
  }
  sheet.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'close') close();
    else if (act === 'tides') { close(); openTides(); }
    else if (act === 'adjust') { adjustOpen = !adjustOpen; render(); }
    else if (act === 'text') { textOpen = !textOpen; render(); }
    else if (act === 'more') { moreOpen = !moreOpen; render(); }
    else if (act === 'seas-') setLimit('goSeas', -1);
    else if (act === 'seas+') setLimit('goSeas', 1);
    else if (act === 'wind-') setLimit('goWind', -5);
    else if (act === 'wind+') setLimit('goWind', 5);
    else if (act === 'reset') { try { localStorage.removeItem(LIMITS_KEY); } catch { /* ignore */ } render(); }
  });
  map.on('moveend', () => { if (!sheet.hidden) render(); });
  window.addEventListener('online', () => { if (!sheet.hidden) render(); });
  window.addEventListener('offline', () => { if (!sheet.hidden) render(); });

  function open() {
    sheet.innerHTML = '<p class="muted">Loading today…</p>';
    sheet.hidden = false;
    try { localStorage.setItem(SEEN_KEY, new Date().toLocaleDateString('en-CA')); } catch { /* ignore */ }
    render().catch((e) => { console.warn('today card', e); sheet.innerHTML = `<button class="close-btn" data-act="close" aria-label="Close">✕</button><p class="warn">Could not build the Today card.</p>`; });
  }
  function close() { sheet.hidden = true; }
  function maybeShowDaily() {
    let seen = null;
    try { seen = localStorage.getItem(SEEN_KEY); } catch { /* private mode */ }
    // never on top of something already open (you got to Tides or Trip prep first)
    const busy = [...document.querySelectorAll('.sheet')].some((s) => !s.hidden && s !== sheet);
    if (seen !== new Date().toLocaleDateString('en-CA') && !busy) open();
  }
  // warm the offline copy
  load('forecast_latest.json');
  load('outlook_latest.json');

  return { open, close, maybeShowDaily, get isOpen() { return !sheet.hidden; }, buoyNow };
}

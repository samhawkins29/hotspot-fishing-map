// Weather and tides (Plan > Weather and tides; once a day a one-line bar on the map opens it): NWS marine forecast for the zone at the
// map center, the nearest buoy now, next tides, moon, how old the water temp is, and a rough small-boat call
// ("Go", "Think twice", "Stay in") with the reason. The call is a rough guide, not a safety decision.
//
// Offline: the service worker keeps the last forecast_latest.json, outlook_latest.json, wind_latest.json and tides_latest.json, so the
// card shows the cached copy with its age ("Forecast from 6 h ago, no signal"). With no cached forecast at
// all it says plainly that the forecast needs a signal.
//
// const today = initToday({ map, getManifest });  today.open(); today.dailyBar(); today.close()
import { pickZone, parsePeriod, periodLine, alertsFor, goCall, limits, ageLine, sourceLine, sstTime, datePeriods, dayLabel, outlookDays, outlookLine, FORECAST_OLD_H, DEFAULT_LIMITS } from './forecast.js';
import { windText, tideText, distNM } from './conditions.js';
import { moonPhase, nextMoon } from './moon.js';
import { pickedInlet, shortInlet } from './inlets.js';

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
  sheet.setAttribute('aria-label', 'Weather and tides');
  document.body.appendChild(sheet);
  const folds = new Set(); // what you opened (data-td-fold) stays open when the card is drawn again
  const FIRST = 3; // forecast periods shown before "See more"

  let atMap = false; // you asked for the middle of the map
  /** Forecast, alerts, buoy and the small-boat call for where you are (GPS on), the inlet you leave from, or the middle of the map. */
  async function here() {
    const me = gpsOn() ? getMyPosition() : null;
    const useMe = !!(me && Number.isFinite(me.lat) && Number.isFinite(me.lon));
    const c = map.getCenter();
    const port = useMe || atMap ? null : pickedInlet();
    const lat = useMe ? me.lat : port ? port.lat : c.lat, lon = useMe ? me.lon : port ? port.lon : c.lng;
    const [fc, wind, tides, outlook] = await Promise.all([load('forecast_latest.json'), load('wind_latest.json'), load('tides_latest.json'), load('outlook_latest.json')]);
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
    return { useMe, port, lat, lon, fc, wind, tides, outlook, L, hit, zone, alerts, issued, fcAgeH, periods, call };
  }

  async function render() {
    const { useMe, port, lat, lon, fc, wind, tides, outlook, L, hit, zone, alerts, issued, fcAgeH, periods, call } = await here();
    let manifest = getManifest();
    if (!manifest) manifest = await load('manifest.json');
    const online = navigator.onLine !== false;

    // behind "See more": later days, the full text, the model days, moon, go numbers
    let more = '';
    const sub = (id, title, body) => `<details class="more more-sub" data-td-fold="${id}"${folds.has(id) ? ' open' : ''}><summary>${title}</summary><div class="more-body">${body}</div></details>`;
    let h = `<button class="close-btn" data-act="close" aria-label="Close">✕</button><h2>☀ Weather and tides</h2>`;
    h += `<p class="small muted td-where">${useMe ? 'For the water where you are (GPS).' : port ? `For ${esc(shortInlet(port))}, where you leave from. <button type="button" class="dp-link" data-act="map">Use the middle of the map</button>` : `For the water at the middle of the map.${pickedInlet() ? ` <button type="button" class="dp-link" data-act="port">Use ${esc(shortInlet(pickedInlet()))}</button>` : ' Turn on GPS to use where you are.'}`}</p>`;
    h += '<p class="small"><b>Fishing aid only. Not for navigation.</b></p>'; // also on the daily bar
    // the call
    const lvl = call.level || 'none';
    h += `<div class="td-call td-${lvl}" role="status"><b>${esc(call.label)}</b><span>${esc(call.reason)}</span></div>`;
    h += '<p class="small muted td-rough">A rough small-boat guide. You\'re the captain: check the full NWS forecast and look at the water. This call is for one forecast area only. Going farther out? Plan my trip checks every stop.</p>';
    // alerts
    if (alerts.length) h += alerts.map((a) => `<p class="td-alert">⚠ <b>${esc(a.event)}</b>${a.ends ? ` until ${esc(new Date(a.ends).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}` : ''}</p>`).join('');
    else if (zone && fc?.alerts === null) h += '<p class="small muted">Marine alerts could not be checked on the last update.</p>';
    // forecast periods
    if (zone) {
      const name = String(zone.name || zone.id).replace(/\s+/g, ' ');
      h += `<h3>Marine forecast <span class="small muted">${esc(name)}${hit.inside ? '' : `, nearest zone (${Math.round(hit.nm)} nm)`}</span></h3>`;
      const row = (name, date, line) => `<li><b>${esc(name)}${date ? ` <span class="td-date">${esc(date)}</span>` : ''}</b><span>${esc(line)}</span></li>`;
      if (periods.length) {
        const lines = periods.map((p) => row(p.name, p.date && dayLabel(p.date).slice(5), periodLine(parsePeriod(p.text))));
        h += `<ul class="td-periods">${lines.slice(0, FIRST).join('')}</ul>`;
        if (lines.length > FIRST) more += `<ul class="td-periods">${lines.slice(FIRST).join('')}</ul>`;
        more += sub('text', 'Full forecast text', periods.map((p) => `<p class="small"><b>${esc(p.name)}:</b> ${esc(p.text)}</p>`).join('') + `<p class="small muted">Word for word from NWS, zone ${esc(zone.id)}.</p>`);
      } else h += '<p class="warn">Every day in the saved NWS forecast is over. Get a fresh one when you have a signal.</p>';
      const age = `${sourceLine(issued)} ${ageLine(issued, online)}`.trim();
      h += `<p class="small ${fcAgeH > FORECAST_OLD_H ? 'warn' : 'muted'}">${esc(age)}${fcAgeH > FORECAST_OLD_H ? ' This is old: check again when you have a signal.' : ''}</p>`;
      // the days after NWS forecasters stop: NOAA's own model, kept apart and folded
      const later = outlookDays(outlook, zone.id, periods.at(-1)?.date);
      if (later.length) {
        let m = '<p class="small warn">NWS forecasters stop at about 5 days. These days come straight from NOAA\'s wave model with no forecaster checking them. Use them to spot a likely good stretch, then wait for the NWS forecast. They change a lot from day to day, and the model often reads lower than NWS.</p>';
        m += '<ul class="td-periods td-model">' + later.map((x) => row(dayLabel(x.d), '', outlookLine(x))).join('') + '</ul>';
        m += `<p class="small muted">6 am to 6 pm each day, at one spot in this zone.${outlook.zones[zone.id].wind_only ? ' Wind only: the model can\'t see seas in sheltered water.' : ''} NOAA GFS-Wave, run ${esc(new Date(outlook.cycle).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' }))}.</p>`;
        more += sub('model', `More days, to ${esc(dayLabel(later.at(-1).d))} (computer model)`, m);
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
    const moonLine = `${mp.name}, ${Math.round(mp.lit * 100)}% lit. Next ${next[0]} moon ${next[1].toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}.`;
    more += `<p><b>Moon:</b> ${esc(moonLine)}</p>`;
    const st = sstTime(manifest);
    if (st) {
      const hrs = (Date.now() - Date.parse(st)) / 3600e3;
      rows.push(['Water temp', `Newest satellite reading ${hrs < 48 ? `${Math.round(hrs)} h` : `${Math.round(hrs / 24)} days`} old.`]);
    } else rows.push(['Water temp', online ? 'No satellite reading yet.' : `No satellite reading saved. ${NO_SIGNAL}`]);
    h += `<dl class="kv td-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
    if (openTides) h += '<button type="button" class="td-fold" data-act="tides">▸ Tide table and solunar times</button>';
    // adjust
    more += sub('adjust', 'Set the go numbers for your boat', `<p class="small">Go at seas ${L.goSeas} ft or less and wind ${L.goWind} kt or less. Stay in at ${L.staySeas} ft, ${L.stayWind} kt or any small craft advisory.</p><div class="td-adjust">
        <div class="onw-step" role="group" aria-label="Go if seas at most"><span>Seas up to</span>
          <button type="button" class="onw-stepbtn" data-act="seas-" aria-label="Less">−</button><output>${L.goSeas} ft</output>
          <button type="button" class="onw-stepbtn" data-act="seas+" aria-label="More">+</button></div>
        <div class="onw-step" role="group" aria-label="Go if wind at most"><span>Wind up to</span>
          <button type="button" class="onw-stepbtn" data-act="wind-" aria-label="Less">−</button><output>${L.goWind} kt</output>
          <button type="button" class="onw-stepbtn" data-act="wind+" aria-label="More">+</button></div>
        <button type="button" class="td-reset" data-act="reset">Back to ${DEFAULT_LIMITS.goSeas} ft / ${DEFAULT_LIMITS.goWind} kt</button></div>`);
    more += '<p class="small muted">Forecast and alerts: NOAA National Weather Service. Buoys: NOAA NDBC. Tides: NOAA CO-OPS.</p>';
    h += `<p class="small"><a href="https://www.weather.gov/marine/" target="_blank" rel="noopener">Full NWS marine forecast</a>${online ? '' : ` <span class="muted">(${esc(NO_SIGNAL)})</span>`}</p>`;
    h += `<details class="more" data-td-fold="all"${folds.has('all') ? ' open' : ''}><summary>See more</summary><div class="more-body">${more}</div></details>`;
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
    else if (act === 'map' || act === 'port') { atMap = act === 'map'; render(); }
    else if (act === 'seas-') setLimit('goSeas', -1);
    else if (act === 'seas+') setLimit('goSeas', 1);
    else if (act === 'wind-') setLimit('goWind', -5);
    else if (act === 'wind+') setLimit('goWind', 5);
    else if (act === 'reset') { try { localStorage.removeItem(LIMITS_KEY); } catch { /* ignore */ } render(); }
  });
  sheet.addEventListener('toggle', (e) => {
    const id = e.target.dataset?.tdFold;
    if (id) { if (e.target.open) folds.add(id); else folds.delete(id); }
  }, true);
  map.on('moveend', () => { if (!sheet.hidden) render(); });
  window.addEventListener('online', () => { if (!sheet.hidden) render(); });
  window.addEventListener('offline', () => { if (!sheet.hidden) render(); });

  document.addEventListener('inletchange', () => { atMap = false; if (!sheet.hidden) render(); });

  function open() {
    atMap = false;
    sheet.innerHTML = '<p class="muted">Loading today…</p>';
    sheet.hidden = false;
    markSeen();
    render().catch((e) => { console.warn('today card', e); sheet.innerHTML = `<button class="close-btn" data-act="close" aria-label="Close">✕</button><p class="warn">Could not build the weather card.</p>`; });
  }
  function close() { sheet.hidden = true; }

  // ---- once a day: the call and its reason in one line at the bottom of the map; a tap opens the rest ----
  const bar = document.createElement('div');
  bar.className = 'vw-toast td-bar';
  bar.hidden = true;
  bar.setAttribute('role', 'status');
  document.body.appendChild(bar);
  const today = () => new Date().toLocaleDateString('en-CA');
  function markSeen() {
    bar.hidden = true;
    try { localStorage.setItem(SEEN_KEY, today()); } catch { /* storage blocked */ }
  }
  bar.addEventListener('click', (e) => { if (e.target.closest('.td-bar-x')) markSeen(); else open(); });
  async function dailyBar() {
    try { if (localStorage.getItem(SEEN_KEY) === today()) return; } catch { return; }
    const { call, useMe, port, issued } = await here().catch(() => ({}));
    if (!sheet.hidden) return;
    const c = call?.level ? call : { level: 'none', label: 'No forecast yet', reason: 'Check the NWS marine forecast before you go.' };
    bar.className = `vw-toast td-bar td-${c.level}`;
    // "Not for navigation" is here because the "I agree" note shows only once: this bar is what you see each day
    bar.innerHTML = `<button type="button" class="td-bar-open"><b>${esc(c.label)}</b><span>${esc(c.reason)}${call?.level ? ` <small>${useMe ? 'Where you are.' : port ? `At ${esc(shortInlet(port))}.` : 'At the middle of the map.'} ${esc(sourceLine(issued))}</small>` : ''}</span><small class="td-bar-nav">Fishing aid only. Not for navigation.</small></button><button type="button" class="td-bar-x" aria-label="Close">✕</button>`;
    bar.hidden = false;
  }
  // warm the offline copy
  load('forecast_latest.json');
  load('outlook_latest.json');

  return { open, close, dailyBar, get isOpen() { return !sheet.hidden; }, buoyNow };
}

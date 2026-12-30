// Weather and tides (Plan > Weather and tides; once a day a one-line bar on the map opens it): NWS marine forecast for the zone at the
// map center, the nearest buoy now, next tides, moon, how old the water temp is, and a rough small-boat call
// ("Go", "Think twice", "Stay in") with the reason. The call is a rough guide, not a safety decision.
//
// Offline: the service worker keeps the last forecast_latest.json, outlook_latest.json, wind_latest.json and tides_latest.json, so the
// card shows the cached copy with its age ("Forecast from 6 h ago, no signal"). With no cached forecast at
// all it says plainly that the forecast needs a signal.
//
// const today = initToday({ map, getManifest });  today.open(); today.dailyBar(); today.close()
import { askWest, onWest, withWest } from './west.js';
import { pickZone, parsePeriod, periodLine, alertsFor, goCall, limits, ageLine, sourceLine, sstTime, datePeriods, dayLabel, outlookDays, outlookLine, FORECAST_OLD_H, DEFAULT_LIMITS, OFFSHORE_NOTE, feet } from './forecast.js';
import { windText, tideText, distNM } from './conditions.js';
import { moonPhase, nextMoon } from './moon.js';
import { loadBoat, saveBoat, BOAT_MIN, BOAT_MAX } from './boat.js';
import { pickedInlet, shortInlet } from './inlets.js';

const SEEN_KEY = 'hotspot.today.seen';
const LIMITS_KEY = 'hotspot.today.limits.v1';
const REFETCH_MS = 20 * 60 * 1000;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NO_SIGNAL = "This needs a signal; it doesn't work offline.";

const files = {};
onWest(() => { for (const f of Object.values(files)) f.at = 0; });
async function load(name) {
  const c = files[name];
  if (c && c.data && Date.now() - c.at < REFETCH_MS) return c.data;
  try {
    const r = await fetch('data/sat/' + name);
    if (!r.ok) throw new Error(r.status);
    files[name] = { at: Date.now(), data: await withWest(name, await r.json()) };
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

const handLimits = () => { try { return JSON.parse(localStorage.getItem(LIMITS_KEY)) || {}; } catch { return {}; } };
const saveHand = (x) => { try { localStorage.setItem(LIMITS_KEY, JSON.stringify(x)); } catch { /* storage blocked */ } };
/** What the call goes by: go numbers set by hand, and the boat's length and lowest side. */
export const userLimits = () => { const { lengthFt, sideIn } = loadBoat(); return { ...handLimits(), lengthFt, sideIn }; };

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
    askWest(lon);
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
      ageH: Number.isFinite(fcAgeH) ? fcAgeH : 0, alertsKnown: !zone || fc?.alerts != null, awayNm: hit?.nm || 0 });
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
    let h = `<button class="close-btn" data-act="close" aria-label="Close">✕</button><h2>Weather and tides</h2>`;
    h += `<p class="small muted td-where">${useMe ? 'For the water where you are (GPS).' : port ? `For ${esc(shortInlet(port))}, where you leave from. <button type="button" class="dp-link" data-act="map">Use the middle of the map</button>` : `For the water at the middle of the map.${pickedInlet() ? ` <button type="button" class="dp-link" data-act="port">Use ${esc(shortInlet(pickedInlet()))}</button>` : ' Turn on GPS to use where you are.'}`}</p>`;
    h += '<p class="small"><b>Fishing aid only. Not for navigation.</b></p>'; // also on the daily bar
    // the call
    const lvl = call.level || 'none';
    h += `<div class="td-call td-${lvl}" role="status"><b>${esc(call.label)}</b><span>${esc(call.reason)}</span></div>`;
    h += '<p class="small muted td-rough">A rough small-boat guide. You\'re the captain: check the full NWS forecast and look at the water. This call is for one forecast area only. Going farther out? Plan my trip checks every stop.</p>';
    const boat = loadBoat();
    h += `<p class="small td-boat">${L.line ? `For your ${esc(boat.lengthFt)} ft boat: limit ${feet(L.line)} ft.${boat.engines === 1 ? ' One engine, so no backup to get home on.' : ''}` : 'Same numbers for every boat until you add yours.'} <button type="button" class="dp-link" data-act="boat">${L.line ? 'Change' : 'Add your boat'}</button></p>`;
    // alerts
    if (alerts.length) h += alerts.map((a) => `<p class="td-alert">⚠ <b>${esc(a.event)}</b>${a.ends ? ` until ${esc(new Date(a.ends).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}` : ''}</p>`).join('');
    else if (zone && fc?.alerts === null) h += '<p class="small muted">Marine alerts could not be checked on the last update.</p>';
    if (zone?.offshore) h += `<p class="small muted">${esc(OFFSHORE_NOTE)}</p>`;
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
    more += sub('adjust', 'Your boat', `${boatHTML(boat, L)}<div class="td-adjust">
        <p class="small">${L.line ? 'Want it stricter? Lower these.' : 'Or set the go numbers by hand.'}</p>
        <div class="onw-step" role="group" aria-label="Go if seas at most"><span>Seas up to</span>
          <button type="button" class="onw-stepbtn" data-act="seas-" aria-label="Less">−</button><output>${L.goSeas} ft</output>
          <button type="button" class="onw-stepbtn" data-act="seas+" aria-label="More">+</button></div>
        <div class="onw-step" role="group" aria-label="Go if wind at most"><span>Wind up to</span>
          <button type="button" class="onw-stepbtn" data-act="wind-" aria-label="Less">−</button><output>${L.goWind} kt</output>
          <button type="button" class="onw-stepbtn" data-act="wind+" aria-label="More">+</button></div>
        <button type="button" class="td-reset" data-act="reset">Back to ${L.line ? `your boat's numbers` : `${DEFAULT_LIMITS.goSeas} ft / ${DEFAULT_LIMITS.goWind} kt`}</button></div>`);
    more += '<p class="small muted">Forecast and alerts: NOAA National Weather Service. Buoys: NOAA NDBC. Tides: NOAA CO-OPS.</p>';
    h += `<p class="small"><a href="https://www.weather.gov/marine/" target="_blank" rel="noopener">Full NWS marine forecast</a>${online ? '' : ` <span class="muted">(${esc(NO_SIGNAL)})</span>`}</p>`;
    h += `<details class="more" data-td-fold="all"${folds.has('all') ? ' open' : ''}><summary>See more</summary><div class="more-body">${more}</div></details>`;
    const top = sheet.scrollTop, was = document.activeElement;
    if (typing() || pressed) { waiting = true; return; }
    waiting = false;
    const keep = sheet.contains(was) && (was.dataset.tdBoat ? `[data-td-boat="${was.dataset.tdBoat}"]` : was.dataset.act ? `[data-act="${was.dataset.act}"]` : '');
    sheet.innerHTML = h;
    sheet.scrollTop = top;
    if (keep) sheet.querySelector(keep)?.focus({ preventScroll: true });
  }

  let boatErr = '', waiting = false, pressed = false;
  const soon = () => setTimeout(() => { if (!sheet.hidden) render(); }, 50);
  function boatHTML(b, L) {
    const field = (k, label, ph) => `<label class="tp-field"><span>${label}</span><input type="number" inputmode="decimal" min="${BOAT_MIN[k]}" max="${BOAT_MAX[k]}" step="any" class="vw-name" data-td-boat="${k}" value="${b[k] ?? ''}" placeholder="${ph}"></label>`;
    const eng = (n, t) => `<button type="button" class="td-eng" data-act="eng${n}" aria-pressed="${b.engines === n}">${t}</button>`;
    return `<div class="tp-row">${field('lengthFt', 'Length (feet)', 'From the paperwork')}${field('sideIn', 'Lowest side above the water (inches)', 'Measure at the dock')}</div>
      <p class="small">Measure from the water up to the lowest point of the side or transom, with your usual people, fuel and gear aboard.</p>
      <div class="td-engs" role="group" aria-label="Engines"><span>Engines</span>${eng(1, 'One')}${eng(2, 'Two or more')}</div>
      ${boatErr ? `<p class="warn" role="alert">${esc(boatErr)}</p>` : ''}
      <p class="small" role="status">${L.line ? `<b>Your boat's limit: ${feet(L.line)} ft.</b> Go: seas ${L.goSeas} ft or less, wind ${L.goWind} kt or less, no steep waves. Stay in: seas at your limit (Think twice if only the odd big wave reaches it, unless the waves are steep), wind over ${L.stayWind} kt, or any small craft advisory.`
      : `${b.lengthFt || b.sideIn ? 'Both numbers are needed. ' : ''}Until then: go at seas ${L.goSeas} ft or less and wind ${L.goWind} kt or less. Stay in at ${L.staySeas} ft, ${L.stayWind} kt or any small craft advisory.`}</p>
      <p class="small muted">The limit is a Coast Guard formula: length ÷ 10 + lowest side, in feet. It was written for rough inlets on the <a href="https://www.law.cornell.edu/cfr/text/33/165.1325" target="_blank" rel="noopener">Oregon and Washington coast</a>. Using it here is our choice. We found no source that ties engines or horsepower to a safe wave height, so they don't change the call.</p>`;
  }
  sheet.addEventListener('change', (e) => {
    const k = e.target.dataset?.tdBoat;
    if (!k) return;
    const v = e.target.value.trim(), n = Number(v), what = k === 'lengthFt' ? 'Length' : 'The lowest side', unit = k === 'lengthFt' ? 'feet' : 'inches';
    e.target.defaultValue = e.target.value; // done typing: a redraw may replace the field
    boatErr = '';
    if ((v || e.target.validity.badInput) && !(n >= BOAT_MIN[k] && n <= BOAT_MAX[k])) { // a slip never switches the boat off
      const was = loadBoat()[k];
      boatErr = `${what} should be ${BOAT_MIN[k]} to ${BOAT_MAX[k]} ${unit}.${was ? ` Still using ${was}.` : ''}`;
      soon();
      return;
    }
    const had = !!limits(userLimits()).line;
    saveBoat({ [k]: v });
    // The boat's numbers take over: go numbers set before it stay only when stricter than the usual ones. They stop: a number
    // set with the boat (forBoat) stays when it is no looser than the usual one, and comes back with the boat.
    const has = !!limits(userLimits()).line, hand = handLimits();
    if (had !== has && !(has && hand.forBoat)) saveHand(Object.fromEntries(Object.entries(hand).filter(([n, x]) => (n === 'forBoat' ? !has : has ? x < DEFAULT_LIMITS[n] : x <= DEFAULT_LIMITS[n]))));
  });
  document.addEventListener('boatchange', () => { if (!sheet.hidden) soon(); });

  function setLimit(k, d) {
    const u = { ...limits(userLimits()) };
    const next = { goSeas: u.goSeas, goWind: u.goWind };
    next[k] = next[k] + d;
    if (u.line) { // only the one you changed, so the other keeps following the boat
      const { lengthFt, sideIn } = loadBoat(), most = limits({ lengthFt, sideIn }), hand = { ...handLimits(), forBoat: true, [k]: limits({ [k]: Math.max(1, next[k]) })[k] };
      if (hand[k] >= most[k]) delete hand[k];
      saveHand(hand);
    } else { const L = limits(next); saveHand({ goSeas: L.goSeas, goWind: L.goWind }); }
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
    else if (act === 'boat') {
      for (const id of ['all', 'adjust']) { folds.add(id); const f = sheet.querySelector(`[data-td-fold="${id}"]`); if (f) f.open = true; }
      sheet.querySelector('[data-td-fold="adjust"]')?.scrollIntoView({ block: 'start' });
      sheet.querySelector('[data-td-boat="lengthFt"]')?.focus({ preventScroll: true });
    } else if (act === 'eng1' || act === 'eng2') { const n = Number(act.slice(3)); saveBoat({ engines: loadBoat().engines === n ? null : n }); }
    else if (act === 'reset') { try { localStorage.removeItem(LIMITS_KEY); } catch { /* ignore */ } render(); }
  });
  sheet.addEventListener('toggle', (e) => {
    const id = e.target.dataset?.tdFold;
    if (id) { if (e.target.open) folds.add(id); else folds.delete(id); }
  }, true);
  map.on('moveend', () => { if (!sheet.hidden) render(); });
  // a redraw waits for a half-typed number and for a finger or mouse button that is still down
  const typing = () => { const el = document.activeElement; return sheet.contains(el) && el.dataset.tdBoat && (el.value !== el.defaultValue || el.validity.badInput); };
  document.addEventListener('pointerdown', (e) => { pressed = sheet.contains(e.target); }, true);
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { pressed = false; if (waiting) soon(); }, true);
  sheet.addEventListener('focusout', () => { if (waiting) soon(); });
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

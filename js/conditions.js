// Notes for the tap cards: nearest buoy wind and seas, tide stage, moon, and a few per-fish hints.
// Display only: nothing here changes a hot spot score.
//
// Data (written by the GitHub Actions job, scheduled hourly, cached by the service worker so the
// last copy works offline):
//   data/sat/wind_latest.json   tools/fetch_wind.py   (NOAA NDBC buoys and C-MAN stations)
//   data/sat/tides_latest.json  tools/fetch_tides.py  (NOAA CO-OPS high/low predictions, ~15 days)
import { lunarNoteText } from './moon.js';
import { floridaZone } from './solunar.js';
import { onWest, withWest } from './west.js';

const NM_PER_DEG = 60;
export const WIND_MAX_NM = 60;     // nearest buoy must be this close
export const WIND_MAX_AGE_H = 6;   // older readings are hidden
export const TIDE_MAX_NM = 25;     // nearest tide station must be this close
const REFETCH_MS = 20 * 60 * 1000;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function distNM(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(h))) * (180 / Math.PI) * NM_PER_DEG;
}

function nearest(list, lat, lon, maxNM, ok = () => true) {
  let best = null, bd = Infinity;
  for (const s of list || []) {
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon) || !ok(s)) continue;
    const d = distNM(lat, lon, s.lat, s.lon);
    if (d < bd) { bd = d; best = s; }
  }
  return best && bd <= maxNM ? { station: best, nm: bd } : null;
}

// ---- loading (one shared copy, refreshed every ~20 min while the app is open) ----
const cache = {};
let base = 'data/';
onWest(() => { for (const c of Object.values(cache)) c.at = 0; });
async function load(name) {
  const c = cache[name];
  if (c && Date.now() - c.at < REFETCH_MS) return c.data;
  try {
    const r = await fetch(base + 'sat/' + name);
    if (!r.ok) throw new Error(r.status);
    cache[name] = { at: Date.now(), data: await withWest(name, await r.json()) };
  } catch {
    if (!c) cache[name] = { at: Date.now() - REFETCH_MS + 60000, data: null }; // retry in a minute
    else c.at = Date.now() - REFETCH_MS + 60000;
  }
  return cache[name].data;
}
/** Fetch both files once at start-up so they are cached for offline use. */
export function preloadConditions(dataBase = 'data/') {
  base = dataBase;
  load('wind_latest.json');
  load('tides_latest.json');
}

// ---- wind and seas ----
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = (deg) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

export function fmtAge(h) {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min ago`;
  return `${Math.round(h)} h ago`;
}

/**
 * Wind/sea line text from wind_latest.json for a spot, or '' if no fresh station is near.
 * Uses the nearest station with any reading under WIND_MAX_AGE_H; wind and seas each shown
 * only if that part is fresh. Waves-only buoys still give seas; if the nearest has only one
 * part, the nearest station with the other part (also within range) fills it in.
 */
export function windText(data, lat, lon, now = Date.now()) {
  if (!data?.stations?.length) return '';
  const ageH = (t) => (t ? (now - Date.parse(t)) / 3600000 : Infinity);
  const fresh = (t) => ageH(t) <= WIND_MAX_AGE_H && ageH(t) > -1;
  const w = nearest(data.stations, lat, lon, WIND_MAX_NM, (s) => s.wspd_kt != null && fresh(s.t));
  const v = nearest(data.stations, lat, lon, WIND_MAX_NM, (s) => s.wvht_ft != null && fresh(s.t_wave));
  if (!w && !v) return '';
  const parts = [];
  if (w) {
    const s = w.station;
    const kt = Math.round(s.wspd_kt);
    let txt = kt < 1 ? 'wind calm' : `wind ${s.wdir != null ? compass(s.wdir) + ' ' : ''}${kt} kt`;
    if (s.gst_kt != null && Math.round(s.gst_kt) >= kt + 5) txt += `, gusts ${Math.round(s.gst_kt)}`;
    parts.push(txt);
  }
  if (v) {
    const ft = v.station.wvht_ft;
    parts.push(`seas ${ft < 0.5 ? 'under 1' : ft < 2 ? ft.toFixed(1).replace(/\.0$/, '') : Math.round(ft)} ft`);
  }
  const label = (s) => `${s.name}, ${s.id}`;
  const first = w || v;
  const firstT = w ? w.station.t : v.station.t_wave;
  const head = `Nearest buoy (${label(first.station)}), ${fmtAge(ageH(firstT))}`;
  if (w && v && w.station.id !== v.station.id) {
    // two stations: say where the seas come from
    parts[1] += ` (${label(v.station)}, ${fmtAge(ageH(v.station.t_wave))})`;
  }
  return `${head}: ${parts.join(', ')}.`;
}

// ---- buoy water temperature (a real thermometer, to check the satellite map against) ----
export const WTMP_MAX_NM = 30;     // nearest water-temp buoy must be this close
export const WTMP_DIFF_F = 2;      // map vs buoy gap worth a warning

/**
 * Nearest fresh buoy water temperature and how the map compares, or null.
 * mapAt(lon, lat): the satellite temp anywhere (°F) or null. The two are compared at the buoy, not at the tap: 30 miles
 * apart the water really can differ by 10 °F. Returns { text, warn } (plain text).
 */
export const WTMP_CLOSE_NM = 10;   // closer than this, compare even in shallow water
export const WTMP_OPEN_FT = 40;    // deeper than this counts as open water like the buoy's

export function buoyTempText(data, lat, lon, mapAt = null, now = Date.now(), depthFt = null) {
  if (!data?.stations?.length) return null;
  const ageH = (t) => (t ? (now - Date.parse(t)) / 3600000 : Infinity);
  const n = nearest(data.stations, lat, lon, WTMP_MAX_NM,
    (s) => s.wtmp_f != null && ageH(s.t_wtmp) <= WIND_MAX_AGE_H && ageH(s.t_wtmp) > -1);
  if (!n) return null;
  const s = n.station;
  const text = `Buoy ${s.name} (${s.id}, ${Math.round(n.nm)} nm away): ${s.wtmp_f.toFixed(1)} °F, ${fmtAge(ageH(s.t_wtmp))}.`;
  let warn = '';
  // Bays and rivers run colder than the ocean in winter: only compare in open water or right by the buoy
  const comparable = n.nm <= WTMP_CLOSE_NM || (depthFt != null && depthFt >= WTMP_OPEN_FT);
  const mapF = comparable ? mapAt?.(s.lon, s.lat) : null;
  if (Number.isFinite(mapF)) {
    const d = mapF - s.wtmp_f;
    if (Math.abs(d) >= WTMP_DIFF_F) {
      warn = `At that buoy, the satellite map reads ${Math.round(Math.abs(d))} °F ${d > 0 ? 'warmer' : 'colder'} than the buoy itself. `
        + 'Clouds can hide newer water for days, and readings near shore are less exact; trust your temp gauge.';
    }
  }
  return { text, warn };
}

/** Buoy water temp lines for the tap card, as HTML ('' if no fresh buoy near). */
export async function buoyTempHTML(lon, lat, mapAt, depthFt = null) {
  const r = buoyTempText(await load('wind_latest.json'), lat, lon, mapAt, Date.now(), depthFt);
  if (!r) return '';
  return `<p class="hs-small hs-wx">🌡 ${esc(r.text)}</p>${r.warn ? `<p class="hs-small sst-warn">${esc(r.warn)}</p>` : ''}`;
}

// ---- tides ----
/** Stage at a time from a station's events: { rising, nextHigh, nextLow } (Dates) or null. */
export function tideStage(baseMin, events, now = Date.now()) {
  if (!events?.length) return null;
  const nowMin = now / 60000 - baseMin;
  let i = events.findIndex((e) => e[0] > nowMin);
  if (i <= 0) return null; // before the first event or after the last one: no stage
  const prev = events[i - 1];
  const nextH = events.slice(i).find((e) => e[2] === 1);
  const nextL = events.slice(i).find((e) => e[2] === 0);
  const at = (e) => (e ? new Date((baseMin + e[0]) * 60000) : null);
  return { rising: prev[2] === 0, nextHigh: at(nextH), nextLow: at(nextL), prevHeight: prev[1] };
}

/** In the time of the tide station, not of the tablet. */
function fmtTime(d, now, timeZone) {
  const day = (v) => new Date(v).toLocaleDateString('en-CA', { timeZone });
  const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone });
  if (day(d) === day(now)) return t;
  if (day(d) === day(+now + 86400000)) return `${t} tomorrow`;
  return `${d.toLocaleDateString(undefined, { weekday: 'short', timeZone })} ${t}`;
}

/** Tide line text for a spot from tides_latest.json, or '' if no station is near / no data for now. */
export function tideText(data, lat, lon, now = Date.now()) {
  if (!data?.stations?.length || !Number.isFinite(data.base)) return '';
  const n = nearest(data.stations, lat, lon, TIDE_MAX_NM, (s) => tideStage(data.base, s.e, now));
  if (!n) return '';
  const st = tideStage(data.base, n.station.e, now);
  const next = [st.nextHigh && ['high', st.nextHigh], st.nextLow && ['low', st.nextLow]].filter(Boolean).sort((a, b) => a[1] - b[1]);
  const tz = floridaZone(n.station.lat, n.station.lon), clock = (z) => new Date(now).toLocaleTimeString('en-US', { timeZone: z, hour: 'numeric' });
  const zone = clock(tz) === clock() ? '' : tz === 'America/Chicago' ? ' (Central time)' : ' (Eastern time)'; // only when the tablet is on another clock
  const name = String(n.station.name).replace(/\s*\(([^)]*)\)/g, ' $1').trim(); // Mayport (Bar Pilots Dock) -> Mayport Bar Pilots Dock
  return `Tide (${name}): ${st.rising ? 'rising' : 'falling'}${next.map(([k, d]) => `, ${k} ${fmtTime(d, now, tz)}`).join('')}${next.length ? zone : ''}.`;
}

// ---- per-fish notes ----
export const WIND_NOTES = {
  yellowfin_tuna: 'Calm days fish best for yellowfin (Gulf longline study, Teo & Block 2010).',
  sailfish: 'Sailfish often bite best on the north wind after a cold front.',
};

/** Extra lines for one fish on the offshore card (moon, wind), as HTML ('' if none). */
export function speciesNotesHTML(id, month, now = new Date()) {
  const lines = [lunarNoteText(id, month, now), WIND_NOTES[id]].filter(Boolean);
  return lines.map((t) => `<p class="hs-small">${esc(t)}</p>`).join('');
}

/** Once-per-card wind and seas line for the offshore/coastal card, as HTML ('' if none). */
export async function windHTML(lon, lat) {
  const t = windText(await load('wind_latest.json'), lat, lon);
  return t ? `<p class="hs-small hs-wx">${esc(t)} Check the marine forecast before you go.</p>` : '';
}

/** Tide lines for the inshore card, as HTML ('' if no station near or no data). */
export async function tideHTML(lon, lat) {
  const t = tideText(await load('tides_latest.json'), lat, lon);
  if (!t) return '';
  return `<p class="hs-small hs-wx">${esc(t.replace(/\.$/, ''))} (predicted).</p>`;
}

/** Wind, seas and tide at a spot right now, for the catch log: { wind, tide, tide_stage } (null when unknown). */
export async function conditionsFor(lon, lat, now = Date.now()) {
  const [w, t] = await Promise.all([load('wind_latest.json'), load('tides_latest.json')]);
  let stage = null;
  if (t?.stations?.length && Number.isFinite(t.base)) {
    const n = nearest(t.stations, lat, lon, TIDE_MAX_NM, (s) => tideStage(t.base, s.e, now));
    if (n) stage = tideStage(t.base, n.station.e, now).rising ? 'rising' : 'falling';
  }
  return { wind: windText(w, lat, lon, now) || null, tide: tideText(t, lat, lon, now) || null, tide_stage: stage };
}

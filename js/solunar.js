// Moon and sun times worked out on the device (no data, no network), solunar feeding periods, and tide heights
// between NOAA's highs and lows. Pure functions (no DOM), so dev/tides-check.mjs can test them in Node.
//
// Moon position: the short series from Montenbruck & Pfleger, "Astronomy on the Personal Computer" (about 5
// arc minutes), which puts moonrise, moonset and moon overhead within a minute or two.
// Solunar periods (John Alden Knight, 1926): majors are 2 h centered on the moon straight overhead and straight
// underfoot, minors 1 h centered on moonrise and moonset. An old rule of thumb, not proven: docs/TIDES.md.
import { sunElevation } from './sun.js';

const RAD = Math.PI / 180, MIN = 60000, DAY = 86400000;
const TAU = 2 * Math.PI;
const frac = (x) => x - Math.floor(x);
const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

export const SYNODIC_DAYS = 29.530588853;
export const MAJOR_MIN = 120, MINOR_MIN = 60;

/** Moon ecliptic longitude and latitude, degrees. */
function moonEcliptic(ms) {
  const T = (ms / DAY - 10957.5) / 36525;
  const L0 = frac(0.606433 + 1336.855225 * T);
  const l = TAU * frac(0.374897 + 1325.552410 * T);   // moon's mean anomaly
  const ls = TAU * frac(0.993133 + 99.997361 * T);    // sun's mean anomaly
  const D = TAU * frac(0.827361 + 1236.853086 * T);   // moon minus sun
  const F = TAU * frac(0.259086 + 1342.227825 * T);   // distance from the node
  const { sin } = Math;
  const dL = 22640 * sin(l) - 4586 * sin(l - 2 * D) + 2370 * sin(2 * D) + 769 * sin(2 * l) - 668 * sin(ls) - 412 * sin(2 * F)
    - 212 * sin(2 * l - 2 * D) - 206 * sin(l + ls - 2 * D) + 192 * sin(l + 2 * D) - 165 * sin(ls - 2 * D) - 125 * sin(D)
    - 110 * sin(l + ls) + 148 * sin(l - ls) - 55 * sin(2 * F - 2 * D);
  const S = F + (dL + 412 * sin(2 * F) + 541 * sin(ls)) / 206265;
  const h = F - 2 * D;
  const N = -526 * sin(h) + 44 * sin(l + h) - 31 * sin(-l + h) - 23 * sin(ls + h) + 11 * sin(-ls + h) - 25 * sin(-2 * l + F) + 21 * sin(-l + F);
  return { lon: 360 * frac(L0 + dL / 1296000), lat: (18520 * sin(S) + N) / 3600 };
}

function sunLongitude(ms) {
  const d = ms / DAY - 10957.5, g = (357.529 + 0.98560028 * d) * RAD;
  return 280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g);
}

/** How far the moon is ahead of the sun, 0..360 degrees: 0 new, 90 first quarter, 180 full, 270 last quarter. */
export function moonElongation(ms) {
  return (((moonEcliptic(ms).lon - sunLongitude(ms)) % 360) + 360) % 360;
}

/** Moon elevation (degrees, seen from the earth's center) and hour angle (degrees, 0 overhead, 180 underfoot). */
export function moonAt(ms, lat, lon) {
  const { lon: el, lat: eb } = moonEcliptic(ms);
  const d = ms / DAY - 10957.5, e = (23.439 - 0.00000036 * d) * RAD, L = el * RAD, B = eb * RAD, la = lat * RAD;
  const { sin, cos } = Math;
  const ra = Math.atan2(sin(L) * cos(e) - Math.tan(B) * sin(e), cos(L));
  const dec = Math.asin(sin(B) * cos(e) + cos(B) * sin(e) * sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = wrap180(gmst * 15 + lon - ra / RAD);
  return { ha, elevation: Math.asin(sin(la) * sin(dec) + cos(la) * cos(dec) * cos(ha * RAD)) / RAD };
}

// Rise and set: the moon's top edge on the horizon. Parallax (about 0.95) minus refraction (0.57) and half its width (0.26).
const MOON_HORIZON = 0.125, SUN_HORIZON = -0.833;

/** Times where f crosses zero between t0 and t1: [{ t, up }]. Jumps (hour angle wrapping round) are skipped. */
function crossings(f, t0, t1, step = 10 * MIN) {
  const out = [];
  let a = t0, fa = f(a);
  while (a < t1) {
    const b = Math.min(a + step, t1), fb = f(b);
    if ((fa < 0) !== (fb < 0) && Math.abs(fa - fb) < 90) {
      let lo = a, hi = b;
      while (hi - lo > 1000) { const m = (lo + hi) / 2; if ((f(m) < 0) === (fa < 0)) lo = m; else hi = m; }
      out.push({ t: (lo + hi) / 2, up: fb > fa });
    }
    a = b; fa = fb;
  }
  return out;
}

/** Sun and moon events from t0 to t1 (ms) at a place, in time order: [{ t, kind }]. */
export function skyEvents(t0, t1, lat, lon) {
  const sun = crossings((t) => sunElevation(new Date(t), lat, lon) - SUN_HORIZON, t0, t1).map((c) => ({ t: c.t, kind: c.up ? 'sunrise' : 'sunset' }));
  const rise = crossings((t) => moonAt(t, lat, lon).elevation - MOON_HORIZON, t0, t1).map((c) => ({ t: c.t, kind: c.up ? 'moonrise' : 'moonset' }));
  const over = crossings((t) => moonAt(t, lat, lon).ha, t0, t1).map((c) => ({ t: c.t, kind: 'overhead' }));
  const under = crossings((t) => wrap180(moonAt(t, lat, lon).ha - 180), t0, t1).map((c) => ({ t: c.t, kind: 'underfoot' }));
  return [...sun, ...rise, ...over, ...under].sort((a, b) => a.t - b.t);
}

const PERIOD = { overhead: ['major', MAJOR_MIN], underfoot: ['major', MAJOR_MIN], moonrise: ['minor', MINOR_MIN], moonset: ['minor', MINOR_MIN] };

/** Solunar periods from skyEvents(): [{ type: 'major'|'minor', why, t, start, end, sun: 'sunrise'|'sunset'|null }]. */
export function solunarPeriods(events) {
  const suns = events.filter((e) => e.kind === 'sunrise' || e.kind === 'sunset');
  return events.filter((e) => PERIOD[e.kind]).map((e) => {
    const [type, len] = PERIOD[e.kind], start = e.t - (len / 2) * MIN, end = e.t + (len / 2) * MIN;
    return { type, why: e.kind, t: e.t, start, end, sun: suns.find((s) => s.t >= start && s.t <= end)?.kind || null };
  });
}

/** What solunar tables say about the day: 'strong' within 2 days of a new or full moon, 'weak' within 2 of a quarter. */
export function solunarStrength(ms) {
  const e = moonElongation(ms) % 180, perDay = 360 / SYNODIC_DAYS;
  if (Math.min(e, 180 - e) <= 2 * perDay) return 'strong';
  return Math.abs(e - 90) <= 2 * perDay ? 'weak' : 'medium';
}

// ---- tides ----
/**
 * Water height (ft above MLLW) at a time from a station's highs and lows [[minutes after base, ft, 1 high / 0 low], ...],
 * or null outside them. A smooth curve between the two turns: close on most coasts, rough where the tide is lopsided.
 */
export function tideHeight(baseMin, events, ms) {
  const m = ms / MIN - baseMin, i = (events || []).findIndex((e) => e[0] > m);
  if (i <= 0) return null;
  const [a, b] = [events[i - 1], events[i]];
  return a[1] + ((b[1] - a[1]) * (1 - Math.cos((Math.PI * (m - a[0])) / (b[0] - a[0])))) / 2;
}

/** Highs and lows from t0 up to t1: [{ t, ft, high }]. */
export function tidesBetween(baseMin, events, t0, t1) {
  return (events || []).map((e) => ({ t: (baseMin + e[0]) * MIN, ft: e[1], high: e[2] === 1 })).filter((e) => e.t >= t0 && e.t < t1);
}

// ---- clock ----
/** Florida west of the Apalachicola River is on Central time, except the south end of Gulf County (Port St. Joe). */
export function floridaZone(lat, lon) {
  // Mexico Beach and Sneads are Central; Port St. Joe and Chattahoochee, just east of them, are Eastern
  return lon < -85.45 || (lon < -85.4 && lat > 29.93) || (lon < -85.02 && lat > 29.95) || (lon < -84.88 && lat > 30.6 && lat < 30.76) ? 'America/Chicago' : 'America/New_York';
}

function clockOffset(ms, tz) { // ms the clock in tz is ahead of UTC
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(ms).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** Midnight to midnight in a time zone, `add` days after the day `now` falls on there: { start, end } in ms. */
export function dayBounds(now, tz, add = 0) {
  const local = new Date(now + clockOffset(now, tz));
  const mid = (n) => {
    const utc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + n);
    return utc - clockOffset(utc - clockOffset(utc, tz), tz); // second look, for days the clocks change
  };
  return { start: mid(add), end: mid(add + 1) };
}

// NWS marine forecast for the Today card: pick the zone at the map center, read wind, gusts, seas and
// period out of the forecast text, and make a rough small-boat call ("Go", "Think twice", "Stay in").
// Pure functions only (no DOM), so dev/onwater-check.mjs can test them in Node.
//
// Data: data/sat/forecast_latest.json, written every 2 h by tools/fetch_forecast.py from api.weather.gov
// (zone forecasts + active marine alerts; past 60 nm the National Hurricane Center's offshore text). The service worker keeps the last copy for offline use.

const NM_PER_DEG = 60;
export const ZONE_MAX_NM = 80;          // nearest zone point must be this close when the map center is in no zone
export const BORROW_NM = 10;            // farther than this outside every forecast area: never a "Go" on a neighbor's forecast
export const FORECAST_OLD_H = 12;       // older than this: say so loudly
export const DEFAULT_LIMITS = { goSeas: 3, goWind: 15 }; // small-boat defaults (owner approved)
export const STAY_SEAS = 6, STAY_WIND = 25;

// With your boat's length and lowest side saved (js/boat.js), the call uses these instead. Sources, and which parts
// are our own judgment: docs/ON-THE-WATER.md, "The call for your boat".
/** The Coast Guard's own number for a boat, in feet: length / 10 + lowest side above the water (33 CFR 165.1325). */
export const boatLine = (lengthFt, sideIn) => lengthFt / 10 + sideIn / 12;
const BOAT_GO = [{ under: 25, seas: 3, stayWind: 20 }, { under: 30, seas: 4, stayWind: 25 }, { under: Infinity, seas: 5, stayWind: 25 }];

/** Said wherever an offshore zone's forecast is used: NWS alerts gave nothing for those zones when we looked (Dec 29 2026). */
export const OFFSHORE_NOTE = 'Past 60 nm, NWS alerts may not reach this app. Gale and storm warnings there are in the forecast text.';

// Alerts that mean "stay in" for a small boat; any other marine alert means "think twice".
const STAY_EVENTS = /small craft advisory|gale|storm warning|hurricane|tropical storm|special marine warning|hazardous seas|high wind|waterspout/i;

function distNM(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(h))) * (180 / Math.PI) * NM_PER_DEG;
}

export function inRing(lon, lat, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[j];
    if ((y1 > lat) !== (y2 > lat) && lon < x1 + ((lat - y1) * (x2 - x1)) / (y2 - y1)) c = !c;
  }
  return c;
}

/** Distance from a point to a zone: to its outline when it has one, else to its point. */
function zoneNM(z, lat, lon) {
  const k = Math.cos(lat * Math.PI / 180);
  let best = Infinity;
  for (const r of z.rings || []) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const ax = (r[j][0] - lon) * k, ay = r[j][1] - lat, dx = (r[i][0] - r[j][0]) * k, dy = r[i][1] - r[j][1];
    const f = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + f * dx, ay + f * dy) * NM_PER_DEG);
  }
  if (best < Infinity) return best;
  return Number.isFinite(z.lat) && Number.isFinite(z.lon) ? distNM(lat, lon, z.lat, z.lon) : Infinity;
}

/** The zone at (lat, lon): the one whose outline holds the point, else the nearest one within ZONE_MAX_NM. */
export function pickZone(data, lat, lon) {
  const zones = data?.zones || [];
  const inside = zones.filter((z) => (z.rings || []).some((r) => inRing(lon, lat, r)));
  if (inside.length) {
    // smallest first (a bay inside a bigger outline wins)
    const area = (z) => z.rings.reduce((s, r) => s + Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)), 0);
    inside.sort((a, b) => area(a) - area(b));
    return { zone: inside[0], nm: 0, inside: true };
  }
  let best = null, bd = Infinity;
  for (const z of zones) {
    const d = zoneNM(z, lat, lon);
    if (d < bd) { bd = d; best = z; }
  }
  return best && bd <= ZONE_MAX_NM ? { zone: best, nm: bd, inside: false } : null;
}

const num = (s) => Number(s);
// "10 to 15 kt", "around 10 kt", "less than 5 kt", "5 kt or less", "10 kt"
const KT = '(?:kts?|knots?)\\b';
const SPEED = new RegExp(`(\\d+)\\s*(?:to\\s*(\\d+)\\s*)?${KT}|less than\\s*(\\d+)\\s*${KT}`, 'gi');

/**
 * Read one NWS marine period text into numbers.
 * -> { dir, windLo, windHi, gust, seasLo, seasHi, seasOcc, periodS, steep, bay, sca, caution, storms, fog, text }
 * Highs are the most the text says in the period (an "increasing to 20 to 25 kt" counts).
 */
export function parsePeriod(text) {
  const t = String(text || '').replace(/\s+/g, ' ').replace(/\btstms?\b/gi, 'thunderstorms'); // offshore forecasts shorten it
  const out = { dir: null, windLo: null, windHi: null, gust: null, seasLo: null, seasHi: null, seasOcc: null, periodS: null, steep: null, bay: null, sca: false, caution: false, storms: null, fog: null, text: t };
  out.sca = /small craft advisory/i.test(t);
  out.gale = /gale warning|storm warning|hurricane (force wind )?warning|tropical storm warning/i.test(t);
  out.caution = /exercise caution/i.test(t);
  // gusts first, then take them out so they don't count as wind
  const GUST = /gusts? (?:up )?to (?:around |near )?(\d+)\s*(?:kts?|knots?)\b/gi;
  const g = [...t.matchAll(GUST)].map((m) => num(m[1]));
  if (g.length) out.gust = Math.max(...g);
  const noGust = t.replace(GUST, '');
  // wind: every speed in a sentence that talks about winds or gives knots (Key West: "South near 15 knots, becoming ...")
  const windTxt = noGust.split(/(?<=\.)\s/).filter((s) => /wind|\d\s*(?:kts?|knots?)\b/i.test(s)).join(' ');
  const d = windTxt.match(/\b(N|NE|E|SE|S|SW|W|NW|NNE|ENE|ESE|SSE|SSW|WSW|WNW|NNW|Variable|North(?:east|west)?|South(?:east|west)?|East|West)\b\s+winds?/i)
    || windTxt.match(/\b(North(?:east|west)?|South(?:east|west)?|East|West|N|NE|E|SE|S|SW|W|NW)\b/);
  const ABBR = { north: 'N', northeast: 'NE', east: 'E', southeast: 'SE', south: 'S', southwest: 'SW', west: 'W', northwest: 'NW' };
  if (d) out.dir = ABBR[d[1].toLowerCase()] || (d[1].length <= 3 ? d[1].toUpperCase() : d[1]);
  const lows = [], highs = [];
  for (const m of windTxt.matchAll(SPEED)) {
    if (m[3]) { lows.push(0); highs.push(num(m[3])); continue; }
    lows.push(num(m[1])); highs.push(num(m[2] ?? m[1]));
  }
  if (highs.length) { out.windLo = Math.min(...lows); out.windHi = Math.max(...highs); }
  else if (/winds? (?:light|calm)|light winds/i.test(windTxt)) { out.windLo = 0; out.windHi = 5; }
  // seas: every number of feet outside the wave detail, so no wording hides the high one: "Seas 4 to 6 ft",
  // "Seas 2 to 3 feet. In the Gulf Stream, 5 to 8 feet.",
  // "Seas 2 ft or less", "3 to 5 ft, building to 6 to 8 ft", "2 to 3 feet, then 5 to 7 feet after midnight",
  // "2 to 3 ft, except 4 to 6 ft in the Gulf Stream". "Occasionally to 10 ft" is the odd big one (seasOcc).
  for (const s of noGust.split(/(?<=\.)\s/)) {
    if (/wave detail|visibilit/i.test(s)) continue;
    for (const m of s.matchAll(/(occasional\w*(?:\s+[a-z]+){0,3}?\s+|less than\s+)?(\d+)\s*(?:to\s*(\d+)\s*)?(?:ft|feet|foot)\b/gi)) {
      const hi = num(m[3] ?? m[2]), word = m[1] || '';
      if (/^occ/i.test(word)) { out.seasOcc = Math.max(out.seasOcc ?? 0, hi); continue; }
      const lo = word ? 0 : num(m[2]);
      out.seasLo = out.seasLo == null ? lo : Math.min(out.seasLo, lo);
      out.seasHi = out.seasHi == null ? hi : Math.max(out.seasHi, hi);
    }
  }
  // storms and fog: 'likely' changes the call, 'maybe' is only said ("Winds and seas higher in and near thunderstorms" is neither)
  for (const s of t.split(/(?<=\.)\s/)) {
    if (/waterspout/i.test(s) || (/thunderstorm/i.test(s) && !/near thunderstorms|\bno (?:showers or )?thunderstorms/i.test(s))) {
      const sure = /severe|strong|numerous|widespread|thunderstorms? likely|waterspout/i.test(s) || !/chance|isolated|scattered|possible/i.test(s);
      out.storms = sure ? 'likely' : out.storms || 'maybe';
    }
    if (/\bdense fog\b/i.test(s) || /visibilit\w+[^.]*?\b(?:one|1|1\/[24]|3\/4|half|quarter|less than|below|under|near zero)\b/i.test(s)) out.fog = 'dense';
    else if (/\bfog\b/i.test(s)) out.fog ||= 'some';
  }
  const p = noGust.match(/dominant period (\d+) seconds/i) || noGust.match(/at (\d+) seconds/i);
  if (p) out.periodS = num(p[1]);
  // steep: a set of waves with no more seconds between them than feet of height; keeps the highest such set
  const sets = [...t.matchAll(/(\d+) (?:feet|foot|ft) at (\d+)(?: to \d+)? seconds?/gi)].map((m) => ({ ft: num(m[1]), s: num(m[2]) }));
  const range = t.match(/period (\d+)(?: to \d+)? seconds/i), one = out.periodS ?? (range ? num(range[1]) : null);
  if (!sets.length && one && out.seasHi != null) sets.push({ ft: out.seasHi, s: one });
  for (const w of sets) if (w.s <= w.ft && (!out.steep || w.ft > out.steep.ft)) out.steep = w;
  // bay waters have a word, not a seas number ("Bay waters a light to moderate chop, becoming extremely rough.", "Choppy."):
  // take the worst one, with a rough number for the call (light chop ~1 ft, choppy ~3 ft, rough 4+)
  if (out.seasHi == null) {
    const CHOP = { smooth: 0, 'light chop': 1, 'moderate chop': 2, choppy: 3, rough: 4, 'very rough': 6, 'extremely rough': 8 };
    for (const m of noGust.matchAll(/\b(smooth|light chop|choppy|moderate chop|(?:very |extremely )?rough)\b/gi)) {
      const w = m[1].toLowerCase();
      if (out.bay == null || CHOP[w] > CHOP[out.bay]) out.bay = w;
    }
    if (out.bay) out.seasHi = CHOP[out.bay];
  }
  return out;
}

/** Short angler line for a parsed period: "NE 15-20 kt, gusts 30 · Seas 4-6 ft (occ. 8) · 9 s". */
export function periodLine(p) {
  const parts = [];
  if (p.windHi != null) {
    const w = p.windLo === 0 && p.windHi <= 5 ? `${p.dir && p.dir !== 'Variable' ? p.dir + ' ' : ''}under ${p.windHi || 5} kt`
      : `${p.dir ? p.dir + ' ' : ''}${p.windLo === p.windHi ? p.windHi : `${p.windLo}-${p.windHi}`} kt`;
    parts.push(p.gust ? `${w}, gusts ${p.gust}` : w);
  }
  if (p.bay) parts.push(`bay ${p.bay}`);
  else if (p.seasHi != null) parts.push(`seas ${p.seasLo === p.seasHi ? p.seasHi : `${p.seasLo ?? 0}-${p.seasHi}`} ft${p.seasOcc ? ` (at times ${p.seasOcc})` : ''}`);
  if (p.periodS) parts.push(`${p.periodS} s apart`);
  return parts.join(' · ') || 'see the forecast text';
}

/** Alerts in effect for a zone now (alerts with no end are kept). */
export function alertsFor(data, zoneId, now = Date.now()) {
  return (data?.alerts || []).filter((a) => (a.zones || []).includes(zoneId) && !(a.ends && Date.parse(a.ends) < now));
}

/**
 * Limits with sane bounds; stay-in numbers move up if someone sets a bigger boat's go numbers.
 * With user.lengthFt and user.sideIn (both needed) they come from the boat, and line is the boat's own number in feet.
 * Go numbers set by hand can then only make it stricter.
 */
export function limits(user = {}) {
  const goSeas = Math.min(10, Math.max(1, Number(user.goSeas) || DEFAULT_LIMITS.goSeas));
  const goWind = Math.min(35, Math.max(5, Number(user.goWind) || DEFAULT_LIMITS.goWind));
  if (user.lengthFt > 0 && user.sideIn > 0) {
    const size = BOAT_GO.find((g) => user.lengthFt < g.under), line = boatLine(user.lengthFt, user.sideIn);
    return { goSeas: Math.min(size.seas, Number(feet(line)), user.goSeas ? goSeas : Infinity), goWind: Math.min(DEFAULT_LIMITS.goWind, goWind), staySeas: line, stayWind: size.stayWind, line, lengthFt: user.lengthFt };
  }
  return { goSeas, goWind, staySeas: Math.max(STAY_SEAS, goSeas + 2), stayWind: Math.max(STAY_WIND, goWind + 5) };
}

/**
 * The rough call from the first `n` forecast periods (today and tonight by default), alerts and the buoy now.
 * awayNm: how far this water is from the forecast area used, 0 when inside it.
 * buoy: { windKt, gustKt, seasFt } or null. -> { level: 'go'|'think'|'stay'|null, label, reason }
 */
export function goCall({ periods = [], alerts = [], buoy = null, user = {}, n = 2, ageH = 0, alertsKnown = true, awayNm = 0 } = {}) {
  const L = limits(user);
  const ps = periods.slice(0, n).map((x) => ({ name: x.name, ...parsePeriod(x.text) }));
  const stayAlert = alerts.find((a) => STAY_EVENTS.test(a.event || ''));
  if (stayAlert) return { level: 'stay', label: 'Stay in', reason: `${stayAlert.event} in effect.` };
  const sca = ps.find((p) => p.sca || p.gale);
  if (sca) return { level: 'stay', label: 'Stay in', reason: `${sca.gale ? 'Gale or storm warning' : 'Small craft advisory'} in the forecast (${whenOf(sca.name || 'today')}).` };
  // worst wind and seas over the periods (gusts count as wind for the stay-in line), plus the buoy now
  let wind = null, windFrom = '', seas = null, seasFrom = '', seasOdd = false, gust = null;
  for (const p of ps) {
    if (p.windHi != null && (wind == null || p.windHi > wind)) { wind = p.windHi; windFrom = whenOf(p.name); }
    if (p.gust != null && (gust == null || p.gust > gust)) gust = p.gust;
    const s = p.seasOcc == null ? p.seasHi : Math.max(p.seasOcc, p.seasHi ?? 0);
    if (s != null && (seas == null || s > seas)) { seas = s; seasFrom = whenOf(p.name); seasOdd = s > (p.seasHi ?? 0); }
  }
  if (buoy) {
    if (buoy.windKt != null && (wind == null || buoy.windKt > wind)) { wind = Math.round(buoy.windKt); windFrom = 'at the buoy now'; }
    if (buoy.gustKt != null && (gust == null || buoy.gustKt > gust)) gust = Math.round(buoy.gustKt);
    if (buoy.seasFt != null && (seas == null || buoy.seasFt > seas)) { seas = Math.round(buoy.seasFt * 10) / 10; seasFrom = 'at the buoy now'; seasOdd = false; }
  }
  const gale = ps.find((p) => /gusts? (?:up )?to (?:near )?(?:gale|storm)\b/i.test(p.text)); // gusts given as a word
  if (L.line) {
    const own = boatSeas(ps, buoy, L);
    const stay = own.stay ? [own.stay] : [];
    if (wind != null && wind > L.stayWind) stay.push(`wind to ${wind} kt ${windFrom}`);
    else if (gale) stay.push(`gusts to gale force ${whenOf(gale.name)}`);
    else if (gust != null && gust >= L.stayWind + 5) stay.push(`gusts to ${gust} kt`);
    if (stay.length) return { level: 'stay', label: 'Stay in', reason: cap(`${stay.join(' and ')}.${own.stay && own.limit ? ` ${own.limit}` : ''}`) };
    const think = own.think ? [own.think] : [];
    if (wind != null && wind > L.goWind) think.push(`wind to ${wind} kt ${windFrom}`);
    if (think.length) return { level: 'think', label: 'Think twice', reason: cap(`${think.join(' and ')}.${own.overLine ? ` ${own.limit}` : ` Go for your boat is ${L.goSeas} ft and ${L.goWind} kt or less${own.steep ? ', with no steep waves' : ''}.`}`) };
  }
  if (wind == null && seas == null) return { level: null, label: 'No call', reason: 'No forecast or buoy reading here.' };
  const seasTo = `seas ${seasOdd ? 'at times ' : ''}to ${seas} ft ${seasFrom}`; // "at times": the "occasionally to 6 feet" in the forecast
  const why = [];
  if (!L.line && seas != null && seas >= L.staySeas) why.push(seasTo);
  if (L.line) { /* done above */ } else if (wind != null && wind >= L.stayWind) why.push(`wind to ${wind} kt ${windFrom}`);
  else if (gale) why.push(`gusts to gale force ${whenOf(gale.name)}`);
  else if (gust != null && gust >= L.stayWind + 5) why.push(`gusts to ${gust} kt`);
  if (why.length) return { level: 'stay', label: 'Stay in', reason: cap(`${why.join(' and ')}.`) };
  const over = [];
  if (!L.line && seas != null && seas > L.goSeas) over.push(seasTo);
  if (!L.line && wind != null && wind > L.goWind) over.push(`wind to ${wind} kt ${windFrom}`);
  const otherAlert = alerts[0];
  if (over.length) return { level: 'think', label: 'Think twice', reason: cap(`${over.join(' and ')}. Over your ${L.goSeas} ft / ${L.goWind} kt line.`) };
  if (otherAlert) return { level: 'think', label: 'Think twice', reason: `${otherAlert.event} in effect.` };
  if (ps.some((p) => p.caution)) return { level: 'think', label: 'Think twice', reason: 'NWS says small craft should exercise caution.' };
  // calm water is no help in lightning or thick fog
  const bad = ps.find((p) => p.storms === 'likely') || ps.find((p) => p.fog === 'dense');
  if (bad) return { level: 'think', label: 'Think twice', reason: `${bad.storms === 'likely' ? 'Thunderstorms' : 'Thick fog or poor visibility'} in the forecast (${whenOf(bad.name || 'today')}).` };
  // "Go" only when the forecast itself was read in full, is fresh and the alert check worked; otherwise
  // the best the card says is "Think twice", with the reason.
  if (!ps.length) return { level: 'think', label: 'Think twice', reason: 'No NWS forecast here, only the buoy reading, and no advisory check. Check the marine forecast before you go.' };
  if (ps.some((p) => p.text && (p.windHi == null || p.seasHi == null))) return { level: 'think', label: 'Think twice', reason: 'Part of the forecast could not be read. Read the full NWS text.' };
  if (awayNm > BORROW_NM) return { level: 'think', label: 'Think twice', reason: `This water has no forecast of its own here. The nearest one is for water ${Math.round(awayNm)} nm away.` };
  if (!alertsKnown) return { level: 'think', label: 'Think twice', reason: 'Could not check for marine warnings. Check NWS before you go.' };
  if (ageH > FORECAST_OLD_H) return { level: 'think', label: 'Think twice', reason: `The forecast is ${Math.round(ageH)} h old. Get a fresh one before you go.` };
  const watch = `${ps.some((p) => p.storms) ? ' Thunderstorms possible: watch the sky.' : ''}${ps.some((p) => p.fog) ? ' Some fog possible.' : ''}`;
  const parts = [seas != null ? `seas ${seas} ft or less` : '', wind != null ? `wind ${wind} kt or less` : ''].filter(Boolean);
  if (L.line) {
    const top = Math.max(0, ...ps.map((p) => p.seasHi ?? 0), buoy?.seasFt != null ? Math.round(buoy.seasFt * 10) / 10 : 0);
    return { level: 'go', label: 'Go', reason: `Seas to ${top} ft${seas > top ? `, at times ${seas}` : ''}, wind to ${wind} kt${gust > wind ? `, gusts ${gust}` : ''}. Your boat's limit is ${feet(L.line)} ft.${watch}` };
  }
  return { level: 'go', label: 'Go', reason: cap(`${parts.join(', ')}.${seas == null ? ' No seas number here.' : ''}${wind == null ? ' No wind number here.' : ''}${watch}`) };
}
/**
 * Seas against the boat's own number, period by period: the normal seas count in full; the odd bigger waves
 * ("occasionally to") mean Think twice, or Stay in when the waves of that period are steep.
 * -> { stay, think, overLine, steep, limit }: stay and think are the reason in words, or ''.
 */
function boatSeas(ps, buoy, L) {
  const rows = ps.map((p) => ({ sea: p.seasHi ?? p.seasOcc, occ: p.seasHi == null ? null : p.seasOcc, steep: p.steep, bay: p.bay, when: whenOf(p.name) }));
  if (buoy?.seasFt != null) rows.push({ sea: Math.round(buoy.seasFt * 10) / 10, occ: null, steep: null, when: 'at the buoy now' });
  const over = (ft) => ft != null && ft >= L.line - 1e-9;
  const top = (list, k) => list.reduce((a, r) => (r[k] != null && (!a || r[k] > a[k]) ? r : a), null);
  const big = top(rows, 'sea'), odd = top(rows.filter((r) => over(r.occ)), 'occ'), oddSteep = top(rows.filter((r) => over(r.occ) && r.steep), 'occ');
  const steep = top(rows.filter((r) => r.steep).map((r) => ({ ...r, ft: r.steep.ft })), 'ft');
  const say = (r) => `seas to ${r.sea} ft ${r.when}`, sayOdd = (r) => `seas at times to ${r.occ} ft ${r.when}`;
  const saySteep = (r) => `steep waves, ${r.steep.ft} ft at ${r.steep.s} seconds, ${r.when}`;
  const out = { stay: '', think: '', overLine: false, steep: !!steep, limit: `Your boat's limit is ${feet(L.line)} ft.` };
  // bay waters come as a word, not feet, so a big boat gets no more room than anyone: the usual numbers apply too
  const bay = top(rows.filter((r) => r.bay), 'sea');
  if (over(big?.sea)) out.stay = say(big);
  else if (bay?.sea >= STAY_SEAS) { out.stay = `bay waters ${bay.bay} ${bay.when}`; out.limit = ''; }
  else if (oddSteep) out.stay = `${sayOdd(oddSteep)}, with ${saySteep(oddSteep).replace(`, ${oddSteep.when}`, '')}`;
  else if (odd) { out.think = sayOdd(odd); out.overLine = true; }
  else {
    const why = [];
    if (big && big.sea > L.goSeas) why.push(say(big));
    else if (bay?.sea > DEFAULT_LIMITS.goSeas) why.push(`bay waters ${bay.bay} ${bay.when}`);
    if (steep) why.push(saySteep(steep));
    out.think = why.join(' and ');
  }
  return out;
}
/** One decimal, always rounded down, so a limit is never shown higher than it is. */
export const feet = (n) => String(Math.floor(n * 10 + 1e-6) / 10);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** A period name inside a sentence: "Rest Of Today" -> "rest of today", "Saturday and Saturday Night" -> "Saturday, day and night". */
const whenOf = (name) => String(name || '').toLowerCase()
  .replace(/^(\w+day) and \1 night$/, '$1, day and night')
  .replace(/\b(?:sun|mon|tue|wed|thu|fri|sat|christmas)/g, cap);

/** Who made the forecast and when, by the forecast's own clock: "National Weather Service forecast, issued Thu, Dec 24, 12:07 PM." */
export function sourceLine(issued) {
  if (!Number.isFinite(Date.parse(issued))) return '';
  const wall = String(issued).match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d).*[+-]\d\d:?\d\d$/);
  const at = new Date(wall ? `${wall[1]}:00Z` : issued).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...(wall ? { timeZone: 'UTC' } : {}) });
  return `National Weather Service forecast, issued ${at}.`;
}

/** "Forecast from 6 h ago, no signal" style age line. */
export function ageLine(iso, online = true, now = Date.now()) {
  if (!iso) return online ? '' : 'No signal.';
  const h = (now - Date.parse(iso)) / 3600000;
  const age = h < 1 ? 'under an hour ago' : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`;
  return `Forecast from ${age}${online ? '' : ', no signal'}.`;
}

/** Newest sea surface temperature time in the satellite manifest (ISO) or null. */
export function sstTime(manifest) {
  let best = null;
  for (const p of Object.values(manifest?.products || {})) {
    if (p.kind !== 'sst') continue;
    for (const it of p.items || []) if (it.time && (!best || it.time > best)) best = it.time;
  }
  return best;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const dayMs = 86400e3;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
/** "Fri, Dec 25" from "2026-12-25" (calendar date, no time zone shift). */
export const dayLabel = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/**
 * NWS periods with their calendar dates, without the ones already over (a forecast saved at the dock says "Today"
 * for two days later too). updated: when NWS issued it, with the zone's own UTC offset.
 * -> [{ name, text, date: 'YYYY-MM-DD' (last day the period covers), end: ms }]; date is null when it can't be told.
 */
export function datePeriods(periods = [], updated = null, now = Date.now()) {
  const at = Date.parse(updated);
  if (!Number.isFinite(at)) return periods.map((p) => ({ ...p, date: null, end: null }));
  const m = String(updated).match(/([+-])(\d\d):?(\d\d)$/);
  const off = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60e3 : 0;
  const local = at + off; // local wall clock, read with UTC functions
  const issueDay = Math.floor(local / dayMs) * dayMs;
  let day = issueDay, prevNight = false;
  return periods.map((p, i) => {
    const name = String(p.name || '');
    // "Christmas Day": no weekday to read, so it is the day after the night before it
    if (i > 0 && prevNight && !/\b(?:sun|mon|tue|wed|thu|fri|sat)|today|tonight|night|morning|afternoon|evening/i.test(name)) day += dayMs;
    // "Saturday Through Sunday Night" ends on the last day it names
    for (const w of name.matchAll(/\b(sun|mon|tue|wed|thu|fri|sat)(?:s|r|rs|nes|ur)?(?:day)?\b/gi)) {
      day += ((DAYS.indexOf(w[1].toLowerCase()) - new Date(day).getUTCDay() + 7) % 7) * dayMs;
    }
    const night = /night|overnight|evening/i.test(name.split(/\b(?:and|through|thru)\b/i).at(-1)); // "Friday Night and Saturday" ends Saturday evening
    prevNight = night;
    // issued before 6 am: that "tonight" ends this morning
    const early = night && day === issueDay && !/day|\b(?:sun|mon|tue|wed|thu|fri|sat)\b/i.test(name) && local - issueDay < 6 * 3600e3;
    // days 4 and 5 can be one 24-hour period, so a plain day name ends at 6 pm only when its night follows (below)
    return { ...p, date: isoDay(day), night, end: day + (night ? (early ? 6 : 30) : 18) * 3600e3 - off };
  }).map((p, i, all) => (!p.night && i > 0 && all[i + 1]?.date !== p.date ? { ...p, end: p.end + 12 * 3600e3 } : p))
    .filter((p) => p.end > now);
}

/**
 * Days after the NWS forecast ends, from NOAA's wave model (data/sat/outlook_latest.json, tools/fetch_outlook.py).
 * after: last date the NWS forecast covers; with none, every day from today on. -> [{ d, w, dir, s?, p? }]
 */
export function outlookDays(outlook, zoneId, after = null, now = Date.now()) {
  const today = new Date(now).toLocaleDateString('en-CA');
  return (outlook?.zones?.[zoneId]?.days || []).filter((x) => x.d >= today && (!after || x.d > after));
}

/** A model day in the same shape as a parsed NWS period, for periodLine(). */
export const outlookLine = (x) => periodLine({ dir: x.dir, windLo: x.w[0], windHi: x.w[1], seasLo: x.s?.[0] ?? null, seasHi: x.s?.[1] ?? null, periodS: x.p ?? null, text: '' });

// What a shared trip report may hold. The server (server/reports/worker.js) rebuilds every report with this
// same file, so anything else a phone sends (a name, an exact spot) is dropped and never stored. The phone
// uses it too, so "See exactly what is sent" shows the real thing. Format and reasons: docs/TRIP-REPORTS.md
export const TRIP_SCHEMA = 'hotspot-trip/1';
export const CONSENT = 1; // raise when what is sent, or what it is used for, changes: everyone is asked again
export const METHODS = ['troll', 'bottom', 'cast', 'live_bait', 'other'];
export const PICKED = ['app', 'own', 'other'];
export const HOURS = [0.5, 1, 2, 4, 6];
/** Spots are rounded to this grid, in degrees: bays and rivers about 1/8 nm, open water 1/4 nm, trolling 1/2 nm. */
export const GRID = { inshore: 0.002, open: 0.004, troll: 0.008 };
export const MAX_PLACES = 8, MAX_FISH = 12;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null);
const pick = (v, list) => (list.includes(v) ? v : null);
const word = (v, re = /^[a-z0-9_]{1,40}$/) => (typeof v === 'string' && re.test(v) ? v : null);
const inFlorida = (lat, lon) => typeof lat === 'number' && typeof lon === 'number' && lat >= 23 && lat <= 32 && lon >= -89 && lon <= -77;
/** Depth to the nearest 5 ft, 10 past 100 ft, 50 past 300: an exact depth would help undo the rounded spot. */
const roundDepth = (ft) => { const v = num(ft, 0, 12000), by = v > 300 ? 50 : v > 100 ? 10 : 5; return v === null ? null : Math.round(v / by) * by; };
export const snap = (v, grid) => Math.round(Math.round(v / grid) * grid * 1000) / 1000;

function cleanFish(f) {
  const id = word(f?.id), caught = num(f?.caught, 0, 500);
  if (!id || caught === null) return null;
  return { id, target: f.target === true, caught, score: f.score === 'closed' ? 'closed' : num(f.score, 0, 100) };
}
function cleanPlace(p) {
  const grid = pick(p?.grid, Object.values(GRID)), hours = pick(p?.hours, HOURS), picked = pick(p?.picked, PICKED);
  const fish = (Array.isArray(p?.fish) ? p.fish : []).slice(0, MAX_FISH).map(cleanFish).filter(Boolean);
  if (!grid || !hours || !picked || !fish.length || !inFlorida(p.lat, p.lon)) return null;
  const end = inFlorida(p.lat2, p.lon2);
  return {
    lat: snap(p.lat, grid), lon: snap(p.lon, grid), lat2: end ? snap(p.lat2, grid) : null, lon2: end ? snap(p.lon2, grid) : null,
    grid, hours, picked, method: pick(p.method, METHODS), depth_ft: roundDepth(p.depth_ft), fish,
  };
}
/** The cleaned report, or null when it can't be used. */
export function cleanTrip(t, now = new Date()) {
  if (!t || t.schema !== TRIP_SCHEMA || typeof t.id !== 'string' || !UUID.test(t.id)) return null;
  if (typeof t.date !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(t.date)) return null;
  const age = (now - new Date(`${t.date}T12:00:00Z`)) / 864e5;
  if (!(age > -2 && age < 400)) return null;
  const places = (Array.isArray(t.places) ? t.places : []).slice(0, MAX_PLACES).map(cleanPlace).filter(Boolean);
  const consent = num(t.consent, 1, 999);
  if (!places.length || !consent) return null;
  return { schema: TRIP_SCHEMA, id: t.id, date: t.date, rules: word(t.rules, /^[0-9a-f]{12}$/), sat: t.sat === true, consent, places };
}

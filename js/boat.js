// The boat: length, lowest side and engines for the weather call, cruising speed and, if you switch it on, a range check. One setting for the whole app, kept on this device.
//
//   localStorage 'hotspot.boat.v1' = { cruiseKn, rangeOn, rangeNm, lengthFt, sideIn, engines, make, engineMake }
//   lengthFt, sideIn: length in feet and the lowest side above the water in inches; js/forecast.js needs both.
//   engines: 1, 2 (two or more) or null. It never changes the call; one engine only shows a note.
//   make, engineMake: ids from data/boat-help.json, or 'other'. Only Boat trouble (js/boathelp.js) uses them.
//   rangeNm is the FULL-TANK range as typed in, in nautical miles. The reserve is taken off here and nowhere else.
//   A change fires 'boatchange' on document.
//
// Reserve: a third out, a third back, a third in reserve, the Coast Guard Auxiliary guideline
// (BOAT_SOURCE below). A longer trip can ask for more with addNm (extra miles, never a second reserve).
const KEY = 'hotspot.boat.v1';
export const RESERVE = 1 / 3;
export const BOAT_SOURCE = {
  title: 'Pennsylvania Fish and Boat Commission: Safe fueling (the Coast Guard Auxiliary one-third rule)',
  url: 'https://www.pa.gov/content/dam/copapwp-pagov/en/fishandboat/documents/education/activitiesandeducationportal/safefueling.pdf',
};
const num = (v, max) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= max ? n : null; };
export const BOAT_MIN = { lengthFt: 8, sideIn: 4 }, BOAT_MAX = { lengthFt: 65, sideIn: 72 };
const size = (v, k) => { const n = num(v, BOAT_MAX[k]); return n != null && n >= BOAT_MIN[k] ? n : null; };
const id = (v) => (typeof v === 'string' && /^[a-z0-9]{1,20}$/.test(v) ? v : null);
const clean = (b) => ({ lengthFt: size(b?.lengthFt, 'lengthFt'), sideIn: size(b?.sideIn, 'sideIn'), engines: [1, 2].includes(Number(b?.engines)) ? Number(b.engines) : null,
  cruiseKn: num(b?.cruiseKn, 80), rangeOn: !!b?.rangeOn, rangeNm: num(b?.rangeNm, 3000), make: id(b?.make), engineMake: id(b?.engineMake) });

export function loadBoat() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); }
}
export function saveBoat(patch) {
  const b = clean({ ...loadBoat(), ...patch });
  try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* storage blocked: lasts this visit only */ }
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('boatchange', { detail: b }));
  return b;
}
/** Miles you can plan on for the whole day (out, between spots and back), or null when the check is off. */
export function usableNm(b = loadBoat()) {
  return b.rangeOn && b.rangeNm ? b.rangeNm * (1 - RESERVE) : null;
}
/**
 * Does a day of dayNm fit? extra.addNm = miles added for current or slow running on a long trip.
 * -> { fits, needNm, usableNm, shortNm, addNm, why } or null when the check is off.
 */
export function check(dayNm, { addNm = 0, why = [] } = {}, b = loadBoat()) {
  const u = usableNm(b);
  if (u == null || !Number.isFinite(dayNm)) return null;
  const needNm = dayNm + Math.max(0, addNm || 0);
  return { fits: needNm <= u, needNm, usableNm: u, shortNm: Math.max(0, needNm - u), addNm: Math.max(0, addNm || 0), why };
}

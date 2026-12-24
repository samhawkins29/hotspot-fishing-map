// Long trips (Dry Tortugas, the Bahamas, long runs): the extra miles of fuel to plan for. No DOM, no storage.
// Method, sources and limits: docs/LONG-TRIPS.md. Numbers match data/long-trip.json (dev/longtrip-check.mjs checks).
//
// The usual third in reserve is NOT added here: the range check in js/boat.js takes that off the boat's range.
// What this adds, as miles: running home slowly off plane the whole way, and a current that is never counted as help.
import { distanceNM, bearingDeg } from './geo.js';

export const SLOW_X = 2.1;      // fuel per mile off plane against best speed: worst of 10 tested boats was 2.05
export const SLOW_KN = 8;       // speed that worst mileage came at (7.9 to 14.8 kt on those boats)
export const CURRENT_KN = 2.5;  // Coast Pilot 4: allowance for crossing the Gulf Stream at Jupiter or Fowey Rocks
export const RESERVE = 1 / 3;
export const LONG_NM = 70;      // our choice: farther out than Key West to the Dry Tortugas (63)
const CRUISE_KN = 25;           // when no cruising speed is saved

const GARDEN_KEY = { lat: 24.628, lon: -82.872 };
// same boxes the hot spots leave out (data/hotspot-rules.json region_assignment.exclude_boxes)
const BAHAMAS = [[-79.32, 24.25, -77.0, 27.2], [-79.2, 27.2, -77.0, 27.6], [-80.6, 23.5, -78.5, 24.2]];
const inBox = (p, [w, s, e, n]) => p.lon >= w && p.lon <= e && p.lat >= s && p.lat <= n;

/** 'tortugas', 'bahamas', 'long' or null (a normal day). */
export function tripKind(points = [], farthestNm = 0) {
  if (points.some((p) => BAHAMAS.some((b) => inBox(p, b)))) return 'bahamas';
  if (points.some((p) => distanceNM(p, GARDEN_KEY) <= 15)) return 'tortugas';
  return farthestNm >= LONG_NM ? 'long' : null;
}

/** Which way the Gulf Stream sets here: north off east Florida, east below the Keys, null on the Gulf side. */
function streamSet(p) {
  if (p.lat > 25.2 && p.lon < -81) return null;
  return p.lat < 25.2 && p.lon < -80.4 ? 90 : 0;
}

/** Miles through the water for each mile made good. A current that would help counts as none. */
export function currentFactor(course, set, kn) {
  if (set == null) return 1;
  const a = (course - set) * Math.PI / 180;
  const along = Math.min(0, CURRENT_KN * Math.cos(a)), across = CURRENT_KN * Math.sin(a);
  return kn / (Math.sqrt(kn * kn - across * across) + along);
}

/**
 * Extra miles of fuel to plan for on a long trip, or null on a normal day.
 * dayNm: every mile of the day. farthestNm: farthest point from the start. points: in order, the start first.
 */
export function longTripExtra({ dayNm, farthestNm = 0, points = [], cruiseKn } = {}) {
  const pts = points.filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon));
  const kind = tripKind(pts, farthestNm);
  if (!kind || !(dayNm > 0)) return null;
  const cruise = Math.max(SLOW_KN, Number(cruiseKn) || CRUISE_KN);
  const start = pts[0];
  let far = 0;
  pts.forEach((p, i) => { if (distanceNM(start, p) > distanceNM(start, pts[far] || p)) far = i; });
  // from the farthest point everything counts as the way home, run slowly
  const legs = pts.slice(1).map((p, i) => ({ from: pts[i], to: p, nm: distanceNM(pts[i], p), home: i >= far }));
  if (pts.length > 1 && distanceNM(pts[pts.length - 1], start) > 1) legs.push({ from: pts[pts.length - 1], to: start, nm: distanceNM(pts[pts.length - 1], start), home: true });
  const sum = legs.reduce((s, l) => s + l.nm, 0);
  // the real path is longer than straight lines between points: stretch the legs to the day's miles
  const stretch = sum > 0 ? dayNm / sum : 0;
  let need = 0, homeNm = 0, homeH = 0, still = 0;
  if (sum > 0) {
    for (const l of legs) {
      const nm = l.nm * stretch, kn = l.home ? SLOW_KN : cruise, burn = l.home ? SLOW_X : 1;
      const f = currentFactor(bearingDeg(l.from, l.to), streamSet({ lat: (l.from.lat + l.to.lat) / 2, lon: (l.from.lon + l.to.lon) / 2 }), kn);
      need += nm * f * burn; still += nm * burn;
      if (l.home) { homeNm += nm; homeH += nm * f / kn; }
    }
  } else { // no positions: half the day is the way home, with the current dead against you both ways
    const out = dayNm / 2, fo = cruise / (cruise - CURRENT_KN), fh = SLOW_KN / (SLOW_KN - CURRENT_KN);
    homeNm = out; homeH = out * fh / SLOW_KN; still = out + out * SLOW_X; need = out * fo + out * SLOW_X * fh;
  }
  const slowNm = Math.round(homeNm * (SLOW_X - 1));
  const addNm = Math.ceil(need - dayNm);
  const currentNm = Math.max(0, addNm - slowNm);
  const why = [`${slowNm} nm for coming home slowly, off plane, the whole way. That took up to twice the fuel a mile in Yamaha's tests of 10 boats.`];
  if (need - still >= 0.5) why.push(`${currentNm} nm for a ${CURRENT_KN} knot current, which NOAA's Coast Pilot says to allow for when crossing the Gulf Stream.`);
  return { kind, addNm, slowNm, currentNm, homeNm: Math.round(homeNm), homeHours: homeH, why };
}

/** Full-tank range that covers this many miles and still leaves the third in reserve. */
export const fullTankFor = (needNm) => Math.ceil(needNm / (1 - RESERVE));

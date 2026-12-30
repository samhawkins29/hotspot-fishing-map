// Coordinate formatting and simple nautical math.

/** Degrees and decimal minutes, e.g. 30° 24.000' N */
export function toDM(value, isLat) {
  const hemi = isLat ? (value >= 0 ? 'N' : 'S') : (value >= 0 ? 'E' : 'W');
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  let min = (abs - deg) * 60;
  if (min >= 59.9995) { deg += 1; min = 0; }
  const degStr = isLat ? String(deg).padStart(2, '0') : String(deg).padStart(3, '0');
  return `${degStr}° ${min.toFixed(3).padStart(6, '0')}' ${hemi}`;
}

export function formatLatLon(lat, lon) {
  return `${toDM(lat, true)}  ${toDM(lon, false)}`;
}

const R_NM = 3440.065; // mean Earth radius in nautical miles
const rad = (d) => d * Math.PI / 180;
const deg = (r) => r * 180 / Math.PI;

/** Great-circle distance in nautical miles. */
export function distanceNM(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial true bearing from a to b, 0-360. */
export function bearingDeg(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Circle polygon (GeoJSON ring) of radius meters around lon/lat. */
export function circlePolygon(lon, lat, meters, steps = 48) {
  const ring = [];
  const dLat = meters / 111320;
  const dLon = meters / (111320 * Math.cos(rad(lat)));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(t), lat + dLat * Math.sin(t)]);
  }
  return { type: 'Polygon', coordinates: [ring] };
}

export const MS_TO_KN = 1.943844;

// iPhone / iPad (iPadOS reports itself as a Mac with touch).
export const IS_IOS = typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** The map's view as a plain box { w, e, s, n } (degrees). */
export function viewBoxOf(map) {
  const b = map.getBounds();
  return { w: b.getWest(), e: b.getEast(), s: b.getSouth(), n: b.getNorth() };
}

/** True when the view moved meaningfully from box a to box b: less than 60% of the larger box still
 *  overlaps (a pan of about half a screen, or zooming in or out by about one step). Top spots and the
 *  trolling route use it to offer "Refresh / Re-plan for this view" instead of changing on every pan. */
export function viewMoved(a, b) {
  if (!a || !b) return false;
  const ow = Math.max(0, Math.min(a.e, b.e) - Math.max(a.w, b.w)), oh = Math.max(0, Math.min(a.n, b.n) - Math.max(a.s, b.s));
  const big = Math.max((a.e - a.w) * (a.n - a.s), (b.e - b.w) * (b.n - b.s));
  return big > 0 && (ow * oh) / big < 0.6;
}

/** Shut for work on that day ('2027-01-15')? closedFrom is only there for a closure announced ahead. */
export const shutOn = (r, day) => !!r.closedUntil && day < r.closedUntil && day >= (r.closedFrom || '');

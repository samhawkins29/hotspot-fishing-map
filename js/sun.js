// Sun height on the device (no data, no network): is it night at a place right now?
// Low-precision solar position (about 0.01° in declination, well under a minute on sunrise and sunset),
// plenty for switching the map to the Night look after sunset (js/theme.js) and back after sunrise.
// js/theme-boot.js carries a copy of sunElevation() because it runs as a plain script before modules load.

const RAD = Math.PI / 180;

/** Sun elevation in degrees above the horizon at lat/lon (degrees, west negative) and a Date. */
export function sunElevation(date, lat, lon) {
  const d = date.getTime() / 86400000 - 10957.5; // days since 2000-01-01 12:00 UTC (J2000)
  const g = (357.529 + 0.98560028 * d) * RAD;   // mean anomaly
  const q = 280.459 + 0.98564736 * d;           // mean longitude
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD; // ecliptic longitude
  const e = (23.439 - 0.00000036 * d) * RAD;    // tilt of the earth's axis
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24; // hours
  const ha = (gmst * 15 + lon) * RAD - ra;      // hour angle
  const la = lat * RAD;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / RAD;
}

/** True between sunset and sunrise (sun's top edge below the horizon, with refraction: -0.833°). */
export const isNightAt = (date, lat, lon) => sunElevation(date, lat, lon) < -0.833;

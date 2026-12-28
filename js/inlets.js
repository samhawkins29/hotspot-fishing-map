// Florida inlets and passes used as route start and end points.
// Positions are just outside each inlet mouth (approximate, from NOAA charts), on water the app's depth
// grid reads as 7 ft or deeper (2026-12-21: Marco's point was on land; Boynton, Boca, Hillsboro, Islamorada,
// Marathon, Sarasota, Longboat, Anclote read 1-6 ft; Steinhatchee is the outer end of its ~3 nm channel).
// The trolling route lets the run out cross 6 ft water within 3 nm of an inlet (js/route.js).
// Inlets with an `exit` start the run out there (the first piece runs a marked channel or reef gap the
// depth grid can't see). Any inlet still without 12 ft water out to the band: the route falls back to
// the next inlet or says so.
// Fishing aid only: run the inlet itself by eye and by chart.
import { bearingDeg, distanceNM } from './geo.js';

export const INLETS = [
  // Atlantic, north to south
  { id: 'stmarys', name: 'St. Marys Entrance', lat: 30.700, lon: -81.375 },
  { id: 'nassau', name: 'Nassau Sound', lat: 30.505, lon: -81.405 },
  { id: 'mayport', name: 'Mayport (St. Johns River)', lat: 30.400, lon: -81.375 },
  { id: 'staug', name: 'St. Augustine Inlet', lat: 29.910, lon: -81.270 },
  { id: 'matanzas', name: 'Matanzas Inlet', lat: 29.705, lon: -81.220 },
  { id: 'ponce', name: 'Ponce Inlet', lat: 29.070, lon: -80.900 },
  { id: 'canaveral', name: 'Port Canaveral', lat: 28.408, lon: -80.575 },
  { id: 'sebastian', name: 'Sebastian Inlet', lat: 27.861, lon: -80.440 },
  { id: 'ftpierce', name: 'Fort Pierce Inlet', lat: 27.471, lon: -80.280 },
  { id: 'stlucie', name: 'St. Lucie Inlet', lat: 27.165, lon: -80.140 },
  { id: 'jupiter', name: 'Jupiter Inlet', lat: 26.944, lon: -80.060 },
  { id: 'palmbeach', name: 'Palm Beach Inlet', lat: 26.772, lon: -80.025 },
  { id: 'boynton', name: 'Boynton Inlet', lat: 26.545, lon: -80.031 },
  { id: 'boca', name: 'Boca Raton Inlet', lat: 26.336, lon: -80.056 },
  { id: 'hillsboro', name: 'Hillsboro Inlet', lat: 26.256, lon: -80.067 },
  { id: 'evergl', name: 'Port Everglades', lat: 26.093, lon: -80.095 },
  { id: 'haulover', name: 'Haulover Inlet', lat: 25.900, lon: -80.110 },
  { id: 'govcut', name: 'Government Cut (Miami)', lat: 25.760, lon: -80.115 },
  // Keys
  // Key Largo: the ~0.5 nm depth grid paints the reef line as a 1 ft wall, so the run out starts at a point
  // outside the reef (~124 ft, east of Molasses Reef and clear of its no-take zone); the first piece is run by chart and by eye.
  { id: 'largo', name: 'Key Largo (Port Largo)', lat: 25.080, lon: -80.410, exit: { lat: 25.010, lon: -80.350, via: 'out Hawk Channel and through a reef gap by chart' } },
  { id: 'islamorada', name: 'Islamorada (Whale Harbor)', lat: 24.929, lon: -80.596 },
  { id: 'marathon', name: 'Marathon (Sister Creek)', lat: 24.687, lon: -81.073 },
  { id: 'keywest', name: 'Key West (Main Ship Channel)', lat: 24.520, lon: -81.800 },
  // Gulf, south to north
  { id: 'marco', name: 'Marco Island (Capri Pass)', lat: 25.969, lon: -81.749 },
  { id: 'naples', name: 'Naples (Gordon Pass)', lat: 26.093, lon: -81.810 },
  { id: 'fmb', name: 'Fort Myers Beach', lat: 26.445, lon: -81.965 },
  { id: 'bocagrande', name: 'Boca Grande Pass', lat: 26.705, lon: -82.270 },
  { id: 'venice', name: 'Venice Inlet', lat: 27.112, lon: -82.475 },
  { id: 'sarasota', name: 'Big Sarasota Pass', lat: 27.280, lon: -82.578 },
  { id: 'longboat', name: 'Longboat Pass', lat: 27.439, lon: -82.703 },
  { id: 'tampa', name: 'Tampa Bay (Egmont Channel)', lat: 27.595, lon: -82.790 },
  { id: 'johns', name: "John's Pass", lat: 27.778, lon: -82.790 },
  { id: 'clearwater', name: 'Clearwater Pass', lat: 27.960, lon: -82.840 },
  { id: 'anclote', name: 'Anclote (Tarpon Springs)', lat: 28.170, lon: -82.869 },
  // Crystal River and Cedar Key: long marked channels across flats the grid reads at 2-8 ft; the run out
  // starts where the grid first holds 12 ft+ water along the channel's heading.
  { id: 'crystal', name: 'Crystal River', lat: 28.900, lon: -82.770, exit: { lat: 28.900, lon: -82.903, via: 'the marked channel west by chart' } },
  { id: 'cedarkey', name: 'Cedar Key', lat: 29.110, lon: -83.060, exit: { lat: 29.043, lon: -83.060, via: 'the main channel south by chart' } },
  { id: 'steinhatchee', name: 'Steinhatchee', lat: 29.656, lon: -83.470 },
  { id: 'stmarks', name: 'St. Marks', lat: 30.040, lon: -84.180 },
  { id: 'carrabelle', name: 'Carrabelle (East Pass)', lat: 29.800, lon: -84.640 },
  { id: 'apalach', name: 'Apalachicola (West Pass)', lat: 29.610, lon: -85.100 },
  { id: 'stjoe', name: 'Port St. Joe', lat: 29.900, lon: -85.420 },
  { id: 'panamacity', name: 'Panama City (St. Andrew Pass)', lat: 30.115, lon: -85.735 },
  { id: 'destin', name: 'Destin (East Pass)', lat: 30.380, lon: -86.515 },
  { id: 'pensacola', name: 'Pensacola Pass', lat: 30.310, lon: -87.310 },
];

export const DEFAULT_INLET = 'mayport';

// "Leaving from": one choice for the whole app, saved on this device: an inlet, or a boat ramp or marina and the inlet it goes
// out of. js/leaving.js is the one place to change it; Plan my trip, Fish to target now, Best ramp, Long trip, Top spots, weather,
// tides and piers all follow. Any change fires 'inletchange' on document (detail: the inlet id, '' = nearest to the map).
const FROM_KEY = 'hotspot.fishrank.from.v1', PLACE_KEY = 'hotspot.from.place.v1';
/** The inlet you go out of, or null for the one nearest the middle of the map. */
export function pickedInlet() {
  try { return INLETS.find((i) => i.id === localStorage.getItem(FROM_KEY)) || null; } catch { return null; }
}
/** The ramp or marina you leave from: { kind: 'ramp' | 'marina', id, name, lat, lon, inlet, nm (by water to the inlet) }, or null. */
export function pickedPlace() {
  try { const p = JSON.parse(localStorage.getItem(PLACE_KEY)); return p?.name && p.inlet === localStorage.getItem(FROM_KEY) ? p : null; } catch { return null; }
}
/** Leave from an inlet itself ('' = nearest to the map). */
export function pickInlet(id) { save(id, null); }
/** Leave from a ramp or marina (as pickedPlace() gives it). */
export function pickPlace(p) { save(p.inlet, p); }
function save(id, place) {
  try {
    localStorage.setItem(FROM_KEY, id);
    if (place) localStorage.setItem(PLACE_KEY, JSON.stringify(place)); else localStorage.removeItem(PLACE_KEY);
  } catch { /* storage blocked */ }
  document.dispatchEvent(new CustomEvent('inletchange', { detail: id }));
}
/** What to call where you leave from: the ramp, the marina or the inlet; '' when nothing is picked. */
export const fromLabel = () => pickedPlace()?.name || (pickedInlet() ? shortInlet(pickedInlet()) : '');
/** The "Leaving from" button every screen uses; a tap opens js/leaving.js, which comes back to `sheet` after. */
export function fromButtonHTML(sheet, name = '') {
  const v = name || fromLabel();
  return `<button type="button" class="vw-name from-pick" data-leaving="${sheet}" aria-label="Leaving from ${esc(v || 'the nearest inlet')}. Change"><span>${esc(v || 'Nearest inlet')}</span><small aria-hidden="true">Change</small></button>`;
}
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Where the map opens: the water off the inlet you picked, the same size as the usual start box around Mayport; null = the usual start. */
export function startBox(usual) {
  const i = pickedInlet();
  return !i || i.id === DEFAULT_INLET ? null : waterOff(i, usual);
}
/** The water off an inlet, in a box the size of the usual start box around Mayport. */
export function waterOff(i, [[w, s], [e, n]]) {
  const m = INLETS.find((x) => x.id === DEFAULT_INLET);
  const W = e - w, H = n - s;
  // Panhandle and Keys: the water is to the south; Gulf side: to the west; Atlantic side: the same as Mayport
  if (i.lon < -84 || i.lat < 25.2) return [[i.lon - W / 2, i.lat - H * 0.75], [i.lon + W / 2, i.lat + H * 0.25]];
  if (i.lon < -81.6) return [[i.lon - (e - m.lon), i.lat - H / 2], [i.lon + (m.lon - w), i.lat + H / 2]];
  return [[i.lon + (w - m.lon), i.lat - H / 2], [i.lon + (e - m.lon), i.lat + H / 2]];
}
/** The inlet closest to a point. Matanzas is closed to boats (docs/LEAVING.md), so no trip starts there unless you pick it yourself: any = count it too. */
export function nearestInlet(lat, lon, { any = false } = {}) {
  let best = INLETS[0], bd = Infinity;
  for (const it of INLETS) { if (it.id === 'matanzas' && !any) continue; const d = distanceNM({ lon: it.lon, lat: it.lat }, { lon, lat }); if (d < bd) { bd = d; best = it; } }
  return best;
}
/**
 * Where "Head in" steers from `at`: the inlet you picked, never a guess. The nearest one can be another port than yours: 25 nm
 * off Mayport it is St. Augustine. null = ask (`nearInlets`): nothing picked yet, or the pick is over FAR_INLET nm away.
 * An inlet behind a reef or a long marked channel gives the outer end of its way in (`exit`), never a line across the reef.
 * -> { id, name, lat, lon, nm, brg } (nm and brg null without a position)
 */
export const FAR_INLET = 100;
export function wayIn(at, picked) {
  if (!picked) return null;
  const to = picked.exit || picked, nm = at ? distanceNM(at, to) : null;
  if (nm > FAR_INLET) return null;
  return { id: picked.id, name: `${shortInlet(picked)}${picked.exit ? ' (start of the way in)' : ''}`, lat: to.lat, lon: to.lon, nm, brg: at ? bearingDeg(at, to) : null };
}
/**
 * True once GPS shows the boat outside the inlets, on open water. Until then (home, the trailer, the dock, a river) a trip still starts
 * from the place you picked, also with GPS on. `depth` = ft of water under the position, null on land.
 */
export function outAtSea(me, depth) {
  if (!me || depth == null) return false;
  const i = nearestInlet(me.lat, me.lon, { any: true }), kx = 60 * Math.cos(i.lat * Math.PI / 180);
  // which way the open water is: the same three coasts as waterOff()
  const out = i.lon < -84 || i.lat < 25.2 ? (i.lat - me.lat) * 60 : i.lon < -81.6 ? (i.lon - me.lon) * kx : (me.lon - i.lon) * kx;
  return out > 1;
}
/** The closest inlets to a position, as wayIn() gives them. Never Matanzas: it is closed to boats. */
export const nearInlets = (at, n = 3) => (at ? INLETS.filter((it) => it.id !== 'matanzas').map((it) => wayIn(at, it)).filter(Boolean).sort((a, b) => a.nm - b.nm).slice(0, n) : []);
/** "Mayport" for "Mayport (St. Johns River)". */
export const shortInlet = (it) => it.name.replace(/\s*\(.*\)$/, '');

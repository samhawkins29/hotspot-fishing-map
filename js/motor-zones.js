// Florida Bay and the Keys: water where the gas motor stays off, or only idles (data/motor-zones.json, tools/keys_2026_12/motor_zones.py).
// You may fish there, so these are not closed areas (js/closed-areas.js) and no score changes: amber outline, a label close in, and a line on the card and on a day plan's stop.
import { areaIndexAt, compileClosedAreas } from './closed-areas.js';

const BOX = [-82.4, 24.4, -80.2, 25.4]; // the data's own corner of the map (dev/motor-zones-check.mjs)
let areas = null, kinds = {}, read = null, drawn = false;
export const setMotorZones = (d) => { kinds = d.kinds; areas = compileClosedAreas({ areas: d.areas }); };

/** Read once; tried again after a failed download. */
export const loadMotorZones = () => (read ||= fetch('data/motor-zones.json').then((r) => { if (!r.ok) throw new Error(`data/motor-zones.json: ${r.status}`); return r.json(); }).then((d) => { setMotorZones(d); return true; }).catch((e) => { read = null; console.warn('motor zones', e); return false; }));

/** Safe to call on every map move: nothing is read until the map shows the Keys. */
export async function showMotorZones(map) {
  const b = map.getBounds();
  if (drawn || b.getEast() < BOX[0] || b.getWest() > BOX[2] || b.getNorth() < BOX[1] || b.getSouth() > BOX[3]) return;
  if (!await loadMotorZones() || drawn) return;
  drawn = true;
  const features = areas.areas.map((a) => ({ type: 'Feature', properties: { label: kinds[a.kind].label }, geometry: { type: 'Polygon', coordinates: [a.ring, ...(a.holes || [])] } }));
  // farther out the outlines of 69 banks and their channels are a tangle: only the tint shows there
  map.addSource('motor-zones', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  const before = map.getLayer('tap-point') ? 'tap-point' : undefined;
  map.addLayer({ id: 'motor-zones-fill', type: 'fill', source: 'motor-zones', minzoom: 9.5, paint: { 'fill-color': '#b26a00', 'fill-opacity': 0.12 } }, before);
  map.addLayer({ id: 'motor-zones-line', type: 'line', source: 'motor-zones', minzoom: 11, paint: { 'line-color': '#b26a00', 'line-width': 1.5, 'line-dasharray': [2, 2] } }, before);
  map.addLayer({ id: 'motor-zones-label', type: 'symbol', source: 'motor-zones', minzoom: 11, filter: ['any', ['!=', ['get', 'label'], 'No landing'], ['>=', ['zoom'], 13]], // hundreds of small keys
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-max-width': 9 },
    paint: { 'text-color': '#8a5000', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } }, before);
}

/** The same, for a place the map may not have shown yet: reads the file first when the place is in the Keys. */
export const motorZoneNoteAt = async (lon, lat) => (lon > BOX[0] && lon < BOX[2] && lat > BOX[1] && lat < BOX[3] && await loadMotorZones() ? motorZoneNote(lon, lat) : '');

/** The line for a card, or ''. */
export function motorZoneNote(lon, lat) {
  const a = areas?.areas[areaIndexAt(areas, lon, lat)], k = kinds[a?.kind];
  return k ? `${k.label}. ${k.text}${a.extra ? ` ${a.extra}` : ''} Go by the signs on the water.` : '';
}

// Banks off Alabama to Texas where a fishing boat may not drop anchor (data/no-anchor.json): Flower Garden Banks sanctuary and the Gulf coral areas.
// Rod and reel is allowed there, so these are not closed areas: amber outline, "no anchoring", and a line on the card. Read with the Gulf reefs, never in Florida.
import { areaIndexAt, compileClosedAreas } from './closed-areas.js';

let areas = null, job = null;
export const setNoAnchor = (d) => { areas = compileClosedAreas(d); }; // the sanctuary comes first in the file, so it wins where the two overlap

/** Safe to call on every map move: reads once, and tries again after a failed download. */
export const loadNoAnchor = (map, fetchJSON) => (job ||= draw(map, fetchJSON).catch((e) => { job = null; console.warn('no-anchor areas', e); }));
async function draw(map, fetchJSON) {
  setNoAnchor(await fetchJSON('data/no-anchor.json'));
  const features = areas.areas.map((a) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [a.ring] } }));
  map.addSource('no-anchor', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  const before = map.getLayer('tap-point') ? 'tap-point' : undefined;
  map.addLayer({ id: 'no-anchor-line', type: 'line', source: 'no-anchor', minzoom: 7, paint: { 'line-color': '#b26a00', 'line-width': 2, 'line-dasharray': [2, 2] } }, before);
  map.addLayer({ id: 'no-anchor-label', type: 'symbol', source: 'no-anchor', minzoom: 9, // along the edge, and over the reef names (js/stack.js): survey spots fill these banks with names
    layout: { 'text-field': 'No anchoring inside', 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'symbol-placement': 'line', 'symbol-spacing': 260, 'text-max-angle': 60 },
    paint: { 'text-color': '#8a5000', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } }, before);
}

/** The line for a card, or ''. */
export function noAnchorNote(lon, lat) {
  const a = areas?.areas[areaIndexAt(areas, lon, lat)];
  if (!a) return '';
  return a.kind === 'sanctuary'
    ? `${a.name}, Flower Garden Banks National Marine Sanctuary: no boat may anchor here. Use a sanctuary mooring buoy if there is one. Only rod and reel (hook and line) fishing is allowed.`
    : `${a.name} coral area: fishing boats may not anchor here. Hook and line fishing is allowed.`;
}

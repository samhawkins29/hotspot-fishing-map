// Map colors per theme (Day / Night / Sunlight). The UI colors are in css/theme.css; this is the map's half.
//
// Day keeps the map exactly as it has always looked. Night dims and darkens the chart and photos so the
// screen doesn't light up the cockpit, and swaps white label halos for dark ones. Sunlight makes lines
// thicker, labels bigger and the chart crisper.
//
// The fishing colors (water temp, hot spots, cyan route, magenta ledge, blue Gulf Stream, reef dots) keep
// the same hue in every theme so they mean the same thing; only casings, halos and brightness change.
//
// Layers are added at different times by different modules, so the table is applied again whenever the
// style changes. A value is only set when it differs, so that never loops.

import { whenReady } from './map-ready.js';
import { getTheme } from './theme.js';

const T = (day, night, sun = day) => ({ day, night, sun });

// Hot spot heat (the heat map, Top spots legend and the rings on reefs and wrecks): one warm ramp, pale
// yellow (just made the cut) through orange to deep red (best water). The blue-to-red rainbow belongs to
// water temperature only, so the two never read as the same scale (Samuel's back-check, Dec 21). It stays
// clear of the magenta ledge-break glow, the pink cobia band and the cyan route. Same hues in every look.
export const HEAT_STOPS = [[0, '#ffdf6b'], [0.3, '#ffbf2e'], [0.55, '#ff8a1c'], [0.75, '#ef4a14'], [0.9, '#c4122f'], [1, '#7d0a1f']];

// Halo/text pairs for labels drawn over the base map
const HALO = T('#ffffff', '#111417', '#ffffff');
const INK = T('#1a1a1a', '#c4c9ce', '#000000');

// Night: the chart is inverted (white water turns near-black, black soundings turn light gray) and the
// hues are turned back round so land stays tan-ish and the blue shallows stay blue.
const CHART = {
  'raster-brightness-min': T(0, 0.74, 0),
  'raster-brightness-max': T(1, 0.07, 1),
  'raster-hue-rotate': T(0, 180, 0),
  'raster-saturation': T(0, -0.65, 0.2),
  'raster-contrast': T(0, 0.05, 0.3),
};
const PHOTO = { 'raster-brightness-max': T(1, 0.62, 1), 'raster-contrast': T(0, 0, 0.15) };
// Color layers on a dark map: a touch dimmer so they don't glow
// temperature break line widths as drawn in js/breaks.js (Day / Night keep them)
const BRK_CASING = ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'key'], 6, 3], 10, ['case', ['get', 'key'], 8, 5]];
const BRK_LINE = ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'key'], 3, 1.6], 10, ['case', ['get', 'key'], 4.5, 3]];
const BRK_MINOR = ['interpolate', ['linear'], ['zoom'], 8, 1.8, 11, 3];
const OVERLAY = { 'raster-brightness-max': T(1, 0.85, 1) };

export const MAP_THEME = {
  bg: { 'background-color': T('#cfe3ee', '#0d1418', '#cfe3ee') },
  'chart-under': CHART,
  chart: CHART,
  'base-s2': PHOTO,
  'base-naip': PHOTO,
  'base-today': PHOTO,
  depthshade: OVERLAY,
  relief: OVERLAY,
  // water temp: calmer at night (it covers most of the screen), punchier in direct sun
  'sat-sst': { 'raster-brightness-max': T(1, 0.62, 1), 'raster-saturation': T(0, -0.2, 0.25), 'raster-contrast': T(0, 0, 0.15) },
  'sat-chl': OVERLAY,
  'sat-sarg': OVERLAY,
  hotspots: OVERLAY,
  inshore: OVERLAY,
  'cobia-run': OVERLAY,

  'hardbottom-line': { 'line-color': T('#4e342e', '#c8a99a', '#3e2723') },
  'reefzones-line': { 'line-color': T('#ad1457', '#ff6fa8', '#880e4f') },
  'oldgrounds-label': { 'text-color': T('#4a148c', '#e1bee7', '#000000'), 'text-halo-color': T('#ffffff', '#0d1418', '#ffffff') },
  'contours-casing': { 'line-color': T('#ffffff', '#0d1418', '#ffffff') },

  'structures-circle': {
    'circle-stroke-color': T('#ffffff', '#0d1418', '#000000'),
    'circle-stroke-width': T(['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.5], ['interpolate', ['linear'], ['zoom'], 5, 0.6, 10, 1.6], 2),
    'circle-radius': T(['interpolate', ['linear'], ['zoom'], 5, 3, 8, 4.5, 11, 6, 14, 9], ['interpolate', ['linear'], ['zoom'], 5, 3, 8, 4.5, 11, 6, 14, 9],
      ['interpolate', ['linear'], ['zoom'], 5, 3.5, 8, 5, 11, 7, 14, 10]),
  },
  'structures-label': {
    'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': T(1.8, 1.8, 3), 'layout:text-size': T(13, 13, 16),
  },
  'piers-circle': { 'circle-stroke-color': T('#ffffff', '#0d1418', '#000000') },
  'piers-label': { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': T(1.8, 1.8, 3), 'layout:text-size': T(13, 13, 16) },
  'tap-point': { 'circle-stroke-color': T('#000000', '#ffffff', '#000000') },
  'me-dot': { 'circle-color': T('#1e88e5', '#4da3ff', '#0047c2'), 'circle-stroke-color': T('#ffffff', '#0d1418', '#ffffff') },
  'me-acc': { 'fill-color': T('#1e88e5', '#4da3ff', '#0047c2') },

  // MPA / closed areas: brighter red and a dark halo at night
  'no-anchor-line': { 'line-color': T('#b26a00', '#ffb74d', '#7a4300') },
  'no-anchor-label': { 'text-color': T('#8a5000', '#ffcc80', '#6b3a00'), 'text-halo-color': HALO },
  'motor-zones-line': { 'line-color': T('#b26a00', '#ffb74d', '#7a4300') },
  'motor-zones-label': { 'text-color': T('#8a5000', '#ffcc80', '#6b3a00'), 'text-halo-color': HALO },
  'closed-areas-line': { 'line-color': T('#c62828', '#ff6b5f', '#b00000') },
  'closed-areas-label': { 'text-color': T('#b71c1c', '#ff8a80', '#b00000'), 'text-halo-color': HALO },

  // waypoints from GPX
  'gpx-label': { 'text-color': T('#0b1f2a', '#c4c9ce', '#000000'), 'text-halo-color': HALO, 'text-halo-width': T(2, 2, 3) },

  // temperature breaks
  // Sunlight: wider lines and casing so they hold up on bright water-temp colors
  'breaks-casing': { 'line-width': T(BRK_CASING, BRK_CASING, ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'key'], 9, 6], 10, ['case', ['get', 'key'], 11, 8]]) },
  'breaks-line': { 'line-width': T(BRK_LINE, BRK_LINE, ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'key'], 4.5, 3], 10, ['case', ['get', 'key'], 6, 4.5]]) },
  'breaks-line-minor': { 'line-width': T(BRK_MINOR, BRK_MINOR, ['interpolate', ['linear'], ['zoom'], 8, 3.2, 11, 4.5]) },
  // Night: light text on a dark halo instead of black on bright chips
  'breaks-label': {
    'text-color': T('#000000', ['case', ['get', 'key'], '#e3e6e9', '#f5d98a'], '#000000'),
    'text-halo-color': T(['case', ['get', 'key'], '#ffffff', '#ffe9a8'], '#111417', ['case', ['get', 'key'], '#ffffff', '#ffe9a8']),
  },

  // Gulf Stream: a lighter blue on the dark map so it stays visible; dark casing does the work on light maps
  'gs-edge': { 'line-color': T('#4d7cff', '#7a9dff', '#2f5fe6') },
  'gs-fill': { 'fill-color': T('#4d7cff', '#7a9dff', '#4d7cff') },
  'gs-edge-casing': { 'line-color': T('#0a1a40', '#050b1c', '#000000') },

  // sea surface height lines: wider in direct sun
  'ssh-casing': { 'line-width': T(4.6, 4.6, 6.5) },
  'ssh-line': { 'line-width': T(2.2, 2.2, 3.4) },

  // trolling route: cyan with a dark casing reads on both
  'route-casing': { 'line-color': T('#00222b', '#00151b', '#000000') },
  'route-runin': { 'line-color': T('#00222b', '#7fdcea', '#000000') },
  'route-pts': {
    'circle-color': T(['match', ['get', 'kind'], 'start', '#003c9e', 'end', '#003c9e', '#00e5ff'], '#00e5ff',
      ['match', ['get', 'kind'], 'start', '#000000', 'end', '#000000', '#00e5ff']),
    'circle-stroke-color': T('#00222b', '#00151b', '#000000'),
  },
  'route-pt-label': { 'text-color': T(['match', ['get', 'kind'], 'start', '#fff', 'end', '#fff', '#00222b'], '#00222b', ['match', ['get', 'kind'], 'start', '#fff', 'end', '#fff', '#000']) },
  'route-leg-label': { 'text-color': T('#000000', '#bff7ff', '#000000'), 'text-halo-color': T('#bff7ff', '#00151b', '#ffffff') },

  // measure tool
  'measure-line-casing': { 'line-color': T('#ffffff', '#111417', '#ffffff') },
  'measure-line': { 'line-color': T('#e65100', '#ff9a4d', '#c43e00') },
  'measure-pts': { 'circle-stroke-color': T('#ffffff', '#111417', '#000000') },
  'measure-labels': { 'text-color': INK, 'text-halo-color': HALO },

  // top spot numbers: white chips with black rings on light maps, dark chips with white rings at night
  'topspots-outline': { 'circle-stroke-color': T('#000000', '#ffffff', '#000000') },
  'topspots-pts': { 'circle-color': T('#ffffff', '#1d1f22', '#ffffff'), 'circle-stroke-color': T('#000000', '#ffffff', '#000000') },
  'topspots-pts-num': { 'text-color': T('#000000', '#ffffff', '#000000') },

  // ages written on the cloud gaps in the water temp
  'sat-gaps-age': { 'text-color': T('#111111', '#e3e6e9', '#000000'), 'text-halo-color': HALO, 'text-halo-width': T(2, 2, 3) },
};

function same(a, b) { return JSON.stringify(a ?? null) === JSON.stringify(b ?? null); }

function applyTable(map, table, theme) {
  for (const [id, props] of Object.entries(table)) {
    if (!map.getLayer(id)) continue;
    for (const [key, vals] of Object.entries(props)) {
      const v = vals[theme] ?? vals.day;
      const isLayout = key.startsWith('layout:');
      const prop = isLayout ? key.slice(7) : key;
      try {
        const cur = isLayout ? map.getLayoutProperty(id, prop) : map.getPaintProperty(id, prop);
        if (same(cur, v)) continue;
        if (isLayout) map.setLayoutProperty(id, prop, v); else map.setPaintProperty(id, prop, v);
      } catch { /* property not valid for this layer type */ }
    }
  }
}

/**
 * themeMap(map, extra): keep the map in step with the theme. extra = more entries in the same shape
 * (app.js passes its contour and road colors, which are built with its own helpers).
 */
export function themeMap(map, extra = {}) {
  const table = { ...MAP_THEME, ...extra };
  let queued = false;
  const run = () => { queued = false; applyTable(map, table, getTheme()); };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  map.on('styledata', queue);
  document.addEventListener('themechange', run);
  whenReady(map, run);
  return { refresh: run };
}

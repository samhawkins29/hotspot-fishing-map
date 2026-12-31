import './calm.js'; // first: it tidies saved layer choices before anything reads them
import * as maplibregl from '../vendor/maplibre/maplibre-gl.mjs';
import { formatLatLon, circlePolygon, MS_TO_KN, distanceNM, bearingDeg } from './geo.js';
import { loadDepthGrid, depthAt, depthInfo } from './depth.js';
import { chartTemplate, CHART_PLAIN, initChartRetry, neverStretch, addChartUnder } from './chart-tiles.js';
import { initChartBackup } from './chart-backup.js';
import { BLANK_TILE, isReady, watchReady, whenReady } from './map-ready.js';
import { depthFine, depthNow, addBathyLayer } from './bathy.js';
import { dangerHTML, dangerNow } from './dangers.js';
import { addReliefLayer, surveyAt } from './relief.js';
import { initDepthBand, bandFor } from './depthband.js';
import { fishRulesReady, closedNow, keepAt, rulesStale, askWho, rulesFold, disclaimerHTML } from './fishrules.js';
import { setLanding, STATES, regionFor } from './staterules.js';
import { initRulesSheet } from './rules-sheet.js';
import { loadNoAnchor, noAnchorNote } from './no-anchor.js';
import { motorZoneNote, motorZoneNoteAt, showMotorZones } from './motor-zones.js';
import { initA11y } from './a11y.js';
import { closureFor, cardDate, keepOnDate, isoDate, opensAfter } from './closed-seasons.js';
import { watersOf, STATE_WATERS_ONLY } from './fishrank-engine.js';
import { buoyNow, userLimits } from './today.js';
import { makeLUT, readTwice, rgba } from './raster.js';
import { initWaterMask } from './watermask.js';
import { initWest, onWest } from './west.js';
import { initBayBottom, BAY_KEY, BAY_MIN_ZOOM } from './baybottom.js';
import { initSatellite } from './satellite.js';
import { initHotspots } from './hotspots.js';
import { createSearchPanel } from './panel.js';
import { initGPX, PIN_HEAD } from './gpx.js';
import { dotZooms } from './dots.js';
import { initSpots, parseLatLon } from './spots.js';
import { initMeasure } from './measure.js';
import { initBreaks } from './breaks.js';
import { ledgeBreaksForScoring } from './ledge.js';
import { initGulfStream } from './gulfstream.js';
import { initBottomTemp, bottomHTML } from './bottomtemp.js';
import { initOcean, HEIGHT_SWATCHES } from './ocean.js';
import { initRadar } from './radar.js';
import { initWarnings } from './warnings.js';
import { initRoute } from './route.js';
import { keepStack, switchPicture, onePicture, PICTURES } from './stack.js';
import { initTopSpots } from './topspots.js';
import { initFishWater } from './fish-water.js';
import { initInshore } from './inshore.js';
import { loadModInputs } from './modifiers.js';
import { initCobiaRun } from './cobia-run.js';
import { showSafetyNote } from './safety.js';
import { initBasemap, BASEMAP_CHOICES } from './basemap.js';
import { refreshBtnHTML, clockText, initStamps } from './refresh.js';
import { initCatchLog } from './catchlog.js';
import { initTripShare } from './tripshare.js';
import { REPORTS_URL } from './reports-url.js';
import { conditionsFor, distNM, buoyTempHTML, windHTML } from './conditions.js';
import { initViews, PRESET_VIEWS } from './views.js';
import { initRail } from './rail.js';
import { initPhoneScreen } from './phone-screen.js';
import { initLeaving } from './leaving.js';
import { PORTS, nearInlets, fromLabel, pickedInlet, outAtSea, pickInlet, startBox, wayIn } from './inlets.js';
import { initResume } from './resume.js';
import { brg3 } from './goto.js';
import { mountThemeSwitch, getTheme, startAutoNight } from './theme.js';
import { themeMap } from './map-theme.js';
import { hydrateIcons } from './icons.js';
import { mountNotesSwitch } from './notes.js'; // the "!" notes and their switch
import { initRamps } from './ramps.js';
import { initFishRank } from './fishrank.js';
import { initTideTable } from './tidetable.js';
import { initOffline, tileURL } from './offline.js';
import { initInstall } from './install.js';
import { initFloatPlan } from './floatplan.js';
import { initChecklist } from './checklist.js';
import { initLongTrip } from './longtrip.js';
import { initPiers, loadPiers, pierDots, PIER_COLORS } from './piers.js';
import { longTripExtra } from './longtrip-engine.js';
import { loadBoat, check as checkRange } from './boat.js';
import { setLongTrip } from './dayplan.js';
import { initTripPrep } from './tripprep.js';
import { initTripBar } from './tripbar.js';
import { initGuides } from './guides.js';
import { initBoatHelp } from './boathelp.js';
import { initRigs } from './rigs.js';
import { initCards } from './cards.js';
import { initMapTabs } from './map-tabs.js';
import { moreHTML } from './more.js';
import { restoreState } from './restore.js';
import { initOnWater } from './onwater.js';

hydrateIcons(); // line icons for every button, before anything else draws
let infoTap = 0; // counts taps and closes, so a tap card waiting for its depth knows it is out of date
let onWater = null; // js/onwater.js, set up after GPS below
const safetyShown = showSafetyNote(); // true when the start screen is up (first-run tips and Today wait for it)

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const START_CENTER = [-81.4, 30.4]; // Mayport
// Bounds centered on Mayport, wide enough to reach the Gulf Stream.
const START_BOUNDS = [[-83.4, 29.45], [-79.4, 31.35]];
// Upright tablet or phone (taller than wide): fit Mayport out to the Gulf Stream by width, coast to the west wall,
// instead of the landscape box that zoomed out to Hilton Head - Daytona (Samuel's back-check, Dec 21)
const START_BOUNDS_UPRIGHT = [[-81.6, 30.05], [-79.7, 30.75]];
const FLORIDA_BOUNDS = [[-90.5, 22.5], [-76.5, 32.5]];

// Roads, towns and state lines over land (Florida: data/land.json, FDOT; the states around it: data/land-near.json and data/west/land.json, USGS). Neutral slate grays so the land context
// reads clearly but never competes with the colored fishing layers on the water.
const ROAD_COLORS = { i: '#7f8d95', t: '#8a979e', u: '#9aa6ac', s: '#b3bcc1' }; // light: roads are context, the chart comes first
const ROAD_COLORS_HC = { i: '#000000', t: '#000000', u: '#212121', s: '#424242' };
const ROAD_COLORS_NIGHT = { i: '#8a949c', t: '#7d8790', u: '#6f7a83', s: '#5a646c' }; // dim: land is context, not the point
// Shore communities ("w") are usually printed on the NOAA chart already: on the chart base they hide close in,
// so the same name never appears twice.
// The chart prints those names only at harbor scale (zoom 13+), so below that they still show.
const townFilter = (chartShown) => ['all', ['has', 'n'], ['>=', ['zoom'], ['+', ['get', 'z'], ['case', ['has', 'c'], 1, 0]]], // small places one zoom later than their z
  ...(chartShown ? [['any', ['!', ['has', 'w']], ['<', ['zoom'], 13]]] : [])];
// State lines: long dash and dot, as on paper maps, darker than any road. The name of each state stands on its own side of the line.
const STATE_COLOR = '#37474f', STATE_COLOR_NIGHT = '#aab4bb';
const stateWidthExpr = (boost = 1) => ['interpolate', ['linear'], ['zoom'], 4, 1.2 * boost, 8, 2 * boost, 13, 3 * boost];
const STATE_DASH = [6, 2, 1.2, 2];
const STATE_OFFSET = ['match', ['get', 'a'], ...Object.entries({ left: [0.7, 0], 'bottom-left': [0.5, -0.5], bottom: [0, -0.5], 'bottom-right': [-0.5, -0.5], right: [-0.7, 0], 'top-right': [-0.5, 0.5], top: [0, 0.5] })
  .flatMap(([k, v]) => [k, ['literal', v]]), ['literal', [0.5, 0.5]]];
const TOWN_COLOR = ['case', ['==', ['get', 'c'], 2], '#455a64', '#1b1b1b'];
const roadColorExpr = (c) => ['match', ['get', 'k'], 'i', c.i, 't', c.t, 'u', c.u, c.s];
const roadWidthExpr = (boost = 1) => ['interpolate', ['linear'], ['zoom'],
  5, ['*', boost, ['match', ['get', 'k'], 'i', 1.2, 't', 1, 'u', 0.6, 0.4]],
  8, ['*', boost, ['match', ['get', 'k'], 'i', 2.4, 't', 2, 'u', 1.5, 0.9]],
  12, ['*', boost, ['match', ['get', 'k'], 'i', 4.5, 't', 4, 'u', 3.2, 2.2]],
  15, ['*', boost, ['match', ['get', 'k'], 'i', 7, 't', 6, 'u', 5, 3.5]]];
// Interstates from zoom 5, US highways from 6, state roads from 9.5 (the filter keeps the state map clean).
const ROAD_FILTER = ['any', ['match', ['get', 'k'], ['i', 't'], true, false],
  ['all', ['==', ['get', 'k'], 'u'], ['>=', ['zoom'], 6]],
  ['all', ['==', ['get', 'k'], 's'], ['>=', ['zoom'], 9.5]]];
// Cities sized by population; census places (c 1) and communities (c 2, from GNIS) are small and show close in.
const townSizeExpr = (add = 0) => ['case', ['has', 'c'], ['match', ['get', 'c'], 1, 12.5 + add, 12 + add],
  ['interpolate', ['linear'], ['get', 'p'], 3000, 12.5 + add, 50000, 14 + add, 300000, 17 + add]];
// Lower sorts first and wins a label collision: biggest city, then census places, then communities.
const TOWN_SORT = ['+', ['*', ['coalesce', ['get', 'c'], 0], 10000000], ['-', 0, ['get', 'p']]];

const CONTOUR_COLORS = { 100: '#1f9e89', 200: '#1565c0', 600: '#6a1b9a', 1000: '#c2185b', 1500: '#e65100' };
const CONTOUR_COLORS_HC = { 100: '#00796b', 200: '#0d47a1', 600: '#4a148c', 1000: '#880e4f', 1500: '#bf360c' };
// Night: the same hues, lighter, so they read on the darkened chart
const CONTOUR_COLORS_NIGHT = { 100: '#45d1b4', 200: '#6eaaff', 600: '#c393ff', 1000: '#ff7db4', 1500: '#ffa65c' };
const CATEGORY_COLORS = {
  artificial_reef: '#ff7a00',
  wreck: '#d62828',
  obstruction: '#5c6770',
  natural_bottom: '#2b9348',
  platform: '#0b7285',
  fish_buoy: '#b8860b',
};
const CATEGORY_LABELS = {
  artificial_reef: 'Artificial reef',
  wreck: 'Wreck',
  obstruction: 'Obstruction',
  natural_bottom: 'Natural bottom',
  platform: 'Oil or gas rig',
  fish_buoy: 'Fish buoy (FAD)',
};

// Rainbow depth shading (log depth scale, so the 30-600 ft fishing range gets most of the colors)
const DEPTH_SHADE_KEY = [[10, '#d7191c'], [30, '#f46d43'], [60, '#fdae61'], [100, '#e6f598'], [150, '#66c2a5'], [200, '#26a6c9'], [300, '#3a7bd5'], [600, '#3f3fb8'], [1500, '#5a1f9a'], [3000, '#2b0a4f']];
const DS_MIN = Math.log10(10), DS_MAX = Math.log10(3000);
const depthShadeLUT = makeLUT(DEPTH_SHADE_KEY.map(([ft, c]) => [(Math.log10(ft) - DS_MIN) / (DS_MAX - DS_MIN), c]), 255);
function depthShadeColor(ft, shade) {
  const t = (Math.log10(Math.max(10, Math.min(3000, ft))) - DS_MIN) / (DS_MAX - DS_MIN);
  const c = depthShadeLUT[Math.round(t * 255)];
  // slopes facing the light get lighter, slopes facing away darker
  const lit = (v) => (shade > 0 ? v + (255 - v) * 0.6 * shade : v * (1 + 0.65 * shade));
  return rgba(lit(c & 255), lit((c >> 8) & 255), lit((c >> 16) & 255));
}
function renderDepthShade() {
  if (map.getLayer('depthshade')) return;
  addBathyLayer(maplibregl, map, 'depthshade', depthShadeColor, 'hardbottom-fill');
  const l = LAYERS.find((x) => x.id === 'depthshade');
  if (l) applyLayer(l);
}

function renderRelief() {
  if (map.getLayer('relief')) return;
  addReliefLayer(maplibregl, map, 'relief', map.getLayer('hardbottom-fill') ? 'hardbottom-fill' : undefined);
  const l = LAYERS.find((x) => x.id === 'relief');
  if (l) applyLayer(l);
}

// 1963 fishing grounds (data/old-grounds.json), by the kind of boat that worked them
const GROUND_KINDS = { party: 'Party boat (headboat)', charter: 'Charter boat', commercial: 'Commercial boat' };
const GROUND_COLORS = { party: '#8e24aa', charter: '#00838f', commercial: '#6d4c41' };
const groundColorExpr = () => ['match', ['get', 'kind'], 'party', GROUND_COLORS.party, 'charter', GROUND_COLORS.charter, GROUND_COLORS.commercial];

// Layer registry: one entry per toggle/opacity row in the Layers panel.
const LAYERS = [
  {
    id: 'chart', label: 'NOAA nautical chart', on: true, opacity: 1,
    hint: 'Depths in feet, channels, buoys, wrecks and hazards',
    parts: [['chart', 'raster-opacity', 1]],
  },
  {
    id: 'land', label: 'Roads, towns, state lines', on: true, opacity: 1,
    hint: 'To see where you are. Not whose fishing rules count on the water',
    get swatches() { const c = { day: ROAD_COLORS, night: ROAD_COLORS_NIGHT, sun: ROAD_COLORS_HC }[getTheme()];
      return [{ label: 'Interstate, toll road', color: c.i, line: true }, { label: 'US highway', color: c.u, line: true }, { label: 'State road', color: c.s, line: true }, { label: 'State line', color: { day: STATE_COLOR, night: STATE_COLOR_NIGHT, sun: '#000000' }[getTheme()], line: true }]; },
    parts: [['land-road-casing', 'line-opacity', 0.9], ['land-road', 'line-opacity', 1],
      ['land-state-casing', 'line-opacity', 0.8], ['land-state', 'line-opacity', 1], ['land-state-label', 'text-opacity', 1],
      ['land-road-label', 'text-opacity', 1], ['land-town', 'text-opacity', 1]],
  },
  {
    id: 'contours', label: 'Depth lines', on: true, opacity: 1,
    hint: 'Find ledges and drop-offs',
    note: 'Each line joins spots with the same depth: 100, 200, 600, 1000 and 1500 ft, plus thin 30, 60, 150, 300 and 400 ft lines when you zoom in close. Lines close together mean a steep drop; far apart means flat bottom. Anglers use them to find ledges and to stay in the depth a fish likes. The lines are held to NOAA\'s chart, but right beside channels and reef edges they can still be 10 to 20 ft off, so go by your sounder there. Marine charts show depth so a captain can see where the water gets shallow and not run aground.',
    get swatches() { return Object.entries({ day: CONTOUR_COLORS, night: CONTOUR_COLORS_NIGHT, sun: CONTOUR_COLORS_HC }[getTheme()]).map(([d, c]) => ({ label: `${d} ft`, color: c, line: true })); },
    parts: [['contours-casing', 'line-opacity', 0.8], ['contours-line', 'line-opacity', 1], ['contours-label', 'text-opacity', 1],
      ['contours-minor', 'line-opacity', 0.9], ['contours-minor-label', 'text-opacity', 1]],
  },
  {
    id: 'depthshade', label: 'Bottom depth', on: false, opacity: 0.7,
    hint: 'The shape of the bottom, in color',
    note: 'Bathymetry is a map of the sea floor, like the hills and valleys on land. Red and yellow are shallow, green is around 100-200 ft, blue and purple are deep, and the shading shows slopes. Use it to spot ledges, humps, holes and the edge of the shelf at a glance. Marine charts show depth so boats do not run aground; they only tint the shallow water blue. This one is made for reading the bottom, not for judging safe water: colors are averages, so a tap can read shallower. It comes from NOAA surveys in squares about 200 yards wide out to 1,200 ft and half a mile wide past that, so a small ledge or a single wreck will not show.',
    swatches: DEPTH_SHADE_KEY.map(([ft, c]) => ({ label: `${ft} ft`, color: c })),
    parts: [['depthshade', 'raster-opacity', 1]],
    render: renderDepthShade,
  },
  {
    id: 'relief', label: 'Shaded relief (ledges and humps)', on: false, opacity: 1,
    hint: 'Ledges, humps and holes in 3D shading',
    alert: 'Blank water has no detailed survey. It does not mean flat bottom.',
    note: 'Light and shadow show the shape of the bottom, as if the sun shone from the top left. A hump or ledge has a light side and a dark side; a faint gray wash is flat bottom that was surveyed. Reefs and ledges are where snapper and grouper live, so look for rough patches and long edges, then check them on your sounder. Works best zoomed in, and over Bottom depth. Marine charts give depths as numbers and lines, not shading. Made from NOAA and USGS sonar and laser surveys since 2000, in squares about 30 to 55 ft wide, and ship sonar passes in squares about 300 ft wide in deeper water. Straight stripes are survey tracks, not bottom. It shows the bottom on the day it was surveyed, and small wrecks may not show.',
    swatches: [{ label: 'Faces the light, or high', color: '#ffffff' }, { label: 'Flat, surveyed', color: '#d5d9dc' }, { label: 'In shadow, or low', color: '#2a2f33' }],
    parts: [['relief', 'raster-opacity', 1]],
    render: renderRelief,
  },
  {
    id: 'depthband', label: 'Highlight a depth range', on: false, opacity: 0.4,
    hint: 'Light up only the depths you want to fish',
    note: 'Colors only the water between two depths, such as 90 to 120 ft, so you can see at a glance where to run. It starts with the best depth for the fish on your map; tap + and - to set your own.',
    parts: [['depthband', 'raster-opacity', 1]],
    render: () => { depthBand.render(); applyLayer(LAYERS.find((x) => x.id === 'depthband')); },
    get attach() { return depthBand.el; },
    onApply: () => depthBand?.sync(),
  },
  {
    id: 'structures', label: 'Reefs, wrecks and structure', on: true, opacity: 1,
    hint: 'Things on the bottom that hold fish',
    note: 'Reefs and wrecks give fish a place to feed and hide, and draw snapper, grouper and jacks. Marine charts show wrecks and obstructions because they can be a danger to boats. Here: FWC artificial reefs plus charted wrecks, obstructions and natural bottom, all of Florida. Zoomed out you see some of the dots, so the map stays readable; zoom in and they all show. Wrecks that are always dry or awash are left off. Tap a dot for details.',
    swatches: Object.entries(CATEGORY_COLORS).map(([k, c]) => ({ label: CATEGORY_LABELS[k], color: c })),
    parts: [['structures-circle', 'circle-opacity', 1], ['structures-circle', 'circle-stroke-opacity', 1], ['structures-label', 'text-opacity', 1]],
  },
  {
    id: 'piers', label: 'Fishing piers', on: false, opacity: 1,
    hint: 'Where to fish without a boat',
    note: 'Public fishing piers, jetties and fishing bridges from Florida to Texas. Tap a dot to see if it is open, what it costs and what people catch there.',
    swatches: [{ label: 'Salt water', color: PIER_COLORS.salt }, { label: 'Fresh water', color: PIER_COLORS.fresh }, { label: 'Closed', color: PIER_COLORS.shut }],
    lazy: 'data/piers.json', load: loadPiers, toDots: pierDots, // Florida's file and the other states' together
    parts: [['piers-circle', 'circle-opacity', 1], ['piers-circle', 'circle-stroke-opacity', 1], ['piers-label', 'text-opacity', 1]],
  },
  {
    id: 'baybottom', label: 'Grass, oysters and marsh', on: false, opacity: 0.85,
    hint: 'What bay fish hold on. Zoom in on a bay',
    note: 'Trout, redfish and flounder feed along grass beds, oyster reefs, marsh edges and drop-offs. This colors them in every bay from Florida to Texas, in squares of about 200 yards. Tap a spot to see how far the nearest ones are. Some of the maps are 10 to 30 years old and storms move grass and kill reefs, so look before you count on one. Oyster reefs can stand just under the surface: go slow. From state and NOAA maps.',
    swatches: BAY_KEY,
    parts: [['bay-bottom', 'raster-opacity', 1]],
    render: () => bayBottom?.update(),
    follows: true, // drawn for what is on screen, so switching it on draws it again
  },
  {
    id: 'hardbottom', label: 'Hard bottom and coral', on: false, opacity: 0.8,
    hint: 'Natural rock where reef fish live',
    note: 'Shaded areas are natural rock, live bottom and coral, where many snapper and grouper live. Marine charts mark the bottom type too, with short letters such as S for sand or Co for coral, because captains need to know it when they pick a place to anchor. Please anchor in sand, not on coral. From FWC-FWRI maps of all Florida. Large file, loads when switched on.',
    lazy: 'data/hardbottom.json',
    parts: [['hardbottom-fill', 'fill-opacity', 0.45], ['hardbottom-line', 'line-opacity', 1]],
  },
  {
    id: 'reefzones', label: 'Fish havens and permitted reef areas', on: false, opacity: 0.8,
    hint: 'Zones where artificial reefs may be built',
    note: 'A fish haven is a place where rock, concrete, old boats and the like are put down as shelter for fish. Look for the material on your sounder. Marine charts outline these areas because it sticks up off the bottom and can get in the way of boats; some list a minimum depth. From NOAA charts.',
    lazy: 'data/reef_zones.json',
    parts: [['reefzones-fill', 'fill-opacity', 0.25], ['reefzones-line', 'line-opacity', 1]],
  },
  {
    id: 'oldgrounds', label: 'Old fishing grounds (1963)', on: false, opacity: 1,
    hint: 'Where captains fished in 1963',
    note: 'A history layer for ideas on where to look, taken from a survey, not from marine charts. 187 grounds that party, charter and commercial captains named in a 1963 Florida state survey. Tap one for the fish, depth, bottom and best season back then. The boxes are rough areas, not exact spots.',
    get swatches() { return Object.entries(GROUND_KINDS).map(([k, label]) => ({ label, color: GROUND_COLORS[k], line: true })); },
    lazy: 'data/old-grounds.json',
    parts: [['oldgrounds-fill', 'fill-opacity', 0.12], ['oldgrounds-line', 'line-opacity', 1], ['oldgrounds-label', 'text-opacity', 1]],
  },
];

let depthBand = null;
const STORE_KEY = 'hotspot.settings.v1';
const settings = loadSettings();

function loadSettings() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
function saveSettings() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch { /* storage full or blocked */ }
}
settings.layers = settings.layers || {};
settings.basemap = { mode: 'chart', overlay: 0, lastPhoto: 'photo', sharp: true, off: [], ...(settings.basemap || {}) }; // sharp: which chart; off: its details switched off
if (!settings.basemap.sharpFirst) settings.basemap.sharp = settings.basemap.sharpFirst = true; // once: the sharp chart is the first choice since Dec 28 2026, and every device had the old one saved
for (const l of LAYERS) {
  if (l.id === 'chart') continue; // the chart follows the base map picker (syncChart)
  const s = settings.layers[l.id];
  if (s) { l.on = !!s.on; l.opacity = typeof s.opacity === 'number' ? s.opacity : l.opacity; }
}

const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------
const emptyFC = { type: 'FeatureCollection', features: [] };
// MapLibre needs an absolute glyph URL; build it by hand so the {tokens} stay unescaped.
const glyphsUrl = new URL('.', document.baseURI).href + 'vendor/fonts/{fontstack}/{range}.pbf';

const resume = initResume();
// a shared link shows its own water
const lastPlace = resume.start?.center && !/share=/.test(location.hash) ? { center: resume.start.center, zoom: resume.start.zoom } : null;

const map = new maplibregl.Map({
  container: 'map',
  ...(lastPlace || (window.innerHeight > window.innerWidth * 1.15
    ? { bounds: startBox(START_BOUNDS_UPRIGHT) || START_BOUNDS_UPRIGHT, fitBoundsOptions: { padding: { left: window.innerWidth >= 700 ? 90 : 0, right: 10, top: 10, bottom: 10 } } } // clear of the rail
    : { bounds: startBox(START_BOUNDS) || START_BOUNDS })),
  maxBounds: [[-100, 15], [-65, 40]],
  minZoom: 4,
  maxZoom: 17,
  dragRotate: false,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: { compact: true, customAttribution: 'NOAA, FWC, FWRI' },
  style: {
    version: 8,
    glyphs: glyphsUrl,
    sources: {
      chart: { type: 'raster', tiles: [BLANK_TILE], tileSize: 256, minzoom: 3, maxzoom: 17, attribution: 'NOAA Office of Coast Survey' },
      contours: { type: 'geojson', data: emptyFC },
      land: { type: 'geojson', data: emptyFC, attribution: 'Land: FDOT, USGS, Census' },
      structures: { type: 'geojson', data: emptyFC },
      hardbottom: { type: 'geojson', data: emptyFC },
      reefzones: { type: 'geojson', data: emptyFC },
      oldgrounds: { type: 'geojson', data: emptyFC },
      piers: { type: 'geojson', data: emptyFC },
      me: { type: 'geojson', data: emptyFC },
      meAcc: { type: 'geojson', data: emptyFC },
      tap: { type: 'geojson', data: emptyFC },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#cfe3ee' } },
      { id: 'chart', type: 'raster', source: 'chart', layout: { visibility: settings.basemap.sharp ? 'none' : 'visible' }, paint: { 'raster-opacity': 1, 'raster-fade-duration': 0 } },
      {
        id: 'land-road-casing', type: 'line', source: 'land', filter: ['all', ['has', 'k'], ROAD_FILTER],
        layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['match', ['get', 'k'], 'i', 4, 't', 3, 'u', 2, 1] },
        paint: { 'line-color': '#ffffff', 'line-opacity': 0.9, 'line-gap-width': roadWidthExpr(), 'line-width': 1.5 },
      },
      {
        id: 'land-road', type: 'line', source: 'land', filter: ['all', ['has', 'k'], ROAD_FILTER],
        layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['match', ['get', 'k'], 'i', 4, 't', 3, 'u', 2, 1] },
        paint: { 'line-color': roadColorExpr(ROAD_COLORS), 'line-width': roadWidthExpr() },
      },
      { id: 'land-state-casing', type: 'line', source: 'land', filter: ['has', 'b'], layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-opacity': 0.8, 'line-width': stateWidthExpr(2.4) } },
      { id: 'land-state', type: 'line', source: 'land', filter: ['has', 'b'], layout: { 'line-join': 'round' }, paint: { 'line-color': STATE_COLOR, 'line-width': stateWidthExpr(), 'line-dasharray': STATE_DASH } },
      { id: 'hardbottom-fill', type: 'fill', source: 'hardbottom', minzoom: 6, paint: { 'fill-color': '#8d6e63', 'fill-opacity': 0.4 } },
      { id: 'hardbottom-line', type: 'line', source: 'hardbottom', minzoom: 8, paint: { 'line-color': '#4e342e', 'line-width': 0.8 } },
      { id: 'reefzones-fill', type: 'fill', source: 'reefzones', paint: { 'fill-color': '#d81b60', 'fill-opacity': 0.2 } },
      { id: 'reefzones-line', type: 'line', source: 'reefzones', paint: { 'line-color': '#ad1457', 'line-width': 1.5, 'line-dasharray': [3, 2] } },
      { id: 'oldgrounds-fill', type: 'fill', source: 'oldgrounds', minzoom: 6, paint: { 'fill-color': groundColorExpr(), 'fill-opacity': 0.12 } },
      { id: 'oldgrounds-line', type: 'line', source: 'oldgrounds', minzoom: 6, paint: { 'line-color': groundColorExpr(), 'line-width': 2, 'line-dasharray': [4, 2] } },
      {
        id: 'oldgrounds-label', type: 'symbol', source: 'oldgrounds', minzoom: 9, filter: ['has', 'name'],
        layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-max-width': 9 },
        paint: { 'text-color': '#4a148c', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
      },
      {
        id: 'contours-minor', type: 'line', source: 'contours', minzoom: 11, // the chart prints its own depths: thin lines only close in
        filter: ['has', 'minor'],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#4d6a78', 'line-opacity': 0.9, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 13, 1.4] },
      },
      {
        id: 'contours-casing', type: 'line', source: 'contours', filter: ['!', ['has', 'minor']],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-opacity': 0.8, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 3, 9, 4.2, 13, 5.6] },
      },
      {
        id: 'contours-line', type: 'line', source: 'contours', filter: ['!', ['has', 'minor']],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': contourColorExpr(CONTOUR_COLORS), 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 9, 1.8, 13, 2.6] },
      },
      {
        id: 'contours-minor-label', type: 'symbol', source: 'contours', minzoom: 11.5, filter: ['has', 'minor'],
        layout: {
          'symbol-placement': 'line', 'symbol-spacing': 450,
          'text-field': ['concat', ['to-string', ['get', 'depth_ft']], ' ft'],
          'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-max-angle': 35,
        },
        paint: { 'text-color': '#37505c', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
      },
      {
        id: 'contours-label', type: 'symbol', source: 'contours', minzoom: 6.5, filter: ['!', ['has', 'minor']],
        layout: {
          'symbol-placement': 'line', 'symbol-spacing': 350,
          'text-field': ['concat', ['to-string', ['get', 'depth_ft']], ' ft'],
          'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-max-angle': 35,
        },
        paint: { 'text-color': contourColorExpr(CONTOUR_COLORS), 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
      },
      // Land labels sit below every fishing layer's labels, so a reef or hot spot name always wins a collision.
      {
        id: 'land-road-label', type: 'symbol', source: 'land', minzoom: 7,
        filter: ['all', ['has', 'k'], ['any', ['match', ['get', 'k'], ['i', 't'], true, false],
          ['all', ['==', ['get', 'k'], 'u'], ['>=', ['zoom'], 9]], ['all', ['==', ['get', 'k'], 's'], ['>=', ['zoom'], 10]]]],
        layout: {
          'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'r'],
          'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'k'], 'i', 14, 't', 13, 'u', 13, 12],
          'text-max-angle': 30, 'text-padding': 4, 'text-optional': true,
          'symbol-sort-key': ['match', ['get', 'k'], 'i', 1, 't', 2, 'u', 3, 4],
        },
        paint: { 'text-color': roadColorExpr(ROAD_COLORS), 'text-halo-color': '#ffffff', 'text-halo-width': 2.2 },
      },
      {
        // Town names: bigger towns show sooner (z = zoom they appear at) and win when labels collide.
        id: 'land-town', type: 'symbol', source: 'land', filter: townFilter(true),
        layout: {
          'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': townSizeExpr(),
          'text-max-width': 8, 'text-padding': 3, 'symbol-sort-key': TOWN_SORT,
        },
        paint: { 'text-color': TOWN_COLOR, 'text-halo-color': '#ffffff', 'text-halo-width': 2.2 },
      },
      {
        id: 'land-state-label', type: 'symbol', source: 'land', filter: ['all', ['has', 's'], ['>=', ['zoom'], ['get', 'z']]],
        layout: {
          'text-field': ['upcase', ['get', 's']], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-letter-spacing': 0.12, 'text-max-width': 20,
          'text-anchor': ['get', 'a'], 'text-offset': STATE_OFFSET, 'text-padding': 6, 'symbol-sort-key': ['get', 'z'],
        },
        paint: { 'text-color': STATE_COLOR, 'text-halo-color': '#ffffff', 'text-halo-width': 2.2 },
      },
      { id: 'tap-point', type: 'circle', source: 'tap', paint: { 'circle-radius': 7, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#000', 'circle-stroke-width': 3 } },
      {
        // farther out than zoom 9 they thin out (js/dots.js: all 1,000 buried the breaks and the Gulf Stream); wrecks that are always
        // dry or awash, and wrecks/obstructions on land or in rivers without chart depth, are not drawn (hide: 1)
        id: 'structures-circle', type: 'circle', source: 'structures', filter: ['all', ['!=', ['get', 'hide'], 1], ['>=', ['zoom'], ['get', 'z']], ['any', ['!=', ['get', 'category'], 'obstruction'], ['>=', ['zoom'], 11]]],
        paint: {
          'circle-color': ['match', ['get', 'category'],
            'artificial_reef', CATEGORY_COLORS.artificial_reef,
            'wreck', CATEGORY_COLORS.wreck,
            'obstruction', CATEGORY_COLORS.obstruction,
            'natural_bottom', CATEGORY_COLORS.natural_bottom,
            'platform', CATEGORY_COLORS.platform,
            'fish_buoy', CATEGORY_COLORS.fish_buoy, '#888'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 3, 8, 4.5, 11, 6, 14, 9], // js/map-theme.js sets it per look
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 0.6, 11, 1.5],
        },
      },
      {
        id: 'structures-label', type: 'symbol', source: 'structures', minzoom: 11.5,
        filter: ['all', ['has', 'name'], ['!=', ['slice', ['get', 'name'], 0, 8], 'Charted '], ['!=', ['get', 'name'], 'Foul ground'], ['!=', ['get', 'name'], 'Obstruction'], ['!=', ['get', 'name'], 'Mapped live bottom'], ['!=', ['get', 'hide'], 1]],
        layout: {
          'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13,
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 1.1, 'text-justify': 'auto', 'text-max-width': 10, 'text-optional': true,
        },
        paint: { 'text-color': '#1a1a1a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.8 },
      },
      {
        id: 'piers-circle', type: 'circle', source: 'piers',
        paint: {
          'circle-color': ['match', ['get', 'look'], 'salt', PIER_COLORS.salt, 'fresh', PIER_COLORS.fresh, PIER_COLORS.shut],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 2.5, 8, 5, 11, 8, 14, 11],
          'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 2],
        },
      },
      {
        id: 'piers-label', type: 'symbol', source: 'piers', minzoom: 10.5,
        layout: {
          'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13,
          'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true,
        },
        paint: { 'text-color': '#1a1a1a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.8 },
      },
      { id: 'me-acc', type: 'fill', source: 'meAcc', paint: { 'fill-color': '#1e88e5', 'fill-opacity': 0.15 } },
      {
        id: 'me-dot', type: 'circle', source: 'me',
        paint: { 'circle-radius': 9, 'circle-color': '#1e88e5', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 },
      },
      {
        id: 'me-arrow', type: 'symbol', source: 'me', filter: ['has', 'heading'],
        layout: {
          'icon-image': 'me-arrow', 'icon-size': 1, 'icon-rotate': ['get', 'heading'],
          'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
        },
      },
    ],
  },
});
// the file that draws the map was dropped on the way: without it the screen stays empty (index.html, docs/OFFLINE.md)
// Only until the first drawing: MapLibre says the same for any later mistake in that file.
let drawnOnce = false;
map.once('load', () => { drawnOnce = true; });
map.on('error', (e) => { if (!drawnOnce && /Worker failed to load/.test(e.error?.message)) window.helperMissing?.('The map'); });
watchReady(map);
// Highlight a depth range (Layers): follows the fish on the map, or a range you set (js/depthband.js)
depthBand = initDepthBand({
  map, maplibregl,
  isOn: () => LAYERS.find((l) => l.id === 'depthband').on,
  beforeId: () => (map.getLayer('hardbottom-fill') ? 'hardbottom-fill' : undefined),
  fish: () => {
    if (!hotspots?.item.on) return [];
    const c = map.getCenter(), sea = hotspots.seasonAt(c.lng, c.lat);
    return hotspots.selected.map((id) => ({ id, name: (sea.names?.[id] || hotspots.speciesName(id)).replace(/\s*\(.*\)$/, ''), band: bandFor(hotspots.rawOf(id), sea.region) }));
  },
});
initWaterMask(map); // clip color layers to water (data/water/)
map.once('style.load', () => keepStack(map)); // every layer in its place, whichever file adds it (js/stack.js)

function contourColorExpr(colors) {
  return ['match', ['get', 'depth_ft'], 100, colors[100], 200, colors[200], 600, colors[600], 1000, colors[1000], 1500, colors[1500], '#333'];
}

map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'nautical', maxWidth: 160 }), 'bottom-left');

let basemap = null;
let catchLog = null;
let tripSheets = []; // Before you go sheets (float plan, checklist): closed when another panel opens
let topSpots = null; // Top spots card API (js/topspots.js)
let fishWater = null; // which water each fish is really caught in (js/fish-water.js), null until its two small files are in
let satSeen = null; // satellite update the breaks and Gulf Stream were loaded from
let bayBottom = null, sat = null, hotspots = null, inshore = null, gpx = null, spots = null, measure = null, panel = null, breaks = null, route = null, cobiaRun = null, gulfStream = null, bottomTemp = null, ocean = null, radar = null, warnings = null;

// Phone width: the data credits start folded behind the ⓘ instead of wrapping over the map (tap ⓘ to read them)
function foldCredits() {
  if (document.documentElement.dataset.layout !== 'phone') return;
  const a = document.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact');
  a?.classList.remove('maplibregl-compact-show');
  a?.removeAttribute('open');
}
whenReady(map, foldCredits);
new MutationObserver(foldCredits).observe(document.documentElement, { attributes: true, attributeFilter: ['data-layout'] }); // a window made narrow
// A laptop's touchpad enlarges the whole page when two fingers land on the bar or a panel. While it is enlarged, a pinch over the map
// works on the page too, so pinching the other way anywhere brings everything back.
map.getContainer().addEventListener('wheel', (e) => { if (e.ctrlKey && window.visualViewport?.scale > 1.02) e.stopPropagation(); }, { capture: true, passive: true });
// New water data or breaks: score the hot spots again. Before they are up (the app is still opening) it is only noted.
let rescoreLate = false;
let opening = true; // until the fish list and hot spots are up (or failed)
function rescore() { if (hotspots) hotspots.refresh(); else rescoreLate = true; }
map.on('load', async () => {
  neverStretch(map);
  addChartUnder(maplibregl, map);
  bayBottom = initBayBottom(map, { beforeLayerId: map.getLayer('contours-casing') ? 'contours-casing' : undefined, getLayer: () => LAYERS.find((l) => l.id === 'baybottom') });
  initWest(map); // the Gulf west of Florida is only read once it is on screen
  const noaa = initChartRetry(map, tileURL); // chart pieces that don't come are asked for again
  chartBackup = initChartBackup({ // and when they still don't, the other chart stands in
    map, noaaLate: noaa.late, sharpHole: () => sharpChart?.hole() || 0, noaaURLs: (t) => [chartTemplate(), CHART_PLAIN].map((u) => tileURL(u, t)),
    on: () => LAYERS.find((x) => x.id === 'chart').on, showsSharp, pickedSharp: () => settings.basemap.sharp, loading: () => wantSharp() && !sharpChart,
    getSharp: async () => { await loadSharp(); if (!sharpChart) throw new Error('no sharp chart'); return sharpChart; },
    show: (sharp) => { standIn = sharp !== settings.basemap.sharp; sharpFailed = false; syncChart(); renderMapsMenu(); return standIn; },
  });
  map.getSource('chart').setTiles([chartTemplate()]); // nothing below waits for the chart (js/map-ready.js)
  map.addImage('me-arrow', makeArrowImage(), { pixelRatio: 2 });
  basemap = initBasemap(map, { beforeId: 'chart', mode: settings.basemap.mode, onChange: () => { syncChart(); syncQuick(); renderMapsMenu(); } });
  if (basemap.mode !== 'chart') basemap.set(basemap.mode);
  applyAllLayers();
  themeMap(map, appMapTheme());
  loadData();

  sat = initSatellite(map, {
    beforeLayerId: 'contours-casing',
    onChange: (why) => { if (why === 'refresh') satSeen = null; rescore(); inshore?.refresh?.(); cobiaRun?.refresh(); if (why === 'init' || why === 'refresh') offline?.warm(); },
    refreshAll, onChecked: () => { if (!$('#maps-menu').hidden) renderMapsMenu(); },
    onGaps: (on) => panel?.updateItem('filled', { on }), // the switch in the top label and the row in Layers agree
  });
  initStamps(() => sat.inputAge());
  sat.renderControls(satFold.querySelector('.sat-fold-body'));
  sat.renderAgeBadge($('#sat-badge'));
  gpx = initGPX(map, { onShow: () => panel?.updateItem('gpx', { on: true }) });
  spots = initSpots({
    map, gpx, getMyPosition: () => myPosition, depthNow,
    beforeOpen: () => { closeMenus(); for (const id of Object.keys(PANELS)) togglePanel(id, false); views.close(); ramps.close(); closeTrip(spots); },
    show: (p) => { const w = gpx.getWaypoints().find((x) => x.uid === p.uid); goToPlace({ lon: p.lon, lat: p.lat, zoom: 11, wpt: w }); },
    toast: (t, action) => onWater?.toast(t, action),
  });
  tripSheets.push(spots);
  $('#tm-spots')?.addEventListener('click', () => spots.open());
  gpx.renderImportButton($('#gpx-slot'));
  const gb = $('#gpx-slot .gpx-import');
  if (gb) { gb.className = 'tm-item gpx-import'; gb.id = 'btn-gpx-import'; gb.innerHTML = '<span class="tm-ico">⇪</span>Load waypoints (GPX file)'; }
  const gr = $('#gpx-slot .gpx-remove');
  if (gr) { gr.className = 'tm-item gpx-remove'; gr.innerHTML = '<span class="tm-ico">🗑</span>Remove all my spots'; }
  measure = initMeasure(map, { getMyPosition: () => myPosition });
  const mb = measure.renderButton($('#measure-slot'));
  mb.className = 'tm-item measure-btn';
  mb.id = 'btn-measure';
  mb.innerHTML = '<span class="tm-ico">📏</span>Measure distance';
  mb.addEventListener('click', () => { if (measure.isActive()) closeMenus(); });
  new MutationObserver(syncQuick).observe(mb, { attributes: true, attributeFilter: ['aria-pressed'] });
  catchLog = initCatchLogUI();
  renderMapsMenu();
  initBreaksAndRoute();
  buildPanel();
  breaks?.onChange(rescore);
  try {
    hotspots = await initHotspots(map, {
      structures: loadStructures(),
      // under the trolling breaks and route so the route line stays readable on the heat map
      beforeLayerId: map.getLayer('breaks-casing') ? 'breaks-casing' : 'tap-point',
      getInputs: async () => {
        const r = await sat.getHotspotInputs();
        const mi = await loadModInputs(r.manifest); // SST history and red tide samples (written modifiers)
        return {
          sstHist: mi.sstHist, sstDate: r.sst?.time ? String(r.sst.time).slice(0, 10) : null, redTide: mi.redTide,
          sst: r.sst?.grid || null,
          front: r.front?.grid || null,
          chl: r.chl?.grid || null,
          edge: r.edge?.grid || null,
          chlAgeDays: r.chl?.time ? (Date.now() - Date.parse(r.chl.time)) / 864e5 : null,
          // cloud gaps in that image: newest older daily chlorophyll per spot ({ grid, lag hours }) and the image time
          chlBack: r.chlBack || null, chlTime: r.chl?.time || null,
          // temperature breaks that cross the shelf-edge ledge (wahoo boost)
          // (not on readings over 36 h old: the boost would point at where the break was days ago)
          ledgeBreaks: ledgeBreaksForScoring(breaks?.ledgeSegments, undefined, breaks?.sinceBuildH?.()).map((f) => ({ c: f.geometry.coordinates, dT: f.properties.dT })),
          // weedlines (Sargassum) for mahi, wahoo, tripletail and the open-water jacks
          sarg: r.sarg?.grid || null, sargDate: r.sarg?.date || '',
        };
      },
    });
    if (resume.start?.picked.length) { // the fish you had, before anything asks for scores
      hotspots.setSelected(resume.start.picked).catch((e) => console.warn('last fish not scored', e));
      if (!resume.start.fishOn) hotspots.item.setOn(false);
    }
    hotspots.onChange(() => { route?.schedule(); syncQuick(); depthBand.sync(); resume.save(); });
    // water temp fades while fish hot spots show, so the two color scales don't blend together
    const dimSat = setDim;
    hotspots.onChange(dimSat); dimSat();
    if (rescoreLate) hotspots.refresh();
    buildPanel(); // the fish list is ready; the cobia band and inshore detail join it when they have loaded
    rail?.refreshSearch();
    const cobiaJob = (async () => { try {
      cobiaRun = await initCobiaRun(map, {
        beforeLayerId: map.getLayer('breaks-casing') ? 'breaks-casing' : 'tap-point',
        getMonth: () => hotspots?.month,
        getSST: async () => (sat ? (await sat.getHotspotInputs()).sst?.grid || null : null),
      });
      hotspots.onChange(() => { if (cobiaRun && cobiaRun.month && cobiaRun.month !== hotspots.month) cobiaRun.refresh(); });
    } catch (e) { console.warn('cobia beach run unavailable', e); } })();
    // zoomed-in inshore detail (bays, rivers, ICW) for trout, redfish, sheepshead and other inshore fish
    try {
      inshore = await initInshore(map, {
        hotspots,
        beforeLayerId: map.getLayer('breaks-casing') ? 'breaks-casing' : 'tap-point',
        getSST: async () => (sat ? (await sat.getHotspotInputs()).sst?.grid || null : null),
        getModInputs: async () => {
          if (!sat) return null;
          const r = await sat.getHotspotInputs();
          return { ...(await loadModInputs(r.manifest)), sstDate: r.sst?.time ? String(r.sst.time).slice(0, 10) : null };
        },
      });
    } catch (e) { console.warn('inshore hot spots unavailable', e); }
    await cobiaJob;
    // where boats do and don't catch each fish, for the "wrong water" line in Top spots
    const readFile = (f) => fetch(`data/${f}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([readFile('fish-best-water.json'), readFile('fish-waters.json')]).then(([facts, waters]) => {
      if (!facts) return;
      fishWater = initFishWater({ facts, waters, rules: { species: hotspots.ruleSpecies } });
      topSpots.update();
    });
    topSpots = initTopSpots(map, {
      extraSpots: () => inshore?.spots || [],
      onExtraChange: (fn) => inshore?.onChange(fn),
      extraHint: () => inshore?.hint() || '',
      closedNote: (ids, lon, lat) => {
        const sa = hotspots.seasonAt(lon, lat);
        const names = ids.filter((id) => closedToKeep(id, { region: sa.region, lon, lat }, sa.month)).map((id) => hotspots.speciesName?.(id) || id);
        return names.length ? `${closedHint(sa.region, sa.month)} for ${names.join(', ')}. Check ${askWho({ region: sa.region, lon, lat })}.` : '';
      },
      // open, but only with something done first (red snapper: declare the trip)
      specialNote: (ids, lon, lat) => {
        const sa = hotspots.seasonAt(lon, lat);
        return ids.filter((id) => keepAt(id, { region: sa.region, lon, lat }, false) === 'check').map((id) => hotspots.speciesName?.(id) || id);
      },
      clearFish: async () => { await hotspots.setSelected([]); buildPanel(); syncQuick(); rail?.renderPins(); },
      hotspots, cardEl: $('#top-card'), beforeLayerId: 'tap-point', refreshData: refreshAll,
      waterNote: (id, spots, mid) => {
        const all = spots.map((s) => ({ ...s, depth: depthAt(s.lon, s.lat) })).filter((s) => s.score != null || s.depth > 0), at = all[0] || mid, { region, month } = hotspots.seasonAt(at.lon, at.lat);
        return region ? fishWater?.waterNote({ id, area: region, month, spots: all }) : null;
      },
      // from where you are, except at home or at the dock with a place picked
      startFrom: () => ({ me: watchId !== null && (atSea || !pickedInlet()) ? myPosition : null, inlet: pickedInlet() }),
      onPick: (lon, lat, name) => {
        map.getSource('tap').setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon, lat] } });
        showInfo({ lon, lat, name });
      },
    });
    buildPanel();
    rail?.refreshSearch();
    fishRulesReady.then(() => { buildPanel(); checkTrips(); }); // add the "Closed to keeping" lines once today's rules arrive
    route?.schedule();
  } catch (e) {
    console.error('hot spots unavailable', e);
  }
  opening = false;
});

// Every refresh button ends here: ask the site for newer satellite data, reload what is drawn from it, and
// score the hot spots again (the trolling line and Top spots follow the scores). With nothing newer, or no
// signal, it still recalculates from the data on hand. Taps while one is running share it.
let refreshing = null;
function refreshAll() {
  refreshing ||= (async () => {
    const how = (await sat?.refresh()) || 'fail'; // 'new' | 'same' | 'fail'
    const m = sat?.manifest;
    if (m) {
      satSeen = m.generated;
      // not forced when nothing is new: that only reloads a file that failed to load earlier
      await Promise.all([breaks?.refresh(m, how === 'new'), gulfStream?.refresh(m, how === 'new')]);
      if (how === 'new') ocean?.refresh(m);
      bottomTemp?.refresh();
      route?.refreshSST();
    }
    await Promise.all([hotspots?.refresh?.(), inshore?.refresh?.()]);
    cobiaRun?.refresh();
    if (basemap?.mode === 'today') await basemap.set('today'); // a newer day's photo, once NASA has it
    return { how, age: sat?.inputAge() || '' };
  })().finally(() => { refreshing = null; });
  return refreshing;
}

// Trolling breaks (steep SST edges) and the automatic trolling route
function initBreaksAndRoute() {
  breaks = initBreaks(map, { beforeLayerId: 'tap-point' });
  gulfStream = initGulfStream(map, { beforeLayerId: ['breaks-ledge-glow', 'tap-point'] });
  bottomTemp = initBottomTemp(map, { beforeLayerId: 'contours-casing', onChange: () => { if (panel) buildPanel(); } });
  bottomTemp.refresh();
  setDim();
  // the Currents layer already shows the flow inside the stream (and for the day picked), so only one set of arrows is up
  ocean = initOcean(map, { beforeLayerId: ['breaks-ledge-glow', 'tap-point'], onShow: (on) => gulfStream.setArrows(!on) });
  // over the hot spot colors, under the breaks and the route
  radar = initRadar(map, { beforeId: () => ['breaks-casing', 'breaks-ledge-glow', 'warnings-fill', 'lightning', 'tap-point'].find((id) => map.getLayer(id)), lightningBeforeId: () => 'tap-point' });
  radar.start();
  warnings = initWarnings(map, { getMyPosition: () => (watchId !== null ? myPosition : null), beforeId: () => (map.getLayer('lightning') ? 'lightning' : 'tap-point') });
  warnings.start();
  route = initRoute(map, {
    beforeLayerId: 'tap-point',
    breaks,
    depthAt,
    getHotspots: () => hotspots,
    getMyPosition: () => myPosition,
    getSST: async () => (await sat.getHotspotInputs()).sst?.grid || null,
    onState: () => syncQuick(),
    refreshData: refreshAll,
    onShareLink: (plan) => onWater?.share.shareRoute(plan.points, `Trolling route ${plan.totalNm.toFixed(1)} nm`),
  });
  route.renderCard($('#route-card'));
  keepOnePicture();
  syncQuick();
  // reload breaks whenever the satellite job publishes new data
  const check = () => {
    const m = sat?.manifest;
    if (m && m.generated !== satSeen) { satSeen = m.generated; breaks.refresh(m, true); gulfStream.refresh(m, true); ocean.refresh(m); bottomTemp.refresh(); route.refreshSST(); }
  };
  check();
  setInterval(check, 3000);
  Object.assign(window.hotspot, { breaks, gulfStream, bottomTemp, ocean, radar, warnings, route, getHotspots: () => hotspots, getInshore: () => inshore });
}

let structuresData = null, landData = null; // kept for the rail search
let structuresJob = null;
/** Reefs and wrecks (7.5 MB): read once, shared by the map, the hot spots and search. */
function loadStructures() {
  structuresJob ||= fetchJSON('data/structures.json').catch((e) => { structuresJob = null; throw e; });
  return structuresJob;
}
/** What the map needs to draw the dots. The rest of each record (sources, history...) stays here: i finds it on a tap. */
function structureDots(d) {
  const zooms = dotZooms(d.features);
  return { type: 'FeatureCollection', features: d.features.map((f, i) => {
    const { name, category, hide } = f.properties;
    return { type: 'Feature', geometry: f.geometry, properties: { i, category, z: zooms[i], ...(name && { name }), ...(hide && { hide }) } };
  }) };
}
async function showStructures() {
  const d = await loadStructures();
  if (!structuresData) { structuresData = d; map.getSource('structures').setData(structureDots(d)); }
  return d;
}
/** Florida's depth lines and those west of it in one layer. */
async function westLines(d) {
  const w = await fetchJSON('data/west/contours.json').catch((e) => { console.warn('western depth lines', e); });
  if (w) map.getSource('contours').setData({ type: 'FeatureCollection', features: [...d.features, ...w.features] });
}
// Roads, towns and state lines: Florida first, then the states next to it, then Mississippi to Texas once the map (or a search) goes there.
function addLand(d) {
  landData = { type: 'FeatureCollection', features: [...landData?.features || [], ...d.features] };
  map.getSource('land').setData(landData);
}
let westLandJob = null;
function westLand() {
  westLandJob ||= fetchJSON('data/west/land.json').then(addLand).catch((e) => { westLandJob = null; console.warn('western roads', e); });
}
onWest(() => { westLand(); map.on('moveend', westLand); }); // tried again the next time the map moves
// Reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas (data/gulf-places.json): read once the map shows water that far west, or on the first search.
// Dots, taps and search only: the hot spot math never gets them, because scores there are not tested yet.
const GULF_WEST = -87.3;
let gulfJob = null;
function showGulfPlaces(e, asked = map.getBounds().getWest() <= GULF_WEST) {
  if (asked) loadNoAnchor(map, fetchJSON);
  if (gulfJob || !asked) return;
  gulfJob = Promise.all([loadStructures(), fetchJSON('data/gulf-places.json')]).then(([d, g]) => {
    structuresData = { ...d, features: [...d.features, ...g.features] }; // a new list: d is the one the hot spots read
    reefIndex = null;
    map.getSource('structures').setData(structureDots(structuresData));
  }).catch((e) => { gulfJob = null; console.warn('gulf places', e); }); // tried again the next time the map moves
}
async function loadData() {
  map.on('moveend', showGulfPlaces);
  map.on('moveend', () => showMotorZones(map));
  showMotorZones(map);
  showGulfPlaces();
  const info = [];
  const jobs = [
    fetchJSON('data/contours.json').then((d) => { map.getSource('contours').setData(d); onWest(() => westLines(d)); if (d.source) info.push(`Contours: ${d.source}`); }),
    showStructures().then((d) => { info.push(`${d.features.length.toLocaleString()} structure points`); }),
    fetchJSON('data/land.json').then(addLand).finally(() => { fetchJSON('data/land-near.json').then(addLand).catch((e) => { console.warn('roads and state lines around Florida', e); }); }),
    fetchJSON('data/structure_types.json').then((d) => { structureTypes = d; }),
    loadDepthGrid().then(() => { const di = depthInfo(); if (di) info.push(`Depth: ${di.source}`); }),
  ];
  for (const l of LAYERS) if (l.lazy && l.on) jobs.push(loadLazy(l));
  const results = await Promise.allSettled(jobs);
  const failed = results.filter((r) => r.status === 'rejected').length;
  $('#data-info').textContent = info.join('. ') + (failed ? `. ${failed} data file(s) failed to load.` : '');
}

let structureTypes = {};

function fetchJSON(url) { return readTwice(url, (res) => res.json()); }

// A layer file that isn't saved on this device yet (offline or weak signal) says how to fix it.
function lazyFailText(l) {
  if (navigator.onLine === false) return `${l.label} isn't saved on this device yet, and it needs signal to load. Open the app once with signal and it saves itself for next time.`;
  return `Could not load ${l.label}. Check your signal and try again.`;
}
const lazyLoaded = new Set();
async function loadLazy(layer) {
  if (lazyLoaded.has(layer.id)) return;
  lazyLoaded.add(layer.id);
  try {
    const d = await (layer.load ? layer.load() : fetchJSON(layer.lazy));
    map.getSource(layer.id).setData(layer.toDots ? layer.toDots(d) : d);
  } catch (e) {
    lazyLoaded.delete(layer.id);
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Layers panel
// ---------------------------------------------------------------------------
function persistLayer(l) {
  settings.layers[l.id] = { on: l.on, opacity: l.opacity };
  saveSettings();
}

function applyLayer(l) {
  l.onApply?.();
  if (l.render && l.on && (l.follows || !map.getLayer(l.parts[0][0]))) { l.render(); return; }
  if (!isReady(map)) return;
  const visible = new Set();
  for (const [layerId, prop, factor] of l.parts) {
    if (!map.getLayer(layerId)) continue;
    map.setPaintProperty(layerId, prop, l.opacity * factor);
    visible.add(layerId);
  }
  for (const layerId of visible) map.setLayoutProperty(layerId, 'visibility', l.on ? 'visible' : 'none');
}
function applyAllLayers() { for (const l of LAYERS) if (l.id !== 'chart') applyLayer(l); syncChart(); } // which chart shows is up to syncChart

// Base map: the chart is full strength in Chart mode; over a satellite photo it shows only as much as
// the "Chart on top" slider says (0 = photo only).
function syncChart() {
  const l = LAYERS.find((x) => x.id === 'chart');
  const mode = basemap?.mode || settings.basemap.mode;
  l.on = mode === 'chart' || settings.basemap.overlay > 0;
  l.opacity = mode === 'chart' ? 1 : settings.basemap.overlay;
  // the sharp chart takes the picture chart's place, so the pictures aren't even asked for
  if (wantSharp()) loadSharp();
  const instead = showsSharp();
  sharpChart?.setOff(settings.basemap.off);
  sharpChart?.show(!instead || !l.on ? 'none' : mode === 'chart' ? 'all' : 'marks');
  applyLayer(wantSharp() ? { ...l, on: false } : l); // not while the sharp chart is on its way either
  if (map.getLayer('chart-under')) map.setLayoutProperty('chart-under', 'visibility', mode === 'chart' && !instead ? 'visible' : 'none');
  if (map.getLayer('land-town')) map.setFilter('land-town', townFilter(!instead && l.on && l.opacity >= 0.5));
}
// ask for its code and list of files now, not after the map is up: on a weak signal everything else would go first
if (settings.basemap.sharp) import('./chart-sharp.js').then((m) => m.chartIndex()).catch(() => {});
// The sharp chart's code and data are only fetched when it is wanted. If that fails, the NOAA chart shows.
let sharpChart = null, sharpMade = null, sharpFailed = false, sharpLoading = null, sharpAsked = false; // asked: somebody just tapped it
let standIn = false, chartBackup = null; // standIn: the chart that was not picked is showing (js/chart-backup.js)
const wantSharp = () => settings.basemap.sharp !== standIn && !sharpFailed;
const showsSharp = () => wantSharp() && !!sharpChart;
function loadSharp() {
  sharpLoading ||= import('./chart-sharp.js').then(async (m) => {
    sharpMade ||= m.initSharpChart(map, maplibregl); // once: it is asked for again and again when it can't be had
    await sharpMade.ready();
    sharpChart = sharpMade;
  }).catch((e) => {
    console.warn('sharp chart', e);
    if (wantSharp()) sharpFailed = true;
    sharpLoading = null;
    if (sharpAsked) alertMsg('The sharp chart could not load here, so the NOAA chart is showing. Pick it again when you have signal.');
  }).finally(() => { sharpAsked = false; syncChart(); renderMapsMenu(); });
  return sharpLoading;
}
function setBasemap(mode, sharp) {
  settings.basemap.mode = mode;
  if (sharp !== undefined) { settings.basemap.sharp = sharp; sharpFailed = false; standIn = false; sharpAsked = sharp && !sharpChart; chartBackup?.reset(); }
  if (mode !== 'chart') settings.basemap.lastPhoto = mode;
  saveSettings();
  basemap?.set(mode);
  syncChart();
  renderMapsMenu();
}

// ---------------------------------------------------------------------------
// Maps menu (top bar): which picture sits under everything, plus land context layers.
// ---------------------------------------------------------------------------
// parts of the sharp chart you can switch off (DETAILS in js/chart-draw.js); dangers, buoys and depth shading always show
const CHART_DETAILS = [{ id: 'depths', label: 'Depth numbers' }, { id: 'zones', label: 'Zones and rules' }, { id: 'extras', label: 'Names, bottom type' }];
const MAP_HELP = {
  sharp: 'The same NOAA data, drawn fresh at every zoom. Tap anything to see what it means',
  chart: 'Depths in feet, channels, buoys, wrecks and hazards',
  photo: 'Cloud-free photo; reefs and sand show in clear water',
  today: 'Latest NASA pass, clouds and all; mud lines and weed',
};
const MAP_ICONS = { chart: '⚓', photo: '🛰', today: '☁' };
// Layers that belong with the base map (land context) show in the Maps menu instead of Layers.
const MAPS_MENU_LAYERS = ['land'];
let mapsRefreshing = false;
async function refreshFromMaps() {
  mapsRefreshing = true; renderMapsMenu();
  try { await refreshAll(); } catch (e) { console.warn('refresh', e); }
  mapsRefreshing = false; renderMapsMenu();
}
function renderMapsMenu() {
  const mode = basemap?.mode || settings.basemap.mode;
  const sharp = settings.basemap.sharp;
  $('#maps-choices').innerHTML = BASEMAP_CHOICES.flatMap((c) => (c.id === 'chart' ? [{ ...c, label: 'Sharp chart', sharp: true }, { ...c, label: 'NOAA chart' }] : [c])).map((c) => {
    const on = c.id === mode && (c.id !== 'chart' || !!c.sharp === sharp);
    const out = c.id === 'chart' && standIn && !!c.sharp === sharp; // picked, but the other one is showing
    return `<button type="button" class="tm-item" data-map="${esc(c.id)}"${c.id === 'chart' ? ` data-sharp="${c.sharp ? 1 : ''}"` : ''} aria-pressed="${on}">` +
    `<span class="tm-ico">${MAP_ICONS[c.id] || '▦'}</span><span class="tm-txt">${esc(c.label)}` +
    `${out ? `<small>Not coming in right now, so the ${sharp ? 'NOAA' : 'Sharp'} chart is showing. Tap to try again</small>`
      : c.id !== 'chart' && navigator.onLine === false ? '<small>Needs internet: only places you looked at with signal show</small>'
      : c.id === 'today' && mode === 'today' && basemap ? `<small>${esc(basemap.hint())}</small>` : `<help-note>${esc(MAP_HELP[c.sharp ? 'sharp' : c.id] || '')}</help-note>`}</span></button>`;
  }).join('');
  const extra = [];
  if (showsSharp() && (mode === 'chart' || settings.basemap.overlay > 0)) {
    extra.push(`<div class="tm-details" role="group" aria-label="Show on the sharp chart">${CHART_DETAILS.map((d) =>
      `<button type="button" class="tm-chip" data-detail="${d.id}" aria-pressed="${!settings.basemap.off.includes(d.id)}">${esc(d.label)}</button>`).join('')}</div>`);
    if (sharpChart.made()) extra.push(`<p class="small muted tm-made">Sharp chart put together from NOAA's data on ${esc(sharpChart.made())}</p>`);
  }
  if (mode !== 'chart') {
    extra.push(`<label class="tm-slider">Chart on top <input type="range" id="maps-overlay" min="0" max="1" step="0.05" value="${settings.basemap.overlay}"></label>`);
  }
  for (const id of MAPS_MENU_LAYERS) {
    const l = LAYERS.find((x) => x.id === id);
    if (l) extra.push(`<button type="button" class="tm-item" data-layer="${esc(l.id)}" aria-pressed="${!!l.on}"><span class="tm-ico">🛣</span><span class="tm-txt">${esc(l.label)}<help-note>${esc(l.hint)}</help-note></span></button>`);
  }
  const at = sat?.checkedAt, times = sat?.timesText() || '';
  extra.push(`<div class="tm-refresh"><span class="tm-txt" role="status">${mapsRefreshing ? 'Checking for newer satellite data…' : at ? `Last refreshed ${esc(clockText(at))}` : 'Not refreshed yet'}` +
    `${times ? times.split('   |   ').map((t) => `<small>${esc(t)}</small>`).join('') : ''}</span>${refreshBtnHTML({ attrs: 'id="maps-refresh"', tip: 'Refresh the map', busy: mapsRefreshing })}</div>`);
  $('#maps-extra').innerHTML = extra.join('');
  $('#maps-hint').innerHTML = navigator.onLine === false
    ? 'Offline: a chart shows where you looked or downloaded (Plan &gt; Download this area). Photo maps need internet.'
    : mode !== 'chart' ? '<help-note>Depth lines, reefs, water temp and hot spots stay on top. Photos are saved as you view them.</help-note>' : '';
}
window.addEventListener('online', renderMapsMenu);
window.addEventListener('offline', renderMapsMenu);
$('#maps-menu').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'maps-refresh') refreshFromMaps();
  else if (b.dataset.map) setBasemap(b.dataset.map, b.dataset.sharp === undefined ? undefined : !!b.dataset.sharp);
  else if (b.dataset.detail) {
    const off = new Set(settings.basemap.off), id = b.dataset.detail;
    if (!off.delete(id)) off.add(id);
    settings.basemap.off = [...off];
    saveSettings(); syncChart(); renderMapsMenu();
  }
  else if (b.dataset.layer) {
    const l = LAYERS.find((x) => x.id === b.dataset.layer);
    if (!l) return;
    l.on = !l.on;
    if (l.on && l.lazy) loadLazy(l).catch(() => alertMsg(lazyFailText(l)));
    applyLayer(l); persistLayer(l); renderMapsMenu();
  }
});
$('#maps-menu').addEventListener('input', (e) => {
  if (e.target.id !== 'maps-overlay') return;
  settings.basemap.overlay = Number(e.target.value); saveSettings(); syncChart();
});

// Satellite legend, dates and color range: a fold right under the satellite picture that is showing in Layers.
// Folded until you open it, so the list fits on screen (remembered on this device).
const SAT_FOLD_KEY = 'hotspot.layers.satfold.v2';
const satFold = document.createElement('details');
satFold.className = 'sat-fold';
satFold.innerHTML = '<summary><span class="sat-fold-title">Colors and dates</span></summary><div class="sat-fold-body"></div>';
try { satFold.open = localStorage.getItem(SAT_FOLD_KEY) === '1'; } catch { /* private mode: folded */ }
satFold.addEventListener('toggle', () => { try { localStorage.setItem(SAT_FOLD_KEY, satFold.open ? '1' : '0'); } catch { /* private mode */ } });

/** Fade the full-color pictures while fish hot spots show, so the two color scales don't blend. */
function setDim() {
  const f = hotspots?.selected.length && hotspots.item.on ? 0.45 : 1;
  sat?.setDim?.(f); bottomTemp?.setDim(f);
  // Bottom depth does not fade: reef fish spots are rings, which read on it, and faded it only looked muddy
}

// Full-color pictures (water temp, water color, bottom temp, bottom depth) cover the map, so one shows at a time
// (js/stack.js). Turning one off brings back the one it replaced; that is remembered, so it works after a restart.
const PICTURE_KEY = 'hotspot.picture.before.v1', OLD_PICTURE_KEY = 'hotspot.bottomtemp.hid.v1';
function pictureMemory() {
  try {
    const m = JSON.parse(localStorage.getItem(PICTURE_KEY));
    if (m) return m;
    const old = JSON.parse(localStorage.getItem(OLD_PICTURE_KEY)); // from before Dec 24, 2026
    return old?.length ? { for: 'bottomtemp', back: old[0] } : null;
  } catch { return null; }
}
function rememberPicture(m) {
  try {
    localStorage.removeItem(OLD_PICTURE_KEY);
    if (m) localStorage.setItem(PICTURE_KEY, JSON.stringify(m)); else localStorage.removeItem(PICTURE_KEY);
  } catch { /* private mode */ }
}
const pictureOf = (id) => LAYERS.find((l) => l.id === id) || (id === 'bottomtemp' ? bottomTemp?.item : sat?.items.find((it) => it.id === id));
const picturesOn = () => PICTURES.filter((id) => pictureOf(id)?.on);
/** Show this picture and no other (null = none). */
function showPicture(id) {
  // the old ones go first, so the map never draws two
  for (const p of [...PICTURES.filter((x) => x !== id), ...(id ? [id] : [])]) {
    const it = pictureOf(p), on = p === id;
    if (!it || !!it.on === on) continue;
    if (it.setOn) it.setOn(on); else { it.on = on; applyLayer(it); persistLayer(it); }
  }
}
function setPicture(id, on) {
  const r = switchPicture(id, on, picturesOn(), pictureMemory());
  rememberPicture(r.memory);
  showPicture(r.show);
  buildPanel(); syncQuick();
}
/** Settings from before Dec 24, 2026 can have several pictures on: keep one. */
function keepOnePicture() {
  const on = picturesOn();
  if (on.length > 1) showPicture(onePicture(on));
}

function satItem(it, extra = {}) {
  return {
    id: it.id, label: it.label, on: it.on, opacity: it.opacity, ...extra,
    onToggle: (on) => {
      if (PICTURES.includes(it.id)) { setPicture(it.id, on); return; }
      it.setOn(on);
      syncQuick();
    },
    onOpacity: (x) => it.setOpacity(x),
  };
}

// Tools menu rows for the trolling breaks and the trolling route; a dot on Tools when something in it is on
function syncQuick() {
  // the route row reads ON only when a line can show; on a fresh start with no fish it says so instead
  const routeShows = !!route?.showing;
  $('#btn-route').setAttribute('aria-pressed', String(routeShows));
  const rh = $('#route-row-hint');
  if (rh) {
    const waiting = !!route?.item.on && !routeShows && !!hotspots;
    rh.hidden = !waiting;
    rh.textContent = !waiting ? '' : hotspots.selected.length ? 'Pick a trolled fish (wahoo, mahi, tuna, kings), or tap for wahoo' : 'Pick a fish first, or tap for wahoo';
  }
  const isOn = (sel) => $(sel)?.getAttribute('aria-pressed') === 'true';
  $('#btn-tools').classList.toggle('has-on', ['#btn-route', '#btn-follow', '.measure-btn', '#tm-anchor'].some(isOn));
  $('#btn-settings').classList.toggle('has-on', ['#btn-wake'].some(isOn));
  rail?.renderPins();
}
// What turning the trolling route on changed (fish picked, hot spots on), so turning it off puts it back.
// Kept on the device so it still works after the app reloads.
const ROUTE_UNDO_KEY = 'hotspot.routeUndo.v1';
let routeUndo = (() => { try { return JSON.parse(localStorage.getItem(ROUTE_UNDO_KEY)) || null; } catch { return null; } })();
function setRouteUndo(u) {
  routeUndo = u;
  try { if (u) localStorage.setItem(ROUTE_UNDO_KEY, JSON.stringify(u)); else localStorage.removeItem(ROUTE_UNDO_KEY); } catch { /* storage blocked */ }
}
// on: turn the route on or off. pickFish: Tools turns wahoo hot spots on when no fish is picked (the "wahoo line").
async function setRouteTool(on, { pickFish = true } = {}) {
  if (!route) return;
  if (on) {
    const before = viewState();
    route.item.setOn(true);
    // the route follows the hot spots, so pick wahoo if no trolled fish is showing yet
    if (pickFish && hotspots && !(hotspots.item.on && hotspots.selected.some((id) => hotspots.isTrolled?.(id) ?? true))) {
      hotspots.toggleSpecies('wahoo', true);
      if (!hotspots.item.on) hotspots.item.setOn(true);
      buildPanel();
    }
    setRouteUndo({ before, after: viewState() });
  } else {
    route.item.setOn(false);
    const u = routeUndo;
    setRouteUndo(null);
    if (u) {
      const back = restoreState(u.before, u.after, viewState());
      delete back.layers.route;
      await applyViewState(back, { restore: true });
    }
  }
  panel?.updateItem('route', { on: route.item.on });
  syncQuick();
}
// The same for a trolling line the day planner drew: the trip's switch puts it back, the last one first
const TRIP_UNDO_KEY = 'hotspot.tripUndo.v1';
let tripUndo = (() => { try { return JSON.parse(localStorage.getItem(TRIP_UNDO_KEY)) || []; } catch { return []; } })();
function setTripUndo(list) {
  tripUndo = list;
  try { if (list.length) localStorage.setItem(TRIP_UNDO_KEY, JSON.stringify(list)); else localStorage.removeItem(TRIP_UNDO_KEY); } catch { /* storage blocked */ }
}
async function undoTripLine() {
  const list = tripUndo;
  if (!list.length) return;
  if (!hotspots || !route) { setTimeout(() => { if (!tripPrep.onMap.on) undoTripLine(); }, 1000); return; } // still opening
  setTripUndo([]);
  for (const u of list.reverse()) await applyViewState(restoreState(u.before, u.after, viewState()), { restore: true });
}
// "on" but waiting for a fish counts as off here: tapping it picks wahoo and draws the line
$('#btn-route').addEventListener('click', () => setRouteTool(!route?.showing));

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Season dot for a 0..1 season weight: "good time to fish", not legal open season.
// Keeping this fish is closed in this region in this month? The FWC/NOAA season dates (today, or the middle of another
// month), then the closed-season calendar (data/closed-seasons.json).
function closedToKeep(id, region, month) {
  const c = closedNow(id, region, isoDate(cardDate(month)));
  if (STATES[regionFor(region)]) return c === true;
  return c != null && month === new Date().getMonth() + 1 ? c : c || !!closureFor(id, region, cardDate(month));
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function closedHint(region, month) {
  return month === new Date().getMonth() + 1 ? 'Closed to keeping now: release only' : `Closed to keeping in ${MONTHS[month - 1]}: release only`;
}
// Fish list dots (season = biology, not legal season): hot 0.75+, fair 0.6+, slow 0.4+ (still shows on
// the map with a "Slow month" badge), not around under 0.4 (the engine's season gate, never shown offshore)
const seasonStatus = (v) => (v >= 0.75 ? 'peak' : v >= 0.6 ? 'fair' : v >= 0.4 ? 'slow' : 'off');
let panelRegion = null, panelMonth = null, panelArea = null;
// Rebuild the fish list when the map moves into another region (season dots follow the map)
map.on('moveend', () => {
  if (!hotspots || !panel) return;
  const c = map.getCenter();
  const sa = hotspots.seasonAt(c.lng, c.lat);
  if (sa.region !== panelRegion || sa.month !== panelMonth || sa.areaName !== panelArea) buildPanel();
});

// The Layers list: which group each layer sits in, and the order inside it. A layer that isn't named here lands at the
// end of its default group (map layers: On the bottom; satellite and ocean layers: Edges and currents).
// `rare` ones wait behind "More" until they are switched on or searched for, so the list stays short.
const PANEL_GROUPS = {
  main: ['sst', 'contours', 'structures', 'gpx'], // what most people use; the other groups start folded
  water: ['chl', 'breaks', 'gulfstream', 'sarg', 'bottomtemp', 'currents', 'height'],
  map: ['depthshade', 'relief', 'depthband', 'baybottom', 'hardbottom', 'piers', 'reefzones', 'oldgrounds'],
};
const PANEL_RARE = new Set();
/** Rows sorted into their groups. */
function panelGroups(mapItems, waterItems) {
  const out = { main: [], water: [], map: [] };
  const home = (id, dflt) => Object.keys(PANEL_GROUPS).find((g) => PANEL_GROUPS[g].includes(id)) || dflt;
  for (const [items, dflt] of [[mapItems, 'map'], [waterItems, 'water']]) {
    for (const it of items) out[it.parent ? home(it.parent, dflt) : home(it.id, dflt)].push(PANEL_RARE.has(it.id) ? { ...it, rare: true } : it);
  }
  for (const [g, items] of Object.entries(out)) {
    const at = (it) => { const i = PANEL_GROUPS[g].indexOf(it.id); return i < 0 ? 99 : i; };
    items.sort((a, b) => at(a) - at(b));
  }
  return out;
}

let panelSections = [];
function buildPanel() {
  const mapItems = LAYERS.filter((l) => l.id !== 'chart' && !MAPS_MENU_LAYERS.includes(l.id)).map((l) => ({
    id: l.id, label: l.label, hint: l.hint, note: l.note, alert: l.alert, swatches: l.swatches, on: l.on, opacity: l.opacity, attach: l.attach,
    keywords: l.id === 'structures' ? 'reef wreck structure fwc artificial obstruction spots' : l.id === 'contours' ? 'depth bathymetry lines' : l.id === 'piers' ? 'pier jetty bridge dock shore no boat' : l.id === 'baybottom' ? 'seagrass grass flats oyster bar shell reef marsh bay bays inshore trout redfish flounder drop-off' : l.id === 'chart' ? 'nautical chart noaa base map' : l.id === 'depthband' ? 'highlight depth range target band shading feet deep between' : l.id === 'depthshade' ? 'rainbow depth color bathymetry shading bottom' : l.id === 'relief' ? 'relief hillshade shading 3d ledge hump hole sonar survey lidar bottom structure' : '',
    keyOpen: PICTURES.includes(l.id),
    onToggle: (on) => {
      if (PICTURES.includes(l.id)) { setPicture(l.id, on); return; }
      l.on = on;
      if (on && l.id === 'structures' && !structuresData) showStructures().catch(() => alertMsg('Reefs and wrecks did not load. Check your signal, then turn the switch off and on.'));
      if (on && l.lazy) loadLazy(l).catch(() => alertMsg(lazyFailText(l)));
      applyLayer(l); persistLayer(l);
      if (on && l.id === 'baybottom' && map.getZoom() < BAY_MIN_ZOOM) alertMsg('Zoom in on a bay to see its grass, oysters and marsh.');
    },
    onOpacity: (x) => { l.opacity = x; applyLayer(l); persistLayer(l); },
  }));
  if (gpx) mapItems.push(gpx.item);
  const satPicture = ['sst', 'chl'].find((id) => pictureOf(id)?.on); // the satellite picture showing: its legend and cloud gaps sit under it

  const water = sat ? sat.items.filter((it) => it.id !== 'filled' || satPicture || it.on).map((it) => satItem(it, {
    ...(it.id === 'sst' || it.id === 'chl' ? { inlineOpacity: true } : {}),
    keywords: it.id === 'sst' ? 'water temperature sst temp breaks opacity see-through fade' : it.id === 'chl' ? 'chlorophyll water color green blue edge' : it.id === 'sarg' ? 'weedline weed line sargassum seaweed mahi dolphin floating' : 'clouds cloudy gaps filled outline age old',
    ...(it.id === satPicture ? { attach: satFold } : {}),
    ...(it.id === 'filled' ? { parent: satPicture || 'sst' } : {}),
    ...(it.id === 'sst' ? { hint: 'How warm the surface is',
      note: 'Satellite water temperature at the surface in °F. Anglers use it to find water in the range a fish likes and breaks, where the color changes fast. This comes from satellites; marine charts have no symbol for water temperature. It fades while fish hot spots are showing, so the two color scales do not blend together; slide the opacity up if you want it stronger.' } : {}),
    ...(it.id === 'filled' ? { hint: 'Which readings are older', note: 'Gray = clouds hid the water, so the color there is an older reading; the darker the gray, the older it is. Light: under 1 day. Medium: 1 to 2 days. Dark: over 2 days. The age is written on each patch. Same switch as the water temp label at the top of the map.' } : {}),
    ...(it.id === 'chl' ? { hint: 'Blue water, green water, the edge',
      note: 'Chlorophyll is the green in tiny floating plants, which feed the food chain. Low = clearer, bluer water; high = greener water. Many offshore anglers look for clean blue water and work the edge where the color changes. This comes from satellites; marine charts have no symbol for it.' } : {}),
    ...(it.id === 'sarg' ? { hint: 'Floating weed that mahi gather under', note: 'Floating weed seen by satellite (USF/NOAA, about 1 mile pixels). Mahi and jacks gather under it. This comes from satellites; marine charts have no symbol for it. Only big mats show and clouds leave gaps.' } : {}),
  })) : [];

  if (breaks) water.push(satItem(breaks.item, { keywords: 'temperature breaks edge trolling 77 wahoo temp change ledge drop shelf edge', swatches: breaks.swatches,
    hint: 'Sharp temperature edges where bait gathers',
    note: 'A temperature break is where the water temperature changes fast: 3°F or more within about 5 nm. Bait gathers along these edges and draws mahi, tuna and wahoo, so crews troll along the line. Breaks can move miles in hours. They come from satellites; marine charts have no symbol for them. Yellow = 3°F, red = 5°F or more, dashed white = the 77°F line. A magenta glow marks where a break crosses the ledge (the 100-300 ft top of the shelf-edge drop), where wahoo crews like to look. Faded dashed lines are on satellite readings more than a day old (clouds); thin dashed lines are soft breaks, 2°F over about 10 nm, drawn offshore only when the readings are old. Tap a line for details.' }));
  if (gulfStream) water.push(satItem(gulfStream.item, { keywords: 'gulf stream florida current loop current west wall edge blue water current knots drift', swatches: gulfStream.swatches,
    hint: 'The warm, fast current offshore, and its edge',
    note: "Where the Gulf Stream runs today (the Loop Current in the Gulf). Wahoo and mahi ride along its edges, so crews troll there. Captains also plan for it because it averages about 2.5 knots, up to about 4.5 off Cape Florida, and wind against it builds steep seas. Some marine charts mark roughly where its middle runs, but NOAA's Coast Pilot warns that its speed and position change from day to day. Bold line = a sharp edge where the water warms fast into the stream; dashed = a softer edge placed from satellite currents. Arrows show which way it flows; zoom in for speed in knots. Updated from NOAA satellite data several times a day. Display only: it doesn't change the hot spots. Tap the stream for speed and direction." }));
  if (ocean) {
    const [cur, ssh] = ocean.items;
    water.push(
      satItem(cur, { attach: cur.attach, keywords: 'current currents drift set knots flow direction speed ocean arrows rtofs',
        hint: 'Which way the water moves, and how fast',
        note: "What it shows: arrows point the way the surface water is moving; longer = faster. Zoom in for knots, or tap the map for speed and direction. How anglers use it: to tell which side of a reef or wreck the current pushes against (Marlin Magazine), to anchor up-current and drop back on a reef (Florida Sportsman), and to find the edges of the Gulf Stream and its eddies, where weed, bait and then gamefish gather (Salt Water Sportsman). On marine charts: nautical charts mark strong currents to warn boats away from them, and current forecasts help ships travel safely (NOAA Ocean Service). Limits: this is NOAA's ocean model (Global RTOFS), averaged over each day, so tide flow at inlets and along the beach is not in it, and water under 40 ft is left blank. On four days we checked against shore radar (Oct to Dec 2026) it was typically 0.2 to 0.5 kt off near Cape Canaveral and 0.6 to 1 kt off from the Keys to Miami. Display only: it doesn't change the hot spots." }),
      satItem(ssh, { attach: ssh.attach, swatches: HEIGHT_SWATCHES, keywords: 'sea surface height ssh altimetry sea level eddy eddies upwelling high low edge rtofs',
        hint: 'Hills and dips in the ocean that show eddies and edges',
        note: "What it shows: the ocean has low hills and dips. Lines join spots of equal height, in inches above or below level, like a hiking map. Higher water tends to be warmer (NOAA). How anglers use it: fish where high and low water meet, and use it to back up a temperature or color edge, even when clouds hide the water temp (Marlin Magazine). Lines packed close together = the strongest current (NASA). A LOW spinning counterclockwise brings up cold, food-rich water from the deep; a HIGH spinning clockwise holds warm water in its middle; both can be productive (NOAA Fisheries). On marine charts: NOAA's guide to nautical charts covers depths, tides and currents, not this. You will see it on offshore fishing charts, usually called altimetry. Limits: this is NOAA's ocean model (Global RTOFS), good for big features well offshore, not for one exact spot. Water under 100 ft is left blank. It is not the tide. Display only: it doesn't change the hot spots." }));
  }
  if (bottomTemp) water.push(satItem(bottomTemp.item, { keyOpen: true, keywords: 'bottom temperature temp water on the bottom cold upwelling thermocline reef snapper grouper deep', swatches: bottomTemp.swatches,
    hint: 'How warm it is down on the reefs', alert: bottomTemp.alert || undefined,
    note: 'Water temperature at the sea floor, 40 to 600 ft deep. This is an estimate from NOAA\'s RTOFS ocean model, not a reading. Use it to spot cold water sliding in under a warm surface, which a satellite can\'t see. Survey traps caught red snapper, vermilion, triggerfish and white grunt more readily in warmer bottom water, and black sea bass in cooler (Bacheler and Shertzer 2020). Nautical charts have no symbol for water temperature. Checked against 142 thermometer drops off northeast Florida in 40 to 200 ft, it was off by 1.5°F on average, but about 3°F too warm when the bottom was cold. Deeper water and the rest of Florida have had few checks. It does not change the hot spots. Turning it on hides surface temperature and water color, so the colors don\'t mix.' }));
  const groups = panelGroups(mapItems, water);
  const sections = [
    { id: 'main', title: 'Most used', fixed: true, items: groups.main },
  ];
  const folded = [
    { id: 'water', title: 'More about the water', fixed: true, collapsed: true, items: groups.water },
    { id: 'map', title: 'More about the bottom, and piers', fixed: true, collapsed: true, items: groups.map },
  ];
  if (radar) sections.unshift({ id: 'weather', title: 'Weather now', fixed: true, items: [satItem(radar.item, {
    attach: radar.item.attach, swatches: radar.swatches, keywords: 'radar rain storm storms thunderstorm lightning weather live squall precipitation',
    hint: 'Where it is raining and where lightning hit',
    note: 'Rain and storms seen by NOAA weather radar, a new picture about every 5 minutes. Green is light rain, yellow is moderate, red is heavy and may hold hail. A bolt marks where lightning hit the ground or water in the last 30 minutes. Tap the map to read the rain at a spot and how far the nearest strike was.',
  }), satItem(warnings.item, {
    attach: warnings.item.attach, swatches: warnings.swatches, keywords: 'storm warning warnings alert alerts special marine thunderstorm tornado waterspout gale small craft advisory wind weather nws',
    hint: 'Danger areas from the National Weather Service',
    note: 'Red: a storm warning is in effect inside that outline, for danger that is short and close, usually up to 2 hours. Orange: a gale warning (34 to 47 knots of wind) or stronger for that whole stretch of water. One that starts later shows its time. Tap the map to read what covers a spot, including small craft advisories and watches, which are too common to color in.',
  })] });
  if (hotspots) {
    const c = map.getCenter();
    const seas = hotspots.seasonAt(c.lng, c.lat);
    panelRegion = seas.region; panelMonth = seas.month; panelArea = seas.areaName;
    const rank = { peak: 0, fair: 1, slow: 2, off: 3 };
    const nameOf = (it) => seas.names?.[it.id] || it.label; // local name, e.g. "White trout (sand seatrout)" in NE
    // only fish people actually catch around the map center (rules regional_species);
    // a fish that is switched on stays listed so it can be switched off
    const species = hotspots.speciesItems()
      .filter((it) => seas.local?.[it.id] !== 0 || it.on)
      .map((it) => ({ it, status: it.infoOnly ? null : seasonStatus(seas.values[it.id]) }))
      .sort((a, b) => ((rank[a.status] ?? 4) - (rank[b.status] ?? 4)) || nameOf(a.it).localeCompare(nameOf(b.it)))
      .map(({ it, status }) => ({ it, status, closed: !it.infoOnly && closedToKeep(it.id, { region: seas.region, lon: c.lng, lat: c.lat }, seas.month) }))
      .map(({ it, status, closed }) => ({
        alert: closed ? closedHint(seas.region, seas.month) : undefined,
        id: it.id, label: it.id === 'cobia' && cobiaRun ? 'Cobia (reefs and wrecks)' : nameOf(it), status, keywords: it.keywords + (seas.names?.[it.id] ? ' ' + seas.names[it.id].toLowerCase() : '') + (status === 'peak' ? ' in season peak now hot month' : status === 'fair' ? ' in season' : status === 'slow' ? ' in season slow month' : '') + (closed ? ' closed' : ''), on: it.on, filterKey: it.group,
        facts: it.infoOnly ? (it.infoNote || 'Protected: shown for information only.') : it.groupLabel,
        onToggle: (on) => {
          it.setOn(on);
          if (on && !hotspots.item.on) { hotspots.item.setOn(true); panel?.updateItem('hotspots', { on: true }); }
        },
      }));
    // the trolling route sits under Wahoo (it follows whichever trolled fish are picked)
    if (route) {
      const wi = species.findIndex((x) => x.id === 'wahoo');
      species.splice(wi >= 0 ? wi + 1 : 0, 0, satItem(route.item, {
        onToggle: (on) => setRouteTool(on, { pickFish: false }),
        parent: wi >= 0 ? 'wahoo' : undefined, filterKey: 'offshore_pelagic',
        label: 'Trolling route (wahoo line)', hint: 'Auto trolling line through the best water on screen',
        keywords: 'route wahoo line autopilot gpx garmin trolling run s-turns',
        note: 'Automatic trolling run through the best hot spots and temperature breaks on screen for the trolled fish you picked (wahoo, mahi, tuna, kings...). Export it as GPX for your plotter.',
        facts: 'Fishing aid only. Not for navigation.',
      }));
    }
    if (cobiaRun) {
      const ci = species.findIndex((x) => x.id === 'cobia');
      const runItem = satItem(cobiaRun.item, {
        keywords: 'cobia beach run sight fishing sight-fish rays manta cownose turtle spring migration ling lemonfish tower',
        filterKey: 'coastal_pelagic', status: seasonStatus(cobiaRun.statusAt(seas.region, seas.month)),
        hint: 'Where to look for cobia along the beach',
        note: 'Pink band along the beach: where to look for cobia riding rays and turtles this month (darker = better). The dot is for beach sight-fishing only; "Cobia (reefs and wrecks)" covers structure. Tap the band for depth, water temp and timing.',
      });
      if (ci >= 0) runItem.parent = 'cobia';
      species.splice(ci >= 0 ? ci + 1 : species.length, 0, runItem);
    }
    sections.push({
      id: 'fish', title: 'Fish hot spots', limit: 5,
      legend: `Fish caught around ${seas.areaName || seas.regionName}. Good time to fish now (${MONTH_NAMES[seas.month - 1]})`,
      filters: [
        { id: 'offshore_pelagic', label: 'Offshore blue water' },
        { id: 'reef_bottom', label: 'Reef / bottom' },
        { id: 'coastal_pelagic', label: 'Nearshore (kings, cobia)' },
        { id: 'inshore', label: 'Inshore and flats' },
      ],
      items: [satItem(hotspots.item, { keywords: 'hot spots fish finder where fish are', hint: 'Where your fish should be right now', note: 'Colors the water by how well it suits the fish you pick below: temperature, depth, bottom, water color and season. Darker red is better. It is a guide to where to start, not a promise. Tap the map to see why a spot scores the way it does.' }),
        ...species],
    });
  }
  else if (route) sections.push({ id: 'fish', title: 'Fish hot spots', items: [satItem(route.item, { keywords: 'route wahoo line autopilot gpx garmin trolling', onToggle: (on) => setRouteTool(on, { pickFish: false }) })] });
  sections.push(...folded);
  panelSections = sections;
  if (panel) panel.setSections(sections);
  else panel = createSearchPanel($('#layer-list'), { sections });
}

// ---------------------------------------------------------------------------
// Map views (Views button on the left rail): presets per kind of fishing plus views the user saves
// ---------------------------------------------------------------------------
function viewItems() {
  return [...(sat?.items || []), breaks?.item, gulfStream?.item, bottomTemp?.item, ...(ocean?.items || []), route?.item, cobiaRun?.item].filter(Boolean);
}
function viewState() {
  const layers = {};
  for (const l of LAYERS) if (l.id !== 'chart') layers[l.id] = { on: l.on, opacity: l.opacity };
  for (const it of viewItems()) if (it.id !== 'filled') layers[it.id] = { on: !!it.on, opacity: it.opacity };
  const c = map.getCenter();
  return {
    basemap: basemap?.mode || settings.basemap.mode, overlay: settings.basemap.overlay, layers,
    species: hotspots ? (hotspots.item.on ? hotspots.selected : []) : null,
    picked: hotspots ? hotspots.selected : null,
    camera: { center: [+c.lng.toFixed(4), +c.lat.toFixed(4)], zoom: +map.getZoom().toFixed(2) },
  };
}
async function applyViewState(v, { camera = false, restore = false } = {}) {
  if (!v) return;
  // a new view takes over: what the trolling route or a ramp pick turned on is now the view's
  if (!restore) { setRouteUndo(null); setTripUndo([]); rampUndo = null; }
  if (camera && v.camera?.center) map.jumpTo({ center: v.camera.center, zoom: v.camera.zoom });
  if (typeof v.overlay === 'number') settings.basemap.overlay = v.overlay;
  if (v.basemap) setBasemap(v.basemap); else syncChart();
  const L = v.layers || {};
  for (const l of LAYERS) {
    const s = L[l.id];
    if (l.id === 'chart' || !s) continue;
    if ('on' in s) l.on = !!s.on;
    if (typeof s.opacity === 'number') l.opacity = s.opacity;
    if (l.on && l.lazy) loadLazy(l).catch(() => alertMsg(lazyFailText(l)));
    applyLayer(l); persistLayer(l);
  }
  // one picture at a time, and before the fish are scored so two never show together
  if (PICTURES.some((id) => L[id])) rememberPicture(null);
  const picture = onePicture(PICTURES.filter((id) => L[id]?.on));
  if (picture) showPicture(picture);
  // fish first, so the trolling route plans for the right fish
  if (hotspots && Array.isArray(v.species)) {
    await hotspots.setSelected(Array.isArray(v.picked) ? v.picked : v.species);
    hotspots.item.setOn(v.species.length > 0);
  }
  for (const it of viewItems()) {
    const s = L[it.id];
    if (!s) continue;
    if (typeof s.opacity === 'number' && s.opacity !== it.opacity) it.setOpacity(s.opacity);
    if ('on' in s && !!s.on !== !!it.on && !(s.on && PICTURES.includes(it.id))) it.setOn(!!s.on);
  }
  buildPanel();
  syncQuick();
}
let rail = null;
const views = initViews({
  capture: viewState, apply: applyViewState, restore: restoreState, hotspots: () => hotspots, map,
  onChange: () => rail?.renderPins(),
  // water color is worth showing when at least half the water on screen has a reading (weak signal counts as no)
  canShow: async (id) => {
    if (id !== 'chl') return true;
    const share = sat?.chlShare(map.getBounds()).catch(() => 0);
    return (await Promise.race([share, new Promise((ok) => { setTimeout(ok, 3000, 0); })])) >= 0.5;
  },
  // on a phone the Top spots and route cards cover the map, so a new view starts with them folded to their title lines
  onUsed: () => { if (window.innerWidth < 700) { topSpots?.setOpen(false); route?.fold(); } },
  pins: { isPinned: (k, id) => !!rail?.isPinned(k, id), toggle: (p) => rail?.togglePin(p) },
});
function openViews() {
  closeMenus();
  ramps?.close();
  closeTrip();
  for (const id of Object.keys(PANELS)) togglePanel(id, false);
  views.open();
}

let rampUndo = null; // { before, after } map state around the last "Show on map" from Best ramp
// Best ramp (Plan > Best ramp): pick a fish, find the best water in Florida now and the ramp to launch from
const ramps = initRamps({
  map, hotspots: () => hotspots, beforeLayerId: 'tap-point',
  async showFish(id) {
    if (!hotspots) return;
    // remember the map before the first pick, so Clear puts back the fish you had
    const before = rampUndo ? rampUndo.before : viewState();
    await hotspots.setSelected([id]);
    hotspots.item.setOn(true);
    buildPanel();
    syncQuick();
    rampUndo = { before, after: viewState() };
  },
  goodFrom: (inlet, month) => fishRank.goodFrom(inlet, month),
  // Clear on the ramp banner takes the ramp pick off the map and puts the fish back the way they were
  async onClear() {
    const u = rampUndo;
    rampUndo = null;
    if (u) await applyViewState(restoreState(u.before, u.after, viewState()), { restore: true });
  },
});
$('#tm-ramps')?.addEventListener('click', () => {
  closeMenus();
  for (const id of Object.keys(PANELS)) togglePanel(id, false);
  views.close();
  closeTrip();
  ramps.open();
});

// Fish to target now (Plan): every fish in reach of one inlet, best trip first (js/fishrank.js)
document.addEventListener('staterules', () => topSpots?.update()); // those states' rules just came: closed notes again
setLanding(pickedInlet); // west of Florida, the state you go home to counts too (js/staterules.js)
const fishRank = initFishRank({
  map, hotspots: () => hotspots, ready: fishRulesReady,
  // today's rules for the water the spot is in; when they are too old, the closed-season notes
  keep: (id, water, inState) => keepAt(id, water, inState) ?? (closureFor(id, water, new Date()) ? 'closed' : 'open'),
  stale: rulesStale,
  imageLine() {
    const p = sat?.manifest?.products, day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '');
    const sst = p?.sst_latest?.items?.[0] || p?.sst_blend?.items?.at(-1), chl = p?.chl?.items?.at(-1);
    const t = day(sst?.date || sst?.time), c = day(chl?.date || chl?.time);
    if (!t && !c) return 'No satellite water data on this device, so this is from season, depth and reefs only and offshore fish may be out of order.';
    return `${[t && `Water temp from ${t}`, c && `${t ? 'water' : 'Water'} color from ${c}`].filter(Boolean).join(', ')}.`;
  },
  onShow: (r) => ramps.showTrip(r),
});
document.addEventListener('inletchange', () => { topSpots?.startChanged(); resume.forgetMap(); });
document.addEventListener('tripshown', () => topSpots?.listThisView());
$('#tm-fishrank')?.addEventListener('click', () => openTrip(fishRank));

// Tides and solunar (Plan): tide table, tide curve, moon and feeding times, two weeks ahead (js/tidetable.js)
const tideTable = initTideTable({ map, getMyPosition: () => myPosition, gpsOn: () => watchId !== null });
$('#tm-tides')?.addEventListener('click', () => openTrip(tideTable));

// Before you go (Plan): boat checklist and float plan. Both are sheets beside the rail, saved on the device.
const floatPlan = initFloatPlan({
  map,
  getMyPosition: () => myPosition,
  getRoute: () => (route?.item?.on ? route.plan : null),
});
const checklist = initChecklist({ onOpenFloatPlan: () => { const back = backToTrip; openTrip(floatPlan); backToTrip = back; } });
// Opened from step 3 of Plan my trip: closing the sheet goes back to the trip, not to the map
let backToTrip = false;
function fromTrip(open) { open(); backToTrip = true; }
document.addEventListener('click', (e) => {
  if (!backToTrip || !e.target.closest(':is(#checklist-sheet, #floatplan-sheet, #offline-sheet) .close-btn')) return;
  backToTrip = false;
  openTrip({ open: () => tripPrep.open({ tab: 'ready' }) });
});
// Any screen can hand a fish (and a ramp) to the trip: new CustomEvent('plantrip', { detail: { fish: ['wahoo'], ramp } })
document.addEventListener('plantrip', (e) => openTrip({ open: () => tripPrep.open(e.detail || {}) }));
// Trip prep (Plan > Plan my trip): pick the day, area and fish; get a rundown of rods, rigs, bait and focus
// and plan the day hour by hour (js/dayplan.js)
const tripPrep = initTripPrep({
  map, hotspots: () => hotspots, route: () => route, limits: userLimits, buoyAt: buoyNow,
  keepOn(id, spot, date) {
    const w = watersOf({ id, region: spot.region, lon: spot.lon, lat: spot.lat, shore: spot.shore ?? Infinity });
    return keepOnDate(id, { region: w.region, lon: spot.lon, lat: spot.lat }, w.inState, date, STATE_WATERS_ONLY.has(id));
  },
  opensAfter(id, spot, date) {
    const w = watersOf({ id, region: spot.region, lon: spot.lon, lat: spot.lat, shore: spot.shore ?? Infinity });
    return opensAfter(id, { region: w.region, lon: spot.lon, lat: spot.lat }, w.inState, date);
  },
  openFloatPlan: () => fromTrip(() => openTrip(floatPlan)),
  openChecklist: () => fromTrip(() => openTrip(checklist)),
  openOffline: () => fromTrip(() => offline.open()),
  goTo: (spot) => { closeTrip(); onWater.goTo.start(spot); },
  getMe: () => (watchId !== null ? myPosition : null),
  onStops: () => { if (window.innerWidth < 1000) topSpots?.setOpen(false); }, // it would cover the numbered stops
  openFishRank: () => openTrip(fishRank),
  waterStamp: () => sat?.manifest?.generated || '', waterAge: () => sat?.inputAge() || '',
  onNews: (news) => onWater.opened.then(() => tripBar.show(news)), heading: () => !!onWater?.goTo.active,
  readyState: () => ({ checklist: checklist.progress, floatSent: floatPlan.sent }),
  // pick the fish on the map, go to its spot and let the route planner draw: true once a line is there
  undoLine: undoTripLine,
  openDay: () => openTrip({ open: () => tripPrep.open({ tab: 'day' }) }),
  async drawLine(id, spot) {
    if (!hotspots || !route) return false;
    const was = viewState(), done = (ok) => { setTripUndo([...tripUndo, { before: was, after: viewState() }]); if (!ok) undoTripLine(); return ok; };
    map.jumpTo({ center: [spot.lon, spot.lat], zoom: 9 });
    await hotspots.setSelected([id]);
    route.item.setOn(true);
    buildPanel();
    syncQuick();
    const t0 = Date.now(), before = route.plan;
    while (Date.now() - t0 < 12000) {
      await new Promise((r) => setTimeout(r, 300));
      if (route.plan && route.plan !== before && route.plan.points.length > 1) return done(true);
    }
    return done(route.plan?.points.length > 1);
  },
});
// A planned trip in the coming week changed since you last looked: one line on the map (js/tripbar.js)
const tripBar = initTripBar({ onOpen: (news) => openTrip({ open: () => tripPrep.openNews(news) }) });
// Looked at once the scores are ready, then again when you come back to the app or get signal, at most once an hour
const CHECK_MS = 3600e3;
let tripsAt = 0;
function checkTrips() {
  if (!hotspots || document.visibilityState !== 'visible' || Date.now() - tripsAt < CHECK_MS) return;
  tripsAt = Date.now();
  tripPrep.check().catch((e) => { console.warn('planned trips not checked', e); });
}
setInterval(checkTrips, 60e3); // late enough for newer satellite data to be in
window.addEventListener('online', () => { tripsAt = 0; });
// Guides (Plan > Guides): how-to guides kept as data, one file per guide (data/guides/, docs/GUIDES.md)
const guides = initGuides({ beforeOpen: () => { closeMenus(); for (const id of Object.keys(PANELS)) togglePanel(id, false); views.close(); ramps.close(); closeTrip(); } });
// Download this area (Plan) + the offline pack saved in the background + the Offline badge (js/offline.js)
// Boat trouble (Tools): engine and boat repair steps, calling for help, kit and upkeep (docs/BOAT-HELP.md)
const boatHelp = initBoatHelp({
  getMyPosition: () => myPosition, gpsOn: () => watchId !== null, gpsStart: () => { if (watchId === null) $('#btn-gps').click(); },
  onFix: (fn) => { fixListeners.add(fn); return () => fixListeners.delete(fn); },
});
$('#tm-trouble')?.addEventListener('click', () => openTrip(boatHelp));
const offline = initOffline({ map, getManifest: () => sat?.manifest || null, isOpening: () => opening, sharpRefresh: () => sharpChart?.refresh(), sharpFiles: (box) => (showsSharp() ? sharpChart.files(box) : null), beforeOpen: () => { closeMenus(); for (const id of Object.keys(PANELS)) togglePanel(id, false); views.close(); ramps.close(); closeTrip(); onWater?.today?.close(); } });
// Install the app (Me): one tap on Android/Windows Chrome and Edge, steps for iPhone (js/install.js)
const install = initInstall({ beforeOpen: () => { closeMenus(); for (const id of Object.keys(PANELS)) togglePanel(id, false); views.close(); ramps.close(); closeTrip(); onWater?.today?.close(); } });
// Rigs (Plan > Rigs): every rig for a fish, what to tie and how, plus the knots (js/rigs.js, docs/TRIP-PREP.md)
const rigs = initRigs({ hotspots: () => hotspots, onTripPrep: () => openTrip(tripPrep) });
// Long trip (Plan > Long trip): fuel, gear and permits for the Dry Tortugas and the Bahamas (js/longtrip.js)
setLongTrip(longTripExtra); // long days count the extra miles in Trip prep's range check too
const longTrip = initLongTrip({ map, getBoat: loadBoat, checkRange, onFloatPlan: () => openTrip(floatPlan), onDownload: () => offline.open() });
// Fishing piers (Plan > Fishing piers): every public pier, open or not, and what people catch there (js/piers.js)
const piers = initPiers({
  map, getMyPosition: () => myPosition, onRigs: (fish) => { closeTrip(); rigs.open(fish); },
  onTides: (p) => openTrip({ open: () => tideTable.open(p) }),
  onMap: (p) => {
    const l = LAYERS.find((x) => x.id === 'piers');
    l.on = true;
    loadLazy(l).catch(() => alertMsg(lazyFailText(l)));
    applyLayer(l); persistLayer(l); buildPanel();
    if (!p) return;
    map.getSource('tap')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } });
    map.flyTo({ center: [p.lon, p.lat], zoom: 14, duration: 1200 });
  },
});
// Leaving from (top left of the map): the ramp, marina or inlet the whole app plans from (js/leaving.js)
const leaving = initLeaving({
  map, getMe: () => (watchId !== null ? myPosition : null), openSheet: openTrip, toast: (t) => onWater.toast(t), onBestRamp: () => $('#tm-ramps').click(),
  box: () => (window.innerHeight > window.innerWidth ? START_BOUNDS_UPRIGHT : START_BOUNDS),
  backTo: { 'trip-sheet': () => openTrip({ open: () => tripPrep.open({ tab: tripPrep.tab }) }), 'fishrank-sheet': () => openTrip(fishRank), 'ramps-sheet': () => $('#tm-ramps').click(), 'route-card': () => route?.unfold() },
});
function openPier(id) { openTrip({ open: () => piers.open(id) }); }
tripSheets = [fishRank, tideTable, floatPlan, checklist, tripPrep, longTrip, piers, rigs, guides, boatHelp, offline, install, leaving];
function closeTrip(keep) { for (const t of tripSheets) if (t !== keep) t.close(); }
function openTrip(sheet) {
  backToTrip = false;
  closeMenus();
  for (const id of Object.keys(PANELS)) togglePanel(id, false);
  views.close();
  ramps.close();
  closeTrip();
  sheet.open();
}
$('#tm-floatplan')?.addEventListener('click', () => openTrip(floatPlan));
$('#tm-checklist')?.addEventListener('click', () => openTrip(checklist));
$('#tm-trip')?.addEventListener('click', () => openTrip(tripPrep));
$('#tm-rigs')?.addEventListener('click', () => openTrip(rigs));
$('#tm-longtrip')?.addEventListener('click', () => openTrip(longTrip));
$('#tm-piers')?.addEventListener('click', () => openTrip(piers));
$('#tm-guides')?.addEventListener('click', () => openTrip(guides));
$('#tm-offline')?.addEventListener('click', () => { backToTrip = false; offline.open(); });
// the Plan menu says what is planned
function showPlanned(t) {
  const el = $('#tm-trip-now');
  if (el && t?.fishNames?.length) el.textContent = `${new Date(`${t.date}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}: ${t.fishNames.join(', ')}`;
}
showPlanned(tripPrep.savedTrip);
// Plan > My trip on the map: hides or shows the planned trip, and keeps the trip. With nothing planned it opens the planner.
function syncTripMap() {
  const b = $('#tm-tripmap'), { any, on } = tripPrep.onMap;
  if (any) b.setAttribute('aria-pressed', String(on)); else b.removeAttribute('aria-pressed');
  $('#tm-tripmap-hint').hidden = any;
  $('#btn-plan').classList.toggle('has-on', on);
  rail?.renderPins();
}
$('#tm-tripmap').addEventListener('click', () => {
  const m = tripPrep.onMap;
  if (!m.any) { openTrip(tripPrep); return; }
  if (m.on) { m.hide(); return; }
  closeMenus(); closeTrip(); infoTap++; togglePanel('info-sheet', false);
  m.show();
});
if (!tripPrep.savedTrip) setTripUndo([]);
syncTripMap();
document.addEventListener('tripprep', (e) => { showPlanned(e.detail); syncTripMap(); });
document.addEventListener('tripmap', syncTripMap);
$('#me-install')?.addEventListener('click', () => install.open());

// ---------------------------------------------------------------------------
// Left rail, its panels and menus
// ---------------------------------------------------------------------------
// Panels slide out beside the rail (one at a time); menus pop out next to their button.
// `Map` on phones: Layers, Views and Maps behind one button (js/map-tabs.js)
initMapTabs({
  open: (id) => (id === 'maps-menu' ? toggleMenu(id) : id === 'views-sheet' ? openViews() : togglePanel(id, true)),
  close: (id) => (id === 'maps-menu' ? closeMenus() : id === 'views-sheet' ? views.close() : togglePanel(id, false)),
});
const PANELS = { 'layers-panel': '#btn-layers', 'search-panel': '#btn-search' };
const MENUS = { 'maps-menu': '#btn-maps', 'plan-menu': '#btn-plan', 'tools-menu': '#btn-tools', 'me-menu': '#btn-me', 'pin-menu': '#btn-pin-add', 'settings-menu': '#btn-settings', 'here-menu': '#gps-readout' };

function togglePanel(id, force) {
  const el = document.getElementById(id);
  const show = force ?? el.hidden;
  if (show && PANELS[id]) {
    closeMenus();
    views.close();
    closeTrip();
    for (const other of Object.keys(PANELS)) if (other !== id) togglePanel(other, false);
  }
  el.hidden = !show;
  if (PANELS[id]) $(PANELS[id]).setAttribute('aria-expanded', String(show));
  if (show && id === 'search-panel') rail?.onSearchOpen();
}
$('#btn-layers').addEventListener('click', () => togglePanel('layers-panel'));
$('#btn-search').addEventListener('click', () => togglePanel('search-panel'));
$('#btn-views').addEventListener('click', () => ($('#views-sheet').hidden ? openViews() : views.close()));
$('#me-views').addEventListener('click', () => openViews());
$('#me-catches').addEventListener('click', () => { closeMenus(); catchLog?.openList(); });
$('#me-pins').addEventListener('click', () => { closeMenus(); toggleMenu('pin-menu'); });
// keep the Views rail button lit while the views sheet is open
new MutationObserver(() => $('#btn-views').setAttribute('aria-expanded', String(!$('#views-sheet').hidden)))
  .observe($('#views-sheet'), { attributes: true, attributeFilter: ['hidden'] });

// The rail (a bottom bar on phones) and the position box change size with the screen and orientation.
// Publish their sizes as CSS variables so panels, cards, toasts and map buttons sit clear of them.
function syncChromeSize() {
  const root = document.documentElement.style;
  const W = window.innerWidth, H = window.innerHeight;
  const r = $('#rail').getBoundingClientRect();
  const atBottom = r.width >= W - 1 && r.top > 0;
  root.setProperty('--rail-w', `${atBottom ? 0 : Math.round(r.right)}px`);
  root.setProperty('--rail-h', `${atBottom ? Math.round(H - r.top) : 0}px`);
  // nothing else sits along the bottom now (the safety line moved to the start screen and Settings)
  root.setProperty('--bottom-h', `${atBottom ? Math.round(H - r.top) : 0}px`);
  const tr = $('#top-right').getBoundingClientRect();
  root.setProperty('--top-h', `${Math.round(tr.bottom)}px`);
  root.setProperty('--ro-w', `${Math.round(W - tr.left)}px`);
  root.setProperty('--from-r', `${Math.round($('#btn-from').getBoundingClientRect().right || (atBottom ? 0 : r.right))}px`); // the bar's edge while it is hidden (Go To)
  document.dispatchEvent(new CustomEvent('mobquick')); // the red button hangs under this box: the cards move clear of it
}
syncChromeSize();
if ('ResizeObserver' in window) {
  const ob = new ResizeObserver(syncChromeSize);
  ['#rail', '#top-right', '#btn-from'].forEach((sel) => ob.observe($(sel)));
}
window.addEventListener('resize', syncChromeSize);
window.addEventListener('orientationchange', () => setTimeout(syncChromeSize, 300));

function closeMenus(except) {
  for (const [id, btn] of Object.entries(MENUS)) {
    if (id === except) continue;
    document.getElementById(id).hidden = true;
    $(btn).setAttribute('aria-expanded', 'false');
  }
}
function toggleMenu(id) {
  const el = document.getElementById(id);
  const show = el.hidden;
  closeMenus(id);
  if (show) {
    for (const p of Object.keys(PANELS)) togglePanel(p, false);
    views.close();
    if (id === 'maps-menu') renderMapsMenu();
    if (id === 'tools-menu' || id === 'settings-menu') syncQuick();
    if (id === 'pin-menu') rail?.renderPinMenu();
    el.hidden = false;
    placeMenu(el, $(MENUS[id]));
  }
  el.hidden = !show;
  $(MENUS[id]).setAttribute('aria-expanded', String(show));
}
// Plan > More makes the menu taller: put it back on the screen and show the rows that opened
$('#plan-more').addEventListener('toggle', (e) => {
  if ($('#plan-menu').hidden) return;
  placeMenu($('#plan-menu'), $('#btn-plan'));
  if (e.target.open) $('#plan-menu').scrollTop = $('#plan-menu').scrollHeight;
});
// Beside its rail button (top lined up, kept on screen); above it when the rail is a bottom bar;
// under the gear for Settings.
function placeMenu(el, btn) {
  const W = window.innerWidth, H = window.innerHeight;
  const b = btn.getBoundingClientRect();
  const cs = getComputedStyle(document.documentElement);
  const railW = parseFloat(cs.getPropertyValue('--rail-w')) || 0;
  const bottomH = parseFloat(cs.getPropertyValue('--bottom-h')) || 0;
  el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.maxHeight = '';
  if (document.documentElement.dataset.layout.startsWith('phone')) return; // css/layouts.css: they sit on the bar
  const under = parseFloat(cs.getPropertyValue('--goto-b')) || 0; // the Go To bar: its numbers and Stop stay in sight
  if (under) el.style.maxHeight = `${Math.round(H - bottomH - under - 16)}px`;
  const w = el.offsetWidth, h = el.offsetHeight;
  let left, top;
  if (btn.id === 'btn-settings' || btn.id === 'gps-readout') {
    left = Math.max(railW + 8, W - w - 8);
    const q = document.body.classList.contains('mob-dock') ? null : $('#mob-quick')?.getBoundingClientRect(); // on the water: beside the red button, never over it
    if (q?.width && q.left - w - 8 >= railW + 8) left = q.left - w - 8;
    top = Math.max(b.bottom, under) + 8;
    el.style.maxHeight = `${Math.round(H - bottomH - top - 8)}px`; // it starts lower than the others: scroll, never run off the screen
  } else if (railW > 0) {
    left = railW + 8;
    top = Math.max(under + 8, Math.min(b.top, H - bottomH - h - 8));
  } else {
    left = Math.max(8, Math.min(b.left + (b.width - w) / 2, W - w - 8));
    top = Math.max(8, H - bottomH - h - 8);
  }
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
}
for (const [id, btn] of Object.entries(MENUS)) if (id !== 'here-menu') $(btn).addEventListener('click', () => toggleMenu(id)); // the position box: see Live GPS
document.addEventListener('click', (e) => { if (e.target.closest('[data-close-menu]')) closeMenus(); });
// tapping the map or another button outside a menu closes it
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.tools-menu, [aria-haspopup], #mob-quick')) return; // Man overboard stands elsewhere while a menu is open: closing it here would move the button from under the finger
  closeMenus();
});
// Escape, focus and screen reader names for every sheet and menu: js/a11y.js
initA11y();
// Rail pins and search-everything (js/rail.js)
const GENERIC_STRUCT = /^(charted|mapped|survey-confirmed|foul ground|fish haven)/i;
let reefIndex = null;
function reefList() {
  if (reefIndex || !structuresData) return reefIndex;
  const by = new Map();
  for (const f of structuresData.features) {
    const p = f.properties;
    if (!p.name || GENERIC_STRUCT.test(p.name)) continue;
    const key = p.name.trim().replace(/\s+/g, ' ');
    const g = by.get(key);
    if (g) g.n++;
    else by.set(key, { name: key, n: 1, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], category: (p.category || '').replace('_', ' '), depth: p.depth_ft, feature: f });
  }
  reefIndex = [...by.values()];
  return reefIndex;
}
function railItems() {
  const out = [];
  for (const sec of panelSections) for (const it of sec.items) {
    if (it.choices) continue;
    const fish = sec.id === 'fish' && it.id !== 'hotspots' && it.id !== 'route' && !(cobiaRun && it.id === cobiaRun.item.id);
    out.push({ id: it.id, label: it.label, keywords: Array.isArray(it.keywords) ? it.keywords.join(' ') : it.keywords || '', on: !!it.on, group: fish ? 'fish' : 'layer' });
  }
  return out;
}
function railToggleItem(id) {
  for (const sec of panelSections) for (const it of sec.items) {
    if (it.id !== id) continue;
    it.on = !it.on;
    try { it.onToggle?.(it.on); } catch (err) { console.error(err); }
    panel?.updateItem(id, { on: it.on });
    syncQuick();
    return;
  }
}
// Rows of the Plan, Tools, Me and Settings menus, for Search and the pins. `pin: false` = not worth a button on the bar.
const TOOL_MENUS = { 'plan-menu': 'Plan', 'tools-menu': 'Tools', 'me-menu': 'Me', 'settings-menu': 'Settings' };
const NO_PIN = new Set(['btn-tips', 'btn-safety', 'btn-gpx-import', 'me-install']);
function railTools() {
  return Object.entries(TOOL_MENUS).flatMap(([menu, where]) => [...document.querySelectorAll(`#${menu} .tm-item[id]:not([hidden])`)]
    .filter((b) => b.id !== 'me-views' && b.id !== 'me-pins' && b.id !== 'me-settings' && !(b.id === 'btn-zoom' && document.documentElement.dataset.layout !== 'phone') && !(b.id === 'me-install' && install?.installed()))
    .map((b) => {
      const icoEl = b.querySelector('.tm-ico');
      const ico = icoEl?.dataset.ico || icoEl?.textContent || '•';
      const txt = b.querySelector('.tm-txt');
      const label = (txt ? txt.firstChild.textContent : b.textContent.replace(ico, '')).trim();
      return { id: b.id, label, icon: ico, where, pin: !NO_PIN.has(b.id), keywords: b.dataset.kw || '', on: b.hasAttribute('aria-pressed') ? b.getAttribute('aria-pressed') === 'true' : undefined };
    }));
}
// Fly to a place, reef or saved spot and open its card.
function goToPlace(h) {
  if (h.pier) { openPier(h.pier); return; }
  map.flyTo({ center: [h.lon, h.lat], zoom: Math.max(map.getZoom(), h.zoom || 11), duration: 1200 });
  map.getSource('tap')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [h.lon, h.lat] } });
  const wpt = h.wpt ? { properties: { name: h.wpt.name, desc: h.wpt.desc, uid: h.wpt.uid } } : null;
  showInfo({ lon: h.lon, lat: h.lat }, h.reef ? h.reef.feature : null, null, null, wpt, null, null);
}
rail = initRail({
  items: railItems,
  toggleItem: railToggleItem,
  tools: railTools,
  runTool: (id) => document.getElementById(id)?.click(),
  presets: () => PRESET_VIEWS,
  saved: () => views.saved,
  useView: (kind, id) => (kind === 'preset' ? views.usePreset(id) : views.useSaved(id)),
  viewOn: (kind, id) => views.isActive(kind, id),
  places: () => (westLand(), [ // a search looks at every state
    ...PORTS.map((i) => ({ name: i.name, lon: i.lon, lat: i.lat, kind: 'Inlet or pass', zoom: 11, rank: 1e9 })),
    ...(landData?.features || []).filter((f) => f.geometry.type === 'Point' && f.properties.n)
      .map((f) => ({ name: f.properties.n, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], kind: f.properties.st ? `Town, ${f.properties.st}` : 'Town', zoom: 11, rank: f.properties.p || 0 })),
  ]),
  piers: () => piers.search(),
  // Search with nothing typed: the fish that are around here this month, best season first
  inSeason: () => { const c = map.getCenter(); return hotspots?.suggestedSpecies(c.lng, c.lat).map((s) => s.id) || []; },
  reefs: () => { showGulfPlaces(null, true); return reefList(); }, // a search looks at every state, wherever the map is
  waypoints: () => gpx?.getWaypoints() || [],
  coords: (text) => { const p = parseLatLon(text); return p && { ...p, label: formatLatLon(p.lat, p.lon) }; },
  goTo: goToPlace,
  closeAll: () => { closeMenus(); for (const p of Object.keys(PANELS)) togglePanel(p, false); views.close(); ramps.close(); closeTrip(); },
  showingFish: () => (hotspots?.item.on ? hotspots.selected : []),
  fishName: (id) => { // local name where the map is (e.g. "White trout" in NE), else the common name
    try { const c = map.getCenter(); const n = hotspots?.seasonAt(c.lng, c.lat)?.names?.[id]; if (n) return n; } catch { /* not ready */ }
    return hotspots?.speciesName(id) || id;
  },
  switchFish: async (id) => {
    if (!hotspots) return;
    await hotspots.setSelected([id]);
    hotspots.item.setOn(true);
    buildPanel();
    syncQuick();
  },
});
// fish and layer switches in the Layers panel light up their pinned rail icons
$('#layer-list').addEventListener('change', () => setTimeout(() => rail.renderPins(), 0));
document.addEventListener('railpins', () => views.render());

// Phone held upright: one line for the fish and the route, one button that finds you (js/phone-screen.js)
initPhoneScreen({ topSpots: () => topSpots, route: () => route, findMe });
// Card rules (js/cards.js, docs/CARDS.md): only cards that are useful together share the screen.
initCards({
  map,
  topSpots: () => topSpots,
  route: () => route,
  satLabel: () => sat,
  closeSheetsExcept(keep) {
    const k = new Set(keep || []);
    const shut = (id, fn) => { if (!k.has(id) && document.getElementById(id) && !document.getElementById(id).hidden) fn(); };
    for (const p of Object.keys(PANELS)) shut(p, () => togglePanel(p, false));
    shut('views-sheet', () => views.close());
    shut('ramps-sheet', () => ramps.close());
    shut('fishrank-sheet', () => fishRank.close());
    shut('spots-sheet', () => spots.close());
    shut('tides-sheet', () => tideTable.close());
    shut('trip-sheet', () => tripPrep.close());
    shut('longtrip-sheet', () => longTrip.close());
    shut('piers-sheet', () => piers.close());
    shut('rigs-sheet', () => rigs.close());
    shut('guides-sheet', () => guides.close());
    shut('boathelp-sheet', () => boatHelp.close());
    shut('today-sheet', () => onWater?.today?.close());
    shut('anchor-sheet', () => onWater?.mob?.close());
    shut('checklist-sheet', () => checklist.close());
    shut('floatplan-sheet', () => floatPlan.close());
    shut('offline-sheet', () => offline.close());
    shut('install-sheet', () => install.close());
    shut('rules-sheet', () => togglePanel('rules-sheet', false));
    shut('catch-sheet', () => catchLog?.close());
  },
  closeTap() {
    infoTap++; // a card still waiting for its depth stays closed too
    if ($('#info-sheet').hidden) return;
    togglePanel('info-sheet', false);
    map.getSource('tap')?.setData(emptyFC);
  },
});

// "Rigs" on a fish card: Plan > Rigs, with that fish picked
$('#info-body').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rigs-for]');
  if (b) { closeTrip(); rigs.open(b.dataset.rigsFor); }
});

document.querySelectorAll('[data-close]').forEach((b) =>
  b.addEventListener('click', () => {
    togglePanel(b.dataset.close, false);
    if (b.dataset.close === 'info-sheet') infoTap++;
    if (b.dataset.close === 'info-sheet') map.getSource('tap')?.setData(emptyFC);
  }));

function alertMsg(text) {
  $('#info-body').innerHTML = `<p class="warn">${esc(text)}</p>`;
  togglePanel('info-sheet', true);
}

// Fishing rules (js/rules-sheet.js): "Can I keep it?" for the water on screen, then where each rule book applies
const rulesSheet = initRulesSheet({
  fetchJSON,
  species: () => (hotspots?.species || []).filter((x) => !x.infoOnly).map((x) => ({ id: x.id, name: x.common_name })).sort((x, y) => x.name.localeCompare(y.name)),
  // the point too, not just the area: redfish, snook and trout rules change along the coast
  waters: () => {
    const id = hotspots?.species?.[0]?.id, c = map.getCenter(), port = pickedInlet();
    const at = (how, p, name = '') => { const st = p && regionFor({ lon: p.lon, lat: p.lat }), region = STATES[st] ? st : id && p && hotspots.fishSeasonAt(id, p.lon, p.lat)?.region; return region ? { how, region, lon: p.lon, lat: p.lat, name } : null; };
    const list = [at('gps', watchId !== null ? myPosition : null), at('port', port, fromLabel()), at('map', { lon: c.lng, lat: c.lat })].filter(Boolean);
    // looking at another state's water: that state first, wherever the boat is
    return STATES[list.at(-1)?.region] && list.at(-1).how === 'map' ? [list.at(-1), ...list.slice(0, -1)] : list;
  },
  onMap: () => (hotspots?.item.on ? hotspots.selected : []),
});
$('#btn-rules').addEventListener('click', () => {
  togglePanel('layers-panel', false);
  closeMenus();
  togglePanel('rules-sheet', true); // first, then its text: opening late moved the Man overboard button in the middle of a press
  rulesSheet.open();
});

// Day / Night / Sunlight look (js/theme.js, css/theme.css). The switch sits in Settings (#theme-slot);
// the map follows through js/map-theme.js. These entries are the map layers built with app.js helpers.
mountThemeSwitch();
// Auto Night: Night look after sunset at the map center, Day after sunrise (when the chosen look is Day)
startAutoNight(() => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng }; });
document.addEventListener('themechange', () => { if (panel) buildPanel(); }); // legends follow the theme
function appMapTheme() {
  const T = (day, night, sun = day) => ({ day, night, sun });
  const contour = T(contourColorExpr(CONTOUR_COLORS), contourColorExpr(CONTOUR_COLORS_NIGHT), contourColorExpr(CONTOUR_COLORS_HC));
  const road = T(roadColorExpr(ROAD_COLORS), roadColorExpr(ROAD_COLORS_NIGHT), roadColorExpr(ROAD_COLORS_HC));
  const halo = T('#ffffff', '#111417', '#ffffff');
  const thin = ['interpolate', ['linear'], ['zoom'], 5, 1, 9, 1.8, 13, 2.6];
  return {
    'contours-line': { 'line-color': contour, 'line-width': T(thin, thin, ['interpolate', ['linear'], ['zoom'], 5, 2, 9, 3.5, 13, 5]) },
    'contours-label': { 'text-color': contour, 'text-halo-color': halo, 'text-halo-width': T(2, 2, 3), 'layout:text-size': T(14, 14, 17) },
    'contours-minor': { 'line-color': T('#4d6a78', '#9fb6c2', '#22343d'), 'line-width': T(['interpolate', ['linear'], ['zoom'], 9, 0.8, 13, 1.4], ['interpolate', ['linear'], ['zoom'], 9, 0.8, 13, 1.4], ['interpolate', ['linear'], ['zoom'], 9, 1.4, 13, 2.4]) },
    'contours-minor-label': { 'text-color': T('#37505c', '#b9ccd6', '#000000'), 'text-halo-color': halo, 'text-halo-width': T(1.6, 1.6, 2.4), 'layout:text-size': T(12, 12, 15) },
    'land-road': { 'line-color': road, 'line-width': T(roadWidthExpr(1), roadWidthExpr(1), roadWidthExpr(1.4)) },
    'land-road-casing': { 'line-color': T('#ffffff', '#111417', '#ffffff'), 'line-gap-width': T(roadWidthExpr(1), roadWidthExpr(1), roadWidthExpr(1.4)), 'line-width': T(1.5, 1.5, 2.5) },
    'land-road-label': { 'text-color': road, 'text-halo-color': halo, 'text-halo-width': T(2.2, 2.2, 3) },
    'land-state-casing': { 'line-color': halo },
    'land-state': { 'line-color': T(STATE_COLOR, STATE_COLOR_NIGHT, '#000000'), 'line-width': T(stateWidthExpr(), stateWidthExpr(), stateWidthExpr(1.4)) },
    'land-state-label': { 'text-color': T(STATE_COLOR, STATE_COLOR_NIGHT, '#000000'), 'text-halo-color': halo, 'text-halo-width': T(2.2, 2.2, 3), 'layout:text-size': T(13, 13, 16) },
    'land-town': {
      'text-color': T(TOWN_COLOR, ['case', ['==', ['get', 'c'], 2], '#8a949c', '#b8bec4'], '#000000'),
      'text-halo-color': halo, 'text-halo-width': T(2.2, 2.2, 3), 'layout:text-size': T(townSizeExpr(0), townSizeExpr(0), townSizeExpr(3)),
    },
  };
}

// Keep screen on (Screen Wake Lock API). GPS, Follow me, Go To and the anchor alarm also keep it on while they
// run ("holds"); when they stop it goes back to what the Keep screen on switch says.
let wakeLock = null;
const wakeBtn = $('#btn-wake');
const wakeHolds = new Set();
const wakeWanted = () => !!settings.wake || wakeHolds.size > 0;
async function applyWakeLock() {
  const show = (ok) => { // ON only when the screen really stays on
    document.body.classList.toggle('wake-failed', !ok && wakeWanted());
    wakeBtn.setAttribute('aria-pressed', String(ok && wakeWanted()));
    syncQuick();
  };
  if (!('wakeLock' in navigator)) { wakeBtn.disabled = true; show(false); return; }
  show(true);
  try {
    if (wakeWanted() && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!wakeWanted() && wakeLock) {
      await wakeLock.release(); wakeLock = null;
    }
  } catch { show(false); } // the device said no, e.g. battery saver, or an app on the Home Screen of an iPhone before iOS 18.4
}
function holdWake(tag) { wakeHolds.add(tag); applyWakeLock(); }
function releaseWake(tag) { if (wakeHolds.delete(tag)) applyWakeLock(); }
// tapping it while it is on (by you or by GPS) turns it off for now; tapping it while off turns it on for good.
// Go To and the anchor alarm keep their holds: a dark screen there would hide a steer-back or a dragging anchor.
wakeBtn.addEventListener('click', () => {
  if (wakeWanted() && (settings.wake || !document.body.classList.contains('wake-failed'))) { settings.wake = false; wakeHolds.delete('gps'); wakeHolds.delete('follow'); } else settings.wake = true;
  saveSettings(); applyWakeLock();
});

// Zoom buttons: a phone has them off, because two fingers do it and they cover the map (css/layouts.css)
function setZoomButtons(on) { document.body.classList.toggle('zoom-on', on); $('#btn-zoom').setAttribute('aria-pressed', String(on)); }
setZoomButtons(!!settings.zoomButtons);
$('#btn-zoom').addEventListener('click', () => { settings.zoomButtons = !settings.zoomButtons; saveSettings(); setZoomButtons(settings.zoomButtons); });
$('#me-settings').addEventListener('click', () => toggleMenu('settings-menu'));
mountNotesSwitch($('#btn-notes')); // Settings > Helpful notes

// Settings > Safety note: the start screen again (safety list, "Not for navigation", Terms link)
$('#btn-safety').addEventListener('click', () => { closeMenus(); showSafetyNote({ force: true }); });
document.addEventListener('visibilitychange', applyWakeLock);
applyWakeLock();

// ---------------------------------------------------------------------------
// Catch log ("Fish on!"): Tools row, "Log catch" on the tap card, yellow dots on the map
// ---------------------------------------------------------------------------
function nearestStructure(lon, lat, maxNM = 1) {
  let best = null, bd = Infinity;
  for (const f of structuresData?.features || []) {
    const [x, y] = f.geometry?.coordinates || [];
    if (Math.abs(y - lat) > 0.02 || Math.abs(x - lon) > 0.025) continue; // ~1.2 nm box first
    const d = distNM(lat, lon, y, x);
    if (d < bd) { bd = d; best = f; }
  }
  if (!best || bd > maxNM) return null;
  const p = best.properties || {};
  return { name: p.name || structureTypes[p.structure_type]?.label || 'Unnamed structure', type: p.structure_type || p.category || null, dist_nm: Math.round(bd * 100) / 100 };
}

async function depthAndSource(lon, lat) {
  const c = {};
  const { avg: grid, fine } = await depthFine(lon, lat); // the average: the better guess for where fish were
  const chartFt = inshore?.chartDepthAt(lon, lat) ?? null;
  if (grid && (fine || !(grid < 40 && chartFt != null))) { c.depth_ft = grid; c.depth_source = fine ? 'NOAA depth surveys (~200 yd grid)' : 'depth grid (~0.5 nm)'; }
  else if (chartFt != null) { c.depth_ft = Math.max(1, Math.round(chartFt)); c.depth_source = 'chart (low tide)'; }
  return c;
}

async function catchContext(lon, lat, speciesId) {
  const c = await depthAndSource(lon, lat);
  const v = sat ? sat.valueAt(lon, lat) : {};
  if (v?.sstF != null) { c.sst_f = v.sstF; c.sst_source = v.sstProduct || 'satellite'; c.sst_age_h = v.sstAgeH; }
  if (v?.chl != null) c.chl_mg_m3 = Math.round(v.chl * 1000) / 1000;
  let hotspot = null;
  if (hotspots && !String(speciesId).startsWith('other:')) {
    try {
      const r = await hotspots.scoreAt(lon, lat, [speciesId]);
      const sc = r.scores.find((x) => x.id === speciesId);
      hotspot = { score: sc ? sc.score : null, region: r.region, month: r.month, fish_on_map: hotspots.item.on ? hotspots.selected : [],
        struct_match: sc?.structName && sc.structDist < 1 ? { name: sc.structName, dist_nm: Math.round(sc.structDist * 100) / 100 } : null };
      // water temp from the hot spot inputs when the SST layer is off
      if (c.sst_f == null && Number.isFinite(r.env?.sstF)) { c.sst_f = Math.round(r.env.sstF * 10) / 10; c.sst_source = 'hot spot SST'; }
      if (c.chl_mg_m3 == null && Number.isFinite(r.env?.chl)) c.chl_mg_m3 = Math.round(r.env.chl * 1000) / 1000;
    } catch (e) { console.warn('catch log: hot spot score failed', e); }
  }
  try { Object.assign(c, await conditionsFor(lon, lat)); } catch { /* offline with no cached tide/wind files */ }
  return { conditions: c, structure: nearestStructure(lon, lat), hotspot };
}

function initCatchLogUI() {
  const log = initCatchLog(map, {
    getMyPosition: () => myPosition,
    getContext: catchContext,
    tripButton: () => (REPORTS_URL ? '<button class="wide-btn" data-trip="open">How was the trip? Tell us</button>' : ''),
    getSpecies: () => (hotspots?.species || []).filter((s) => !s.infoOnly).map((s) => ({ id: s.id, name: s.common_name })).sort((a, b) => a.name.localeCompare(b.name)),
    getSuggested: (lon, lat) => [
      ...(hotspots?.item.on ? hotspots.selected : []),
      ...(hotspots?.suggestedSpecies(lon, lat) || []).map((s) => s.id),
    ],
  });
  $('#btn-catch').addEventListener('click', () => { closeMenus(); togglePanel('layers-panel', false); log.open(); });
  const trips = initTripShare(map, {
    sheet: log.sheet, url: REPORTS_URL,
    getMyPosition: () => myPosition,
    getCatches: () => log.records,
    getSpecies: () => (hotspots?.species || []).filter((s) => !s.infoOnly).map((s) => ({ id: s.id, name: s.common_name })).sort((a, b) => a.name.localeCompare(b.name)),
    getPicked: () => (hotspots?.item.on ? [...hotspots.selected] : []),
    getSuggested: (lon, lat) => (hotspots?.suggestedSpecies(lon, lat) || []).map((s) => s.id),
    placeInfo: async (lon, lat) => {
      const inside = await inshore?.isInshore(lon, lat).catch(() => false);
      return { inshore: !!inside, depth_ft: (await depthAndSource(lon, lat)).depth_ft ?? null };
    },
    scorePlace: async (lon, lat, ids, month) => {
      if (!ids.length || !hotspots) return { scores: {}, sat: false };
      const r = await hotspots.scoreAt(lon, lat, ids, month);
      return { sat: Number.isFinite(r.env?.sstF), scores: Object.fromEntries(ids.map((id) => [id, r.closed?.ids?.includes(id) ? 'closed' : r.scores.find((x) => x.id === id)?.score ?? null])) };
    },
  });
  if (trips) {
    $('#btn-trip').hidden = false;
    $('#btn-trip').addEventListener('click', () => { closeMenus(); togglePanel('layers-panel', false); trips.open(); });
  }
  return log;
}

// ---------------------------------------------------------------------------
// Live GPS
// ---------------------------------------------------------------------------
let watchId = null;
let atSea = false; // GPS shows the boat outside the inlets (js/inlets.js)
let follow = false;
let followStartedGPS = false; // Follow me turned GPS on, so turning Follow me off turns it back off
let lastFix = null;      // {lon, lat, t}
let lastHeading = null;
export let myPosition = null; // {lon, lat} for later tools (measure to waypoint)

$('#btn-gps').addEventListener('click', () => { followStartedGPS = false; gpsByTools = false; return watchId === null ? startGPS() : stopGPS(); });
// Tools that need GPS (Go To, man overboard, anchor alarm) turn it on if it was off and back off when the last one stops
const gpsHolds = new Set();
let gpsByTools = false;
function holdGPS(tag) {
  gpsHolds.add(tag);
  if (watchId === null) { startGPS(); gpsByTools = true; }
}
function releaseGPS(tag) {
  if (!gpsHolds.delete(tag) || gpsHolds.size) return;
  if (gpsByTools && !followStartedGPS && watchId !== null) stopGPS();
  gpsByTools = false;
}
const fixListeners = new Set();
let lastMotion = { kn: null, hdg: null };
// The position box: turns GPS on while it is off, else opens what you need where you are (#here-menu)
const runText = (to) => (to.nm == null ? '' : `${to.nm.toFixed(1)} nm at ${brg3(to.brg)}`);
function renderHeadIn(choose) {
  const to = wayIn(myPosition, pickedInlet()), near = choose ? nearInlets(myPosition) : [];
  $('#here-in-now').textContent = to ? `${[to.name, runText(to)].filter(Boolean).join(', ')}. Straight line: steer around land and shoals.` : 'Pick your inlet once, the app remembers it';
  $('#here-other').hidden = !to || choose;
  $('#here-inlets').innerHTML = !choose ? '' : near.length
    ? near.map((x) => `<button type="button" class="tm-item" data-inlet="${esc(x.id)}"><span class="tm-txt">${esc(x.name)}<small>${esc(runText(x))}</small></span></button>`).join('')
    : `<p class="tm-hint">${myPosition ? `No inlet we know within 100 nm.` : 'Waiting for GPS. Try again in a moment.'}</p>`;
}
function steerIn() {
  const to = wayIn(myPosition, pickedInlet());
  if (!to) { renderHeadIn(true); placeMenu($('#here-menu'), $('#gps-readout')); return; }
  closeMenus();
  onWater.goTo.start({ lon: to.lon, lat: to.lat, name: to.name });
  onWater.toast('Straight line to the inlet: steer around land and shoals.');
}
$('#gps-readout').addEventListener('click', () => {
  if (watchId === null) { startGPS(); return; }
  renderHeadIn(false);
  $('#here-follow').setAttribute('aria-pressed', String(follow));
  toggleMenu('here-menu');
});
$('#here-save').addEventListener('click', async () => {
  closeMenus();
  const at = await onWater.getFreshPosition(8000);
  if (at) spots?.saveHere(at); else onWater.toast('No GPS position right now, so nothing was saved. Try again in a moment.');
});
$('#here-follow').addEventListener('click', () => { closeMenus(); $('#btn-follow').click(); });
$('#here-in').addEventListener('click', steerIn);
$('#here-other').addEventListener('click', () => { renderHeadIn(true); placeMenu($('#here-menu'), $('#gps-readout')); });
$('#here-inlets').addEventListener('click', (e) => {
  const id = e.target.closest('[data-inlet]')?.dataset.inlet;
  if (id) { pickInlet(id); steerIn(); }
});
$('#btn-follow').addEventListener('click', () => {
  follow = !follow;
  $('#btn-follow').setAttribute('aria-pressed', String(follow));
  syncQuick();
  if (!follow) { if (followStartedGPS && watchId !== null) stopGPS(); followStartedGPS = false; }
  if (follow && watchId === null) { startGPS(); followStartedGPS = true; }
  if (follow && myPosition) map.easeTo({ center: [myPosition.lon, myPosition.lat], duration: 500 });
  if (follow) closeMenus();
  resume.save();
});
function stopFollow() { if (follow) { follow = false; $('#btn-follow').setAttribute('aria-pressed', 'false'); syncQuick(); resume.save(); } }
map.on('dragstart', stopFollow);
// Going to look at another place lets go of the boat as well, or the next GPS position would pull the map straight back.
for (const go of ['flyTo', 'fitBounds']) { const was = map[go]; map[go] = function (...a) { stopFollow(); return was.apply(this, a); }; }

// The round button on a phone: GPS on and the boat in the middle. A second tap lets go of the map and leaves GPS on.
function findMe() {
  if (watchId === null) { if (!('geolocation' in navigator)) { startGPS(); return; } startGPS(); }
  followStartedGPS = false;
  $('#btn-follow').click();
}
let startFix = false; // GPS was just turned on: the next fix is the first
function startGPS() {
  if (!('geolocation' in navigator)) { $('#gps-readout').textContent = 'No GPS on this device'; $('#gps-readout').classList.remove('is-off'); return; }
  $('#gps-readout').textContent = 'Finding GPS…';
  $('#gps-readout').classList.remove('is-off');
  startFix = true;
  $('#btn-gps').setAttribute('aria-pressed', 'true');
  watchId = navigator.geolocation.watchPosition(onFix, onGpsError, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
  settings.gps = true; saveSettings();
  document.dispatchEvent(new CustomEvent('gpschange'));
  holdWake('gps'); // web apps lose GPS when the screen sleeps
}
function stopGPS() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null; atSea = false;
  topSpots?.startChanged(); // runs from your inlet again
  $('#btn-gps').setAttribute('aria-pressed', 'false');
  $('#gps-readout').textContent = 'GPS off · tap to start';
  $('#gps-readout').classList.add('is-off');
  map.getSource('me')?.setData(emptyFC);
  map.getSource('meAcc')?.setData(emptyFC);
  settings.gps = false; saveSettings();
  gpsByTools = false;
  document.dispatchEvent(new CustomEvent('gpschange'));
  releaseWake('gps');
}
function onGpsError(err) {
  const msg = err.code === 1 ? 'GPS permission denied. Allow location for this site.' : err.code === 3 ? 'Waiting for GPS…' : 'GPS unavailable';
  if (err.code === 1) stopGPS();
  $('#gps-readout').textContent = msg; // after stopGPS, which writes its own line
  $('#gps-readout').classList.remove('is-off');
}
function onFix(pos) {
  const { longitude: lon, latitude: lat, accuracy, speed, heading } = pos.coords;
  const now = pos.timestamp || Date.now();
  let kn = typeof speed === 'number' && !Number.isNaN(speed) ? speed * MS_TO_KN : null;
  let hdg = typeof heading === 'number' && !Number.isNaN(heading) ? heading : null;
  // Some devices report no speed/heading (often when slow or stopped): derive them from the last real
  // movement, ignoring GPS jitter (a 10 m wobble in 1 s would otherwise read as ~19 kn).
  let moved = true;
  if (lastFix) {
    const dtS = (now - lastFix.t) / 1000;
    const dM = distanceNM(lastFix, { lat, lon }) * 1852;
    moved = dtS >= 3 && dM > Math.max(15, 2 * (accuracy || 0));
    if (kn === null) kn = moved ? (dM / 1852) / (dtS / 3600) : 0;
    if (hdg === null && moved) hdg = bearingDeg(lastFix, { lat, lon });
  }
  if (kn !== null && kn < 0.8) hdg = null; // drifting: heading is noise
  if (hdg !== null) lastHeading = hdg;
  const showHdg = kn !== null && kn >= 0.8 ? lastHeading : null;
  if (!lastFix || moved || (now - lastFix.t) > 30000) lastFix = { lon, lat, t: now };
  const first = !myPosition || startFix;
  startFix = false;
  myPosition = { lon, lat, acc: accuracy, t: now };
  const out = outAtSea(myPosition, depthAt(lon, lat));
  if (first || out !== atSea) { atSea = out; topSpots?.startChanged(); } // runs from where you are, once you are out

  const props = showHdg !== null ? { heading: showHdg } : {};
  map.getSource('me')?.setData({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [lon, lat] } });
  map.getSource('meAcc')?.setData({ type: 'Feature', properties: {}, geometry: circlePolygon(lon, lat, Math.min(accuracy || 0, 2000)) });

  const sog = kn === null ? '--' : kn.toFixed(1);
  const cog = showHdg === null ? '---' : String(Math.round(showHdg)).padStart(3, '0');
  const { ft: d, held } = depthNow(lon, lat), dangers = dangerNow({ lon, lat }, d, accuracy);
  // position box: latitude and longitude on their own lines, then speed, heading and depth, then a charted wreck or rock that stands above that depth
  const [latTxt, lonTxt] = formatLatLon(lat, lon).split(/\s{2,}/);
  $('#gps-readout').innerHTML =
    `<span class="ro-pos">${esc(latTxt)}</span><span class="ro-pos">${esc(lonTxt ?? '')}</span>` +
    `<span class="ro-nav">${accuracy > 500 ? 'Approx. · ' : ''}${sog} kn · ${cog}°T${d ? ` · ${held ? '' : 'avg '}~${d} ft` : ''}</span>` +
    dangers.map((t) => `<span class="ro-danger">⚠ ${esc(t)}</span>`).join('');
  if (follow) map.easeTo({ center: [lon, lat], duration: 600 });
  lastMotion = { kn, hdg: showHdg };
  for (const fn of fixListeners) { try { fn(myPosition); } catch (err) { console.error(err); } }
}
if (settings.gps) {
  startGPS();
  if (resume.start?.follow) { follow = true; followStartedGPS = resume.start.followGPS; $('#btn-follow').setAttribute('aria-pressed', 'true'); syncQuick(); }
}
resume.watch({ map, read: () => ({ picked: hotspots?.selected, fishOn: hotspots?.item.on, follow, followGPS: followStartedGPS }) });

// On the water (js/onwater.js): Today card, Go To, man overboard, anchor alarm, share by link, first-run tips
onWater = initOnWater({
  map, getMyPosition: () => myPosition, getMotion: () => lastMotion,
  onFix: (fn) => { fixListeners.add(fn); return () => fixListeners.delete(fn); },
  holdGPS, releaseGPS, holdWake, releaseWake, gpsOn: () => watchId !== null,
  following: () => follow,
  getManifest: () => sat?.manifest || null,
  closeAll: () => { closeMenus(); for (const p of Object.keys(PANELS)) togglePanel(p, false); views.close(); ramps.close(); closeTrip(); infoTap++; togglePanel('info-sheet', false); },
  openTides: () => openTrip(tideTable),
  saveSpot: (s) => (s.uid ? spots?.openEdit(s.uid) : spots?.openNew(s)),
  onChange: syncQuick,
  safetyShown,
});

function makeArrowImage() {
  const size = 72; // drawn at 2x
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.beginPath();
  g.moveTo(0, -32); g.lineTo(16, 10); g.lineTo(0, 2); g.lineTo(-16, 10); g.closePath();
  g.fillStyle = '#1e88e5'; g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineJoin = 'round';
  g.stroke(); g.fill();
  return g.getImageData(0, 0, size, size);
}

// ---------------------------------------------------------------------------
// Tap to read
// ---------------------------------------------------------------------------
map.on('click', (e) => {
  if (measure?.isActive()) return;
  if (tripPrep.tapStop(e.point)) { infoTap++; togglePanel('info-sheet', false); return; } // a numbered stop of the planned day
  const { lng, lat } = e.lngLat;
  const pad = 22; // generous touch target
  const box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
  const layers = [...(catchLog ? [catchLog.tapLayer] : []), 'structures-circle', 'piers-circle', 'reefzones-fill', 'hardbottom-fill', 'oldgrounds-fill', 'gpx-icon', 'breaks-ledge-glow', 'breaks-line', 'breaks-line-minor', ...(gulfStream?.tapLayers || [])].filter((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
  const hits = layers.length ? map.queryRenderedFeatures(box, { layers }) : [];

  // nearest structure point to the tap
  let nearest = null, best = Infinity;
  for (const f of hits) {
    if (!['structures-circle', 'gpx-icon', 'piers-circle'].includes(f.layer.id)) continue;
    const p = map.project(f.geometry.coordinates);
    const up = f.layer.id === 'gpx-icon' ? Math.max(0, Math.min(PIN_HEAD, p.y - e.point.y)) : 0; // anywhere on your pin counts as on it
    const dd = (p.x - e.point.x) ** 2 + (p.y - up - e.point.y) ** 2;
    if (dd < best) { best = dd; nearest = f; }
  }
  const zone = hits.find((f) => f.layer.id === 'reefzones-fill');
  const wpt = hits.find((f) => f.layer.id === 'gpx-icon');
  const hard = hits.find((f) => f.layer.id === 'hardbottom-fill');
  // grounds overlap: list the smallest (closest described) first
  const grounds = hits.filter((f) => f.layer.id === 'oldgrounds-fill').map((f) => f.properties)
    .filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i).sort((a, b) => a.sq_nm - b.sq_nm).slice(0, 3);
  const brk = hits.filter((f) => f.layer.id.startsWith('breaks-')).sort((a, b) => !!b.properties.ledge - !!a.properties.ledge || b.properties.key - a.properties.key || b.properties.dT - a.properties.dT)[0];

  const at = nearest ? { lon: nearest.geometry.coordinates[0], lat: nearest.geometry.coordinates[1] } : { lon: lng, lat };
  map.getSource('tap').setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [at.lon, at.lat] } });
  if (nearest?.layer.id === 'piers-circle') { openPier(nearest.properties.id); return; }
  const gs = hits.find((f) => f.layer.id === 'gs-edge') || hits.find((f) => f.layer.id === 'gs-fill');
  const caught = catchLog ? hits.find((f) => f.layer.id === catchLog.tapLayer) : null;
  const charted = sharpChart?.tapHTML(e.point).catch(() => ''); // asked now: the map may move before the card is up
  showInfo(at, nearest?.layer.id === 'structures-circle' ? nearest : null, zone, hard, nearest?.layer.id === 'gpx-icon' ? nearest : wpt, brk, gs, caught, grounds, charted);
});

const fmtAgeH = (h) => (h == null ? '' : h < 1 ? 'fresh' : h < 48 ? `${Math.round(h)} h old` : `${Math.round(h / 24)} days old`);

// Which survey the shaded relief comes from at a tapped spot (only while that layer is on)
function surveyHTML(s) {
  if (!s) return '';
  const t = s.kind === 'survey' ? `Surveyed ${s.year} <span class="small muted">(squares about ${s.feet} ft)</span>`
    : s.kind === 'ship' ? 'Ship sonar passes <span class="small muted">(squares about 300 ft, small ledges do not show)</span>'
      : 'No detailed survey here <span class="small muted">(ledges may be missing)</span>';
  return `<dt>Relief</dt><dd>${t}</dd>`;
}

// Satellite SST is unreliable in very shallow, murky water (Dec 21 2026 buoy check: Florida Bay +7 to +12 F).
const SHALLOW_SST_FT = 6;

async function showInfo(at, structure, zone, hard, wpt, brk, gs, caught, grounds = [], charted = null) {
  const tap = ++infoTap;
  if (structure) structure = structuresData.features[structure.properties.i]; // the whole record, not just what the dot needs
  const [{ ft: depth, avg: avgDepth, fine: fineDepth, held, steep }, survey] = await Promise.all([depthFine(at.lon, at.lat),
    LAYERS.find((l) => l.id === 'relief').on ? surveyAt(at.lon, at.lat) : null]);
  if (tap !== infoTap) return; // another tap, or closed, came first
  const chartFt = inshore?.chartDepthAt(at.lon, at.lat) ?? null;
  // shallow water with no fine depth: the chart's depth area beats the half-mile grid. (Where there is a fine depth it wins:
  // Dec 2026 check against divers in under 40 ft, typically 3 ft off, the chart's areas 7 ft.)
  const useChart = chartFt != null && !(depth && (fineDepth || depth >= 40));
  const v = sat ? sat.valueAt(at.lon, at.lat) : {};
  // Under clouds a spot keeps an older clear reading, or the daily cloud-free blend: say so, so it doesn't read like the top label is wrong
  const old = v?.sstAgeH != null ? fmtAgeH(v.sstAgeH).replace(' old', ' ago') : '', cloudy = v?.sstFilled && v.sstAgeH >= 1;
  const sstAge = cloudy ? `cloudy here, temp from ${old}` : v?.sstAgeH != null ? fmtAgeH(v.sstAgeH) : '';
  const sstOff = map.getLayer('sat-sst') && map.getLayoutProperty('sat-sst', 'visibility') !== 'none'
    ? 'No satellite reading for this spot (clouds, land or data not loaded)' : 'No reading (water temp not loaded yet)';
  const chlTxt = v?.chl != null && (depth == null || depth >= 66)
    ? `<dt>Chlorophyll</dt><dd>${v.chl < 0.1 ? v.chl.toFixed(3) : v.chl.toFixed(2)} mg/m³ <span class="small muted">${v.chl < 0.15 ? 'blue water' : v.chl < 0.5 ? 'blue-green' : 'green water'}${v.chlAgeH != null ? `, ${fmtAgeH(v.chlAgeH)}` : ''}</span></dd>` : '';
  const btm = bottomTemp?.at(at.lon, at.lat), bottom = bottomHTML(btm);
  // In view: what is here, depth and temps, position, then the picked fish. The rest is under "See more" (docs/CARDS.md)
  const p0 = structure?.properties, title = p0 ? p0.name || structureTypes[p0.structure_type]?.label || 'Structure' : wpt ? wpt.properties.name || 'Waypoint' : at.name || ''; // at.name: the spot tapped in Top spots
  const ftTxt = depth && !useChart ? `~${depth.toLocaleString()} ft` : chartFt != null ? `~${Math.max(1, Math.round(chartFt))} ft` : p0?.depth_ft != null ? `~${Math.round(p0.depth_ft).toLocaleString()} ft` : 'No data'; // a listed reef knows its own depth where we have no depth map
  // the depth shown is never more than NOAA's chart; the average is what the bottom around it is like
  const avgTxt = fineDepth && depth && avgDepth - depth > 3 ? `~${avgDepth.toLocaleString()} ft` : '';
  const depthSub = useChart ? 'chart, low tide' : !depth ? (p0?.depth_ft != null ? 'from the reef list' : '') : avgTxt ? `averages ${avgTxt} around here` : !fineDepth && depth < 1200 ? 'rough, half-mile average' : fineDepth && !held && depth < 1200 ? 'average, the chart can show less' : '';
  const fact = (k, val, sub) => `<div><dt>${k}</dt><dd>${val}${sub ? `<small>${esc(sub)}</small>` : ''}</dd></div>`;
  const layerRows = `${depth || chartFt != null ? surveyHTML(survey) : ''}${ocean?.tapRows(at.lon, at.lat, depth) || ''}${radar?.tapRow(at.lon, at.lat) || ''}`; // only for layers that are on
  const fromYou = () => { const nm = distanceNM(myPosition, at), brg = bearingDeg(myPosition, at); return `From you: ${nm.toFixed(1)} nm at ${String(Math.round(brg) % 360).padStart(3, '0')}°T`; };
  const where = formatLatLon(at.lat, at.lon).split(/\s{2,}/).map((half) => `<span class="sc-half">${esc(half)}</span>`).join('  '), // breaks between the two halves, never inside one
     away = myPosition ? `<strong class="wpt-from">${fromYou()}</strong>` : '';
  let html = `<div class="sc-head">${title ? `<h3>${esc(title)}</h3><p>${where}</p>` : `<h3 class="sc-pos">${where}</h3>`}${away ? `<p>${away}</p>` : ''}</div>
    <dl class="kv sc-facts">
      ${fact('Depth', ftTxt, depthSub)}
      ${fact('Water temp', v?.sstF != null ? `${v.sstF.toFixed(1)} °F` : '—', v?.sstF != null ? (cloudy ? `cloudy, temp from ${old}` : sstAge) : 'no reading')}
      ${btm ? fact('Bottom temp', `~${Math.round(btm.f)} °F`, btm.old ? `${Math.round(btm.ageH / 24)} days old` : 'NOAA model') : ''}
    </dl>
    ${warnings?.tapHTML(at.lon, at.lat) || ''}
    ${layerRows ? `<dl class="kv">${layerRows}</dl>` : ''}${bottom.notes}`;
  // safety lines, so they are not help notes that can be switched off
  const shut = hotspots?.stayOutAt(at.lon, at.lat); // a base, a manatee zone, a bird island: said first, fish picked or not
  if (shut) html = html.replace('<dl class="kv sc-facts">', `<p class="warn stay-out"><strong>${esc(shut.name)}: ${esc(shut.tag)}.</strong> ${esc(shut.text)}</p>$&`);
  html = html.replace('<dl class="kv sc-facts">', '<div class="sc-now"></div>$&'); // phones: the fish, its score and any closure come first (css/layouts.css)
  html += '<div class="sc-danger"></div>'; // a charted wreck or rock standing above this depth, filled in after the card shows
  if (steep && !useChart) html += '<p class="hs-small depth-steep">Steep bottom here, like a channel side or reef edge. This depth and the depth lines can be 10 to 20 ft off. Go by your sounder.</p>';
  // a note where satellite temps are known to be off (same depth rule as the Depth row)
  const shallowFt = useChart ? chartFt : depth;
  if (v?.sstF != null && shallowFt != null && shallowFt > 0 && shallowFt < SHALLOW_SST_FT) {
    html += `<p class="hs-small sst-warn">Satellite water temps in water under about ${SHALLOW_SST_FT} ft can be well off (Florida Bay read 10 °F too warm on Dec 21, 2026). Use a thermometer here.</p>`;
  }
  if (p0) html += structureWarn(p0);
  const keepOff = p0?.regulation_note ? '' : noAnchorNote(at.lon, at.lat); // a listed reef there carries its own line
  if (keepOff) html += `<p class="warn">${esc(keepOff)}</p>`;
  html += '<div class="sc-motor"></div>'; // may the motor run here (Florida Bay and the Keys), filled in below
  const motorLine = (t) => (t && !shut ? `<p class="warn motor-zone">${esc(t)}</p>` : '');
  html += '<div class="sc-buoy"></div>'; // the satellite map and the buoy disagree (stays in view, never folded)
  html += '<div class="sc-bay"></div>'; // what is on the bottom of this bay (js/baybottom.js), filled in after the card shows
  html += '<div class="sc-fish"></div>'; // the picked fish, filled in after the card shows
  if (caught && catchLog) html += catchLog.describe(caught.properties);
  if (wpt) {
    if (wpt.properties.desc) html += `<p class="small">${esc(wpt.properties.desc)}</p>`;
    // a waypoint card always says how far it is, or how to get that
    if (!myPosition) html += '<p class="small muted wpt-from">Turn on GPS for distance (tap the position box, top right).</p>';
  }
  if (brk && breaks) html += breaks.describe(brk.properties, at);
  if (gs && gulfStream) html += gulfStream.describe(gs, at);
  if (zone) {
    const p = zone.properties;
    html += `<h3>${esc(p.name || 'Fish haven / reef area')}</h3><p class="small">Charted reef area${p.min_depth_ft ? `, minimum depth ${esc(p.min_depth_ft)} ft` : ''}. Source: ${esc(p.source || 'NOAA chart')}.</p>`;
  }
  if (hard && !structure) {
    const p = hard.properties;
    const wfs = p.dataset === 'WFS';
    const src = wfs ? 'FWC-FWRI / NSU West Florida Shelf Benthic Habitats (satellite images, checked by divers)' : 'FWC-FWRI';
    html += `<h3>${esc(p.habitat || 'Hard bottom')}</h3><p class="small">Mapped ${esc(p.mapped || '')}${p.area_km2 ? `, area ${esc(areaText(Number(p.area_km2)))}` : ''}${p.high ? ', high-cover pavement' : ''}. Source: ${src}.</p>`;
    if (wfs) html += `<help-note class="small">Flat live-bottom rock: low relief, so look for ledges, holes and bait on the sounder along its edges. A long straight edge is usually where the satellite image ended, not where the rock ends.</help-note>`;
  }
  if (grounds.length) html += oldGroundsHTML(grounds);
  if (cobiaRun) html += cobiaRun.describeAt(at.lon, at.lat);
  const water = `<dl class="kv">
      <dt>Depth</dt><dd>${ftTxt}</dd>
      <dt>Water temp</dt><dd>${v?.sstF != null ? `${v.sstF.toFixed(1)} °F <span class="small muted">(${esc(v.sstProduct || '')}${sstAge ? `, ${esc(sstAge)}` : ''})</span>` : `<span class="muted">${sstOff}</span>`}</dd>
      ${bottom.row}${chlTxt}
    </dl><div class="buoy-wtmp"></div><div class="sc-wind"></div>
    <p class="small muted">Depth is at low tide${useChart ? '' : held ? `, held to what NOAA's chart shows here${avgTxt ? `. The average over about 200 yards is ${avgTxt}` : ''}` : `, an average over ${fineDepth ? 'about 200 yards' : 'about half a mile'}`}. Wrecks and rocks can stand higher. Use your sounder.</p>`;
  html += moreHTML('More about this spot', (p0 ? moreHTML('This reef or wreck', structureHTML(p0), { sub: true, open: true }) : '') + moreHTML('Water, depth and buoys', water, { sub: true, open: !p0 }), { cls: 'sc-more' });
  html += onWater?.cardButtonsHTML({ saved: !structure && !!wpt?.properties?.uid, log: !!catchLog }) || '';
  $('#info-body').innerHTML = html;
  onWater?.wireCardButtons($('#info-body'), { lon: at.lon, lat: at.lat, name: structure?.properties?.name || wpt?.properties?.name || at.name || '', uid: structure ? null : wpt?.properties?.uid });
  $('#btn-catch-here')?.addEventListener('click', () => {
    const mark = structure?.properties?.name || wpt?.properties?.name || at.name || null;
    catchLog.open({ lon: at.lon, lat: at.lat, source: mark ? 'mark' : 'map', markName: mark });
  });
  togglePanel('info-sheet', true);
  const motorSlot = $('#info-body .sc-motor');
  motorSlot.innerHTML = motorLine(motorZoneNote(at.lon, at.lat)); // at once when the file is here, else as soon as it is
  if (!motorSlot.innerHTML) motorZoneNoteAt(at.lon, at.lat).then((t) => { motorSlot.innerHTML = motorLine(t); });
  const chartHTML = await charted;
  if (tap !== infoTap) return;
  if (chartHTML) $('#info-body .sc-buoy')?.insertAdjacentHTML('afterend', chartHTML);
  const dangerSlot = $('#info-body .sc-danger');
  dangerHTML(at, shallowFt).then((h) => { if (h && dangerSlot?.isConnected) dangerSlot.innerHTML = h; }).catch(() => {}); // not saved for offline yet
  const baySlot = $('#info-body .sc-bay');
  bayBottom?.tapHTML(at.lon, at.lat).then((h) => { if (!h || !baySlot?.isConnected) return; baySlot.innerHTML = h.near; $('#info-body .sc-more > .more-body')?.insertAdjacentHTML('beforeend', h.maps); }).catch(() => {}); // not saved for offline yet
  const buoySlot = $('#info-body .buoy-wtmp');
  if (buoySlot) {
    const openFt = useChart ? chartFt : depth;
    buoyTempHTML(at.lon, at.lat, (x, y) => sat?.valueAt(x, y)?.sstF ?? null, openFt)
      .then((h) => {
        if (!h || !buoySlot.isConnected) return; // skip if another tap replaced the card
        buoySlot.innerHTML = h;
        const off = buoySlot.querySelector('.sst-warn')?.textContent.match(/^At that buoy, (the satellite map reads .*? than the buoy)/)?.[1];
        if (off) $('#info-body .sc-buoy').innerHTML = `<p class="hs-small sst-warn">Check your temp gauge: ${esc(off)}.</p>`;
      })
      .catch(() => {});
  }
  windHTML(at.lon, at.lat).then((h) => { const el = $('#info-body .sc-wind'); if (h && el && tap === infoTap) el.innerHTML = h; }).catch(() => {});
  const slot = $('#info-body .sc-fish'); // gone from the page when another tap replaces the card
  const add = (h) => { if (h && slot?.isConnected) slot.insertAdjacentHTML('beforeend', h); };
  const sea = { region: null, lon: at.lon, lat: at.lat };
  if (STATES[regionFor(sea)] && (p0?.state || !hotspots?.seasonAt(at.lon, at.lat).region)) add(await gulfFishHTML(sea, !!p0?.state)); // no scores here
  else if (hotspots) {
    try {
      const ins = inshore ? await inshore.explainAt(at.lon, at.lat).catch(() => null) : null;
      add(ins?.html);
      add(await hotspots.explainAt(at.lon, at.lat, ins?.ids || null));
      const now = $('#info-body .sc-now'), chips = slot?.isConnected ? [...slot.querySelectorAll('.hs-card > .hs-chips')] : [];
      if (now && chips.length) { now.classList.toggle('is-one', chips.length === 1); now.replaceChildren(...chips.map((c) => c.cloneNode(true))); }
      const reef = structure?.properties?.category === 'fish_buoy' ? '' : await hotspots.reefHTML(at.lon, at.lat, structure?.properties?.depth_ft || depth, !!(structure || hard || zone), bottomTemp?.at(at.lon, at.lat));
      // no fish picked: what lives on this reef is the answer, so it gets its own row in view
      if (reef && slot?.isConnected) (slot.childElementCount ? $('#info-body .sc-more > .more-body') : slot)?.insertAdjacentHTML('afterbegin', reef);
    } catch (e) { console.warn('hot spot explain failed', e); }
  }
}

/** Off Alabama to Texas, where there are no scores: what that state's research and captains say about the picked fish, and that state's rules, never Florida's. */
async function gulfFishHTML(water, always) {
  const name = STATES[regionFor(water)].name;
  let cards = [];
  try { cards = hotspots ? await hotspots.stateCards(water.lon, water.lat) : []; } catch (e) {
    console.warn('state card failed', e); // the rules still show
    cards = hotspots.species.filter((x) => !x.infoOnly && hotspots.selected.includes(x.id)).map((x) => `<h3>${esc(x.common_name)}</h3>${rulesFold(x.id, water)}`);
  }
  if (!cards.length) return always ? `<p class="small">This is off ${name}, so Florida's rules are not the ones to go by. Which fish hold here, and when, is not tested yet. Pick a fish to see what we know about it here. For size, bag and season, open Tools &gt; Fishing rules.</p>${disclaimerHTML(water)}` : '';
  return cards.slice(0, 3).join('') + (cards.length > 3 ? moreHTML(`${cards.length - 3} more picked fish`, cards.slice(3).join('')) : '') + disclaimerHTML(water);
}

/** 1963 fishing grounds under the tap. MapLibre hands list properties back as JSON text. */
function oldGroundsHTML(grounds) {
  const list = (v) => (Array.isArray(v) ? v : v ? JSON.parse(v) : []);
  const words = (a) => a.map((x) => esc(x.toLowerCase())).join(' and ').replace(/\bjuly\b/, 'July').replace(/\baugust\b/, 'August');
  return grounds.map((p) => {
    const [lo, hi] = list(p.depth_ft), best = list(p.best);
    return `<h3>${p.name ? esc(p.name) : `Unnamed ${esc(p.kind)} boat ground`}</h3>
      <p class="small"><strong>1963 ${esc(p.kind)} boat ground.</strong> ${lo === hi ? lo : `${lo} to ${hi}`} ft, ${esc(p.effort)} fishing then. ${esc(p.bottom)}.</p>
      <p class="small">Caught, most first: ${esc(list(p.fish).join(', '))}.${best.length ? ` Best in ${words(best).replace('all year', 'any month')}.` : ''}</p>
      ${p.rough ? '<p class="small muted">The old position and depth do not match today\'s depth map here, so it may be a mile or more off.</p>' : ''}
      ${p.note ? `<p class="small muted">${esc(p.note)}.</p>` : ''}`;
  }).join('') + '<p class="small muted">From a 1963 Florida state survey of captains. Rough areas, not exact spots. Fish numbers, seasons and closed areas have changed since, so check today\'s rules.</p>';
}

/** Patch size in words anglers use: acres under 1 km² (about 250 acres), km² above. */
function areaText(km2) {
  if (!(km2 > 0)) return '';
  if (km2 >= 1) return `${km2.toFixed(1)} km²`;
  const ac = km2 * 247.105;
  return ac < 10 ? `${ac.toFixed(1)} acres` : `${Math.round(ac)} acres`;
}

/** Rules and doubts about a reef or wreck: always in view. */
function structureWarn(p) {
  return (p.regulation_note ? `<p class="warn">${esc(p.regulation_note)}</p>` : '')
    + (p.needs_verification ? '<p class="warn">Unconfirmed lead (for example a chart &quot;hard&quot; bottom note, which can be packed sand). Check it on your sounder.</p>' : '');
}

function structureHTML(p) {
  const typeInfo = structureTypes[p.structure_type] || {};
  const parse = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } };
  const sources = parse(p.sources);
  const community = parse(p.community_notes);
  const extra = parse(p.additional_deployments);
  // FWC writes an unknown month/day as "00/00/2015": show just the year then.
  const deployDate = (v) => (typeof v === 'string' ? v.replace(/^00\/00\/(\d{4})$/, '$1').replace(/^(\d{2})\/00\/(\d{4})$/, '$1/$2') : v);
  const rows = [
    ['Type', typeInfo.label || p.structure_type],
    ['Category', CATEGORY_LABELS[p.category] || p.category],
    ['Depth', p.depth_ft != null ? `${p.depth_ft} ft${p.depth_source ? ` (${p.depth_source})` : ''}` : null],
    ['Chart sounding', p.chart_depth_ft != null ? `${p.chart_depth_ft} ft` : null],
    ['Relief', p.relief_ft != null ? `${p.relief_ft} ft` : null],
    ['Material', p.material],
    ['Tonnage', p.tonnage],
    ['Vessel', p.vessel_type],
    ['Year sunk', p.year_sunk],
    ['Deployed', deployDate(p.deploy_date)],
    ['Lat / Lon', p.lat_dm && p.lon_dm ? `${p.lat_dm}  ${p.lon_dm}` : null],
    ['County', p.county],
    ['Waters', p.jurisdiction],
    ['Managed area', Array.isArray(p.regulated_areas) ? p.regulated_areas.join(', ') : p.regulated_areas],
    ['From shore', p.dist_shore_nm != null ? `${p.dist_shore_nm} nm` : null],
    ['Confidence', p.confidence],
  ].filter(([, v]) => v !== null && v !== undefined && v !== '');
  let html = '';
  if (p.aka) html += `<p class="small muted">Also called: ${esc(Array.isArray(p.aka) ? p.aka.join(', ') : p.aka)}</p>`;
  if (p.description) html += `<p>${esc(p.description)}</p>`;
  if (p.history && !/^ENC /.test(p.history)) html += `<p class="small">${esc(p.history)}</p>`;
  html += `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  if (Array.isArray(extra) && extra.length) html += `<p class="small">Also deployed here: ${esc(extra.map((x) => (typeof x === 'object' ? [deployDate(x.deploy_date), x.material || x.description].filter(Boolean).join(' ') : x)).join('; '))}</p>`;
  if (typeInfo.about) html += `<p class="about"><strong>Why fish hold here:</strong> ${esc(typeInfo.about)}</p>`;
  if (Array.isArray(community) && community.length) {
    html += community.map((c) => (typeof c === 'object'
      ? `<p class="small">${esc(c.text || c.note || '')} ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">source</a>` : ''}</p>`
      : `<p class="small">${esc(c)}</p>`)).join('');
  }
  if (sources) html += `<p class="small muted">Sources: ${esc(Array.isArray(sources) ? sources.join('; ') : sources)}</p>`;
  return html;
}

// ---------------------------------------------------------------------------
// Service worker (offline app shell and data; area downloads in js/offline.js)
// ---------------------------------------------------------------------------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const hadController = !!navigator.serviceWorker.controller;
  const openedAt = Date.now();
  let used = false;
  window.addEventListener('pointerdown', () => { used = true; }, { once: true, capture: true });
  navigator.serviceWorker.register('sw.js').then((reg) => reg.update?.()).catch(() => {});
  // A new version took over: reload right away if the app was just opened,
  // otherwise offer a one-tap reload so nothing is interrupted on the water.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install, nothing old on screen
    // not under someone's finger: once the app has been touched, the button waits for them
    if (Date.now() - openedAt < 15000 && !used) { location.reload(); return; }
    const b = document.createElement('button');
    b.className = 'update-toast'; b.textContent = 'App updated. Tap to reload.';
    b.addEventListener('click', () => location.reload());
    document.body.appendChild(b);
  });
}

// Ask the browser to keep saved maps and data when storage runs low (offline use).
navigator.storage?.persist?.().catch(() => {});

// expose for debugging and later steps
window.hotspot = { map, depthAt, START_CENTER, FLORIDA_BOUNDS, views, viewState, applyViewState, ramps, tripPrep, fishRank };

// How the sharp chart is drawn: NOAA's chart data (js/chart-tilefiles.js) as lines, shapes and words, never as a picture,
// so it is sharp at every zoom and opens up as you go in. See docs/SHARP-CHART.md.
//
// The look is calm on purpose: water in a few blues (darker = shallower, deep water nearly white, as on NOAA's own chart), one ink
// for depths, thin outlines for zones. What can sink you is never left out: dangers, buoys and the depth shading can't be
// switched off, danger marks never give way to other marks or words, and when depth numbers collide the shallowest one is kept.

export const SRC = 'seachart';
export const UNDER = 'enc-';  // shading and land: under the app's color layers
export const OVER = 'encm-';  // lines, marks, words: over them, so a buoy or wreck is never buried under water temperature

export const MARKS = (id) => id.startsWith(OVER) || /^enc-(zone|cable)/.test(id); // what shows over a satellite photo

// Parts that can be switched off, ids as in CHART_DETAILS (js/app.js): depths, zones, extras. Everything else always shows.

const LOOKS = {
  day: {
    // dries, 0-6 ft, 6-12, 12-18, 18-30, 30-60, 60-120, 120-300, 300-600, deeper
    depth: ['#c5d3ac', '#86bfe2', '#a3cfe9', '#bcdcef', '#d0e6f4', '#dfeef7', '#e8f3f9', '#eef6fb', '#f3f9fc', '#f7fbfd'],
    unknown: '#dfe3e6', land: '#f4eedd', town: '#ebe2ca', built: '#a59a86', shore: '#8b7f69', contour: '#7fa3bd', contourInk: '#3a637f',
    ink: '#24425a', shoal: '#b3261e', danger: '#22384a', dangerFill: '#86bfe2', halo: '#ffffff', name: '#3f6f92', land_ink: '#75694f',
    zone: '#a05c97', rule: '#c2453c', caution: '#b97a2c', channel: '#7d8fb8', cable: '#a05c97', haven: '#2f7d6d', grass: '#7ba35a', bottom: '#8a7458',
    w: 1, t: 1,
  },
  night: {
    depth: ['#2c3524', '#1d4560', '#1a3a52', '#173246', '#142a3b', '#122432', '#101f2b', '#0f1b25', '#0e1820', '#0d151c'],
    unknown: '#22272b', land: '#26241e', town: '#302d25', built: '#5a5548', shore: '#6f6857', contour: '#33566e', contourInk: '#7ba3bf',
    ink: '#b4c8d6', shoal: '#ff8a7e', danger: '#d5dde3', dangerFill: '#2b6a92', halo: '#0d151c', name: '#77a5c6', land_ink: '#a39a83',
    zone: '#b583ae', rule: '#e0766d', caution: '#cf9a56', channel: '#7587b0', cable: '#b583ae', haven: '#5fb3a1', grass: '#6d8f52', bottom: '#a8957c',
    w: 1, t: 1,
  },
  sun: {
    depth: ['#b3c78a', '#5aa9da', '#84c0e5', '#a8d3ed', '#c8e4f4', '#def0f9', '#ebf6fc', '#f4fafd', '#fafdfe', '#ffffff'],
    unknown: '#d5dadd', land: '#fbf3db', town: '#eee0b8', built: '#7d715a', shore: '#4c4230', contour: '#3f7093', contourInk: '#1d4a69',
    ink: '#0c2a3f', shoal: '#a30f08', danger: '#000000', dangerFill: '#5aa9da', halo: '#ffffff', name: '#0f4a74', land_ink: '#443b28',
    zone: '#86307a', rule: '#b00000', caution: '#8f5200', channel: '#3f5590', cable: '#86307a', haven: '#00594a', grass: '#4c7a28', bottom: '#5b4526',
    w: 1.4, t: 1.18,
  },
};
export const chartLook = (theme) => LOOKS[theme] || LOOKS.day;

const ZOOM = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
const FONT = ['Noto Sans Regular'];
const has = (k, list) => ['in', ['coalesce', ['get', k], ''], ['literal', list]];
const C = (list) => has('c', list);
const FT = ['get', 'ft'];
// a thing NOAA only shows from a zoom past the last tile zoom carries it as mz; one that stops there, as xz
const SHOWN = ['all', ['>=', ['zoom'], ['coalesce', ['get', 'mz'], 0]], ['<', ['zoom'], ['+', ['coalesce', ['get', 'xz'], 30], 1]]];
const only = (...f) => ['all', SHOWN, ...f];

// ---------------------------------------------------------------------------------------------------------------- symbols
const MARK_COLORS_NIGHT = { W: '#aeb9c1', Y: '#d3a31f' }; // full white glares on a dark map
const DAY_MARKS = { R: '#e0332c', G: '#1f9d48', Y: '#f5bd1f', W: '#ffffff', K: '#263238', O: '#f28a1a' };
/** Draws the small symbols once per look and gives them to the map. */
export function addChartSymbols(map, look) {
  const px = 3; // sharp on any screen
  const make = (id, w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w * px; c.height = h * px;
    const g = c.getContext('2d');
    g.scale(px, px); g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g, w, h);
    const img = g.getImageData(0, 0, c.width, c.height);
    if (map.hasImage(id)) map.updateImage(id, img); else map.addImage(id, img, { pixelRatio: px });
  };
  const rim = look.danger, k = look.w, MARK_COLORS = look === LOOKS.night ? { ...DAY_MARKS, ...MARK_COLORS_NIGHT } : DAY_MARKS;
  const shape = {
    nun: (g) => { g.moveTo(9, 2.5); g.lineTo(15, 14.5); g.lineTo(3, 14.5); g.closePath(); },     // red side: pointed
    can: (g) => { g.rect(3.8, 3.8, 10.4, 10.4); },                                                // green side: flat top
    ball: (g) => { g.arc(9, 9, 5.8, 0, 7); },
    post: (g) => { g.moveTo(9, 2.2); g.lineTo(15.8, 9); g.lineTo(9, 15.8); g.lineTo(2.2, 9); g.closePath(); },
  };
  const paint = (g, name, fill, stripes) => {
    g.beginPath(); shape[name](g); g.fillStyle = fill; g.fill();
    if (stripes) { g.save(); g.clip(); stripes(g); g.restore(); g.beginPath(); shape[name](g); }
    g.strokeStyle = look.halo; g.lineWidth = 3; g.globalCompositeOperation = 'destination-over'; g.stroke();
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = rim; g.lineWidth = 1.1 * k; g.stroke();
  };
  for (const s of Object.keys(shape)) for (const [c, hex] of Object.entries(MARK_COLORS)) make(`sc-${s}-${c}`, 18, 18, (g) => paint(g, s, hex));
  make('sc-can-GR', 18, 18, (g) => paint(g, 'can', MARK_COLORS.G, () => { g.fillStyle = MARK_COLORS.R; g.fillRect(0, 7.2, 18, 3.6); }));
  make('sc-nun-RG', 18, 18, (g) => paint(g, 'nun', MARK_COLORS.R, () => { g.fillStyle = MARK_COLORS.G; g.fillRect(0, 7.6, 18, 3.6); }));
  make('sc-ball-RW', 18, 18, (g) => paint(g, 'ball', '#fff', () => { g.fillStyle = MARK_COLORS.R; g.fillRect(4, 0, 3.4, 18); g.fillRect(10.6, 0, 3.4, 18); }));
  make('sc-ball-KR', 18, 18, (g) => paint(g, 'ball', MARK_COLORS.K, () => { g.fillStyle = MARK_COLORS.R; g.fillRect(0, 7, 18, 4); }));
  // a light: a small flare up to the right, in the light's color
  for (const [c, hex] of Object.entries({ R: '#e0332c', G: '#1f9d48', Y: '#f2a900', W: '#f2a900' })) {
    make(`sc-lit-${c}`, 26, 26, (g) => {
      g.beginPath(); g.moveTo(13, 13); g.lineTo(21, 1.5); g.quadraticCurveTo(25.5, 1, 24.5, 5); g.closePath();
      g.fillStyle = hex; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.strokeStyle = look.halo; g.lineWidth = 0.8; g.stroke();
    });
  }
  const ring = (g, r) => { g.beginPath(); g.arc(9, 9, r, 0, 7); g.fillStyle = look.dangerFill; g.fill(); g.strokeStyle = look.danger; g.lineWidth = 1.2 * k; g.setLineDash([1.6, 1.9]); g.stroke(); g.setLineDash([]); };
  const line = (g, w, ...pts) => { g.beginPath(); for (const [a, b, c, d] of pts) { g.moveTo(a, b); g.lineTo(c, d); } g.strokeStyle = look.danger; g.lineWidth = w * k; g.stroke(); };
  const wreck = (g) => line(g, 1.5, [4, 9, 14, 9], [6.6, 6.2, 6.6, 11.8], [9, 5.2, 9, 12.8], [11.4, 6.2, 11.4, 11.8]);
  make('sc-wreck', 18, 18, wreck);
  make('sc-wreck-danger', 18, 18, (g) => { ring(g, 7.6); wreck(g); });
  make('sc-obstr', 18, 18, (g) => ring(g, 5));
  make('sc-rock', 18, 18, (g) => { ring(g, 6.6); line(g, 1.5, [5, 9, 13, 9], [9, 5, 9, 13]); });
  make('sc-rock-awash', 18, 18, (g) => { ring(g, 6.6); line(g, 1.4, [5, 9, 13, 9], [6.9, 5.6, 11.1, 12.4], [11.1, 5.6, 6.9, 12.4]); });
  make('sc-pile', 18, 18, (g) => { g.beginPath(); g.arc(9, 9, 2.4, 0, 7); g.fillStyle = look.danger; g.fill(); g.strokeStyle = look.halo; g.lineWidth = 1; g.stroke(); });
  make('sc-platform', 18, 18, (g) => { g.beginPath(); g.rect(4.5, 4.5, 9, 9); g.fillStyle = look.halo; g.fill(); g.strokeStyle = look.danger; g.lineWidth = 1.6 * k; g.stroke(); line(g, 1.2, [9, 6.8, 9, 11.2], [6.8, 9, 11.2, 9]); });
  make('sc-breakers', 18, 18, (g) => { g.beginPath(); for (const y of [6, 10, 14]) { g.moveTo(3, y); g.quadraticCurveTo(6, y - 4, 9, y); g.quadraticCurveTo(12, y - 4, 15, y); } g.strokeStyle = look.danger; g.lineWidth = 1.3 * k; g.stroke(); });
  make('sc-islet', 18, 18, (g) => { g.beginPath(); g.arc(9, 9, 3, 0, 7); g.fillStyle = look.land; g.fill(); g.strokeStyle = look.shore; g.lineWidth = 1.4 * k; g.stroke(); });
  make('sc-caution', 18, 18, (g) => { g.beginPath(); g.moveTo(9, 2.5); g.lineTo(15.8, 14.5); g.lineTo(2.2, 14.5); g.closePath(); g.fillStyle = look.halo; g.fill(); g.strokeStyle = look.caution; g.lineWidth = 1.5 * k; g.stroke(); g.beginPath(); g.moveTo(9, 6.6); g.lineTo(9, 10.4); g.moveTo(9, 12.5); g.lineTo(9, 12.6); g.stroke(); });
  make('sc-haven', 18, 18, (g) => { g.fillStyle = look.haven; g.strokeStyle = look.halo; g.lineWidth = 1; g.beginPath(); g.ellipse(8, 9, 5, 3.2, 0, 0, 7); g.moveTo(12, 9); g.lineTo(16, 5.8); g.lineTo(16, 12.2); g.closePath(); g.stroke(); g.fill(); });
  make('sc-anchor', 18, 18, (g) => { g.strokeStyle = look.zone; g.lineWidth = 1.4 * k; g.beginPath(); g.arc(9, 4, 1.7, 0, 7); g.moveTo(9, 5.7); g.lineTo(9, 15); g.moveTo(6, 8); g.lineTo(12, 8); g.moveTo(3.8, 11); g.quadraticCurveTo(5, 15, 9, 15); g.quadraticCurveTo(13, 15, 14.2, 11); g.stroke(); });
  make('sc-landmark', 18, 18, (g) => { g.beginPath(); g.arc(9, 9, 4, 0, 7); g.strokeStyle = look.land_ink; g.lineWidth = 1.2 * k; g.stroke(); g.beginPath(); g.arc(9, 9, 1.2, 0, 7); g.fillStyle = look.land_ink; g.fill(); });
}

const colorOf = ['slice', ['to-string', ['coalesce', ['get', 'COLOUR'], '']], 0, 2];
const MARK_COLOR = ['match', colorOf, ['3', '3,'], 'R', ['4', '4,'], 'G', ['1', '1,'], 'W', ['2', '2,'], 'K', '11', 'O', ['6', '6,'], 'Y', 'W']; // white when NOAA gives no color
const side = (r, g, other) => ['match', ['coalesce', ['get', 'CATLAM'], 0], 2, r, 1, g, other];
const MARK_ICON = ['case',
  C(['boysaw', 'bcnsaw']), 'sc-ball-RW',
  C(['boyisd', 'bcnisd']), 'sc-ball-KR',
  ['all', C(['boylat', 'bcnlat']), ['==', ['get', 'CATLAM'], 3]], 'sc-can-GR', // where channels split: the top band and the shape
  ['all', C(['boylat', 'bcnlat']), ['==', ['get', 'CATLAM'], 4]], 'sc-nun-RG', // say which side the main channel's mark is
  C(['boylat', 'bcnlat']), ['concat', 'sc-', side('nun', 'can', 'ball'), '-', MARK_COLOR],
  C(['boyspp', 'litflt', 'boycar']), ['concat', 'sc-ball-', MARK_COLOR],
  C(['bcnspp', 'bcncar']), ['concat', 'sc-post-', MARK_COLOR],
  C(['daymar']), 'sc-post-W', C(['fogsig', 'rtpbcn', 'sistat']), 'sc-post-W',
  'sc-pile'];
const AT_SURFACE = ['match', ['to-number', ['coalesce', ['get', 'WATLEV'], 3]], [1, 2, 4, 5], true, false];
const HAZ_ICON = ['case',
  ['all', C(['obstrn_p', 'obstrn_a']), ['==', ['get', 'CATOBS'], 'fish haven']], 'sc-haven',
  // only what NOAA calls harmless, and never shows at the surface, gets the plain mark; any other or unknown wording is a danger
  ['all', C(['wrecks_p', 'wrecks_a', 'hulkes_p']), has('CATWRK', ['non-dangerous wreck (test)', 'non-dangerous wreck', 'distributed remains of wreck']), ['!', AT_SURFACE]], 'sc-wreck',
  C(['wrecks_p', 'wrecks_a', 'hulkes_p']), 'sc-wreck-danger',
  C(['uwtroc']), ['case', AT_SURFACE, 'sc-rock-awash', 'sc-rock'],
  C(['pilpnt', 'pylons_p', 'fshfac_p', 'slcons_p']), 'sc-pile',
  C(['ofsplf_p']), 'sc-platform',
  C(['wattur_p', 'wattur_a', 'watfal_p']), 'sc-breakers',
  C(['lndare_p']), 'sc-islet',
  C(['ctnare_p', 'dmpgrd_p', 'locmag_p', 'locmag']), 'sc-caution',
  'sc-obstr'];

// Zones: color says how much it concerns you. rule = you may have to stay out; caution = read the note; the rest is traffic, cables
const STAY_OUT = ['military area', 'nature reserve', 'fish sanctuary', 'ecological reserve', 'bird sanctuary', 'historic wreck area', 'offshore safety zone',
  'seal sanctuary', 'swimming area', 'navigational aid safety zone', 'minefield', 'game reserve'];
const ZONE_WORDS = ['match', ['coalesce', ['get', 'k'], ['get', 'c']], 'whale', 'Right whales', 'colregs', '', 'ships', '', 'cblare', 'Cables', 'pipare', 'Pipeline', 'achare', 'Anchorage', 'achbrt_a', 'Anchor berth', 'mipare', 'Danger zone', 'tsslpt', 'Ship lane',
  'prcare', 'Ships cross here', 'twrtpt', 'Ship route', 'dmpgrd', ['case', ['in', 'xplos', ['coalesce', ['get', 'CATDPG'], '']], 'Explosives dumped here', 'Spoil area'], 'pilbop', 'Pilot boarding',
  'marcul', 'Shellfish or fish farm', 'splare', 'Seaplanes', 'ctnare', 'Caution', 'ospare', 'Offshore works',
  'resare', ['match', ['coalesce', ['get', 'CATREA'], ''], 'offshore safety zone', 'Safety zone', 'military area', 'Military area', 'nature reserve', 'Protected area', 'ecological reserve', 'Protected area',
    'fish sanctuary', 'Fish sanctuary', 'bird sanctuary', 'Bird sanctuary', 'historic wreck area', 'Historic wreck', 'swimming area', 'Swimming', 'no wake area', 'No wake', 'Restricted area'], ''];

/** All layers in drawing order. off = DETAILS ids that are switched off. */
export function chartLayers(theme = 'day', off = []) {
  const k = chartLook(theme), L = [];
  const add = (tier, id, type, layer, o) => L.push({ id: tier + id, type, source: SRC, 'source-layer': layer, ...o });
  const vis = (d) => (off.includes(d) ? 'none' : 'visible');
  const words = (o) => ({ 'text-font': FONT, 'text-padding': 3, ...o });
  const inkOn = (color, w = 1.3) => ({ 'text-color': color, 'text-halo-color': k.halo, 'text-halo-width': w * k.w });
  const DEPTH = ['match', ['coalesce', ['get', 'dz'], -1], ...k.depth.flatMap((c, i) => [i, c]), k.unknown];

  // ---- under the app's color layers
  add(UNDER, 'water', 'fill', 'water', { filter: C(['depare', 'drgare', 'unsare']), paint: { 'fill-color': DEPTH, 'fill-antialias': false } });
  // where NOAA left most things off this chart: gray over the blue, so it doesn't pass for surveyed water
  add(UNDER, 'sparse', 'fill', 'sparse', { filter: SHOWN, paint: { 'fill-color': k.unknown, 'fill-opacity': 0.55 } });
  add(UNDER, 'grass', 'fill', 'bota', { minzoom: 11, filter: only(C(['weddkl_a'])), paint: { 'fill-color': k.grass, 'fill-opacity': 0.14 } });
  // zones: thin outlines; one that is far bigger than the screen gets fainter, its edge matters only where you cross it.
  // They go under the land: NOAA's zones run on across it, where no boat goes
  const zv = vis('zones') === 'none' ? 0 : 1; // kept at 0 strength, so a tap still tells you what you are in
  const RULE = ['any', ['==', ['get', 'c'], 'mipare'], ['all', ['==', ['get', 'c'], 'resare'], has('CATREA', STAY_OUT)]];
  const FAINT = has('k', ['whale', 'colregs', 'ships']); // ship and whale rules that hardly touch a small boat
  const ZCOL = ['case', FAINT, k.channel, RULE, k.rule, C(['ctnare', 'dmpgrd']), k.caution, C(['marcul']), k.haven, C(['fairwy', 'tsslpt', 'tsezne', 'twrtpt', 'prcare', 'istzne', 'rctlpt', 'dwrtpt']), k.channel, k.zone];
  const BIG = ['<', ['get', 'sz'], 6.5];
  add(UNDER, 'zone-fill', 'fill', 'zone', { filter: SHOWN, paint: { 'fill-color': ZCOL, 'fill-opacity': zv * 0.001 } }); // for taps
  add(UNDER, 'zone-line', 'line', 'zone', { filter: only(['!', C(['fairwy'])]), paint: { 'line-color': ZCOL, 'line-dasharray': [4, 2.5],
    'line-opacity': zv ? ZOOM(6, ['case', FAINT, 0.2, BIG, 0.25, 0.5], 11, ['case', FAINT, 0.4, BIG, 0.45, 0.8]) : 0, 'line-width': ZOOM(7, 0.7 * k.w, 13, 1.5 * k.w) } });
  add(UNDER, 'zone-ship', 'line', 'zone', { minzoom: 9, filter: only(C(['fairwy'])), paint: { 'line-color': k.channel, 'line-opacity': zv * 0.7, 'line-width': ZOOM(9, 0.6 * k.w, 14, 1.3 * k.w) } });
  add(UNDER, 'cable', 'line', 'zline', { minzoom: 9, filter: only(C(['cblsub', 'pipsol', 'tselne', 'tssbnd'])), paint: { 'line-color': k.cable, 'line-opacity': zv * 0.6, 'line-width': 1 * k.w, 'line-dasharray': [3, 2] } });
  add(UNDER, 'zone-name', 'symbol', 'zone', { minzoom: 8, filter: only(['>=', ['zoom'], ['get', 'sz']], ['!=', ZONE_WORDS, '']),
    layout: { visibility: vis('zones'), 'symbol-placement': 'line', 'symbol-spacing': 500, ...words({ 'text-field': ZONE_WORDS, 'text-size': 12 * k.t, 'text-max-angle': 25, 'text-offset': [0, 0.8], 'text-padding': 20 }) }, paint: inkOn(ZCOL) });
  add(UNDER, 'land', 'fill', 'land', { filter: C(['lndare']), paint: { 'fill-color': k.land } });
  add(UNDER, 'town', 'fill', 'land', { minzoom: 9, filter: C(['buaare']), paint: { 'fill-color': k.town } });
  add(UNDER, 'inland', 'fill', 'water', { filter: C(['lakare', 'rivers']), paint: { 'fill-color': k.depth[3] } });
  add(UNDER, 'built', 'fill', 'built', { minzoom: 11, filter: SHOWN, paint: { 'fill-color': k.built, 'fill-opacity': 0.75 } });

  // ---- over them: lines first
  const MAIN = ['in', FT, ['literal', [30, 60, 120, 180, 300, 600, 1200, 3000]]];
  add(OVER, 'contour', 'line', 'line', { filter: SHOWN, layout: { 'line-join': 'round' }, paint: { 'line-color': k.contour, 'line-opacity': ZOOM(5, 0.45, 9, 0.8), 'line-width': ZOOM(5, 0.4 * k.w, 11, ['case', MAIN, 1.1 * k.w, 0.7 * k.w], 15, ['case', MAIN, 1.6 * k.w, 1 * k.w]) } });
  add(OVER, 'channel', 'line', 'water', { minzoom: 10, filter: C(['drgare']), paint: { 'line-color': k.channel, 'line-opacity': ZOOM(10, 0.45, 14, 0.75), 'line-width': ZOOM(10, 0.6 * k.w, 14, 1.2 * k.w), 'line-dasharray': [5, 2.5] } });
  const SOFT = ['any', has('CATCOA', ['marshy shore', 'mangrove']), C(['rivers_l'])];
  add(OVER, 'shore', 'line', 'shore', { filter: only(C(['coalne', 'lndare_l', 'rivers_l', 'causwy_l', 'dykcon_l'])), layout: { 'line-join': 'round' },
    paint: { 'line-color': k.shore, 'line-opacity': ['case', SOFT, 0.4, 0.9], 'line-width': ZOOM(5, 0.4 * k.w, 10, 0.8 * k.w, 15, 1.4 * k.w) } });
  add(OVER, 'shorework', 'line', 'shore', { minzoom: 11, filter: only(C(['slcons_l', 'ponton_l', 'morfac_l', 'berths_l', 'damcon_l', 'gatcon_l', 'oilbar', 'watfal_l'])), paint: { 'line-color': k.shore, 'line-width': ZOOM(11, 0.9 * k.w, 15, 2.2 * k.w) } });
  add(OVER, 'bridge', 'line', 'shore', { minzoom: 9, filter: only(C(['bridge_l'])), paint: { 'line-color': k.built, 'line-width': ZOOM(9, 1.4 * k.w, 15, 5 * k.w) } });

  add(OVER, 'range', 'line', 'zline', { minzoom: 11, filter: only(C(['navlne', 'rectrc', 'rcrtcl', 'fryare'])), paint: { 'line-color': k.ink, 'line-opacity': 0.45, 'line-width': 0.8 * k.w, 'line-dasharray': [9, 4] } });

  // dangers with an outline
  const HAVEN = ['==', ['get', 'CATOBS'], 'fish haven'];
  add(OVER, 'danger-area', 'fill', 'haza', { filter: SHOWN, paint: { 'fill-color': ['case', HAVEN, k.haven, k.dangerFill], 'fill-opacity': ['case', HAVEN, 0.05, 0.3] } });
  add(OVER, 'danger-edge', 'line', 'haza', { filter: SHOWN, paint: { 'line-color': ['case', HAVEN, k.haven, k.danger], 'line-opacity': ZOOM(8, 0.45, 12, 0.85), 'line-width': ZOOM(8, 0.8 * k.w, 14, 1.6 * k.w), 'line-dasharray': [1.5, 1.8] } });
  add(OVER, 'danger-line', 'line', 'hazl', { filter: only(['!', C(['cblohd', 'pipohd'])]), paint: { 'line-color': k.danger, 'line-width': ZOOM(8, 0.9 * k.w, 14, 1.8 * k.w), 'line-dasharray': [1.5, 1.5] } });
  add(OVER, 'overhead', 'line', 'hazl', { minzoom: 11, filter: only(C(['cblohd', 'pipohd'])), paint: { 'line-color': k.rule, 'line-width': 1.2 * k.w, 'line-dasharray': [6, 2, 1, 2] } });

  // words, least important first: when two collide the later one is kept
  const ev = { visibility: vis('extras') };
  add(OVER, 'landname', 'symbol', 'name', { minzoom: 12, filter: only(C(['lndrgn'])), layout: { ...ev, ...words({ 'text-field': ['get', 'OBJNAM'], 'text-size': 12 * k.t, 'text-max-width': 7 }) }, paint: inkOn(k.land_ink) });
  add(OVER, 'landmark', 'symbol', 'mark', { minzoom: 12, filter: SHOWN, layout: { ...ev, ...words({ 'icon-image': 'sc-landmark', 'icon-size': 0.8, 'text-field': ['step', ['zoom'], '', 14, ['coalesce', ['get', 'OBJNAM'], '']], 'text-size': 11.5 * k.t, 'text-anchor': 'top', 'text-offset': [0, 0.6], 'text-optional': true }) }, paint: inkOn(k.land_ink) });
  add(OVER, 'bottom', 'symbol', 'bot', { minzoom: 12, filter: only(['!=', ['get', 'lab'], '']), layout: { ...ev, ...words({ 'text-field': ['get', 'lab'], 'text-size': 11.5 * k.t, 'text-padding': 14 }) }, paint: inkOn(k.bottom) });
  const SMALL_WATER = has('CATSEA', ['river', 'creek', 'canal', 'gat', 'narrows', 'bayou', 'slough']);
  add(OVER, 'watername', 'symbol', 'name', { minzoom: 7, filter: only(C(['seaare']), ['has', 'OBJNAM'], ['!', ['in', 'Atlantic Ocean', ['get', 'OBJNAM']]], ['any', ['>=', ['zoom'], 12], ['!', SMALL_WATER], ['all', ['>=', ['zoom'], 10], ['in', 'River', ['get', 'OBJNAM']]]]),
    layout: { ...ev, ...words({ 'text-field': ['get', 'OBJNAM'], 'text-size': ZOOM(7, 12 * k.t, 13, 13.5 * k.t), 'text-max-width': 7, 'text-letter-spacing': 0.05, 'text-padding': 16 }) }, paint: inkOn(k.name) });
  add(OVER, 'contour-ft', 'symbol', 'line', { minzoom: 8, filter: only(['>', ['coalesce', FT, 0], 0]), layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, ...words({ 'text-field': ['concat', ['to-string', FT], ' ft'], 'text-size': 11 * k.t, 'text-max-angle': 30, 'text-padding': 12 }) }, paint: inkOn(k.contourInk) });
  add(OVER, 'channel-ft', 'symbol', 'water', { minzoom: 13, filter: ['all', C(['drgare']), ['has', 'd1']], layout: words({ 'text-field': ['concat', ['get', 'd1'], ' ft'], 'text-size': 12 * k.t }), paint: inkOn(k.channel) });
  add(OVER, 'depth', 'symbol', 'snd', { minzoom: 7, filter: SHOWN, layout: { visibility: vis('depths'), 'symbol-sort-key': FT, ...words({ 'text-field': ['to-string', FT], 'text-size': ZOOM(8, 12 * k.t, 14, 14 * k.t), 'text-padding': ZOOM(7, 20, 10, 12, 13, 5, 15, 2) }) },
    paint: { ...inkOn(['case', ['<', FT, 7], k.shoal, k.ink]) } });

  // dangers: never hidden by anything (icon-allow-overlap), small when you are far out
  const CALM = ['any', HAVEN, C(['pilpnt', 'pylons_p', 'slcons_p', 'lndare_p', 'fshfac_p'])];
  const ALONE = ['any', ['!', ['has', 'az']], ['<', ['zoom'], ['get', 'az']]]; // areas get the mark while they are too small to see
  add(OVER, 'danger', 'symbol', 'haz', { minzoom: 7, filter: only(ALONE), layout: words({ 'icon-image': HAZ_ICON, 'icon-allow-overlap': true, 'symbol-sort-key': ['case', CALM, 0, 1], 'icon-size': ZOOM(7, 0.4, 11, ['case', CALM, 0.45, 0.62], 13, ['case', CALM, 0.7, 1], 16, ['case', CALM, 1, 1.25]),
    'text-field': ['step', ['zoom'], '', 11, ['case', ['has', 'ft'], ['to-string', FT], '']], 'text-size': 13 * k.t, 'text-anchor': 'top', 'text-offset': [0, 0.65], 'text-optional': true }),
    paint: inkOn(['case', ['<', ['coalesce', FT, 99], 7], k.shoal, k.danger]) });

  // buoys, beacons, lights: never hidden either
  add(OVER, 'light', 'symbol', 'aid', { minzoom: 8, filter: only(['has', 'lit']), layout: { 'icon-image': ['concat', 'sc-lit-', ['match', ['get', 'lit'], ['R', 'G', 'Y', 'W'], ['get', 'lit'], 'W']], 'icon-allow-overlap': true, 'icon-size': ZOOM(8, 0.4, 11, 0.5, 14, 1) } });
  add(OVER, 'buoy', 'symbol', 'aid', { minzoom: 7, filter: SHOWN, layout: words({ 'icon-image': MARK_ICON, 'icon-allow-overlap': true, 'symbol-sort-key': ['case', C(['boylat', 'bcnlat', 'boysaw', 'bcnsaw', 'boyisd', 'bcnisd']), 1, 0], 'icon-size': ZOOM(7, 0.45, 11, 0.62, 13, 0.95, 16, 1.25),
    'text-field': ['step', ['zoom'], '', 11.5, ['coalesce', ['get', 'no'], ''], 14, ['case', ['has', 'lab'], ['concat', ['coalesce', ['get', 'no'], ''], '\n', ['get', 'lab']], ['coalesce', ['get', 'no'], '']]],
    'text-size': 13 * k.t, 'text-anchor': 'left', 'text-justify': 'left', 'text-offset': [0.75, 0.15], 'text-optional': true, 'text-line-height': 1.05 }), paint: inkOn(k.danger, 1.6) });
  return L;
}

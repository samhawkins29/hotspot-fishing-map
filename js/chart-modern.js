// Modern chart style: NOAA ENC vector data (tools/chart/build_chart_tiles.py) drawn with a clean MapLibre style.
// Lines and points are NOAA's own geometry; only colors, line weights, symbols and labels differ from the
// paper-chart look. Built for the chart preview page (chart-preview.html); not used by the live map yet.

export const SRC = 'enc';

// Water shaded by depth (feet at low tide): pale = shallow, darker = deeper. Index = dz from the build script.
export const DEPTH_STEPS = ['Dries', '0', '6', '12', '30', '60', '120', '300', '600+'];
export const DEPTH_DAY = ['#c3cf9f', '#e3f4fb', '#cdebf8', '#b2def3', '#97cfec', '#7dbde3', '#66a9d8', '#5596cb', '#4683bd'];
export const DEPTH_SUN = ['#b4c47e', '#f4fcff', '#ddf3fc', '#c3e8f8', '#a6dbf3', '#8bcdee', '#74bfe8', '#62b1e1', '#55a5da'];

export const COLORS = {
  land: '#f4f0e6', landSun: '#fffaf0', town: '#e9e1cf', shore: '#6e5c45',
  contour: '#1d4f7a', sounding: '#0b2a47', channel: '#eef6fc', channelEdge: '#5c86ad',
  cable: '#c2189b', pipe: '#b0601a', restricted: '#d32f2f', anchorage: '#5e35b1', military: '#c62828',
  traffic: '#c2189b', fairway: '#8e6fd1', dumping: '#8d6e63', caution: '#ef6c00', haven: '#ef6c00', grass: '#6a9f3a',
};

export const ZONE_STYLE = {
  // cls: [color, dash, fillOpacity, label]
  cblare: [COLORS.cable, [4, 3], 0.07, 'Cable area'],
  pipare: [COLORS.pipe, [4, 3], 0.07, 'Pipeline area'],
  resare: [COLORS.restricted, [7, 3], 0, null],
  achare: [COLORS.anchorage, [6, 3], 0.06, 'Anchorage'],
  mipare: [COLORS.military, [2, 2], 0.06, 'Danger zone'],
  fairwy: [COLORS.fairway, [1, 0], 0.16, null],
  tsslpt: [COLORS.traffic, [1, 0], 0.08, 'Ship lane'],
  tsezne: [COLORS.traffic, [1, 0], 0.18, null],
  prcare: [COLORS.traffic, [5, 3], 0.04, 'Precautionary area'],
  twrtpt: [COLORS.traffic, [5, 3], 0.05, 'Ship route'],
  istzne: [COLORS.traffic, [5, 3], 0.03, null],
  dmpgrd: [COLORS.dumping, [1.5, 2], 0.08, 'Spoil area'],
  ctnare: [COLORS.caution, [5, 3], 0.03, null],
  pilbop: [COLORS.traffic, [3, 3], 0.04, 'Pilot boarding'],
  marcul: [COLORS.grass, [3, 3], 0.08, 'Aquaculture'],
};

const BIG_ZONES = ['resare', 'prcare', 'twrtpt', 'istzne', 'tsslpt', 'ctnare'];
const T = (sun, a, b) => (sun ? b : a);
const font = ['Noto Sans Regular'];

/** Draws the small symbols (buoys, beacons, wrecks ...) the style uses and adds them to the map. */
export function addChartIcons(map, sun = false) {
  const px = 2; // device pixel ratio for the icons
  const out = {};
  const make = (id, w, h, draw) => {
    if (map.hasImage(id)) map.removeImage(id);
    const c = document.createElement('canvas');
    c.width = w * px; c.height = h * px;
    const g = c.getContext('2d');
    g.scale(px, px);
    g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g, w, h);
    map.addImage(id, g.getImageData(0, 0, w * px, h * px), { pixelRatio: px });
    out[id] = c;
  };
  const s = sun ? 1.25 : 1;
  const edge = (g) => { g.lineWidth = 1.4; g.strokeStyle = '#1b1b1b'; g.stroke(); };
  const shapes = {
    nun: (g, w, h) => { g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w - 3, h - 3); g.lineTo(3, h - 3); g.closePath(); },
    can: (g, w, h) => { g.beginPath(); g.rect(4, 4, w - 8, h - 8); },
    pillar: (g, w, h) => { g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 2.5, 0, 0, Math.PI * 2); },
    dot: (g, w, h) => { g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 3, 0, Math.PI * 2); },
    diamond: (g, w, h) => { g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w - 2, h / 2); g.lineTo(w / 2, h - 2); g.lineTo(2, h / 2); g.closePath(); },
  };
  const fills = { red: '#e53935', green: '#2e9d48', yellow: '#fbc02d', white: '#ffffff', black: '#263238', orange: '#fb8c00' };
  const sz = Math.round(16 * s);
  for (const [shape, fn] of Object.entries(shapes)) {
    for (const [col, hex] of Object.entries(fills)) {
      make(`m-${shape}-${col}`, sz, sz, (g, w, h) => { fn(g, w, h); g.fillStyle = hex; g.fill(); edge(g); });
    }
  }
  // safe water: red and white stripes
  make('m-pillar-rw', sz, sz, (g, w, h) => {
    shapes.pillar(g, w, h); g.save(); g.clip();
    for (let i = 0; i * 4 < w; i++) { g.fillStyle = i % 2 ? '#fff' : '#e53935'; g.fillRect(i * 4, 0, 4, h); }
    g.restore(); shapes.pillar(g, w, h); edge(g);
  });
  // isolated danger: black with red band
  make('m-pillar-bkr', sz, sz, (g, w, h) => {
    shapes.pillar(g, w, h); g.fillStyle = '#263238'; g.fill(); g.fillStyle = '#e53935'; g.fillRect(4, h / 2 - 2, w - 8, 4); shapes.pillar(g, w, h); edge(g);
  });
  // wreck: hull with masts
  const wz = Math.round(20 * s);
  make('h-wreck', wz, wz, (g, w, h) => {
    g.strokeStyle = sun ? '#000' : '#1a2a3a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(3, h / 2); g.lineTo(w - 3, h / 2); g.stroke();
    g.lineWidth = 1.6; for (const x of [w * 0.35, w * 0.5, w * 0.65]) { g.beginPath(); g.moveTo(x, h / 2 - 5); g.lineTo(x, h / 2 + 5); g.stroke(); }
  });
  make('h-wreck-danger', wz, wz, (g, w, h) => {
    g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 1.5, h / 2 - 4, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,120,200,0.25)'; g.fill();
    g.setLineDash([2, 2]); g.strokeStyle = '#1a2a3a'; g.lineWidth = 1.2; g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#1a2a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, h / 2); g.lineTo(w - 4, h / 2); g.stroke();
    for (const x of [w * 0.38, w * 0.62]) { g.beginPath(); g.moveTo(x, h / 2 - 4); g.lineTo(x, h / 2 + 4); g.stroke(); }
  });
  make('h-obstr', Math.round(14 * s), Math.round(14 * s), (g, w, h) => {
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fillStyle = 'rgba(0,120,200,0.22)'; g.fill();
    g.setLineDash([2, 1.6]); g.strokeStyle = '#1a2a3a'; g.lineWidth = 1.3; g.stroke();
  });
  make('h-haven', wz, wz, (g, w, h) => { // fish haven: orange fish
    g.fillStyle = COLORS.haven; g.strokeStyle = '#6d2f00'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(w * 0.45, h / 2, w * 0.3, h * 0.2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(w * 0.72, h / 2); g.lineTo(w - 2, h * 0.28); g.lineTo(w - 2, h * 0.72); g.closePath(); g.fill(); g.stroke();
  });
  make('h-rock', Math.round(14 * s), Math.round(14 * s), (g, w, h) => {
    g.strokeStyle = '#1a2a3a'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(3, h / 2); g.lineTo(w - 3, h / 2); g.moveTo(w / 2, 3); g.lineTo(w / 2, h - 3); g.stroke();
    g.beginPath(); g.moveTo(4.5, 4.5); g.lineTo(w - 4.5, h - 4.5); g.moveTo(w - 4.5, 4.5); g.lineTo(4.5, h - 4.5); g.lineWidth = 1.2; g.stroke();
  });
  make('h-pile', 8, 8, (g, w, h) => { g.beginPath(); g.arc(w / 2, h / 2, 2.2, 0, Math.PI * 2); g.fillStyle = '#37474f'; g.fill(); });
  make('h-light', Math.round(18 * s), Math.round(18 * s), (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,214,0,1)'); r.addColorStop(0.45, 'rgba(255,180,0,0.75)'); r.addColorStop(1, 'rgba(255,180,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  make('h-anchor', 18, 18, (g, w, h) => {
    g.strokeStyle = COLORS.anchorage; g.lineWidth = 1.8;
    g.beginPath(); g.arc(w / 2, 4.5, 2, 0, Math.PI * 2); g.moveTo(w / 2, 6.5); g.lineTo(w / 2, h - 3);
    g.moveTo(5, h / 2 - 1); g.lineTo(w - 5, h / 2 - 1); g.moveTo(3.5, h - 7); g.quadraticCurveTo(w / 2, h, w - 3.5, h - 7); g.stroke();
  });
  make('h-platform', 14, 14, (g, w, h) => { g.beginPath(); g.rect(3, 3, w - 6, h - 6); g.fillStyle = '#546e7a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); });
  return out; // id -> canvas (the Learn guide shows the same pictures)
}

// Buoy / beacon icon from color, shape and lateral side
function markIcon(prefix) {
  const col = ['match', ['slice', ['to-string', ['coalesce', ['get', 'COLOUR'], '']], 0, 1],
    '3', 'red', '4', 'green', '6', 'yellow', '1', 'white', '2', 'black', 'yellow'];
  const isBeacon = prefix === 'bcn';
  const shape = isBeacon
    ? ['case', ['==', ['get', 'CATLAM'], 2], 'nun', ['==', ['get', 'CATLAM'], 1], 'can', ['==', ['get', 'CATLAM'], 3], 'nun', ['==', ['get', 'CATLAM'], 4], 'can', 'diamond']
    : ['match', ['coalesce', ['get', 'BOYSHP'], ''], 'conical', 'nun', 'can', 'can', 'spar', 'pillar', 'pillar', 'pillar', 'dot'];
  return ['concat', 'm-', shape, '-', col];
}

/** All MapLibre layers of the modern chart, in drawing order. opts: { sun } */
export function modernLayers({ sun = false } = {}) {
  const depth = sun ? DEPTH_SUN : DEPTH_DAY;
  const k = sun ? 1.2 : 1; // line / text weight factor in sunlight mode
  const halo = sun ? 2.2 : 1.4;
  const L = [];
  const add = (o) => L.push({ source: SRC, ...o, id: `enc-${o.id}`, 'source-layer': o['source-layer'] || o.id });

  add({ id: 'bg-water', type: 'background', source: undefined, 'source-layer': undefined, paint: { 'background-color': '#e1e4e6' } });
  add({ id: 'depare', type: 'fill', paint: { 'fill-color': ['step', ['coalesce', ['get', 'dz'], 3], depth[0], 1, depth[1], 2, depth[2], 3, depth[3], 4, depth[4], 5, depth[5], 6, depth[6], 7, depth[7], 8, depth[8]], 'fill-antialias': false } });
  add({ id: 'unsare', type: 'fill', paint: { 'fill-color': '#e7e7e7', 'fill-opacity': 0.8 } });
  add({ id: 'drgare', type: 'fill', paint: { 'fill-color': ['step', ['coalesce', ['get', 'dz'], 3], depth[0], 1, depth[1], 2, depth[2], 3, depth[3], 4, depth[4], 5, depth[5], 6, depth[6], 7, depth[7], 8, depth[8]] } });
  add({ id: 'drgare-edge', 'source-layer': 'drgare', type: 'line', minzoom: 11, paint: { 'line-color': COLORS.channelEdge, 'line-width': 1.1 * k, 'line-dasharray': [4, 2] } });
  add({ id: 'weddkl_a', type: 'fill', minzoom: 11, paint: { 'fill-color': COLORS.grass, 'fill-opacity': 0.14 } });
  add({ id: 'lndare', type: 'fill', paint: { 'fill-color': sun ? COLORS.landSun : COLORS.land } });
  add({ id: 'buaare', type: 'fill', minzoom: 9, paint: { 'fill-color': COLORS.town, 'fill-opacity': 0.7 } });
  add({ id: 'lakare', type: 'fill', paint: { 'fill-color': depth[2] } });
  add({ id: 'rivers', type: 'fill', paint: { 'fill-color': depth[2] } });

  // zones (fills under the lines)
  for (const [cls, [color, , op]] of Object.entries(ZONE_STYLE)) {
    add({ id: `${cls}-fill`, 'source-layer': cls, type: 'fill', paint: { 'fill-color': color, 'fill-opacity': op } });
  }
  add({ id: 'obstrn_a-fill', 'source-layer': 'obstrn_a', type: 'fill', minzoom: 10,
    paint: { 'fill-color': ['match', ['get', 'CATOBS'], 'fish haven', '#ff9800', '#5b7a99'], 'fill-opacity': ['match', ['get', 'CATOBS'], 'fish haven', 0.03, 0.1] } });
  add({ id: 'sbdare_a', type: 'fill', minzoom: 11, paint: { 'fill-color': '#a1887f', 'fill-opacity': 0.18 } });

  // depth contours
  const major = ['in', ['get', 'ft'], ['literal', [30, 60, 100, 120, 180, 300, 600, 1200, 1800, 3000, 6000]]];
  add({ id: 'depcnt', type: 'line', paint: {
    'line-color': COLORS.contour, 'line-opacity': ['case', major, 0.75, 0.45],
    'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', major, 0.7 * k, 0.35 * k], 13, ['case', major, 1.4 * k, 0.8 * k]] } });
  const marsh = ['in', ['coalesce', ['get', 'CATCOA'], ''], ['literal', ['marshy shore', 'mangrove']]];
  add({ id: 'coalne', type: 'line', paint: { 'line-color': ['case', marsh, '#a3977f', COLORS.shore], 'line-opacity': ['case', marsh, 0.7, 1],
    'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', marsh, 0.3, 0.5 * k], 14, ['case', marsh, 0.8 * k, 1.2 * k]] } });
  add({ id: 'slcons_l', type: 'line', minzoom: 11, paint: { 'line-color': '#5d4037', 'line-width': 1.2 * k,
    'line-dasharray': ['match', ['get', 'CATSLC'], 'rip rap', ['literal', [1, 1]], ['literal', [1, 0]]] } });
  add({ id: 'slcons_a', type: 'fill', minzoom: 11, paint: { 'fill-color': '#8d6e63', 'fill-opacity': 0.6 } });
  add({ id: 'bridge_a', type: 'fill', minzoom: 10, paint: { 'fill-color': '#8a8f94' } });
  add({ id: 'bridge_l', type: 'line', minzoom: 10, paint: { 'line-color': '#6b7176', 'line-width': 2.5 * k } });
  add({ id: 'pylons_a', type: 'fill', minzoom: 12, paint: { 'fill-color': '#5f6368' } });
  add({ id: 'cblohd', type: 'line', minzoom: 11, paint: { 'line-color': '#7b1fa2', 'line-width': 1 * k, 'line-dasharray': [6, 2, 1, 2] } });
  add({ id: 'pipohd', type: 'line', minzoom: 11, paint: { 'line-color': '#7b1fa2', 'line-width': 1 * k, 'line-dasharray': [6, 2] } });
  add({ id: 'cblsub', type: 'line', minzoom: 10, paint: { 'line-color': COLORS.cable, 'line-width': 1.1 * k, 'line-dasharray': [3, 2] } });
  add({ id: 'pipsol', type: 'line', minzoom: 10, paint: { 'line-color': COLORS.pipe, 'line-width': 1.1 * k, 'line-dasharray': [3, 2] } });
  add({ id: 'navlne', type: 'line', minzoom: 12, paint: { 'line-color': '#37474f', 'line-width': 0.8, 'line-dasharray': [8, 4] } });
  add({ id: 'rectrc', type: 'line', minzoom: 11, paint: { 'line-color': '#37474f', 'line-width': 0.8, 'line-dasharray': [10, 4] } });
  add({ id: 'tssbnd', type: 'line', paint: { 'line-color': COLORS.traffic, 'line-width': 1 * k, 'line-dasharray': [6, 3] } });
  add({ id: 'tselne', type: 'line', paint: { 'line-color': COLORS.traffic, 'line-width': 3 * k, 'line-opacity': 0.4 } });

  // zone outlines
  for (const [cls, [color, dash]] of Object.entries(ZONE_STYLE)) {
    add({ id: `${cls}-line`, 'source-layer': cls, type: 'line',
      paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1 * k, 13, 2 * k], 'line-dasharray': dash,
        // big whale and shipping zones stay faint until you zoom in, so they do not bury the chart
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, BIG_ZONES.includes(cls) ? 0.3 : 0.6, 12, cls === 'fairwy' ? 0.6 : 0.9] } });
  }
  add({ id: 'obstrn_a-line', 'source-layer': 'obstrn_a', type: 'line', minzoom: 10,
    paint: { 'line-color': ['match', ['get', 'CATOBS'], 'fish haven', COLORS.haven, '#37506b'], 'line-width': ['match', ['get', 'CATOBS'], 'fish haven', 2.2 * k, 1.3 * k],
      'line-dasharray': ['match', ['get', 'CATOBS'], 'fish haven', ['literal', [1, 0]], ['literal', [2, 1.5]]] } });

  // labels on zone edges
  for (const [cls, [color, , , label]] of Object.entries(ZONE_STYLE)) {
    const text = label ? label.toUpperCase() : ['upcase', ['coalesce', ['get', 'OBJNAM'], '']];
    add({ id: `${cls}-label`, 'source-layer': cls, type: 'symbol', minzoom: cls === 'resare' || cls === 'prcare' || cls === 'twrtpt' ? 8 : 11,
      layout: { 'symbol-placement': 'line', 'text-field': text, 'text-font': font, 'text-size': 10.5 * k, 'symbol-spacing': 400,
        'text-letter-spacing': 0.08, 'text-max-angle': 30, 'text-offset': [0, -0.7] },
      paint: { 'text-color': color, 'text-halo-color': '#fff', 'text-halo-width': halo } });
  }
  add({ id: 'fairwy-name', 'source-layer': 'fairwy', type: 'symbol', minzoom: 12,
    layout: { 'text-field': ['coalesce', ['get', 'OBJNAM'], ''], 'text-font': font, 'text-size': 11 * k, 'symbol-placement': 'point', 'text-max-width': 8 },
    paint: { 'text-color': '#5b3fa3', 'text-halo-color': '#fff', 'text-halo-width': halo } });
  add({ id: 'achare-icon', 'source-layer': 'achare', type: 'symbol', minzoom: 10,
    layout: { 'icon-image': 'h-anchor', 'icon-allow-overlap': false } });

  // depth labels
  add({ id: 'depcnt-label', 'source-layer': 'depcnt', type: 'symbol', minzoom: 9,
    filter: ['>', ['coalesce', ['get', 'ft'], 0], 0],
    layout: { 'symbol-placement': 'line', 'text-field': ['to-string', ['get', 'ft']], 'text-font': font, 'text-size': ['case', major, 11.5 * k, 10 * k],
      'symbol-spacing': 350, 'text-max-angle': 35, 'text-padding': 4 },
    paint: { 'text-color': COLORS.contour, 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': halo } });
  add({ id: 'drgare-label', 'source-layer': 'drgare', type: 'symbol', minzoom: 12, filter: ['has', 'ft'],
    layout: { 'text-field': ['concat', ['to-string', ['get', 'ft']], ' ft'], 'text-font': font, 'text-size': 10.5 * k },
    paint: { 'text-color': COLORS.channelEdge, 'text-halo-color': '#fff', 'text-halo-width': halo } });
  add({ id: 'soundg', type: 'symbol',
    layout: { 'text-field': ['to-string', ['get', 'ft']], 'text-font': font, 'text-size': ['interpolate', ['linear'], ['zoom'], 9, 9.5 * k, 14, 12 * k], 'text-padding': 3 },
    paint: { 'text-color': ['case', ['<', ['get', 'ft'], 7], '#9a1b1b', COLORS.sounding], 'text-halo-color': 'rgba(255,255,255,0.85)', 'text-halo-width': halo * 0.8 } });
  add({ id: 'sbdare_p', type: 'symbol', minzoom: 12, filter: ['!=', ['coalesce', ['get', 'lab'], ''], ''],
    layout: { 'text-field': ['get', 'lab'], 'text-font': font, 'text-size': 9.5 * k, 'text-padding': 4 },
    paint: { 'text-color': '#6d4c41', 'text-halo-color': '#fff', 'text-halo-width': 1 } });

  // hazards
  add({ id: 'pilpnt', type: 'symbol', minzoom: 12, layout: { 'icon-image': 'h-pile', 'icon-allow-overlap': true } });
  add({ id: 'ofsplf_p', type: 'symbol', minzoom: 11, layout: { 'icon-image': 'h-platform', 'icon-allow-overlap': true } });
  add({ id: 'uwtroc', type: 'symbol', minzoom: 11, layout: { 'icon-image': 'h-rock', 'icon-allow-overlap': true } });
  add({ id: 'obstrn_p', type: 'symbol', filter: ['any', ['==', ['get', 'CATOBS'], 'fish haven'], ['>=', ['zoom'], 12]],
    layout: { 'icon-image': ['match', ['get', 'CATOBS'], 'fish haven', 'h-haven', 'h-obstr'], 'icon-allow-overlap': true,
      'text-field': ['case', ['has', 'ft'], ['to-string', ['get', 'ft']], ''], 'text-font': font, 'text-size': 9.5 * k, 'text-offset': [0, 1.1], 'text-optional': true },
    paint: { 'text-color': COLORS.sounding, 'text-halo-color': '#fff', 'text-halo-width': 1 } });
  add({ id: 'wrecks_p', type: 'symbol',
    layout: { 'icon-image': ['match', ['get', 'CATWRK'], 'dangerous wreck', 'h-wreck-danger', 'h-wreck'], 'icon-allow-overlap': true,
      'text-field': ['case', ['has', 'ft'], ['to-string', ['get', 'ft']], ''], 'text-font': font, 'text-size': 9.5 * k, 'text-offset': [0, 1.2], 'text-optional': true },
    paint: { 'text-color': COLORS.sounding, 'text-halo-color': '#fff', 'text-halo-width': 1 } });
  add({ id: 'obstrn_a-label', 'source-layer': 'obstrn_a', type: 'symbol', minzoom: 12, filter: ['==', ['get', 'CATOBS'], 'fish haven'],
    layout: { 'text-field': 'Fish haven', 'text-font': font, 'text-size': 10.5 * k },
    paint: { 'text-color': '#bf5000', 'text-halo-color': '#fff', 'text-halo-width': halo } });

  // aids to navigation
  add({ id: 'lights', type: 'symbol', minzoom: 9,
    layout: { 'icon-image': 'h-light', 'icon-allow-overlap': true, 'icon-offset': [6, -6],
      'text-field': ['step', ['zoom'], '', 12, ['coalesce', ['get', 'lab'], '']], 'text-font': font, 'text-size': 9.5 * k,
      'text-anchor': 'left', 'text-offset': [1.1, -0.6], 'text-optional': true },
    paint: { 'text-color': '#6a1b9a', 'text-halo-color': '#fff', 'text-halo-width': halo } });
  for (const cls of ['bcnlat', 'bcnspp', 'bcnsaw', 'bcnisd', 'bcncar']) {
    add({ id: cls, type: 'symbol', minzoom: 10,
      layout: { 'icon-image': cls === 'bcnisd' ? 'm-pillar-bkr' : cls === 'bcnsaw' ? 'm-pillar-rw' : markIcon('bcn'), 'icon-size': 0.8, 'icon-allow-overlap': true,
        'text-field': ['step', ['zoom'], '', 13, ['coalesce', ['get', 'OBJNAM'], '']], 'text-font': font, 'text-size': 9 * k,
        'text-anchor': 'top', 'text-offset': [0, 0.8], 'text-optional': true, 'text-max-width': 7 },
      paint: { 'text-color': '#37474f', 'text-halo-color': '#fff', 'text-halo-width': 1 } });
  }
  for (const cls of ['boylat', 'boyspp', 'boysaw', 'boyisd', 'boycar']) {
    add({ id: cls, type: 'symbol',
      layout: { 'icon-image': cls === 'boysaw' ? 'm-pillar-rw' : cls === 'boyisd' ? 'm-pillar-bkr' : markIcon('boy'), 'icon-allow-overlap': true,
        'text-field': ['step', ['zoom'], '', 12, ['coalesce', ['get', 'OBJNAM'], '']], 'text-font': font, 'text-size': 9.5 * k,
        'text-anchor': 'top', 'text-offset': [0, 0.9], 'text-optional': true, 'text-max-width': 8 },
      paint: { 'text-color': '#263238', 'text-halo-color': '#fff', 'text-halo-width': halo } });
  }

  // place names
  add({ id: 'seaare', type: 'symbol', minzoom: 9,
    filter: ['all', ['has', 'OBJNAM'], ['!=', ['get', 'OBJNAM'], 'North Atlantic Ocean'], ['any', ['>=', ['zoom'], 12], ['!', ['in', ['coalesce', ['get', 'CATSEA'], ''], ['literal', ['river', 'creek', 'canal', 'gat']]]], ['in', 'River', ['get', 'OBJNAM']]]],
    layout: { 'text-field': ['get', 'OBJNAM'], 'text-font': font, 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11 * k, 13, 13 * k], 'text-max-width': 8, 'text-letter-spacing': 0.04 },
    paint: { 'text-color': '#1f5f93', 'text-halo-color': 'rgba(255,255,255,0.8)', 'text-halo-width': halo } });
  add({ id: 'buaare_p', type: 'symbol', minzoom: 8, filter: ['has', 'OBJNAM'],
    layout: { 'text-field': ['get', 'OBJNAM'], 'text-font': font, 'text-size': 12 * k, 'text-max-width': 8 },
    paint: { 'text-color': '#4e4237', 'text-halo-color': '#fff', 'text-halo-width': halo } });
  add({ id: 'lndrgn_p', type: 'symbol', minzoom: 12, filter: ['has', 'OBJNAM'],
    layout: { 'text-field': ['get', 'OBJNAM'], 'text-font': font, 'text-size': 10 * k, 'text-max-width': 8 },
    paint: { 'text-color': '#6d5f50', 'text-halo-color': '#fff', 'text-halo-width': 1 } });

  // invisible hit areas for tapping zones (queryRenderedFeatures needs a rendered layer)
  return L.map((l) => {
    if (l.type === 'background') { const { source, 'source-layer': sl, ...rest } = l; return rest; }
    return l;
  });
}

/** Source-layer names that tap cards look at, in priority order (points first, then lines, then zones). */
export const TAP_LAYERS = {
  points: ['boylat', 'boyspp', 'boysaw', 'boyisd', 'boycar', 'bcnlat', 'bcnspp', 'bcnsaw', 'bcnisd', 'bcncar', 'lights', 'wrecks_p', 'obstrn_p', 'uwtroc',
    'pilpnt', 'ofsplf_p', 'sbdare_p', 'soundg'],
  lines: ['bridge_l', 'cblsub', 'pipsol', 'cblohd', 'pipohd', 'slcons_l', 'depcnt'],
  areas: ['resare', 'cblare', 'pipare', 'achare', 'mipare', 'fairwy', 'tsslpt', 'tsezne', 'prcare', 'twrtpt', 'istzne', 'dmpgrd', 'ctnare', 'pilbop', 'marcul',
    'drgare', 'obstrn_a', 'sbdare_a', 'weddkl_a', 'bridge_a', 'unsare', 'depare'],
};

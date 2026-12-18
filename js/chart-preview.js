// Modern chart preview page (chart-preview.html). Test version only: the live map still uses the classic NOAA chart.
import * as maplibregl from '../vendor/maplibre/maplibre-gl.mjs';
import { formatLatLon } from './geo.js';
import { SRC, modernLayers, addChartIcons, TAP_LAYERS, ZONE_STYLE, DEPTH_DAY, DEPTH_SUN, DEPTH_STEPS, COLORS } from './chart-modern.js';
import { describe, CLASSES, LEARN_INTRO } from './chart-explain.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CLASSIC_WMS =
  'https://gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/exts/MaritimeChartService/WMSServer' +
  '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/png&TRANSPARENT=false&STYLES=' +
  '&LAYERS=0,1,2,3,4,5,6,7&CRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}';

const base = new URL('.', document.baseURI).href;
const params = new URLSearchParams(location.search);

const state = {
  mode: ['modern', 'classic', 'compare'].includes(params.get('mode')) ? params.get('mode') : 'modern',
  sun: params.get('sun') === '1',
  compare: Number(params.get('compare') ?? 50),
};

const protocol = new window.pmtiles.Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

const map = new maplibregl.Map({
  container: 'map',
  bounds: [[-81.75, 30.0], [-80.6, 30.75]],
  maxBounds: [[-82.8, 28.5], [-78.2, 31.7]],
  minZoom: 6, maxZoom: 17,
  dragRotate: false, pitchWithRotate: false, touchPitch: false,
  attributionControl: false, // credits are in the footer
  hash: true,
  style: {
    version: 8,
    glyphs: base + 'vendor/fonts/{fontstack}/{range}.pbf',
    sources: {
      [SRC]: { type: 'vector', url: `pmtiles://${base}data/chart/ne-florida.pmtiles`, attribution: 'NOAA Office of Coast Survey ENC' },
      classic: { type: 'raster', tiles: [CLASSIC_WMS], tileSize: 256, minzoom: 3, maxzoom: 17, attribution: 'NOAA Chart Display Service' },
      tap: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'classic', type: 'raster', source: 'classic', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 0 } },
      { id: 'tap-ring', type: 'circle', source: 'tap', paint: { 'circle-radius': 9, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ff6d00', 'circle-stroke-width': 3 } },
    ],
  },
});
window.__map = map; // for tests and screenshots
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'nautical', maxWidth: 160 }), 'bottom-left');

let icons = {};
function applyChart() {
  for (const l of map.getStyle().layers) if (l.id.startsWith('enc-')) map.removeLayer(l.id);
  icons = addChartIcons(map, state.sun);
  for (const l of modernLayers({ sun: state.sun })) map.addLayer(l, 'classic');
  applyMode();
  drawDepthKey();
}

function applyMode() {
  const classicOn = state.mode !== 'modern';
  map.setLayoutProperty('classic', 'visibility', classicOn ? 'visible' : 'none');
  map.setPaintProperty('classic', 'raster-opacity', state.mode === 'compare' ? state.compare / 100 : 1);
  map.setPaintProperty('classic', 'raster-contrast', state.sun && state.mode === 'classic' ? 0.3 : 0);
  for (const b of document.querySelectorAll('.cp-seg button')) b.setAttribute('aria-checked', String(b.dataset.mode === state.mode));
  $('#cp-compare').hidden = state.mode !== 'compare';
  $('#cp-depthkey').hidden = state.mode === 'classic';
  document.body.classList.toggle('sun', state.sun);
  $('#cp-sun').setAttribute('aria-pressed', String(state.sun));
  const q = new URLSearchParams(location.search);
  q.set('mode', state.mode); state.sun ? q.set('sun', '1') : q.delete('sun');
  if (state.mode === 'compare') q.set('compare', state.compare); else q.delete('compare');
  history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
}

function drawDepthKey() {
  const cols = state.sun ? DEPTH_SUN : DEPTH_DAY;
  $('#cp-depthkey').innerHTML = `<span class="cp-dk-title">Depth, ft</span>${cols.map((c, i) =>
    `<span class="cp-dk-cell" style="background:${c};color:${i >= 5 ? "#000" : "#0b2a47"}">${esc(DEPTH_STEPS[i])}</span>`).join('')}`;
}

document.querySelectorAll('.cp-seg button').forEach((b) => b.addEventListener('click', () => { state.mode = b.dataset.mode; applyMode(); }));
$('#cp-compare-range').value = state.compare;
$('#cp-compare-range').addEventListener('input', (e) => { state.compare = Number(e.target.value); applyMode(); });
$('#cp-sun').addEventListener('click', () => { state.sun = !state.sun; applyChart(); });

// ---------------------------------------------------------------------------
// Tap: what is here and what it means
// ---------------------------------------------------------------------------
const clsOf = (f) => f.sourceLayer || f.layer['source-layer'];

function finestPerClass(feats) {
  const best = new Map();
  for (const f of feats) {
    const c = clsOf(f);
    const b = f.properties.band || 0;
    if (!best.has(c) || b > best.get(c)) best.set(c, b);
  }
  return feats.filter((f) => (f.properties.band || 0) === best.get(clsOf(f)));
}

function encLayers(names) {
  const want = new Set(names);
  return map.getStyle().layers.filter((l) => l.id.startsWith('enc-') && want.has(l['source-layer'])).map((l) => l.id);
}

function onTap(e) {
  const pt = e.point;
  const near = map.queryRenderedFeatures([[pt.x - 14, pt.y - 14], [pt.x + 14, pt.y + 14]], { layers: encLayers([...TAP_LAYERS.points, ...TAP_LAYERS.lines]) });
  const at = map.queryRenderedFeatures(pt, { layers: encLayers(TAP_LAYERS.areas) });
  const order = (c) => { const i = [...TAP_LAYERS.points, ...TAP_LAYERS.lines].indexOf(c); return i < 0 ? 99 : i; };
  const seen = new Set();
  const things = [];
  for (const f of finestPerClass(near).sort((a, b) => order(clsOf(a)) - order(clsOf(b)))) {
    const c = clsOf(f);
    if (c === 'soundg' && things.length) continue; // a sounding only matters when nothing else is under the finger
    const key = c + (f.properties.OBJNAM || f.properties.ft || f.properties.lab || '');
    if (seen.has(key)) continue;
    seen.add(key);
    things.push(describe(c, f.properties));
    if (things.length >= 3) break;
  }
  const zones = [];
  let depth = null, channel = null;
  for (const f of finestPerClass(at)) {
    const c = clsOf(f);
    if (c === 'depare') { depth = f.properties; continue; }
    if (c === 'drgare') channel = f.properties;
    const d = describe(c, f.properties);
    const key = d.title + c;
    if (seen.has(key)) continue;
    seen.add(key);
    zones.push(d);
  }
  // things an angler uses first (fish havens, wrecks, channels), then rules, then the big whale and shipping zones
  const rank = (d) => (['obstrn_a', 'wrecks_a', 'sbdare_a', 'weddkl_a', 'drgare', 'fairwy'].includes(d.cls) ? 0
    : ['cblare', 'pipare', 'achare', 'mipare', 'dmpgrd', 'ctnare', 'marcul', 'pilbop', 'unsare'].includes(d.cls) ? 1
      : d.warn ? 3 : 2);
  zones.sort((a, b) => rank(a) - rank(b) || TAP_LAYERS.areas.indexOf(a.cls) - TAP_LAYERS.areas.indexOf(b.cls));
  // the right whale note is the same everywhere: show it once, at the end
  const whale = [...things, ...zones].map((d) => d.warn).find((w) => /right whale/i.test(w || ''));
  for (const d of [...things, ...zones]) if (whale && d.warn === whale) d.warn = '';
  showCard(e.lngLat, depth, channel, things, zones, whale);
  map.getSource('tap').setData({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.lngLat.lng, e.lngLat.lat] }, properties: {} });
}

function itemHTML(d, folded = false) {
  if (folded) {
    return `<details class="cp-item cp-fold"><summary><h3>${esc(d.title)}</h3></summary>
    ${d.what ? `<p>${esc(d.what)}</p>` : ''}
    ${d.angler ? `<p class="cp-angler"><b>For you:</b> ${esc(d.angler)}</p>` : ''}
    ${d.warn ? `<p class="cp-warn">${esc(d.warn)}</p>` : ''}
    ${d.facts.length ? `<ul class="cp-facts">${d.facts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  </details>`;
  }
  return `<div class="cp-item">
    <h3>${esc(d.title)}</h3>
    ${d.what ? `<p>${esc(d.what)}</p>` : ''}
    ${d.angler ? `<p class="cp-angler"><b>For you:</b> ${esc(d.angler)}</p>` : ''}
    ${d.warn ? `<p class="cp-warn">${esc(d.warn)}</p>` : ''}
    ${d.facts.length ? `<ul class="cp-facts">${d.facts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  </div>`;
}

function showCard(ll, depth, channel, things, zones, whale) {
  const dtxt = channel && channel.ft != null ? `Channel, dredged to ${channel.ft} ft`
    : !depth ? 'Land or outside the chart data'
      : depth.d1 < 0 ? 'Dries at low tide'
        : `${depth.d1}${depth.d2 != null ? `-${depth.d2}` : '+'} ft at low tide`;
  $('#cp-card').innerHTML = `
    <div class="cp-card-head">
      <div><b>${esc(dtxt)}</b><div class="cp-ll">${esc(formatLatLon(ll.lat, ll.lng))}</div></div>
      <button type="button" class="cp-close" aria-label="Close">✕</button>
    </div>
    ${things.length ? `<div class="cp-sec">${things.map((t, i) => itemHTML(t, i > 0)).join('')}</div>` : ''}
    ${zones.length ? `<div class="cp-sec"><div class="cp-sec-title">You are inside (tap a name for details)</div>${zones.map((z, i) => itemHTML(z, !(i === 0 && !things.length))).join('')}</div>`
      : '<p class="cp-none">No special zones here.</p>'}
    ${whale ? `<p class="cp-warn">${esc(whale)}</p>` : ''}
    <button type="button" class="cp-link" data-learn="1">📘 Learn the chart</button>`;
  $('#cp-card').hidden = false;
  $('#cp-card').scrollTop = 0;
  document.body.classList.add('card-open');
}
$('#cp-card').addEventListener('click', (e) => {
  if (e.target.closest('.cp-close')) closeCard();
  if (e.target.closest('[data-learn]')) openGuide(true);
});
function closeCard() { $('#cp-card').hidden = true; document.body.classList.remove('card-open'); map.getSource('tap')?.setData({ type: 'FeatureCollection', features: [] }); }
map.on('click', onTap);

// ---------------------------------------------------------------------------
// Learn the chart
// ---------------------------------------------------------------------------
const img = (id) => (icons[id] ? `<img class="cp-ic" alt="" src="${icons[id].toDataURL()}">` : '');
const zoneSwatch = (cls) => {
  const [color, dash, op] = ZONE_STYLE[cls];
  const style = dash[1] ? 'dashed' : 'solid';
  return `<span class="cp-sw" style="border:2px ${style} ${color};background:${color}${Math.round(Math.max(op, 0.05) * 255).toString(16).padStart(2, '0')}"></span>`;
};
const lineSwatch = (color, dash, w = 2) => `<span class="cp-sw cp-sw-line" style="border-top:${w}px ${dash ? 'dashed' : 'solid'} ${color}"></span>`;

function guideRow(pic, cls, extra = {}) {
  const c = { ...CLASSES[cls], ...extra };
  return `<div class="cp-g-row">${pic}<div><b>${esc(c.name)}</b>${c.what ? ` ${esc(c.what)}` : ''}${c.angler ? `<div class="cp-angler">${esc(c.angler)}</div>` : ''}</div></div>`;
}

function buildGuide() {
  const depth = state.sun ? DEPTH_SUN : DEPTH_DAY;
  const zones = ['cblare', 'pipare', 'resare', 'achare', 'mipare', 'fairwy', 'tsslpt', 'prcare', 'twrtpt', 'dmpgrd', 'ctnare', 'pilbop'];
  $('#cp-guide').innerHTML = `
    <div class="cp-g-head"><h2>Learn the chart</h2><button type="button" class="cp-close" aria-label="Close">✕</button></div>
    <div class="cp-g-body">
      ${LEARN_INTRO.map(([t, x]) => `<div class="cp-g-tip"><b>${esc(t)}</b><p>${esc(x)}</p></div>`).join('')}
      <h3>Water depth colors (feet at low tide)</h3>
      <div class="cp-g-depth">${depth.map((c, i) => `<span style="background:${c};color:${i >= 5 ? "#000" : "#0b2a47"}">${esc(DEPTH_STEPS[i])}</span>`).join('')}</div>
      <h3>Lines</h3>
      ${guideRow(lineSwatch(COLORS.contour, false, 2), 'depcnt')}
      ${guideRow(lineSwatch(COLORS.shore, false, 2), 'coalne')}
      ${guideRow(`<span class="cp-sw" style="background:${COLORS.channel};border:2px dashed ${COLORS.channelEdge}"></span>`, 'drgare')}
      ${guideRow(lineSwatch(COLORS.cable, true, 2), 'cblsub')}
      ${guideRow(lineSwatch(COLORS.pipe, true, 2), 'pipsol')}
      ${guideRow(lineSwatch('#7b1fa2', true, 2), 'cblohd')}
      ${guideRow(lineSwatch('#6b7176', false, 4), 'bridge_l')}
      ${guideRow(lineSwatch('#37474f', true, 1), 'rectrc', { name: 'Range line or recommended track (thin black dashes)', what: 'A line to steer along through a channel or between range marks.' })}
      <h3>Zones on the water <small>(tap one on the chart to see its rules)</small></h3>
      ${zones.map((c) => guideRow(zoneSwatch(c), c)).join('')}
      ${guideRow(img('h-anchor'), 'achare', { name: 'Anchor symbol', what: 'Marks an anchorage area.' })}
      ${guideRow(`<span class="cp-sw" style="background:${COLORS.grass}33;border:1px solid ${COLORS.grass}"></span>`, 'weddkl_a')}
      ${guideRow('<span class="cp-sw" style="background:#e7e7e7"></span>', 'unsare')}
      ${guideRow(`<span class="cp-sw" style="background:${COLORS.town}"></span>`, 'buaare', { what: 'Built-up area on land.' })}
      <h3>Buoys, beacons and lights</h3>
      ${guideRow(img('m-nun-red') + img('m-can-green'), 'boylat', { name: 'Channel buoys (red nun, green can)' })}
      ${guideRow(img('m-pillar-red') + img('m-pillar-green'), 'boylat', { name: 'Lighted channel buoys', what: 'Red and green ovals are lighted (or bell/whistle) channel buoys. Same red-right-returning rule.', angler: 'The light pattern is printed next to it when you zoom in.' })}
      ${guideRow(img('m-pillar-rw'), 'boysaw')}
      ${guideRow(img('m-pillar-yellow') + img('m-can-yellow'), 'boyspp')}
      ${guideRow(img('m-nun-red') + img('m-can-green'), 'bcnlat', { name: 'Daybeacons (smaller marks on poles)' })}
      ${guideRow(img('m-pillar-bkr'), 'boyisd')}
      ${guideRow(img('m-diamond-yellow') + img('m-diamond-white'), 'bcnspp', { name: 'Other fixed marks', what: 'Diamonds are fixed marks that are not channel sides: range markers, jetty lights, shoal or no-wake signs, aquaculture corners.' })}
      ${guideRow(img('h-light'), 'lights')}
      <h3>Wrecks, reefs and hazards</h3>
      ${guideRow(img('h-haven') + `<span class="cp-sw" style="background:#ff980024;border:2px solid ${COLORS.haven};width:28px"></span>`, 'obstrn_p', { name: 'Fish haven (artificial reef)', what: 'A permitted artificial reef: a fish symbol for a single site, a solid orange box for a reef area.', angler: 'Prime bottom fishing. Fish it on a drift or anchor up-current so you do not snag.' })}
      ${guideRow(img('h-wreck'), 'wrecks_p', { name: 'Wreck', what: 'A sunken vessel deep enough not to be a danger to boats on the surface. A number under it is the least depth in feet.' })}
      ${guideRow(img('h-wreck-danger'), 'wrecks_p', { name: 'Dangerous wreck', what: 'A wreck close enough to the surface to be a hazard.', angler: 'Go around it. Fish it only when you know the depth.' })}
      ${guideRow(img('h-obstr'), 'obstrn_p')}
      ${guideRow(img('h-rock'), 'uwtroc')}
      ${guideRow(img('h-pile'), 'pilpnt')}
      ${guideRow(img('h-platform'), 'ofsplf_p')}
      ${guideRow('<span class="cp-sw cp-sw-txt">hrd S Sh</span>', 'sbdare_p')}
      ${guideRow('<span class="cp-sw cp-sw-txt" style="color:#9a1b1b">4</span><span class="cp-sw cp-sw-txt">27</span>', 'soundg', { what: 'A measured depth in feet at low tide. Numbers under 7 ft are red so shallow spots stand out.' })}
      <p class="cp-g-foot">Built from NOAA Electronic Navigational Chart (ENC) data, the same data NOAA's official charts are drawn from. Fishing aid only. Not for navigation.</p>
    </div>`;
}
function openGuide(open) {
  if (open) buildGuide();
  $('#cp-guide').hidden = !open;
  $('#cp-learn').setAttribute('aria-expanded', String(open));
}
$('#cp-learn').addEventListener('click', () => openGuide($('#cp-guide').hidden));
$('#cp-guide').addEventListener('click', (e) => { if (e.target.closest('.cp-close')) openGuide(false); });

map.on('load', () => {
  map.resize();
  applyChart();
  if (params.get('learn') === '1') openGuide(true);
  setTimeout(() => $('#cp-banner')?.classList.add('fade'), 9000);
});

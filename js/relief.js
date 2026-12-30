// Shaded relief of the bottom (data/relief/, built by tools/build_relief.py from modern sonar and lidar surveys).
//   addReliefLayer(map, ...)  shadows and light with no color of their own, so it lies over the chart, Bottom depth or
//                             water temperature. Nothing is drawn where there is no detailed survey.
//   surveyAt(lon, lat)        which survey the shading comes from, for the tapped card
// The gray pictures are 1024 px squares at tile levels 9, 11, 13 and 14; map tiles are cut from them on the device,
// so the layer works offline.
import { getTheme, onTheme } from './theme.js';
import { MAP_BOUNDS, WEST_LINE } from './west.js';

const BLOCK = 1024;
const MAX_BLOCKS = 20;     // 4 MB of memory each
const MAX_Z = 14;
const RETRY_MS = 20000;

const newSet = (base) => ({ base, index: null, loading: null, failed: -Infinity, survey: null, surveyLoading: null });
const FL = newSet('data/relief/'), WE = newSet('data/west/relief/'); // Florida, and west of it (js/west.js)
let gaps = false;          // a picture would not load, so part of the layer is missing on screen
const blocks = new Map();  // file -> Promise<ImageBitmap>, oldest use first

function loadIndex(set) {
  if (!set.loading) {
    if (Date.now() - set.failed < RETRY_MS) return Promise.reject(new Error('relief: waiting to retry'));
    set.loading = fetch(set.base + 'index.json')
      .then((r) => { if (!r.ok) throw new Error('relief ' + r.status); return r.json(); })
      .then((j) => { set.index = { ...j, names: new Map(j.files.map((f) => [f.slice(0, f.lastIndexOf('_')), set.base + f])) }; return set.index; })
      .catch((e) => { set.loading = null; set.failed = Date.now(); throw e; });
  }
  return set.loading;
}

function block(f) {
  let p = blocks.get(f);
  if (p) blocks.delete(f);
  else p = fetch(f).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b));
  blocks.set(f, p);
  p.catch(() => { if (blocks.get(f) === p) blocks.delete(f); });
  while (blocks.size > MAX_BLOCKS) blocks.delete(blocks.keys().next().value);
  return p;
}

/** Picture levels to draw for a map tile, coarse first: the fine ones only cover part of the coarse ones. */
export function levelsFor(z) {
  if (z <= 9) return [9];
  if (z <= 11) return [11];
  return z <= 13 ? [11, 13] : [11, 13, 14];
}

/** Where a tile sits in the pictures of one level: [{ name, sx, sy, size, dx, dy, d }], d and dx, dy as a share of the tile. */
export function piecesFor(z, x, y, level) {
  const per = 2 ** (level - 2 - z); // pictures per tile, along one side (a picture is a tile of zoom level - 2)
  const out = [];
  if (per >= 1) {
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) out.push({ name: `${level}_${x * per + i}_${y * per + j}`, sx: 0, sy: 0, size: BLOCK, dx: i / per, dy: j / per, d: 1 / per });
    return out;
  }
  const n = 1 / per, size = BLOCK * per;
  return [{ name: `${level}_${Math.floor(x / n)}_${Math.floor(y / n)}`, sx: (x % n) * size, sy: (y % n) * size, size, dx: 0, dy: 0, d: 1 }];
}

// gray -> black or white and how strong. A faint wash on flat bottom marks it as surveyed.
const pack = (white, a) => (Math.round(255 * Math.min(0.88, a)) << 24 | (white ? 0xffffff : 0x1c1410)) >>> 0;
const look = (f) => Uint32Array.from({ length: 256 }, (_, g) => f((g - 128) / 127));
const DAY = look((v) => (v < 0.126 ? pack(false, 0.12 - 0.95 * v) : pack(true, (v - 0.126) * 1.1)));
// the night chart is nearly black, where shadows can't show: the wash is light there and shadows cut into it
const NIGHT = look((v) => (v > -0.31 ? pack(true, 0.25 + 0.8 * v) : pack(false, (-0.31 - v) * 1.1)));

async function drawTile(z, x, y, size) {
  const LOOK = dark ? NIGHT : DAY;
  const lon = (i) => i / 2 ** z * 360 - 180, sets = [lon(x) < WEST_LINE && WE, lon(x + 1) > WEST_LINE && FL].filter(Boolean);
  const parts = [];
  for (const ix of await Promise.all(sets.map((s) => s.index || loadIndex(s)))) {
    for (const level of levelsFor(z)) {
      for (const p of piecesFor(z, x, y, level)) {
        const f = ix.names.get(p.name);
        if (f) parts.push(block(f).then((img) => ({ ...p, img }), () => { gaps = true; return null; }));
      }
    }
  }
  if (!parts.length) return null;
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  for (const p of await Promise.all(parts)) if (p) ctx.drawImage(p.img, p.sx, p.sy, p.size, p.size, p.dx * size, p.dy * size, p.d * size, p.d * size);
  const img = ctx.getImageData(0, 0, size, size), px = new Uint32Array(img.data.buffer);
  let drew = false;
  for (let i = 0; i < px.length; i++) {
    const a = px[i] >>> 24;
    if (!a) continue;
    const c = LOOK[px[i] & 255];
    px[i] = ((Math.round((c >>> 24) * a / 255) << 24) | (c & 0xffffff)) >>> 0;
    drew = true;
  }
  if (!drew) return null;
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// night look, and no bright color picture under the relief
const COLOR_LAYERS = ['depthshade', 'sat-sst', 'sat-chl'];
const onDark = (map) => getTheme() === 'night' && !COLOR_LAYERS.some((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
let dark = false;

let blank = null;
/** Add the layer to the map once. */
export function addReliefLayer(maplibregl, map, id, beforeId) {
  dark = onDark(map);
  const size = window.devicePixelRatio > 1.4 ? 512 : 256; // sharp on tablets and phones
  maplibregl.addProtocol('relief', async ({ url }) => {
    const [z, x, y] = url.slice('relief://'.length).split('/').map(Number);
    let canvas = null;
    try { canvas = await drawTile(z, x, y, size); } catch { gaps = true; }
    if (canvas) return { data: await createImageBitmap(canvas) };
    blank ||= new ImageData(1, 1);
    return { data: await createImageBitmap(blank) };
  });
  const template = 'relief://{z}/{x}/{y}';
  map.addSource(id, { type: 'raster', tiles: [template], tileSize: 256, minzoom: 5, maxzoom: MAX_Z, bounds: MAP_BOUNDS, attribution: 'Bottom surveys: NOAA, USGS' });
  map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, beforeId);
  const relook = () => { if (onDark(map) !== dark) { dark = !dark; map.getSource(id)?.setTiles([template]); } };
  onTheme(relook);
  map.on('idle', relook); // a color layer was switched on or off
  // signal came back: fill in what was missing
  let tried = 0;
  const again = () => { if (gaps && Date.now() - tried > RETRY_MS) { tried = Date.now(); gaps = false; map.getSource(id)?.setTiles([template]); } };
  map.on('moveend', again);
  window.addEventListener('online', () => { FL.failed = WE.failed = -Infinity; tried = 0; again(); });
}

// ---------------------------------------------------------------------------
// Which survey is under a tapped spot
// ---------------------------------------------------------------------------
function loadSurvey(set) {
  set.surveyLoading ||= loadIndex(set).then((ix) => fetch(set.base + ix.survey.file)).then((r) => { if (!r.ok) throw new Error('relief survey ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
    .then((b) => (set.survey = new Uint8Array(b))).catch((e) => { set.surveyLoading = null; throw e; });
  return set.surveyLoading;
}

/** { kind: 'none' | 'ship' | 'survey', year, feet } or null when unknown (not loaded, or outside the map). */
export async function surveyAt(lon, lat) {
  const set = lon < WEST_LINE ? WE : FL;
  try { if (!set.survey) await Promise.race([loadSurvey(set), new Promise((_, no) => { setTimeout(no, 800); })]); } catch { return null; }
  if (!set.survey) return null;
  const s = set.index.survey, x = Math.floor((lon - s.west) / s.step), y = Math.floor((s.north - lat) / s.step);
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return null;
  return decodeSurvey(set.survey[y * s.width + x]);
}
export function decodeSurvey(v) {
  if (!v) return { kind: 'none' };
  if (v === 1) return { kind: 'ship', feet: 300 };
  return { kind: 'survey', year: 1980 + (v & 63), feet: v & 128 ? 55 : 28 };
}

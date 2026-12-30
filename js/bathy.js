// Finer depths near shore and across the shelf (data/bathy/, built by tools/build_bathy.py): ~0.1 nm cells out to
// 1,200 ft, in 1 degree tiles loaded as they are needed. A second set of tiles (tools/cap_depths.py) says how much to take off so
// a depth is never more than NOAA's chart shows there. Two uses:
//   depthFine(lon, lat)      tapped depths, held to the chart (falls back to the ~0.5 nm grid in js/depth.js)
//   addBathyLayer(map, ...)  the Bottom depth layer: depth colors with the bottom's shape shaded in
// Without the tiles (first visit offline, very old browser) everything falls back to the coarse grid.
import { depthAt, loadDepthGrid, loadWideGrid } from './depth.js';
import { MAP_BOUNDS, WEST_LINE } from './west.js';
import { clipTile } from './watermask.js';

const FINE_ZOOM = 9;       // below this a screen pixel is bigger than a fine cell, so the coarse grid is enough
const MAX_TILES = 16;      // about 1.5 MB of memory each
const SIZE = 256;
const RETRY_MS = 20000;    // after a tile could not be loaded, wait this long before asking again

// Florida's tiles and, in columns -10 to -1, those west of it (js/west.js). Both have the same cells.
const FL = { base: 'data/bathy/', first: 0, index: null, loading: null }, WE = { base: 'data/west/bathy/', first: -10, index: null, loading: null };
const setOf = (c) => (c < 0 ? WE : FL);
let index = null; // Florida's: where the cells start and how many there are
const failedAt = new Map(); // file -> when it last could not be loaded
const tooSoon = (f) => Date.now() - (failedAt.get(f) ?? -Infinity) < RETRY_MS;
const tiles = new Map();   // 'r_c' -> { p: promise, d: { avg, safe } | null }, oldest use first

const byPlace = (list) => new Map(list.map((t) => [`${t.r}_${t.c}`, t.f]));

function loadIndex(set = FL) {
  if (!set.loading) {
    const name = set.base + 'index';
    if (tooSoon(name)) return Promise.reject(new Error('depth tiles: waiting to retry'));
    set.loading = fetch(set.base + 'index.json')
      .then((r) => { if (!r.ok) throw new Error('depth tiles ' + r.status); return r.json(); })
      .then((j) => { set.index = { ...j, files: byPlace(j.tiles), cuts: byPlace(j.safe || []) }; if (set === FL) index = set.index; return set.index; })
      .catch((e) => { set.loading = null; failedAt.set(name, Date.now()); throw e; });
  }
  return set.loading;
}

/** (N+2)^2 depths from a tile: gzip, low bytes then high bytes, differences down then across. */
async function unpack(res, w) {
  const u = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = w * w;
  if (u.length !== n * 2) throw new Error('depth tile size');
  const v = new Uint16Array(n);
  for (let i = 0; i < n; i++) v[i] = u[i] | (u[n + i] << 8);
  for (let i = w; i < n; i++) v[i] += v[i - w];
  for (let i = 0; i < n; i++) if (i % w) v[i] += v[i - 1];
  return v;
}

const getTile = (set, f, w) => fetch(set.base + f).then((res) => { if (!res.ok) throw new Error(`${f}: ${res.status}`); return unpack(res, w); });

/**
 * The cut for the chart. It gets a new name most weeks, so the one asked for can be gone from the site (the app stayed open) or not
 * saved yet (no signal): then the one the site has now, or last time's from this device. Either is far better than the bare average.
 */
async function getCut(set, f, own, key, w) {
  try { return await getTile(set, f, w); } catch { /* look for another */ }
  try {
    const j = await (await fetch(set.base + 'index.json')).json(), now = byPlace(j.safe || []).get(key);
    if (now && now !== f && byPlace(j.tiles).get(key) === own) return await getTile(set, now, w);
  } catch { /* no signal */ }
  try {
    const names = (await (await caches.open('data-v1')).keys()).filter((q) => q.url.includes('/' + set.base)).map((q) => q.url.split('/').pop());
    // a cut only fits the averages it was made for: with two sets of those saved, there is no telling which
    if (names.some((n) => n.startsWith(`b_${key}_`) && n !== own)) return null;
    const last = names.filter((n) => n.startsWith(`s_${key}_`)).pop();
    if (last) return await getTile(set, last, w);
  } catch { /* nothing saved */ }
  return null;
}

/** Both sets of depths in one tile: { avg, safe }. safe is null when only the cut for the chart could not be loaded. */
async function bothDepths(set, f, cut, key, w) {
  const [avg, less] = await Promise.all([f ? getTile(set, f, w) : new Uint16Array(w * w).fill(set.index.deep), cut ? getCut(set, cut, f, key, w) : 0]);
  if (!less && less !== 0) failedAt.set(cut, Date.now());
  if (!f && !less) throw new Error(`${cut}: not loaded`);
  return { avg, safe: less === 0 ? avg : less && avg.map((v, i) => v - less[i]) }; // wraps at 65,536, as tools/cap_depths.py packs it
}

/** Depths of tile row r, column c, or null where there is no tile. Rejects when it could not be loaded. */
async function tile(r, c) {
  const set = setOf(c), ix = set.index || await loadIndex(set);
  const key = `${r}_${c}`, inSet = `${r}_${c - set.first}`, own = ix.files.get(inSet), cut = ix.cuts.get(inSet), f = own || cut;
  if (!f) return null;
  if (tooSoon(f)) throw new Error(`${f}: waiting to retry`);
  let t = tiles.get(key);
  if (t?.d && !t.d.safe && !tooSoon(cut)) t = null; // only the average so far: ask for the cut again
  if (t) tiles.delete(key);
  else {
    t = { d: null };
    t.p = bothDepths(set, own, cut, inSet, ix.cells + 2)
      .then((d) => (t.d = d)).catch((e) => { if (tiles.get(key) === t) tiles.delete(key); failedAt.set(f, Date.now()); throw e; });
  }
  tiles.set(key, t);
  while (tiles.size > MAX_TILES) tiles.delete(tiles.keys().next().value);
  return t.p;
}

/** Depth from one loaded tile, between cells: feet, 0 on land, null where there is no fine depth. some: true = the cells that have one are enough
 * (held to the chart, so better than the half-mile grid, which on a river bank can be 90 ft over). */
function sample(d, r, c, lon, lat, some = false) {
  const n = index.cells, w = n + 2;
  const fx = (lon - index.west - c) * n + 0.5, fy = (index.north - lat - r) * n + 0.5; // the spare edge cell is column 0
  const x = Math.min(n, Math.floor(fx)), y = Math.min(n, Math.floor(fy)), tx = fx - x, ty = fy - y;
  const q = [d[y * w + x], d[y * w + x + 1], d[(y + 1) * w + x], d[(y + 1) * w + x + 1]];
  if (some ? q.every((v) => v === index.deep) : q.includes(index.deep)) return null;
  const near = q[(ty >= 0.5 ? 2 : 0) + (tx >= 0.5 ? 1 : 0)];
  if (!near) return 0;
  const k = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
  let s = 0, t = 0;
  for (let i = 0; i < 4; i++) if (q[i] && q[i] !== index.deep) { s += q[i] * k[i]; t += k[i]; }
  return Math.max(1, Math.round(s / t));
}

const STEEP_FT = 10, STEEP_TO_FT = 100; // chart numbers left out of the build were over 10 ft off six times as often on bottom this uneven
/** Shallow bottom that changes by 10 ft or more within about 200 yards: a channel side, a reef edge. */
function isSteep(d, r, c, lon, lat, ft) {
  if (!ft || ft >= STEEP_TO_FT) return false;
  const n = index.cells, w = n + 2, x = Math.floor((lon - index.west - c) * n) + 1, y = Math.floor((index.north - lat - r) * n) + 1;
  let lo = Infinity, hi = 0;
  for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) {
    const v = d[j * w + i];
    if (v && v !== index.deep) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  return hi - lo >= STEEP_FT;
}

/** { ft, avg, held, steep } from a loaded tile, or null where it has no fine depth. */
function read({ avg, safe }, r, c, lon, lat) {
  const mean = sample(avg, r, c, lon, lat), ft = safe ? sample(safe, r, c, lon, lat, true) : mean;
  if (ft == null) return null;
  return { ft: ft || null, avg: (mean ?? ft) || null, held: !!safe, steep: isSteep(avg, r, c, lon, lat, ft) };
}
const at = (lon, lat) => [Math.floor(index.north - lat), Math.floor(lon - index.west)];

const FINE_WAIT_MS = 800; // on a weak signal a tapped card opens with the coarse depth rather than wait for the tile

/**
 * { ft, avg, fine, held, steep } at a spot. ft is what to show: never more than NOAA's chart when held is true. avg is the average over
 * about 200 yards, the better guess for fishing. steep: channel side or reef edge, where even ft can be well off.
 * ft is null on land or outside the map. fine is false when only the half-mile grid could answer.
 */
export async function depthFine(lon, lat) {
  const load = loadIndex().then(() => { const [r, c] = at(lon, lat); return tile(r, c).then((d) => (d ? read(d, r, c, lon, lat) : null)); })
    .catch(() => null); // not saved for offline yet
  const v = await Promise.race([load, new Promise((ok) => { setTimeout(ok, FINE_WAIT_MS, null); })]);
  if (v) return { ...v, fine: true };
  const ft = depthAt(lon, lat);
  return { ft, avg: ft, fine: false, held: false, steep: false };
}

/**
 * { ft, held } right now, for the position box and My spots: the depth held to the chart when its tile is loaded (asks for it when not).
 * held is false when ft is only an average, which can be well over the chart: say so wherever ft is shown.
 */
export function depthNow(lon, lat) {
  if (!index) loadIndex().catch(() => {});
  else {
    const [r, c] = at(lon, lat), t = tiles.get(`${r}_${c}`);
    if (t?.d && !t.d.safe) tile(r, c).catch(() => {}); // asks again for the cut now and then
    if (t?.d) { const v = read(t.d, r, c, lon, lat); if (v) return { ft: v.ft, held: v.held }; }
    else if (!t) tile(r, c).catch(() => {});
  }
  const ft = depthAt(lon, lat);
  return { ft, held: ft > 1200 }; // no fine tiles out there, and no chart depth that matters to a boat
}

// ---------------------------------------------------------------------------
// The layer: map tiles drawn on the device, so it works offline and stays sharp when zoomed in
// ---------------------------------------------------------------------------
const RAD = Math.PI / 180;
const tileLon = (x, z) => x / 2 ** z * 360 - 180;
const tileLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / RAD;

/** Depths for a block of fine cells from (x0, y0): coarse grid where there is no fine depth, 0 on land. */
async function block(x0, y0, w, h, coarse) {
  const n = index.cells, tw = n + 2, out = new Float32Array(w * h);
  const lonOf = (x) => index.west + (x + 0.5) / n, latOf = (y) => index.north - (y + 0.5) / n;
  for (let r = Math.floor(y0 / n); r <= Math.floor((y0 + h - 1) / n); r++) {
    for (let c = Math.floor(x0 / n); c <= Math.floor((x0 + w - 1) / n); c++) {
      const d = (await tile(r, c))?.avg; // the plain averages: cut to the chart, the shading would be full of pits
      for (let y = Math.max(y0, r * n); y < Math.min(y0 + h, (r + 1) * n); y++) {
        for (let x = Math.max(x0, c * n); x < Math.min(x0 + w, (c + 1) * n); x++) {
          const v = d ? d[(y - r * n + 1) * tw + x - c * n + 1] : index.deep;
          out[(y - y0) * w + x - x0] = v === index.deep ? coarse(lonOf(x), latOf(y)) : v;
        }
      }
    }
  }
  return out;
}

/** Same, from the coarse grid alone. */
function coarseBlock(x0, y0, w, h, g) {
  const out = new Float32Array(w * h);
  for (let y = Math.max(0, -y0); y < h && y0 + y < g.height; y++) for (let x = Math.max(0, -x0); x < w && x0 + x < g.width; x++) out[y * w + x] = g.values[(y0 + y) * g.width + x0 + x];
  return out;
}

async function drawTile(z, tx, ty, colorOf, onRough) {
  const g = await (tileLon(tx, z) < WEST_LINE ? loadWideGrid() : loadDepthGrid());
  const west = tileLon(tx, z), east = tileLon(tx + 1, z), north = tileLat(ty, z), south = tileLat(ty + 1, z);
  if (east < g.west || west > g.east || south > g.north || north < g.south) return null;
  // cells per degree, and the position of cell (0, 0)
  const pick = (fine) => fine ? { n: index.cells, w: index.west + 0.5 / index.cells, nn: index.north - 0.5 / index.cells }
    : { n: (g.width - 1) / (g.east - g.west), w: g.west, nn: g.north };
  const span = (q) => {
    const x0 = Math.floor((west - q.w) * q.n) - 2, y0 = Math.floor((q.nn - north) * q.n) - 2;
    return [x0, y0, Math.ceil((east - q.w) * q.n) + 3 - x0, Math.ceil((q.nn - south) * q.n) + 3 - y0];
  };
  let q = null, box, d;
  if (z >= FINE_ZOOM) {
    try {
      await loadIndex();
      q = pick(true); box = span(q);
      d = await block(...box, (lon, lat) => depthAt(lon, lat) || 0);
    } catch { q = null; onRough(); }
  }
  if (!q) { q = pick(false); box = span(q); d = coarseBlock(...box, g); }
  const [x0, y0, w, h] = box;
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(SIZE, SIZE) : Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(SIZE, SIZE), px = new Uint32Array(img.data.buffer);
  const cellFt = 364800 / q.n; // north-south size of a cell in feet
  const relief = z >= 12 ? 1 : z === 11 ? 0.8 : z === 10 ? 0.5 : 0.3; // zoomed out, full shading only muddies the colors
  let drew = false;
  for (let py = 0; py < SIZE; py++) {
    const lat = tileLat(ty + (py + 0.5) / SIZE, z), fy = (q.nn - lat) * q.n - y0, y = Math.floor(fy), v = fy - y;
    const cos = Math.cos(lat * RAD);
    for (let i = 0; i < SIZE; i++) {
      const fx = (west + (i + 0.5) / SIZE * (east - west) - q.w) * q.n - x0, x = Math.floor(fx), u = fx - x;
      const o = y * w + x;
      if (!d[(v >= 0.5 ? o + w : o) + (u >= 0.5 ? 1 : 0)]) continue; // land
      const a = d[o], b = d[o + 1], c = d[o + w], e = d[o + w + 1];
      const ka = a ? (1 - u) * (1 - v) : 0, kb = b ? u * (1 - v) : 0, kc = c ? (1 - u) * v : 0, ke = e ? u * v : 0;
      const ft = (a * ka + b * kb + c * kc + e * ke) / (ka + kb + kc + ke);
      // Light from the north-west. The shelf is nearly flat, so slopes are exaggerated: a 5 ft rise across a fine cell shows clearly.
      let shade = 0;
      const l = d[o - 1], r = d[o + 2], t = d[o - w], s = d[o + 2 * w];
      if (a && b && c && e && l && r && t && s) {
        const gx = ((b - l) * (1 - u) + (r - a) * u) / (2 * cellFt * cos), gy = ((c - t) * (1 - v) + (s - a) * v) / (2 * cellFt);
        shade = -relief * Math.tanh((gx + gy) * 90 * Math.min(1, 150 / ft)); // deep slopes are far steeper, so they get less
      }
      px[py * SIZE + i] = colorOf(ft, shade);
      drew = true;
    }
  }
  if (!drew) return null;
  ctx.putImageData(img, 0, 0);
  await clipTile(ctx, SIZE, z, west, south, east, north);
  return canvas;
}

let blank = null;
/** Add the layer to the map once. colorOf(ft, shade -1..1) returns a packed pixel (js/raster.js rgba).
 *  -> { redraw(key) }: draw every tile again after what colorOf returns has changed. */
export function addBathyLayer(maplibregl, map, id, colorOf, beforeId) {
  const scheme = `bathy-${id}`; // each layer draws its own colors
  maplibregl.addProtocol(scheme, async ({ url }) => {
    const [z, x, y] = url.slice(scheme.length + 3).split('?')[0].split('/').map(Number);
    const canvas = await drawTile(z, x, y, colorOf, () => { missed = true; });
    if (canvas) return { data: await createImageBitmap(canvas) };
    blank ||= new ImageData(1, 1);
    return { data: await createImageBitmap(blank) };
  });
  let missed = false; // a tile was drawn from the coarse grid because the fine depths would not load
  let template = `${scheme}://{z}/{x}/{y}`;
  map.addSource(id, { type: 'raster', tiles: [template], tileSize: SIZE, minzoom: 4, maxzoom: 12, bounds: MAP_BOUNDS, attribution: 'Depths: NOAA BlueTopo, NCEI' });
  map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, beforeId);
  // signal came back: draw the coarse tiles again
  const again = () => { if (missed && ![...failedAt.keys()].some(tooSoon)) { missed = false; map.getSource(id)?.setTiles([template]); } };
  map.on('moveend', again);
  window.addEventListener('online', () => { failedAt.clear(); again(); });
  return { redraw(key) { template = `${scheme}://{z}/{x}/{y}?${key}`; map.getSource(id)?.setTiles([template]); } };
}

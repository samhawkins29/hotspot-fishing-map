// Shared helpers for lat/lon data grids: loading, sampling, and drawing them
// onto the map so they line up exactly with Web Mercator tiles.
//
// A "grid" is { north, south, west, east, width, height, data } where data is a
// typed array in row-major order, row 0 = north, and cell centers run from
// west..east and north..south inclusive (as written by tools/*.py).
import { showClipped } from './watermask.js';

/**
 * Read a file the app can't do without: read = (response) => its contents. If the download breaks it is asked for once
 * more, past the browser's own cache: Chrome can drop a large file half way when the service worker saves the same one.
 */
export async function readTwice(url, read) {
  const get = async (init) => {
    const res = await fetch(url, init);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return read(res);
  };
  try { return await get(); } catch (e) {
    if (!(e instanceof TypeError)) throw e; // the site answered (not found, not JSON): asking again won't help
    return get({ cache: 'reload' });
  }
}

export async function fetchArray(url, Type, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  // when the site published this copy (null when unknown), so a leftover saved file can be told from a new one
  const published = Date.parse(res.headers.get('last-modified') || '') || null;
  if (Type === Int8Array || Type === Uint8Array) return Object.assign(new Type(buf), { published });
  // binary files are little-endian; copy through DataView to be safe on any CPU
  const n = buf.byteLength / Type.BYTES_PER_ELEMENT;
  const out = new Type(n);
  const dv = new DataView(buf);
  for (let i = 0; i < n; i++) out[i] = Type === Uint16Array ? dv.getUint16(i * 2, true) : dv.getInt16(i * 2, true);
  return Object.assign(out, { published });
}

/** Index of the cell nearest lon/lat, or -1 outside the grid. */
export function cellIndex(g, lon, lat) {
  if (lon < g.west - 1e-9 || lon > g.east + 1e-9 || lat < g.south - 1e-9 || lat > g.north + 1e-9) return -1;
  const x = Math.round((lon - g.west) / (g.east - g.west) * (g.width - 1));
  const y = Math.round((g.north - lat) / (g.north - g.south) * (g.height - 1));
  return y * g.width + x;
}

const RAD = Math.PI / 180;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const invMercY = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD;

/**
 * Draw a grid into a canvas whose rows are evenly spaced in Web Mercator, so a
 * MapLibre image source with the returned corner coordinates overlays exactly.
 * colorFn(index) returns a packed 0xAABBGGRR uint32 (0 = transparent).
 * Returns { canvas, coordinates }.
 */
export function renderMercator(g, colorFn, opts = {}) {
  const dLon = (g.east - g.west) / (g.width - 1);
  const dLat = (g.north - g.south) / (g.height - 1);
  // image edges = outer cell edges
  const west = g.west - dLon / 2, east = g.east + dLon / 2;
  const north = g.north + dLat / 2, south = g.south - dLat / 2;
  const W = opts.width || g.width;
  const yN = mercY(north), yS = mercY(south);
  const H = opts.height || Math.round(g.height * (yN - yS) / ((north - south) * RAD));
  const canvas = opts.canvas || document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const px = new Uint32Array(img.data.buffer);
  const colIdx = new Int32Array(W);
  for (let x = 0; x < W; x++) {
    const lon = west + (x + 0.5) / W * (east - west);
    colIdx[x] = Math.min(g.width - 1, Math.max(0, Math.round((lon - g.west) / dLon)));
  }
  for (let y = 0; y < H; y++) {
    const lat = invMercY(yN - (y + 0.5) / H * (yN - yS));
    const row = Math.round((g.north - lat) / dLat);
    if (row < 0 || row >= g.height) continue;
    const base = row * g.width, o = y * W;
    for (let x = 0; x < W; x++) px[o + x] = colorFn(base + colIdx[x]);
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, coordinates: [[west, north], [east, north], [east, south], [west, south]] };
}

/** Pack r,g,b,a (0..255) into the uint32 layout ImageData uses on little-endian CPUs. */
export const rgba = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** Build a 256-entry lookup table from color stops [[t0..1, '#rrggbb'], ...]. */
export function makeLUT(stops, alpha = 255) {
  const lut = new Uint32Array(256);
  const parsed = stops.map(([t, hex]) => [t, parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0;
    while (k < parsed.length - 2 && t > parsed[k + 1][0]) k++;
    const [t0, r0, g0, b0] = parsed[k], [t1, r1, g1, b1] = parsed[k + 1];
    const f = t1 === t0 ? 0 : Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    lut[i] = rgba(Math.round(r0 + (r1 - r0) * f), Math.round(g0 + (g1 - g0) * f), Math.round(b0 + (b1 - b0) * f), alpha);
  }
  return lut;
}

/**
 * Add or update a raster layer from a rendered canvas, clipped to water (js/watermask.js) so
 * coarse grid squares don't spill over land. Pass { clip: false } as the last argument to
 * show it as a plain image instead.
 */
export function showCanvas(map, id, rendered, beforeId, paint = {}, opts = {}) {
  if (opts.clip !== false) { showClipped(map, id, rendered, beforeId, paint); return; }
  const url = rendered.canvas.toDataURL('image/png');
  const src = map.getSource(id);
  if (src) {
    src.updateImage({ url, coordinates: rendered.coordinates });
  } else {
    map.addSource(id, { type: 'image', url, coordinates: rendered.coordinates });
    map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0, 'raster-resampling': 'nearest', ...paint } },
      beforeId && map.getLayer(beforeId) ? beforeId : undefined);
  }
}

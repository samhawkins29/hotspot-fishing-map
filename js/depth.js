// Tap-to-read depth from the prebuilt grid (data/depth.bin + data/depth.json; west of Florida data/west/, js/west.js).

import { readTwice } from './raster.js';
import { joinWest, onWest } from './west.js';

let grid = null;     // Florida: scores, ledge and route read this one
let wide = null;     // the same, with the west in front of it once that is loaded: what taps and the Bottom depth layer read
let loading = null, wideLoading = null;

/** Load once; later callers share the same promise. */
export function loadDepthGrid(base = 'data/') {
  if (!loading) loading = fetchGrid(base).catch((e) => { loading = null; throw e; });
  return loading;
}

/** Florida and the west in one grid. Florida alone when the western file can't be had. */
export function loadWideGrid(base = 'data/') {
  wideLoading ||= Promise.all([loadDepthGrid(base), readGrid(`${base}west/`)]).then(([f, w]) => (wide = joinWest(f, w, ['values'])))
    .catch(() => { wideLoading = null; return loadDepthGrid(base); });
  return wideLoading;
}
onWest(() => loadWideGrid());

async function fetchGrid(base) {
  grid = await readGrid(base);
  wide ||= grid;
  return grid;
}

async function readGrid(base) {
  const [hdr, buf] = await Promise.all([readTwice(base + 'depth.json', (r) => r.json()), readTwice(base + 'depth.bin', (r) => r.arrayBuffer())]);
  const view = new DataView(buf);
  const n = hdr.width * hdr.height;
  const values = new Uint16Array(n);
  for (let i = 0; i < n; i++) values[i] = view.getUint16(i * 2, true);
  return { ...hdr, values };
}

/** The loaded grid of Florida ({ width, height, north, south, west, east, values }) or null. */
export function getDepthGrid() { return grid; }

export function depthInfo() {
  return grid ? { source: grid.source } : null;
}

/**
 * Depth in feet at lon/lat, bilinear between grid cells.
 * Returns null on land, outside the grid, or before the grid has loaded.
 */
export function depthAt(lon, lat) {
  if (!wide) return null;
  const { west, east, north, south, width, height, values } = wide;
  if (lon < west || lon > east || lat < south || lat > north) return null;
  const fx = (lon - west) / (east - west) * (width - 1);
  const fy = (north - lat) / (north - south) * (height - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, width - 1), y1 = Math.min(y0 + 1, height - 1);
  const v = (x, y) => values[y * width + x];
  const q = [v(x0, y0), v(x1, y0), v(x0, y1), v(x1, y1)];
  if (q.some((d) => d === 0)) {
    // near the coastline: use the nearest cell rather than blending with land
    const d = v(Math.round(fx), Math.round(fy));
    return d === 0 ? null : d;
  }
  const tx = fx - x0, ty = fy - y0;
  const top = q[0] * (1 - tx) + q[1] * tx;
  const bot = q[2] * (1 - tx) + q[3] * tx;
  return Math.round(top * (1 - ty) + bot * ty);
}

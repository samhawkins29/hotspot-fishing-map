// Tap-to-read depth from the prebuilt grid (data/depth.bin + data/depth.json).

let grid = null;
let loading = null;

/** Load once; later callers share the same promise. */
export function loadDepthGrid(base = 'data/') {
  if (!loading) loading = fetchGrid(base).catch((e) => { loading = null; throw e; });
  return loading;
}

async function fetchGrid(base) {
  const [hdrRes, binRes] = await Promise.all([fetch(base + 'depth.json'), fetch(base + 'depth.bin')]);
  if (!hdrRes.ok || !binRes.ok) throw new Error('depth grid not available');
  const hdr = await hdrRes.json();
  const buf = await binRes.arrayBuffer();
  const view = new DataView(buf);
  const n = hdr.width * hdr.height;
  const values = new Uint16Array(n);
  for (let i = 0; i < n; i++) values[i] = view.getUint16(i * 2, true);
  grid = { ...hdr, values };
  return grid;
}

/** The loaded grid ({ width, height, north, south, west, east, values }) or null. */
export function getDepthGrid() { return grid; }

export function depthInfo() {
  return grid ? { source: grid.source } : null;
}

/**
 * Depth in feet at lon/lat, bilinear between grid cells.
 * Returns null on land, outside the grid, or before the grid has loaded.
 */
export function depthAt(lon, lat) {
  if (!grid) return null;
  const { west, east, north, south, width, height, values } = grid;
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

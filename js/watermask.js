// Water outline: clips the map's color layers (water temp, chlorophyll, sargassum, hot spots,
// cobia band, and the Bottom depth layer's tiles through clipTile) to real water, so their coarse grid squares don't spill over land
// along rivers, the ICW and the lagoons.
//
// How: each color layer is still drawn into a full-size canvas by raster.js renderMercator.
// Here, for the current view (plus a margin so panning doesn't show bare edges), that canvas
// is drawn into a screen-sized canvas through the water outline: first the outline (white =
// water) and then the layer with 'source-in', so only pixels over water survive. The result is
// a MapLibre canvas source, redrawn when the map stops moving.
//
// Outline data: data/water/index.json, z_<tx>_<ty>.png (1 degree, ~50 m) and coarse.png,
// built by tools/build_water_mask.py from NOAA ENC chart land and water areas. Rows are evenly
// spaced in Web Mercator, so a plain drawImage lines them up with the map. The same files for the Gulf
// west of Florida are in data/west/water/ (js/west.js).
import { WEST_LINE, onWest, westOn } from './west.js';

const FINE_ZOOM = 9.7;    // use the ~50 m tiles from this zoom in, coarse.png further out
const PAD = 0.3;          // extra view drawn on each side, as a share of the view size
const MAX_PX = 4096;
const MAX_TILE_CACHE = 12;

const RAD = Math.PI / 180;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * RAD) / 2));
const invMercY = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD;

let map = null;
const newSet = (base) => ({ base, index: null, loading: null, failed: false, coarse: null }); // coarse: { img, ready }
const FL = newSet('data/water/'), WE = newSet('data/west/water/');
const layers = new Map(); // id -> { src: {canvas, coordinates}, beforeId, paint, out, added }
const tiles = new Map();  // file -> { img, ready, used }
let scheduled = false;

function loadImage(url, onload) {
  const img = new Image();
  const rec = { img, ready: false, used: performance.now() };
  img.onload = () => { rec.ready = true; onload(); };
  img.onerror = () => { rec.error = true; };
  img.src = url;
  return rec;
}

function loadIndex(set) {
  if (!set.loading) {
    set.loading = fetch(set.base + 'index.json')
      .then((r) => { if (!r.ok) throw new Error('water outline ' + r.status); return r.json(); })
      .then((j) => { set.index = j; schedule(); })
      .catch((e) => { set.failed = true; console.warn('Water outline not available; color layers are not clipped.', e); schedule(); });
  }
  return set.loading;
}

function getTile(f) {
  let t = tiles.get(f);
  if (!t) {
    t = loadImage(f, schedule);
    tiles.set(f, t);
    if (tiles.size > MAX_TILE_CACHE) {
      // drop the least recently used tile
      let oldest = null;
      for (const [k, v] of tiles) if (k !== f && (!oldest || v.used < oldest[1].used)) oldest = [k, v];
      if (oldest) tiles.delete(oldest[0]);
    }
  }
  t.used = performance.now();
  return t;
}

function schedule() {
  if (scheduled || !map) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; for (const id of [...layers.keys()]) redraw(id); });
}

/** Area to draw: the view plus a margin, clipped to the layer's own image. */
function drawArea(src) {
  const b = map.getBounds();
  const [[w0, n0], , [e0, s0]] = src.coordinates;
  const yN = mercY(b.getNorth()), yS = mercY(b.getSouth());
  const dx = (b.getEast() - b.getWest()) * PAD, dy = (yN - yS) * PAD;
  const w = Math.max(w0, b.getWest() - dx), e = Math.min(e0, b.getEast() + dx);
  const n = Math.min(mercY(n0), yN + dy), s = Math.max(mercY(s0), yS - dy);
  if (!(e > w) || !(n > s)) return null;
  const c = map.getCanvas();
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  // pixels per degree / per mercator unit of the screen at this zoom
  const pxPerLon = (c.clientWidth || 1024) / (b.getEast() - b.getWest()) * scale;
  let W = Math.round((e - w) * pxPerLon);
  let H = Math.round((n - s) / RAD * pxPerLon);
  const k = Math.min(1, MAX_PX / Math.max(W, H, 1));
  W = Math.max(1, Math.round(W * k)); H = Math.max(1, Math.round(H * k));
  return { w, e, n, s, W, H };
}

function drawMask(ctx, a) {
  const { w, e, n, s, W, H } = a;
  const kx = W / (e - w), ky = H / (n - s);
  const X = (lon) => (lon - w) * kx;
  const Y = (lat) => (n - mercY(lat)) * ky;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#fff';
  // outside the outline's area there is no land data: leave it open
  ctx.fillRect(0, 0, W, H);
  let complete = true;
  for (const set of w < WEST_LINE && westOn() ? [FL, WE] : [FL]) {
    if (!set.index) { if (!set.failed) { loadIndex(set); complete = false; } continue; }
    const { index } = set, [bw, bs, be, bn] = index.bbox;
    const x0 = Math.round(X(bw)), x1 = Math.round(X(be));
    ctx.clearRect(x0, Math.floor(Y(bn)), x1 - x0, Math.ceil(Y(bs) - Y(bn)));
    if (map.getZoom() >= FINE_ZOOM) {
      for (const t of index.tiles) {
        const [tw, ts, te, tn] = t.bbox;
        if (te <= w || tw >= e || tn <= invMercY(s) || ts >= invMercY(n)) continue;
        const x0 = X(tw), y0 = Y(tn), x1 = X(te), y1 = Y(ts);
        if (t.f) {
          const rec = getTile(set.base + t.f);
          if (rec.ready) ctx.drawImage(rec.img, x0, y0, x1 - x0, y1 - y0);
          else if (!rec.error) complete = false;
          else ctx.fillRect(x0, y0, x1 - x0, y1 - y0); // missing tile: don't hide the layer
        } else if (t.water >= 0.5) {
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    } else {
      const coarse = set.coarse ||= loadImage(set.base + index.coarse.f, schedule);
      if (coarse.ready) ctx.drawImage(coarse.img, X(bw), Y(bn), X(be) - X(bw), Y(bs) - Y(bn));
      else if (coarse.error) ctx.fillRect(X(bw), Y(bn), X(be) - X(bw), Y(bs) - Y(bn));
      else complete = false;
    }
  }
  return complete;
}

function redraw(id) {
  const L = layers.get(id);
  if (!L || !map) return;
  if (L.added && !map.getSource(id)) { layers.delete(id); return; } // removed by its owner
  if (!FL.index && !FL.failed) { loadIndex(FL); return; }
  if (L.drawn && !visible(id)) { L.stale = true; return; } // redraw when shown again
  L.stale = false;
  const out = L.out;
  if (FL.failed) { // no outline: show the layer as it is
    out.width = L.src.canvas.width; out.height = L.src.canvas.height;
    const c = out.getContext('2d');
    c.clearRect(0, 0, out.width, out.height);
    c.drawImage(L.src.canvas, 0, 0);
    upload(id, L.src.coordinates);
    return;
  }
  const a = drawArea(L.src);
  if (!a) return;
  if (out.width !== a.W || out.height !== a.H) { out.width = a.W; out.height = a.H; }
  const ctx = out.getContext('2d');
  ctx.clearRect(0, 0, a.W, a.H);
  const complete = drawMask(ctx, a);
  if (!complete && !L.drawn) return; // wait for the outline before the first draw
  // the layer image, through the outline
  const [[w0, n0], , [e0, s0]] = L.src.coordinates;
  const kx = a.W / (a.e - a.w), ky = a.H / (a.n - a.s);
  ctx.globalCompositeOperation = 'source-in';
  ctx.imageSmoothingEnabled = L.paint['raster-resampling'] === 'linear';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(L.src.canvas, (w0 - a.w) * kx, (a.n - mercY(n0)) * ky, (e0 - w0) * kx, (mercY(n0) - mercY(s0)) * ky);
  ctx.globalCompositeOperation = 'source-over';
  L.drawn = true;
  upload(id, [[a.w, invMercY(a.n)], [a.e, invMercY(a.n)], [a.e, invMercY(a.s)], [a.w, invMercY(a.s)]]);
}

// A redrawn canvas reaches the GPU while its canvas source is "playing". Play it until one
// frame has drawn it, then pause, so the map doesn't keep repainting. Hidden layers wait
// until they are shown again.
const pending = new Set();
// MapLibre canvas sources report type 'image'; tell them apart by their canvas getter
const isCanvasSource = (src) => !!src && typeof src.getCanvas === 'function';
const visible = (id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none';

function upload(id, coordinates) {
  const src = map.getSource(id);
  if (!isCanvasSource(src)) return;
  src.setCoordinates(coordinates);
  pending.add(id);
  kick();
}

function kick() {
  for (const id of pending) {
    const src = map.getSource(id);
    if (!isCanvasSource(src)) { pending.delete(id); continue; }
    if (visible(id)) src.play();
    else if (src._playing) src.pause();
  }
}

function afterRender() {
  for (const id of pending) {
    const src = map.getSource(id);
    if (!isCanvasSource(src)) { pending.delete(id); continue; }
    if (visible(id) && src.texture && Object.keys(src.tiles || {}).length) { src.pause(); pending.delete(id); }
  }
}

/**
 * Clip one square map tile (drawn on ctx, size px, web mercator) to water, for layers drawn as map tiles.
 * Where the outline can't load, the tile is left as it is.
 */
export async function clipTile(ctx, size, z, west, south, east, north) {
  const sets = [west < WEST_LINE && WE, east > WEST_LINE && FL].filter(Boolean);
  await Promise.all(sets.map(loadIndex));
  if (sets.some((set) => !set.index)) return;
  const yN = mercY(north), yS = mercY(south);
  const cut = document.createElement('canvas');
  cut.width = cut.height = size;
  const c = cut.getContext('2d');
  const X = (lon) => (lon - west) / (east - west) * size, Y = (lat) => (yN - mercY(lat)) / (yN - yS) * size;
  const put = async (rec, [w, s, e, n]) => {
    try { await rec.img.decode(); c.drawImage(rec.img, X(w), Y(n), X(e) - X(w), Y(s) - Y(n)); } catch { c.fillRect(X(w), Y(n), X(e) - X(w), Y(s) - Y(n)); }
  };
  for (const set of sets) {
    const { index } = set;
    if (z >= FINE_ZOOM - 1) { // 256 px tiles are drawn at half size, so tile zoom 9 is on screen from about zoom 8.5
      for (const t of index.tiles) {
        const [w, s, e, n] = t.bbox;
        if (e <= west || w >= east || n <= south || s >= north) continue;
        if (t.f) await put(getTile(set.base + t.f), t.bbox);
        else if (t.water >= 0.5) c.fillRect(X(w), Y(n), X(e) - X(w), Y(s) - Y(n));
      }
    } else {
      set.coarse ||= loadImage(set.base + index.coarse.f, schedule);
      await put(set.coarse, index.bbox);
    }
  }
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(cut, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

/** Start clipping. Call once after the map is created. */
export function initWaterMask(m) {
  if (map) return;
  map = m;
  loadIndex(FL);
  onWest(() => loadIndex(WE));
  map.on('moveend', schedule);
  map.on('resize', schedule);
  map.on('render', () => { if (pending.size) afterRender(); });
  map.on('styledata', () => {
    if (pending.size) kick();
    for (const [id, L] of layers) if (L.stale && visible(id)) { schedule(); break; }
  });
}

/**
 * Show a rendered layer image ({ canvas, coordinates } from renderMercator) clipped to water.
 * If the outline can't load, the layer is shown unclipped.
 */
export function showClipped(m, id, rendered, beforeId, paint) {
  if (!map) initWaterMask(m);
  const old = layers.get(id);
  let src = m.getSource(id);
  let out = old?.out;
  if (!isCanvasSource(src) || src.canvas !== out) {
    // add the layer right away (empty until the first clipped draw), so the owner can set its
    // visibility and opacity straight after this call, as with a plain image layer
    let layout;
    if (m.getLayer(id)) { layout = { visibility: m.getLayoutProperty(id, 'visibility') || 'visible' }; m.removeLayer(id); }
    if (src) m.removeSource(id);
    out = document.createElement('canvas');
    out.width = 1; out.height = 1;
    m.addSource(id, { type: 'canvas', canvas: out, coordinates: rendered.coordinates, animate: false });
    m.addLayer({ id, type: 'raster', source: id, layout: layout || {},
      paint: { 'raster-fade-duration': 0, ...paint, 'raster-resampling': 'linear' } },
    beforeId && m.getLayer(beforeId) ? beforeId : undefined);
  }
  layers.set(id, { src: rendered, beforeId, paint: { ...paint }, out, added: true, drawn: !!old?.drawn && old.out === out });
  redraw(id);
}

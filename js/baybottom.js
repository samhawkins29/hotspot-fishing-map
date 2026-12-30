// Grass, oysters and marsh: what is on the bottom of the bays, Florida to Texas (docs/GULF-BAYS.md). One switch in the Layers
// list, off until wanted, and a few lines on the card of a tapped spot. It draws the same 200 m tiles the inshore hot spots are
// scored on: data/inshore/ (Florida and Alabama) and data/west/inshore/ (west of 88.5 W, read once somebody looks there).
//
// const bay = initBayBottom(map, { beforeLayerId, getLayer })   getLayer() -> { on, opacity }
//   bay.update()           draw again (the switch moved)
//   bay.tapHTML(lon, lat)  { near, maps } for the card, null where there is no mapped bay water
import { renderMercator, showCanvas } from './raster.js';
import { WEST_LINE, onWest } from './west.js';

export const BAY_COLORS = { grass: '#1f9d55', oyster: '#c2188b', marsh: '#a98b2d', edge: '#123f8f' };
export const BAY_KEY = [{ label: 'Grass bed', color: BAY_COLORS.grass }, { label: 'Oyster reef', color: BAY_COLORS.oyster },
  { label: 'Marsh edge', color: BAY_COLORS.marsh }, { label: 'Drop-off', color: BAY_COLORS.edge }];
export const BAY_MIN_ZOOM = 8.5;
const LAYER_ID = 'bay-bottom';
const SCORED_EAST_OF = -87.65; // the Panhandle's box in data/hotspot-rules.json starts here, inside Alabama
const MAX_TILES = 16;   // in view, as in js/inshore.js: more than that and the map asks for a closer look
const KEEP = 20;        // tiles held in memory
const NEAR_M = 800;     // how far a tap looks around
const MARSH_M = 220;    // the marsh is in the next square
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** One tile: { N, x, y (columns and rows in the tile), planes, find(x, y) }. Written by tools/build_inshore.py. */
export function readTile(buf, channels, size) {
  const dv = new DataView(buf), R = dv.getUint32(0, true), N = dv.getUint32(4, true);
  const x = new Uint16Array(N), y = new Uint16Array(N), at = new Int32Array(size * size).fill(-1);
  for (let r = 0, k = 0; r < R; r++) {
    const o = 8 + r * 6, row = dv.getUint16(o, true), c0 = dv.getUint16(o + 2, true), n = dv.getUint16(o + 4, true);
    for (let j = 0; j < n; j++, k++) { x[k] = c0 + j; y[k] = row; at[row * size + c0 + j] = k; }
  }
  const planes = Object.fromEntries(channels.map((c, i) => [c, new Uint8Array(buf, 8 + R * 6 + i * N, N)]));
  return { N, x, y, planes, find: (cx, cy) => (cx < 0 || cy < 0 || cx >= size || cy >= size ? -1 : at[cy * size + cx]) };
}

/** What a square is drawn as: the thing that holds the most fish wins. '' = plain water. */
export function lookOf(p, i) {
  if (p.oyster[i] === 0) return 'oyster';
  if (p.grass[i]) return 'grass';
  if (p.channel_edge[i] === 0) return 'edge';
  return p.marsh_edge[i] * 20 <= MARSH_M ? 'marsh' : '';
}

const yards = (m) => (m < 200 ? 'right here or within 200 yards' : `about ${Math.round(m * 1.0936 / 100) * 100} yards away`);
const THINGS = [['oyster', 'Oyster reef'], ['channel_edge', 'Drop-off'], ['marsh_edge', 'Marsh edge'], ['docks', 'Dock or pilings'], ['bridges', 'Bridge'], ['hard_structure', 'Rocks, jetty or seawall']];
/** [what, how far] for a square, nearest first. At most four. */
export function whatIsNear(p, i, units) {
  const out = [];
  if (p.grass[i]) out.push([p.grass[i] === 2 ? 'Thick grass bed' : 'Patchy grass bed', 'right here', 0]);
  else if (p.seagrass[i] < 254 && p.seagrass[i] * units.seagrass <= NEAR_M) out.push(['Grass bed', yards(p.seagrass[i] * units.seagrass), p.seagrass[i] * units.seagrass]);
  for (const [k, name] of THINGS) {
    const m = p[k][i] >= 254 ? Infinity : p[k][i] * units[k];
    if (m <= NEAR_M) out.push([name, yards(m), m]);
  }
  return out.sort((a, b) => a[2] - b[2]).slice(0, 4);
}

export function initBayBottom(map, { beforeLayerId, getLayer }) {
  const sets = [];             // { dir, index } as they are read
  const tiles = new Map();     // file -> Promise of a tile, the last used at the end
  const reading = {};
  let seq = 0, timer = null;
  const read = (dir) => (reading[dir] ??= fetch(`${dir}index.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((index) => { sets.push({ dir, index }); }).catch((e) => { delete reading[dir]; throw e; }));
  let west = false;
  onWest(() => { west = true; schedule(); });
  const ready = (lon) => Promise.allSettled([lon > WEST_LINE - 1 ? read('data/inshore/') : null, west && lon < WEST_LINE + 10 ? read('data/west/inshore/') : null]);

  function tile(set, t) {
    const key = set.dir + t.f;
    let p = tiles.get(key);
    if (!p) p = fetch(key).then((r) => { if (!r.ok) throw new Error(`${key}: ${r.status}`); return r.arrayBuffer(); })
      .then((b) => readTile(b, set.index.channels, set.index.grid.tile)).catch((e) => { tiles.delete(key); throw e; });
    tiles.delete(key); tiles.set(key, p);
    while (tiles.size > KEEP) tiles.delete(tiles.keys().next().value);
    return p;
  }
  const inView = (w, s, e, n) => sets.flatMap((set) => set.index.tiles.filter((t) => t.bbox[0] < e && t.bbox[2] > w && t.bbox[1] < n && t.bbox[3] > s).map((t) => ({ set, t })));
  const hide = () => { if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', 'none'); };

  async function update() {
    const my = ++seq, l = getLayer();
    if (!l.on || map.getZoom() < BAY_MIN_ZOOM) { hide(); return; }
    const b = map.getBounds(), w = b.getWest(), e = b.getEast(), s = b.getSouth(), n = b.getNorth();
    await Promise.all([ready(w), ready(e)]);
    if (my !== seq) return;
    const list = inView(w, s, e, n);
    if (!list.length || list.length > MAX_TILES) { hide(); return; }
    const got = (await Promise.allSettled(list.map(({ set, t }) => tile(set, t).then((d) => ({ set, t, d }))))).filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (my !== seq || !l.on) return;
    if (!got.length) { hide(); return; }
    // both grids have the same squares, so one picture holds the two sides of 88.5 W
    const { step, north } = got[0].set.index.grid, W0 = got[0].set.index.grid.west;
    const x0 = Math.floor((w - W0) / step), x1 = Math.ceil((e - W0) / step), y0 = Math.floor((north - n) / step), y1 = Math.ceil((north - s) / step);
    const W = x1 - x0 + 1, H = y1 - y0 + 1;
    if (W * H > 6e6) { hide(); return; }
    const look = new Uint8Array(W * H), names = ['', ...Object.keys(BAY_COLORS)];
    for (const { set, t, d } of got) {
      const G = set.index.grid, ox = Math.round((G.west - W0) / step) + t.tx * G.tile - x0, oy = t.ty * G.tile - y0;
      for (let i = 0; i < d.N; i++) {
        const x = ox + d.x[i], y = oy + d.y[i];
        if (x >= 0 && y >= 0 && x < W && y < H) look[y * W + x] = names.indexOf(lookOf(d.planes, i));
      }
    }
    const color = names.map((k) => { if (!k) return 0; const h = parseInt(BAY_COLORS[k].slice(1), 16); return (((k === 'marsh' ? 150 : 215) << 24) | ((h & 255) << 16) | (h & 0xff00) | (h >> 16)) >>> 0; });
    const at = (x) => W0 + (x + 0.5) * step, lat = (y) => north - (y + 0.5) * step;
    showCanvas(map, LAYER_ID, renderMercator({ west: at(x0), east: at(x1), north: lat(y0), south: lat(y1), width: W, height: H }, (k) => color[look[k]]),
      beforeLayerId, { 'raster-opacity': l.opacity });
    map.setPaintProperty(LAYER_ID, 'raster-opacity', l.opacity);
    map.setLayoutProperty(LAYER_ID, 'visibility', 'visible');
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(() => update().catch((e) => console.warn('bay bottom', e)), 120); }
  map.on('moveend', schedule);

  /** { near, maps }: the lines in view, and who made the maps for under More about this spot. null: nothing to say. Shown while the layer is on, and always in the four states, where no bay fish has a score yet. */
  async function tapHTML(lon, lat) {
    if (!getLayer().on && lon > -87.4) return null; // Florida's cards already name the grass and docks of a picked fish
    await ready(lon);
    const [hit] = inView(lon - 1e-7, lat - 1e-7, lon + 1e-7, lat + 1e-7);
    if (!hit) return null;
    const G = hit.set.index.grid, d = await tile(hit.set, hit.t);
    const i = d.find(Math.floor((lon - G.west) / G.step) - hit.t.tx * G.tile, Math.floor((G.north - lat) / G.step) - hit.t.ty * G.tile);
    if (i < 0) return null;
    const place = (hit.set.index.places || []).find(({ bbox: [w, s, e, n] }) => lon >= w && lon < e && lat >= s && lat < n);
    const near = whatIsNear(d.planes, i, hit.set.index.dist_unit_m);
    if (!near.length && !place) return null;
    // how old the maps are stays in view: a reef from 1995 may be gone
    const age = place?.old || (place?.years ? `Grass and oyster maps are from ${place.years}.` : '');
    const scored = !place || lon >= SCORED_EAST_OF;
    return {
      near: `<h3>In this bay</h3>${near.length ? `<ul>${near.map(([a, how]) => `<li><strong>${a}</strong> ${how}</li>`).join('')}</ul>` : '<p class="small">No mapped grass, oysters, marsh edge, docks or drop-off within half a mile.</p>'}`
        + (age || !scored ? `<p class="small muted">${esc(age)}${scored ? '' : ' No scores for bay fish here yet.'}</p>` : ''),
      maps: `<p class="small muted">Bay maps: ${esc(place?.maps || 'FWC-FWRI and NOAA charts')}.${scored ? '' : ' Scores come once they are tested on real catches there.'}</p>`,
    };
  }
  return { update: schedule, tapHTML, tiles: () => tiles.size };
}

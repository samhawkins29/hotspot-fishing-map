// The NOAA chart picture: which size to ask for, and what to do when a piece doesn't come.
//
// The numbers and symbols are part of the picture, so they only have the right size when the picture was made for
// the zoom on screen. When a piece is missing, MapLibre stretches one from a wider zoom over the hole, which makes
// the depths huge and blurry (2.7 times too big one zoom out, 5 times two zooms out), and never asks again. So:
// 1. Sharp screens (phones, the tablet) ask for the same picture with twice the pixels. DPI=192 makes NOAA draw the
//    text and lines twice as large in it, so they keep their size on screen. Without DPI the text comes out half size.
// 2. A piece that didn't come is asked for again, with more patience, until it is there or off the screen.
// See docs/OFFLINE.md ("Chart pictures").

const WMS =
  'https://gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/exts/MaritimeChartService/WMSServer' +
  '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/png&TRANSPARENT=false&STYLES=' +
  '&LAYERS=0,1,2,3,4,5,6,7&CRS=EPSG:3857';
// sw.js smallChart() turns the sharp address into the plain one, to use areas saved before Dec 24: keep them alike
export const CHART_PLAIN = `${WMS}&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}`;
export const CHART_SHARP = `${WMS}&WIDTH=512&HEIGHT=512&DPI=192&BBOX={bbox-epsg-3857}`;
export const isSharp = () => (globalThis.devicePixelRatio || 1) >= 1.5;
export const chartTemplate = () => (isSharp() ? CHART_SHARP : CHART_PLAIN);

const PARALLEL = 4;             // be easy on NOAA's server, it is slow when this is needed
const WAIT_MS = 60000;          // it has taken 13 to 40 s a piece on a bad day
const PAUSES_S = [1, 5, 15, 30, 60, 120]; // before try 1, 2, 3...; the last one repeats

/**
 * Keep asking for chart pieces that failed. tileURL(template, {x, y, z}) gives a piece's address.
 * The piece is fetched first and only then handed to the map, so the stretched one stays up until the right one is ready.
 */
export function initChartRetry(map, tileURL, source = 'chart') {
  const missing = new Map(); // 'z/x/y' -> { tile, id, tries, at, busy }
  let timer = 0;
  // still a hole on screen? MapLibre drops pieces that leave the screen, and asks again itself if they come back
  const wanted = (m) => m.tile.state === 'errored' && m.tile.uses > 0;
  const shown = () => map.getLayer(source) && map.getLayoutProperty(source, 'visibility') !== 'none';

  function plan() {
    clearTimeout(timer);
    for (const [k, m] of missing) if (!m.busy && !wanted(m)) missing.delete(k);
    if (navigator.onLine === false || document.hidden || !shown()) return; // the listeners below start it again
    const waiting = [...missing.values()].filter((m) => !m.busy);
    let free = PARALLEL - (missing.size - waiting.length);
    waiting.sort((a, b) => a.at - b.at);
    for (const m of waiting) if (free > 0 && m.at <= Date.now()) { free--; ask(m); }
    const next = waiting.find((m) => !m.busy);
    if (next && free > 0) timer = setTimeout(plan, Math.max(200, next.at - Date.now()));
  }

  async function ask(m) {
    m.busy = true;
    try {
      // cache: 'reload' tells sw.js this one may take its time (chartTile); it saves the piece for the map to pick up
      const url = tileURL(map.getSource(source).tiles[0], m.id);
      const res = await fetch(url, { cache: 'reload', signal: AbortSignal.timeout?.(WAIT_MS) });
      if (!res.ok || !(res.headers.get('Content-Type') || '').startsWith('image/')) throw new Error('not a picture');
      await res.blob();
      if (wanted(m)) map.refreshTiles(source, [m.id]);
      missing.delete(`${m.id.z}/${m.id.x}/${m.id.y}`);
    } catch {
      m.tries++;
      m.at = Date.now() + 1000 * PAUSES_S[Math.min(m.tries, PAUSES_S.length - 1)];
    }
    m.busy = false;
    plan();
  }

  map.on('error', (e) => {
    const c = e.sourceId === source && e.tile?.tileID?.canonical;
    if (!c) return;
    const key = `${c.z}/${c.x}/${c.y}`, old = missing.get(key);
    if (old) old.tile = e.tile; // same piece asked for again: keep its place in line
    else missing.set(key, { tile: e.tile, id: { x: c.x, y: c.y, z: c.z }, tries: 0, at: Date.now() + 1000 * PAUSES_S[0], busy: false });
    plan();
  });
  const again = () => { for (const m of missing.values()) m.at = Math.min(m.at, Date.now()); plan(); };
  window.addEventListener('online', again);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
  map.on('moveend', plan);
  return { missing: () => missing.size };
}

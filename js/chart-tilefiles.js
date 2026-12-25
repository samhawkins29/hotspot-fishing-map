// Where the sharp chart's tiles come from: data/chart/, built from NOAA's chart data by tools/chart/build_chart.py.
//
// Neighbouring tiles are packed in one file (format: pack() in build_chart.py), so one download covers the next few zooms
// too, and a saved file works with no signal. The names carry a hash of what is inside: a saved file is never out of date,
// sw.js can hand it out without asking the network, and a chart update only downloads the places that changed.

const DIR = 'data/chart/';
const WIDE = 8, SPLIT = 11, APART = 5; // same numbers as in build_chart.py
export const CHART_MAXZOOM = 13;
const KEEP_OPEN = 60; // files kept in memory

let index = null, zones = null, latest = null, asking = null;
const open = new Map(); // file name -> promise of { head, at, buf }

const abs = (f) => new URL(DIR + f, document.baseURI).href;
async function get(f, signal) {
  const res = await fetch(abs(f), { signal });
  if (!res.ok) throw new Error(`${f}: ${res.status}`);
  return res;
}
async function gunzip(bytes) {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** The list of files: { made, newest, zones: [file, bytes], files: { '8-70-104': [hash, bytes, 1 = close-ups inside] } }. */
export function chartIndex() {
  index ||= get('index.json').then((r) => r.json()).then((i) => (latest = i)).catch((e) => { index = null; throw e; });
  return index;
}
export const latestIndex = () => latest;
/** The chart is rebuilt weekly and the old files go: an app left open needs the new list. Asks at most once a minute. */
export function refreshIndex() {
  asking ||= get('index.json').then((r) => r.json()).then((i) => {
    if (JSON.stringify(i) !== JSON.stringify(latest)) { latest = i; index = Promise.resolve(i); zones = null; }
  }).catch(() => {}).finally(() => setTimeout(() => { asking = null; }, 60000));
  return asking;
}

/** Name (without hash) of the file that holds tile z/x/y, or null when there is no chart there. */
export function fileFor(files, z, x, y) {
  if (z < APART) return '0-0-0';
  if (z < WIDE) { const d = z - APART; const n = `${APART}-${x >> d}-${y >> d}`; return files[n] ? n : null; }
  const d = z - WIDE, wide = `${WIDE}-${x >> d}-${y >> d}`;
  if (!files[wide]) return null;
  if (z < SPLIT || files[wide][2]) return wide;
  const n = `${SPLIT}-${x >> (z - SPLIT)}-${y >> (z - SPLIT)}`;
  return files[n] ? n : null;
}
export const fileName = (files, n) => `${n}.${files[n][0]}.bin`;

/** Every file needed for bbox [west, south, east, north], all zooms: [{ url, bytes }]. */
export function filesFor(idx, [w, s, e, n]) {
  const X = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
  const Y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
  const names = new Set(['0-0-0']);
  for (const z of [APART, WIDE, SPLIT]) {
    for (let x = X(w, z); x <= X(e, z); x++) for (let y = Y(n, z); y <= Y(s, z); y++) { const f = fileFor(idx.files, z, x, y); if (f) names.add(f); }
  }
  return [{ url: abs(idx.zones[0]), bytes: idx.zones[1] },
    ...[...names].map((f) => ({ url: abs(fileName(idx.files, f)), bytes: idx.files[f][1] }))];
}

function openFile(name) {
  let p = open.get(name);
  if (p) { open.delete(name); open.set(name, p); return p; } // most recently used last
  p = (async () => {
    const res = await get(name), buf = await res.arrayBuffer();
    const len = new DataView(buf).getUint32(0, true);
    return { buf, older: res.headers.has('X-Older-Chart'), at: 4 + len, head: JSON.parse(new TextDecoder().decode(await gunzip(buf.slice(4, 4 + len)))) };
  })();
  open.set(name, p);
  p.catch(() => open.delete(name)); // ask again next time
  while (open.size > KEEP_OPEN) open.delete(open.keys().next().value);
  return p;
}

async function tile({ url }) {
  const at = url.split('/').slice(-3).map(Number);
  try { return await readTile(...at); } catch (e) {
    const was = latest;
    await refreshIndex();
    if (latest === was) throw e;
    return readTile(...at);
  }
}
/** Is this piece to be had now? Fails if not. What it reads stays in memory, so the map gets it at once after this. */
export const tryTile = ({ z, x, y }) => tile({ url: `${z}/${x}/${y}` });
async function readTile(z, x, y) {
  const { files } = await chartIndex();
  const n = fileFor(files, z, x, y);
  const empty = { data: new ArrayBuffer(0) };
  if (!n) return empty;
  const id = `${z}/${x}/${y}`;
  let f = await openFile(fileName(files, n)).catch((e) => { if (z < SPLIT) throw e; return null; });
  if (z >= SPLIT && !f?.head[id] && (!f || f.older)) {
    // Only the piece from before a chart update is saved, and close-ups may have moved between the wide file and their own
    // since. Look in the other one (sw.js finds it by its place). In neither: an error, so the map keeps the wider zoom
    // on screen. An empty tile would look like open water.
    const d = z - (n.startsWith('8-') ? SPLIT : WIDE), other = `${z - d}-${x >> d}-${y >> d}`;
    f = await openFile(`${other}.00000000.bin`).catch(() => null);
    if (!f?.head[id]) throw new Error(`${id}: only an older chart is saved, without this piece`);
  }
  const at = f.head[id];
  if (!at) return empty;
  return { data: await gunzip(f.buf.slice(f.at + at[0], f.at + at[0] + at[1])) };
}

let added = false;
/** The MapLibre source. */
export function chartSource(maplibregl) {
  if (!added) { maplibregl.addProtocol('seachart', tile); added = true; }
  return { type: 'vector', tiles: ['seachart://{z}/{x}/{y}'], minzoom: 0, maxzoom: CHART_MAXZOOM, attribution: 'Chart data: NOAA Office of Coast Survey' };
}

/** What NOAA says about zone number id (kept out of the tiles: the notes are long and most are never read). */
export async function zoneDetails(id) {
  zones ||= chartIndex().then((i) => get(i.zones[0])).then((r) => r.json()).catch((e) => { zones = null; throw e; });
  return (await zones)[id] || {};
}

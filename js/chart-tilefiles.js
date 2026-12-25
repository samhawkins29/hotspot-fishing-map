// Where the sharp chart's tiles come from: data/chart/, built from NOAA's chart data by tools/chart/build_chart.py.
//
// Neighbouring tiles are packed in one file (format: pack() in build_chart.py), so one download covers the next few zooms
// too, and a saved file works with no signal. The names carry a hash of what is inside: a saved file is never out of date,
// sw.js can hand it out without asking the network, and a chart update only downloads the places that changed.

const DIR = 'data/chart/';
const WIDE = 8, SPLIT = 11, APART = 5; // same numbers as in build_chart.py
export const CHART_MAXZOOM = 13;
const KEEP_OPEN = 60; // files kept in memory

let index = null, zones = null;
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
  index ||= get('index.json').then((r) => r.json()).catch((e) => { index = null; throw e; });
  return index;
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
    const buf = await (await get(name)).arrayBuffer();
    const len = new DataView(buf).getUint32(0, true);
    return { buf, at: 4 + len, head: JSON.parse(new TextDecoder().decode(await gunzip(buf.slice(4, 4 + len)))) };
  })();
  open.set(name, p);
  p.catch(() => open.delete(name)); // ask again next time
  while (open.size > KEEP_OPEN) open.delete(open.keys().next().value);
  return p;
}

async function tile({ url }) {
  const [z, x, y] = url.split('/').slice(-3).map(Number);
  const { files } = await chartIndex();
  const n = fileFor(files, z, x, y);
  const empty = { data: new ArrayBuffer(0) };
  if (!n) return empty;
  const f = await openFile(fileName(files, n));
  const at = f.head[`${z}/${x}/${y}`];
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

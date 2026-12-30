// Where the sharp chart's tiles come from: data/chart/, built from NOAA's chart data by tools/chart/build_chart.py.
//
// Neighbouring tiles are packed in one file (format: pack() in build_chart.py), so one download covers the next few zooms
// too, and a saved file works with no signal. The names carry a hash of what is inside: a saved file is never out of date,
// sw.js can hand it out without asking the network, and a chart update only downloads the places that changed.

const DIR = 'data/chart/';
const WIDE = 8, SPLIT = 11, APART = 5; // same numbers as in build_chart.py
export const CHART_MAXZOOM = 13;
const KEEP_OPEN = 60; // files kept in memory
// A file can be 1.6 MB, and a phone screen needs about a tenth of the big ones it touches. So the tiles on screen are read first, straight
// out of the middle of the file (HTTP Range). Once the map is quiet the whole file is fetched the normal way, and sw.js saves it.
const SMALL = 49152;  // files up to this size come whole at once
const BLOCK = 16384;  // pieces are read in blocks; the list of tiles at the start of a file fits in the first one
const RUN = 8;        // blocks in one request at most
const PIECE_WAIT_MS = 30000;
const QUIET_MS = 1500, AGAIN_MS = 20000, TRIES = 6, LONG_MS = 300000; // after 6 tries every 5 minutes

let index = null, zones = null, latest = null, asking = null;
const open = new Map(); // file name -> promise of { head, at, buf }

const abs = (f) => new URL(DIR + f, document.baseURI).href;
async function get(f, { ms = 180000, priority = 'high', cache } = {}) { // never wait for ever, also on a first visit, before sw.js is there to give up
  const res = await fetch(abs(f), { signal: AbortSignal.timeout?.(ms), priority, ...(cache && { cache }) }); // on screen: before the reefs, depths and rules that load behind it
  if (!res.ok) throw new Error(`${f}: ${res.status}`);
  return res;
}
async function gunzip(bytes) {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** The list of files: { made, newest, zones: [file, bytes], files: { '8-70-104': [hash, bytes, 1 = close-ups inside] } }. */
export function chartIndex() {
  // force-cache: sw.js gives the saved list at once, so a weak signal doesn't hold up a saved chart. js/chart-sharp.js then asks for a newer one
  index ||= get('index.json', { ms: 20000, cache: 'force-cache' }).then((r) => r.json()).then((i) => (latest = i)).catch((e) => { index = null; throw e; });
  return index;
}
export const latestIndex = () => latest;
/** The chart is rebuilt weekly and the old files go: an app left open needs the new list. Asks at most once a minute. */
export function refreshIndex() {
  asking ||= get('index.json', { ms: 20000, cache: 'no-cache', priority: 'low' }).then((r) => r.json()).then((i) => {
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
  return keepOpen(name, wholeFile(name));
}
async function wholeFile(name, priority) {
  const res = await get(name, { priority }), older = res.headers.has('X-Older-Chart'), buf = await res.arrayBuffer();
  try { return await unpack(buf, older); } catch (e) { // not a chart file, such as a wifi login page: don't let it stay saved
    if (globalThis.caches) for (const c of await caches.keys()) if (/^(sharp|area)-/.test(c)) await (await caches.open(c)).delete(abs(name));
    throw e;
  }
}
async function unpack(buf, older) {
  const len = new DataView(buf).getUint32(0, true);
  return { buf, older, at: 4 + len, head: JSON.parse(new TextDecoder().decode(await gunzip(buf.slice(4, 4 + len)))) };
}
function keepOpen(name, p) {
  open.set(name, p);
  p.catch(() => open.delete(name)); // ask again next time
  while (open.size > KEEP_OPEN) open.delete(open.keys().next().value);
  return p;
}

// ---- the tiles on screen first, out of big files that aren't here yet
const parts = new Map(); // file name -> { bytes, blocks: [null, or a promise of the bytes], head }
let wanted = [], round = 0;

/** One request for blocks a to b (b not included). Resolves to the bytes, or null when the whole file came instead (now in open). */
async function askBlocks(name, bytes, a, b) {
  const from = a * BLOCK, to = Math.min(b * BLOCK, bytes);
  // no-store: kept out of the browser's own store. There Chrome joins the pieces with the whole file asked for later, and GitHub sends that one compressed:
  // it fits nowhere, the request fails and the chart stays gray (Dec 29, 2026). dev/chart-gzip-check.mjs
  const res = await fetch(abs(name), { cache: 'no-store', headers: { Range: `bytes=${from}-${to - 1}` }, signal: AbortSignal.timeout?.(PIECE_WAIT_MS), priority: 'high' });
  if (res.status === 200) { // it is saved on this device (or only the one from before a chart update), or the server doesn't do pieces
    const older = res.headers.has('X-Older-Chart'), buf = await res.arrayBuffer();
    if (!older && buf.byteLength !== bytes) throw new BadPiece(name);
    if (!open.has(name)) keepOpen(name, unpack(buf, older));
    return null;
  }
  if (res.status === 416) throw new BadPiece(name);
  if (res.status !== 206) throw new Error(`${name}: ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength !== to - from) throw new BadPiece(name);
  return new Uint8Array(buf);
}
class BadPiece extends Error {} // an answer that can't be right: get the whole file instead

/** Bytes from to to of a file; null when the whole file came instead. What is asked for at the same moment and lies together is one request. */
async function readBytes(name, f, from, to) {
  const a = Math.floor(from / BLOCK), b = Math.ceil(to / BLOCK);
  if (f.blocks.slice(a, b).includes(null)) {
    await new Promise((go) => { wanted.push({ name, f, a, b, go }); round ||= setTimeout(askWanted, 5); });
  }
  const got = await Promise.all(f.blocks.slice(a, b));
  if (got.includes(null)) return null;
  const all = new Uint8Array(to - from);
  got.forEach((x, i) => {
    const start = (a + i) * BLOCK - from, cut = x.subarray(Math.max(0, -start), Math.min(x.length, to - from - start));
    all.set(cut, Math.max(0, start));
  });
  return all;
}
function askWanted() {
  round = 0;
  const now = wanted; wanted = [];
  for (const w of now) for (let i = w.a; i < w.b; i++) if (w.f.blocks[i] === null) w.f.blocks[i] = undefined; // to be asked for
  for (const { name, f } of now) {
    for (let i = f.blocks.indexOf(undefined); i >= 0; i = f.blocks.indexOf(undefined)) {
      let j = i + 1;
      while (j < f.blocks.length && f.blocks[j] === undefined && j - i < RUN) j++;
      const all = askBlocks(name, f.bytes, i, j);
      for (let k = i; k < j; k++) {
        const one = all.then((x) => x && x.subarray((k - i) * BLOCK, (k - i + 1) * BLOCK));
        one.catch(() => { if (f.blocks[k] === one) f.blocks[k] = null; }); // ask again next time
        f.blocks[k] = one;
      }
    }
  }
  for (const w of now) w.go();
}

/** One tile out of a file that isn't here yet. undefined: not in the file. null: look in open, or get the whole file. */
async function pieceOf(name, bytes, id) {
  let f = parts.get(name);
  const unzip = (raw) => gunzip(raw).catch(() => { throw new BadPiece(name); }); // gzip has its own checksum
  parts.delete(name); // most recently used last
  parts.set(name, f ||= { bytes, blocks: new Array(Math.ceil(bytes / BLOCK)).fill(null), head: null });
  while (parts.size > KEEP_OPEN) parts.delete(parts.keys().next().value);
  try {
    f.head ||= (async () => {
      const start = await readBytes(name, f, 0, Math.min(BLOCK, bytes));
      if (!start) return null;
      const len = new DataView(start.buffer).getUint32(0, true);
      if (4 + len > bytes) throw new BadPiece(name);
      const raw = await readBytes(name, f, 4, 4 + len);
      return raw && { at: 4 + len, tiles: JSON.parse(new TextDecoder().decode(await unzip(raw))) };
    })().catch((e) => { f.head = null; throw e; });
    const head = await f.head;
    if (!head) { parts.delete(name); return null; }
    const at = head.tiles[id];
    if (!at) return undefined;
    const raw = await readBytes(name, f, head.at + at[0], head.at + at[0] + at[1]);
    if (!raw) { parts.delete(name); return null; }
    return await unzip(raw);
  } catch (e) {
    if (e instanceof BadPiece) { parts.delete(name); return null; }
    throw e; // no signal, or the file is gone
  }
}

// ---- then the whole files, one by one, while the map is quiet
const rest = new Map(); // file name -> times it didn't come
let busy = 0, timer = 0, filling = false;
function later(ms = QUIET_MS) { clearTimeout(timer); if (rest.size) timer = setTimeout(fill, ms); }
async function fill() {
  if (filling || busy || navigator.onLine === false) return; // the end of a tile, or the signal coming back, starts it again
  filling = true;
  let failed = false;
  for (const name of [...rest.keys()].reverse()) { // what was on screen last comes first
    if (busy || navigator.onLine === false) break;
    if (!Object.entries(latest.files).some(([n, [hash]]) => name === `${n}.${hash}.bin`)) { rest.delete(name); continue; } // replaced by a chart update
    // not through openFile(): new tiles would have to wait for all of it
    const f = await wholeFile(name, 'low').catch(() => null);
    if (f && !f.older) { keepOpen(name, Promise.resolve(f)); rest.delete(name); parts.delete(name); continue; }
    failed = true; // no signal, or only the one from before a chart update: ask again
    rest.set(name, rest.get(name) + 1);
  }
  filling = false;
  later(!failed ? QUIET_MS : Math.min(...rest.values()) < TRIES ? AGAIN_MS : LONG_MS);
}
globalThis.addEventListener?.('online', () => { for (const name of rest.keys()) rest.set(name, 0); later(); });

async function tile({ url }) {
  const at = url.split('/').slice(-3).map(Number);
  busy++;
  try { return await readTile(...at); } catch (e) {
    const was = latest;
    await refreshIndex();
    if (latest === was) throw e;
    return await readTile(...at);
  } finally { if (!--busy) later(); }
}
/** Is this piece to be had now? Fails if not. What it reads stays in memory, so the map gets it at once after this. */
export const tryTile = ({ z, x, y }) => tile({ url: `${z}/${x}/${y}` });
async function readTile(z, x, y) {
  const { files } = await chartIndex();
  const n = fileFor(files, z, x, y);
  const empty = { data: new ArrayBuffer(0) };
  if (!n) return empty;
  const id = `${z}/${x}/${y}`, name = fileName(files, n), bytes = files[n][1];
  if (!open.has(name) && bytes > SMALL && (navigator.onLine !== false || parts.has(name))) {
    rest.delete(name); rest.set(name, 0);
    // no answer: for close-ups go on below, where the one from before a chart update may still help
    const data = await pieceOf(name, bytes, id).catch((e) => { if (z < SPLIT) throw e; return null; });
    if (data) return { data };
    if (data === undefined) return empty;
  }
  let f = await openFile(name).catch((e) => { if (z < SPLIT) throw e; return null; });
  if (z >= SPLIT && !f?.head[id] && (!f || f.older)) {
    // Only the piece from before a chart update is saved, and close-ups may have moved between the wide file and their own
    // since. Look in the other one (sw.js finds it by its place). In neither: an error, so the map keeps the wider zoom
    // on screen. An empty tile would look like open water.
    const d = z - (n.startsWith('8-') ? SPLIT : WIDE), other = `${z - d}-${x >> d}-${y >> d}`;
    f = await openFile(`${other}.00000000.bin`).catch(() => null);
    if (!f?.head[id]) throw new Error(`${id}: only an older chart is saved, without this piece`);
  }
  const at = f.head[id];
  if (!at && f.older) throw new Error(`${id}: only an older chart is saved, without this piece`);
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

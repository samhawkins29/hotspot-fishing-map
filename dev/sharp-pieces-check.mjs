// The sharp chart read piece by piece (js/chart-tilefiles.js): node dev/sharp-pieces-check.mjs [--chart dir]        No browser needed.
// Every tile must come out exactly as it is in the file, also on a bad signal. --chart: check a full build instead of dev/sharp-chart/.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const at = process.argv.indexOf('--chart'), DIR = at > 0 ? process.argv[at + 1] : 'dev/sharp-chart';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let mode = 'pieces', asked = [], broken = 0; // how the server behaves
const server = http.createServer(async (req, res) => {
  const name = req.url.split('/').pop(), b = await readFile(join(DIR, name)).catch(() => null), r = /bytes=(\d+)-(\d+)/.exec(req.headers.range || '');
  if (!b) { res.writeHead(404).end(); return; }
  if (name.endsWith('.bin')) {
    if (broken > 0) { broken--; req.socket.destroy(); return; }
    asked.push({ name, at: Date.now(), bytes: r && mode === 'pieces' ? r[2] - r[1] + 1 : b.length, whole: !r });
  }
  if (mode === 'short' && r) { const s = b.subarray(+r[1], +r[2]); res.writeHead(206, { 'content-length': s.length }).end(s); return; } // one byte missing
  if (mode === 'garbage' && r) { res.writeHead(206).end(Buffer.alloc(r[2] - r[1] + 1, 7)); return; }
  if (mode === 'page' && name.endsWith('.bin')) { res.writeHead(200).end('<html>Log in</html>'); return; }
  if (r && mode === 'pieces') res.writeHead(206, { 'content-range': `bytes ${r[1]}-${r[2]}/${b.length}` }).end(b.subarray(+r[1], +r[2] + 1));
  else res.writeHead(200).end(b);
});
await new Promise((r) => server.listen(0, r));

// what a browser has and Node doesn't
globalThis.document = { baseURI: `http://localhost:${server.address().port}/` };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true } });
globalThis.addEventListener ||= () => {};

/** The chart as after opening the app: nothing in memory. */
let n = 0;
async function fresh() {
  navigator.onLine = false; await wait(1700); navigator.onLine = true; // the one before stops fetching
  asked = [];
  let tile;
  (await import(`../js/chart-tilefiles.js?${++n}`)).chartSource({ addProtocol: (_, f) => { tile = f; } });
  return async (key, ctrl = new AbortController()) => Buffer.from((await tile({ url: `seachart://${key}` }, ctrl)).data);
}
const index = JSON.parse(await readFile(join(DIR, 'index.json')));
async function direct(name) { // the file read the plain way
  const b = await readFile(join(DIR, `${name}.${index.files[name][0]}.bin`)), len = b.readUInt32LE(0), head = JSON.parse(gunzipSync(b.subarray(4, 4 + len)));
  return Object.entries(head).map(([key, [from, size]]) => [key, gunzipSync(b.subarray(4 + len + from, 4 + len + from + size))]);
}

{
  let tiles = 0, wrong = 0;
  const get = await fresh();
  for (const name of Object.keys(index.files)) {
    const all = await direct(name);
    const got = await Promise.all(all.map(([key]) => get(key)));
    all.forEach(([, raw], i) => { tiles++; if (!raw.equals(got[i])) wrong++; });
  }
  ok(tiles > 20 && !wrong, `${tiles} tiles in ${Object.keys(index.files).length} files: all the same as in the file`);
}
let NAME, some = []; // a big file with close-up tiles in it, and two of them
for (NAME of Object.keys(index.files).filter((f) => index.files[f][1] > 100e3)) {
  some = (await direct(NAME)).filter(([k, raw]) => +k.split('/')[0] >= 11 && raw.length > 500).slice(-2);
  if (some.length === 2) break;
}
const SIZE = index.files[NAME][1];
const is = (g) => g.every((x, i) => x.equals(some[i][1]));
const both = (get) => Promise.all(some.map(([k]) => get(k)));
const whole = () => asked.filter((a) => a.whole && a.name.startsWith(`${NAME}.`)).length;
{
  const get = await fresh(), got = await both(get), bytes = asked.reduce((s, a) => s + a.bytes, 0);
  ok(is(got) && bytes < SIZE * 0.6 && asked.length <= 3 && !whole(), `two tiles next to each other: ${asked.length} requests, ${Math.round(bytes / 1024)} of the file's ${Math.round(SIZE / 1024)} KB`);
  await wait(3000);
  ok(whole() === 1 && asked.length <= 4, 'when the map is quiet the whole file is fetched, once (sw.js saves it)');
  const before = asked.length;
  ok(is(await both(get)) && asked.length === before, 'and nothing is asked for after that');
}
{
  const get = await fresh(), small = Object.keys(index.files).find((f) => index.files[f][1] < 40e3 && f !== '0-0-0'), [k, raw] = (await direct(small))[0];
  ok((await get(k)).equals(raw) && asked.length === 1 && asked[0].whole, 'a small file comes whole at once, so it is saved at once');
}
{
  const get = await fresh();
  broken = 1e9;
  const e = await get(some[0][0]).catch((x) => x);
  broken = 0;
  ok(e instanceof Error, 'no answer: an error, never an empty tile that looks like open water');
  ok(is(await both(get)), 'asked again later: it is there');
}
for (const [m, words] of [['short', 'cut off'], ['garbage', 'not chart data'], ['page', 'a wifi login page'], ['whole', 'the whole file, from a server that does no pieces']]) {
  const get = await fresh();
  mode = m;
  const first = await both(get).catch((x) => x);
  ok(first instanceof Error ? m === 'page' : is(first), `the answer is ${words}: ${first instanceof Error ? 'an error' : 'the right tiles all the same'}`);
  mode = 'pieces';
  ok(is(await both(get)), '  and right once the server is well');
}
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);

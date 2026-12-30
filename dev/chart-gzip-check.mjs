// The sharp chart from a server like GitHub's, in a real browser with its own store of files switched on: node dev/chart-gzip-check.mjs
// GitHub keeps a compressed copy of every chart file. The app reads pieces of a file first and the whole file after. Chrome's store mixed the two
// (pieces of the plain file with pieces of the compressed one), and then a block of the chart stayed gray (live off Louisiana, Dec 29, 2026).
// Playwright switches that store off as soon as a page uses route(), so this check must not.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const DIR = 'dev/sharp-chart', index = JSON.parse(await readFile(`${DIR}/index.json`));
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const server = http.createServer(async (req, res) => {
  const path = req.url.split('?')[0], sent = { 'cache-control': 'max-age=600' };
  if (path === '/') { res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>chart</title>'); return; }
  const plain = await readFile(path.startsWith('/data/chart/') ? `${DIR}/${path.split('/').pop()}` : `.${path}`).catch(() => null);
  if (!plain) { res.writeHead(404).end(); return; }
  sent['content-type'] = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.json') ? 'application/json' : 'application/octet-stream';
  let b = plain, tag = `"${plain.length}"`;
  if (path.endsWith('.bin')) {
    Object.assign(sent, { vary: 'Accept-Encoding', 'accept-ranges': 'bytes' });
    if (/gzip/.test(req.headers['accept-encoding'] || '')) { b = gzipSync(plain); tag = `W/${tag}`; sent['content-encoding'] = 'gzip'; }
  }
  sent.etag = tag;
  if ((req.headers['if-none-match'] || '').includes(`"${plain.length}"`)) { res.writeHead(304, sent).end(); return; }
  const sure = req.headers['if-range'], r = sure && sure !== tag ? null : /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
  if (!r) { res.writeHead(200, { ...sent, 'content-length': b.length }).end(b); return; }
  const to = Math.min(r[2] ? +r[2] : b.length - 1, b.length - 1), cut = b.subarray(+r[1], to + 1);
  res.writeHead(206, { ...sent, 'content-range': `bytes ${r[1]}-${to}/${b.length}`, 'content-length': cut.length }).end(cut);
});
await new Promise((r) => server.listen(0, r));

const want = {}; // every tile of the big files, read the plain way
for (const [name, [hash, bytes]] of Object.entries(index.files)) {
  if (bytes < 49152) continue;
  const b = await readFile(`${DIR}/${name}.${hash}.bin`), len = b.readUInt32LE(0), head = JSON.parse(gunzipSync(b.subarray(4, 4 + len)));
  for (const [key, [from, size]] of Object.entries(head)) want[key] = gunzipSync(b.subarray(4 + len + from, 4 + len + from + size)).length;
}
const browser = await chromium.launch(), page = await (await browser.newContext()).newPage();
await page.goto(`http://localhost:${server.address().port}/`);
for (const when of ['first visit', 'opened again, with files in the browser\'s own store', 'and once more']) {
  const bad = await page.evaluate(async ([want, when]) => {
    let tile; const bad = [];
    (await import(`/js/chart-tilefiles.js?${encodeURIComponent(when)}`)).chartSource({ addProtocol: (_, f) => { tile = f; } });
    const keys = Object.keys(want), read = (l) => Promise.all(l.map(async (k) => { try { const n = (await tile({ url: `seachart://${k}` }, new AbortController())).data.byteLength; if (n !== want[k]) bad.push(`${k}: ${n} bytes`); } catch (e) { bad.push(`${k}: ${e.message}`); } }));
    await read(keys.filter((_, i) => i % 3 === 0)); // some pieces
    await new Promise((r) => setTimeout(r, 4000)); // the map is quiet: the whole files come
    await read(keys);
    return bad;
  }, [want, when]);
  ok(!bad.length, `${when}: ${Object.keys(want).length} tiles, ${bad.length} wrong ${bad.slice(0, 3).join(' | ')}`);
}
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);

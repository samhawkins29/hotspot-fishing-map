// The Gulf west of Florida (docs/WEST.md): nothing of it is read in Florida, all of it shows once you look there, and the two halves meet
// without a seam.   node dev/west-check.mjs [picture folder]      Needs Playwright, and data/sat/ + data/sat/w/ (docs/CHECKS.md)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { joinWest, WEST_LINE, MAP_BOUNDS } from '../js/west.js';
import { joinBottom } from '../js/bottomtemp.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const ROOT = new URL('..', import.meta.url).pathname, PICS = process.argv[2];

{ // joining
  const f = { west: -88.5, east: -88.3, north: 1, south: 0, width: 3, height: 2, data: Uint8Array.from([1, 2, 3, 4, 5, 6]), list: [1, 2, 3, 4, 5, null] };
  const w = { west: -88.7, east: -88.5, north: 1, south: 0, width: 3, height: 2, data: Uint8Array.from([7, 8, 9, 10, 11, 12]), list: [7, 8, 9, null, 11, 12] };
  const g = joinWest(f, w, ['data', 'list']);
  ok(g.width === 5 && g.west === -88.7 && g.east === f.east && [...g.data].join() === '7,8,1,2,3,10,11,4,5,6', 'joined: the shared column is Florida\'s');
  ok(JSON.stringify(g.list) === '[7,8,1,2,3,null,11,4,5,null]' && f.data.length === 6, 'joined: lists too, and Florida\'s own grid is left alone');
  ok(joinWest(f, null) === f && joinWest(f, { ...w, height: 3 }) === f && joinWest(f, { ...w, east: -88.6 }) === f, 'no western grid, or one that does not fit: Florida alone');
  const cold = Uint8Array.from([0b00101000]), b = joinBottom({ ...f, cold, time: 2 }, { ...w, time: 1 });
  ok(b.time === 1 && [...Array(10).keys()].filter((i) => (b.cold[i >> 3] >> (7 - (i & 7))) & 1).join() === '4,8', 'bottom temperature: cold flags move with their cells, the older time counts');
}
{ // the files
  const read = (p) => JSON.parse(readFileSync(join(ROOT, p)));
  for (const f of ['depth.json', 'bathy/index.json', 'water/index.json', 'relief/index.json', 'contours.json', 'charted-dangers.json']) ok(existsSync(join(ROOT, 'data/west', f)), `data/west/${f} is there`);
  const a = read('data/depth.json'), b = read('data/west/depth.json');
  ok(a.west === WEST_LINE && b.east === WEST_LINE && b.west === MAP_BOUNDS[0] && a.width === b.width && a.height === b.height, 'both depth grids have one shape and meet at the line');
  const [x, y] = ['data/depth.bin', 'data/west/depth.bin'].map((p) => { const q = readFileSync(join(ROOT, p)); return new Uint16Array(q.buffer, q.byteOffset, q.length / 2); });
  let both = 0; const off = [];
  for (let r = 0; r < a.height; r++) { const p = x[r * a.width], q = y[r * a.width + a.width - 1]; if (p && q) { both++; off.push(Math.abs(p - q) / p); } }
  off.sort((m, n) => m - n);
  ok(both > 700 && off[Math.floor(both * 0.95)] < 0.05, `at the line the two grids agree: ${both} squares, 95% within ${(off[Math.floor(both * 0.95)] * 100).toFixed(1)}%`);
}

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.pbf': 'application/x-protobuf' };
const server = http.createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u;
  try {
    const b = await readFile(join(ROOT, p)), range = /bytes=(\d+)-(\d+)/.exec(q.headers.range || '');
    if (range) { const [s, e] = [+range[1], Math.min(+range[2], b.length - 1)]; r.writeHead(206, { 'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${s}-${e}/${b.length}` }); r.end(b.subarray(s, e + 1)); return; }
    r.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Last-Modified': new Date().toUTCString() }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const sizes = { tablet: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };

await Promise.all(Object.entries(sizes).map(async ([size, viewport]) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: PICS ? 2 : 1, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.calm.v1', '1');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
  });
  const page = await ctx.newPage(), errors = [], asked = [], west = () => asked.filter((p) => /\/data\/(west|sat\/w)\//.test(p));
  page.on('request', (q) => asked.push(new URL(q.url()).pathname));
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text())) errors.push(m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.hotspot?.ocean && window.hotspot.getHotspots(), null, { timeout: 60000 });
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click());
  await page.waitForTimeout(6000);
  ok(!west().length, `${size}: opened in Florida, nothing of the west was read ${west().slice(0, 3).join(' ')}`);
  const go = async (lon, lat, zoom) => {
    await page.evaluate(([c, z]) => window.hotspot.map.jumpTo({ center: c, zoom: z }), [[lon, lat], zoom]);
    await page.waitForTimeout(3500);
  };
  await go(-89.2, 28.9, 8);
  ok(west().some((p) => p.endsWith('/data/west/depth.bin')) && west().some((p) => p.endsWith('/data/sat/w/manifest.json')), `${size}: looking at the Mississippi delta reads the west`);
  const depth = await page.evaluate(() => [[-90, 28.2], [-95, 28.3], [-97, 27], [-88.6, 29.2], [-88.4, 29.2], [-97, 29.8], [-81, 30.3]].map(([x, y]) => window.hotspot.depthAt(x, y)));
  ok(depth.slice(0, 5).every((d) => d > 20) && !depth[5] && depth[6] > 20, `${size}: depths off Louisiana, Texas, both sides of the line, none on land: ${depth.join(', ')}`);
  const lines = await page.evaluate(() => window.hotspot.map.querySourceFeatures('contours').filter((f) => f.geometry.type.includes('Line')).length);
  ok(lines > 5, `${size}: depth lines there (${lines})`);
  if (PICS) {
    for (const [name, lon, lat, zoom] of [['rigs', -88.6, 29.4, 8], ['delta', -89.6, 29, 8.5], ['galveston', -94.7, 29.2, 9.5], ['texas', -96.5, 27.5, 7], ['gulf', -91, 28, 5.5]]) {
      await go(lon, lat, zoom); await page.screenshot({ path: join(PICS, `${name}-${size}.png`) });
    }
  }
  ok(!errors.length, `${size}: no errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}));

{ // no signal: look west once, let it save, switch the server off, open again
  const ctx = await browser.newContext({ viewport: sizes.phone, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.calm.v1', '1'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  const ready = () => page.waitForFunction(() => window.hotspot?.ocean && window.hotspot.getHotspots(), null, { timeout: 60000 });
  await page.goto(base); await ready();
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click());
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await ready();
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-94.6, 29.1], zoom: 9 }));
  const saved = () => page.evaluate(async () => { const n = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/data\/(west|sat\/w)\//.test(r.url)) n.push(new URL(r.url).pathname); return [...new Set(n)]; });
  let list = [];
  for (let i = 0, last = -1; i < 25 && list.length !== last; i++) { last = list.length; await page.waitForTimeout(6000); list = await saved(); if (list.length < 100) last = -1; }
  ok(['data/west/depth.bin', 'data/west/contours.json', 'data/west/charted-dangers.json', 'data/west/bathy/index.json', 'data/sat/w/manifest.json', 'data/sat/w/forecast_latest.json', 'data/sat/w/tides_latest.json', 'data/sat/w/sst_latest.bin'].filter((f) => existsSync(join(ROOT, f))).every((f) => list.includes(`/${f}`)), `offline: the west is saved after a look (${list.length} files)`);
  server.close(); server.closeAllConnections();
  await page.reload(); await ready();
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-94.6, 29.1], zoom: 9 }));
  await page.waitForTimeout(6000);
  const d = await page.evaluate(() => [window.hotspot.depthAt(-94.4, 28.9), window.hotspot.map.querySourceFeatures('contours').length]);
  ok(d[0] > 20 && d[1] > 5, `offline: depths and depth lines off Galveston with the server off (${d.join(' ft, ')} lines)`);
  if (PICS) await page.screenshot({ path: join(PICS, 'offline-phone.png') });
  ok(!errors.length, `offline: no errors ${errors.slice(0, 3).join(' | ')}`);
}
await browser.close(); server.close();
console.log(fails ? `\n${fails} western map check(s) failed` : '\nAll western map checks passed');
process.exit(fails ? 1 : 0);

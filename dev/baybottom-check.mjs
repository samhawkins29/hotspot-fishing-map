// Grass, oysters and marsh in the bays, Florida to Texas (docs/GULF-BAYS.md): the files, the layer, the lines on the tap card, no signal.
//   node dev/baybottom-check.mjs [picture folder]      Needs Playwright. About 3 minutes.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { BAY_COLORS, lookOf, readTile, whatIsNear } from '../js/baybottom.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const ROOT = new URL('..', import.meta.url).pathname, PICS = process.argv[2];

{ // the files
  const sets = ['data/inshore/', 'data/west/inshore/'].map((dir) => ({ dir, index: JSON.parse(readFileSync(join(ROOT, dir, 'index.json'))) }));
  const [fl, west] = sets.map((s) => s.index);
  ok(fl.channels.join() === west.channels.join() && JSON.stringify(fl.dist_unit_m) === JSON.stringify(west.dist_unit_m) && fl.grid.step === west.grid.step && fl.grid.north === west.grid.north, 'both halves have one format');
  ok(west.grid.west + west.grid.width * west.grid.step === fl.grid.west, 'the halves meet at 88.5 W');
  const cache = {};
  const at = (lon, lat) => {
    const { dir, index } = lon < fl.grid.west ? sets[1] : sets[0], G = index.grid;
    const x = Math.floor((lon - G.west) / G.step), y = Math.floor((G.north - lat) / G.step), t = index.tiles.find((q) => q.tx === Math.floor(x / G.tile) && q.ty === Math.floor(y / G.tile));
    if (!t) return null;
    const d = cache[dir + t.f] ??= (() => { const b = readFileSync(join(ROOT, dir, t.f)); return readTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), index.channels, G.tile); })();
    const i = d.find(x % G.tile, y % G.tile);
    return i < 0 ? null : { p: d.planes, i, u: index.dist_unit_m };
  };
  let bad = 0;
  for (const { dir, index } of sets) for (const t of index.tiles) if (statSync(join(ROOT, dir, t.f)).size !== t.bytes) bad++;
  ok(!bad, 'every tile is the size its list says');
  const near = (lon, lat, r = 2) => { const all = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const c = at(lon + a * 0.002, lat + b * 0.002); if (c) all.push(c); } return all; };
  const has = (k, lon, lat) => near(lon, lat, 4).some(({ p, i }) => lookOf(p, i) === k);
  // places the state's own maps name, or everyone knows
  for (const [name, k, lon, lat] of [['Cedar Point Reef, Alabama', 'oyster', -88.12, 30.32], ['grass behind Horn Island, Mississippi', 'grass', -88.68, 30.245], ['grass at the Chandeleur Islands, Louisiana', 'grass', -88.836, 29.95],
    ['grass in the lower Laguna Madre, Texas', 'grass', -97.28, 26.3], ['Hannas Reef, Galveston Bay, Texas', 'oyster', -94.74, 29.48], ['marsh in Barataria Bay, Louisiana', 'marsh', -90.0, 29.4]]) ok(has(k, lon, lat), `${name} is there`);
  for (const [name, lon, lat] of [['Baton Rouge', -91.2, 30.45], ['Toledo Bend lake', -93.6, 31.4], ['Lake Livingston', -95.1, 30.75], ['Houston downtown', -95.4, 29.8]]) ok(!near(lon, lat).length, `${name}: nothing, fresh water or land`);
  const s = whatIsNear(at(-88.68, 30.245)?.p || near(-88.68, 30.245, 4)[0].p, 0, west.dist_unit_m);
  ok(s.length <= 4, 'a card never lists more than four things');
  for (const [w, m] of [[west, 'west'], [fl, 'Florida']]) ok(w.places.every((p) => p.maps && !/undefined/.test(JSON.stringify(p))) && w.sources.length > 5, `${m}: maps and years are named`);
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
const setup = () => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.calm.v1', '1'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); };
const start = async (page) => {
  await page.waitForFunction(() => window.hotspot?.ocean && window.hotspot.getHotspots(), null, { timeout: 60000 });
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click());
};
const layer = (page, on) => page.evaluate((v) => window.hotspot.applyViewState({ layers: { baybottom: { on: v } } }), on);
const shown = (page) => page.evaluate(() => { const m = window.hotspot.map; return !!m.getLayer('bay-bottom') && m.getLayoutProperty('bay-bottom', 'visibility') !== 'none'; });
/** Colored dots on the screen: with the layer on minus with it off. Proves the picture is of this place, not the last one. */
const colored = async (page) => {
  const count = async () => { const b = (await page.screenshot({ scale: 'css' })).toString('base64'); return page.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); const p = x.getImageData(0, 0, i.width, i.height).data; let n = 0; for (let k = 0; k < p.length; k += 4) if (Math.max(p[k], p[k + 1], p[k + 2]) - Math.min(p[k], p[k + 1], p[k + 2]) > 70) n++; return n; }, b); };
  await layer(page, false); await page.waitForTimeout(700); const off = await count();
  await layer(page, true); await page.waitForTimeout(2500); return await count() - off;
};
const go = async (page, lon, lat, zoom) => { await page.evaluate(([c, z]) => window.hotspot.map.jumpTo({ center: c, zoom: z }), [[lon, lat], zoom]); await page.waitForTimeout(3000); if (await page.evaluate(() => !window.hotspot.map.loaded())) await page.waitForTimeout(2000); };
/** Presses the middle of the map and gives back the lines on the card. */
const tap = async (page, lon, lat) => {
  const p = await page.evaluate(([x, y]) => { const m = window.hotspot.map, q = m.project([x, y]), b = m.getCanvas().getBoundingClientRect(); return [q.x + b.left, q.y + b.top]; }, [lon, lat]);
  await page.mouse.click(...p); await page.waitForTimeout(2500);
  return page.evaluate(() => document.querySelector('#info-body .sc-bay')?.innerText.replace(/\s+/g, ' ').trim() ?? null);
};

const sizes = { tablet: { width: 1280, height: 800 }, upright: { width: 800, height: 1280 }, phone: { width: 390, height: 844 }, large: { width: 390, height: 844 } };
await Promise.all(Object.entries(sizes).map(async ([size, viewport]) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: PICS ? 2 : 1, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(setup);
  if (size === 'large') await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '150%'; }));
  const page = await ctx.newPage(), errors = [], asked = [];
  page.on('request', (q) => asked.push(new URL(q.url()).pathname));
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text())) errors.push(m.text()); });
  await page.goto(base); await start(page); await page.waitForTimeout(2500);
  ok(!asked.some((p) => /\/data\/west\/inshore\//.test(p)) && !await shown(page), `${size}: opened in Florida, layer off, nothing of the western bays read`);
  const bays = [['galveston', -94.74, 29.48, 10.5], ['mobile', -88.12, 30.33, 10.5], ['laguna', -97.28, 26.3, 10.5], ['line', -88.5, 30.35, 10]];
  for (const [name, lon, lat, z] of bays) {
    if (PICS) { await layer(page, false); await go(page, lon, lat, z); await page.screenshot({ path: join(PICS, `${name}-${size}-before.png`) }); }
    await layer(page, true); await go(page, lon, lat, z);
    const n = await colored(page); // switched on without moving the map
    ok(await shown(page) && n > 1500, `${size}: ${name} is colored as soon as it is switched on (${n} dots)`);
    if (PICS) await page.screenshot({ path: join(PICS, `${name}-${size}-after.png`) });
  }
  await layer(page, true); await go(page, -94.74, 29.48, 11);
  const card = await tap(page, -94.74, 29.48);
  ok(/In this bay/.test(card) && /Oyster reef/.test(card) && /No scores for bay fish/.test(card) && /from 1987 to 2023/.test(card) && /Texas Parks and Wildlife/.test(await page.evaluate(() => document.querySelector('.sc-more').textContent)), `${size}: card at Hannas Reef: ${card}`);
  const fit = await page.evaluate(() => { const b = document.querySelector('#info-body'), c = document.querySelector('.sc-bay'); return { side: c.scrollWidth <= c.clientWidth + 1, body: c.getBoundingClientRect().right <= b.getBoundingClientRect().right, w: [b.scrollWidth, b.clientWidth, c.scrollWidth, c.clientWidth] }; });
  ok(fit.side && fit.body, `${size}: the lines stay inside the card ${JSON.stringify(fit)}`);
  if (PICS) { await page.screenshot({ path: join(PICS, `card-${size}.png`) }); await page.evaluate(() => document.querySelector('.sc-bay').scrollIntoView({ block: 'center' })); await page.waitForTimeout(400); await page.screenshot({ path: join(PICS, `card-scrolled-${size}.png`) }); }
  await go(page, -95, 29, 7);
  ok(!await shown(page), `${size}: gone when zoomed far out`);
  await layer(page, false);
  if (size === 'tablet') {
    await go(page, -82.15, 26.75, 11);
    ok(!await tap(page, -82.15, 26.75), 'Florida with the layer off: the card is as it was');
    await go(page, -81.4, 30.4, 11); await layer(page, true); await page.waitForTimeout(2500);
    ok(await shown(page), 'Florida: the layer works near Jacksonville too');
    await layer(page, false); await page.waitForTimeout(600);
    ok(!await shown(page), 'the switch turns it off again');
  }
  ok(!errors.length, `${size}: no errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}));

{ // no signal
  const ctx = await browser.newContext({ viewport: sizes.phone, reducedMotion: 'reduce' }), page = await ctx.newPage();
  await ctx.addInitScript(setup);
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await page.goto(base); await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await start(page);
  await go(page, -94.74, 29.48, 11);
  const saved = () => page.evaluate(async () => { const n = new Set(); for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/data\/west\/inshore\//.test(r.url)) n.add(r.url); return n.size; });
  let n = 0; for (let i = 0; i < 20 && n < 23; i++) { await page.waitForTimeout(3000); n = await saved(); }
  ok(n === 23, `no signal: the western bays are saved after one look, without turning the layer on (${n} of 23 files)`);
  server.close(); server.closeAllConnections();
  await page.reload(); await start(page); await go(page, -97.28, 26.3, 11); await layer(page, true); await page.waitForTimeout(4000);
  ok(await shown(page) && /grass bed/i.test(await tap(page, -97.28, 26.3)), 'no signal: grass in the Laguna Madre, never looked at before, is drawn and on the card');
}
await browser.close(); server.close();
ok(Object.keys(BAY_COLORS).length === 4, 'four colors, no more');
console.log(fails ? `\n${fails} bay check(s) failed` : '\nAll bay checks passed');
process.exit(fails ? 1 : 0);

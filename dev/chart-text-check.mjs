// Chart text keeps its size when you zoom, even when NOAA's chart server is slow: node dev/chart-text-check.mjs [--root dir] [--part zooms|slow]
// A made-up chart server draws each piece in one color per zoom, so the color on screen says which zoom's picture is
// shown: a piece from a wider zoom is a stretched one, with huge text, and must never show (Samuel, Dec 24). Needs Playwright. Run the two parts side by side.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { deflateSync, crc32 } from 'node:zlib';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = process.argv.indexOf('--root'), ROOT = at > 0 ? process.argv[at + 1] : '.';
const pa = process.argv.indexOf('--part'), PART = pa > 0 ? process.argv[pa + 1] : '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const NOAA = 'https://gis.charttools.noaa.gov', wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const port = (s) => new Promise((r) => { s.listen(0, '127.0.0.1', () => r(s.address().port)); });

// ---- the made-up chart server: red = 15 x zoom, green = 255 for the sharp picture ----
function png(size, [r, g, b], clear = false) {
  const chunk = (t, d) => { const b1 = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b1.length + 8); o.writeUInt32BE(d.length); b1.copy(o, 4); o.writeUInt32BE(crc32(b1) >>> 0, b1.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = clear ? 6 : 2;
  const row = Buffer.alloc(1 + size * (clear ? 4 : 3)); if (!clear) for (let i = 0; i < size; i++) row.set([r, g, b], 1 + i * 3);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(Array(size).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
}
let mode = 'fast', asked = [], nth = 0;
const SLOW_MS = 12000; // longer than sw.js waits for a piece
const chart = http.createServer(async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, [w, , e] = q.get('BBOX').split(',').map(Number);
  const z = Math.round(Math.log2(40075016.685578488 / (e - w))), size = +q.get('WIDTH');
  asked.push({ z, size, dpi: q.get('DPI'), key: q.get('BBOX') });
  const m = mode, cors = { 'access-control-allow-origin': '*' };
  if (m === 'down') { req.socket.destroy(); return; }
  if (m === 'failonce') { // no answer the first time, then the app's own retry, then late for the map itself
    const n = asked.filter((a) => a.key === q.get('BBOX')).length;
    if (n === 1) { res.writeHead(503, cors).end(); return; }
    if (n > 2) await wait(1500);
  }
  if (m === 'slow') await wait(SLOW_MS);
  if (m === 'hang' && nth++ % 5 < 2) await wait(42000); // what NOAA did on Dec 24: 4 in 10 hang for 42 s, the rest come at once
  if (m === 'empty') { res.writeHead(200, { ...cors, 'content-type': 'image/png' }).end(png(size, [0, 0, 0], true)); return; } // what NOAA sends when overloaded
  if (m === 'errorpage') { res.writeHead(200, { ...cors, 'content-type': 'text/xml' }).end('<ServiceException/>'); return; }
  res.writeHead(200, { ...cors, 'content-type': 'image/png' }).end(png(size, [z * 15, size === 512 ? 255 : 0, 0]));
});
const chartPort = await port(chart);
const app = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try {
    let b = await readFile(join(ROOT, p));
    // point the app and the service worker at the made-up server
    if (/\.js$/.test(p)) b = b.toString().replaceAll(NOAA, `http://127.0.0.1:${chartPort}`).replaceAll("'gis.charttools.noaa.gov'", "'127.0.0.1'");
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b);
  } catch { res.writeHead(404).end(); }
});
const url = `http://localhost:${await port(app)}/`;

const browser = await chromium.launch();
/** Open the app with the chart alone on screen, the service worker in charge, and nothing but wide zooms saved. */
async function open(opts) {
  mode = 'fast';
  const sw = opts.serviceWorkers !== 'block', ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.theme.auto.v1', '0'); // Night dims the chart after sunset, and the check reads its colors
    localStorage.setItem('hotspot.settings.v1', JSON.stringify({ basemap: { mode: 'chart', sharp: false, sharpFirst: true }, layers: { land: { on: false }, contours: { on: false }, structures: { on: false } } }));
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  if (sw) { await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); }
  await page.waitForFunction((on) => window.hotspot?.map?.getSource('chart')?.tiles?.[0]?.startsWith('http') && (!on || navigator.serviceWorker.controller), sw, { timeout: 30000 });
  // only the chart: hide everything the app draws over it
  await page.evaluate(() => { const m = window.hotspot.map, hide = () => { for (const l of m.getStyle().layers) if (l.id !== 'chart' && l.id !== 'bg' && l.layout?.visibility !== 'none') m.setLayoutProperty(l.id, 'visibility', 'none'); }; hide(); window.__hide = hide; });
  return { ctx, page, errors };
}
const go = (page, z, lon = -80.8) => page.evaluate(([zoom, x]) => window.hotspot.map.jumpTo({ center: [x, 30.3], zoom }), [z, lon]);
/** Share of the map showing each zoom's picture, { 8: 0.4, 7: 0.6 }, and whether it is the sharp one. */
const seen = (page) => page.evaluate(() => new Promise((done) => {
  const m = window.hotspot.map; window.__hide();
  m.once('render', () => {
    const gl = m.getCanvas().getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, n = {}, px = new Uint8Array(4);
    let sharp = 0, all = 0;
    for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
      gl.readPixels(Math.floor(W * i / 20), Math.floor(H * j / 20), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const z = px[2] < 40 ? Math.round(px[0] / 15) : 'none';
      n[z] = (n[z] || 0) + 1; all++; if (px[1] > 200 && px[2] < 40) sharp++;
    }
    for (const k in n) n[k] = +(n[k] / all).toFixed(2);
    done({ n, sharp: sharp / all });
  });
  m.triggerRepaint();
}));
async function until(page, z, ms) {
  const end = Date.now() + ms; let s;
  do { s = await seen(page); if (s.n[z] === 1) return s; await wait(400); } while (Date.now() < end);
  return s;
}
const str = (s) => JSON.stringify(s.n);

const PHONE = { viewport: { width: 360, height: 800 }, deviceScaleFactor: 3 };
const TABLET = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 };
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };

// 1. every zoom shows the picture made for it, at the right pixel size
if (!PART || PART === 'zooms') for (const [name, dev, size] of [['phone', PHONE, 512], ['tablet', TABLET, 512], ['desktop', DESKTOP, 256]]) {
  const { ctx, page, errors } = await open(dev);
  for (const z of [6, 7.4, 8.7, 10.2, 12]) {
    asked = [];
    await go(page, z);
    const want = Math.round(z + 1), s = await until(page, want, 8000);
    ok(s.n[want] === 1 && (s.sharp === 1) === (size === 512), `${name}, zoom ${z}: the whole screen is the zoom ${want} picture, ${size} px ${str(s)}`);
    if (z === 8.7) ok(asked.every((a) => a.size === size && (a.dpi === '192') === (size === 512)), `${name}: sharp pictures ask NOAA for double-size text`);
  }
  ok(!errors.length, `${name}: no page errors ${errors.join('; ')}`);
  await ctx.close();
}

// 2. Samuel's screenshot: zoomed in while the server is slow
if (!PART || PART === 'slow') {
  const { ctx, page, errors } = await open(PHONE);
  // well east of where the app opens: a phone opens close in off Mayport, so those pieces are already here
  await go(page, 6.2, -75); await until(page, 7, 8000);
  mode = 'slow';
  await go(page, 7.42, -75);
  await wait(6500); // past the wait in sw.js
  const early = await seen(page);
  ok(early.n.none === 1, `slow server: no stretched picture while the right one is on its way ${str(early)}`);
  ok(await page.evaluate(() => { const m = window.hotspot.map, l = m.getLayersOrder(); return l.indexOf('chart-under') === l.indexOf('chart') - 1 && m.isSourceLoaded('chart-under'); }), 'plain land and water is drawn right under the chart to fill the gap');
  ok(/Chart loading/.test(await page.locator('.chart-wait:not([hidden])').textContent().catch(() => '')), 'and a note says the chart is loading');
  const s = await until(page, 8, 30000);
  ok(s.n[8] === 1, `slow server: the right picture replaces it by itself ${str(s)}`);
  await wait(1200);
  ok(!(await page.locator('.chart-wait:not([hidden])').first().isVisible()), 'and the note goes away');

  // 3. the server drops out, then comes back
  mode = 'down'; await go(page, 9.4); await wait(2500);
  mode = 'fast';
  const b = await until(page, 10, 20000);
  ok(b.n[10] === 1, `server back after an outage: right picture without touching the map ${str(b)}`);

  // 4. an error page is never saved as if it were the chart
  mode = 'errorpage'; await go(page, 11.4); await wait(2500);
  const bad = await page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).matchAll()) if (r.url.includes('WMSServer') && !(r.headers.get('Content-Type') || '').startsWith('image/')) n++; return n; });
  ok(bad === 0, `error pages saved as chart pieces: ${bad}`);
  mode = 'fast';
  const c = await until(page, 12, 20000);
  ok(c.n[12] === 1, `after an error page: right picture ${str(c)}`);

  // 4b. nor an empty picture
  mode = 'empty'; await go(page, 13.4); await wait(2500);
  const gap = await seen(page);
  ok(gap.n.none === 1, `empty pictures: the plain background shows, never a stretched picture ${str(gap)}`);
  mode = 'fast';
  const g = await until(page, 14, 20000);
  ok(g.n[14] === 1, `after an empty picture: right picture ${str(g)}`);

  // 5. an outage does not hammer the server
  mode = 'down'; await go(page, 12.4, -80.3); await wait(1000); asked = []; await wait(9000);
  const tiles = new Set(asked.map((a) => a.key)).size, most = Math.max(...[...new Set(asked.map((a) => a.key))].map((k) => asked.filter((a) => a.key === k).length));
  ok(asked.length > 0 && most <= 6, `10 s outage: ${asked.length} tries for ${tiles} pieces, at most ${most} each`);

  // 5b. some requests hang, the others come at once: ask again instead of waiting for the hanging ones
  mode = 'fast'; await go(page, 9.4, -76); await until(page, 10, 20000);
  mode = 'hang'; const t0 = Date.now(); await go(page, 13.4, -76);
  const h = await until(page, 14, 40000);
  ok(h.n[14] === 1 && Date.now() - t0 < 20000, `4 in 10 requests hang for 42 s: the whole screen is there in ${((Date.now() - t0) / 1000).toFixed(1)} s ${str(h)}`);

  // 6. an area saved before the sharp chart still shows with no answer from NOAA
  await page.evaluate(async (host) => {
    const cache = await caches.open('area-1'), { tilesFor, tileURL } = await import('./js/offline.js'), { CHART_PLAIN } = await import('./js/chart-tiles.js');
    for (const t of tilesFor([-80.75, 29.9, -80.25, 30.7], 11, 11)) {
      const r = await fetch(`${host}/?WIDTH=256&BBOX=0,0,${40075016.685578488 / 2 ** t.z},0`, { cache: 'no-store' }).catch(() => null);
      if (r) await cache.put(tileURL(CHART_PLAIN, t), r);
    }
  }, (mode = 'fast', `http://127.0.0.1:${chartPort}`));
  mode = 'down'; await go(page, 9.9, -80.5);
  const old = await until(page, 11, 8000);
  ok(old.n[11] === 1 && old.sharp === 0, `area saved with the plain chart still shows offline, right size ${str(old)}`);
  ok(!errors.length, `slow and dead server: no page errors ${errors.length} ${[...new Set(errors)].join('; ')}`);
  await ctx.close();
}

// 7. a piece that failed is asked for again without stopping the map: MapLibre drew it before its picture was there, and every frame crashed
if (!PART || PART === 'retry') {
  const { ctx, page, errors } = await open({ ...DESKTOP, serviceWorkers: 'block' }); // no saved copies, so the map itself has to wait
  await wait(2000); asked = []; mode = 'failonce'; await go(page, 9.4, -76);
  await page.evaluate(() => { const m = window.hotspot.map; window.__t = setInterval(() => m.triggerRepaint(), 50); });
  const s = await until(page, 10, 20000);
  const again = asked.filter((a) => asked.filter((b) => b.key === a.key).length > 2).length;
  ok(again > 0, `failed pieces were asked for again (${again} requests)`);
  ok(s.n[10] === 1, `every failed piece came in the end ${str(s)}`);
  ok(!errors.length, `the map kept drawing meanwhile: ${errors.length} errors ${[...new Set(errors)].join('; ')}`);
  await ctx.close();
}
await browser.close(); chart.close(); app.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);

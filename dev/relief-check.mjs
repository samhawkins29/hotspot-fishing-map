// Shaded relief: tile math, files, the layer switch, tapped card and offline list. node dev/relief-check.mjs [--shots dir]
// Needs Playwright.
import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { levelsFor, piecesFor, decodeSurvey } from '../js/relief.js';
import { reliefFiles } from '../js/offline.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', '');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// files
const ix = JSON.parse(readFileSync('data/relief/index.json', 'utf8'));
const have = new Set(readdirSync('data/relief'));
ok(ix.files.length > 1000 && ix.files.every((f) => have.has(f)) && have.size === ix.files.length + 2, `index.json lists every picture (${ix.files.length}), no strays`);
const raw = gunzipSync(readFileSync(`data/relief/${ix.survey.file}`));
ok(raw.length === ix.survey.width * ix.survey.height, 'survey.bin is the size index.json says');
const years = [...new Set(raw)].filter((v) => v > 1).map((v) => decodeSurvey(v).year);
ok(Math.min(...years) >= 2000 && Math.max(...years) <= new Date().getFullYear(), `surveys are from ${Math.min(...years)} to ${Math.max(...years)}: nothing older is shaded`);

// tile math
ok(levelsFor(7).join() === '9' && levelsFor(11).join() === '11' && levelsFor(13).join() === '11,13' && levelsFor(14).join() === '11,13,14', 'coarse pictures far out, fine ones close in');
{
  const [p] = piecesFor(13, 4 * 560 + 1, 4 * 840, 13);
  ok(p.name === '13_560_840' && p.sx === 256 && p.sy === 0 && p.size === 256, 'a zoom 13 tile is 256 px of its level 13 picture');
  ok(piecesFor(5, 8, 13, 9).length === 16, 'a zoom 5 tile takes 16 level 9 pictures');
  ok(piecesFor(14, 4483, 6720, 11).every((q) => q.name === '11_140_210' && q.size === 32), 'a zoom 14 tile over a level 11 picture');
}
const near = reliefFiles(ix.files, [-81.7, 24.45, -81.5, 24.6]);
ok(near.length > 3 && near.length < 12 && near.every((f) => f.startsWith('14_')), `Download this area adds the closest-in pictures in the box (${near.length} off Key West)`);

// in the app
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = p === '/' ? '/index.html' : p;
  try { const b = await readFile(join('.', f)); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
async function run(name, ctx) {
  const c = await browser.newContext({ serviceWorkers: 'block', ...ctx });
  await c.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); });
  const page = await c.newPage(), errors = [], asked = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => { if (r.url().includes('/data/relief/')) asked.push(r.url()); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map?.getLayer('structures-circle'), null, { timeout: 30000 });
  await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent) && b.offsetParent)?.click(); });
  ok(!(await page.evaluate(() => !!window.hotspot.map.getLayer('relief'))) && !asked.length, `${name}: off to start with, nothing downloaded`);
  await page.evaluate(() => { window.hotspot.map.jumpTo({ center: [-81.65, 24.5], zoom: 12.5 }); });
  await page.evaluate(() => { document.querySelector('#btn-layers').click(); });
  await page.waitForSelector('.sp-section[data-sid="map"] .sp-head', { state: 'attached', timeout: 30000 });
  await page.evaluate(() => { document.querySelector('.sp-section[data-sid="map"] .sp-head[aria-expanded="false"]')?.click(); }); // starts folded
  await page.waitForSelector('.sp-item[data-id="relief"] input[type=checkbox]', { state: 'attached', timeout: 30000 });
  await page.evaluate(() => { document.querySelector('.sp-item[data-id="relief"] input[type=checkbox]').click(); });
  await page.waitForFunction(() => window.hotspot.map.getLayer('relief'), null, { timeout: 10000 });
  ok(/no detailed survey/i.test(await page.evaluate(() => document.querySelector('#layers-panel').innerText)), `${name}: the panel says blank water is not flat bottom`);
  await page.waitForFunction(() => window.hotspot.map.isSourceLoaded('relief'), null, { timeout: 30000 });
  ok(asked.some((u) => /13_/.test(u)) && await page.evaluate(() => {
    const ids = window.hotspot.map.getStyle().layers.map((l) => l.id);
    return ids.indexOf('relief') > ids.indexOf('chart') && ids.indexOf('relief') < ids.indexOf('contours-line') && ids.indexOf('relief') < ids.indexOf('structures-circle');
  }), `${name}: on, over the chart and under the depth lines and reef dots`);
  await page.evaluate(() => { document.querySelector('#btn-layers').click(); });
  await page.waitForTimeout(500);
  const tap = async (lon, lat) => {
    await page.evaluate(([x, y]) => { const m = window.hotspot.map; m.jumpTo({ center: [x, y], zoom: 13 }); const pt = m.project([x, y]); m.fire('click', { point: pt, lngLat: m.unproject(pt), originalEvent: new MouseEvent('click') }); }, [lon, lat]);
    await page.waitForTimeout(1500);
    return page.evaluate(() => [...document.querySelectorAll('dt')].find((d) => d.textContent === 'Relief' && d.offsetParent)?.nextElementSibling.textContent || '');
  };
  const a = await tap(-81.62, 24.49), b = await tap(-80.876, 30.43);
  ok(/^Surveyed 20\d\d/.test(a), `${name}: tapped card off Key West: ${a}`);
  ok(/^No detailed survey/.test(b), `${name}: tapped card off Mayport, 1973 soundings: ${b}`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `relief-card-${name}.png`) });
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  await c.close();
}
await run('tablet', { viewport: { width: 1280, height: 800 } });
await run('phone', devices['iPhone 15']);
await browser.close();
server.close();
console.log(fails ? `${fails} failed` : 'All good');
process.exit(fails ? 1 : 0);

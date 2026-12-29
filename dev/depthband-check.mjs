// Highlight a depth range: the range rules, then the layer in a browser. node dev/depthband-check.mjs [--shots dir]  Needs Playwright.
import { pressMap } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { bandFor, stepOf, tidy } from '../js/depthband.js';

const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const rules = JSON.parse(await readFile('data/hotspot-rules.json'));
const raw = (id) => rules.species.find((s) => s.id === id);
for (const s of rules.species) { const b = bandFor(s, 'NE'); if (!b || b.hi <= b.lo || b.lo < 0) ok(false, `${s.id} has no usable depth`); }
const snap = raw('red_snapper'), ne = snap.depth_ft_by_region.NE, sw = snap.depth_ft_by_region.SW;
ok(bandFor(snap, 'NE').lo === ne.opt_min && bandFor(snap, 'SW').hi === sw.opt_max && bandFor(snap, 'KEYS').lo === snap.depth_ft.opt_min, 'a fish uses its own region\'s depth when the rules have one');
ok(bandFor(null, 'NE') === null && bandFor({ depth_ft: { opt_min: 5, opt_max: null } }, 'NE') === null, 'no depth, no range');
ok(tidy(-5, 9999).hi === 4000 && tidy(-5, 50).lo === 0 && tidy(100, 100, 'hi').lo === 95 && stepOf(90) === 10 && stepOf(700) === 100, 'ranges stay sensible');

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = p === '/' ? '/index.html' : p;
  try { const b = await readFile(join('.', f)); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
async function run(name, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.locator('button:has-text("I agree")').first().click();
  await page.waitForSelector('.sp-section[data-sid="map"] .sp-head', { state: 'attached', timeout: 40000 });
  await page.evaluate(() => { document.querySelector('.sp-section[data-sid="map"] .sp-head[aria-expanded="false"]')?.click(); }); // starts folded
  await page.waitForFunction(() => window.hotspot?.getHotspots?.() && document.querySelector('.sp-item[data-id="depthband"]'), null, { timeout: 40000 });
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-80.5, 30.2], zoom: 9.3 }));
  const row = page.locator('#layers-panel .sp-item[data-id="depthband"]'), box = row.locator('.db-box'), now = box.locator('.db-now');
  const shown = () => page.evaluate(() => { const m = window.hotspot.map; return !!m.getLayer('depthband') && m.getLayoutProperty('depthband', 'visibility') !== 'none'; });
  await pressMap(page, 'btn-layers');
  ok(!(await shown()) && !(await box.isVisible()), `${name}: off to start, no controls in the way`);
  await row.locator('input[type=checkbox]').check();
  ok(await shown() && await box.isVisible(), `${name}: on shows the layer and the controls`);
  // colored pixels only where our own depth is inside the range
  const audit = () => page.evaluate(async () => {
    const m = window.hotspot.map, { depthFine } = await import('./js/bathy.js');
    const { lo, hi } = JSON.parse(localStorage.getItem('hotspot.depthband.v1') || '{"lo":100,"hi":200}');
    const st = m.getStyle().layers.map((l) => l.id).filter((id) => id !== 'depthband' && m.getLayoutProperty(id, 'visibility') !== 'none');
    for (const id of st) m.setLayoutProperty(id, 'visibility', 'none');
    m.setPaintProperty('depthband', 'raster-opacity', 1);
    await new Promise((r) => { m.once('idle', r); m.triggerRepaint(); });
    const cv = m.getCanvas(), k = cv.width / cv.clientWidth, c2 = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }).getContext('2d');
    await new Promise((r) => { m.once('render', () => { c2.drawImage(cv, 0, 0); r(); }); m.triggerRepaint(); });
    let good = 0, bad = 0, lit = 0;
    for (let i = 1; i < 24; i++) for (let j = 1; j < 16; j++) {
      const x = cv.clientWidth * i / 24, y = cv.clientHeight * j / 16, p = m.unproject([x, y]), { ft } = await depthFine(p.lng, p.lat);
      const px = c2.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data, on = px[0] < 60 && px[1] > 170 && px[2] < 120;
      if (ft != null && Math.min(Math.abs(ft - lo), Math.abs(ft - hi)) < 3) continue; // on the edge, either is fine
      lit += on; (on === (ft != null && ft >= lo && ft <= hi) ? good++ : bad++);
    }
    for (const id of st) m.setLayoutProperty(id, 'visibility', 'visible');
    m.setPaintProperty('depthband', 'raster-opacity', 0.5);
    return { good, bad, lit };
  });
  const a = await audit();
  ok(a.lit > 20 && a.bad <= 3, `${name}: it lights up the right water (${a.good} spots right, ${a.bad} wrong, ${a.lit} lit)`);
  // follow a fish, then set your own
  await page.evaluate(async () => { const h = window.hotspot.getHotspots(); await h.setSelected(['red_snapper']); h.item.setOn(true); });
  await page.waitForFunction((t) => document.querySelector('.db-now')?.textContent.includes(t), `${ne.opt_min} to ${ne.opt_max} ft`);
  ok(/best depth for Red snapper/i.test(await now.innerText()), `${name}: follows the fish on the map (${await now.innerText()})`);
  if (SHOTS) { await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(3000); await page.screenshot({ path: `${SHOTS}/${name}-band.png` }); }
  await box.locator('input[data-end="lo"]').fill('90');
  await box.locator('.db-step[data-end="hi"][data-dir="-1"]').click();
  const t = await now.innerText();
  ok(/^90 to 190 ft$/.test(t.trim()), `${name}: a typed number and a tap both count (${t})`);
  const b = await audit();
  ok(b.lit > 5 && b.bad <= 3, `${name}: the map follows (${b.good} right, ${b.bad} wrong)`);
  await box.locator('[data-fish="red_snapper"]').click();
  ok(/Red snapper/i.test(await now.innerText()), `${name}: one tap goes back to the fish`);
  if (SHOTS) { await page.click('#layers-panel .close-btn'); await page.waitForTimeout(2000); await page.screenshot({ path: `${SHOTS}/${name}-band-map.png` }); await pressMap(page, 'btn-layers'); }
  await page.reload();
  await page.waitForFunction(() => window.hotspot?.map.getLayer('depthband'), null, { timeout: 30000 });
  ok(await shown(), `${name}: still on after a restart`);
  ok(!errors.length, `${name}: no page errors ${errors.join('; ')}`);
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('phone', { width: 390, height: 844 })].map((p) => p.catch((e) => ok(false, e.message.slice(0, 400)))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);

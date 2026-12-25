// Tapped depths on the card: held to NOAA's chart, the average beside it, the steep bottom warning. node dev/depth-card-check.mjs [--shots dir]
// The numbers themselves are checked by dev/bathy-check.mjs. Needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const i = process.argv.indexOf('--shots'), SHOTS = i > 0 ? process.argv[i + 1] : '';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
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
  const page = await c.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map?.getLayer('structures-circle'), null, { timeout: 30000 });
  await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent) && b.offsetParent)?.click(); });
  const tap = async (lon, lat) => {
    const at = [lon, lat], move = () => page.evaluate(([x, y]) => { const m = window.hotspot.map; m.jumpTo({ center: [x, y], zoom: 13 }); const pt = m.project([x, y]); m.fire('click', { point: pt, lngLat: m.unproject(pt), originalEvent: new MouseEvent('click') }); }, at);
    for (let n = 0; n < 8; n++) { // tap again until the depth tile is in, however slow this machine is
      await move(); await page.waitForTimeout(1500);
      if (!(await page.evaluate(() => /half-mile average|No data/.test(document.querySelector('#info-body').textContent)))) break;
    }
    return page.evaluate(() => {
      const card = document.querySelector('#info-body'), fact = [...card.querySelectorAll('.sc-facts div')].find((d) => d.querySelector('dt').textContent === 'Depth');
      const warn = card.querySelector('.depth-steep');
      return { depth: fact.querySelector('dd').firstChild.textContent, sub: fact.querySelector('small')?.textContent || '', warn: warn?.offsetParent ? warn.textContent : '', all: card.textContent, wide: warn ? warn.getBoundingClientRect().right - card.getBoundingClientRect().right : 0 };
    });
  };
  const edge = await tap(-81.3742, 30.3925); // beside the St. Johns bar channel (middle of a depth square, so rounding cannot move it to the next)
  ok(/^~2\d ft$/.test(edge.depth) && /^averages ~3\d ft around here$/.test(edge.sub), `${name}: channel side: ${edge.depth}, ${edge.sub}`);
  ok(/Steep bottom here/.test(edge.warn) && /10 to 20 ft off/.test(edge.warn), `${name}: and it warns that the depth and the lines can be off`);
  ok(/held to what NOAA's chart shows here/.test(edge.all) && edge.wide <= 0, `${name}: "See more" says where the number comes from, nothing sticks out`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `depth-card-${name}.png`) });
  await tap(-86.4224, 30.3142); // charted obstruction off Destin, 2 ft over it
  const danger = await page.waitForSelector('#info-body .depth-danger', { timeout: 10000 }).then((e) => e.textContent(), () => '');
  ok(/^Charted obstruction .*only 2 ft of water over it at low tide/.test(danger), `${name}: ${danger}`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `danger-card-${name}.png`) });
  await page.waitForTimeout(500);
  await tap(-80.0490, 26.8951); // a fish haven, with the fish haven layer off as it is when the app opens
  const haven = await page.waitForFunction(() => document.querySelector('#info-body .depth-danger')?.textContent.match(/fish haven.*/)?.[0], null, { timeout: 10000 }).then((h) => h.jsonValue(), () => '');
  ok(/as high as 6 ft below the surface/.test(haven) && !(await page.evaluate(() => window.hotspot.viewState().layers.reefzones.on)), `${name}: ${haven}`);
  const flat = await tap(-81.0608, 30.3508);
  ok(/^~\d\d ft$/.test(flat.depth) && !flat.sub && !flat.warn, `${name}: flat bottom off Mayport: ${flat.depth}, no warning`);
  const deep = await tap(-79.6, 30.2);
  ok(/^~\d,\d{3} ft$/.test(deep.depth) && !deep.sub && !deep.warn, `${name}: past the shelf: ${deep.depth}`);
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  await c.close();
}
await Promise.all([run('tablet', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }), run('phone', devices['iPhone 15'])]);
await browser.close();
server.close();
console.log(fails ? `${fails} failed` : 'All good');
process.exit(fails ? 1 : 0);

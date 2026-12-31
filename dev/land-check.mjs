// Roads, towns and state lines on land (data/land.json, data/land-near.json, data/west/land.json): right places, right side, and they show.
//   node dev/land-check.mjs      Needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const ROOT = new URL('..', import.meta.url).pathname;
const near = JSON.parse(readFileSync(join(ROOT, 'data/land-near.json'))).features, west = JSON.parse(readFileSync(join(ROOT, 'data/west/land.json'))).features, all = [...near, ...west];
const km = (x, y, a, b) => { // point to a piece of line
  const k = Math.cos(y * Math.PI / 180), px = (x - a[0]) * k, py = y - a[1], dx = (b[0] - a[0]) * k, dy = b[1] - a[1], t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - t * dx, py - t * dy) * 110.57;
};
const away = (lines, x, y) => { let m = 1e9; for (const f of lines) { const c = f.geometry.coordinates; for (let i = 1; i < c.length; i++) m = Math.min(m, km(x, y, c[i - 1], c[i])); } return m; };

{ // roads: the ones that go to the water pass the towns they are known for
  const town = (n, st) => all.find((f) => f.properties.n === n && f.properties.st === st)?.geometry.coordinates;
  for (const [n, st, road, far] of [['Biloxi', 'MS', 'US 90', 2], ['Gulf Shores', 'AL', 'AL 59', 2], ['Dauphin Island', 'AL', 'AL 193', 4], ['Grand Isle', 'LA', 'LA 1', 1], ['Venice', 'LA', 'LA 23', 3], ['Cocodrie', 'LA', 'LA 56', 2],
    ['Port Aransas', 'TX', 'TX 361', 2], ['Galveston', 'TX', 'I-45', 4], ['Jamaica Beach', 'TX', 'FM 3005', 1.5], ['Brunswick', 'GA', 'US 17', 3], ['Savannah', 'GA', 'I-16', 4], ['Darien', 'GA', 'US 17', 1.5]]) {
    const at = town(n, st), d = at && away(all.filter((f) => f.properties.r === road), ...at);
    ok(at && d < far, `${road} goes to ${n}, ${st} (${at ? `${d.toFixed(1)} km` : 'no such town'})`);
  }
  ok(!all.some((f) => f.properties.n && !f.properties.st), 'every town says its state, for the search list');
  const bad = all.filter((f) => f.properties.k && (!'itus'.includes(f.properties.k) || !f.properties.r)).length;
  ok(!bad, 'every road has a kind and a name');
  ok(near.filter((f) => f.properties.k).every((f) => f.geometry.coordinates.every((c) => c[0] >= -88.5)) && west.every((f) => [f.geometry.coordinates].flat(f.geometry.type === 'Point' ? 0 : 1).every((c) => c[0] <= -88.5)), 'the two files meet at 88.5 W and do not overlap');
}
{ // state lines
  const lines = near.filter((f) => f.properties.b);
  ok(lines.length === 8 && !west.some((f) => f.properties.b || f.properties.s), `7 state lines and the Mexican border, all in the file read first (${lines.length})`);
  for (const [n, x, y, far] of [['Flora-Bama, Florida / Alabama', -87.518, 30.28, 0.5], ['31 N, Florida / Alabama', -86.5, 31, 1.5], ['Interstate 95, Florida / Georgia', -81.65, 30.745, 2], ['Interstate 10, Texas / Louisiana', -93.705, 30.13, 2.5], ['Sabine Pass', -93.84, 29.7, 1.5], ['Interstate 10, Mississippi / Louisiana', -89.61, 30.36, 12], ['Gateway bridge, Brownsville', -97.496, 25.898, 1.5]]) {
    const d = away(lines, x, y); ok(d < far, `line at ${n}: ${d.toFixed(1)} km`);
  }
  // names: 30 pixels to its own side must be the state it names, for the places the app itself knows
  const side = { left: [1, 0], 'bottom-left': [1, 1], bottom: [0, 1], 'bottom-right': [-1, 1], right: [-1, 0], 'top-right': [-1, -1], top: [0, -1], 'top-left': [1, -1] };
  const names = near.filter((f) => f.properties.s), code = { FL: 'Florida', AL: 'Alabama', MS: 'Mississippi', LA: 'Louisiana', TX: 'Texas' };
  ok(names.length > 150 && names.every((f) => side[f.properties.a]), `${names.length} state names, each with a side`);
  const count = {}; for (const f of names) count[f.properties.s] = (count[f.properties.s] || 0) + 1;
  console.log('     ', JSON.stringify(count));
  // the towns are the judge: the nearest town on the word's side is in that state
  const towns = [...all.filter((f) => f.properties.n), ...JSON.parse(readFileSync(join(ROOT, 'data/land.json'))).features.filter((f) => f.properties.n).map((f) => ({ ...f, properties: { ...f.properties, st: 'FL' } }))];
  const full = { ...code, GA: 'Georgia', SC: 'South Carolina' };
  let right = 0, wrong = 0;
  for (const f of names) {
    if (f.properties.z < 9 || f.properties.s === 'Mexico') continue;
    const [x, y] = f.geometry.coordinates, [a, b] = side[f.properties.a], cut = lines.filter((l) => away([l], x, y) < 0.1);
    for (const t of towns) {
      const [u, v] = t.geometry.coordinates, dx = (u - x) * Math.cos(y * Math.PI / 180), dy = v - y, d = Math.hypot(dx, dy) * 110.57;
      if (d > 4 || d < 1 || (dx * a + dy * b) / Math.hypot(dx, dy) / Math.hypot(a, b) < 0.8) continue;
      // the straight way from the line to the town must not cross the line again
      let over = false;
      for (let i = 1; i < 20 && !over; i++) if (i > 3 && away(cut, x + (u - x) * i / 20, y + (v - y) * i / 20) < 0.15) over = true;
      if (!over) { if (full[t.properties.st] === f.properties.s) right++; else { wrong++; console.log('      ', f.properties, f.geometry.coordinates, t.properties); } }
    }
  }
  ok(right > 20 && !wrong, `state names stand on the side of that state's towns (${right} right, ${wrong} wrong)`);
}

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u;
  try { const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(Object.entries({ tablet: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } }).map(async ([size, viewport]) => {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.calm.v1', '1'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [], asked = [];
  page.on('request', (q) => asked.push(new URL(q.url()).pathname));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text())) errors.push(m.text()); });
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.ocean, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  const seen = async (lon, lat, zoom, layers) => {
    await page.evaluate(([c, z]) => window.hotspot.map.jumpTo({ center: c, zoom: z }), [[lon, lat], zoom]);
    await page.waitForTimeout(3000);
    return page.evaluate((l) => [...new Set(window.hotspot.map.queryRenderedFeatures({ layers: l }).map((f) => f.properties.s || f.properties.r || f.properties.n || 'line'))], layers);
  };
  ok(asked.some((p) => p.endsWith('/data/land-near.json')) && !asked.some((p) => p.endsWith('/data/west/land.json')), `${size}: Georgia and Alabama come at the start, the west does not`);
  const ga = await seen(-81.65, 30.76, 10, ['land-road', 'land-state', 'land-state-label']);
  ok(['I-95', 'line', 'Florida', 'Georgia'].every((n) => ga.includes(n)), `${size}: Florida / Georgia line, both names, Interstate 95 (${ga})`);
  const ms = await seen(-89.6, 30.35, 9.6, ['land-road', 'land-state', 'land-state-label', 'land-town']);
  ok(['I-10', 'line', 'Louisiana', 'Mississippi', 'Slidell'].every((n) => ms.includes(n)), `${size}: Mississippi / Louisiana (${ms.slice(0, 12)})`);
  await page.evaluate(() => document.querySelector('[data-layer="land"]')?.click());
  await page.waitForTimeout(800);
  const vis = () => page.evaluate(() => ['land-road', 'land-road-casing', 'land-road-label', 'land-town', 'land-state', 'land-state-casing', 'land-state-label'].filter((l) => window.hotspot.map.getLayoutProperty(l, 'visibility') !== 'none'));
  const off = await vis();
  ok(!off.length, `${size}: one switch turns all of it off (${off})`);
  ok(!errors.length, `${size}: no errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}));
await browser.close(); server.close();
console.log(fails ? `\n${fails} land check(s) failed` : '\nAll land checks passed');
process.exit(fails ? 1 : 0);

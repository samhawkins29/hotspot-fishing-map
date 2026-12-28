// The position box while the boat moves: depth, and a line for a charted wreck, rock or obstruction close by. Also: depth tiles that got a
// new name in a weekly update never leave the bare average.   node dev/position-box-check.mjs [--shots dir]      Needs Playwright.
import { startGps } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const i = process.argv.indexOf('--shots'), SHOTS = i > 0 ? process.argv[i + 1] : '';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = p === '/' ? '/index.html' : p;
  try { const b = await readFile(join('.', f)); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const URL0 = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
const FLAT = [-81.0608, 30.3508], WRECK = [-82.94783, 27.9773], OBSTR = [-86.4224, 30.3142], HAVEN = [-80.0490, 26.8951], BOTH = [-85.6069, 30.1035]; // BOTH: one with no charted depth, and known ones

async function open(at, size, big, before) {
  const c = await browser.newContext({ serviceWorkers: 'block', viewport: size, deviceScaleFactor: 2, permissions: ['geolocation'], geolocation: { longitude: at[0], latitude: at[1], accuracy: 5 } });
  await c.addInitScript(() => localStorage.setItem('hotspot.tour.v1', 'done'));
  const page = await c.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await before?.(page);
  await page.goto(URL0);
  await page.waitForFunction(() => window.hotspot?.map?.getLayer('structures-circle'), null, { timeout: 40000 });
  await page.evaluate((b) => { [...document.querySelectorAll('button')].find((x) => /agree/i.test(x.textContent) && x.offsetParent)?.click(); if (b) document.documentElement.style.fontSize = b; }, big);
  await startGps(page);
  const go = async ([lon, lat], accuracy = 5) => { // a boat reports every second or so: send the same place a few times
    for (let n = 0; n < 6; n++) { await c.setGeolocation({ longitude: lon + n * 1e-7, latitude: lat, accuracy }); await page.waitForTimeout(400); }
    await page.waitForSelector('.ro-nav', { timeout: 20000 }); // the first fix can take a while on a busy machine
    return page.evaluate(() => ({ nav: document.querySelector('.ro-nav')?.textContent || '', danger: [...document.querySelectorAll('.ro-danger')].map((e) => e.textContent).join(' + ') }));
  };
  return { c, page, errors, go };
}

async function run(name, size, big) {
  const { c, page, errors, go } = await open(FLAT, size, big);
  const flat = await go(FLAT);
  ok(/~\d+ ft/.test(flat.nav) && !flat.danger, `${name}: open water: ${flat.nav}, no warning`);
  for (const [at, want] of [[WRECK, /^⚠ Wreck here · 5 ft over it$/], [OBSTR, /^⚠ Obstruction .*· 2 ft over it$/], [HAVEN, /^⚠ Fish haven here · 6 ft minimum$/], [BOTH, /^⚠ \w+ .*· depth unknown \+ ⚠ \w+ .*· \d+ ft over it$/]]) {
    const r = await go(at);
    ok(want.test(r.danger), `${name}: ${r.nav} | ${r.danger}`);
    if (SHOTS && (at === WRECK || at === BOTH)) await page.screenshot({ path: join(SHOTS, `position-box-${at === BOTH ? 'two-' : ''}${name}.png`) });
  }
  ok(/ near · /.test((await go(WRECK, 200)).danger), `${name}: a rough GPS fix says "near", not a distance`);
  // with Go To on: box, its bar and the man overboard button apart, all on the screen
  await go(BOTH); // two warning lines, the tallest the box gets
  await page.evaluate(([x, y]) => { const m = window.hotspot.map; m.jumpTo({ center: [x, y], zoom: 12 }); const pt = m.project([x, y]); m.fire('click', { point: pt, lngLat: m.unproject(pt), originalEvent: new MouseEvent('click') }); }, [-85.62, 30.09]);
  await page.locator('#info-sheet button:has-text("Go to")').first().click({ timeout: 15000 });
  await page.waitForTimeout(700);
  const bad = await page.evaluate(() => {
    const vis = ['#gps-readout', '#goto-bar', '#btn-mob', '.gear-btn', '#rail'].map((s) => [s, document.querySelector(s)]).filter(([, e]) => e?.offsetParent !== undefined && e && !e.hidden && e.getClientRects().length).map(([s, e]) => [s, e.getBoundingClientRect()]);
    const out = vis.filter(([, r]) => r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([s]) => `${s} off screen`);
    for (const [a, p] of vis) for (const [b, q] of vis) if (a < b && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`${a} on ${b}`);
    if (!vis.some(([s]) => s === '#goto-bar')) out.push('no Go To bar');
    return out;
  });
  ok(!bad.length, `${name}: with Go To on, nothing overlaps or runs off ${bad.join(', ')}`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `position-box-goto-${name}.png`) });
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  await c.close();
}

/** A week later the cut for the chart has a new name. The old one is on the device, the new one can't be had. */
async function renamed() {
  const { c, page } = await open(FLAT, { width: 1280, height: 800 });
  const r = await page.evaluate(async () => {
    const real = window.fetch, ix = await (await real('data/bathy/index.json')).json();
    const old = ix.safe.find((t) => t.r === 0 && t.c === 6) || ix.safe[0], own = ix.tiles.find((t) => t.r === old.r && t.c === old.c)?.f;
    const at = [ix.west + old.c, ix.north - old.r];
    const ask = async (tag, over) => {
      window.fetch = (u, o) => { const g = over(String(u)); return g === undefined ? real(u, o) : Promise.resolve(g); };
      const m = await import(`./js/bathy.js?${tag}`), out = [];
      for (let k = 0; k < 40; k++) { // the first answer can be the coarse grid while the tile loads
        const v = await m.depthFine(at[0] + 0.02 + (k % 20) * 0.048, at[1] - 0.5);
        if (!v.fine && k < 20) { await new Promise((q) => { setTimeout(q, 100); }); }
        if (k >= 20) out.push([v.ft, v.held]);
      }
      window.fetch = real;
      return JSON.stringify(out);
    };
    const gone = old.f.replace(/_\w{6}\.bin/, '_ffffff.bin'), miss = () => new Response('', { status: 404 });
    const later = { ...ix, safe: ix.safe.map((t) => (t === old ? { ...t, f: gone } : t)) };
    let asked = 0;
    const good = await ask('a', () => undefined);
    const open = await ask('b', (u) => (u.endsWith('index.json') && !asked++ ? new Response(JSON.stringify(later)) : u.endsWith(gone) ? miss() : undefined));
    const c1 = await caches.open('data-v1');
    await c1.put(new URL(`data/bathy/${old.f}`, location.href).href, await real(`data/bathy/${old.f}`));
    const noSignal = (u) => (u.endsWith('index.json') ? new Response(JSON.stringify(later)) : u.endsWith(gone) ? miss() : undefined);
    const saved = await ask('c', noSignal);
    await c1.put(new URL(`data/bathy/b_${old.r}_${old.c}_eeeeee.bin`, location.href).href, new Response('x'));
    const mixed = await ask('d', noSignal);
    return { good, open, saved, mixed, own };
  });
  ok(/true/.test(r.good) && /[1-9]/.test(r.good), 'depths held to the chart load');
  ok(r.open === r.good, 'app left open over an update: takes the new tile name from the site');
  ok(r.saved === r.good, 'no signal after an update: last week\'s tile, not the bare average');
  ok(!r.own || !/true/.test(r.mixed), 'but not when the averages changed too');
  await c.close();
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('phone', { width: 390, height: 844 })]);
/** The averages are on the device, the cuts for the chart are not: every place that shows the depth has to say it is an average. */
async function onlyAverage() {
  const { c, page, go } = await open(FLAT, { width: 390, height: 844 }, '', (p) => p.route(/bathy\/s_/, (r) => r.abort()));
  const { nav } = await go([-81.3742, 30.3925]);
  ok(/ · avg ~3\d ft$/.test(nav), `no cut for the chart: the box says it is an average: ${nav}`);
  const sub = await page.evaluate(async () => {
    const m = window.hotspot.map; m.jumpTo({ center: [-81.3742, 30.3925], zoom: 13 });
    const pt = m.project([-81.3742, 30.3925]); m.fire('click', { point: pt, lngLat: m.unproject(pt), originalEvent: new MouseEvent('click') });
    for (let k = 0; k < 60; k++) { const t = [...document.querySelectorAll('#info-body .sc-facts div')].find((d) => d.querySelector('dt').textContent === 'Depth')?.querySelector('small')?.textContent; if (t) return t; await new Promise((q) => { setTimeout(q, 100); }); }
    return '';
  });
  ok(/average/.test(sub), `and so does the card: ${sub}`);
  await c.close();
}
await Promise.all([run('phone-sideways', { width: 844, height: 390 }), run('small-phone-large-text', { width: 360, height: 740 }, '130%')]);
await Promise.all([renamed(), onlyAverage()]);
await browser.close();
server.close();
console.log(fails ? `\n${fails} FAILED` : '\nposition box checks passed');
process.exit(fails ? 1 : 0);

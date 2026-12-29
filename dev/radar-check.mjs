// Rain radar and lightning: the file reader, then the layer in a browser with made-up storms, old pictures and no signal.
// node dev/radar-check.mjs [--shots dir]   Needs Playwright. (dev/mrms-reference.py compares the reader with Python on a real file.)
import { pressMap } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { deflateSync, gzipSync, crc32 } from 'node:zlib';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { decodeMRMS, listUrls, parseList, strikes, RADAR, LIGHTNING } from '../js/mrms.js';
import { ageOf, loopFiles, thin } from '../js/radar.js';
import { colorOf, rainWords } from '../js/radar-colors.js';

const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const MIN = 60000;

// ---- a small NOAA-style file writer: same grid, same packing, every PNG row filter in turn ----
const W = 7000, H = 3500, rowOf = (lat) => Math.round((54.995 - lat) * 100), colOf = (lon) => Math.round((lon + 129.995) * 100);
const chunk = (type, body) => { const t = Buffer.concat([Buffer.from(type), body]), o = Buffer.alloc(body.length + 12); o.writeUInt32BE(body.length); t.copy(o, 4); o.writeUInt32BE(crc32(t) >>> 0, body.length + 8); return o; };
function makeFile(time, valueAt, { ref = -9990, dec = 1, none = -99 } = {}) {
  const raw = Buffer.alloc((W * 2 + 1) * H); let prev = Buffer.alloc(W * 2);
  const blank = Buffer.alloc(W * 2);
  for (let x = 0; x < W; x++) blank.writeUInt16BE(Math.round(none * 10 ** dec - ref), x * 2);
  for (let y = 0; y < H; y++) {
    let cur = blank;
    if (y >= rowOf(32.6) && y <= rowOf(22.9)) { cur = Buffer.from(blank); valueAt(y, (x, v) => cur.writeUInt16BE(Math.round(v * 10 ** dec - ref), x * 2)); }
    const f = y % 5, o = y * (W * 2 + 1); raw[o] = f;
    for (let i = 0; i < W * 2; i++) {
      const a = i > 1 ? cur[i - 2] : 0, u = prev[i], c = i > 1 ? prev[i - 2] : 0;
      const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      raw[o + 1 + i] = cur[i] - [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
    }
    prev = cur;
  }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W); hd.writeUInt32BE(H, 4); hd[8] = 16;
  const z = deflateSync(raw, { level: 1 }), cut = z.length >> 1; // the picture in two pieces, as NOAA's often is
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', hd), chunk('IDAT', z.subarray(0, cut)), chunk('IDAT', z.subarray(cut)), chunk('IEND', Buffer.alloc(0))]);
  const sec = (n, len, fill) => { const s = Buffer.alloc(len); s.writeUInt32BE(len); s[4] = n; fill?.(s); return s; };
  const t = new Date(time);
  const parts = [
    sec(1, 21, (s) => { s.writeUInt16BE(t.getUTCFullYear(), 12); [t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds()].forEach((v, i) => { s[14 + i] = v; }); }),
    sec(3, 72, (s) => { [[30, W], [34, H], [46, 54995000], [50, 230005000], [55, 20005001], [59, 299994998], [63, 10000], [67, 10000]].forEach(([o, v]) => s.writeUInt32BE(v, o)); }),
    sec(5, 21, (s) => { s.writeUInt32BE(W * H, 5); s.writeUInt16BE(41, 9); s.writeFloatBE(ref, 11); s.writeUInt16BE(dec, 17); s[19] = 16; }),
    sec(6, 6, (s) => { s[5] = 255; }),
    Buffer.concat([sec(7, 5, (s) => s.writeUInt32BE(5 + png.length)), png]),
  ];
  const head = Buffer.alloc(16); head.write('GRIB'); head[7] = 2;
  return gzipSync(Buffer.concat([head, ...parts, Buffer.from('7777')]), { level: 1 });
}
// a storm: heavy core, moderate ring, light edge; and a corner the radar can't see
const storm = (lat, lon) => (y, set) => {
  const dy = y - rowOf(lat), cx = colOf(lon);
  if (Math.abs(dy) <= 40) for (let dx = -40; dx <= 40; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, d <= 10 ? 55 : d <= 25 ? 45 : 25); }
  if (y > rowOf(23.6)) for (let x = colOf(-88.5); x < colOf(-87); x++) set(x, -999);
};

// ---- the reader ----
const t0 = Date.UTC(2026, 7, 15, 22, 58, 41);
const g = await decodeMRMS(makeFile(t0, storm(29.505, -80.005)));
const at = (gr, lat, lon) => gr.data[Math.round((gr.north - lat) * 100) * gr.width + Math.round((lon - gr.west) * 100)];
ok(g.time === t0 && g.width === 1750 && g.height === 950 && Math.abs(g.north - 32.495) < 1e-6 && Math.abs(g.west + 93.995) < 1e-6, 'reads the time and cuts out Florida');
ok(at(g, 29.505, -80.005) === 55 && at(g, 29.605, -80.005) === 55 && at(g, 29.615, -80.005) === 45 && at(g, 29.505, -79.605) === 25 && at(g, 29.505, -79.595) === -99 && at(g, 23.105, -88.005) === -999, 'every storm edge lands on the right cell');
let n = 0; for (const v of g.data) n += v > 0;
ok(n === 81 * 81, `no stray echoes (${n} cells)`);
const calm = await decodeMRMS(await readFile('dev/samples/mrms/lightning-none-20261229-195600.grib2.gz'));
ok(calm.data.every((v) => v === -1) && !strikes(calm).length && calm.time === Date.UTC(2026, 11, 29, 19, 56), 'a day with no lightning in the whole country reads as none, not as a failure');
ok(calm.west < -88.7 && calm.south < 25 && calm.north > 31, 'it covers the water off Destin past the farthest rig');
const real = await readFile('dev/samples/mrms/lightning-20260815-235900.grib2.gz'), l = await decodeMRMS(real);
ok(l.time === Date.UTC(2026, 7, 15, 23, 59, 0) && strikes(l).length / 2 === 267, 'a real NOAA lightning file: 267 cells with strikes off and over Florida, same as Python');
for (const [bad, why] of [[real.subarray(0, 9000), 'half a file'], [gzipSync('<html>busy</html>'), 'an error page']]) ok(await decodeMRMS(bad).then(() => false, () => true), `${why} is refused, not drawn`);
const midnight = Date.UTC(2026, 11, 25, 0, 10);
ok(listUrls(RADAR, midnight - 40 * MIN, midnight).length === 2 && /20261224-233000/.test(listUrls(RADAR, midnight - 40 * MIN, midnight)[0]), 'looks in both days around midnight UTC');
const key = (p, t) => `CONUS/${p}/${new Date(t).toISOString().slice(0, 10).replace(/-/g, '')}/MRMS_${p}_${new Date(t).toISOString().slice(0, 19).replace(/-|:/g, '').replace('T', '-')}.grib2.gz`;
ok(parseList(`<Key>${key(RADAR, t0)}</Key>`)[0].time === t0, 'reads file times from the list');
const files = Array.from({ length: 22 }, (_, i) => ({ time: t0 + i * 2 * MIN }));
ok(loopFiles(files).map((f) => (files.at(-1).time - f.time) / MIN).join() === '30,20,10,0' && loopFiles([]).length === 0, 'the replay steps 30, 20, 10 minutes ago, now');
ok(!ageOf(t0, t0 + 15 * MIN).old && ageOf(t0, t0 + 16 * MIN).old && ageOf(t0, t0 + 61 * MIN).gone, 'old after 15 minutes, off the map after an hour');
ok(thin([-80.01, 29.01, -80.011, 29.011, -79, 29]).length === 2, 'bolts thin out');
ok(colorOf(14) === null && colorOf(-99) === null && colorOf(-999) && rainWords(55).startsWith('Heavy') && rainWords(12) === 'No rain on radar', 'colors and words follow the NWS scale');

// ---- the layer ----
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
  const start = Math.floor(Date.now() / 1000) * 1000 - 3 * MIN;
  const NOAA = { up: true, asked: 0 };
  const cache = new Map();
  await ctx.route('https://noaa-mrms-pds.s3.amazonaws.com/**', async (rt) => {
    const u = new URL(rt.request().url()); NOAA.asked++;
    const headers = { 'access-control-allow-origin': '*' };
    if (!NOAA.up) { await rt.abort(); return; }
    if (u.searchParams.has('list-type')) {
      const p = u.searchParams.get('prefix').split('/')[1], after = u.searchParams.get('start-after');
      const keys = [30, 20, 10, 0].map((b) => key(p, start - b * MIN)).filter((k) => k.startsWith(u.searchParams.get('prefix')) && k > after);
      await rt.fulfill({ headers, body: keys.map((k) => `<Key>${k}</Key>`).join('') }); return;
    }
    const k = decodeURIComponent(u.pathname.slice(1)), t = parseList(`<Key>${k}</Key>`)[0].time, back = (start - t) / MIN;
    if (!cache.has(k)) cache.set(k, k.includes(LIGHTNING) ? makeFile(t, (y, set) => { if (y === rowOf(29.505)) set(colOf(-80.005), 0.9); }, { ref: -1000, dec: 3, none: -1 }) : makeFile(t, storm(29.505, -80.005 - back * 0.03)));
    await rt.fulfill({ headers, body: cache.get(k) });
  });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.locator('button:has-text("I agree")').first().click();
  await page.waitForFunction(() => window.hotspot?.radar && document.querySelector('.sp-item[data-id="radar"]'), null, { timeout: 40000 });
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-80.2, 29.5], zoom: 7.4 }));
  const chip = page.locator('.radar-chip'), row = page.locator('#layers-panel .sp-item[data-id="radar"]'), now = row.locator('.rd-now');
  const vis = (id) => page.evaluate((i) => { const m = window.hotspot.map; return !!m.getLayer(i) && m.getLayoutProperty(i, 'visibility') !== 'none'; }, id);
  const says = (re) => page.waitForFunction((s) => new RegExp(s).test(document.querySelector('.radar-chip')?.textContent || ''), re.source);
  ok(NOAA.asked === 0 && !(await chip.isVisible()), `${name}: off to start, nothing downloaded`);
  await pressMap(page, 'btn-layers');
  await row.locator('input[type=checkbox]').check();
  await says(/Radar .*[34] min ago$/);
  ok(await vis('radar') && await vis('lightning'), `${name}: on shows rain and lightning, with the age (${await chip.textContent()})`);
  ok(await page.evaluate(() => { const o = window.hotspot.map.getStyle().layers.map((l) => l.id); return o.indexOf('lightning') > o.indexOf('radar'); }), `${name}: bolts sit on top of the rain`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-radar-row.png` });
  const tap = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.hotspot.radar.tapRow(-80.005, 29.505) + window.hotspot.radar.tapRow(-82, 29.505); return d.textContent; });
  ok(/Heavy rain, maybe hail/.test(tap) && /No rain on radar/.test(tap) && /104 nm|None seen within 100 nm/.test(tap), `${name}: a tap reads the rain and the nearest strike`);
  // the storm on screen is where the file says it is
  const px = await page.evaluate(async () => {
    const m = window.hotspot.map;
    document.querySelector('#layers-panel .close-btn').click();
    for (const l of m.getStyle().layers) if (l.id !== 'radar' && l.id !== 'bg') m.setLayoutProperty(l.id, 'visibility', 'none');
    window.hotspot.radar.item.setOpacity(1);
    const cv = m.getCanvas(), c2 = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }).getContext('2d'), k = cv.width / cv.clientWidth;
    await new Promise((r) => { m.once('idle', r); m.triggerRepaint(); });
    await new Promise((r) => { m.once('render', () => { c2.drawImage(cv, 0, 0); r(); }); m.triggerRepaint(); });
    return [[-80.07, 29.57], [-80, 29.58], [-80, 29.63], [-80, 29.73], [-80, 29.79], [-80, 29.95], [-79.88, 29.5], [-79.62, 29.5], [-79.57, 29.5]].map((p) => { const q = m.project(p); return [...c2.getImageData(Math.round(q.x * k), Math.round(q.y * k), 1, 1).data].slice(0, 3).join(); });
  });
  const red = '225,0,0', org = '255,145,0', grn = '40,200,80';
  ok(px.slice(0, 5).join('|') === [red, red, org, org, grn].join('|') && px[6] === org && px[7] === grn && ![red, org, grn].includes(px[5]) && px[5] === px[8], `${name}: the storm is drawn in the right place (${px.join(' ')})`);
  // replay
  await pressMap(page, 'btn-layers');
  await page.locator('.rd-play').click();
  await says(/earlier/);
  ok(!(await vis('lightning')) && (await page.locator('.rd-play').textContent()).includes('Stop'), `${name}: the replay names each time and hides today's bolts (${await chip.textContent()})`);
  await page.locator('.rd-play').click();
  await says(/min ago/);
  const edge = await page.evaluate(() => [window.hotspot.radar.tapRow(-83.9, 23.8), window.hotspot.radar.tapRow(-75, 24)]);
  ok(/None seen within 48 nm/.test(edge[0]) && /No data here/.test(edge[1]), `${name}: near the edge of the data, a tap claims only as far as it can see`);
  // no signal: the picture ages in plain sight, then goes
  NOAA.up = false;
  await page.clock.fastForward(20 * MIN);
  await says(/^OLD radar/);
  ok(await vis('radar') && await chip.evaluate((e) => e.classList.contains('bad')), `${name}: no signal, 20 minutes on: marked old (${await chip.textContent()})`);
  if (SHOTS) { await page.click('#layers-panel .close-btn'); await page.screenshot({ path: `${SHOTS}/${name}-radar-old.png` }); await pressMap(page, 'btn-layers'); }
  await page.clock.fastForward(45 * MIN);
  await says(/^No radar now/);
  ok(!(await vis('radar')) && !(await vis('lightning')), `${name}: after an hour the old picture is gone (${await now.textContent()})`);
  ok(!(await page.evaluate(() => window.hotspot.radar.tapRow(-80.005, 29.505))), `${name}: and a tap no longer reads it`);
  await row.locator('input[type=checkbox]').uncheck();
  const asked = NOAA.asked;
  await page.clock.fastForward(10 * MIN);
  ok(!(await chip.isVisible()) && NOAA.asked === asked, `${name}: off stops the downloads`);
  // a clock that is behind: the age can't be known, so nothing is drawn
  NOAA.up = true;
  await page.evaluate(() => localStorage.setItem('hotspot.radar.v1', '{"on":true}'));
  await page.clock.setSystemTime(start - 8 * MIN);
  await page.reload();
  await says(/^The clock on this device is wrong/);
  ok(!(await vis('radar')), `${name}: a clock that runs behind never makes an old picture look new`);
  NOAA.up = false;
  // first use with no signal
  await page.evaluate(() => localStorage.setItem('hotspot.radar.v1', '{"on":true}'));
  await page.reload();
  await says(/^No radar: no signal/);
  ok(await chip.evaluate((e) => e.classList.contains('bad')), `${name}: with no signal from the start it says so`);
  ok(!errors.length, `${name}: no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('phone', { width: 390, height: 844 })]);
await browser.close(); server.close();
console.log(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);

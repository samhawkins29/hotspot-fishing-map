// The safety tools on a trip out of Destin with the map still on Mayport: node dev/safety-check.mjs   Needs Playwright.
// "Can I keep it?" uses the water you are in, the float plan says where you leave from and on whose clock, and the anchor alarm says when
// the browser keeps it silent after the app was closed and opened again. No small message covers what to do when someone goes overboard.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
const OFF_DESTIN = { latitude: 30.2, longitude: -86.6, accuracy: 5 };
const ready = (page) => page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
const leave = (page, id) => page.evaluate(async (i) => { (await import('./js/inlets.js')).pickInlet(i); }, id);

async function open({ gps = null, from = null, clock = 'America/New_York', store = {}, size = [800, 1280] }) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: clock, permissions: ['geolocation'], geolocation: gps || undefined });
  await ctx.addInitScript((st) => {
    localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in st) localStorage.setItem(k, st[k]); }
  }, store);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  await page.goto(`http://localhost:${server.address().port}/`);
  await ready(page);
  await page.locator('.safety-ok').click();
  if (from) await leave(page, from);
  if (gps) { await page.evaluate(() => document.getElementById('btn-gps').click()); await page.waitForSelector('#mob-quick:not([hidden])', { timeout: 15000 }); await page.waitForTimeout(800); }
  return { ctx, page };
}

// ---- Can I keep it? ----
async function rules(name, how, want, side) {
  const { ctx, page } = await open(how);
  await page.evaluate(() => document.getElementById('btn-rules').click());
  await page.waitForSelector('#rules-fish option:nth-child(5)', { timeout: 30000, state: 'attached' });
  await page.selectOption('#rules-fish', 'gray_triggerfish');
  const said = () => page.evaluate(() => [document.querySelector('#rules-water').textContent, document.querySelector('#rules-fish-out .fr-head').textContent].join(' '));
  const t = await said();
  ok(t.startsWith(`For ${want}`) && t.includes(side), `rules, ${name}: ${t.replace(/\s+/g, ' ').slice(0, 130)}`);
  if (how.from || how.gps) {
    await page.click('[data-rl-how]');
    ok((await said()).includes('(Atlantic side)'), `rules, ${name}: one tap uses the Atlantic water instead`);
  }
  await ctx.close();
}

// ---- float plan ----
const plan = async (page) => {
  await page.evaluate(() => document.getElementById('tm-floatplan').click());
  await page.waitForSelector('#floatplan-sheet:not([hidden]) #fp-send button');
  const r = await page.evaluate(() => {
    const s = document.getElementById('floatplan-sheet'), v = (k) => s.querySelector(`[data-k="${k}"]`).value;
    s.querySelector('[data-act="preview"]').click();
    return { from: v('from'), leave: v('leave'), back: v('back'), where: v('where'), text: s.querySelector('.fp-preview').textContent };
  });
  await page.click('#floatplan-sheet .close-btn');
  return r;
};
async function floatPlan() {
  const { ctx, page } = await open({ from: 'destin' });
  const a = await plan(page);
  ok(a.from === 'Destin', `float plan: leaves from Destin with the map on Mayport (${a.from})`);
  ok(!/Mayport/.test(a.text), 'float plan: Mayport is nowhere in the message');
  ok(/LEAVING: .* Central time from Destin/.test(a.text) && /BACK BY: .* Central time/.test(a.text) && /heard from us by .* Central time/.test(a.text), 'float plan: every time says Central time');
  await leave(page, 'mayport');
  const b = await plan(page), hour = (x) => Date.parse(x.leave) / 36e5;
  ok(b.from === 'Mayport' && /Eastern time/.test(b.text) && !/Central/.test(b.text), `float plan: follows a new pick (${b.from}, Eastern)`);
  ok(Math.round(hour(b) - hour(a)) === 1, `float plan: the times it filled in move with the clock (${a.leave} and ${b.leave})`);
  await page.evaluate(() => document.getElementById('tm-floatplan').click());
  await page.fill('[data-k="from"]', 'My dock'); await page.fill('[data-k="where"]', 'The reef');
  await page.click('#floatplan-sheet .close-btn');
  await leave(page, 'destin');
  const c = await plan(page);
  ok(c.from === 'My dock' && c.where === 'The reef', `float plan: what you typed stays (${c.from}, ${c.where})`);
  await ctx.close();
}
async function oldPlan() {
  const day = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  const { ctx, page } = await open({ from: 'destin', store: { 'hotspot.floatplan.v1': JSON.stringify({ from: 'Mayport', leave: `${day}T06:00`, back: `${day}T15:00`, where: 'The edge' }) } });
  const a = await plan(page);
  ok(a.from === 'Destin' && a.leave.endsWith('T06:00') && a.where === 'The edge', `float plan: one saved by the older app loses its wrong Mayport and keeps the rest (${a.from}, ${a.leave})`);
  await ctx.close();
}

// ---- a small message still up when someone goes overboard ----
async function covered(name, size) {
  const { ctx, page } = await open({ gps: OFF_DESTIN, size });
  await page.evaluate(() => document.getElementById('btn-from').click());
  await page.fill('.lv-search', 'East Pass');
  await page.locator('.lv-results button').first().click();
  await page.waitForSelector('.onw-toast:not([hidden])', { timeout: 5000 });
  const said = await page.locator('.onw-toast').innerText();
  await page.evaluate(() => { const c = document.createElement('div'); c.className = 'cl-toast'; c.textContent = 'Cobia removed.'; document.body.append(c); document.getElementById('tm-mob').click(); });
  await page.waitForTimeout(500);
  const over = await page.evaluate(() => {
    const m = document.getElementById('anchor-banner'), q = m.getBoundingClientRect(), seen = new Set();
    for (let x = q.left + 4; x < q.right; x += 12) for (let y = q.top + 4; y < q.bottom; y += 8) { const e = document.elementFromPoint(x, y); if (e && !m.contains(e) && e.tagName !== 'CANVAS') /* the map shows at the round corners */ seen.add(e.className || e.id); }
    return m.hidden ? ['no banner'] : [...seen];
  });
  ok(!over.length, `man overboard, ${name}: nothing covers what to do${over.length ? ` (${over.join(', ')})` : ''}, with "${said.slice(0, 40)}..." just shown`);
  await ctx.close();
}

// ---- anchor alarm after the app was closed ----
async function anchor() {
  const first = await open({ gps: OFF_DESTIN }), { ctx } = first;
  let page = first.page;
  await page.evaluate(() => document.getElementById('tm-anchor').click());
  await page.click('[data-act="anchor-set"]:not([disabled])');
  await ctx.addInitScript(() => { window.heard = []; const f = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.heard.push(this.context.state); return f.apply(this, a); }; });
  const banner = () => page.evaluate(() => { const b = document.getElementById('anchor-banner'); return b.hidden ? '' : b.innerText.replace(/\s+/g, ' '); });
  const drift = async (lat) => { for (const d of [0, 1e-5]) { await ctx.setGeolocation({ ...OFF_DESTIN, latitude: lat + d }); await page.waitForTimeout(1300); } };
  // Opened again, nobody has touched it yet. Playwright's evaluate() counts as a touch, so only wait here, don't look.
  const again = async () => { const url = page.url(); await page.close(); page = await ctx.newPage(); await page.goto(url); await page.waitForTimeout(9000); };
  await again();
  ok(/no sound yet/.test(await banner()), `anchor: opened again, it asks for a tap (${await banner()})`);
  await drift(30.20001);
  ok(/no sound yet/.test(await banner()), 'anchor: and keeps asking while the boat sits still');
  const b = await page.locator('[data-act="sound-on"]').boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(900);
  ok(!await banner() && (await page.evaluate(() => window.heard.join())) === 'running', 'anchor: one tap turns the sound on, with a beep to prove it');
  await drift(30.2007);
  ok(/DRAGGING/.test(await banner()) && !/No sound/.test(await banner()) && (await page.evaluate(() => window.heard.length)) > 4, 'anchor: then a drag sounds');
  await again(); await drift(30.2008);
  ok(/DRAGGING.*No sound yet/.test(await banner()), 'anchor: opened again while dragging, the red banner says there is no sound');
  await ctx.close();
}

const SIZES = [['phone', [393, 760]], ['small phone', [375, 553]], ['phone on its side', [780, 360]], ['tablet upright', [800, 1280]], ['tablet sideways', [1280, 800]]];
const all = [() => rules('GPS off Destin', { gps: OFF_DESTIN }, 'the Panhandle, where you are', '(Gulf side)'), () => rules('Destin picked, no GPS', { from: 'destin' }, 'the Panhandle, where you leave from: Destin', '(Gulf side)'),
  () => rules('GPS off Destin, Mayport picked', { gps: OFF_DESTIN, from: 'mayport' }, 'the Panhandle, where you are', '(Gulf side)'), () => rules('nothing picked', {}, 'northeast Florida, the middle of the map', '(Atlantic side)'), floatPlan, oldPlan, anchor, ...SIZES.map((a) => () => covered(...a))];
const jobs = process.argv[2] === 'covered' ? all.slice(-SIZES.length) : all; // "covered" runs only the last part
for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => j().catch((e) => ok(false, e.message.split('\n')[0]))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'All good');
process.exit(fails ? 1 : 0);

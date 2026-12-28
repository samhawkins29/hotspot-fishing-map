// Best-practice checks for the screens (docs/UI-CHECK.md): node dev/ui-check.mjs   Needs Playwright.
import { openTop } from './map-button.mjs';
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
const OPTS = { proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }; // no outside servers

async function open(browser, width, height, { mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 30.4, longitude: -81.2 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import') && document.querySelector('.measure-btn'), null, { timeout: 40000 });
  return page;
}
const press = (page, id) => page.evaluate((i) => document.getElementById(i).click(), id);
// menu or sheet -> [the button that opens it, the menu button focus goes back to]
const SHEETS = { 'tools-menu': 'btn-tools', 'me-menu': 'btn-me', 'settings-menu': 'btn-settings', 'maps-menu': 'btn-maps', 'plan-menu': 'btn-plan', 'layers-panel': 'btn-layers', 'views-sheet': 'btn-views', 'rules-sheet': 'btn-rules', 'rigs-sheet': 'tm-rigs', 'guides-sheet': 'tm-guides', 'catch-sheet': 'btn-catch', 'anchor-sheet': 'tm-anchor', 'today-sheet': 'tm-today', 'ramps-sheet': 'tm-ramps', 'spots-sheet': 'tm-spots', 'install-sheet': 'me-install' };
const MINE = ['tools-menu', 'me-menu', 'settings-menu', 'rules-sheet', 'rigs-sheet', 'guides-sheet', 'catch-sheet', 'anchor-sheet'];

async function start(page, name) {
  const b = await page.locator('.safety-ok').boundingBox();
  const h = page.viewportSize().height;
  ok(b && b.y > 0 && b.y + b.height <= h, `${name}: "I agree" is in sight without scrolling`);
  await page.click('.safety-ok');
  await page.waitForTimeout(500);
}

async function sheets(browser, name, w, h) {
  const page = await open(browser, w, h);
  await start(page, name);
  const bad = [], small = [];
  for (const [id, btn] of Object.entries(SHEETS)) {
    await press(page, btn);
    await page.waitForFunction((i) => { const e = document.getElementById(i); return e && !e.hidden; }, id, { timeout: 8000 });
    await page.waitForTimeout(250);
    const r = await page.evaluate((i) => {
      const e = document.getElementById(i);
      const t = [...e.querySelectorAll('button, summary, select, input:not([type=checkbox])')].filter((b) => b.getClientRects().length && Math.min(b.offsetWidth, b.offsetHeight) < 44 && !b.closest('p, li')).map((b) => b.className || b.id || b.tagName);
      return { focus: e.contains(document.activeElement), named: !!(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) && e.getAttribute('role') === 'dialog', small: t };
    }, id);
    if (MINE.includes(id) && r.small.length) small.push(`${id}: ${r.small.slice(0, 3).join(', ')}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const shut = await page.evaluate((i) => document.getElementById(i).hidden, id);
    if (!r.focus || !r.named || !shut) bad.push(`${id} (focus ${r.focus}, named ${r.named}, Escape ${shut})`);
  }
  ok(!bad.length, `${name}: all ${Object.keys(SHEETS).length} sheets and menus take focus, have a name and close with Escape ${bad.join('; ')}`);
  ok(!small.length, `${name}: buttons at least 44 px ${small.join('; ')}`);
  await page.focus('#btn-tools'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.focus('#tm-anchor'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.activeElement.id) === 'btn-tools', `${name}: closing a sheet puts the focus back on the menu it came from`);

  // rules: pick a fish and get its rules, with the confirm line in plain sight
  await press(page, 'btn-rules'); await page.waitForSelector('#rules-fish');
  ok(await page.locator('#rules-short').isVisible(), `${name}: rules say to confirm before a fish is picked`);
  await page.selectOption('#rules-fish', 'wahoo');
  const out = await page.locator('#rules-fish-out').innerText();
  ok(/Bag/.test(out) && /Always confirm in the FWC Fish Rules app/.test(out), `${name}: picking a fish shows its rules and the confirm line`);
  await page.keyboard.press('Escape');
  await press(page, 'tm-rigs'); await page.waitForSelector('.rg-group');
  ok(await page.locator('.rg-rig:visible').count() === 0 && await page.locator('.rg-group').count() > 5, `${name}: rigs open as a short list of groups`);
  await page.click('.rg-group > summary >> nth=0');
  ok(await page.locator('.rg-rig:visible').count() > 5, `${name}: a group opens to its rigs`);
  await page.keyboard.press('Escape');

  // man overboard: one tap while GPS is on, and nothing else on screen
  ok(await page.locator('#mob-quick').isHidden(), `${name}: no man overboard button while GPS is off`);
  await press(page, 'btn-gps'); await page.waitForTimeout(400);
  const m = await page.locator('#mob-quick').boundingBox();
  ok(m && Math.min(m.width, m.height) >= 72, `${name}: big man overboard button once GPS is on (${Math.round(m?.width)} x ${Math.round(m?.height)})`);
  await page.click('#mob-quick');
  await page.waitForFunction(() => /Marked/.test(document.getElementById('anchor-banner').textContent), null, { timeout: 15000 });
  const left = await page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu, #top-card, #route-card, #sat-badge, #mob-quick')].filter((e) => e.getClientRects().length).map((e) => e.id));
  ok(!left.length, `${name}: man overboard clears every other card ${left.join(', ')}`);
  await page.click('.onw-stop'); await page.waitForTimeout(200);
  ok(await page.locator('#mob-quick').isVisible() && !(await page.evaluate(() => document.body.classList.contains('mob-on'))), `${name}: Stop brings the map back`);
  ok(!page.errs.length, `${name}: no errors ${page.errs.join(' | ')}`);
  await page.context().close();
}

// man overboard keeps the first mark, the time and the place, whatever is tapped or reloaded
async function overboard(browser) {
  const page = await open(browser, 393, 660), ctx = page.context();
  await page.click('.safety-ok');
  const at = (lat) => ctx.setGeolocation({ latitude: lat, longitude: -81.2 });
  const text = () => page.innerText('#anchor-banner');
  const says = (re) => page.waitForFunction((r) => new RegExp(r).test(document.getElementById('anchor-banner').innerText), re.source, { timeout: 15000 });
  const nm = () => page.evaluate(() => parseFloat(document.querySelector('#goto-bar .onw-cell b')?.textContent));
  const far = (v) => page.waitForFunction((x) => parseFloat(document.querySelector('#goto-bar .onw-cell b')?.textContent) > x, v, { timeout: 15000 });
  const marks = () => page.evaluate(() => window.hotspot.map.getSource('onw-marks')?.serialize().data.features.filter((f) => f.properties.k === 'mob').length ?? 0);
  // an anchor alarm is already set here
  await press(page, 'tm-anchor'); await page.waitForSelector('[data-act="anchor-set"]:not([disabled])', { timeout: 15000 });
  await page.click('[data-act="anchor-set"]'); await page.keyboard.press('Escape');
  await page.click('#mob-quick'); await says(/Marked/);
  await page.click('[data-act="mob-ok"]');
  if (process.env.SHOT) await page.waitForTimeout(900), await page.screenshot({ path: process.env.SHOT + '-ok.png' });
  ok(/\d+:\d\d/.test(await text()) && /30.*81/s.test(await text()), `overboard: after OK the time and place stay (${(await text()).replace(/\s+/g, ' ')})`);
  await at(30.41); await far(0.5); await at(30.4101); await page.waitForTimeout(600); await at(30.4102); await page.waitForTimeout(600);
  ok(!/ANCHOR/.test(await text()), 'overboard: the anchor alarm does not take over the banner');
  await press(page, 'tm-mob'); await says(/someone else/);
  ok(await nm() > 0.5, 'overboard: a second tap asks, and still steers to the first mark');
  await page.click('[data-act="mob-same"]');
  ok(await nm() > 0.5 && await marks() === 1, 'overboard: same person keeps the first mark');
  await page.reload(); await says(/Marked/); await far(0.5);
  ok(await page.locator('#mob-quick').isHidden() && await page.evaluate(() => document.body.classList.contains('mob-on')), 'overboard: a reload brings back the banner and the clear screen');
  await page.waitForFunction(() => window.hotspot?.map?.getSource('onw-marks'), null, { timeout: 40000 });
  ok(await marks() === 1, 'overboard: and the red mark');
  await press(page, 'tm-mob'); await says(/someone else/); await page.click('[data-act="mob-new"]'); await says(/Also marked/);
  ok(await nm() < 0.05 && await marks() === 2, 'overboard: someone else gets a second mark, the first stays on the map');
  if (process.env.SHOT) await page.waitForTimeout(900), await page.screenshot({ path: process.env.SHOT + '-two.png' });
  const fits = await page.evaluate(() => { const b = document.getElementById('anchor-banner').getBoundingClientRect(), g = document.getElementById('goto-bar').getBoundingClientRect(); return b.top - g.bottom; });
  ok(fits > 100, `overboard: the map is still in sight between the bar and the banner (${Math.round(fits)} px)`);
  await page.click('.onw-stop'); await says(/ANCHOR DRAGGING/).catch(() => {}); await at(30.4103); await page.waitForTimeout(600); await at(30.4104); await says(/ANCHOR DRAGGING/);
  ok(true, 'overboard: after Stop the anchor alarm watches again');
  await page.reload(); await page.waitForFunction(() => window.hotspot?.map); await page.waitForTimeout(800);
  ok(!(await page.evaluate(() => document.body.classList.contains('mob-on'))), 'overboard: a stopped one does not come back');
  // no fix yet: what to do comes first
  await page.addInitScript(() => { localStorage.removeItem('hotspot.anchor.v1'); for (const f of ['getCurrentPosition', 'watchPosition']) Object.getPrototypeOf(navigator.geolocation)[f] = () => 1; });
  await page.reload(); await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import')); await press(page, 'tm-mob');
  ok(/Throw a flotation device.*Getting your position/s.test(await text()), 'overboard: while GPS is still looking, it already says what to do');
  await says(/No GPS fix/);
  ok(/note the time: \d/.test(await text()), 'overboard: with no fix it gives the time');
  ok(!page.errs.length, `overboard: no errors ${page.errs.join(' | ')}`);
  await ctx.close();
}

// the red button never sits on a card or a button, on any phone, with a fish picked
async function clear(browser, w, h) {
  const page = await open(browser, w, h, { mobile: true });
  await page.click('.safety-ok'); await press(page, 'btn-gps');
  await press(page, 'btn-search'); await page.fill('#search-input', 'wahoo'); await page.locator('.srch-go').first().click();
  await openTop(page);
  await page.waitForFunction(() => document.querySelector('.ts-close')?.getClientRects().length, null, { timeout: 40000 });
  await page.waitForTimeout(1200);
  const look = () => page.evaluate(() => {
    const m = document.getElementById('mob-quick'), q = m.getBoundingClientRect();
    if (!q.width) return ['no red button'];
    return [...document.querySelectorAll('button, #top-card, #route-card, #sat-badge, .td-bar')].filter((e) => e !== m && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1; }).map((e) => e.id || e.className);
  });
  let under = await look();
  for (let i = 0; under.length && i < 8; i++) { await page.waitForTimeout(500); under = await look(); } // a busy computer draws late: it must end up clear
  ok(!under.length, `${w}x${h}: the red button covers nothing with Top spots open ${under.join(', ')}`);
  await page.context().close();
}

async function zoom(browser) {
  const page = await open(browser, 393, 660, { mobile: true });
  const cdp = await page.context().newCDPSession(page);
  const spread = async () => {
    const at = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 150, y: 350 - d, id: 0 }, { x: 150, y: 350 + d, id: 1 }] });
    await at('touchStart', 20);
    for (let d = 25; d < 100; d += 10) { await at('touchMove', d); await page.waitForTimeout(16); }
    await at('touchEnd'); await page.waitForTimeout(100);
    return page.evaluate(() => visualViewport.scale);
  };
  await page.click('.safety-ok'); await page.waitForTimeout(500);
  ok(await spread() < 1.05, 'two fingers on the map zoom the map, not the page');
  await press(page, 'btn-rules'); await page.waitForSelector('#rules-fish');
  ok(await spread() > 1.5, 'two fingers on a sheet enlarge it');
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => visualViewport.scale) > 1.5, 'and it stays large while the sheet is open');
  await page.keyboard.press('Escape'); await page.waitForTimeout(900);
  const s = await page.evaluate(() => [visualViewport.scale, document.querySelector('meta[name=viewport]').content]);
  ok(s[0] < 1.05 && !/maximum-scale|user-scalable/.test(s[1]), `closing it puts the page back to normal size (${s[0].toFixed(2)})`);
  await page.context().close();
}

// "I agree" once, then only when the terms change; "Not for navigation" stays on the daily weather bar
async function agreeOnce(browser) {
  const page = await open(browser, 1280, 800);
  const again = async () => { await page.reload(); await page.waitForFunction(() => window.hotspot?.map, null, { timeout: 40000 }); await page.waitForTimeout(500); return page.locator('.safety-wrap').count(); };
  ok(await again() === 1, 'closing the app without agreeing: the note comes back');
  await page.click('.safety-ok');
  const set = (o) => page.evaluate((x) => { const k = 'hotspot.terms.accepted'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), ...x })); }, o);
  await set({ at: '2026-01-01T12:00:00Z' });
  await page.addInitScript(() => localStorage.removeItem('hotspot.today.seen'));
  ok(await again() === 0, 'agreed on an earlier day: no note');
  await page.waitForSelector('.td-bar', { timeout: 15000 });
  const bar = await page.innerText('.td-bar');
  ok(/Not for navigation/.test(bar) && /No forecast yet/.test(bar), 'the daily weather bar says "Not for navigation", with no forecast saved too');
  await page.click('.td-bar-open');
  const line = page.locator('#today-sheet').getByText('Fishing aid only. Not for navigation.');
  await line.waitFor({ timeout: 15000 }).catch(() => {}); // the card fills in after it opens
  ok(await line.isVisible(), 'and so does the card it opens');
  await page.keyboard.press('Escape');
  await press(page, 'btn-safety'); await page.waitForTimeout(200);
  ok(await page.locator('.safety-wrap').count() === 1, 'Settings > Safety note still opens it');
  await page.click('.safety-ok');
  await set({ version: '0' });
  ok(await again() === 1, 'new terms: the note comes back');
  ok(!page.errs.length, `no page errors ${page.errs.join(' | ')}`);
  await page.context().close();
}

async function bigText(browser, name, w, h) {
  const page = await open(browser, w, h);
  await page.click('.safety-ok'); await page.waitForTimeout(400);
  const px = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  ok(px >= 33, `${name}: text follows a 200% text setting (${px} px)`);
  const wide = [];
  for (const id of MINE) {
    await press(page, SHEETS[id]); await page.waitForTimeout(400);
    const o = await page.evaluate((i) => { const e = document.getElementById(i), r = e.getBoundingClientRect(); return e.scrollWidth - e.clientWidth > 4 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight; }, id);
    if (o) wide.push(id);
    await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  }
  ok(!wide.length, `${name}: nothing runs off the side at 200% text ${wide.join(', ')}`);
  await page.context().close();
}

const [a, b] = await Promise.all([chromium.launch(OPTS), chromium.launch({ ...OPTS, args: ['--blink-settings=defaultFontSize=32'] })]);
await Promise.all([sheets(a, 'tablet sideways', 1280, 800), sheets(a, 'phone', 393, 660)]);
await Promise.all([overboard(a), agreeOnce(a), zoom(a), bigText(b, 'phone', 393, 660), bigText(b, 'tablet', 1280, 800)]);
await Promise.all([clear(a, 320, 568), clear(a, 360, 640), clear(a, 393, 660), clear(a, 850, 393)]);
await a.close(); await b.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);

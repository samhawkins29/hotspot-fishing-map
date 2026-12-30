// Plan my trip, start to finish (docs/TRIP-PREP.md, docs/DAY-PLAN.md): node dev/plan-check.mjs   Needs Playwright.
// Fish picked for you, the day in one tap, one inlet for the whole app, folds that stay open, sheets that come back to the
// trip, a fish handed over from the map, and nothing wider than its box, also at Chrome's 150% text size.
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
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.tripprep.v1')));

// "Leaving from" in a sheet: open the picker, tap an inlet, and it comes back to that sheet
async function leave(page, sheet, inlet) {
  await page.click(`#${sheet} .from-pick`);
  await page.click('[data-lv-kind="inlet"]');
  while (!await page.locator(`[data-lv="inlet|${inlet}"]`).count()) await page.click('[data-lv-more]');
  await page.click(`[data-lv="inlet|${inlet}"]`);
  await page.waitForSelector(`#${sheet}:not([hidden])`);
}
async function run(name, width, height, { full = false, sheets = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click();
  const settled = () => page.waitForFunction(() => !document.querySelector('#trip-sheet .rp-busy') && document.querySelector('#trip-sheet .dp-next'), null, { timeout: 40000 });
  const open = () => page.evaluate(() => [...document.querySelectorAll('.sheet')].filter((e) => !e.hidden).map((e) => e.id).join());
  // text or a button that sticks out of its own box, or a sheet that scrolls sideways
  const fits = async (what) => {
    const w = await page.evaluate(() => {
      const s = [...document.querySelectorAll('.sheet, .tools-menu')].find((e) => !e.hidden);
      const bad = [...s.querySelectorAll('button, summary, .tp-field')].filter((b) => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim().slice(0, 30));
      return s.scrollWidth > s.clientWidth + 1 ? [`${s.id} scrolls sideways`, ...bad] : bad;
    });
    ok(!w.length, `${name}: ${what} fits its boxes ${w.join(' | ')}`);
  };
  const mine = () => page.$$eval('.tp-mine button', (x) => x.map((e) => e.dataset.tpFish));

  await page.click('#btn-plan');
  await fits('the Plan menu');
  await page.click('#plan-more summary');
  await fits('Plan > More');
  await page.click('#tm-trip');
  await settled();
  const first = await mine();
  ok(first.length > 0, `${name}: fish are picked for you (${first.join(', ')})`);
  await fits('step 1');
  if (full) { // a run too short for a fish says so, and names fish that do fit
    const said = () => page.$$eval('.tp-left[role=status]', (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ')).join());
    ok(!/isn't realistic/.test(await said()), `${name}: any distance, so nothing is called unrealistic`);
    await leave(page, 'trip-sheet', 'mayport'); await settled();
    await page.selectOption('[data-dp-run]', '30'); await settled();
    if (!(await mine()).includes('wahoo')) {
      for (const id of (await mine()).slice(3)) await page.click(`.tp-mine [data-tp-fish="${id}"]`);
      await page.evaluate(() => document.querySelector('#trip-sheet [data-tp-fish="wahoo"]').click());
    }
    await page.waitForFunction(() => /Wahoo (isn't realistic|is a long shot) within 30 nm|inside the ledge/.test(document.querySelector('.tp-left[role=status]')?.textContent), null, { timeout: 30000 }).catch(() => {});
    ok(/Wahoo (isn't realistic|is a long shot) within 30 nm of Mayport|inside the ledge/.test(await said()), `${name}: wahoo with a 30 nm run from Mayport says it's too short (${(await said()).slice(0, 120)})`);
    ok(await page.$$eval('.tp-left[role=status] [data-tp-fish]', (x) => x.length) > 0, `${name}: and offers fish that fit`);
    await fits('step 1 with a short run');
    await page.selectOption('[data-dp-run]', ''); await settled();
    await page.click('[data-tp-pick]').catch(() => {}); await settled();
  }
  if (full || width === 393) { // every fish in the app is in one list, with a search, and one that can't be planned says why
    const was = await mine();
    if (!await page.locator('.tp-find').isVisible()) await page.click('[data-tp-fold="add"] > summary');
    const total = await page.evaluate(async () => Object.keys((await (await fetch('data/tackle.json')).json()).species).length);
    const listed = await page.$$eval('.tp-every [data-tp-fish]', (x) => new Set(x.map((e) => e.dataset.tpFish)).size);
    ok(listed + was.length === total, `${name}: every fish is in the list (${listed} and the ${was.length} picked, of ${total})`);
    await fits('the list of every fish');
    await page.type('.tp-find', 'mahi');
    ok((await page.$$eval('.tp-every [data-tp-fish]', (x) => x.map((e) => e.dataset.tpFish))).join() === 'dolphinfish', `${name}: Find a fish finds mahi`);
    await page.fill('.tp-find', 'goliath');
    ok(/Protected/.test(await page.innerText('.tp-every')), `${name}: a protected fish says so`);
    await page.click('.tp-every [data-tp-fish="goliath_grouper"]'); await settled();
    ok(/Protected/.test(await page.$$eval('.tp-left[role=status]', (x) => x.map((e) => e.textContent).join())), `${name}: and says why again under your fish`);
    if (was.length >= 4) ok(/most for one trip/.test(await page.innerText('.tp-picknote')), `${name}: a fifth fish says which one came off`);
    await page.click('[data-tp-pick="score"]'); await settled();
    await page.click('[data-tp-fold="add"] > summary');
  }
  // fill the box: picks again, opens your box, and more people means more fish
  await page.waitForSelector('#trip-sheet .bx', { timeout: 30000 });
  await page.click('[data-tp-pick="box"]'); await settled(); await page.waitForSelector('#trip-sheet .bx[open]', { timeout: 30000 });
  const total = () => page.$eval('.bx summary', (e) => Number(e.textContent.match(/up to (\d+) fish/)?.[1] || 0)), was = await total();
  await page.click('[data-bx-crew="1"]');
  ok(was > 0 && await total() > was, `${name}: fill the box adds up (${was}), and one more person adds fish (${await total()})`);
  ok(/MyFWC\.com before you keep/.test(await page.$eval('.bx', (e) => e.textContent)), `${name}: your box says to confirm with FWC`);
  await fits('your box, open');
  await page.click('[data-bx-crew="-1"]'); await page.click('[data-tp-pick="score"]'); await settled();
  await page.click('.dp-next button');
  await settled();
  ok(await page.$('.dp-stop .dp-box'), `${name}: a stop says how many you may keep`);
  ok((await page.$$('.dp-stop')).length > 0, `${name}: one tap more shows the day`);
  await fits('step 2');
  await page.fill('#trip-sheet [data-dp-boat="cruiseKn"]', '25');
  await page.keyboard.press('Tab');
  await page.waitForSelector('[data-dp-time="leave"]');
  await page.click('.dp-stop .more > summary >> nth=0');
  await page.click('.dp-stop .more-sub > summary >> nth=0');
  await page.click('[data-dp-min][data-by="15"] >> nth=0');
  ok((await page.$$('.dp-stop .more[open]')).length === 2, `${name}: what you opened stays open after a change`);
  await fits('an opened stop');
  await page.click('.dp-link[data-fish] >> nth=0');
  ok((await page.$$('.tp-gearfold[open]')).length === 1, `${name}: "Show me the gear" opens that fish only`);
  await fits('one fish\'s gear');
  await page.click('[data-tp-act="checklist"]');
  ok(await open() === 'checklist-sheet', `${name}: the checklist opens from step 3`);
  await page.click('#checklist-sheet .close-btn');
  ok(await open() === 'trip-sheet' && await page.isVisible('.tp-todos'), `${name}: closing it goes back to step 3`);
  await page.click('[data-tp-act="float"]');
  ok((await saved(page)).day.text === await page.locator('#floatplan-sheet textarea[data-k="where"]').inputValue(), `${name}: the float plan already has the day in it`);
  await fits('the float plan');
  await page.click('#floatplan-sheet .close-btn');

  if (sheets) {
    for (const id of ['tm-today', 'tm-fishrank', 'tm-checklist', 'tm-tides', 'tm-ramps', 'tm-longtrip']) {
      await page.evaluate((x) => document.getElementById(x).click(), id);
      await page.waitForFunction(() => { const s = [...document.querySelectorAll('.sheet')].find((e) => !e.hidden); return s && s.innerText.length > 150 && !s.querySelector('.rp-busy'); }, null, { timeout: 40000 }).catch(() => {});
      await page.evaluate(() => document.querySelectorAll('.sheet:not([hidden]) details').forEach((d) => { d.open = true; }));
      await page.waitForTimeout(200);
      await fits(`${id}, everything unfolded,`);
      const tiny = await page.evaluate(() => [...new Set([...document.querySelectorAll('.sheet:not([hidden]) *')].filter((e) => e.offsetWidth && !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13.6 * parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 - 0.1).map((e) => e.className || e.tagName))]);
      ok(!tiny.length, `${name}: ${id} has no tiny text ${tiny.join(', ')}`);
    }
  }
  // every stop has its own Go to, and a finger near its number means that stop, not the water beside it
  await page.click('#btn-plan'); await page.click('#tm-trip'); await settled();
  await page.click('.dp-tabs [data-tp-tab="day"]'); await settled();
  await page.click('[data-dp-show]');
  await page.waitForTimeout(500);
  const spot = await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('hotspot.tripprep.v1')), m = window.hotspot.map, r = m.getContainer().getBoundingClientRect(), [, s] = Object.entries(t.day.spots).find(([id]) => t.fish.includes(id)), q = m.project([s.lon, s.lat]); return { x: r.left + q.x + 8, y: r.top + q.y, lat: s.lat, lon: s.lon }; });
  await page.mouse.click(spot.x, spot.y);
  ok(await page.isVisible('#dp-pick [data-go]') && await page.locator('#info-sheet').isHidden(), `${name}: tapping beside a numbered stop offers Go to for that stop`);
  await page.click('#dp-pick [data-go]');
  const to = await page.evaluate(() => JSON.stringify({ ...localStorage })), near = to.includes(String(spot.lat)) && to.includes(String(spot.lon));
  ok(await page.isVisible('#goto-bar') && near, `${name}: Go to heads for the planned spot itself`);
  await page.click('#goto-bar button:has-text("Stop")');
  await page.click('#btn-plan'); await page.click('#tm-trip'); await settled();
  if (full) {
    // one inlet for the whole app
    await page.click('.dp-tabs [data-tp-tab="fish"]');
    await leave(page, 'trip-sheet', 'destin');
    await settled();
    ok((await mine()).length > 0 && (await saved(page)).day.from === 'destin', 'a new inlet gets new picks');
    await page.click('#trip-sheet .close-btn');
    for (const [id, sel] of [['tm-today', '.td-where'], ['tm-tides', '[data-place]'], ['tm-piers', '#piers-sheet .muted']]) {
      await page.evaluate((x) => document.getElementById(x).click(), id);
      await page.waitForFunction((q) => /Destin/.test(document.querySelector(q)?.innerText || ''), sel, { timeout: 8000 }).catch(() => {});
      ok(/Destin/.test(await page.locator(sel).first().innerText().catch(() => '')) || (id === 'tm-tides' && /No tide times/.test(await page.innerText('#tides-sheet'))), `${id} follows the inlet you picked`);
    }
    await page.click('#btn-plan'); await page.click('#tm-trip'); await settled();
    await page.click('.dp-tabs [data-tp-tab="fish"]');
    await page.click('[data-tp-fold="add"] > summary'); await page.click('[data-tp-rank]');
    await page.waitForSelector('.fk-row', { timeout: 40000 });
    ok(/Destin/.test(await page.innerText('#fishrank-sheet .from-pick')), 'Fish to target now leaves from the same inlet');
    await leave(page, 'fishrank-sheet', 'mayport');
    await page.waitForFunction(() => document.querySelector('.fk-row') && !document.querySelector('.fishrank-sheet .rp-busy'), null, { timeout: 40000 });
    ok((await saved(page)).day.from === 'mayport', 'and changing it there changes the trip');
    // hand a fish to the trip from the map
    const id = await page.getAttribute('.fk-row >> nth=1', 'data-fish');
    await page.click('.fk-row >> nth=1');
    await page.click('.rp-plan', { timeout: 20000 });
    await settled();
    const kept = (await saved(page)).fish.join(), stops = (await page.$$('.dp-stop')).length;
    ok(kept === id && stops === 1, `"Plan this trip" plans a day for that fish (${id}; saved ${kept}, ${stops} stops)`);
    if (stops !== 1) console.log((await page.innerText('#trip-sheet')).slice(0, 900));
    // your own fish are never swapped (the button that asks for our picks is still there)
    await page.click('.dp-tabs [data-tp-tab="fish"]');
    await page.click('[data-tp-kind="reef"]');
    await leave(page, 'trip-sheet', 'staug');
    await settled();
    ok((await mine()).join() === id, 'fish you chose stay when the inlet or kind of trip changes');
    // a fish we leave out says why, and its button adds it (FWC's terms or closures change, so read which from the page)
    await page.waitForSelector('.tp-left:not([role=status]) [data-tp-fish]', { state: 'attached', timeout: 20000 }).catch(() => {});
    const left = await page.$$eval('.tp-left', (x) => x.map((e) => ({ id: e.querySelector('[data-tp-fish]')?.dataset.tpFish, text: e.innerText || e.textContent })));
    ok(left.filter((l) => l.id).every((l) => /closed|only if|open|rules|federal/i.test(l.text)), `each fish left out says why (${left.length})`);
    const add = left.find((l) => l.id)?.id;
    await page.evaluate((x) => document.querySelector(`.tp-left [data-tp-fish="${x}"]`).click(), add);
    ok((await mine()).includes(add), `its button adds it (${add})`);
    await page.click('#trip-sheet .close-btn');
    ok(await open() === '', 'X on the trip goes to the map');
    await page.click('#btn-plan');
    ok(/:/.test(await page.innerText('#tm-trip-now')), 'the Plan menu says what is planned');
  }
  ok(!errors.length, `${name}: no errors ${errors.join(' | ')}`);
  await ctx.close();
}
// the first open of the day: the weather call in one line, never a card over the map
async function weatherLine() {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
  const page = await ctx.newPage(), iso = new Date().toISOString();
  const start = async () => {
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
    if (await page.locator('.safety-ok').count()) await page.click('.safety-ok'); // no short limit: a busy computer needs longer than 3 s
    await page.waitForTimeout(1500);
  };
  // one fresh buoy with rough seas at the middle of the map, no forecast file
  await page.route('**/data/sat/wind_latest.json', async (r) => {
    const c = await page.evaluate(() => { const m = window.hotspot?.map?.getCenter(); return m ? [m.lat, m.lng] : [30.4, -81.2]; }).catch(() => [30.4, -81.2]);
    r.fulfill({ json: { stations: [{ id: 'T', name: 'Test', lat: c[0], lon: c[1], wspd_kt: 25, gst_kt: 30, t: iso, wvht_ft: 9, t_wave: iso }] } });
  });
  await start();
  await page.waitForSelector('.tour-wrap', { timeout: 10000 }).catch(() => {});
  const tips = await page.locator('.tour-wrap').count(), early = await page.locator('.td-bar').isVisible();
  ok(tips === 1 && !early, `first run: the tips (${tips}), no weather line (${early ? 'shown' : 'none'})`);
  await page.click('.tour-skip');
  await start();
  await page.waitForSelector('.td-bar', { timeout: 15000 });
  const box = await page.locator('.td-bar').boundingBox();
  ok(/^Stay in/.test(await page.innerText('.td-bar')) && box.height < 130 && await page.locator('#today-sheet').isHidden(), `next open: one line with the call (${Math.round(box.height)} px tall)`);
  ok(/Not for navigation/.test(await page.innerText('.td-bar')), 'the line says Not for navigation');
  await page.click('.td-bar-open');
  ok(await page.locator('#today-sheet').isVisible() && await page.locator('.td-bar').isHidden(), 'a tap opens Weather and tides');
  await start();
  ok(await page.locator('.td-bar').isHidden(), 'only once a day');
  await ctx.close();
}
await Promise.all([run('tablet sideways', 1280, 800, { full: true }), run('tablet upright', 800, 1280), run('phone', 393, 852)]);
await Promise.all([run('narrow phone', 360, 740, { sheets: true }), weatherLine()]);
await Promise.all([run('tablet, 150% text', 853, 533, { sheets: true }), run('phone, 150% text', 262, 568, { sheets: true }), run('upright tablet, 150% text', 533, 853, { sheets: true })]);
await browser.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);

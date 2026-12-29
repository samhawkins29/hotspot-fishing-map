// Helpful notes switch (Settings) and its "!" buttons: node dev/help-notes-check.mjs [--root dir] [--shots dir]
// First that no safety text sits inside a hideable note, then the app in a browser. Needs Playwright.
import { pressMap } from './map-button.mjs';
import http from 'node:http';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const ROOT = arg('--root') || '.', SHOTS = arg('--shots');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// ---- safety, rules and closures must never be hideable ----
const MUST_SHOW = /not for navigation|fishing aid only|FWC Fish Rules|small craft|closed (season|area|to)|sst-warn/i;
for (const f of ['index.html', ...(await readdir(join(ROOT, 'js'))).filter((x) => x.endsWith('.js')).map((x) => `js/${x}`)]) {
  const src = await readFile(join(ROOT, f), 'utf8');
  if (f === 'js/notes.js') continue;
  const bad = [...src.matchAll(/<help-note[^>]*>([\s\S]*?)<\/help-note>/g)].filter((m) => MUST_SHOW.test(m[1]));
  if (bad.length) ok(false, `${f}: safety or rules text inside a note: ${bad[0][1].slice(0, 80)}`);
  if ((src.match(/<help-note/g) || []).length !== (src.match(/<\/help-note>/g) || []).length) ok(false, `${f}: a note is not closed`);
}
ok(!fails, 'no safety, rules or closure text is inside a hideable note');

// ---- the app ----
const pw = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  const body = await readFile(join(ROOT, p)).catch(() => null);
  if (body) res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(body); else res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, r));
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const browser = await pw.chromium.launch();
// the groups below Most used and Fish start folded
const unfold = async (page) => { for (const id of ['water', 'map']) { const h = page.locator(`.sp-section[data-sid="${id}"] .sp-head[aria-expanded="false"]`); if (await h.count()) await h.click(); } };
const vis = (page, sel) => page.locator(sel).first().isVisible();

async function run(name, opts) {
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
  });
  const page = await ctx.newPage(), errors = [];
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort()); // no NOAA needed: a slow chart server must not fail this
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (n) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}-${n}.png`) }) : null);
  const open = async () => {
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => document.querySelectorAll('.sp-item').length > 8, null, { timeout: 60000 });
  };
  await open();
  await page.locator('button:has-text("I agree")').first().click({ timeout: 8000 });

  const flip = async () => { await page.evaluate(() => document.getElementById('btn-settings').click()); await page.click('#btn-notes'); };
  await pressMap(page, 'btn-layers');
  await unfold(page);
  ok(!(await page.locator('.sp-bang').count()), `${name}: no "!" while notes are on`);
  await page.locator('.sp-item[data-id="contours"]').scrollIntoViewIfNeeded();
  await page.click('.sp-item[data-id="contours"] .sp-more');
  ok(/marine charts/i.test(await page.innerText('.sp-item[data-id="contours"] .sp-extra')), `${name}: ⋯ explains why it is on marine charts`);
  await shot('layers-on');
  const noHelp = await page.evaluate(() => [...document.querySelectorAll('.sp-section:not([data-sid="fish"]) .sp-item')].filter((e) => !e.querySelector('.sp-more')).map((e) => e.dataset.id));
  ok(!noHelp.length, `${name}: every map layer has a note ${noHelp}`);
  await pressMap(page, 'btn-layers');
  await page.click('#btn-plan');
  ok(await vis(page, '#tm-today .hn-text'), `${name}: Plan rows show their note`);
  await shot('tools-on');
  await page.click('#btn-plan');

  await flip();
  ok(await page.getAttribute('#btn-notes', 'aria-pressed') === 'false', `${name}: Settings > Helpful notes turns off`);
  ok(await vis(page, '#btn-safety small'), `${name}: the "Not for navigation" line in Settings stays`);
  await shot('settings-off');
  await page.evaluate(() => document.getElementById('btn-settings').click());

  await page.click('#btn-plan');
  ok(!(await vis(page, '#tm-today .hn-text')) && await vis(page, '#tm-today .hn-btn'), `${name}: Plan rows keep only the "!"`);
  await page.click('#tm-today .hn-btn');
  ok(await vis(page, '#tm-today .hn-text') && await vis(page, '#plan-menu'), `${name}: tapping "!" shows the note and does not press the row`);
  await shot('tools-off');
  await page.click('#tm-today .hn-btn');
  ok(!(await vis(page, '#tm-today .hn-text')), `${name}: tapping again folds it`);
  await page.locator('#tm-rigs .hn-btn').focus();
  await page.keyboard.press('Enter');
  ok(await vis(page, '#tm-rigs .hn-text') && await vis(page, '#plan-menu'), `${name}: the "!" works from a keyboard`);
  await page.click('#btn-plan');

  await pressMap(page, 'btn-layers');
  ok(!(await page.locator('.sp-hint:not(.sp-alert)').count()), `${name}: layer notes are hidden`);
  const was = await page.locator('.sp-item[data-id="contours"] input[type=checkbox]').isChecked();
  await page.locator('.sp-item[data-id="contours"]').scrollIntoViewIfNeeded();
  await page.click('.sp-item[data-id="contours"] .sp-bang');
  ok(/marine charts/i.test(await page.innerText('.sp-item[data-id="contours"]')), `${name}: "!" on a layer row opens its note`);
  ok(await page.locator('.sp-item[data-id="contours"] input[type=checkbox]').isChecked() === was, `${name}: and does not switch the layer`);
  await shot('layers-off');
  await pressMap(page, 'btn-layers');

  await page.click('#btn-plan'); await page.click('#plan-more summary'); await page.click('#tm-guides');
  await page.waitForSelector('.gd-cards b');
  const off = await page.evaluate(() => {
    const n = document.querySelector('.sheet:has(.gd-cards) h3 + help-note'), mid = (e) => { const r = e.getBoundingClientRect(); return r.y + r.height / 2; };
    return Math.abs(mid(n.previousElementSibling) - mid(n.querySelector('.hn-btn')));
  });
  await shot('guides-off');
  ok(off < 16, `${name}: the "!" sits beside the title (${off.toFixed(0)} px off)`);
  // map views: the why is behind See more, whatever the notes switch says
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelectorAll('.close-btn').forEach((x) => x.offsetParent && x.click()));
  await pressMap(page, 'btn-views');
  ok(!(await vis(page, '.vw-more .more-body')), `${name}: the views sheet starts short`);
  await page.click('.vw-more > summary');
  ok(await vis(page, '.vw-more .more-body') && !(await page.locator('.vw-card.is-on').count()), `${name}: See more explains the views and does not start one`);
  await shot('views-off');

  await open();
  ok(await page.evaluate(() => document.documentElement.dataset.notes) === 'off', `${name}: the choice is remembered`);
  const again = page.locator('button:has-text("I agree")').first();
  if (await again.isVisible().catch(() => false)) await again.click();
  await flip();
  await page.evaluate(() => document.getElementById('btn-settings').click());
  await page.click('#btn-plan');
  ok(await vis(page, '#tm-today .hn-text') && !(await vis(page, '#tm-today .hn-btn')), `${name}: turning it back on brings the notes back`);
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2)}`);
  await ctx.close();
}
const { defaultBrowserType, ...iphone } = pw.devices['iPhone 15'];
await Promise.all([run('tablet', { viewport: { width: 1280, height: 800 } }), run('iphone', iphone)]);
await browser.close();
server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);

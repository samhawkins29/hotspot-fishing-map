// App updates on weak signal: node dev/update-check.mjs [--root dir]   (needs Playwright, about 30 s, up to 90)
// Release 1 is on the tablet. Release 2 comes out while a few of its files can't be downloaded, then the signal is gone:
// the app must still open, on release 1. With signal back it must move to release 2, whole.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const at = process.argv.indexOf('--root'), ROOT = at > 0 ? process.argv[at + 1] : '.';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BAD = /js\/(tidetable|hotspots|piers)\.js$/;
let release = 1, signal = 'good', shellAsked = 0;
const stalled = new Set();

const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  if (/^(js|css)\//.test(p)) shellAsked++;
  if (signal === 'none' || (signal === 'weak' && BAD.test(p))) { req.socket.destroy(); return; }
  if (signal === 'stall' && BAD.test(p) && !stalled.has(p)) { stalled.add(p); res.writeHead(200, { 'content-type': 'text/javascript', 'content-length': 99999 }).write('// '); return; } // starts, then hangs
  try {
    let b = await readFile(join(ROOT, p));
    if (p === 'sw.js') b = Buffer.from(b.toString().replace(/const VERSION = '[^']+'/, `const VERSION = 'release-${release}'`).replace(/(SHELL_GIVE_UP_MS = )\d+/, (m, a) => a + 2000));
    if (p === 'js/geo.js') b = Buffer.concat([b, Buffer.from(`\nself.RELEASE = ${release};\n`)]);
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
const ctx = await browser.newContext();
/** The release on screen once the app has started, or what went wrong. */
const started = async (page) => {
  try {
    await page.waitForFunction(() => window.hotspot && self.RELEASE, null, { timeout: 20000 });
    return await page.evaluate(() => self.RELEASE);
  } catch (e) { return e.message.split('\n')[0]; }
};
const shells = (page) => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('shell-')).join());

let page;
/** Open the app with the signal gone. When it does not come up, say what the page showed. (Chrome drops a file now and then; the app gets over that by itself, dev/open-check.mjs.) */
async function opensOffline(want, what) {
  page = await ctx.newPage();
  const heard = [];
  page.on('console', (m) => { if (/error|warning/.test(m.type())) heard.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => heard.push(`error: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
  page.on('requestfailed', (q) => { if (/\/(js|css|vendor)\/|\/$/.test(q.url())) heard.push(`not loaded: ${q.url()} ${q.failure()?.errorText}`); });
  await page.goto(URL0).catch((e) => heard.push(`opening: ${e.message.split('\n')[0]}`));
  const got = await started(page);
  ok(got === want, what);
  if (got === want) return;
  heard.push(JSON.stringify(await Promise.race([new Promise((r) => setTimeout(r, 5000, 'the page does not answer')), page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { at: location.href, state: document.readyState, release: self.RELEASE, hotspot: !!window.hotspot, controlled: !!navigator.serviceWorker.controller, active: reg?.active?.state, waiting: reg?.waiting?.state, caches: await caches.keys(), files: performance.getEntriesByType('resource').length, webgl: !!document.createElement('canvas').getContext('webgl2'), text: document.body?.innerText.slice(0, 150) };
  }).catch((e) => e.message)])));
  console.log(`     ${got}\n     ${[...new Set(heard)].slice(0, 30).join('\n     ')}`);
}

page = await ctx.newPage();
await page.goto(URL0);
await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });
ok(await started(page) === 1, 'release 1 opens and is saved');

shellAsked = 0;
await page.reload();
await started(page);
await page.waitForTimeout(1500);
ok(shellAsked === 0, `opening again downloads no app files (${shellAsked})`);

release = 2; signal = 'weak';
const result = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  await reg.update().catch(() => {});
  const w = reg.installing;
  if (!w) return 'nothing new';
  return new Promise((done) => w.addEventListener('statechange', () => { if (w.state !== 'installing') done(w.state); }));
});
ok(result === 'redundant', `an update that can't get every file is thrown away (${result})`);

signal = 'none';
await page.close();
await opensOffline(1, 'with no signal after that, the app still opens, on release 1');

signal = 'good';
await page.close();
page = await ctx.newPage();
await page.goto(URL0);
// asked again and again from here: waitForFunction does not wait for an async answer, it came back at once and the tab closed mid-update
for (const until = Date.now() + 60000; Date.now() < until; await new Promise((r) => setTimeout(r, 200))) {
  if (await shells(page).catch(() => '') === 'shell-release-2') break; // no answer while the page reloads itself
}
// a new tab: this one may be reloading itself onto the new version right now (js/app.js, controllerchange)
await page.close();
page = await ctx.newPage();
await page.goto(URL0);
const now = await started(page);
// it may still be switching (the app reloads itself onto a new version), so give it the chance to finish
const moved = now === 2 || await page.waitForFunction(() => window.hotspot && self.RELEASE === 2, null, { timeout: 20000 }).then(() => true, () => false);
ok(moved, `with signal back, it moves to release 2 (first look: ${now})`);
ok(await shells(page) === 'shell-release-2', 'and release 1 is cleared away');

signal = 'none';
await page.close();
await opensOffline(2, 'release 2 opens with no signal');

release = 3; signal = 'stall';
await page.close();
// Chrome may hold a finished update back while the old version is still busy, so it can take one more open
let opens = 0, got = false;
while (!got && opens < 3) {
  opens++;
  page = await ctx.newPage();
  await page.goto(URL0, { timeout: 15000 }).catch(() => {}); // rarely, a tab opened at the very moment of the switch hangs (so it did before Dec 24)
  got = await page.waitForFunction(() => window.hotspot && self.RELEASE === 3, null, { timeout: 15000 }).then(() => true, () => false);
  if (!got) await page.close();
}
ok(got && stalled.size === 3, `files that start and then hang are asked for again, and release 3 gets in (${stalled.size} hung, open ${opens})`);

await browser.close();
server.closeAllConnections();
server.close();
console.log(fails ? `\n${fails} FAILED` : '\nall update checks passed');
process.exit(fails ? 1 : 0);

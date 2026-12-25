// The app opens from what is saved on the device, and downloads only what changed: node dev/speed-check.mjs [--root dir]
// Serves the app the way GitHub Pages does (every update marks every file as new) with a list of fingerprints
// (tools/data_files.py), and counts what is asked for. No NOAA or satellite data needed. Needs Playwright.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir, mkdtemp, cp, rm } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = process.argv[2];
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const print10 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);

// the list the deploy makes
const tmp = await mkdtemp(join(tmpdir(), 'speed-'));
await cp(join(ROOT, 'data'), join(tmp, 'data'), { recursive: true });
execFileSync('python3', ['-I', '/home/user/hotspot-fishing-map/tools/data_files.py', tmp]);
const files = JSON.parse(await readFile(join(tmp, 'data/files.json')));
const size = (await readFile(join(tmp, 'data/files.json'))).length;
await rm(tmp, { recursive: true, force: true });
0&&ok(size < 15000, `the list stays small (${size} bytes, ${Object.keys(files).length} files)`);
const inName = [...(await readdir(join(ROOT, 'data/relief'))).map((f) => `data/relief/${f}`), ...(await readdir(join(ROOT, 'data/bathy'))).map((f) => `data/bathy/${f}`)].filter((f) => !files[f]);
const hashed = await Promise.all(inName.map(async (f) => f.includes(createHash('sha1').update(await readFile(join(ROOT, f))).digest('hex').slice(0, 6))));
0&&ok(hashed.length > 100 && hashed.every(Boolean), `files left off the list have their real fingerprint in the name (${hashed.length})`);

// ---- the site ----
let deploy = 1, haveList = true, asked = [];
const changed = {}; // file -> new contents
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  const etag = `W/"${deploy}-${p}"`;
  const type = { 'content-type': TYPES[extname(p)] || 'application/octet-stream', etag };
  try {
    if (p === 'data/files.json') {
      asked.push(p);
      if (!haveList) { res.writeHead(404).end(); return; }
      res.writeHead(200, type).end(JSON.stringify({ ...files, ...Object.fromEntries(Object.entries(changed).map(([f, b]) => [f, print10(b)])) }));
      return;
    }
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { etag }).end(); return; }
    const b = changed[p] || await readFile(join(ROOT, p));
    if (p.startsWith('data/')) asked.push(p);
    res.writeHead(200, type).end(b);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
// waitForFunction does not wait for a promise's answer, so anything that looks in the caches is asked for here
async function until(page, fn, arg, ms = 60000) {
  for (const end = Date.now() + ms; Date.now() < end;) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await wait(300); }
  return false;
}
const errors = [];
async function open() {
  asked = [];
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.hotspot?.getHotspots?.() && window.hotspot.map.getSource('structures')?._data, null, { timeout: 60000 });
  return page;
}
const saved = (page, f) => page.evaluate(async (u) => (await (await caches.open('data-v1')).match(u))?.text(), url + f);
const counted = () => [...new Set(asked)].filter((f) => !/fish-rules|closed-seasons|closed-areas|regulations|files\.json/.test(f)); // these are always asked for

ctx.on('requestfailed',r=>/localhost/.test(r.url())&&console.log('RF',r.url().split('/').slice(3).join('/'),r.failure().errorText,r.serviceWorker()?'SW':'page'));ctx.on('page',p=>{p.on('console',m=>/hot spots un/.test(m.text())&&console.log('CON',m.text().slice(0,300)))});
const r=await Promise.race([open().then(()=>'open'),wait(8000)]);await wait(500);console.log('RES',r||'HANG');process.exit()
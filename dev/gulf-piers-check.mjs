// Fishing piers from Alabama to Texas (docs/PIERS.md): node dev/gulf-piers-check.mjs   Browser (Playwright), about 30 seconds.
// The list: every line sourced, closed piers say so, nothing made for Florida on another state's card. Then the app on a phone and two tablets.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname } from 'node:path';
import { createRequire } from 'node:module';
import { cardHTML, catchFor, findPiers, joinPiers, pierDots } from '../js/piers.js';
import { setStates, stateAt } from '../js/staterules.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const fl = read('data/piers.json'), gulf = read('data/gulf-piers.json'), data = joinPiers(fl, gulf), G = gulf.piers, by = Object.fromEntries(G.map((p) => [p.id, p]));
setStates(read('data/state-rules.json'), read('data/gulf-waters.json'));

try { execFileSync('python3', ['-I', 'tools/gulf_ramps_2026_12/build_piers.py', '--check'], { stdio: 'pipe' }); ok(true, 'data/gulf-piers.json matches its notes'); } catch (e) { ok(false, String(e.stderr)); }
ok(new Set(data.piers.map((p) => p.id)).size === data.piers.length && !Object.keys(gulf.sources).some((k) => fl.sources[k]) && !Object.keys(gulf.catch).some((k) => fl.catch[k]), `${G.length} piers: no id, source or area is used twice across the two files`);
ok(G.every((p) => p.name && p.city && p.lon < -87.52 && stateAt(p.lon, p.lat) === p.state), 'every pier is in the state it says');
ok(!fl.piers.some((p) => p.state), "none of Florida's piers carries another state");
ok(!/\d{3}[-. )]*\d{3}[-. ]+\d{4}/.test(JSON.stringify(G)), 'no phone numbers');
for (const l of G.flatMap((p) => [p.status, ...(p.facts || []), p.own_license].filter(Boolean))) {
  if (!l.src.length || !l.src.every((s) => gulf.sources[s])) ok(false, `no source: ${l.text}`);
  if (l.src.every((s) => 'DF'.includes(gulf.sources[s]?.grade)) && l.is !== 'closed') ok(false, `source under C: ${l.text}`);
  if (/\b\d+\s*(inch|inches|in\.)|per person per day|bag limit/i.test(l.text)) ok(false, `a fish limit is typed in: ${l.text}`);
}
const card = (p, m = 7) => cardHTML(data, p, m), own = (p) => card(p).replace(/<a class="lt-src".*?<\/a>/g, ''); // own: without the source links
ok(G.every((p) => !/FWC|MyFWC|Florida residents|shore fishing permit|part of Florida|Keys/.test(own(p))), "no card shows Florida's rules, license or anglers");
ok(G.every((p) => /License/.test(card(p)) && card(p).includes({ AL: 'Alabama', MS: 'Mississippi', LA: 'Louisiana', TX: 'Texas' }[p.state])), 'every card has its own state and license line');
ok(['AL', 'MS'].every((s) => G.filter((p) => p.state === s).every((p) => [...Array(12).keys()].every((m) => catchFor(data, p, m + 1)?.n >= 60))), 'Alabama and Mississippi piers have numbers for every month, 60 anglers or more');
ok(G.filter((p) => 'LA TX'.includes(p.state)).every((p) => !catchFor(data, p, 7) && /we leave this blank/.test(card(p))), 'Louisiana and Texas leave the catches blank and say why');
ok(catchFor(data, by['AL-0010'], 7).pct.spanish > 3 * catchFor(data, by['AL-0010'], 1).pct.spanish, 'Gulf State Park: Spanish mackerel in July far ahead of January');
ok(/Closed/.test(card(by['LA-3504'])) && /Closed/.test(card(by['LA-3325'])) && /Call first/.test(card(by['LA-0050'])), 'the storm-closed piers say so');
ok(G.filter((p) => p.rough).every((p) => !/data-pr-act="map"/.test(card(p)) && !pierDots(data).features.some((f) => f.properties.id === p.id)), 'a pier we only know roughly has no dot');
ok(/Closed/.test(card(by['MS-lighthouse'])) && /Open/.test(card(by['LA-0150'])) && !by['LA-0150'].has, "Biloxi's Lighthouse Pier says Closed, and the new Caminada pier says Open without the old bridge's extras");
const near = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * 0.87) * 111000; // meters
ok(!G.some((a, i) => G.slice(i + 1).some((b) => !a.rough && !b.rough && near(a, b) < 60)), 'no pier is on the map twice');
const jax = { lat: 30.29, lon: -81.39 }, pens = { lat: 30.33, lon: -87.3 }, bil = { lat: 30.39, lon: -88.9 };
ok([jax, pens].every((from) => !findPiers(data, { from, water: 'all' }).some((h) => h.p.state)) && findPiers(data, { from: bil }).every((h) => h.p.state), 'each side of the Florida line lists its own piers');
ok(findPiers(data, { from: jax, text: 'biloxi' }).length >= 1 && findPiers(data, { from: bil, text: 'jacksonville beach' }).length >= 1, 'typing a name finds a pier on either side');
ok(joinPiers(fl, null).piers.length === fl.piers.length, "Florida's list works without the other file");

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
await Promise.all([['phone', 412, 915, 1], ['upright tablet', 800, 1205, 1], ['sideways tablet, large text', 1205, 800, 1.5]].map(async ([name, width, height, big]) => {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 500, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/Chicago' });
  await ctx.addInitScript((b) => {
    localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (b > 1) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${b * 100}%`; });
  }, big);
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message));
  let block = true;
  await page.route('**/gulf-piers.json', (r) => (block ? r.abort() : r.continue()));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.waitForSelector('.safety-ok'); await page.evaluate(() => document.querySelector('.safety-ok').click());
  const open = () => page.evaluate(() => document.getElementById('tm-piers').click()), sheet = page.locator('#piers-sheet');
  await open(); await page.waitForSelector('.pr-row');
  ok(!/Alabama|Mississippi|Texas/.test(await sheet.innerText()), `${name}: Florida's list stands on its own when the other file fails`);
  await page.evaluate(() => { document.querySelector('[data-pr-act="close"]').click(); window.hotspot.map.jumpTo({ center: [-88.9, 30.3], zoom: 9 }); });
  await open();
  await page.waitForFunction(() => /did not load/.test(document.querySelector('#piers-sheet').innerText));
  block = false;
  await page.evaluate(() => document.querySelector('[data-pr-act="close"]').click());
  await open(); await page.waitForSelector('.pr-row');
  const list = await sheet.innerText();
  ok(/Mississippi/.test(list) && !/, Florida|Escambia/.test(list) && /Closed|Open/.test(list), `${name}: over Mississippi the list is that side's, after a failed download too`);
  await page.fill('.pr-find', 'ken combs'); await page.click('.pr-row');
  await page.waitForFunction(() => /Highway 90/.test(document.querySelector('.pr-kv')?.innerText || ''));
  const text = await sheet.innerText();
  ok(/Open again|open again/.test(text) && /1 in \d+ anglers/.test(text) && /in Mississippi/.test(text) && !/MyFWC|FWC Fish Rules/.test(text), `${name}: the card has the status, the license, the odds and no Florida rule`);
  await page.locator('.pr-fish > summary').first().click();
  ok(!/MyFWC|FWC Fish Rules/.test(await sheet.innerText()), `${name}: a fish opened there shows no Florida rule`);
  const bad = await page.evaluate(() => { const s = document.getElementById('piers-sheet'); return [s.scrollWidth > s.clientWidth + 1 && 'runs off the side', ...[...s.querySelectorAll('button, summary, .wide-btn')].filter((b) => b.offsetParent && !b.classList.contains('dp-link') && b.getBoundingClientRect().height < 40).map((b) => b.textContent.trim().slice(0, 30))].filter(Boolean); });
  ok(!bad.length, `${name}: nothing runs off the side, buttons are big enough ${bad}`);
  await page.click('[data-pr-act="map"]'); await page.waitForTimeout(2500);
  const at = await page.evaluate(() => { const m = window.hotspot.map, c = m.project([-89.04403, 30.37695]); return { n: m.queryRenderedFeatures([[c.x - 5, c.y - 5], [c.x + 5, c.y + 5]], { layers: ['piers-circle'] }).map((f) => f.properties.name) }; });
  ok(at.n.some((n) => /Ken Combs/.test(n)), `${name}: Show on map puts its dot there`);
  ok(!errors.length, `${name}: no errors ${errors.join(' | ')}`);
  await ctx.close();
})).catch((e) => ok(false, e.message));
await browser.close(); server.close();
console.log(fails ? `${fails} FAILED` : 'All Gulf pier checks pass');
process.exit(fails ? 1 : 0);

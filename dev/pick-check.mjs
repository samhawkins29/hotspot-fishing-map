// Picking a fish and going (Playwright): Top spots measures from one inlet, the list stays put when a spot is tapped,
// a tap always opens the card (animations on and off) under the spot's name, Fish to target now lists the water it
// goes to, and Search finds a fish by the names people use.   node dev/pick-check.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(ROOT, normalize(p))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, ok));
const URL0 = `http://localhost:${server.address().port}/`;
let bad = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) bad++; };
const browser = await chromium.launch();

async function open({ reducedMotion = 'no-preference', from = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block', reducedMotion });
  await ctx.addInitScript((f) => { localStorage.setItem('hotspot.tour.v1', 'done'); if (f && !localStorage.getItem('hotspot.fishrank.from.v1')) localStorage.setItem('hotspot.fishrank.from.v1', f); }, from);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  await page.goto(URL0);
  await page.locator('button:has-text("I agree")').first().click({ timeout: 90000 });
  await page.waitForFunction(() => window.hotspot?.getHotspots?.() && window.hotspot?.getInshore?.(), null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => document.querySelectorAll('.sheet .close-btn').forEach((x) => x.offsetHeight && x.click()));
  return page;
}
const list = (page) => page.evaluate(() => [...document.querySelectorAll('.ts-list li')].map((l) => ({ name: l.querySelector('.ts-what').firstChild.textContent.trim(), where: l.querySelector('small')?.innerText || '', score: l.querySelector('.ts-score').innerText })));
/** The list once it has stopped changing. */
async function settled(page) {
  let was = '';
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); const now = JSON.stringify(await list(page)); if (now !== '[]' && now === was) return JSON.parse(now); was = now; }
  return JSON.parse(was || '[]');
}
const pick = (page, id) => page.evaluate((f) => hotspot.getHotspots().setSelected([f]), id);

const jobs = [];
// all of the screen is the wrong water for the fish: one line says so, with the reason under See more (js/fish-water.js)
jobs.push(async () => {
  const page = await open();
  await page.evaluate(() => hotspot.route.item.setOn(false));
  // December, so the winter lines apply on any day
  await page.evaluate(() => hotspot.getHotspots().setMonth(12));
  const see = async (id, center, zoom) => {
    await page.evaluate(([c, z]) => { hotspot.getHotspots().setSelected([]); hotspot.map.jumpTo({ center: c, zoom: z }); }, [center, zoom]);
    await page.waitForTimeout(500);
    await pick(page, id);
    await page.waitForFunction(() => !document.querySelector('#top-card .ts-finding') && document.querySelector('#top-card .ts-upd'), null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    return page.evaluate(() => ({ text: [...document.querySelectorAll('#top-card .ts-wrong, #top-card .ts-past .ts-note')].map((e) => e.innerText), why: document.querySelector('.ts-wrong-why')?.textContent || '' }));
  };
  const inside = await see('wahoo', [-80.86, 29.95], 10); // first: the line must be about the list it comes with, not the one before
  const beach = await see('wahoo', [-81.3, 29.95], 10.2), blue = await see('cobia', [-79.7, 29.9], 9.8), ledge = await see('wahoo', [-80.28, 29.9], 9.5);
  ok(inside.text.length === 1 && /inside the ledge/.test(inside.text[0]), `wahoo inside the ledge in winter: possible, not wrong ("${inside.text}")`);
  ok(beach.text.length === 1 && /^Too shallow/.test(beach.text[0]) && beach.why, `wahoo by the beach: one line says it's the wrong water ("${beach.text}")`);
  ok(blue.text.length === 1 && /^Too deep/.test(blue.text[0]) && blue.why, `cobia in blue water: the same ("${blue.text}")`);
  ok(!/^Too/.test(ledge.text[0] || ''), `wahoo on the ledge: no such line ("${ledge.text}")`);
  await page.context().close();
});
// clearly better water just past the edge of the screen (Samuel, Dec 25: wahoo picks inside the ledge, which was off screen).
// No satellite data here, so the ledge doesn't stand out for wahoo: red snapper has the clear steps, wahoo tests the line.
jobs.push(async () => {
  const page = await open();
  await page.evaluate(() => hotspot.route.item.setOn(false));
  await pick(page, 'red_snapper');
  await settled(page);
  // a view off northeast Florida whose best is 5+ points under the best within 15 nm east of it
  const view = await page.evaluate(() => {
    const { score, grid: G } = hotspot.getHotspots().scoreGrid();
    const best = (w, e, s, n) => { let m = 0; for (let y = Math.ceil((G.north - n) / G.step); y <= (G.north - s) / G.step; y++) for (let x = Math.ceil((w - G.west) / G.step); x <= (e - G.west) / G.step; x++) m = Math.max(m, score[y * G.width + x]); return m; };
    hotspot.map.jumpTo({ center: [-81, 29.9], zoom: 9.5 });
    const b = hotspot.map.getBounds(), w = b.getEast() - b.getWest(), h = b.getNorth() - b.getSouth();
    for (let s = 29.2; s < 30.6; s += 0.1) for (let e = -81; e < -80.1; e += 0.04) { const a = best(e - w, e, s, s + h), c = best(e + 0.03, e + 0.25, s, s + h); if (a >= 55 && c >= a + 5) return [e - w / 2, s + h / 2]; }
    return null;
  });
  ok(view, 'better water past the edge: found a view to test it on');
  await page.evaluate((v) => { hotspot.getHotspots().setSelected([]); if (v) hotspot.map.jumpTo({ center: v }); }, view);
  await page.waitForTimeout(500);
  await pick(page, 'red_snapper');
  const was = await settled(page), top = (l) => Math.max(...l.map((z) => +z.score)), text = await page.locator('#top-card .ts-past').innerText({ timeout: 3000 }).catch(() => '');
  const [, score, nm] = text.match(/screen: (\d+), about (\d+) nm/) || [];
  ok(+score > top(was) + 3 && +nm <= 20, `better water past the edge: Top spots says so ("${text.replace(/\n/g, ' ')}")`);
  if (text) {
    await page.locator('#top-card .ts-go').click();
    await page.waitForTimeout(2500);
    const now = await settled(page);
    ok(top(now) > top(was), `Show me: the list now has better water (${was.map((z) => z.score)} / ${now.map((z) => z.score)})`);
  }
  const inside = [[-81.5, 29.5], [-80.9, 30.0]]; // the beach: no ledge on screen
  await pick(page, 'wahoo');
  await page.evaluate((v) => { hotspot.map.fitBounds(v, { duration: 0 }); hotspot.route.item.setOn(true); }, inside);
  await page.waitForSelector('#route-card .rt-show', { timeout: 20000 }).catch(() => {});
  const line = () => page.evaluate(() => { const b = hotspot.map.getBounds(), p = hotspot.route.plan; return { n: p?.points?.length || 0, on: (p?.points || []).filter((q) => b.contains([q.lon, q.lat])).length }; });
  const a = await line();
  ok(a.n > 1 && a.on === 0, `a new trolling line goes to the best water in reach, off the screen (${a.n} points, ${a.on} on screen)`);
  await page.locator('#route-card .rt-show').click();
  await page.waitForTimeout(2500);
  const b = await line();
  ok(b.on === b.n && b.n === a.n, `Show the line: all ${b.on} of ${b.n} points on screen`);
  await page.context().close();
});
for (const id of ['red_snapper', 'wahoo', 'spotted_seatrout']) jobs.push(async () => { // every row, one after the other
  const page = await open();
  await pick(page, id);
  const was = await settled(page);
  for (let k = 0; k < was.length; k++) {
    await page.locator('.ts-list button').nth(k).click();
    await page.waitForSelector('#info-sheet:not([hidden]) .sc-head h3', { timeout: 20000 });
    await page.waitForTimeout(2500);
    await page.evaluate(() => document.querySelector('#info-sheet .close-btn').click());
  }
  const now = await settled(page);
  ok(was.length && JSON.stringify(now) === JSON.stringify(was), `${id}: the same list after tapping all ${was.length} (${was.map((z) => z.score)} / ${now.map((z) => z.score)})`);
  await page.context().close();
});

for (const reducedMotion of ['no-preference', 'reduce']) jobs.push(async () => {
  const how = reducedMotion === 'reduce' ? 'animations off' : 'animations on';
  const page = await open({ reducedMotion });
  await pick(page, 'sheepshead');
  const before = await settled(page), n = Math.max(0, before.findIndex((z) => / Reef|Barge|Tug|Hole/.test(z.name)));
  await page.locator('.ts-list button').nth(n).click();
  const card = await page.waitForSelector('#info-sheet:not([hidden]) .sc-head h3', { timeout: 15000 }).then((h) => h.innerText(), () => '');
  ok(card === before[n]?.name, `${how}: tapping "${before[n]?.name}" opens its card (title "${card}")`);
  await page.waitForTimeout(6000); // inshore spots for the new view arrive
  await page.evaluate(() => document.querySelector('#info-sheet .close-btn').click());
  const after = await settled(page);
  ok(before.length > 1 && JSON.stringify(after) === JSON.stringify(before), `${how}: the list is the same after the tap (${before.map((z) => z.score)} / ${after.map((z) => z.score)})`);
  if (reducedMotion === 'reduce') {
    await page.locator('.ts-list button').nth(n).click();
    await page.locator('#info-sheet [data-onw="goto"]').click({ timeout: 15000 });
    await page.waitForTimeout(500);
    ok((await page.evaluate(() => document.body.innerText)).includes(before[n].name) && !(await page.evaluate(() => document.body.innerText)).includes('Map spot'), 'Go To says the spot\'s name');
  }
  await page.context().close();
});

jobs.push(async () => { // one start for every run
  const page = await open();
  await pick(page, 'wahoo');
  const from = [...new Set((await settled(page)).map((z) => z.where.match(/run.* from ([^·]+?)( ·.*)?$/)?.[1]).filter(Boolean))];
  ok(from.length === 1 && from[0] === 'Mayport', `no inlet picked: every run is from the inlet by the opening map (${from.join(', ')})`);

  // Search
  const search = async (q) => { await page.evaluate((v) => { const i = document.querySelector('.srch-input, #search-sheet input, input[type=search]'); const el = [...document.querySelectorAll('input')].find((x) => /reef, wreck|Search/i.test(x.placeholder) && x.closest('[id*=search], .srch, [class*=srch]')) || i; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, q); await page.waitForTimeout(150);
    return page.evaluate(() => { const g = document.querySelector('.srch-group'); return { group: g?.querySelector('h3')?.textContent || '', first: g?.querySelector('.srch-txt')?.firstChild.textContent || '' }; }); };
  for (const [q, want] of [['speckled trout', /seatrout/i], ['trout', /trout/i], ['snapper', /snapper/i], ['grouper', /grouper|gag|scamp/i], ['shark', /shark/i], ['ling', /cobia/i], ['snaper', /snapper/i], ['mahi', /mahi|dolphin/i]]) {
    const r = await search(q); ok(r.group === 'Fish' && want.test(r.first), `search "${q}": ${r.group}, ${r.first}`);
  }
  const inlet = await search('mayport inlet'); ok(inlet.group === 'Places' && /Mayport/.test(inlet.first), `search "mayport inlet": ${inlet.group}, ${inlet.first}`);
  const reef = await search('mr site barge'); ok(/Reefs/.test(reef.group), `search "mr site barge": ${reef.group}, ${reef.first}`);
  await page.context().close();
});

jobs.push(async () => { // Fish to target now, leaving from Destin with the map still off Jacksonville
  const page = await open({ from: 'destin' });
  await pick(page, 'gray_triggerfish'); await settled(page);
  await page.evaluate(() => document.querySelector('#tm-fishrank, [id*=fishrank]')?.click());
  await page.waitForSelector('[data-fr-show], .fr-row, #fishrank-sheet li button', { timeout: 60000 }).catch(() => {});
  await page.locator('#fishrank-sheet button:has-text("triggerfish"), .sheet:not([hidden]) button:has-text("Gray triggerfish")').first().click({ timeout: 60000 });
  await page.waitForTimeout(3000);
  const l = await settled(page), c = await page.evaluate(() => hotspot.map?.getCenter?.().lng);
  ok(l.length && l.every((z) => /Destin/.test(z.where)), `Fish to target now from Destin lists Destin's water (${l.map((z) => z.where).join(' | ')}; map at ${c})`);
  await page.context().close();
});
jobs.push(async () => { // right after opening, on a slow device: no "Nothing scores" before the scores are in, no rows that change
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => localStorage.setItem('hotspot.tour.v1', 'done'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 3 });
  await page.goto(URL0);
  await page.locator('button:has-text("I agree")').first().click({ timeout: 90000 });
  await page.waitForFunction(() => window.hotspot?.getHotspots?.(), null, { timeout: 90000 });
  const watch = (fish) => page.evaluate(async (f) => {
    const seen = [], card = document.querySelector('#top-card');
    const look = () => {
      const t = card.querySelector('.ts-finding') ? 'finding' : /Nothing scores|Not their season/.test(card.innerText) ? 'nothing'
        : [...card.querySelectorAll('.ts-list li')].map((l) => l.innerText).join('/');
      if (!card.hidden && t && t !== seen.at(-1)) seen.push(t);
    };
    const mo = new MutationObserver(look); mo.observe(card, { childList: true, subtree: true, attributes: true });
    const hs = hotspot.getHotspots();
    for (const id of hs.selected) hs.toggleSpecies(id, false);
    hs.toggleSpecies(f, true);
    for (let i = 0; i < 100 && !(seen.length && seen.at(-1) !== 'finding'); i++) await new Promise((r) => setTimeout(r, 200));
    await new Promise((r) => setTimeout(r, 5000));
    mo.disconnect();
    return seen;
  }, fish);
  for (const [fish, when] of [['wahoo', 'just opened'], ['cobia', 'after wahoo']]) {
    const s = await watch(fish);
    ok(s.length === 2 && s[0] === 'finding' && s[1].length > 20, `${fish}, ${when}: "Finding spots…", then the list once (${s.map((t) => t.slice(0, 30).replace(/\n/g, ' ')).join(' > ')})`);
  }
  await ctx.close();
});
// three pages at a time
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) { const j = jobs.shift(); await j().catch((e) => ok(false, e.message.split('\n')[0])); } }));
await browser.close(); server.close();
console.log(bad ? `${bad} problem(s)` : 'all good');
process.exit(bad ? 1 : 0);

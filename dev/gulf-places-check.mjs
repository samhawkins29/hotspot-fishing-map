// Reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas: node dev/gulf-places-check.mjs [phone|tablet|search] [--shots dir]
// The list (sources, places, no-anchor notes, no typed limits), dots that never bury the map, then the app: read only when wanted,
// taps, search from anywhere, a failed download tried again, and the hot spot math never sees these places. Needs Playwright.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { dotZooms, ALL_GULF_ZOOM } from '../js/dots.js';
import { setNoAnchor, noAnchorNote } from '../js/no-anchor.js';
import { setStates, stateAt, STATES } from '../js/staterules.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const J = (p) => JSON.parse(readFileSync(p, 'utf8'));
const G = J('data/gulf-places.json').features, F = J('data/structures.json').features, types = J('data/structure_types.json');
const P = G.map((f) => f.properties);
setStates(J('data/state-rules.json'), J('data/gulf-waters.json'));
// whose rules count at a place goes by the federal lines, which put some Louisiana lease blocks off Mississippi or Texas
const lawOf = (c) => STATES[stateAt(...c)].name;

// ---- the list ----
ok(G.length > 6000 && new Set([...F, ...G].map((f) => f.properties.id)).size === F.length + G.length, `${G.length} places, no id twice, none shared with Florida`);
ok(P.every((p) => p.sources?.length && p.name && types[p.structure_type]?.label && /^(AL|MS|LA|TX)$/.test(p.state)), 'every place has a source, a name, a known type and a state');
ok(G.every(({ geometry: { coordinates: [x, y] } }) => x > -98.5 && x < -87.3 && y > 23.5 && y < 31.5), 'every place is inside the western map');
ok(!P.some((p) => /\b(bag|limit of|per person|inches|minimum size)\b/i.test(`${p.description} ${p.regulation_note || ''}`)), 'no size or bag limit typed on a place');
ok(!/divespots|navionics|activecaptain|fishtrack/i.test(JSON.stringify(P.map((p) => p.sources))), 'no source we may not use');
const rigs = P.filter((p) => p.category === 'platform' && p.structure_type === 'oil_platform');
ok(rigs.length > 900 && rigs.every((p) => /2026/.test(`${p.description} ${p.sources}`)), `${rigs.length} rigs, each with the date of the government list`);
const inside = (x, y, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const raw = J('tools/gulf_places_2026_12/areas.json'), areas = Array.isArray(raw) ? raw : raw.areas || raw.features;
const ringOf = (a) => a.ring || a.polygon || a.coordinates || a.geometry?.coordinates[0];
const N = J('data/no-anchor.json').areas; setNoAnchor({ areas: N });
ok(N.length === areas.length && N.every((a, i) => JSON.stringify(a.ring) === JSON.stringify(ringOf(areas[i])) && a.source), 'the no-anchor banks on the map are the ones in the rule');
ok(G.every((f) => !!noAnchorNote(...f.geometry.coordinates) === /anchor/i.test(f.properties.regulation_note || '')), 'open water and reefs agree on where not to anchor');
ok(!noAnchorNote(-86.5, 30) && /sanctuary/i.test(noAnchorNote(-93.82, 27.875)), 'none off Destin; West Flower Garden Bank says sanctuary');
const held = G.filter((f) => areas.some((a) => inside(...f.geometry.coordinates, ringOf(a))));
ok(held.length > 100 && held.every((f) => /anchor/i.test(f.properties.regulation_note || '')), `${held.length} places inside a sanctuary or coral area all carry the no-anchor note`);

// ---- the dots ----
const all = [...F, ...G], zooms = dotZooms(all);
const xy = (f, z) => { const [lon, lat] = f.geometry.coordinates, k = (512 * 2 ** z) / 360; return [(lon + 180) * k, -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI) * k]; };
for (const z of [6, 8, 9, 10]) {
  const p = all.filter((f, i) => i >= F.length && zooms[i] <= z).map((f) => xy(f, z)).sort((a, b) => a[0] - b[0]);
  let gap = Infinity;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length && p[j][0] - p[i][0] < 24; j++) gap = Math.min(gap, Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]));
  ok(p.length > 100 && gap >= (z < 9 ? 23.9 : 13.9), `zoom ${z}: ${p.length} dots off the four states, none closer than ${gap.toFixed(1)} px`);
}
ok(zooms.every((z) => z <= ALL_GULF_ZOOM) && F.every((f, i) => zooms[i] <= 9), `every Florida dot is out by zoom 9, the rest by ${ALL_GULF_ZOOM}`);

// ---- the app ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
let asked = 0, broken = true;
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  if (p === 'data/gulf-places.json') { asked++; if (broken) { res.writeHead(503).end(); return; } }
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: shots ? 2 : 1 });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && window.hotspot.getHotspots?.(), null, { timeout: 60000 });
  await page.click('.safety-ok').catch(() => {});
  return { ctx, page, errors };
}
const go = (page, c, zoom) => page.evaluate(([center, z]) => { window.hotspot.map.jumpTo({ center, zoom: z }); }, [c, zoom]);
const dotAt = (page, c) => page.waitForFunction(([x, y]) => { const m = window.hotspot.map; if (!m.loaded && !m.isStyleLoaded()) return false; return m.queryRenderedFeatures(m.project([x, y]), { layers: ['structures-circle'] }).length > 0; }, c, { timeout: 20000 }).then(() => true, () => false);
const place = (test) => { const f = G.find((g) => test(g.properties)); return [f.geometry.coordinates, f.properties]; };
async function tap(page, c) {
  await page.evaluate(() => document.querySelector('#info-sheet:not([hidden]) .sheet-close, #info-sheet:not([hidden]) [aria-label^=Close]')?.click()); // an open card pulls the map back to its spot
  await page.waitForTimeout(500);
  await go(page, c, 14);
  if (!(await dotAt(page, c))) return '';
  const pt = await page.evaluate((q) => { const m = window.hotspot.map, p = m.project(q), r = m.getContainer().getBoundingClientRect(); return [p.x + r.x, p.y + r.y]; }, c);
  await page.touchscreen.tap(...pt);
  await page.waitForFunction(() => !document.getElementById('info-sheet').hidden, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return page.evaluate(() => document.getElementById('info-body').textContent.replace(/\s+/g, ' '));
}
const only = ['phone', 'tablet', 'search'].find((n) => process.argv.includes(n));
for (const [name, w, h] of [['phone', 412, 892], ['tablet', 1280, 800]]) {
  if (only && only !== name) continue;
  asked = 0; broken = name === 'phone';
  const { ctx, page, errors } = await open(w, h);
  await go(page, [-81.2, 30.38], 9);
  await page.waitForTimeout(800);
  ok(asked === 0, `${name}: not downloaded off Jacksonville`);
  const [rig, rp] = place((p) => p.structure_type === 'oil_platform' && p.state === 'LA');
  await go(page, rig, 12);
  if (broken) {
    await page.waitForTimeout(1500);
    const first = asked; broken = false;
    await go(page, [rig[0] + 0.01, rig[1]], 12);
    ok(first > 0 && await dotAt(page, rig), 'phone: a failed download is tried again when the map moves');
  }
  let t = await tap(page, rig);
  ok(t.includes(rp.name) && /2026/.test(t) && /Bureau of Ocean Energy|BOEM/.test(t), `${name}: a Louisiana rig opens its card with the source and list date`);
  ok(t.includes(`off ${lawOf(rig)}, so Florida's rules are not`) && !/FWC/.test(t), `${name}: with no fish picked it says whose rules count`);
  if (shots) await page.screenshot({ path: join(shots, `${name}-rig.png`) });
  await page.evaluate(() => document.getElementById('btn-rules').click());
  await page.waitForFunction(() => document.querySelector('#rules-fish'), null, { timeout: 15000 }).catch(() => {});
  const sheet = await page.evaluate(async () => { const s = document.querySelector('#rules-fish'); if (!s) return 'no list'; s.value = 'red_snapper'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); const x = document.querySelector('#rules-fish-out').textContent; document.querySelector('#rules-sheet [data-close], #rules-sheet .sheet-close, #rules-sheet [aria-label^=Close]')?.click(); return x; });
  ok(sheet.includes(`Rules off ${lawOf(rig)}`) && !/FWC/.test(sheet), `${name}: Fishing rules there gives ${lawOf(rig)}'s red snapper rules, not Florida's`);
  const [bank, bp] = place((p) => /anchor/i.test(p.regulation_note || '') && p.structure_type === 'survey_reef_camera');
  t = await tap(page, bank);
  ok(t.includes(bp.regulation_note.slice(0, 40)) && await page.evaluate(() => [...document.querySelectorAll('#info-body .warn')].some((e) => /anchor/i.test(e.textContent) && !e.closest('details'))), `${name}: the no-anchor note is in view, not folded`);
  if (shots) await page.screenshot({ path: join(shots, `${name}-bank.png`) });
  // open water inside a bank, no reef under the finger
  await page.evaluate(() => document.querySelector('#info-sheet:not([hidden]) .sheet-close, #info-sheet:not([hidden]) [aria-label^=Close]')?.click());
  await go(page, [-93.834, 27.902], 11.5); await page.waitForTimeout(1500);
  if (shots) await page.screenshot({ path: join(shots, `${name}-bank-map.png`) });
  ok(await page.evaluate(() => { const m = window.hotspot.map; return m.queryRenderedFeatures({ layers: ['no-anchor-line'] }).length > 0 && m.queryRenderedFeatures({ layers: ['no-anchor-label'] }).length > 0; }), `${name}: the bank is outlined and says no anchoring`);
  await go(page, [-93.834, 27.902], 15); await page.waitForTimeout(800);
  await page.touchscreen.tap(w / 2, h * 0.4); await page.waitForTimeout(1500);
  t = await page.evaluate(() => [...document.querySelectorAll('#info-body .warn')].filter((e) => !e.closest('details')).map((e) => e.textContent).join(' '));
  ok(/no boat may anchor here/.test(t), `${name}: a tap on open water there says no anchoring, in view`);
  // a fish picked: the card must not judge a place the score has not been tested on
  await page.evaluate(async () => { const s = window.hotspot.getHotspots(); await s.setSelected(['red_snapper']); s.item.setOn(true); });
  const [reef, ap] = place((p) => p.state === 'AL' && p.depth_ft > 80 && p.structure_type === 'reef_modules');
  t = await tap(page, reef);
  if (shots) await page.screenshot({ path: join(shots, `${name}-alabama-reef.png`) });
  // right beside Florida, where its own scores still reach, and with fish picked: nothing of Florida's on the card
  await page.evaluate(() => window.hotspot.getHotspots().setSelected(['red_snapper', 'king_mackerel', 'yellowfin_tuna', 'blackfin_tuna', 'red_drum']));
  for (const st of ['AL', 'MS', 'LA', 'TX']) {
    const [c] = place((p) => p.state === st && (st !== 'AL' || p.lon_dm?.startsWith('087\u00b0 3') || p.lon_dm?.startsWith('87\u00b0 3')));
    const all = await tap(page, c), cards = await page.evaluate(() => [...document.querySelectorAll('#info-body .hs, #info-body .hs-card:not(.hs-state), #info-body .hs-rules')].filter((e) => !/^\s*Red snapper off (Mississippi|Louisiana|Texas)/.test(e.textContent)).length);
    // "See more" names its sources, and one may be a Florida agency: rules and scores are judged on the rest
    const words = await page.evaluate(() => { const x = document.getElementById('info-body').cloneNode(true); x.querySelectorAll('.hs-more-fish').forEach((e) => e.remove()); return x.textContent.replace(/\s+/g, ' '); });
    // red snapper is tested off these states (dev/west-scores-check.mjs); the other four picked here are not, and neither is any fish on reefs east of 88.5 W
    const west = c[0] < -88.5; // the scores there start at the seam
    const scored = await page.evaluate(() => [...document.querySelectorAll('#info-body .hs-card')].filter((e) => /\d+\/100/.test(e.textContent)).length);
    ok((all.match(/No score here yet/g) || []).length === (west ? 4 : 5) && scored <= (west ? 1 : 0) && all.includes(`Red snapper off ${lawOf(c)}`), `${name}: ${st} place has a card for each picked fish, and a score for none but red snapper${scored ? ' (scored)' : ''}: ${(all.match(/No score here yet/g) || []).length} without`);
    const full = lawOf(c), pos = await page.evaluate(() => document.querySelectorAll('#info-body [data-fr-wait]').length);
    ok(new RegExp(`${full} checked|${full}'s rules were copied`).test(words) && !pos && !cards && (!/FWC|Florida Fish/i.test(words) || /go by both states' rules/.test(words)), `${name}: ${st} place shows ${full}'s own rules for the picked fish, and no Florida score, limit or season`);
  }
  ok(t.includes(ap.name) && /not tested here yet/.test(t) && /Red snapper/i.test(t) && /Alabama checked/.test(t) && !/This reef in/.test(t), `${name}: an Alabama reef opens its card, says it is untested, and gives no fish list made for Florida`);
  ok(!errors.length, `${name}: no errors ${errors.join('; ')}`);
  await ctx.close();
}
if (!only || only === 'search') {
  broken = false; asked = 0;
  const { ctx, page } = await open(412, 892);
  await go(page, [-81.2, 30.38], 9);
  await page.evaluate(() => document.getElementById('btn-search').click());
  await page.waitForTimeout(1500);
  const box = page.locator('input[type=search], #search-input, .srch-in').first();
  await box.fill('unocal rig');
  await page.waitForTimeout(600);
  ok(asked === 1 && /Unocal Rig/.test(await page.evaluate(() => document.body.innerText)), 'search finds an Alabama rig reef from Jacksonville');
  await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nall good');
process.exit(fails ? 1 : 0);

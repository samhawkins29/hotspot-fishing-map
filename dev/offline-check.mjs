// Offline checks: node dev/offline-check.mjs
// 1. Every data file the app's code names is saved for offline (sw.js CORE_DATA on install, or the
//    offline pack in js/offline.js after the app opens with signal).
// 2. Every js/ and css/ file is in the service worker's SHELL_FILES.
// 3. "Download this area" saves the exact chart tile addresses MapLibre asks for, and counts tiles right.
// 4. The satellite file list covers every product day in a manifest.
import { readFileSync, readdirSync } from 'node:fs';
import { tileBBox, tilesFor, countTiles, tileURL, satFiles } from '../js/offline.js';
import { CHART_PLAIN, CHART_SHARP } from '../js/chart-tiles.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };

const sw = readFileSync('sw.js', 'utf8');
const off = readFileSync('js/offline.js', 'utf8');
const listOf = (src, name) => {
  const m = src.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`));
  return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
};
const core = new Set(listOf(sw, 'CORE_DATA'));
const pack = new Set(listOf(off, 'PACK_STATIC'));
const shell = new Set(listOf(sw, 'SHELL_FILES'));
ok(core.size > 20 && pack.size >= 4 && shell.size > 50, `read the lists (core ${core.size}, pack ${pack.size}, shell ${shell.size})`);

// 1. data files named in the code
const code = readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`js/${f}`, 'utf8')).join('\n');
for (const f of readdirSync('data')) {
  if (!/\.(json|bin|png)$/.test(f)) continue;
  if (!code.includes(f)) continue; // not loaded by the app (build input)
  const u = `data/${f}`;
  ok(core.has(u) || pack.has(u), `${u} is saved for offline`);
}
// guides and inshore tiles come from their index files
ok(/data\/guides\/\$\{/.test(off) && pack.has('data/guides/index.json'), 'every guide in data/guides/index.json is saved');
ok(/data\/inshore\/\$\{/.test(off) && pack.has('data/inshore/index.json'), 'every inshore tile in data/inshore/index.json is saved');
ok(/data\/bathy\/\$\{/.test(off) && pack.has('data/bathy/index.json'), 'every depth tile in data/bathy/index.json is saved');
ok(/data\/relief\/\$\{/.test(off) && pack.has('data/relief/index.json'), 'every shaded relief picture in data/relief/index.json is saved');

// 2. shell files
for (const dir of ['js', 'css']) {
  for (const f of readdirSync(dir)) if (/\.(js|css)$/.test(f)) ok(shell.has(`${dir}/${f}`), `${dir}/${f} in SHELL_FILES`);
}

// 3. tile addresses: a real MapLibre request (Dec 2026) and the WMS templates from js/chart-tiles.js
const tpl = CHART_PLAIN;
ok(tpl.includes('{bbox-epsg-3857}'), 'chart template uses {bbox-epsg-3857}');
// MapLibre asked for this tile (z9, x 140, y 212 over Mayport) with exactly this BBOX text
ok(tileBBox(140, 212, 9) === '-9079495.967826376,3365675.229452882,-9001224.450862356,3443946.7464169003', 'bbox text matches MapLibre to the digit');
ok(tileURL(tpl, { x: 140, y: 212, z: 9 }).includes('BBOX=-9079495.967826376,3365675.229452882,'), 'tile URL fills the bbox');
// areas saved before the sharp chart: sw.js turns the sharp address into the plain one to find them
const swap = sw.match(/url\.replace\('([^']+)', '([^']+)'\)/);
ok(swap && CHART_SHARP.includes(swap[1]) && CHART_SHARP.replace(swap[1], swap[2]) === CHART_PLAIN, 'sw.js finds areas saved with the plain chart');
const box = [-81.639, 30.143, -80.761, 30.617]; // 45 x 28 nm off Mayport
ok(tilesFor(box, 6, 13).length === countTiles(box, 6, 13), `tilesFor and countTiles agree (${countTiles(box, 6, 13)} tiles)`);
const z13 = tilesFor(box, 13, 13);
ok(z13.every((t) => t.x >= 2235 && t.x <= 2260 && t.y >= 3360 && t.y <= 3380), 'zoom 13 tiles are off north-east Florida');
ok(countTiles([-82.5, 29.5, -80, 31], 6, 13) < 8000, 'a 2.5 x 1.5 degree box at normal detail fits under the tile cap');

// 4. satellite files
const m = { products: {
  sst_blend: { items: [1, 2, 3, 4, 5, 6, 7].map((d) => ({ date: `2026-12-1${d}`, file: `sst_blend_2026121${d}.bin` })) },
  sst_latest: { items: [{ file: 'sst_latest.bin', age: 'sst_latest_age.bin', outline: 'sst_latest_fill.json' }] },
  chl: { items: [{ date: '2026-12-17', file: 'chl_20261217.bin', age: 'chl_20261217_age.bin' }, { date: '2026-12-18', file: 'chl_20261218.bin', age: 'chl_20261218_age.bin' }] },
} };
ok(satFiles(m).length === 7 + 2 + 4, 'all days of every product are in the download list (not the cloud-fill outline, which is no longer drawn)');
const latest = satFiles(m, { latestOnly: true });
ok(latest.length === 4 + 2 + 2 && latest.includes('sst_blend_20261214.bin') && !latest.includes('sst_blend_20261213.bin'), 'offline pack keeps the last 4 blends (hot spots) and the newest of the rest');

// service worker: weak-signal timeout is in place
ok(/NET_WAIT_MS\s*=\s*\d+/.test(sw) && sw.includes("Promise.race([net, slow])"), 'data files fall back to the saved copy on weak signal');
ok(sw.includes("req.cache === 'no-store'"), 'area downloads bypass the viewed-tiles cache');

console.log(fails ? `\n${fails} offline check(s) failed` : '\nAll offline checks passed');
process.exit(fails ? 1 : 0);

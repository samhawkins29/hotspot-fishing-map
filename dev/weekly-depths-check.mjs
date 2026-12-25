// The weekly depths (tools/chart/depths.py, check_depths.py): packing, damaged files, and the guard that keeps a bad NOAA download off
// the site.   node dev/weekly-depths-check.mjs
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const tmp = mkdtempSync(join(tmpdir(), 'depths-')), at = (...p) => join(tmp, ...p);
const py = (...a) => { const r = spawnSync('python3', a, { encoding: 'utf8' }); return { good: r.status === 0, text: r.stdout + r.stderr }; };
const depths = (...a) => py('-I', 'tools/chart/depths.py', ...a);
const guard = (dir, ...a) => py('tools/chart/check_depths.py', dir, '--last', at('last'), ...a);
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const save = (f, v) => writeFileSync(f, JSON.stringify(v));

for (const n of ['contours.json', 'charted-dangers.json', 'bathy']) cpSync(`data/${n}`, at('data', n), { recursive: true });
ok(depths('pack', at('data'), at('last')).good && depths('whole', at('last')).good, 'a set of depths packs, and is whole');
ok(guard(at('last')).good, 'the same depths again pass the guard');

/** A copy of the site's data with something changed, packed as a new week. */
function week(name, change) {
  cpSync(at('data'), at(name, 'data'), { recursive: true });
  change(at(name, 'data'));
  const r = depths('pack', at(name, 'data'), at(name, 'depths'));
  if (!r.good) console.log(r.text);
  return at(name, 'depths');
}
const marks = (change) => (d) => { const f = join(d, 'charted-dangers.json'), j = json(f); j.marks = change(j.marks); save(f, j); };
/** Change the cuts themselves: g is one tile, as in tools/bathy.py. */
const cuts = (code) => (d) => {
  const r = py('-c', `
import gzip, json, math, sys
import numpy as np
sys.path.insert(0, 'tools')
from bathy import pack
D = sys.argv[1] + '/bathy/'
for t in json.load(open(D + 'index.json'))['safe']:
    b = np.frombuffer(gzip.decompress(open(D + t['f'], 'rb').read()), 'u1').reshape(2, -1); n = math.isqrt(b.shape[1])
    g = np.cumsum(np.cumsum((b[0].astype('u2') | b[1].astype('u2') << 8).reshape(n, n), 0, dtype='u2'), 1, dtype='u2'); was = g.copy()
    ${code}
    if (g != was).any(): open(D + t['f'], 'wb').write(pack(g))
`, d);
  if (!r.good) throw new Error(r.text);
};
for (const [name, change] of [
  ['no wrecks', marks((m) => m.filter((x) => x[2] !== 0))],
  ['depths over dangers in feet, read as meters', marks((m) => m.map((x) => [x[0], x[1], x[2], x[3] && Math.floor(x[3] * 3.28), ...x.slice(4)]))],
  ['no dangers in one part of Florida', marks((m) => m.filter((x) => !(x[1] > 24 && x[1] < 25)))],
  ['half of a depth line gone', (d) => { const f = join(d, 'contours.json'), j = json(f); let n = 0; j.features = j.features.filter((x) => x.properties.depth_ft !== 30 || n++ % 2); save(f, j); }],
  ['tapped depths no longer held to the chart around Key West', (d) => {
    const { safe } = json(join(d, 'bathy/index.json')), t = safe.find((x) => x.r === 6 && x.c === 6), f = join(d, 'bathy', t.f);
    writeFileSync(f, gzipSync(Buffer.alloc(gunzipSync(readFileSync(f)).length)));
  }],
  ['no cuts in one 10 mile square', cuts('if (t["r"], t["c"]) == (6, 6): g[201:301, 201:301] = 0')],
  ['every cut 3 ft smaller', cuts('g[(g > 3) & (g < 30000)] -= 3')],
  ['5 in 100 dangers gone', marks((m) => m.filter((x, i) => i % 20))],
]) {
  const r = guard(week(name, change));
  ok(!r.good && /NOT RIGHT/.test(r.text), `refused: ${name}`);
}
const small = week('small', marks((m) => m.filter((x, i) => i % 100)));
ok(guard(small).good, 'a normal week, 1 in 100 dangers gone, passes');
ok(guard(at('no wrecks', 'depths'), '--accept').good, 'a person can accept a big change');

// on the site
const site = at('site');
const fresh = () => { rmSync(site, { recursive: true, force: true }); cpSync(at('data'), site, { recursive: true }); };
const same = () => ['contours.json', 'charted-dangers.json', 'bathy/index.json'].every((n) => readFileSync(join(site, n)).equals(readFileSync(at('data', n))));
fresh();
ok(depths('put', small, site).good && json(join(site, 'charted-dangers.json')).marks.length < json(at('data/charted-dangers.json')).marks.length, 'a good week goes on the site');
ok(json(join(site, 'bathy/index.json')).safe.every((t) => readdirSync(join(site, 'bathy')).includes(t.f)) && json(join(site, 'bathy/index.json')).tiles.length === json(at('data/bathy/index.json')).tiles.length, 'and every depth tile it lists is there');
fresh();
cpSync(small, at('cut'), { recursive: true });
writeFileSync(at('cut/contours.json'), readFileSync(at('cut/contours.json')).subarray(0, 1000));
ok(!depths('put', at('cut'), site).good && same(), 'a damaged week changes nothing on the site');
ok(!depths('put', at('nowhere'), site).good && same(), 'nor does a missing one');
const ix = json(join(site, 'bathy/index.json'));
ix.tiles[0].f = 'b_0_0_ffffff.bin';
save(join(site, 'bathy/index.json'), ix);
const r = depths('put', small, site);
ok(!r.good && /other depth averages/.test(r.text) && json(join(site, 'charted-dangers.json')).marks.length === json(at('data/charted-dangers.json')).marks.length, 'depths made for other averages are not used');

rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `\n${fails} weekly depth check(s) failed` : '\nAll weekly depth checks passed');
process.exit(fails ? 1 : 0);

// Checks the trolling-break and ledge fixes from the Dec 21 back-check:
//   - tools/sst_breaks.py writes age_h on every line, and the soft rule (2 °F over ~10 nm)
//     only fires on old readings over 100 ft+ water
//   - js/ledge.js: old ledge-break pieces (> 36 h) never reach the wahoo hot spot boost,
//     the ledge mask stays inside 100-300 ft and outside the Bahamas exclude boxes
// node dev/breaks-check.mjs      (needs python3 with numpy, scipy, contourpy)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildLedge, splitLedgeBreaks, ledgeBreaksForScoring, LEDGE, LEDGE_BOOST_MAX_AGE_H } from '../js/ledge.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };

// ---- 1. sst_breaks.py on synthetic fields ----
const PY = String.raw`
import sys, json
import numpy as np
sys.path.insert(0, sys.argv[1])
from sst_breaks import breaks_geojson
lats = np.round(np.linspace(31.0, 29.0, 101), 6)
lons = np.round(np.linspace(-81.5, -79.5, 101), 6)
def field(step):
    s = np.full((101, 101), 70.0, "f4")
    ramp = np.linspace(0, step, 5)        # the change happens over 4 cells (~4 nm)
    s[:, 48:53] = 70 + ramp
    s[:, 53:] = 70 + step
    return s
def run(step, age_h, depth):
    age = None if age_h is None else np.full((101, 101), age_h, "u1")
    dep = np.full((101, 101), depth, "f4")
    fc, st = breaks_geojson(field(step), lats, lons, age=age, depth_ft=dep)
    return [f["properties"] for f in fc["features"]], st
out = {}
for name, args in {"soft_old_deep": (2.2, 43, 150), "soft_fresh_deep": (2.2, 3, 150),
                   "soft_old_shallow": (2.2, 43, 50), "hard_fresh": (4.0, 3, 150),
                   "hard_old": (4.0, 43, 150), "no_age": (2.2, None, 150)}.items():
    props, st = run(*args)
    out[name] = {"props": props, "stats": st}
print(json.dumps(out))
`;
let py = null;
try {
  py = JSON.parse(execFileSync('python3', ['-I', '-c', PY, path.join(ROOT, 'tools')], { encoding: 'utf8' }));
} catch (e) {
  fails++; console.log('FAIL python sst_breaks run:', e.message.split('\n')[0]);
}
if (py) {
  const P = (k) => py[k].props;
  ok(P('soft_old_deep').length > 0 && P('soft_old_deep').every((p) => p.soft === true),
    `2.2 °F step over 150 ft on 43 h old readings -> soft break (${P('soft_old_deep').length} lines)`);
  ok(P('soft_old_deep').every((p) => p.age_h === 43), 'soft lines carry age_h = 43');
  ok(P('soft_old_deep').every((p) => p.strong === false), 'soft lines are never "strong"');
  ok(P('soft_fresh_deep').length === 0, 'same step on 3 h old readings -> no line (3 °F rule)');
  ok(P('soft_old_shallow').length === 0, 'same step on old readings over 50 ft -> no line');
  ok(P('no_age').length === 0, 'no age grid (old builds) -> plain 3 °F rule, no soft line');
  ok(P('hard_fresh').length > 0 && P('hard_fresh').every((p) => !p.soft && p.age_h === 3),
    `4 °F step on fresh readings -> normal break with age_h = 3 (${P('hard_fresh').length} lines)`);
  ok(P('hard_old').length > 0 && P('hard_old').every((p) => p.age_h === 43), '4 °F step on old readings -> break still drawn, age_h = 43');
  ok(P('hard_old').some((p) => !p.soft), 'on old readings a 3 °F+ line stays a normal (not soft) break');
  ok(py.hard_fresh.stats.median_age_h === 3 && py.soft_old_deep.stats.soft_segments > 0, 'stats carry median_age_h and soft_segments');
}

// ---- 2. ledge pieces: age carried through, > 36 h pieces left out of the hot spot boost ----
{
  const fakeL = { at: () => true, depth: () => 200 };
  const line = (age, soft) => ({ type: 'Feature', properties: { t: 76, dT: 3.4, ...(age == null ? {} : { age_h: age }), ...(soft ? { soft: true } : {}) },
    geometry: { type: 'LineString', coordinates: [[-80.2, 30.0], [-80.2, 30.1]] } });
  const pieces = splitLedgeBreaks([line(43), line(30, true), line(null)], fakeL);
  ok(pieces.length === 3, 'splitLedgeBreaks keeps all three pieces for drawing');
  ok(pieces[0].properties.age_h === 43 && pieces[1].properties.soft === true && !('age_h' in pieces[2].properties),
    'pieces carry age_h and soft from their break line');
  const scored = ledgeBreaksForScoring(pieces);
  ok(LEDGE_BOOST_MAX_AGE_H === 36, 'boost age limit is 36 h');
  ok(scored.length === 1 && !('age_h' in scored[0].properties), '43 h piece and the soft piece left out of ledgeBreaks; no-age piece kept');
  const hard30 = splitLedgeBreaks([line(30)], fakeL);
  ok(ledgeBreaksForScoring(hard30).length === 1, 'a sharp (not soft) 30 h piece still boosts');
  ok(ledgeBreaksForScoring(hard30, undefined, 10).length === 0, '30 h piece in a file built 10 h ago (40 h now) is left out');
}

// ---- 3. ledge mask on the real depth grid ----
{
  const hdr = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/depth.json'), 'utf8'));
  const b = fs.readFileSync(path.join(ROOT, 'data/depth.bin'));
  const values = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const grid = { ...hdr, values };
  const boxes = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hotspot-rules.json'), 'utf8')).region_assignment.exclude_boxes;
  const L = buildLedge(grid, LEDGE, boxes);
  const L0 = buildLedge(grid); // old call shape still works
  const { width: w, height: h } = grid;
  let n = 0, deep = 0, shallow = 0, inBox = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!L.mask[i]) continue;
    n++;
    if (values[i] > LEDGE.maxFt) deep++;
    if (values[i] < 90) shallow++;
    const lon = grid.west + x * (grid.east - grid.west) / (w - 1), lat = grid.north - y * (grid.north - grid.south) / (h - 1);
    if (boxes.some((bx) => lon >= bx.bbox[0] && lon <= bx.bbox[2] && lat >= bx.bbox[1] && lat <= bx.bbox[3])) inBox++;
  }
  ok(n > 5000, `ledge mask has cells (${n})`);
  ok(deep === 0, `no ledge cell deeper than ${LEDGE.maxFt} ft (${deep})`);
  ok(shallow === 0, `no ledge cell shallower than 90 ft (${shallow})`);
  ok(inBox === 0, `no ledge cell inside the Bahamas / Cay Sal exclude boxes (${inBox})`);
  ok(L0.mask.reduce((s, v) => s + v, 0) >= n, 'buildLedge(grid) without boxes still works (route and old callers)');
  ok(L.at(-80.27, 30.3) || L.at(-80.25, 30.3) || L.at(-80.23, 30.3), 'the ledge off Jacksonville (~30.3N, 80.25W) is still in the mask');
}

console.log(fails ? `\n${fails} check(s) failed` : '\nall break checks passed');
process.exit(fails ? 1 : 0);

// The depth lines against NOAA chart depths near the inlets that were left out when the lines were drawn
// (tools/build_contours.py). A line must not put water the chart calls shallower on its deep side.   node dev/contours-check.mjs [--inlets] [--west] [other.json]
// --west: the lines from Mississippi to Texas (docs/WEST.md). chart.yml runs both.
import { readFileSync } from 'node:fs';
import { INLETS } from '../js/inlets.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const other = process.argv.slice(2).find((v) => !v.startsWith('--')); // another contours.json to judge, such as the last one
const west = process.argv.includes('--west');
const file = other ? JSON.parse(readFileSync(other)) : read(west ? 'data/west/contours.json' : 'data/contours.json');
const { points } = read(west ? 'dev/contours-soundings-west.json' : 'dev/contours-soundings.json');
// the app draws both halves, so near 88.5 W a sounding is judged by the nearest line of either
const drawn = west ? [...file.features, ...read('data/contours.json').features] : file.features;
const ENOUGH = west ? 200 : 300; // chart depths to judge a line by: the west has fewer near its 60 ft line
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const REACH = 1; // nm: a sounding is judged by the nearest piece of line, if one is this close

const all = [...new Set(file.features.map((f) => f.properties.depth_ft))].sort((a, b) => a - b);
ok(JSON.stringify(all) === '[30,60,100,150,200,300,400,600,1000,1500]', `all ten depth lines are there (${all.join(', ')} ft)`);

for (const [level, limit] of [[30, 2], [60, 2]]) {
  // line pieces in 0.05 degree boxes
  const boxes = new Map();
  for (const f of drawn) {
    if (f.properties.depth_ft !== level) continue;
    const c = f.geometry.coordinates, closed = String(c[0]) === String(c[c.length - 1]);
    for (let i = 1; i < c.length; i++) {
      const [a, b] = [c[i - 1], c[i]];
      for (let x = Math.floor(Math.min(a[0], b[0]) * 20); x <= Math.floor(Math.max(a[0], b[0]) * 20); x++) {
        for (let y = Math.floor(Math.min(a[1], b[1]) * 20); y <= Math.floor(Math.max(a[1], b[1]) * 20); y++) {
          const k = `${x},${y}`;
          if (!boxes.has(k)) boxes.set(k, []);
          boxes.get(k).push([a, b, c[i + 1] || (closed ? c[1] : null), i === 1 && closed ? c[c.length - 2] : null]); // a closed line goes on where it began
        }
      }
    }
  }
  let judged = 0;
  const wrong = [];
  for (const [lon, lat, ft] of points) {
    if (ft >= level - 1.5) continue;
    const kx = 60 * Math.cos(lat * Math.PI / 180), ky = 60;
    let best = REACH, side = true; // left of the line = its shallow side
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const [a, b, next, prev] of boxes.get(`${Math.floor(lon * 20) + dx},${Math.floor(lat * 20) + dy}`) || []) {
          const [ax, ay, bx, by] = [(a[0] - lon) * kx, (a[1] - lat) * ky, (b[0] - lon) * kx, (b[1] - lat) * ky];
          const [ux, uy] = [bx - ax, by - ay], len2 = ux * ux + uy * uy;
          if (!len2) continue;
          const t = Math.max(0, Math.min(1, -(ax * ux + ay * uy) / len2));
          const d = Math.hypot(ax + t * ux, ay + t * uy);
          if (d >= best) continue;
          best = d;
          const left = (p, q) => p[0] * q[1] - p[1] * q[0] > 0; // is the sounding (0,0) left of this piece?
          side = left([ux, uy], [-ax, -ay]);
          if (t === 1 && next) { // nearest to a corner: left only if both pieces say so, or either one at an outside bend
            const [vx, vy] = [(next[0] - b[0]) * kx, (next[1] - b[1]) * ky], s2 = left([vx, vy], [-bx, -by]);
            side = left([ux, uy], [vx, vy]) ? side && s2 : side || s2;
          } else if (t === 0 && prev) { // the same where a closed line begins
            const [vx, vy] = [(a[0] - prev[0]) * kx, (a[1] - prev[1]) * ky], s2 = left([vx, vy], [-ax, -ay]);
            side = left([vx, vy], [ux, uy]) ? side && s2 : side || s2;
          }
        }
      }
    }
    if (best >= REACH) continue;
    judged++;
    if (!side) wrong.push([level - ft, lon, lat, ft]);
  }
  const share = wrong.length / judged * 100;
  ok(judged > ENOUGH && share <= limit, `${level} ft line: ${wrong.length} of ${judged} shallower chart depths on its deep side (${share.toFixed(1)}%, limit ${limit}%)`);
  if (process.argv.includes('--inlets')) {
    for (const p of INLETS) {
      const w = wrong.filter(([, lon, lat]) => Math.hypot((lon - p.lon) * Math.cos(lat * Math.PI / 180), lat - p.lat) * 60 < 6);
      if (w.length) console.log(`       ${p.name}: ${w.length}, worst ${Math.max(...w.map((v) => v[0])).toFixed(0)} ft shallower than the line`);
    }
  }
}
console.log(fails ? `\n${fails} depth line check(s) failed` : '\nAll depth line checks passed');
process.exit(fails ? 1 : 0);

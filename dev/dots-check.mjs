// Reef and wreck dots at every zoom, and your own spots as pins: node dev/dots-check.mjs   (docs/LAYERS.md)
import { readFileSync } from 'node:fs';
import { dotZooms, ALL_DOTS_ZOOM } from '../js/dots.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const F = JSON.parse(read('data/structures.json')).features, zooms = dotZooms(F);

// screen position at a zoom, as MapLibre draws it (512 px world at zoom 0)
const xy = (f, z) => {
  const [lon, lat] = f.geometry.coordinates, k = (512 * 2 ** z) / 360;
  return [(lon + 180) * k, -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI) * k];
};
const shown = (z) => F.filter((f, i) => zooms[i] <= z);
const within = (fs, [w, s, e, n]) => fs.filter(({ geometry: { coordinates: [x, y] } }) => x > w && x < e && y > s && y < n);

for (const [name, box] of [['Mayport', [-81.6, 29.7, -79.8, 31]], ['Keys', [-82, 24.3, -80, 25.3]], ['Destin', [-87, 29.7, -86, 30.5]], ['Tampa Bay', [-83.6, 27, -82.4, 28.3]]]) {
  const n = [6, 7, 8].map((z) => within(shown(z), box).length);
  ok(n[0] > 0 && n[1] >= 5 && n[2] > n[1], `${name}: dots show zoomed out (${n.join(', ')} at zoom 6, 7, 8)`);
}
for (let z = 4; z < ALL_DOTS_ZOOM; z++) {
  const p = shown(z).map((f) => xy(f, z)).sort((a, b) => a[0] - b[0]);
  let gap = Infinity;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length && p[j][0] - p[i][0] < 24; j++) gap = Math.min(gap, Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]));
  ok(gap >= 23.9, `zoom ${z}: ${p.length} dots, none closer than ${gap === Infinity ? '24' : gap.toFixed(1)} px`);
}
ok(zooms.every((z) => z <= ALL_DOTS_ZOOM), `every dot is out by zoom ${ALL_DOTS_ZOOM}`);
ok(F.every((f, i) => zooms[i] === ALL_DOTS_ZOOM || (!f.properties.hide && f.properties.category !== 'obstruction')), 'hidden wrecks and small obstructions never come early');

const app = read('js/app.js'), layer = app.slice(app.indexOf("id: 'structures-circle'"), app.indexOf("id: 'structures-label'"));
ok(!/minzoom/.test(layer) && layer.includes("['>=', ['zoom'], ['get', 'z']]"), 'the dot layer has no zoom where it vanishes');
const gpx = read('js/gpx.js');
ok(new Set((gpx.match(/fillStyle = (g.strokeStyle = )?[^;]+/g) || []).map((x) => x.split('= ').pop())).size === 3 && gpx.includes("SPOT_COLOR = '#6a1b9a'"), 'your own spots have one color (with black, white and nothing else)');
console.log(fails ? `\n${fails} failed` : '\nall good');
process.exit(fails ? 1 : 0);

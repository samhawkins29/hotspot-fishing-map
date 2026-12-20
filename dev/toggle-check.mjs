// Checks js/restore.js: turning a tool or a map view off puts back only what it turned on.
// node dev/toggle-check.mjs
import { restoreState, isEmptyRestore } from '../js/restore.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const st = (layers, species, extra = {}) => ({ basemap: 'chart', overlay: 0, layers, species, picked: species, ...extra });
const L = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { on: v, opacity: 1 }]));

// 1. Trolling route from Tools with no fish picked: adds wahoo and hot spots; off puts it all back
{
  const before = st(L({ route: false, sst: true }), [], { picked: [] });
  const after = st(L({ route: true, sst: true }), ['wahoo'], { picked: ['wahoo'] });
  const r = restoreState(before, after, after);
  ok(Array.isArray(r.species) && r.species.length === 0, 'route off takes wahoo hot spots back off');
  ok(r.layers.route && r.layers.route.on === false, 'route itself goes back off');
  ok(!r.layers.sst, 'water temp the user had on is left alone');
}
// 2. User added mahi while the route was on: only wahoo comes off
{
  const before = st(L({ route: false }), []);
  const after = st(L({ route: true }), ['wahoo']);
  const now = st(L({ route: true }), ['wahoo', 'dolphinfish']);
  const r = restoreState(before, after, now);
  ok(JSON.stringify(r.species) === '["dolphinfish"]', 'fish the user picked since stay on');
}
// 3. A view turns on breaks and the Gulf Stream; user turned the Gulf Stream back off by hand
{
  const before = st(L({ breaks: false, gulfstream: false, structures: true, depthshade: true }), ['gag']);
  const after = st(L({ breaks: true, gulfstream: true, structures: true, depthshade: false }), ['wahoo'], { basemap: 'chart' });
  const now = st(L({ breaks: true, gulfstream: false, structures: true, depthshade: false }), ['wahoo']);
  const r = restoreState(before, after, now);
  ok(r.layers.breaks?.on === false, 'view off turns breaks back off');
  ok(!r.layers.gulfstream, 'a layer the user already changed is not touched');
  ok(r.layers.depthshade?.on === true, 'a layer the view turned off comes back on');
  ok(!r.layers.structures, 'a layer the view did not change is not touched');
  ok(JSON.stringify(r.species) === '["gag"]', 'the fish from before come back');
}
// 4. Base map: put back only if still the view's
{
  const before = st({}, [], { basemap: 'chart', overlay: 0 });
  const after = st({}, [], { basemap: 'photo', overlay: 0.4 });
  ok(restoreState(before, after, after).basemap === 'chart', 'base map goes back');
  ok(restoreState(before, after, { ...after, basemap: 'today' }).basemap === undefined, 'base map the user changed stays');
  ok(restoreState(before, after, after).overlay === 0, 'chart-on-top slider goes back');
}
// 5. Fish picked while hot spots were off come back picked (still off)
{
  const before = st({}, [], { picked: ['gag'] });
  const after = st({}, ['wahoo'], { picked: ['wahoo'] });
  const r = restoreState(before, after, after);
  ok(r.species.length === 0 && JSON.stringify(r.picked) === '["gag"]', 'picked fish restored, hot spots stay off');
}
// 6. Nothing changed: empty restore
{
  const s = st(L({ route: true }), ['wahoo']);
  ok(isEmptyRestore(restoreState(s, s, s)), 'nothing to put back when nothing changed');
}
// 7. Opacity a view set goes back, opacity the user changed stays
{
  const before = { layers: { sst: { on: true, opacity: 0.8 } }, species: null };
  const after = { layers: { sst: { on: true, opacity: 0.5 } }, species: null };
  ok(restoreState(before, after, after).layers.sst?.opacity === 0.8, 'opacity goes back');
  ok(!restoreState(before, after, { layers: { sst: { on: true, opacity: 0.3 } }, species: null }).layers.sst, 'opacity the user moved stays');
}

console.log(fails ? `\n${fails} check(s) failed` : '\nAll toggle checks passed');
process.exit(fails ? 1 : 0);

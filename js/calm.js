// The map opens calm: the chart, depth lines and town names, with everything else a tap away (Samuel, Dec 24, 2026:
// "the views aren't as simple and nice as they were"). New installs get that from each layer's own default. People who
// already had the app have every layer they ever turned on saved, so this clears those saved switches, once.
// Kept as they are: opacity, picked fish, waypoints, saved views, the base map and every setting.
// It must run before any other file reads its saved settings, so app.js imports it first.
const DONE = 'hotspot.calm.v1';

/** Turn a saved { on, ... } off, or each one inside a group of them. */
const off = (v) => { if (v && typeof v === 'object') { if ('on' in v) v.on = false; else for (const x of Object.values(v)) off(x); } };
const KEEP_ON = new Set(['contours', 'structures', 'land', 'gpx']);

export function calmOnce(store) {
  if (store.getItem(DONE)) return false;
  const edit = (key, fn) => {
    try { const v = JSON.parse(store.getItem(key)); if (v && typeof v === 'object') { fn(v); store.setItem(key, JSON.stringify(v)); } } catch { /* not ours to fix */ }
  };
  edit('hotspot.settings.v1', (s) => { for (const [id, l] of Object.entries(s.layers || {})) if (l && typeof l === 'object') l.on = KEEP_ON.has(id); });
  for (const key of ['hotspot.sat.v1', 'hotspot.breaks.v1', 'hotspot.gulfstream.v1', 'hotspot.bottomtemp.v1', 'hotspot.ocean.v1', 'hotspot.cobiaRun.v1']) edit(key, off);
  // a view that was on is off now, and so is the picture waiting to come back
  for (const key of ['hotspot.views.active.v1', 'hotspot.picture.before.v1', 'hotspot.bottomtemp.hid.v1']) store.removeItem(key);
  store.setItem(DONE, '1');
  return true;
}
try { calmOnce(localStorage); } catch { /* storage blocked: the defaults are calm already */ }

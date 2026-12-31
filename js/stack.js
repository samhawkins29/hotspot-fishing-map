// The order map layers are drawn in, bottom to top: one list for the whole app (docs/LAYERS.md).
// Files can add their layers whenever they like and in any order; tidyStack() moves each one to its place here.
// A new layer needs one thing: its id in the right group below. Until it is listed it is drawn on top of
// everything but your boat, and dev/layers-check.mjs fails and names it.

export const STACK = [
  // the map itself
  ['base', ['bg', 'base-s2', 'base-naip', 'base-today', 'chart-under', 'chart-hole', 'chart', 'land-road-casing', 'land-road', 'land-state-casing', 'land-state']],
  // full-color pictures of the water or the bottom: only one shows at a time (PICTURES)
  ['pictures', ['depthshade', 'sat-chl', 'sat-sst', 'bottom-temp', 'sat-gaps']],
  // shading with no color of its own, so it can lie over any picture
  ['relief', ['relief', 'depthband']],
  // see-through areas
  ['areas', ['bay-bottom', 'hardbottom-fill', 'reefzones-fill', 'oldgrounds-fill', 'gs-fill', 'motor-zones-fill', 'closed-areas-fill']],
  // where the fish should be
  ['fish', ['hotspots', 'inshore', 'cobia-run', 'sat-sarg']],
  // weather goes over the fish colors, so a storm is never hidden under them
  ['weather', ['radar']],
  // lines: the bottom first, then the water, then your route
  ['lines', ['contours-minor', 'contours-casing', 'contours-line', 'hardbottom-line', 'reefzones-line', 'oldgrounds-line', 'no-anchor-line', 'motor-zones-line', 'closed-areas-line',
    'ssh-casing', 'ssh-line', 'gs-edge-casing', 'gs-edge', 'breaks-ledge-glow', 'breaks-casing', 'breaks-line-minor', 'breaks-line',
    'dayplan-line-casing', 'dayplan-line', 'route-runin', 'route-casing', 'route-line', 'warnings-fill', 'warnings-line', 'lightning']],
  // words and arrows: when two collide the higher one is kept, so land names give way first
  ['labels', ['land-road-label', 'land-town', 'land-state-label', 'contours-minor-label', 'contours-label', 'oldgrounds-label', 'gs-arrow', 'cur-arrow', 'ssh-label', 'ssh-center',
    'gs-label', 'sat-gaps-age', 'breaks-label', 'breaks-ledge-label', 'motor-zones-label', 'closed-areas-label', 'route-leg-label', 'warnings-label']],
  // spots
  ['marks', ['me-acc', 'piers-circle', 'piers-label', 'structures-circle', 'structures-label', 'no-anchor-label', 'hotspot-structs', 'hotspot-structs-west', 'catches-dot', 'gpx-icon', 'gpx-label',
    'route-pts', 'route-s-pts', 'route-pt-label', 'topspots-outline', 'topspots-pts', 'topspots-pts-num']],
  // what you are doing right now
  ['tools', ['ramp-pick-line', 'ramp-pick-pt', 'ramp-pick-label', 'shared-line-casing', 'shared-line', 'shared-pt', 'shared-num', 'dayplan-dot', 'dayplan-n', 'dayplan-who',
    'offline-box-fill', 'offline-box-line', 'measure-line-casing', 'measure-line', 'measure-pts', 'measure-labels', 'tap-point']],
  // your boat, the anchor circle, Go To and the man overboard mark: nothing covers these
  ['boat', ['onw-anchor-fill', 'onw-anchor-line', 'goto-line-casing', 'goto-line', 'goto-pt', 'me-dot', 'me-arrow', 'onw-mark-pt']],
];

const ORDER = STACK.flatMap(([, ids]) => ids);
const RANK = new Map(ORDER.map((id, i) => [id, i]));
const UNLISTED = RANK.get('onw-anchor-fill') - 0.5;
// the sharp chart (js/chart-draw.js) has many layers, already in order: its shading sits where the NOAA chart does, its lines,
// marks and words above the color layers, so a buoy or a wreck is never buried under water temperature or hot spots
const RUNS = [['enc-', RANK.get('chart') + 0.5], ['encm-', RANK.get('contours-minor') - 0.5]];
// its dangers, lights and buoys go over our own reef and wreck dots, or the dot would hide the mark that keeps you safe
const OVER_DOTS = new Set(['encm-danger', 'encm-light', 'encm-buoy']);
const run = (id) => (OVER_DOTS.has(id) ? RANK.get('structures-label') + 0.5 : RUNS.find(([start]) => id.startsWith(start))?.[1]);
const rank = (id) => RANK.get(id) ?? run(id) ?? UNLISTED;

/** Layer ids in the order they should be drawn. */
export const sortStack = (ids) => ids.map((id, i) => [id, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([id]) => id);

/** Ids that have no place in the list yet. */
export const unlisted = (ids) => ids.filter((id) => !RANK.has(id) && !run(id));

/** Move any layer that is out of place. */
export function tidyStack(map) {
  const now = map.getLayersOrder(), want = sortStack(now);
  for (let i = want.length - 1; i >= 0; i--) {
    if (now[i] === want[i]) continue;
    now.splice(now.indexOf(want[i]), 1);
    now.splice(i, 0, want[i]);
    map.moveLayer(want[i], want[i + 1]);
  }
}

/** Keep the order right from now on, whatever gets added. */
export function keepStack(map) {
  let queued = false;
  map.on('styledata', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; tidyStack(map); });
  });
  tidyStack(map);
}

// Full-color pictures cover the whole map, so two at once only make mud: one shows at a time. Ids are the Layers rows.
// The order matters only when an old setting or saved view has several on: the first one here that is on wins
// (water temp is last because it is on by default, so any other one was picked on purpose).
export const PICTURES = ['bottomtemp', 'depthshade', 'chl', 'sst'];

/**
 * Turn a picture on or off. onNow = pictures showing, memory = { for, back } from the last switch or null.
 * Turning one on takes the others off; turning it off again brings back the picture from before.
 * -> { show: id or null, memory }
 */
export function switchPicture(id, on, onNow, memory) {
  if (on) {
    const was = onNow.find((x) => x !== id);
    // going straight from one picture to another still remembers the first
    const back = !was ? null : memory?.for === was ? memory.back : was;
    return { show: id, memory: back && back !== id ? { for: id, back } : null };
  }
  return { show: memory?.for === id ? memory.back : null, memory: null };
}

/** The one picture to keep out of several that are on, or null. */
export const onePicture = (ids) => PICTURES.find((id) => ids.includes(id)) || null;

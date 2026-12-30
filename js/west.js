// The Gulf west of Florida: Alabama, Mississippi, Louisiana and Texas (docs/WEST.md). Florida's data ends at 88.5 W; what lies west
// of it is in files of its own, read only once somebody looks there, so nobody in Florida waits for it.
//   onWest(fn)      fn() once, when the map first shows water west of the line (right after your own code when it already has)
//   askWest(lon)    the same for a spot that isn't on screen (a saved spot, a trip): true when lon is west of the line
//   joinWest(f, w)  one grid from Florida's and the western one
//   westSat(file)   a western satellite, current or forecast file (data/sat/w/), or null when there is none or nobody looked there
//   westItem(...)   the western file of a product that goes with Florida's
export const WEST_LINE = -88.5;
export const MAP_BOUNDS = [-98.5, 23.5, -78.5, 31.5]; // west, south, east, north: Mexico border to the Bahamas
const NEAR = 0.1; // degrees before the line, so it is there when the map arrives

let on = false;
const waiting = [];
const run = (fn) => { try { fn(); } catch (e) { console.warn('western data', e); } };

function start() {
  if (on) return;
  on = true;
  for (const fn of waiting.splice(0)) run(fn);
}

export const westOn = () => on;
export function onWest(fn) { if (on) Promise.resolve().then(() => run(fn)); else waiting.push(fn); } // never inside the caller: with a port there saved, it is on before the caller is ready
export function askWest(lon) { if (lon < WEST_LINE) start(); return lon < WEST_LINE; }

/** Watch the map. Call once, when it is made. */
export function initWest(map) {
  // far out (all of the Gulf on screen) nothing of it can be made out yet
  const look = () => { if (!on && map.getZoom() >= 5 && map.getBounds().getWest() < WEST_LINE + NEAR && map.getBounds().getNorth() > 23.5 && map.getBounds().getSouth() < 31.5) start(); };
  map.on('move', look);
  look();
}

export const WEST_SAT = 'data/sat/w/';
export async function westSat(file) {
  if (!on) return null;
  try {
    const r = await fetch(WEST_SAT + file, { cache: 'no-cache' });
    return r.ok ? await r.json() : null;
  } catch { return null; } // Florida's part still shows
}
let list = null; // { stamp, p }
/** The list of western files. stamp: when Florida's was made, so a newer one is asked for once. */
export function westManifest(stamp) {
  if (!on) return Promise.resolve(null);
  if (list?.stamp !== stamp) { const l = list = { stamp, p: westSat('manifest.json').then((m) => { if (!m && list === l) list = null; return m; }) }; }
  return list.p;
}
/** The entry of a product: of one day, or the newest without a day. */
export async function westItem(stamp, product, date) {
  const items = (await westManifest(stamp))?.products?.[product]?.items || [];
  return (date ? items.find((i) => i.date === date) : items.at(-1)) || null;
}

/**
 * Buoys, tides, forecast zones or the long outlook with the western ones added. d: Florida's file as read, name: 'tides_latest.json'...
 * Before anybody looked west, or without a western file, it comes back as it is.
 */
export async function withWest(name, d) {
  if (!on || !d) return d;
  const w = await westSat(name);
  if (!w) return d;
  const more = (a, b) => { const have = new Set(a.map((x) => x.id)); return [...a, ...b.filter((x) => !have.has(x.id))]; };
  const out = { ...d };
  // tide times are minutes after the file's own start
  if (d.stations && w.stations) { const late = Number.isFinite(d.base) ? w.base - d.base : 0; out.stations = more(d.stations, late ? w.stations.map((s) => ({ ...s, e: s.e.map(([t, ...x]) => [t + late, ...x]) })) : w.stations); }
  if (Array.isArray(d.zones)) out.zones = more(d.zones, w.zones || []);
  else if (d.zones) out.zones = { ...w.zones, ...d.zones };
  // One warning can cover water in both files, and each file names only its own zones: put the two lists together. null = not known
  if ('alerts' in d) out.alerts = d.alerts && w.alerts ? more(d.alerts, w.alerts).map((a) => { const b = w.alerts.find((x) => x.id === a.id); return b ? { ...a, zones: [...new Set([...a.zones || [], ...b.zones || []])] } : a; }) : null;
  if (d.cycle && w.cycle && w.cycle < d.cycle) out.cycle = w.cycle; // say the older model run of the two
  return out;
}

/**
 * Both hold { west, east, north, south, width, height } and the same step; the last column of the western one is the first of Florida's.
 * keys: which of their arrays to join ('data', 'age', ...). Without a western grid Florida's comes back as it is.
 */
export function joinWest(f, w, keys = ['data']) {
  if (!f || !w || w.height !== f.height || Math.abs(w.east - f.west) > 1e-6 || Math.abs((w.east - w.west) / (w.width - 1) - (f.east - f.west) / (f.width - 1)) > 1e-6) return f;
  const skip = w.width - 1, width = skip + f.width, out = { ...f, west: w.west, width };
  for (const k of keys) {
    if (!f[k] || !w[k]) continue;
    const a = Array.isArray(f[k]) ? new Array(width * f.height) : new f[k].constructor(width * f.height);
    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < skip; x++) a[y * width + x] = w[k][y * w.width + x];
      for (let x = 0; x < f.width; x++) a[y * width + skip + x] = f[k][y * f.width + x];
    }
    out[k] = a;
  }
  return out;
}

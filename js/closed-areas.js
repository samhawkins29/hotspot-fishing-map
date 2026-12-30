// Federal and state fishing closed areas (data/closed-areas.json): North Florida MPA, Oculina Bank,
// St. Lucie Hump, East Hump, Warsaw Hole, Madison-Swanson, Steamboat Lumps, The Edges,
// two FWC seasonal closures (Western Dry Rocks, Biscayne NP bonefish area), and the
// Florida Keys sanctuary no-take zones (SPAs, Ecological Reserves, Conservation/Restoration/Special Use Areas),
// Everglades and Keys wildlife waters nobody may enter or that are for paddling only, and state manatee
// zones and bird closures elsewhere in Florida (tools/no_entry_2026_12), and Navy and Coast Guard waters at Key West.
// Hot spots score zero inside an area for the fish it closes (the law, not fish behavior),
// and the map draws the outlines. Pure functions here are shared by the page and the worker.

/** Compile the JSON once: species sets per rule, bounding boxes for fast tests. */
export function compileClosedAreas(data, rules) {
  if (!data?.areas) return null;
  const hms = new Set(data.hms || []);
  const sets = {};
  for (const [key, r] of Object.entries(data.rules || {})) {
    if (key === 'all_but_hms') { sets[key] = (id) => !hms.has(id); continue; }
    if (['all_fish', 'all_fish_seasonal', 'no_entry', 'paddle_only', 'no_motorboats', 'no_stopping'].includes(key)) { sets[key] = () => true; continue; } // no-take zones, FWC seasonal closures, waters nobody may enter, waters closed to motors
    const ids = new Set(r.also || []);
    for (const sp of rules?.species || []) if ((r.groups || []).includes(sp.group) && !(r.except || []).includes(sp.id)) ids.add(sp.id);
    sets[key] = (id) => ids.has(id);
  }
  const areas = data.areas.map((a) => {
    const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]);
    return { ...a, bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], closes: sets[a.rule] || (() => false), label: data.rules?.[a.rule]?.label || '' };
  });
  return { areas };
}

function inRing(ring, lon, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Index of the area holding this point, or -1. */
export function areaIndexAt(CA, lon, lat) {
  if (!CA) return -1;
  for (let k = 0; k < CA.areas.length; k++) {
    const b = CA.areas[k].bbox;
    // optional holes: open water inside an area (Garden Key circle in the Dry Tortugas RNA)
    if (lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3] && inRing(CA.areas[k].ring, lon, lat) && !(CA.areas[k].holes || []).some((h) => inRing(h, lon, lat))) return k;
  }
  return -1;
}

const STAY_OUT = { no_entry: 'no entry', paddle_only: 'paddling only', no_motorboats: 'no motors', no_stopping: 'no stopping' };
/** Water a boat may not enter, or not stop in, at this point today: { name, tag, text } or null. Fishing closures don't count. */
export function stayOutAt(CA, lon, lat, date = new Date()) {
  for (const a of CA?.areas || []) {
    const b = a.bbox;
    if (!STAY_OUT[a.rule] || (a.months && !a.months.includes(date.getMonth() + 1)) || lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
    if (inRing(a.ring, lon, lat) && !(a.holes || []).some((h) => inRing(h, lon, lat))) return { name: a.name, tag: a.tag || STAY_OUT[a.rule], text: a.text || '' };
  }
  return null;
}

/** Label for the map: the area's name plus its closed months, e.g. "The Edges (Jan-Apr)". */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function areaLabel(a) {
  const m = [...new Set((a.months || []).filter((x) => x >= 1 && x <= 12))].sort((x, y) => x - y);
  if (!m.length || m.length === 12) return a.name;
  const runs = [];
  for (const x of m) { const r = runs.at(-1); if (r && r[1] === x - 1) r[1] = x; else runs.push([x, x]); }
  // a run through December joins one starting in January (e.g. Nov-Feb)
  if (runs.length > 1 && runs[0][0] === 1 && runs.at(-1)[1] === 12) { const f = runs.shift(); runs.at(-1)[1] = f[1]; }
  return `${a.name} (${runs.map(([x, y]) => (x === y ? MON[x - 1] : `${MON[x - 1]}-${MON[y - 1]}`)).join(', ')})`;
}

/** Is fishing for this species closed in area k in this month? month 1-12; date for sunset checks. */
export function areaCloses(CA, k, speciesId, month, date = new Date()) {
  const a = CA?.areas[k];
  if (!a || !a.closes(speciesId)) return false;
  if (a.months && !a.months.includes(month)) return false;
  if (a.until && date.toISOString().slice(0, 10) > a.until) return false;
  return true;
}

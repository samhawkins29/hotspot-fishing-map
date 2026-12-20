// Federal fishing closed areas (data/closed-areas.json): North Florida MPA, Oculina Bank,
// St. Lucie Hump, East Hump, Warsaw Hole, Madison-Swanson, Steamboat Lumps, The Edges.
// Hot spots score zero inside an area for the fish it closes (the law, not fish behavior),
// and the map draws the outlines. Pure functions here are shared by the page and the worker.

/** Compile the JSON once: species sets per rule, bounding boxes for fast tests. */
export function compileClosedAreas(data, rules) {
  if (!data?.areas) return null;
  const hms = new Set(data.hms || []);
  const sets = {};
  for (const [key, r] of Object.entries(data.rules || {})) {
    if (key === 'all_but_hms') { sets[key] = (id) => !hms.has(id); continue; }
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
    if (lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3] && inRing(CA.areas[k].ring, lon, lat)) return k;
  }
  return -1;
}

/** Is fishing for this species closed in area k in this month? month 1-12; date for sunset checks. */
export function areaCloses(CA, k, speciesId, month, date = new Date()) {
  const a = CA?.areas[k];
  if (!a || !a.closes(speciesId)) return false;
  if (a.months && !a.months.includes(month)) return false;
  if (a.until && date.toISOString().slice(0, 10) > a.until) return false;
  return true;
}

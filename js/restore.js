// Put back what a tool or a map view turned on, when that tool or view is turned off again.
//
// A tool (trolling route, best ramp "Show on map") or a map view changes some layers and fish. We keep a picture of
// the map just before (`before`) and just after (`after`). When it is turned off, restoreState() works out what to put
// back: only the things it changed that are still the way it left them. Anything the user changed since stays.
//
// State shape (see app.js viewState): { basemap, overlay, layers: { id: { on, opacity } }, species: [ids] | null,
// picked?: [ids] }. `species` is the fish showing (empty when hot spots are off); `picked` is the fish picked even
// while hot spots are off. The result is a partial state for app.js applyViewState(): layer entries may carry only
// `on` or only `opacity`, and anything left out is not touched.

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export function restoreState(before, after, now) {
  const out = { layers: {} };
  if (!before || !after || !now) return out;
  if (before.basemap !== after.basemap && now.basemap === after.basemap) out.basemap = before.basemap;
  if (before.overlay !== after.overlay && now.overlay === after.overlay) out.overlay = before.overlay;
  for (const [id, a] of Object.entries(after.layers || {})) {
    const b = before.layers?.[id], n = now.layers?.[id];
    if (!a || !b || !n) continue;
    const s = {};
    if (!!b.on !== !!a.on && !!n.on === !!a.on) s.on = !!b.on;
    if (typeof b.opacity === 'number' && b.opacity !== a.opacity && n.opacity === a.opacity) s.opacity = b.opacity;
    if (Object.keys(s).length) out.layers[id] = s;
  }
  if (Array.isArray(before.species) && Array.isArray(after.species) && Array.isArray(now.species)) {
    if (sameSet(now.species, after.species)) {
      // nothing changed since: put the fish back exactly as they were (including fish picked while hot spots were off)
      if (!sameSet(before.species, after.species) || !sameSet(before.picked || [], after.picked || [])) {
        out.species = [...before.species];
        if (Array.isArray(before.picked)) out.picked = [...before.picked];
      }
    } else {
      // the user changed the fish since: take off only the fish this added, and put back the fish it took off
      const added = after.species.filter((id) => !before.species.includes(id));
      const removed = before.species.filter((id) => !after.species.includes(id));
      const next = [...now.species.filter((id) => !added.includes(id)), ...removed.filter((id) => !now.species.includes(id))];
      if (!sameSet(next, now.species)) out.species = next;
    }
  }
  return out;
}

/** True when a restore would change nothing. */
export function isEmptyRestore(r) {
  return !r || (r.basemap === undefined && r.overlay === undefined && !r.species && !Object.keys(r.layers || {}).length);
}

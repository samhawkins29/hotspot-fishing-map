// Reef and wreck dots, thinned out as you zoom out, so the switch always shows something and the map is never buried.
// Close in every dot shows. Farther out each dot needs its own space on the screen: known, named places go first, and a dot
// that shows stays there as you zoom in. No imports: dev/dots-check.mjs runs it as is.

export const ALL_DOTS_ZOOM = 9;  // from here in, every reef, wreck and natural bottom dot off Florida
export const ALL_GULF_ZOOM = 11; // the same off Alabama, Mississippi, Louisiana and Texas
const FIRST_ZOOM = 4;            // the map goes no farther out (minZoom in js/app.js)
const SPACE = 24;                // least gap in screen pixels at a whole zoom step (up to twice that just before the next one)

const CLOSE_SPACE = 14;          // the same for places outside Florida at the last two steps

const GENERIC = /^(charted|mapped|survey-confirmed|foul ground|fish haven|obstruction)/i;
const order = ({ name, category, state }) => (state ? 4 : 0) + (category === 'natural_bottom' ? 1 : 0) + (name && !GENERIC.test(name) ? 0 : 2);

/** For each structure, the zoom its dot starts to show at. Hidden ones and small obstructions wait for ALL_DOTS_ZOOM.
 *  Places with a `state` (data/gulf-places.json) keep thinning for two more steps: Alabama alone has 1,700 reefs side by side. */
export function dotZooms(features) {
  const at = new Array(features.length).fill(ALL_DOTS_ZOOM);
  let list = [];
  features.forEach(({ geometry, properties }, i) => {
    if (properties.hide || properties.category === 'obstruction') return;
    const [lon, lat] = geometry.coordinates, s = Math.sin((lat * Math.PI) / 180);
    list.push({ i, x: (lon + 180) / 360, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI), o: order(properties) });
  });
  list.sort((a, b) => a.o - b.o || a.i - b.i);
  let kept = [];
  for (let z = FIRST_ZOOM; z < ALL_GULF_ZOOM; z++) {
    const close = z >= ALL_DOTS_ZOOM;
    if (z === ALL_DOTS_ZOOM) { // every Florida dot shows from here
      list = list.filter((p) => features[p.i].properties.state);
      if (!list.length) break;
      for (const p of list) if (at[p.i] === ALL_DOTS_ZOOM) at[p.i] = ALL_GULF_ZOOM;
    }
    const size = 512 * 2 ** z / (close ? CLOSE_SPACE : SPACE); // the world, in gaps
    const cells = new Map();
    const free = (p) => {
      const x = p.x * size, y = p.y * size, cx = Math.floor(x), cy = Math.floor(y);
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cy - 1; b <= cy + 1; b++) {
        for (const q of cells.get(`${a},${b}`) || []) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < 1) return false;
      }
      return true;
    };
    const put = (p) => {
      const x = p.x * size, y = p.y * size, k = `${Math.floor(x)},${Math.floor(y)}`;
      if (cells.has(k)) cells.get(k).push([x, y]); else cells.set(k, [[x, y]]);
    };
    kept.forEach(put);
    for (const p of list) if (at[p.i] === (close ? ALL_GULF_ZOOM : ALL_DOTS_ZOOM) && free(p)) { at[p.i] = z; put(p); kept.push(p); }
  }
  return at;
}

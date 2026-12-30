// Charted wrecks, rocks, obstructions and fish havens near a tapped spot, with the least depth over them (data/charted-dangers.json, built by
// tools/build_dangers.py from NOAA's chart). The depths in the app are of the bottom; these can stand far higher.
import { distanceNM } from './geo.js';
import { WEST_LINE } from './west.js';

const NEAR_NM = 0.1;      // about 200 yards, like the squares the depths are averaged over
const YD = 2025.4;        // yards in a nautical mile
const RISE_FT = 3;        // less than this above the depth shown is not worth a warning
const SHALLOW_FT = 6;     // a mark with no charted depth comes before those deeper than this
const KINDS = ['wreck', 'obstruction', 'rock', 'fish haven'];

// Florida's list and the one west of it (js/west.js). Which one is asked goes by the spot, near the line both.
const newSet = (file) => ({ file, marks: null, loading: null, failed: 0 });
const FL = newSet('data/charted-dangers.json'), WE = newSet('data/west/charted-dangers.json'), EDGE = 0.6;
const setsAt = (lon) => [lon > WEST_LINE - EDGE && FL, lon < WEST_LINE + EDGE && WE].filter(Boolean);
function loadSet(set) {
  set.loading ||= fetch(set.file)
    .then((r) => { if (!r.ok) throw new Error('charted dangers ' + r.status); return r.json(); })
    .then((j) => { set.marks = j.marks; })
    .catch((e) => { set.loading = null; set.failed = Date.now(); throw e; }); // the next tap asks again
  return set.loading;
}
const load = (lon) => Promise.all(setsAt(lon).map(loadSet));
const marksAt = (lon) => setsAt(lon).flatMap((set) => set.marks);

/** Nautical miles from a spot to a mark: 0 inside its outline. */
function distTo(at, [lon, lat, , , ring]) {
  if (!ring) return distanceNM(at, { lon, lat });
  const kx = Math.cos(at.lat * Math.PI / 180) * 60, xy = ring.map(([x, y]) => [(x - at.lon) * kx, (y - at.lat) * 60]);
  let inside = false, best = Infinity;
  for (let i = 0, j = xy.length - 1; i < xy.length; j = i++) {
    const [ax, ay] = xy[j], [bx, by] = xy[i], dx = bx - ax, dy = by - ay;
    if ((ay > 0) !== (by > 0) && 0 < ax + (0 - ay) / dy * dx) inside = !inside;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return inside ? 0 : best;
}

/**
 * The marks within about 200 yards that stand above depthFt or have no charted depth, the worst first: shallow ones, then the ones
 * with no charted depth (they may stand high), then the rest. extraNM: look this much further, for a rough GPS fix.
 */
export function dangersNear(list, at, depthFt, extraNM = 0) {
  const near = [], reach = NEAR_NM + extraNM, far = reach / NEAR_NM;
  for (const m of list) {
    if (!m[4] && (Math.abs(m[1] - at.lat) > 0.002 * far || Math.abs(m[0] - at.lon) > 0.0025 * far)) continue;
    if (m[4] && Math.abs(m[1] - at.lat) > 0.5) continue;
    if (m[3] != null && depthFt != null && m[3] > depthFt - RISE_FT) continue;
    const nm = distTo(at, m);
    if (nm <= reach) near.push({ kind: KINDS[m[2]], ft: m[3], yards: Math.round(nm * YD / 10) * 10 });
  }
  return near.sort((a, b) => (a.ft ?? SHALLOW_FT) - (b.ft ?? SHALLOW_FT) || a.yards - b.yards);
}

/** The marks to name: the worst, and when that one has no charted depth, the shallowest one that does. */
export function dangersToName(near) {
  const known = near[0]?.ft === null && near.find((n) => n.ft !== null); // in order, so the first is the shallowest
  return known ? [near[0], known] : near.slice(0, 1);
}

/** Short lines for the position box, one or two, none when nothing stands up near you. accuracyM: how sure the GPS is. */
export function dangerNow(at, depthFt, accuracyM = 0) {
  const missing = setsAt(at.lon).filter((set) => !set.marks);
  if (missing.length) {
    for (const set of missing) if (!set.loading && Date.now() - set.failed > 30000) loadSet(set).catch(() => {});
    return missing.some((set) => set.failed) ? ['Charted wrecks not loaded'] : [];
  }
  const rough = accuracyM > 50;
  return dangersToName(dangersNear(marksAt(at.lon), at, depthFt, rough ? Math.min(accuracyM, 1000) / 1852 : 0)).map(({ kind, ft, yards }) => {
    const where = rough ? 'near' : yards < 30 ? 'here' : `${yards} yd`;
    const over = ft == null ? 'depth unknown' : ft === 0 ? 'at the surface' : kind === 'fish haven' ? `${ft} ft minimum` : `${ft} ft over it`;
    return `${kind[0].toUpperCase() + kind.slice(1)} ${where} · ${over}`;
  });
}

function sentence({ kind, ft, yards }) {
  const where = yards < 30 ? 'right here' : `about ${yards} yards away`;
  const over = ft == null ? 'NOAA\'s chart gives no depth over it, so it may stand high' : ft === 0 ? 'at the surface or dry at low tide' : `only ${ft} ft of water over it at low tide`;
  // a fish haven's figure is the least depth allowed over the whole area, not a measured top
  const says = kind === 'fish haven' ? (ft ? `parts can stand as high as ${ft} ft below the surface at low tide, NOAA's minimum for the area` : 'parts can reach the surface at low tide') : over;
  return `Charted ${kind} ${where}: ${says}.`;
}

/** One plain line for the card, '' when nothing stands up near the spot. Safety text: never a help note. */
export async function dangerHTML(at, depthFt) {
  await load(at.lon);
  const near = dangersNear(marksAt(at.lon), at, depthFt), named = dangersToName(near), more = near.length - named.length;
  if (!named.length) return '';
  return `<p class="hs-small depth-danger">${named.map(sentence).join(' ')}${more ? ` ${more} more within 200 yards.` : ''}</p>`;
}

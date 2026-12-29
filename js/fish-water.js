// "You're looking in the wrong water for this fish": one short line for Top spots and Plan my trip, or nothing.
// Plain functions, no page code. Facts: data/fish-best-water.json (tools/fish_waters_2026_12/best_water.py), depths from
// data/hotspot-rules.json. Rule and limits: docs/SCORING.md, "Wrong water for this fish".
//
// const { waterNote } = initFishWater({ facts, rules, waters });   waters: data/fish-waters.json, for the state waters line
// waterNote({ id, area, month, spots }) -> null or { text, more, src, kind }
//   area: NE, ECF, SE, KEYS, SW, BIGBEND or PAN; month: 1-12
//   spots: [{ lat, lon, depth (ft), score? }], what is being looked at. All of it must be in the wrong water, or there is no line.
//   A spot the map itself calls very good (75 or more) also means no line: the screen must not say two things at once.
//   kind: 'close' (too near shore), 'far', 'shallow', 'deep' or 'ok' (inside the usual edge, but fine now)
//   src: ids of the sources behind it (the graded source list, or tip:id)

const GULF = new Set(['SW', 'BIGBEND', 'PAN', 'KEYS']); // the interviews ask "past 10 miles?" here, "past 3 miles?" on the Atlantic
export const stateLine = (area) => (GULF.has(area) ? 9 : 3);
const OFF_BAND = 2; // water must be this many times shallower or deeper than its usual depths before we say so
const VERY_GOOD = 75;
const num = (n) => n.toLocaleString('en-US');
export const AREA_NAME = { NE: 'northeast Florida', ECF: 'east-central Florida', SE: 'southeast Florida', KEYS: 'the Keys', SW: 'southwest Florida', BIGBEND: 'the Big Bend', PAN: 'the Panhandle' };

/** The depths (ft) a fish is most often in, for this area and month, or null. The widest reading of what we have: a spawning or
 *  one-season depth never narrows the usual one. */
export function usualDepth(sp, area, month) {
  const s = sp?.seasonal_depth?.find((x) => x.months.includes(month) && (!x.regions || x.regions.includes(area)));
  const all = [sp?.depth_ft, sp?.depth_ft_by_region?.[area], s].filter((d) => d?.opt_min != null && d?.opt_max != null);
  return all.length ? { from: Math.min(...all.map((d) => d.opt_min)), to: Math.max(...all.map((d) => d.opt_max)) } : null;
}

/** (lat, lon) -> true past state waters, false inside, null when we don't know. */
export function stateLineAt(file) {
  if (!file?.far) return () => null;
  const g = file.grid, past = new Uint8Array(g.width * g.height);
  for (let k = 0, i = 0; k < file.far.length; i += file.far[k++]) if (k % 2) past.fill(1, i, i + file.far[k]);
  return (lat, lon) => {
    const x = Math.round((lon - g.west) / g.step), y = Math.round((g.north - lat) / g.step);
    return x >= 0 && y >= 0 && x < g.width && y < g.height ? past[y * g.width + x] === 1 : null;
  };
}

const roundTen = (n) => Math.round(n / 10) * 10; // how many boats is our count, not NOAA's

export function initFishWater({ facts, rules, waters }) {
  const pastLine = stateLineAt(waters);
  const byId = new Map(rules.species.map((s) => [s.id, s]));
  const nameOf = (sp) => { // "Red drum (redfish)" -> "red drum"; names that hold a place keep their capital
    if (sp.id === 'dolphinfish') return 'mahi-mahi';
    const n = sp.common_name.replace(/\s*\(.*\)$/, '');
    return /^(Spanish|Florida|African|Atlantic|Gulf)\b/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1);
  };

  function waterNote({ id, area, month, spots }) {
    const f = facts?.species?.[id], sp = byId.get(id), at = (spots || []).filter((s) => s);
    if (!f || !sp || !at.length || !AREA_NAME[area] || !(sp.season?.[area]?.[month - 1] > 0) || at.some((s) => s.score >= VERY_GOOD)) return null;
    const name = nameOf(sp), line = stateLine(area), deeps = at.map((s) => s.depth), past = at.map((s) => pastLine(s.lat, s.lon));
    const all = (list, test) => list.every((v) => Number.isFinite(v) && test(v));

    // 1. boats on this side of the state waters line hardly catch it, and the depth is off the same way (deep water close to the Keys isn't "too close")
    const usual = usualDepth(sp, area, month);
    const upTo = usual ? all(deeps, (v) => v < usual.from) : true, beyond = usual ? all(deeps, (v) => v > usual.to) : true;
    const a = f.areas?.[area];
    if (a && !a.not_in?.includes(month)) {
      const close = a.best === 'off' && upTo && past.every((v) => v === false), far = a.best === 'near' && beyond && past.every((v) => v === true);
      if (close || far) {
        const here = close ? a.near : a.off, there = close ? a.off : a.near;
        const who = close ? `boats that fished the ocean within ${line} miles` : `boats that fished past ${line} miles`;
        return { kind: close ? 'close' : 'far', src: facts.sources,
          text: `Too ${close ? 'close to shore' : 'far out'} for a good shot at ${name}. ${here[0] ? num(here[0]) : 'None'} of about ${num(roundTen(here[1]))} ${who} caught one.`,
          more: `${close ? 'Farther out' : 'Closer in'}, ${num(there[0])} of about ${num(roundTen(there[1]))} did. NOAA interviewed anglers at docks in ${AREA_NAME[area]}, 2015 to 2025. They weren't all after ${name}, so it shows where ${name} get caught, not your odds.` };
      }
    }
    // 2. what we know by hand: a ledge, or blue water
    const n = f.notes?.find((x) => x.areas.includes(area) && (!x.months || x.months.includes(month)) && all(deeps, (v) => v >= x.depth[0] && v <= x.depth[1]));
    if (n) return { kind: n.ok ? 'ok' : n.depth[0] > 0 ? 'deep' : 'shallow', text: n.text, more: n.more, src: n.src };
    // 3. far outside its usual depths, when those have a graded source (the build leaves out sharks and fish that also live in bays)
    const u = f.depth ? usual : null;
    if (!u) return null;
    const shallow = all(deeps, (v) => v > 0 && v < u.from / OFF_BAND), deep = all(deeps, (v) => v > u.to * OFF_BAND);
    if (!shallow && !deep) return null;
    return { kind: shallow ? 'shallow' : 'deep', src: [`depth:${id}`],
      text: `${shallow ? 'Shallow' : 'Deep'} for ${name}. They are most often in ${u.from >= 5 ? `about ${num(u.from)} to` : 'less than about'} ${num(u.to)} ft.`,
      more: `That is where surveys, tags or agency guides put them. Some are caught outside it.` };
  }
  return { waterNote };
}

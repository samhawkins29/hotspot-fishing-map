// Food web look-ups (data/food-web.json): what a fish eats, which of that food is around this month at this depth,
// and the bait that copies it. Pure functions, no DOM. The food never moves a score: when tested, a reef's own catch
// record beat where the bait was (docs/FOOD-WEB.md).

const AMOUNT = { main: 3, some: 2, little: 1 };
const DEPTH_SLACK = 0.15; // food bands are rough: allow this much past either end

/** 0..3: how much of this food is around a region in a month at a depth (ft; null = any depth). */
export function preyLevel(prey, region, month, depth = null) {
  const level = +(prey?.around[region]?.[month - 1] || 0);
  if (!level || !(depth > 0)) return level;
  const band = prey.depth_ft.find((b) => !b.months || b.months.includes(month));
  return band && depth >= band.ft[0] * (1 - DEPTH_SLACK) && depth <= band.ft[1] * (1 + DEPTH_SLACK) ? level : 0;
}

/** Foods of one fish that are around here now, best first: [{ id, name, bait, level, amount }]. */
export function foodNow(web, fishId, region, month, depth = null) {
  return (web?.fish[fishId]?.eats || [])
    .filter((e) => !e.ft || !(depth > 0) || (depth >= e.ft[0] && depth < e.ft[1])) // some fish switch foods with depth
    .map(({ prey, amount }) => ({ id: prey, name: web.prey[prey].name, bait: web.prey[prey].bait, amount, level: preyLevel(web.prey[prey], region, month, depth) }))
    .filter((f) => f.level > 0)
    .sort((a, b) => AMOUNT[b.amount] * b.level - AMOUNT[a.amount] * a.level);
}

/** Up to n different baits for a fish here and now, best first. */
export const baitsNow = (web, fishId, region, month, depth = null, n = 2) => [...new Set(foodNow(web, fishId, region, month, depth).map((f) => f.bait))].slice(0, n);

/** Bait schools around a spot this month, most plentiful first (names). Only food that comes and goes. */
export function schoolsNow(web, region, month, depth, n = 4) {
  return Object.values(web?.prey || {}).filter((p) => p.group === 'bait schools')
    .map((p) => ({ name: p.name, level: preyLevel(p, region, month, depth) }))
    .filter((p) => p.level >= 2).sort((a, b) => b.level - a.level).slice(0, n);
}

/** Sources of a fish's entry: [{ label, title, url }], label is the part before the colon. */
export const sourcesOf = (web, fishId) => (web?.fish[fishId]?.src || []).map((k) => web.sources[k]).filter(Boolean)
  .map(({ title, url }) => ({ label: title.split(':')[0], title, url }));

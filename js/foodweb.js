// Food web look-ups (data/food-web.json): what a fish eats, which of that food is around this month at this depth,
// and the bait that copies it. Pure functions, no DOM. The food never moves a score: when tested, a reef's own catch
// record beat where the bait was (docs/FOOD-WEB.md).

const AMOUNT = { main: 3, some: 2, little: 1 };
const DEPTH_SLACK = 0.15; // food bands are rough: allow this much past either end

/**
 * 0..3: how much of this food is around a region in a month at a depth (ft; null = any depth).
 * A food nobody has counted by month has no `around` and gives 0: it is listed under "Eats", never as "around now".
 */
export function preyLevel(prey, region, month, depth = null) {
  const level = +(prey?.around?.[region]?.[month - 1] || 0);
  if (!level || !(depth > 0)) return level;
  const band = prey.depth_ft.find((b) => !b.months || b.months.includes(month));
  return band && depth >= band.ft[0] * (1 - DEPTH_SLACK) && depth <= band.ft[1] * (1 + DEPTH_SLACK) ? level : 0;
}

/** The kinds an entry stands for: a family ("sardines and herrings") is around when one of its kinds is. Kinds the fish has a line for are left to that line. */
const kindsOf = (web, id, eats) => (web.prey[id].of ? web.prey[id].of.filter((k) => !eats.some((e) => e.prey === k)) : [id]).map((k) => web.prey[k]);

/** Foods of one fish that are around here now, best first: [{ id, name, baits, level, amount }]. No baits = don't suggest one. */
export function foodNow(web, fishId, region, month, depth = null) {
  const eats = web?.fish[fishId]?.eats || [];
  return eats
    .filter((e) => !e.ft || !(depth > 0) || (depth >= e.ft[0] && depth < e.ft[1])) // some fish switch foods with depth
    .map((e) => {
      const kinds = kindsOf(web, e.prey, eats).map((p) => ({ bait: p.bait, level: preyLevel(p, region, month, depth) })).sort((a, b) => b.level - a.level);
      const baits = e.bait === null ? [] : kinds.filter((k) => k.bait && k.level > 0).map((k) => k.bait);
      return { id: e.prey, name: web.prey[e.prey].name, baits, amount: e.amount, level: kinds[0]?.level || 0 };
    })
    .filter((f) => f.level > 0)
    .sort((a, b) => AMOUNT[b.amount] * b.level - AMOUNT[a.amount] * a.level);
}

/** Up to n different baits for a fish here and now, best first. A food it eats only a little of is no reason for a bait. */
export const baitsNow = (web, fishId, region, month, depth = null, n = 2) => [...new Set(foodNow(web, fishId, region, month, depth).filter((f) => f.amount !== 'little').flatMap((f) => f.baits))].slice(0, n);

/** Bait schools around a spot this month, most plentiful first (names). Only food that comes and goes. */
export function schoolsNow(web, region, month, depth, n = 4) {
  return Object.values(web?.prey || {}).filter((p) => p.group === 'bait schools')
    .map((p) => ({ name: p.name, level: preyLevel(p, region, month, depth) }))
    .filter((p) => p.level >= 2).sort((a, b) => b.level - a.level).slice(0, n);
}

/** Author and year ("Overstreet & Heard 1978") wherever the title has them, else the part before the colon, cut short. */
const labelOf = (title) => {
  const name = title.match(/^[^:(]{3,60}?\b(?:19|20)\d\d\b/)?.[0] || title.match(/\(([A-Z][^()]{3,50}\b(?:19|20)\d\d)[^()]*\)/)?.[1] || title.split(':')[0];
  return name.length > 60 ? `${name.slice(0, 57).replace(/\s+\S*$/, '')}…` : name;
};

/** Sources of a fish's entry: [{ label, title, url }]. */
export const sourcesOf = (web, fishId) => (web?.fish[fishId]?.src || []).map((k) => web.sources[k]).filter(Boolean)
  .map(({ title, url }) => ({ label: labelOf(title), title, url }));

// Close calls: when two spots score about the same, the shorter run comes first. Pure functions (no DOM), shared by
// Top spots, Best ramp and Fish to target now. The fish score itself is never changed.
//
// Why a rule and not a charge per mile: on trap catches the scores had never seen, a per-mile charge gave up more
// fish than this does. Test: node dev/close-calls-check.mjs. Numbers and limits: docs/SCORING.md, "Close calls".

export const CLOSE = 5; // points: spots this close to the best count as equal

/** Which group of near-equal scores a score is in: 0 = within 5 points of the best, 1 = 6 to 10 below, and so on. */
export const callGroup = (score, best) => Math.max(0, Math.ceil((best - score) / CLOSE - 1e-9) - 1);

/** Sort order for spots { score, run } (run in nm, Infinity = no way there by water): group first, then the shorter run. */
export const byCloseCall = (best) => (a, b) => callGroup(a.score, best) - callGroup(b.score, best)
  || (a.run === b.run ? 0 : a.run - b.run) || b.score - a.score;

/** The spot to send someone to: the shortest run among those within 5 points of the best. null when empty. */
export function pickClose(spots) {
  if (!spots.length) return null;
  const best = Math.max(...spots.map((s) => s.score)), cmp = byCloseCall(best);
  return spots.reduce((a, b) => (cmp(b, a) < 0 ? b : a));
}

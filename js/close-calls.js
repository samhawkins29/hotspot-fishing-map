// Close calls: when two spots score about the same, the shorter run comes first. Pure functions (no DOM), shared by
// Top spots, Best ramp and Fish to target now. The fish score itself is never changed.
//
// Why a rule and not a charge per mile: on trap catches the scores had never seen, a per-mile charge gave up more
// fish than this does. Test: node dev/close-calls-check.mjs. Numbers and limits: docs/SCORING.md, "Close calls".

export const CLOSE = 3; // points: spots this close to the best count as equal

/** Which group of near-equal scores a score is in: 0 = within 3 points of the best, 1 = 4 to 6 below, and so on. */
export const callGroup = (score, best) => Math.max(0, Math.ceil((best - score) / CLOSE - 1e-9) - 1);

/** Sort order for spots { score, run } (run in nm, Infinity = no way there by water): group first, then the shorter run. */
export const byCloseCall = (best) => (a, b) => callGroup(a.score, best) - callGroup(b.score, best)
  || (a.run === b.run ? 0 : a.run - b.run) || b.score - a.score;

/** The spot to send someone to: the shortest run among those within 3 points of the best. null when empty. */
export function pickClose(spots) {
  if (!spots.length) return null;
  const best = Math.max(...spots.map((s) => s.score)), cmp = byCloseCall(best);
  return spots.reduce((a, b) => (cmp(b, a) < 0 ? b : a));
}

/** Why spot, ramp or fish a goes before b, in plain words. Each { score, run, pct?, wash?, q? }: pct = how often boats catch
 *  that fish, wash = has a washdown, q = ramp quality 0-100. Says when it is a toss-up instead of making up a reason. */
export function whyFirst(a, b) {
  const nm = Math.round(b.run - a.run), out = [], points = Math.round(a.score - b.score);
  if (points > CLOSE) out.push(`better water today (${Math.round(a.score)} against ${Math.round(b.score)})`);
  if (a.pct != null && b.pct != null && a.pct > b.pct) out.push(`caught more often (${a.pct}% of trips against ${b.pct}%)`);
  if (nm >= 1 && Number.isFinite(nm)) out.push(`${nm} nm shorter run, which saves time and fuel`);
  if (a.wash && !b.wash) out.push('has a washdown');
  if (!out.length && points > 0) out.push(`slightly better water (${Math.round(a.score)} against ${Math.round(b.score)})`);
  if (!out.length && a.q > b.q) out.push('better ramp in the FWC inspection');
  if (!out.length) return 'about even, so take your pick';
  return out.join(', ') + (nm <= -5 && Number.isFinite(nm) ? `, but a ${-nm} nm longer run` : '');
}

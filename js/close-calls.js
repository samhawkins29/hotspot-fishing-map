// Which spot goes first: the best score, always. The run only settles a tie (the same score on the card), so a closer spot never
// goes ahead of a better one. Pure functions (no DOM), shared by Top spots, Best ramp, Fish to target now and the day plan.
//
// Samuel, Dec 24, 2026: catching fish comes before a short run. Until then spots within 3 points counted as equal and the shorter
// run went first; on held-back trap catches that gave up fish. Test: node dev/close-calls-check.mjs. Numbers: docs/SCORING.md, "Which spot goes first".

/** Fish (not spots) within this many points are too close to call, so the one boats catch more often goes first. */
export const FISH_CLOSE = 3;

/** How many points a spot is under the best one, in whole points as shown: 0 = tied with it. */
export const callGroup = (score, best) => Math.max(0, Math.round(best) - Math.round(score));

/** Sort order for spots { score, run } (run in nm, Infinity = no way there by water): best score first, ties to the shorter run. */
export const byCloseCall = (best) => (a, b) => callGroup(a.score, best) - callGroup(b.score, best)
  || (a.run === b.run ? 0 : a.run - b.run) || b.score - a.score;

/** The spot to send someone to: the best score, and the shortest run among spots tied for it. null when empty. */
export function pickClose(spots) {
  if (!spots.length) return null;
  const best = Math.max(...spots.map((s) => s.score)), cmp = byCloseCall(best);
  return spots.reduce((a, b) => (cmp(b, a) < 0 ? b : a));
}

/** Why spot, ramp or fish a goes before b, in plain words. Each { score, run, pct?, wash?, q? }: pct = how often boats catch
 *  that fish, wash = has a washdown, q = ramp quality 0-100. Says when it is a toss-up instead of making up a reason. */
export function whyFirst(a, b) {
  const nm = Math.round(b.run - a.run), out = [], points = Math.round(a.score - b.score);
  if (points > 0) out.push(`better water today (${Math.round(a.score)} against ${Math.round(b.score)})`);
  if (a.pct != null && b.pct != null && a.pct > b.pct) out.push(`caught more often (${a.pct}% of trips against ${b.pct}%)`);
  if (nm >= 1 && Number.isFinite(nm)) out.push(`${nm} nm shorter run, which saves time and fuel`);
  if (a.wash && !b.wash) out.push('has a washdown');
  if (!out.length && a.q > b.q) out.push('better ramp in the FWC inspection');
  if (!out.length) return 'about even, so take your pick';
  return out.join(', ') + (nm <= -5 && Number.isFinite(nm) ? `, but a ${-nm} nm longer run` : '');
}

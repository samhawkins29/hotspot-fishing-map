// Which spot goes first: the better score, however long the run, unless the scores are too close to mean anything. Then the shorter
// run goes first. Pure functions (no DOM), shared by Top spots, Best ramp, Fish to target now and the day plan. Never changes a score.
//
// On held-back trap catches a farther spot scoring 1 to 3 points higher caught no clearly more than the nearer one; 4 to 6 points
// higher caught somewhat more, 7 or more clearly more. Test: node dev/close-calls-check.mjs. Numbers: docs/SCORING.md, "Which spot goes first".

/** Points: scores this close to the best are about equal. 0 = the best score always goes first. */
export const CLOSE = 3;

/** Which group of about equal scores a score is in, by whole points as shown: 0 = within CLOSE of the best, 1 = the next CLOSE, and so on. */
export const callGroup = (score, best) => {
  const down = Math.max(0, Math.round(best) - Math.round(score));
  return CLOSE ? Math.max(0, Math.ceil(down / CLOSE) - 1) : down;
};

/** Sort order for spots { score, run } (run in nm, Infinity = no way there by water): best group first, the shorter run inside it. */
export const byCloseCall = (best) => (a, b) => callGroup(a.score, best) - callGroup(b.score, best)
  || (a.run === b.run ? 0 : a.run - b.run) || b.score - a.score;

/** The spot to send someone to: the shortest run among those about equal to the best. null when empty. */
export function pickClose(spots) {
  if (!spots.length) return null;
  const best = Math.max(...spots.map((s) => s.score)), cmp = byCloseCall(best);
  return spots.reduce((a, b) => (cmp(b, a) < 0 ? b : a));
}

/** What whyFirst says when nothing sets them apart. */
export const EVEN = 'about even, so take your pick';

/** Why spot, ramp or fish a goes before b, in plain words. Each { score, run, pct?, wash?, q? }: pct = how often boats catch
 *  that fish, wash = has a washdown, q = ramp quality 0-100. Says when it is a toss-up instead of making up a reason. */
export function whyFirst(a, b) {
  const nm = Math.round(b.run) - Math.round(a.run), out = [], points = Math.round(a.score - b.score);
  if (points > CLOSE) out.push(`better water today (${Math.round(a.score)} against ${Math.round(b.score)})`);
  else if (points) out.push(`about equal scores (${Math.round(a.score)} and ${Math.round(b.score)})`);
  if (a.pct != null && b.pct != null && a.pct > b.pct) out.push(`caught more often (${a.pct}% of trips against ${b.pct}%)`);
  if (nm >= 1 && Number.isFinite(nm)) out.push(`${nm} nm shorter run`);
  if (a.wash && !b.wash) out.push('has a washdown');
  if (!out.length && a.q > b.q) out.push('better ramp in the FWC inspection');
  if (!out.length) return EVEN;
  return out.join(', ') + (nm <= -5 && Number.isFinite(nm) ? `, but a ${-nm} nm longer run` : '');
}

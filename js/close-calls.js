// Close calls: when spots score within CLOSE points of each other, the shorter run is the better pick.
// The margin was tested on held-back trap catches (docs/SCORING.md). Pure functions, rows need { score, run }.
export const CLOSE = 3;

/** The spot to run to: the shortest run among those within CLOSE points of the best score. */
export function pickClose(spots) {
  if (!spots?.length) return null;
  const top = Math.max(...spots.map((s) => s.score));
  return spots.filter((s) => s.score >= top - CLOSE).reduce((a, b) => (b.run < a.run || (b.run === a.run && b.score > a.score) ? b : a));
}

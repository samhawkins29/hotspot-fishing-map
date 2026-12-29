// What a hot spot score is allowed to be. The factors (hotspot-engine.js, inshore-model.js) say how well the water suits the
// fish; the limits here say how sure and how complete that is. The lowest limit wins, so one weak point can't be averaged away:
//   weakest factor   the 90s need every main factor to be strong at the spot itself
//   not seen today   a main factor nobody could read (clouds, no satellite, no chart depth) can't count as good
//   sources          a score resting on values without a cited source stays out of the top bands
//   real catches     reef fish: habitat alone doesn't find the best reefs (docs/SCORING.md), so the 90s need survey catches there
// The bands and the numbers below are judgment calls, checked on held-back catches: docs/SCORING.md, "How high a score can go".

/** No spot scores higher. Even the best reefs come up empty on many trips, so 100 would promise too much. */
export const TOP_SCORE = 95;
/** Bands as shown: fair, good, very good, prime. */
export const PRIME = 90;
/** A factor counts as a main one from this share of the fish's weights. */
export const MAIN_SHARE = 0.15;
/** Smaller factors, from this share up, can't hold a spot down much, but the 90s need them at least this good, and seen today. */
export const MINOR_SHARE = 0.1, MINOR_MIN = 0.7;
/** Main factors that point to a place. A fish without one (swordfish: depth; sharpnose shark: depth and temperature) fits wide
 *  water and nothing says which part of it is best, so it stays under "prime". */
export const PLACE_FACTORS = ['front', 'chl', 'struct', 'slope'];
export const WIDE_MAX = 89;
/** A main factor not read today (clouds, no image, no chart depth): just under "very good". */
export const UNSEEN_MAX = 74;
/** A main factor known only from an older day, or one satellites can't read near the coast: just under "prime". */
export const OLD_MAX = 89;
/** Days before a whole satellite image counts as old: the same 3 days that lower the confidence for water color. */
export const OLD_DAYS = 3;
/** Is the image from this day (YYYY-MM-DD) old? No date: yes, nobody can tell. */
export const isOld = (date, now = Date.now()) => !(now - Date.parse(`${date}T23:59:59Z`) <= OLD_DAYS * 864e5);
/** A reef nobody surveyed, a fish the surveys can't tell us about, or too few visits. On held-back catches these reefs did no better than the usual. */
export const UNPROVEN_MAX = 84;
/** Past state waters, a fish boats catch at least 5 times as often closer in: fair at best. */
export const RARE_MAX = 59;

// straight lines between points, set up once: these run for every fish on every square of the map
const curve = (...pts) => {
  const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), n = pts.length;
  return (x) => {
    if (!(x > X[0])) return Y[0];
    for (let i = 1; i < n; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]);
    return Y[n - 1];
  };
};
/** Highest score with a main factor this good (0..1): 90 needs 0.9, "very good" just over half. */
export const weakestMax = curve([0, 40], [0.2, 59], [0.5, 74], [0.9, PRIME], [1, TOP_SCORE]);
/** Highest score when this share (0..1) of what is scored rests on good cited sources. */
export const sourceMax = curve([0, 74], [0.5, 85], [0.75, PRIME], [1, TOP_SCORE]);
/** Highest score where survey crews worked: catch rate next to the area's best tenth of reefs (0..1). */
export const catchMax = curve([0, 59], [0.5, 79], [0.9, PRIME], [1, TOP_SCORE]);

/** Hold a score under its limit. Ranking values are squeezed, not cut, so spots at the same limit keep their order. */
export const holdScore = (s, max) => Math.min(Math.round(s), Math.floor(max + 1e-9));
export const holdFine = (f, max) => (f > max ? max + 0.99 * (1 - Math.exp((max - f) / 30)) : f);

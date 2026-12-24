// Radar strength (dBZ) in words and colors. Words and limits: NWS JetStream, noaa.gov/jetstream/reflectivity (under 15 = no
// rain; 0-20 very light; 20-40 light; 40-50 moderate; 50-65 heavy or some hail; over 65 extremely heavy with hail).
export const NO_RAIN = 15;
const STEPS = [ // from dBZ, color, legend label
  [15, [120, 215, 235], 'Very light'],
  [20, [40, 200, 80], 'Light'],
  [30, [0, 130, 45]],
  [40, [255, 225, 0], 'Moderate'],
  [45, [255, 145, 0]],
  [50, [225, 0, 0], 'Heavy, maybe hail'],
  [65, [215, 0, 215], 'Extreme, with hail'],
];
const UNSEEN = [90, 90, 90, 110];
export const isUnseen = (dbz) => dbz <= -900;

/** [r, g, b, a] for a reading, or null where there is nothing to draw. */
export function colorOf(dbz) {
  if (dbz < NO_RAIN) return isUnseen(dbz) ? UNSEEN : null;
  let c = STEPS[0][1];
  for (const [from, col] of STEPS) if (dbz >= from) c = col;
  return [...c, 255];
}
export function rainWords(dbz) {
  if (isUnseen(dbz)) return 'Radar can\'t see here';
  if (dbz < NO_RAIN) return 'No rain on radar';
  return dbz < 20 ? 'Very light rain' : dbz < 40 ? 'Light rain' : dbz < 50 ? 'Moderate rain' : dbz <= 65 ? 'Heavy rain, maybe hail' : 'Extremely heavy rain with hail';
}
const hex = (c) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
export const RADAR_SWATCHES = [...STEPS.filter((s) => s[2]).map(([, c, label]) => ({ label, color: hex(c) })), { label: 'No radar here or past the frame', color: '#8a8a8a' }];

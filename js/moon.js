// Moon phase on the device (no data needed), plus a one-line lunar note for a few fish.
// From the moon's real position (js/solunar.js), so new and full moons are good to within a few minutes.
// Display only: the moon never changes a hot spot score (rules: scoring.optional_modifiers "lunar").
import { moonElongation, SYNODIC_DAYS } from './solunar.js';

export { SYNODIC_DAYS };
const DAY = 86400000;

/** Days since the last new moon (0 .. 29.53), by how far round the moon has gone. */
export function moonAge(date = new Date()) {
  return (moonElongation(+date) / 360) * SYNODIC_DAYS;
}

const NAMES = [
  [1.85, 'new moon'], [5.54, 'waxing crescent'], [9.23, 'first quarter'], [12.92, 'waxing gibbous'],
  [16.61, 'full moon'], [20.3, 'waning gibbous'], [23.99, 'last quarter'], [27.68, 'waning crescent'], [99, 'new moon'],
];

/** { age, lit (0..1 fraction lit), name } for a date. */
export function moonPhase(date = new Date()) {
  const age = moonAge(date);
  const lit = (1 - Math.cos((2 * Math.PI * age) / SYNODIC_DAYS)) / 2;
  return { age, lit, name: NAMES.find(([a]) => age < a)[1] };
}

/** Next full (kind 'full') or new (kind 'new') moon at or after date, as a Date. */
export function nextMoon(kind, date = new Date()) {
  const target = kind === 'full' ? 180 : 0;
  const perDeg = (SYNODIC_DAYS * DAY) / 360;
  let t = +date + ((target - moonElongation(+date) + 360) % 360) * perDeg;
  // the moon speeds up and slows down, so close in on the exact time
  for (let k = 0; k < 6; k++) t += ((((target - moonElongation(t) + 180) % 360) + 360) % 360 - 180) * perDeg;
  return new Date(t);
}

/** Full or new moons falling in a calendar month (month 1-12), local time. */
export function moonsInMonth(kind, year, month) {
  const start = new Date(year, month - 1, 1), end = new Date(year, month, 1);
  const out = [];
  for (let d = nextMoon(kind, start); d < end; d = nextMoon(kind, new Date(+d + DAY))) out.push(d);
  return out;
}

// One short line per fish (sources in data/hotspot-rules.json species entries and scoring.optional_modifiers "lunar").
export const LUNAR_NOTES = {
  swordfish: { kind: 'both', text: 'Swordfish swim shallower on dark nights and deeper under a bright moon (review of 190 studies, Andrzejaczek et al. 2024).' },
  mutton_snapper: { kind: 'full', text: 'Mutton snapper spawn around the full moon in late spring and summer. Spawning sites are protected; info only.' },
  cubera_snapper: { kind: 'full', text: 'Cubera snapper spawn around the full moon in summer, about 4-8 days after it. Spawning sites: info only.' },
  goliath_grouper: { kind: 'new', text: 'Goliath grouper spawn around the new moon in August-September. Spawning sites: info only.' },
};

const fmtDay = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/**
 * Moon line for a fish card, or '' for fish without a lunar note.
 * month: the month picked in the app (1-12). If it is this month, the phase is for today;
 * otherwise the line lists that month's full/new moons (next such month from today).
 */
export function lunarNoteText(id, month, now = new Date()) {
  const note = LUNAR_NOTES[id];
  if (!note) return '';
  const kinds = note.kind === 'both' ? ['full', 'new'] : [note.kind];
  let moon;
  if (!month || month === now.getMonth() + 1) {
    const p = moonPhase(now);
    const nexts = kinds.map((k) => [k, nextMoon(k, now)]).sort((a, b) => a[1] - b[1]);
    moon = `Moon today: ${p.name}, ${Math.round(p.lit * 100)}% lit. Next ${nexts[0][0]} moon ${fmtDay(nexts[0][1])}.`;
  } else {
    const year = now.getFullYear() + (month < now.getMonth() + 1 ? 1 : 0);
    const parts = kinds.map((k) => {
      const ds = moonsInMonth(k, year, month);
      return ds.length ? `${k} moon ${ds.map(fmtDay).join(' and ')}` : '';
    }).filter(Boolean);
    moon = parts.length ? `Moon in ${new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}: ${parts.join(', ')}.` : '';
  }
  return `${moon} ${note.text}`.trim();
}

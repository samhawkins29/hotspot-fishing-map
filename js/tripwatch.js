// What changed about a planned trip since you last looked, and the day's numbers in words. Pure functions (no DOM), tested by
// dev/tripwatch-check.mjs. js/dayplan.js takes the picture and moves our own spots, js/tripprep.js swaps our own fish and
// shows the bar on the map. How it decides: docs/DAY-PLAN.md, "As the day gets closer".
import { feet, dayLabel } from './forecast.js';

export const WATCH_DAYS = 7;   // from this many days out our own spots and fish follow the newest water, the same days the forecast row offers
// How big a change is worth telling you about. Our choices, no source gives one.
export const SEAS_FT = 2, WIND_KT = 5, WATER_F = 3, SCORE_PTS = 10;

const localIso = (ms) => new Date(ms).toLocaleDateString('en-CA');
/** Whole days from today to a date ("2027-01-02"); under 0 when it has passed. */
export const daysTo = (date, now = Date.now()) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${localIso(now)}T00:00:00Z`)) / 864e5);
/** Close enough to follow the newest water, and the boat hasn't left yet: a spot never moves under a boat on its way. */
export function follows(date, leaveMs, now = Date.now()) {
  const n = daysTo(date, now);
  return n > 0 ? n <= WATCH_DAYS : n === 0 && Number.isFinite(leaveMs) && now < leaveMs;
}

const range = (lo, hi) => (lo === hi ? `${hi}` : `${lo} to ${hi}`);
/**
 * The lowest and highest numbers over every forecast the day uses. nums: [{ windLo, windHi, gust, seasLo, seasHi, seasOcc, bay, periods: [s] }]
 * -> { seas: [lo, hi] | null, odd, wind: [lo, hi] | null, gust, period: [lo, hi] | null, bay }
 */
export function dayNumbers(nums) {
  const span = (lo, hi) => { const r = nums.filter((n) => n[hi] != null && !(hi === 'seasHi' && n.bay)); return r.length ? [Math.min(...r.map((n) => n[lo] ?? n[hi])), Math.max(...r.map((n) => n[hi]))] : null; };
  const top = (k) => { const v = nums.map((n) => n[k]).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
  const s = nums.flatMap((n) => n.periods || []);
  return { seas: span('seasLo', 'seasHi'), odd: top('seasOcc'), wind: span('windLo', 'windHi'), gust: top('gust'), period: s.length ? [Math.min(...s), Math.max(...s)] : null, bay: nums.find((n) => n.bay)?.bay || null };
}
/** "Seas 2 to 5 ft, at times 7. Waves 6 to 9 seconds apart. Wind 10 to 15 kt, gusts to 20." from: 'nws' | 'model' */
export function numbersLine(d, from) {
  const L = [];
  if (d.seas) L.push(`Seas ${range(...d.seas)} ft${d.odd > d.seas[1] ? `, at times ${d.odd}` : ''}.`);
  else if (!d.bay) L.push('No wave height given for this day.');
  if (d.bay) L.push(`Bay waters ${d.bay}.`);
  if (d.period) L.push(`Waves ${range(...d.period)} seconds apart.`);
  else if (d.seas) L.push(`${from === 'nws' ? 'NWS gives' : 'The model gives'} no time between waves for this day.`);
  if (d.wind) L.push(`Wind ${range(...d.wind)} kt${d.gust > d.wind[1] ? `, gusts to ${d.gust}` : ''}.`);
  return L.join(' ');
}

const LABEL = { go: 'Go', think: 'Think twice', stay: 'Stay in' }, RANK = { go: 0, think: 1, stay: 2 };
/**
 * was and now: { at, from, level, seas, wind, spots: { fish: { sst, score } }, keep: { fish: 'open' | 'closed' | ... } }, both about the same trip.
 * now.spots is read at the place was.spots was, so a stop that moved doesn't look like water that changed.
 * -> [{ kind, tone: 'bad' | 'good' | 'info', text, short, id and reads (its temperature line) for water }] with the most serious first
 */
export function compareTrip(was, now, { name = (id) => id } = {}) {
  const out = [], add = (kind, tone, text, short = text) => out.push({ kind, tone, text, short });
  const when = `on ${dayLabel(localIso(was.at))}`, said = LABEL[now.level];
  if (now.level && !was.level) add('call', now.level === 'go' ? 'good' : now.level === 'stay' ? 'bad' : 'info', `The NWS forecast now reaches your day, so there is a call: ${said}.`, `First call: ${said}`);
  else if (now.level && now.level !== was.level) add('call', RANK[now.level] > RANK[was.level] ? 'bad' : 'good', `The call is now ${said}. It was ${LABEL[was.level]} ${when}.`, `${said} now, was ${LABEL[was.level]}`);
  else if (was.level && !now.level && now.from !== 'nws') add('call', 'bad', `There was a call ${when} (${LABEL[was.level]}). The forecast on this device can't give one now, so get a fresh one before you go.`, 'No call right now');
  // the numbers, only between two forecasts of the same kind: the model often reads lower than NWS
  if (was.from && was.from === now.from) {
    const seas = was.seas != null && now.seas != null && Math.abs(now.seas - was.seas) >= SEAS_FT, wind = was.wind != null && now.wind != null && Math.abs(now.wind - was.wind) >= WIND_KT;
    const bits = [seas ? `seas to ${feet(now.seas)} ft (were ${feet(was.seas)})` : '', wind ? `wind to ${now.wind} kt (was ${was.wind})` : ''].filter(Boolean);
    const worse = (seas && now.seas > was.seas) || (wind && now.wind > was.wind);
    if (bits.length) { const t = bits.join(', '); add('sea', worse ? 'bad' : 'good', `${now.from === 'model' ? 'Computer model: ' : 'Forecast: '}${t}.`, `${t.charAt(0).toUpperCase()}${t.slice(1)}`); }
  }
  for (const [id, k] of Object.entries(now.keep || {})) {
    const b = was.keep?.[id];
    if (k === 'closed' && b && b !== 'closed') add('rule', 'bad', `${name(id)} is now closed to keeping on your day.`, `${name(id)} closed`);
    else if (k === 'check' && b === 'open') add('rule', 'bad', `${name(id)} no longer looks plainly open on your day. Read its line below.`, `${name(id)}: check the rules`);
    else if (['closed', 'check'].includes(b) && k === 'open') add('rule', 'good', `${name(id)} is now open to keep on your day, as far as we know.`, `${name(id)} open`);
  }
  for (const [id, s] of Object.entries(now.spots || {})) {
    const b = was.spots?.[id];
    if (!b) continue;
    const temp = b.sst != null && s.sst != null && Math.abs(s.sst - b.sst) >= WATER_F, score = b.score != null && s.score != null && Math.abs(s.score - b.score) >= SCORE_PTS;
    if (!temp && !score) continue;
    const f = name(id).toLowerCase(), better = score && s.score > b.score, reads = temp ? `The water at your ${f} spot reads ${Math.round(s.sst)} °F. It read ${Math.round(b.sst)} ${when}.` : '';
    add('water', score ? (better ? 'good' : 'bad') : 'info', [reads,
      score ? (s.score ? `${temp ? 'It' : `Your ${f} spot`} now scores ${s.score}, was ${b.score}.` : `Nothing points to ${f} there now. It scored ${b.score}.`) : ''].filter(Boolean).join(' '), score ? `${name(id)} spot ${better ? 'better' : 'worse'}` : `Water ${s.sst > b.sst ? 'warmer' : 'cooler'} for ${f}`);
    Object.assign(out.at(-1), { id, reads });
  }
  const order = ['call', 'rule', 'sea', 'water'];
  return out.sort((a, b) => (b.tone === 'bad') - (a.tone === 'bad') || order.indexOf(a.kind) - order.indexOf(b.kind));
}

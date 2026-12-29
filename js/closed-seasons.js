// "Closed season now" note for the hot spot card, from data/closed-seasons.json.
// The map keeps showing where the fish live; the note says harvest is closed and
// always points people to the FWC Fish Rules app (rules change, sometimes mid-season).
import { keepAt, privateOpen, termsFor, askWho, checkLabel } from './fishrules.js';
import { STATES, regionFor } from './staterules.js';

let DATA = null;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function preloadClosedSeasons(base) {
  return fetch(base + 'closed-seasons.json').then((r) => (r.ok ? r.json() : null)).then((d) => { DATA = d; }).catch(() => {});
}
export function setClosedSeasons(d) { DATA = d; }

const md = (s) => s.split('-').map(Number); // "04-30" -> [4, 30]
const fmt = (s) => { const [m, d] = md(s); return `${MON[m - 1]} ${d}`; };

// The date the card is about: today when the selected month is this month, else the 15th of that month.
export function cardDate(month, now = new Date()) {
  if (!month || month === now.getMonth() + 1) return now;
  const y = month < now.getMonth() + 1 - 6 ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(y, month - 1, 15);
}

// region: a region id or { region, lon, lat }. West of Florida the calendar says nothing: js/fishrules.js has those states' own dates
export function closureFor(speciesId, region, date) {
  region = regionFor(region);
  if (STATES[region]) return null;
  if (!DATA?.closures || !region) return null;
  const m = date.getMonth() + 1, d = date.getDate(), key = m * 100 + d;
  for (const c of DATA.closures) {
    if (!c.species.includes(speciesId) || !c.regions.includes(region)) continue;
    if (c.year != null && c.year !== date.getFullYear()) continue;
    const [fm, fd] = md(c.from), [tm, td] = md(c.to);
    const a = fm * 100 + fd, b = tm * 100 + td;
    if (a <= b ? key >= a && key <= b : key >= a || key <= b) return c;
  }
  return null;
}

export function closedSeasonHTML(speciesId, region, month, now = new Date()) {
  const c = closureFor(speciesId, region, cardDate(month, now));
  if (!c) return '';
  const check = DATA.check_line || 'Check the FWC Fish Rules app before you keep one.';
  return `<p class="hs-warn"><strong>Closed season now</strong> in ${esc(c.waters)}: ${esc(fmt(c.from))} to ${esc(fmt(c.to))} (${esc(c.reason)}). `
    + `Release any you catch, using a descending device if it comes up from deep water. ${esc(check)}</p>`;
}

export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/**
 * May this fish be kept at a spot on a date ('YYYY-MM-DD')? For planning ahead (js/dayplan.js):
 * { state: 'closed' | 'check' | 'open' | null, text }. Another date uses the closed-season calendar and the season dates FWC
 * and NOAA have published. When in doubt it says check, never open. water: a region id or { region, lon, lat }.
 */
export function keepOnDate(id, water, inState, date, stateOnly = false, now = new Date()) {
  const [y, m, d] = date.split('-').map(Number), today = date === isoDate(now), region = water, ask = askWho(water), away = STATES[regionFor(water)];
  const cal = closureFor(id, region, new Date(y, m - 1, d)), rule = keepAt(id, water, inState, date);
  const shutNow = !today && keepAt(id, water, inState, isoDate(now)) === 'closed';
  if (stateOnly && !inState) return { state: 'check', text: 'Never kept from federal waters. Make sure this spot is in state waters, or let it go.' };
  if (cal) return { state: 'closed', text: `Closed on your date in ${cal.waters} (${fmt(cal.from)} to ${fmt(cal.to)}): catch and release only. Check the FWC Fish Rules app.` };
  if (rule === 'closed') return { state: 'closed', text: `Closed to keeping ${today ? 'today' : 'on your date, by the season dates published so far'}: catch and release only. Check ${ask}.` };
  if (rule === 'unset') return { state: 'check', text: `No open season has been announced for your date yet. Plan to let it go, and check ${ask} before you leave.` };
  if (shutNow) return { state: 'check', text: `Closed to keeping today. The season dates say it opens by your date. Check ${ask} before you keep one.` };
  const terms = rule === 'check' ? termsFor(id, water, date) : null;
  if (terms) return { state: 'check', terms, text: `Open on your date${terms.until ? ` (through ${terms.until})` : ''}${terms.short ? `, but ${terms.short[0].toLowerCase()}${terms.short.slice(1)}` : `. ${terms.text}`}` };
  if (rule === 'check' && away) return { state: 'check', text: `${checkLabel(id, water)}. Ask ${ask}, and NOAA for federal water, before you keep one.` };
  if (rule === 'check') return { state: 'check', text: 'Special rules: check FWC and NOAA before you keep one.' };
  if (rule == null) return { state: null, text: 'We could not check if this fish is open. Look in the FWC Fish Rules app before you keep one.' };
  return { state: 'open', text: privateOpen(id, water, date) ? 'Open on your date on a private boat, by FWC\'s season. Charter boats follow a different season.' : '' };
}

/** The first day after `date` that this fish may be kept there by the dates published so far ('May 1, 2027'), or '' when none is known. */
export function opensAfter(id, water, inState, date, days = 400) {
  const [y, m, d] = date.split('-').map(Number), region = water;
  for (let n = 1; n <= days; n++) {
    const day = new Date(y, m - 1, d + n);
    if (['open', 'check'].includes(keepAt(id, water, inState, isoDate(day))) && !closureFor(id, region, day)) return day.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return '';
}

// "Closed season now" note for the hot spot card, from data/closed-seasons.json.
// The map keeps showing where the fish live; the note says harvest is closed and
// always points people to the FWC Fish Rules app (rules change, sometimes mid-season).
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

export function closureFor(speciesId, region, date) {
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

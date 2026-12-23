// The small round-arrow refresh button on the trolling route card, the Top spots card, the label at the top
// of the map and the Maps menu, and the "Updated 5:20 PM · temps 2 h old" line under the two card titles.
// Icon only, with a tooltip (Samuel, Dec 23). What a tap does (check for newer satellite data, then
// recalculate) is refreshAll() in app.js.
import { iconSVG } from './icons.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function refreshBtnHTML({ cls = '', attrs = '', tip = 'Refresh', busy = false } = {}) {
  return `<button type="button" class="refresh-btn ${cls}${busy ? ' is-busy' : ''}" ${attrs} title="${esc(tip)}" aria-label="${esc(tip)}"${busy ? ' disabled' : ''}>${iconSVG('refresh')}</button>`;
}

/** "5:20 PM" today, "Dec 22, 5:20 PM" on another day. */
export function clockText(ms, now = Date.now()) {
  const d = new Date(ms), t = { hour: 'numeric', minute: '2-digit' };
  return d.toDateString() === new Date(now).toDateString() ? d.toLocaleTimeString(undefined, t)
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', ...t });
}

/** What a tap on refresh found. how: 'new' | 'same' | 'fail'; age: "2 h old" (the water temps used), or ''. */
export function resultText({ how, age }, online = true) {
  const temps = age ? `, water temps ${age}` : '';
  if (how === 'new') return `New satellite data${temps}. Recalculated.`;
  if (how === 'same') return `Recalculated. No newer satellite data yet${temps}.`;
  return `${online ? 'Weak signal' : 'No signal'}. Recalculated with the saved data${temps}.`;
}

// ---- "Updated ..." lines: their words are redone every minute, so the age can't go stale on a parked tablet ----
let ageText = () => '';
const words = (at) => { const a = ageText(); return `Updated ${clockText(at)}${a ? ` · temps ${a}` : ''}`; };
export const stampHTML = (at) => (at ? `<span class="upd-line" data-at="${at}">${esc(words(at))}</span>` : '');
/** getAge() -> "2 h old" for the water temps the scores and the trolling line use. */
export function initStamps(getAge) {
  ageText = getAge;
  const redo = () => document.querySelectorAll('.upd-line').forEach((el) => { const t = words(+el.dataset.at); if (el.textContent !== t) el.textContent = t; });
  setInterval(redo, 60000);
  document.addEventListener('visibilitychange', redo);
}

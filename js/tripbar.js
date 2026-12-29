// One line over the map when a planned trip in the coming week changed since you last looked at it: "Your trip Fri, Jan 2: Stay in now,
// was Go." A tap opens the trip, the X puts it away until something else changes. It sits on top of the day's weather line (js/today.js).
//
// const bar = initTripBar({ onOpen(news) });  bar.show(news | null)   news = { date, name, items: [{ kind, tone, short }] } (js/tripprep.js check())
import { dayLabel } from './forecast.js';

const KEY = 'hotspot.tripnews.v1'; // the news you have seen
const MOST = 3; // changes named in the line; the trip has them all
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initTripBar({ onOpen }) {
  const bar = document.createElement('div');
  bar.id = 'trip-bar';
  bar.hidden = true;
  bar.setAttribute('role', 'status');
  document.body.appendChild(bar);
  let now = null;
  const idOf = (n) => JSON.stringify([n.date, n.name, n.items.map((i) => i.short)]);
  const seen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  // room for the weather line under it
  let daily = null;
  function watchDaily() {
    if (daily || !(daily = document.querySelector('.td-bar:not(#trip-bar)'))) return;
    new ResizeObserver(() => { bar.style.marginBottom = daily.offsetHeight ? `${daily.offsetHeight + 8}px` : ''; }).observe(daily);
  }

  bar.addEventListener('click', (e) => {
    const n = now;
    bar.hidden = true;
    try { localStorage.setItem(KEY, idOf(n)); } catch { /* storage blocked */ }
    if (!e.target.closest('.td-bar-x')) onOpen(n);
  });
  return {
    show(news) {
      now = news;
      bar.hidden = !news || idOf(news) === seen();
      if (bar.hidden) return;
      watchDaily();
      const call = news.items.find((i) => i.kind === 'call'), level = /^(First call: )?Stay in/.test(call?.short) ? 'stay' : /^(First call: )?Go/.test(call?.short) ? 'go' : news.items.some((i) => i.tone === 'bad') ? 'think' : 'none';
      const more = news.items.length - MOST;
      bar.className = `vw-toast td-bar td-${level}`;
      bar.innerHTML = `<button type="button" class="td-bar-open"><b>Your trip ${esc(dayLabel(news.date))}</b><span>${esc(news.items.slice(0, MOST).map((i) => i.short).join('. '))}.${more > 0 ? ` And ${more} more.` : ''}</span></button><button type="button" class="td-bar-x" aria-label="Close">✕</button>`;
    },
  };
}

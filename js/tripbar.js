// One line over the map when a planned trip in the coming week changed since you last looked at it: "Your trip Fri, Jan 2: Stay in now,
// was Go." A tap opens the trip, the X puts it away until something else changes. It sits on top of the day's weather line (js/today.js).
//
// const bar = initTripBar({ onOpen(news) });  bar.show([{ id, date, name, items: [{ kind, tone, short }] }]), soonest first (js/tripprep.js check())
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
  let list = [], now = null;
  const sigOf = (n) => JSON.stringify([n.date, n.items.map((i) => i.short)]);
  const seen = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const keep = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } };
  // room for the weather line under it
  let daily = null;
  function watchDaily() {
    if (daily || !(daily = document.querySelector('.td-bar:not(#trip-bar)'))) return;
    new ResizeObserver(() => { bar.style.marginBottom = daily.offsetHeight ? `${daily.offsetHeight + 8}px` : ''; }).observe(daily);
  }

  /** The soonest trip with news you haven't seen; closing one brings up the next. */
  function draw() {
    const was = seen();
    now = list.find((n) => was[n.id] !== sigOf(n)) || null;
    bar.hidden = !now;
    if (!now) return;
    watchDaily();
    const call = now.items.find((i) => i.kind === 'call'), level = /^(First call: )?Stay in/.test(call?.short) ? 'stay' : now.items.some((i) => i.tone === 'bad') ? 'think' : /^(First call: )?Go/.test(call?.short) ? 'go' : 'none';
    const more = now.items.length - MOST;
    bar.className = `vw-toast td-bar td-${level}`;
    bar.innerHTML = `<button type="button" class="td-bar-open"><b>Your trip ${esc(dayLabel(now.date))}</b><span>${esc(now.items.slice(0, MOST).map((i) => i.short).join('. '))}.${more > 0 ? ` And ${more} more.` : ''}</span></button><button type="button" class="td-bar-x" aria-label="Close">✕</button>`;
  }
  bar.addEventListener('click', (e) => {
    const n = now;
    keep({ ...seen(), [n.id]: sigOf(n) });
    draw();
    if (!e.target.closest('.td-bar-x')) onOpen(n);
  });
  return {
    show(news) {
      list = news;
      // a trip with no news left is forgotten, so the same news is told again when it comes back
      keep(Object.fromEntries(Object.entries(seen()).filter(([id]) => news.some((n) => n.id === id))));
      draw();
    },
  };
}

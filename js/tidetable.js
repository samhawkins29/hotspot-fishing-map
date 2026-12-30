// Tides and solunar (Plan > Tides and solunar): highs and lows for the day at any of the NOAA tide stations in the
// app, a tide curve, solunar feeding times, sun and moon, and a table of the next two weeks. See docs/TIDES.md.
//
// initTideTable({ map, getMyPosition, gpsOn }) -> { open(near?), close() }
//
// Works offline: data/sat/tides_latest.json holds about 15 days of NOAA predictions and is saved on the device by the
// service worker; sun, moon and solunar times are worked out here (js/solunar.js). Display only: no hot spot score uses it.
import { onWest, withWest } from './west.js';
import { skyEvents, solunarPeriods, solunarStrength, tideHeight, tidesBetween, floridaZone, dayBounds } from './solunar.js';
import { moonPhase, nextMoon } from './moon.js';
import { distNM, TIDE_MAX_NM } from './conditions.js';
import { pickedInlet, shortInlet } from './inlets.js';

const PLACE_KEY = 'hotspot.tides.place.v1';
const DAYS = 15; // today and the next two weeks: as far as the saved NOAA predictions go
const HOUR = 3600e3;
const REFETCH_MS = 20 * 60 * 1000;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ft = (v) => `${(Math.round(v * 10) / 10 || 0).toFixed(1)} ft`;
const WHY = { overhead: 'Moon overhead', underfoot: 'Moon underfoot', moonrise: 'Moonrise', moonset: 'Moonset' };
const STRENGTH = {
  strong: ['Strong', 'within 2 days of a new or full moon'],
  medium: ['Medium', 'between a new or full moon and a quarter moon'],
  weak: ['Weak', 'within 2 days of a quarter moon'],
};

/** NOAA lists some stations in capitals: "KEY WEST" -> "Key West". */
export function stationName(name) {
  const n = String(name).trim();
  return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s(])[a-z]/g, (m) => m.toUpperCase()) : n;
}

/** Everything the sheet shows for one day at one station (times in ms). */
export function dayTable(data, station, now, add = 0) {
  const tz = floridaZone(station.lat, station.lon);
  const { start, end } = dayBounds(now, tz, add);
  // look past midnight both ways so periods that run over it are whole
  const sky = skyEvents(start - 2 * HOUR, end + 2 * HOUR, station.lat, station.lon);
  const inDay = (e) => e.t >= start && e.t < end;
  const around = solunarPeriods(sky).filter((p) => p.end > start && p.start < end);
  const noon = (start + end) / 2;
  const turn = ['full', 'new'].find((k) => { const t = +nextMoon(k, new Date(start)); return t >= start && t < end; });
  const moon = moonPhase(new Date(noon));
  return { tz, start, end, sky: sky.filter(inDay), around, 
    // a period that runs over midnight is listed on both days; the two-week table counts it on the day it starts
    periods: around.filter((p) => Math.min(p.end, end) - Math.max(p.start, start) >= HOUR / 3), starts: around.filter((p) => p.start >= start && p.start < end),
   
    tides: tidesBetween(data.base, station.e, start, end), moon: { ...moon, name: turn ? `${turn} moon` : moon.name }, turn: turn || null,
    strength: solunarStrength(noon) };
}

export function initTideTable({ map, getMyPosition = () => null, gpsOn = () => false }) {
  let place = (() => { try { return localStorage.getItem(PLACE_KEY) || ''; } catch { return ''; } })(); // '' = nearest
  let near = null; // open(near): the table for one place, such as a pier, whatever station is saved
  let add = 0, helpOpen = false, weeksOpen = false, data = null, loadedAt = 0, seq = 0, view = null;

  const sheet = document.createElement('section');
  sheet.id = 'tides-sheet';
  sheet.className = 'sheet views-sheet tides-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Tides and solunar');
  document.body.appendChild(sheet);

  onWest(() => { loadedAt = 0; });
  async function load() {
    if (data && Date.now() - loadedAt < REFETCH_MS) return;
    try {
      const r = await fetch('data/sat/tides_latest.json');
      if (!r.ok) throw new Error(r.status);
      const js = await withWest('tides_latest.json', await r.json());
      if (js?.stations?.length && Number.isFinite(js.base)) { data = js; loadedAt = Date.now(); }
    } catch { /* keep the copy we have; render() says so when there is none */ }
  }

  function pickStation() {
    const me = !near && gpsOn() ? getMyPosition() : null;
    const useMe = !!(me && Number.isFinite(me.lat) && Number.isFinite(me.lon));
    const port = near || useMe || place === 'map' ? null : pickedInlet(), at = near || port;
    const c = at ? { lat: at.lat, lng: at.lon } : map.getCenter(), lat = useMe ? me.lat : c.lat, lon = useMe ? me.lon : c.lng;
    const list = data.stations.map((s) => ({ s, nm: distNM(lat, lon, s.lat, s.lon) })).sort((a, b) => a.nm - b.nm);
    const saved = !near && place && list.find((x) => x.s.id === place);
    return { ...(saved || list[0]), auto: !saved, useMe, port, nearest: list[0], list };
  }

  const clock = (t, tz) => new Date(t).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
  const dayName = (t, tz, o = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(t).toLocaleDateString('en-US', { timeZone: tz, ...o });
  // Two times share one AM/PM when they can: "1:05 to 3:05 PM"
  function span(p, tz) {
    const a = clock(p.start, tz), b = clock(p.end, tz);
    return `${a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a} to ${b}`;
  }

  // ---- the tide curve, with the solunar periods behind it ----
  const W = 640, H = 210, L = 34, R = 8, T = 24, B = 24;
  function chartHTML(d, st, now) {
    const pts = [];
    for (let t = d.start; t <= d.end; t += 10 * 60e3) { const v = tideHeight(data.base, st.e, t); if (v != null) pts.push([t, v]); }
    if (pts.length < 2) return '';
    const all = pts.map((p) => p[1]);
    const lo = Math.floor(Math.min(0, ...all)), hi = Math.max(lo + 1, Math.ceil(Math.max(...all)));
    const x = (t) => L + ((t - d.start) / (d.end - d.start)) * (W - L - R), y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    view = { d, x, y, st };
    const step = hi - lo > 5 ? 2 : 1;
    let g = '';
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line class="tt-grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tt-ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    const bands = d.around.map((p) => {
      const a = Math.max(L, x(p.start)), b = Math.min(W - R, x(p.end));
      return `<rect class="tt-band tt-${p.type}" x="${a}" y="${T}" width="${Math.max(0, b - a)}" height="${H - T - B}"/>` +
        (b - a > 20 ? `<text class="tt-bandlbl" x="${(a + b) / 2}" y="${T - 7}" text-anchor="middle">${p.type === 'major' ? 'Major' : 'Minor'}</text>` : '');
    }).join('');
    const sky = (k) => d.sky.find((e) => e.kind === k)?.t;
    const night = [[d.start, sky('sunrise') ?? d.start], [sky('sunset') ?? d.end, d.end]]
      .map(([a, b]) => `<rect class="tt-night" x="${x(a)}" y="${T}" width="${Math.max(0, x(b) - x(a))}" height="${H - T - B}"/>`).join('');
    const hours = [0, 6, 12, 18, 24].map((h) => {
      const t = d.start + ((d.end - d.start) * h) / 24;
      return `<text class="tt-ax" x="${x(t)}" y="${H - 7}" text-anchor="${h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}">${['12 AM', '6 AM', 'Noon', '6 PM', '12 AM'][h / 6]}</text>`;
    }).join('');
    const nowLine = now >= d.start && now < d.end ? `<line class="tt-now" x1="${x(now)}" x2="${x(now)}" y1="${T}" y2="${H - B}"/>` : '';
    return `<figure class="tt-fig">
      <svg class="tt-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tide height through the day. The times are in the tables below.">
        ${night}${bands}${g}<path class="tt-line" d="M${pts.map(([t, v]) => `${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}"/>
        ${d.tides.map((e) => `<circle class="tt-dot" cx="${x(e.t)}" cy="${y(e.ft)}" r="5"/>`).join('')}${nowLine}${hours}
        <g class="tt-cursor" hidden><line y1="${T}" y2="${H - B}"/><circle r="6"/></g>
      </svg>
      <figcaption class="small muted"><output class="tt-read">Feet above the chart's low-tide level. Touch the curve to read it.</output>
        <span class="tt-key"><i class="tt-k-sol"></i>solunar <i class="tt-k-night"></i>night${nowLine ? ' <i class="tt-k-now"></i>now' : ''}</span></figcaption>
    </figure>`;
  }

  function readCurve(e) {
    const svg = e.target.closest?.('.tt-chart');
    if (!svg || !view) return;
    const r = svg.getBoundingClientRect(), { d, x, y, st } = view;
    const f = ((e.clientX - r.left) * (W / r.width) - L) / (W - L - R);
    const t = d.start + Math.min(1, Math.max(0, f)) * (d.end - d.start), v = tideHeight(data.base, st.e, t);
    if (v == null) return;
    const g = svg.querySelector('.tt-cursor'), up = tideHeight(data.base, st.e, t + 6e4);
    g.removeAttribute('hidden');
    g.querySelector('line').setAttribute('x1', x(t)); g.querySelector('line').setAttribute('x2', x(t));
    g.querySelector('circle').setAttribute('cx', x(t)); g.querySelector('circle').setAttribute('cy', y(v));
    const sol = d.around.find((p) => t >= p.start && t < p.end);
    sheet.querySelector('.tt-read').textContent = `${clock(t, d.tz)}: about ${ft(v)}${up == null ? '' : up > v ? ', rising' : ', falling'}${sol ? `, ${sol.type} solunar time` : ''}`;
  }

  // ---- the sheet ----
  function nowLine(st, now, tz) {
    const next = tidesBetween(data.base, st.e, now, now + 48 * HOUR), h = tideHeight(data.base, st.e, now);
    if (h == null || !next.length) return '';
    const soon = new Date(next[0].t).toLocaleDateString('en-US', { timeZone: tz }) === new Date(now).toLocaleDateString('en-US', { timeZone: tz });
    return `<p class="tt-nowline"><b>${next[0].high ? 'Rising' : 'Falling'} now</b>, about ${ft(h)}. ${next[0].high ? 'High' : 'Low'} ${ft(next[0].ft)} at ${clock(next[0].t, tz)}${soon ? '' : ' tomorrow'}.</p>`;
  }

  const noTide = () => (navigator.onLine === false ? 'No tide times saved for this day. They load when you have a signal.' : 'No NOAA tide times for this day yet. New days are added daily.');

  function dayHTML(d, st) {
    const stage = (p) => {
      const a = tideHeight(data.base, st.e, p.start), b = tideHeight(data.base, st.e, p.end);
      const turn = tidesBetween(data.base, st.e, p.start, p.end)[0];
      if (turn) return `${turn.high ? 'high' : 'low'} tide ${clock(turn.t, d.tz)}`;
      return a == null || b == null ? '' : b > a ? 'tide rising' : 'tide falling';
    };
    const t = (k) => d.sky.filter((e) => e.kind === k).map((e) => clock(e.t, d.tz))[0] || 'none today';
    const [word, why] = STRENGTH[d.strength];
    return `<div class="tt-cols">
      <section><h3>Tides</h3><help-note class="small muted">When the water rises and falls. Add the height to the depth printed on a chart. Fish often feed best while the water is moving.</help-note>${d.tides.length ? `<table class="tt-table"><thead><tr><th>Tide</th><th>Time</th><th>Height</th></tr></thead><tbody>
        ${d.tides.map((e) => `<tr class="${e.high ? 'tt-hi' : ''}"><th scope="row">${e.high ? 'High' : 'Low'}</th><td>${clock(e.t, d.tz)}</td><td>${ft(e.ft)}</td></tr>`).join('')}</tbody></table>` : `<p class="warn">${noTide()}</p>`}</section>
      <section><h3>Solunar times</h3><help-note class="small muted">When the moon's position is said to get fish feeding. An old rule of thumb, so use it to break a tie.</help-note><table class="tt-table"><thead><tr><th>Period</th><th>Time</th></tr></thead><tbody>
        ${d.periods.map((p) => `<tr class="${p.type === 'major' ? 'tt-hi' : ''}"><th scope="row">${p.type === 'major' ? 'Major' : 'Minor'}</th><td>${span(p, d.tz)}<small>${[WHY[p.why], p.sun && `at ${p.sun}`, stage(p), p.start < d.start && 'starts the night before', p.end > d.end && 'ends after midnight'].filter(Boolean).join(', ')}</small></td></tr>`).join('')}</tbody></table>
        <p class="small">Solunar strength: <b>${word}</b> (${why}).</p></section>
      </div>
      <dl class="tt-sky"><div><dt>Sunrise</dt><dd>${t('sunrise')}</dd></div><div><dt>Sunset</dt><dd>${t('sunset')}</dd></div>
        <div><dt>Moonrise</dt><dd>${t('moonrise')}</dd></div><div><dt>Moonset</dt><dd>${t('moonset')}</dd></div>
        <div><dt>Moon</dt><dd>${esc(d.moon.name[0].toUpperCase() + d.moon.name.slice(1))}, ${Math.round(d.moon.lit * 100)}% lit</dd></div></dl>`;
  }

  function weeksHTML(st, now) {
    const cell = (a) => a.map((x) => `<span>${x}</span>`).join('') || '<span class="muted">none</span>';
    const rows = [];
    for (let k = 0; k < DAYS; k++) {
      const d = dayTable(data, st, now, k);
      const tide = (high) => (d.tides.length ? cell(d.tides.filter((e) => e.high === high).map((e) => `${clock(e.t, d.tz)} <small>${ft(e.ft)}</small>`)) : '<span class="muted">not yet</span>');
      const sol = (type) => cell(d.starts.filter((p) => p.type === type).map((p) => clock(p.start, d.tz)));
      rows.push(`<tr class="${k === add ? 'is-on' : ''}"><th scope="row"><button type="button" data-day="${k}" ${k === add ? 'aria-current="date"' : ''}>${k === 0 ? 'Today' : dayName(d.start, d.tz, { weekday: 'short' })}<small>${dayName(d.start, d.tz, { month: 'short', day: 'numeric' })}</small></button></th>
        <td>${tide(true)}</td><td>${tide(false)}</td><td>${sol('major')}</td><td class="tt-minor-col">${sol('minor')}</td>
        <td class="tt-moon-col">${d.turn ? `<b>${d.turn === 'full' ? 'Full' : 'New'} moon</b>` : `${Math.round(d.moon.lit * 100)}%`}<small>${STRENGTH[d.strength][0]}</small></td></tr>`);
    }
    return `<details class="more" data-tt-weeks${weeksOpen ? ' open' : ''}><summary>Next two weeks</summary><div class="more-body"><help-note class="small muted">Tap a day to see it above. Major and minor show the start time: majors last 2 hours, minors 1.</help-note>
      <table class="tt-table tt-weeks"><thead><tr><th>Day</th><th>High</th><th>Low</th><th>Major</th><th class="tt-minor-col">Minor</th><th class="tt-moon-col">Moon</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></details>`;
  }

  const helpHTML = () => `<button type="button" class="td-fold" data-act="help" aria-expanded="${helpOpen}">${helpOpen ? '▾' : '▸'} What are these, and how do I use them?</button>
    ${helpOpen ? `<div class="tt-help">
      <h4>Tides</h4>
      <p>The sea rises and falls as the moon and sun pull on it: twice a day on the Atlantic side, only once a day on much of the Panhandle.</p>
      <p><b>On a chart:</b> printed depths are at average low tide, so the real depth is the printed depth plus the height here. A 3 ft spot has about 8 ft at a 5 ft high tide, and less than 3 ft when the height is below zero. That decides whether you clear a bar, a creek or a shallow ramp. A bridge has less room under it at high tide.</p>
      <p><b>For fishing:</b> moving water carries bait past inlets, passes, creek mouths, bridges and docks, and fish wait there for it. Many inshore anglers fish the hours when the tide is running and expect it to slow around the turn. The current can keep running well after high or low, so watch the water. Far offshore the height matters little.</p>
      <h4>Solunar times</h4>
      <p>An old hunting and fishing rule of thumb from 1926: animals are said to feed more when the moon is straight overhead or straight under your feet (<b>major</b>, 2 hours) and around moonrise and moonset (<b>minor</b>, 1 hour), most of all near a new or full moon. Other tables can differ by an hour or so because each picks its own lengths.</p>
      <p><b>Is it true? Not proven.</b> A <a href="https://link.springer.com/article/10.1007/s42452-023-05379-8" target="_blank" rel="noopener">2023 study</a> checked 7 solunar services against 361 trout trips in and around Utah and they did not predict the catch. The moon's phase does seem to matter for some ocean fish: in <a href="https://ncseagrant.ncsu.edu/hooklinescience/does-the-moon-affect-offshore-tournament-catch-rates" target="_blank" rel="noopener">145 Australian tournaments</a>, mahi and yellowfin catches were best near the first quarter, which solunar tables call weak. Use these times to break a tie between two good plans. Season, weather and moving water come first, and the hot spots don't use solunar times.</p>
    </div>` : ''}`;

  async function render() {
    const my = ++seq;
    await load();
    if (my !== seq || sheet.hidden) return;
    const head = '<button class="close-btn" data-act="close" aria-label="Close">✕</button><h2>Tides and solunar</h2>';
    if (!data) {
      sheet.innerHTML = `${head}<p class="warn">No tide times saved on this device yet. ${navigator.onLine === false ? 'They need a signal the first time, then work offline.' : 'They load with the next data update.'}</p>`;
      return;
    }
    const now = Date.now(), pick = pickStation(), st = pick.s, tz = floridaZone(st.lat, st.lon), d = dayTable(data, st, now, add);
    const near = pick.list.slice(0, 6), byName = [...data.stations].sort((a, b) => stationName(a.name).localeCompare(stationName(b.name)));
    const opt = (s, nm) => `<option value="${esc(s.id)}" ${!pick.auto && s.id === st.id ? 'selected' : ''}>${esc(stationName(s.name))}${nm == null ? '' : ` (${Math.round(nm)} nm)`}</option>`;
    const far = pick.auto && pick.nm > TIDE_MAX_NM;
    const top = sheet.scrollTop;
    view = null;
    sheet.innerHTML = `${head}
      <label class="fk-from"><span>Place</span><select data-place><option value="">Nearest to ${pick.useMe ? 'you' : pick.port || (place === 'map' && pickedInlet()) ? esc(shortInlet(pickedInlet())) : 'the map'}${place === 'map' && pickedInlet() ? '' : `: ${esc(stationName(pick.nearest.s.name))}`}</option>
        ${pickedInlet() && !pick.useMe ? `<option value="map"${place === 'map' ? ' selected' : ''}>Nearest to the map${place === 'map' ? `: ${esc(stationName(pick.nearest.s.name))}` : ''}</option>` : ''}
        <optgroup label="Close by">${near.map((x) => opt(x.s, x.nm)).join('')}</optgroup><optgroup label="All of Florida">${byName.filter((s) => !near.some((x) => x.s === s)).map((s) => opt(s)).join('')}</optgroup></select></label>
      ${far ? `<p class="small muted">The nearest tide station is ${Math.round(pick.nm)} nm away. These are the tides there, at the coast, not out here.</p>` : ''}
      ${nowLine(st, now, tz)}
      <div class="tt-day" role="group" aria-label="Day"><button type="button" class="onw-stepbtn" data-act="prev" aria-label="Day before" ${add <= 0 ? 'disabled' : ''}>‹</button>
        <b aria-live="polite">${add === 0 ? 'Today, ' : add === 1 ? 'Tomorrow, ' : ''}${dayName(d.start, d.tz)}</b>
        <button type="button" class="onw-stepbtn" data-act="next" aria-label="Next day" ${add >= DAYS - 1 ? 'disabled' : ''}>›</button></div>
      ${chartHTML(d, st, now)}
      ${dayHTML(d, st)}
      <p class="small muted">Tide times are predictions: wind can change them. Solunar times are a rule of thumb, not proven.</p>
      ${helpHTML()}
      ${weeksHTML(st, now)}
      <p class="small muted">Times are ${tz === 'America/Chicago' ? 'Central' : 'Eastern'} time. Tides: NOAA CO-OPS predictions for ${esc(stationName(st.name))} (station ${esc(st.id)}), in feet above average low tide (MLLW). Sun, moon and solunar times are worked out on this device. Fishing aid only. Not for navigation.</p>`;
    sheet.scrollTop = top;
  }

  function go(n) { add = Math.min(DAYS - 1, Math.max(0, n)); return render(); }
  sheet.addEventListener('click', (e) => {
    const day = e.target.closest('[data-day]');
    if (day) { go(+day.dataset.day).then(() => sheet.querySelector('.tt-day').scrollIntoView({ block: 'start' })); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') close();
    else if (act === 'prev') go(add - 1);
    else if (act === 'next') go(add + 1);
    else if (act === 'help') { helpOpen = !helpOpen; render(); }
  });
  sheet.addEventListener('toggle', (e) => { if ('ttWeeks' in (e.target.dataset || {})) weeksOpen = e.target.open; }, true);
  sheet.addEventListener('pointerdown', readCurve);
  sheet.addEventListener('pointermove', readCurve);
  sheet.addEventListener('change', (e) => {
    if (!e.target.matches('[data-place]')) return;
    place = e.target.value;
    try { if (place && place !== 'map') localStorage.setItem(PLACE_KEY, place); else localStorage.removeItem(PLACE_KEY); } catch { /* storage blocked: kept until the app closes */ }
    render();
  });
  map.on('moveend', () => { if (!sheet.hidden && (!place || place === 'map')) render(); });

  function open(at = null) {
    near = at;
    add = 0;
    sheet.hidden = false;
    sheet.scrollTop = 0;
    render().catch((e) => { console.warn('tides', e); sheet.innerHTML = '<button class="close-btn" data-act="close" aria-label="Close">✕</button><p class="warn">Could not build the tide table.</p>'; });
  }
  function close() { sheet.hidden = true; }
  return { open, close };
}

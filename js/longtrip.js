// Long trip (Plan > Long trip): fuel to plan for there and back, what to carry, weather, permits and entry papers for
// the Dry Tortugas, the Bahamas and other long runs. The same card shows in Trip prep's day plan when the day is a long one.
// Words, sources and grades: data/long-trip.json. Fuel: js/longtrip-engine.js. Docs: docs/LONG-TRIPS.md.
//
// initLongTrip({ map, getBoat, checkRange, onFloatPlan, onDownload }) -> { open(), close() }
//   getBoat() -> { cruiseKn, rangeOn, rangeNm }   the boat saved in the day plan (read only here)
//   checkRange(dayNm, { addNm, why }) -> { fits, needNm, usableNm } or null when the range switch is off
import { INLETS, pickedInlet } from './inlets.js';
import { distanceNM } from './geo.js';
import { moreHTML } from './more.js';
import { longTripExtra, fullTankFor, SLOW_KN, RESERVE } from './longtrip-engine.js';

const STORE = 'hotspot.longtrip.v1';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shortDate = (d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const hours = (h) => (h < 1.5 ? 'about an hour' : `about ${Math.round(h)} hours`);

let dataP = null;
export function loadLongTrip() {
  if (!dataP) dataP = fetch('data/long-trip.json').then((r) => { if (!r.ok) throw new Error(`long trip ${r.status}`); return r.json(); }).catch((e) => { dataP = null; throw e; });
  return dataP;
}

const fitsKind = (x, kind) => !x.for || x.for.includes(kind);
/** The sections for one kind of trip: { warnings, sections } with lines that don't apply left out. */
export function sectionsFor(data, kind) {
  const all = data.sections.filter((s) => fitsKind(s, kind)).map((s) => ({ ...s, lines: s.lines.filter((l) => fitsKind(l, kind)) })).filter((s) => s.lines.length);
  return { warnings: all.filter((s) => s.id === 'first').flatMap((s) => s.lines), sections: all.filter((s) => s.id !== 'first') };
}

const srcHTML = (data, ids = []) => ids.map((id) => {
  const s = data.sources[id];
  return ` <a class="lt-src" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">${esc(s.title.split(/[:,(]/)[0])}</a><span class="tp-grade" title="Source grade, A best to F">${esc(s.grade)}</span>`;
}).join(' ·');
const ACTIONS = { floatplan: 'Open the float plan', offline: 'Download this area' };

/** Fuel lines: what to plan for, whether the boat covers it, and why. */
export function fuelHTML(dayNm, extra, check, data, whyOpen = false) {
  const need = dayNm + extra.addNm;
  // Both numbers are full-tank range, so the shortfall is the difference between the two the person sees.
  const range = check && Math.round(check.usableNm / (1 - RESERVE));
  const verdict = !check ? '' : check.fits
    ? `<p class="lt-verdict lt-ok">Your boat's range covers this, with a third of the tank left.</p>`
    : `<p class="lt-verdict lt-short">Your boat's ${range} nm range is ${Math.max(1, fullTankFor(need) - range)} nm short of that. Don't make this trip on one tank.</p>`;
  return `<div class="lt-fuel">
    <p class="lt-big">Plan on a full-tank range of at least <b>${fullTankFor(need)} nm</b></p>
    ${verdict}
    <p>If you have to run home at ${SLOW_KN} knots, it takes ${hours(extra.homeHours)}. Leave enough daylight for that.</p>
    <p>This is an estimate, not a promise that the trip is safe. Wind, seas and a heavy load can use more. If you've burned a third of your fuel and you aren't there, turn back.</p>
    ${moreHTML('How we got that number', `<ul class="tp-list"><li>${Math.round(dayNm)} nm of running, there and back.</li>${extra.why.map((w) => `<li>Plus ${esc(w)}</li>`).join('')}
      <li>Plus a third of the tank left in reserve.${srcHTML(data, ['thirds'])}</li></ul>
      <p class="lt-srcs">Sources:${srcHTML(data, ['yamaha', 'cp4'])}</p>`, { open: whyOpen, cls: 'lt-why' })}
  </div>`;
}

/** Everything under the fuel lines. */
export function adviceHTML(data, kind) {
  const { sections } = sectionsFor(data, kind);
  const line = (l) => `<li>${esc(l.text)}${srcHTML(data, l.src)}${l.action ? ` <button type="button" class="tp-btn lt-act" data-lt-act="${esc(l.action)}">${ACTIONS[l.action]}</button>` : ''}</li>`;
  return `${sections.map((s) => `<details class="rp-more lt-sec" data-lt-sec="${esc(s.id)}"><summary>${esc(s.title)}</summary><ul class="tp-list">${s.lines.map(line).join('')}</ul></details>`).join('')}
    <p class="lt-checked">Pages read ${esc(shortDate(data.checked))}. Permits, fees and rules change: open the linked page before you go. <b>Fishing aid only. Not for navigation.</b></p>`;
}
export function warningsHTML(data, kind) {
  const { warnings } = sectionsFor(data, kind);
  return warnings.length ? `<div class="lt-warn">${warnings.map((l) => `<p>${esc(l.text)}${srcHTML(data, l.src)}</p>`).join('')}</div>` : '';
}

export function initLongTrip({ map, getBoat = () => null, checkRange = () => null, onFloatPlan, onDownload } = {}) {
  let st = {};
  try { st = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* first time */ }
  let data = null, err = '';
  const sheet = document.createElement('section');
  sheet.id = 'longtrip-sheet';
  sheet.className = 'sheet views-sheet longtrip-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Long trip');
  document.body.appendChild(sheet);
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch { /* storage blocked */ } };

  function trip() {
    const place = data.places.find((p) => p.id === st.place) || data.places[0];
    const starts = place.start.map((id) => INLETS.find((i) => i.id === id)).filter(Boolean);
    const from = starts.find((i) => i.id === st.from) || starts.find((i) => i.id === pickedInlet()?.id) || starts[0];
    const straight = Math.ceil(distanceNM(from, place));
    // a distance you typed belongs to that place and start only
    const typed = st.oneWay?.key === `${from.id}>${place.id}` ? st.oneWay.nm : null;
    const oneWay = Math.max(typed || straight, 1);
    const more = Math.max(0, Number(st.more) || 0);
    return { place, starts, from, straight, oneWay, more, dayNm: 2 * oneWay + more };
  }

  function resultHTML(t) {
    const extra = longTripExtra({ dayNm: t.dayNm, farthestNm: t.oneWay, points: [t.from, t.place, t.from], cruiseKn: getBoat()?.cruiseKn });
    return fuelHTML(t.dayNm, extra, checkRange(t.dayNm, extra), data, !!sheet.querySelector('.lt-why[open]'));
  }

  function render() {
    let body;
    if (err) body = `<p class="warn">${esc(err)}</p>`;
    else if (!data) body = '<p class="rp-busy">Loading…</p>';
    else {
      const t = trip();
      body = `
        <div class="rp-scope lt-places" role="group" aria-label="Where to">${data.places.map((p) => `<button type="button" data-lt-place="${esc(p.id)}" aria-pressed="${p === t.place}">${esc(p.name)}</button>`).join('')}</div>
        ${warningsHTML(data, t.place.kind)}
        <label class="tp-field"><span>Leaving from</span><select class="vw-name" data-lt="from">${t.starts.map((i) => `<option value="${esc(i.id)}"${i === t.from ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>
        <div class="tp-row lt-row">
          <label class="tp-field"><span>One way, nm</span><input class="vw-name" data-lt="oneWay" type="number" inputmode="decimal" min="1" max="500" value="${t.oneWay}"></label>
          <label class="tp-field"><span>Extra running there, nm</span><input class="vw-name" data-lt="more" type="number" inputmode="decimal" min="0" max="500" value="${t.more}"></label>
        </div>
        <p class="small muted">${t.straight} nm is a straight line that ignores shoals and land. Measure your real route on the chart and type it in.</p>
        <div class="lt-result" aria-live="polite">${resultHTML(t)}</div>
        ${adviceHTML(data, t.place.kind)}`;
    }
    sheet.innerHTML = `<button type="button" class="close-btn" data-lt-close aria-label="Close">✕</button><h2>Long trip</h2>${body}`;
  }

  async function ensure() {
    try { data = await loadLongTrip(); err = ''; } catch (e) {
      console.error(e);
      err = 'Could not load this page. Open the app once with signal so it can save it for offline use.';
    }
    render();
  }

  function act(a) {
    if (a === 'floatplan') onFloatPlan?.();
    if (a === 'offline') onDownload?.();
  }
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-lt-close]')) { close(); return; }
    const p = e.target.closest('[data-lt-place]');
    if (p) { st.place = p.dataset.ltPlace; save(); render(); return; }
    const a = e.target.closest('[data-lt-act]');
    if (a) act(a.dataset.ltAct);
  });
  // typing redraws only the answer, so the keyboard stays put
  sheet.addEventListener('input', (e) => {
    const k = e.target.dataset?.lt, v = Number(e.target.value);
    if (k !== 'oneWay' && k !== 'more') return;
    const t = trip();
    if (k === 'oneWay') st.oneWay = v > 0 ? { key: `${t.from.id}>${t.place.id}`, nm: v } : null;
    else st.more = v;
    save();
    sheet.querySelector('.lt-result').innerHTML = resultHTML(trip());
  });
  sheet.addEventListener('change', (e) => { if (e.target.dataset?.lt === 'from') { st.from = e.target.value; save(); render(); } });

  // Trip prep's day plan: fill its empty box when the day is a long one. The plan shows the range answer itself.
  document.addEventListener('dayplan', async (e) => {
    const d = e.detail || {}, extra = d.el && longTripExtra(d);
    if (!extra) return;
    try {
      const file = await loadLongTrip();
      d.el.innerHTML = `<section class="lt-card"><h3>This is a long trip</h3>${warningsHTML(file, extra.kind)}${fuelHTML(d.dayNm, extra, null, file)}${adviceHTML(file, extra.kind)}</section>`;
      d.el.onclick = (ev) => { const a = ev.target.closest('[data-lt-act]'); if (a) act(a.dataset.ltAct); };
    } catch (x) { console.warn('long trip', x); }
  });
  document.addEventListener('boatchange', () => { if (!sheet.hidden && data) render(); });

  function open() { sheet.hidden = false; render(); ensure(); }
  function close() { sheet.hidden = true; }
  return { open, close };
}

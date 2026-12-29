// Highlight a depth range (Layers > Highlight a depth range): only water between two depths lights up.
// The range follows the fish on the map (its best depth in data/hotspot-rules.json, for the region in view) or is
// one you set. Drawn on the device from our own depth tiles (js/bathy.js), so it works offline.
//
// bandFor(raw, region) -> { lo, hi, rough } or null (pure)
// stepOf(ft) -> how far one tap of + or - moves (pure)
// initDepthBand({ map, maplibregl, fish(), isOn(), beforeId() }) -> { el, render(), sync(), range }
//   fish() -> [{ id, name, band: { lo, hi, rough } }] for the fish on the map now
import { addBathyLayer } from './bathy.js';
import { rgba } from './raster.js';

const KEY = 'hotspot.depthband.v1';
export const LAYER = 'depthband';
const IN = rgba(0, 200, 83), OUT = 0; // green (the hot spots run yellow to red), same as .db-chip in css/panel.css
export const MAX_FT = 4000;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** A fish's best bottom depth where the map is: its regional band when the rules have one. */
export function bandFor(raw, region) {
  const d = raw?.depth_ft_by_region?.[region] || raw?.depth_ft;
  return Number.isFinite(d?.opt_min) && Number.isFinite(d?.opt_max) && d.opt_max > d.opt_min ? { lo: d.opt_min, hi: d.opt_max, rough: raw.depth_confidence === 'low' } : null;
}
export const stepOf = (ft) => (ft < 30 ? 5 : ft < 200 ? 10 : ft < 600 ? 50 : 100);
/** Keep a range usable: whole feet, 0 to MAX_FT, at least 5 ft apart. moved: the end the user changed. */
export function tidy(lo, hi, moved = 'hi') {
  const n = (v) => Math.round(Math.max(0, Math.min(MAX_FT, Number(v) || 0)));
  lo = n(lo); hi = n(hi);
  if (hi - lo < 5) { if (moved === 'lo') { lo = Math.min(lo, MAX_FT - 5); hi = lo + 5; } else { hi = Math.max(hi, 5); lo = hi - 5; } }
  return { lo, hi };
}

export function initDepthBand({ map, maplibregl, fish, isOn, beforeId }) {
  let st = { fish: '', lo: 100, hi: 200, own: false };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) st = { fish: String(s.fish || ''), own: !!s.own, ...tidy(s.lo, s.hi) }; } catch { /* first use */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage blocked */ } };
  let layer = null, drawn = '';

  const el = document.createElement('div');
  el.className = 'db-box';

  /** The fish whose depth is showing: the one you tapped while it is still on the map, else the first one. */
  function follow() {
    if (st.own) return null;
    const list = fish().filter((f) => f.band);
    return list.find((f) => f.id === st.fish) || list[0] || null;
  }

  function render() {
    if (map.getLayer(LAYER)) return;
    layer = addBathyLayer(maplibregl, map, LAYER, (ft) => (ft >= st.lo && ft <= st.hi ? IN : OUT), beforeId());
    drawn = `${st.lo}-${st.hi}`;
  }

  function redraw() {
    const k = `${st.lo}-${st.hi}`;
    if (layer && k !== drawn) { drawn = k; layer.redraw(k); }
  }

  /** Follow the fish and the region, then bring the controls and the map up to date. */
  function sync() {
    const f = follow();
    if (f && (f.band.lo !== st.lo || f.band.hi !== st.hi)) { st.lo = f.band.lo; st.hi = f.band.hi; save(); }
    el.hidden = !isOn();
    redraw();
    if (!el.hidden && !el.contains(document.activeElement?.closest?.('input'))) draw(f);
  }

  // The + and - rows stay put (a rebuilt button would lose the tap that also closes the keyboard); only the top part is redrawn.
  const end = (id, label) => `<div class="db-end"><span id="db-${id}-l">${label}</span>
      <button type="button" class="db-step" data-end="${id}" data-dir="-1" aria-label="${label}: shallower">−</button>
      <input type="number" inputmode="numeric" min="0" max="${MAX_FT}" data-end="${id}" aria-labelledby="db-${id}-l">
      <button type="button" class="db-step" data-end="${id}" data-dir="1" aria-label="${label}: deeper">+</button></div>`;
  el.innerHTML = `<div class="db-top"></div>${end('lo', 'From')}${end('hi', 'To')}
    <p class="small muted">Depths at low tide, averaged over about 200 yards. Not for navigation.</p>`;
  const top = el.querySelector('.db-top');

  function draw(f = follow()) {
    const list = fish().filter((x) => x.band).slice(0, 4);
    top.innerHTML = `<p class="db-now" aria-live="polite"><span class="db-chip" aria-hidden="true"></span><b>${st.lo.toLocaleString()} to ${st.hi.toLocaleString()} ft</b>${f ? ` · best depth for ${esc(f.name)}${f.band.rough ? ' (rough estimate)' : ''}` : ''}</p>
      ${list.length ? `<div class="db-fish" role="group" aria-label="Use a fish's depth">${list.map((x) => `<button type="button" class="rp-fish${f?.id === x.id ? ' on' : ''}" data-fish="${esc(x.id)}" aria-pressed="${f?.id === x.id}">${esc(x.name)}</button>`).join('')}</div>`
        : '<p class="small muted">Turn on a fish and this uses its best depth.</p>'}`;
    for (const x of el.querySelectorAll('input')) x.value = st[x.dataset.end];
  }

  function set(id, v) {
    // moved past the other end: keep the width of the range
    const span = st.hi - st.lo, n = Number(v) || 0;
    const next = id === 'lo' ? { lo: n, hi: n < st.hi ? st.hi : n + span } : { hi: n, lo: n > st.lo ? st.lo : n - span };
    st = { ...st, own: true, ...tidy(next.lo, next.hi, id) };
    save(); draw(); redraw();
  }
  el.addEventListener('click', (e) => {
    const s = e.target.closest('.db-step'), f = e.target.closest('[data-fish]');
    if (s) {
      const now = st[s.dataset.end], up = s.dataset.dir === '1', step = stepOf(up ? now : now - 1);
      set(s.dataset.end, up ? (Math.floor(now / step) + 1) * step : (Math.ceil(now / step) - 1) * step);
    } else if (f) { st = { ...st, own: false, fish: f.dataset.fish }; save(); sync(); }
  });
  // the panel's own switch handler listens for change on the whole row
  el.addEventListener('change', (e) => { if (e.target.dataset.end) { e.stopPropagation(); set(e.target.dataset.end, e.target.value); } });

  map.on('moveend', () => { if (isOn()) sync(); });
  return { el, render, sync, get range() { return { lo: st.lo, hi: st.hi }; } };
}

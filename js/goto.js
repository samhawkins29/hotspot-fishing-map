// Go To: a big bar across the top with distance (nm), bearing (°T), ETA at your speed, how far you are off
// the line from where you started (cross-track), and an alarm when you get within 0.1 nm.
// Works offline (GPS and math only). Keeps the screen on while it runs, turns GPS on if it was off and
// turns it back off when you stop. Fishing aid only. Not for navigation.
//
// const go = initGoTo(ctx);  go.start({ lon, lat, name }, { kind: 'mob' | 'spot' }); go.stop(); go.active
// ctx: { map, getMyPosition, getMotion() -> { kn, hdg }, onFix(fn) -> off, holdGPS(tag), releaseGPS(tag),
//        holdWake(tag), releaseWake(tag), onStop?(target) }
import { isReady, whenReady } from './map-ready.js';
import { distanceNM, bearingDeg } from './geo.js';
import { beep } from './beep.js';

export const ARRIVE_NM = 0.1;
export const GPS_OLD_MS = 20000; // no new position for this long: say so, the numbers on the bar are old
const R_NM = 3440.065;
const KEY = 'hotspot.goto.v1';
const SRC = 'goto';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const brg3 = (b) => `${String(Math.round(((b % 360) + 360) % 360) % 360).padStart(3, '0')}°T`;

/**
 * Distance, bearing and cross-track error from pos to target, on the line start -> target.
 * xteNm > 0: you are right of the line (steer left); < 0: left of it (steer right).
 */
export function navTo(pos, target, start = null) {
  const nm = distanceNM(pos, target);
  const brg = bearingDeg(pos, target);
  let xteNm = null;
  if (start && distanceNM(start, target) > 0.01) {
    const d13 = distanceNM(start, pos) / R_NM;
    const t13 = (bearingDeg(start, pos) * Math.PI) / 180, t12 = (bearingDeg(start, target) * Math.PI) / 180;
    xteNm = Math.asin(Math.sin(d13) * Math.sin(t13 - t12)) * R_NM;
  }
  return { nm, brg, xteNm };
}

/** Minutes to go at kn knots, or null when stopped or drifting. */
export function etaMin(nm, kn) {
  return kn != null && kn >= 0.5 ? (nm / kn) * 60 : null;
}
export function fmtEta(min) {
  if (min == null) return '--';
  if (min < 1) return '<1 min';
  if (min < 90) return `${Math.round(min)} min`;
  return `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`;
}
export function fmtXte(x) {
  if (x == null) return '--';
  const a = Math.abs(x);
  const v = a < 0.1 ? `${Math.round(a * 6076)} ft` : `${a.toFixed(2)} nm`;
  return a < 0.005 ? 'on line' : `${v} ${x > 0 ? 'R' : 'L'}`;
}

export function initGoTo(ctx) {
  const { map } = ctx;
  let target = null, startPos = null, kind = 'spot', arrived = false, armed = false, off = null, watchdog = null, lost = false, seenAt = 0;
  const bar = document.createElement('section');
  bar.id = 'goto-bar';
  bar.className = 'onw-bar';
  bar.hidden = true;
  bar.setAttribute('aria-live', 'polite');
  document.body.appendChild(bar);
  // sheets and panels open below the bar, so neither hides the other (css/onwater.css, --goto-b)
  let lastB = 0;
  const place = () => {
    const b = bar.hidden ? 0 : Math.round(bar.getBoundingClientRect().bottom);
    document.body.classList.toggle('goto-on', b > 0);
    if (b === lastB) return;
    lastB = b;
    document.documentElement.style.setProperty('--goto-b', `${b}px`);
    document.dispatchEvent(new CustomEvent('mobquick')); // js/cards.js: the lists make room for the bar
  };
  const later = () => requestAnimationFrame(place);
  const ro = new ResizeObserver(later);
  ro.observe(bar); // fires when it shows, hides, grows or wraps
  const box = document.getElementById('top-right');
  if (box) ro.observe(box); // upright, the bar sits under the position box and moves when that grows
  window.addEventListener('resize', later);

  function ensureLayers() {
    if (!map.getSource(SRC)) map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    if (!map.getLayer('goto-line')) {
      // fixed hues like the other on-the-water marks (same meaning in every theme)
      map.addLayer({ id: 'goto-line-casing', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7 } });
      map.addLayer({ id: 'goto-line', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round' }, paint: { 'line-color': ['case', ['==', ['get', 'kind'], 'mob'], '#d50000', '#6a1b9a'], 'line-width': 3.5, 'line-dasharray': [2, 1.4] } });
      map.addLayer({ id: 'goto-pt', type: 'circle', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 11, 'circle-color': ['case', ['==', ['get', 'kind'], 'mob'], '#d50000', '#6a1b9a'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 4 } });
    }
  }
  function draw(pos) {
    if (!isReady(map)) { whenReady(map, () => draw(pos)); return; }
    ensureLayers();
    const f = [];
    if (target) {
      f.push({ type: 'Feature', properties: { kind }, geometry: { type: 'Point', coordinates: [target.lon, target.lat] } });
      if (pos) f.push({ type: 'Feature', properties: { kind }, geometry: { type: 'LineString', coordinates: [[pos.lon, pos.lat], [target.lon, target.lat]] } });
    }
    map.getSource(SRC).setData({ type: 'FeatureCollection', features: f });
  }

  /** How old the position is, in ms, once it is too old to steer by (else 0). */
  const gpsAge = () => { const me = ctx.getMyPosition(), age = me?.t ? Date.now() - Math.max(me.t, seenAt) : 0; return age > GPS_OLD_MS ? age : 0; };
  // Nothing calls render when GPS goes quiet (tablet asleep, antenna covered, GPS off), so look every few seconds.
  // Some devices send nothing while they sit still: ask once, and the same place again means GPS is fine.
  function askGps() {
    navigator.geolocation?.getCurrentPosition((p) => {
      const me = ctx.getMyPosition();
      if (me && distanceNM(me, { lon: p.coords.longitude, lat: p.coords.latitude }) < 0.02) seenAt = Date.now(); // maximumAge: the answer is from the last seconds
    }, () => { /* no answer: checkGps says so */ }, { enableHighAccuracy: true, timeout: 5000, maximumAge: 2000 });
  }
  function checkGps() {
    const me = ctx.getMyPosition();
    if (me?.t && Date.now() - Math.max(me.t, seenAt) > GPS_OLD_MS / 2) askGps();
    const old = gpsAge() > 0;
    if (old && !lost) beep({ n: 2 });
    if (old || lost) { lost = old; render(); }
  }

  function render() {
    if (!target) { bar.hidden = true; return; }
    const pos = ctx.getMyPosition(), age = pos ? gpsAge() : 0;
    lost = age > 0;
    const mob = kind === 'mob';
    bar.classList.toggle('is-mob', mob);
    let cells;
    if (!pos) {
      cells = '<div class="onw-wait">Waiting for GPS…</div>';
    } else {
      if (!startPos) startPos = { lon: pos.lon, lat: pos.lat };
      const n = navTo(pos, target, mob ? null : startPos); // man overboard: straight back, no line to hold
      const kn = ctx.getMotion?.()?.kn ?? null;
      const cell = (k, v) => `<div class="onw-cell"><span>${k}</span><b>${v}</b></div>`;
      cells = cell('Distance', n.nm < 10 ? `${n.nm.toFixed(2)} nm` : `${n.nm.toFixed(1)} nm`) + cell('Bearing', brg3(n.brg)) +
        cell('ETA', fmtEta(etaMin(n.nm, kn))) + cell('Off line', fmtXte(n.xteNm));
      // the alarm arms once you are a little way off (a man overboard mark starts right under you)
      if (n.nm > ARRIVE_NM * 2) armed = true;
      if (armed && n.nm <= ARRIVE_NM && !arrived) { arrived = true; armed = false; beep({ n: mob ? 6 : 3 }); }
      else if (arrived && n.nm > ARRIVE_NM * 3) arrived = false; // left again: alarm again on the way back
    }
    bar.classList.toggle('is-lost', lost);
    bar.classList.toggle('is-arrived', arrived);
    bar.innerHTML = `<div class="onw-bar-head"><span class="onw-to">${mob ? '🆘 Man overboard spot' : `➜ ${esc(target.name || 'Spot')}`}</span>` +
      `<button type="button" class="onw-stop" data-act="stop">Stop</button></div>` +
      (lost ? `<p class="onw-lost" role="alert">No GPS for ${age < 90000 ? `${Math.round(age / 1000)} seconds` : `${Math.round(age / 60000)} minutes`}. These numbers are old: don't steer by them.</p>` : '') +
      `<div class="onw-cells">${cells}</div>` +
      (arrived && !lost ? `<p class="onw-arrived">${mob ? 'You are at the man overboard spot. Look around you.' : 'Arrived: within 0.1 nm.'}</p>` : '') +
      '<p class="onw-foot">Fishing aid only. Not for navigation.</p>';
    draw(pos);
  }
  bar.addEventListener('click', (e) => {
    if (!e.target.closest('[data-act="stop"]')) return;
    if (kind === 'mob' && !confirm('Stop steering back to the man overboard spot? The mark comes off the map.')) return;
    stop();
  });

  function save() { try { if (target) localStorage.setItem(KEY, JSON.stringify({ target, kind, startPos })); else localStorage.removeItem(KEY); } catch { /* storage blocked */ } }

  function start(t, opts = {}) {
    if (!t || !Number.isFinite(t.lon) || !Number.isFinite(t.lat)) return;
    const newKind = opts.kind || 'spot';
    // A man overboard steer-back is never replaced by one stray tap on another card's "Go to".
    if (target && kind === 'mob' && newKind !== 'mob' && !opts.restore &&
        !confirm('Man overboard steer-back is running. Stop it and go to this spot instead?')) return false;
    const was = !!target;
    // the old target is being replaced: let its owner clean up (e.g. take the man overboard mark off)
    if (was && !opts.restore && !(kind === 'mob' && newKind === 'mob')) { const oldT = target, oldK = kind; setTimeout(() => ctx.onStop?.(oldT, oldK), 0); }
    target = { lon: t.lon, lat: t.lat, name: t.name || '' };
    kind = newKind;
    arrived = false; armed = false;
    const me = ctx.getMyPosition();
    startPos = opts.startPos || (me ? { lon: me.lon, lat: me.lat } : null);
    if (!was) {
      ctx.holdGPS('goto');
      ctx.holdWake('goto');
      off = ctx.onFix(render);
      watchdog = setInterval(checkGps, 5000);
    }
    save();
    document.dispatchEvent(new CustomEvent('gotostart')); // js/cards.js folds Top spots
    bar.hidden = false;
    render();
    if (!opts.restore && kind !== 'mob') requestAnimationFrame(() => requestAnimationFrame(showWay)); // once the bar has its place
    return true;
  }
  /** Where you are and where you are going, both on the map, clear of the bars. While Follow me is on, the map stays with the boat. */
  function showWay() {
    if (!target || ctx.following?.()) return;
    const cs = getComputedStyle(document.documentElement), px = (v) => parseFloat(cs.getPropertyValue(v)) || 0, me = ctx.getMyPosition(), barB = bar.getBoundingClientRect().bottom; // measured here: --goto-b can be a moment behind
    const wide = window.innerWidth >= 700, padding = { top: Math.max(px('--top-h'), barB) + 30, bottom: px('--bottom-h') + px('--dock-h') + 40, left: px('--rail-w') + 30, right: wide ? 130 : 100 };
    if (padding.top + padding.bottom > window.innerHeight - 60) { padding.top = barB + 10; padding.bottom = 10; } // a phone on its side
    const at = [target.lon, target.lat];
    if (!me) { map.easeTo({ center: at, offset: [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2], duration: 600 }); return; }
    map.fitBounds([[Math.min(at[0], me.lon), Math.min(at[1], me.lat)], [Math.max(at[0], me.lon), Math.max(at[1], me.lat)]], { padding, maxZoom: Math.max(map.getZoom(), 12), duration: 800 });
  }
  function stop() {
    if (!target) return;
    const t = target, k = kind;
    target = null; startPos = null; arrived = false;
    off?.(); off = null;
    clearInterval(watchdog); watchdog = null; lost = false;
    ctx.releaseGPS('goto');
    ctx.releaseWake('goto');
    save();
    bar.hidden = true;
    draw(null);
    ctx.onStop?.(t, k);
  }

  // came back after a reload in the middle of a Go To: carry on
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s?.target) setTimeout(() => start(s.target, { kind: s.kind, startPos: s.startPos, restore: true }), 0);
  } catch { /* nothing saved */ }

  return { start, stop, get active() { return !!target; }, get kind() { return kind; }, get target() { return target; } };
}

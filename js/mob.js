// Man overboard and anchor drift alarm (Tools). GPS and math only: both work offline.
//
// Man overboard: one tap saves where you are and the time (kept on this device), drops a red mark and starts
// Go To back to it. Anchor alarm: "Set anchor here" with a swing radius (150 ft unless you change it); if GPS
// puts you outside it, the app beeps, buzzes and shows a red banner. Web apps lose GPS when the screen
// sleeps, so the screen is kept on while the alarm runs.
//
// initMOB(ctx, goTo) -> { mob(), anchorToggle(), anchorOn }
// ctx: same as js/goto.js (map, getMyPosition, onFix, holdGPS/releaseGPS, holdWake/releaseWake) plus
//      gpsOn(), getFreshPosition(ms, { gpsWasOn }) -> Promise<{lon, lat, acc} | null>, closeAll()
import { isReady, whenReady } from './map-ready.js';
import { distanceNM, circlePolygon, formatLatLon } from './geo.js';
import { beep } from './beep.js';
import { iconSVG } from './icons.js';

export const FT_PER_NM = 6076.12;
export const ANCHOR_DEFAULT_FT = 150;
export const ANCHOR_MIN_FT = 50, ANCHOR_MAX_FT = 1000;
const MOB_KEY = 'hotspot.mob.v1';
const ANCHOR_KEY = 'hotspot.anchor.v1';
const ANCHOR_R_KEY = 'hotspot.anchor.radius';
const SRC = 'onw-marks';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const timeStr = (t) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/**
 * One anchor check. Two fixes in a row outside the circle sound the alarm (one jumpy fix doesn't).
 * state: { outCount } (mutated). -> { ft, outside, alarm }
 */
export function anchorCheck(anchor, pos, radiusFt, state = { outCount: 0 }) {
  const ft = distanceNM(anchor, pos) * FT_PER_NM;
  const outside = ft > radiusFt;
  state.outCount = outside ? (state.outCount || 0) + 1 : 0;
  return { ft, outside, alarm: state.outCount >= 2 };
}

export function initMOB(ctx, goTo) {
  const { map } = ctx;
  let anchor = null;           // { lon, lat, t, r }
  let anchorOff = null, alarmTimer = null, silenced = false;
  const aState = { outCount: 0 };
  let radius = Number(localStorage.getItem(ANCHOR_R_KEY)) || ANCHOR_DEFAULT_FT;

  const banner = document.createElement('div');
  banner.id = 'anchor-banner';
  banner.className = 'onw-alarm';
  banner.hidden = true;
  banner.setAttribute('role', 'alert');
  document.body.appendChild(banner);

  const sheet = document.createElement('section');
  sheet.id = 'anchor-sheet';
  sheet.className = 'sheet onw-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Anchor alarm');
  document.body.appendChild(sheet);

  // ---- marks on the map (MOB spot, anchor circle) ----
  let mobMark = null;
  function ensureLayers() {
    if (!map.getSource(SRC)) map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    if (!map.getLayer('onw-anchor-fill')) {
      map.addLayer({ id: 'onw-anchor-fill', type: 'fill', source: SRC, filter: ['==', ['get', 'k'], 'circle'], paint: { 'fill-color': '#1565c0', 'fill-opacity': 0.12 } });
      map.addLayer({ id: 'onw-anchor-line', type: 'line', source: SRC, filter: ['==', ['get', 'k'], 'circle'], paint: { 'line-color': '#1565c0', 'line-width': 3, 'line-dasharray': [2, 1] } });
      map.addLayer({ id: 'onw-mark-pt', type: 'circle', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': ['case', ['==', ['get', 'k'], 'mob'], 13, 8], 'circle-color': ['case', ['==', ['get', 'k'], 'mob'], '#d50000', '#1565c0'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 4 } });
    }
  }
  function drawMarks() {
    if (!isReady(map)) { whenReady(map, drawMarks); return; }
    ensureLayers();
    const f = [];
    if (mobMark) f.push({ type: 'Feature', properties: { k: 'mob' }, geometry: { type: 'Point', coordinates: [mobMark.lon, mobMark.lat] } });
    if (anchor) {
      f.push({ type: 'Feature', properties: { k: 'circle' }, geometry: circlePolygon(anchor.lon, anchor.lat, anchor.r * 0.3048, 64) });
      f.push({ type: 'Feature', properties: { k: 'anchor' }, geometry: { type: 'Point', coordinates: [anchor.lon, anchor.lat] } });
    }
    map.getSource(SRC).setData({ type: 'FeatureCollection', features: f });
  }

  // ---- man overboard ----
  function saveMob(m) {
    try {
      const list = JSON.parse(localStorage.getItem(MOB_KEY) || '[]');
      list.unshift(m);
      localStorage.setItem(MOB_KEY, JSON.stringify(list.slice(0, 20)));
    } catch { /* storage blocked: the mark still shows */ }
  }
  function toast(html, cls = '') {
    banner.className = `onw-alarm ${cls}`;
    banner.innerHTML = html;
    banner.hidden = false;
  }
  // Red button on the map while GPS is on: one tap instead of Tools > Man overboard
  const quick = document.createElement('button');
  quick.type = 'button';
  quick.id = 'mob-quick';
  quick.hidden = true;
  quick.innerHTML = `${iconSVG('ring')}<span>Man overboard</span>`;
  quick.addEventListener('click', () => mob());
  document.body.appendChild(quick);
  const syncQuick = () => { quick.hidden = !ctx.gpsOn?.() || document.body.classList.contains('mob-on'); };

  async function mob() {
    ctx.closeAll?.();
    document.body.classList.add('mob-on'); // Top spots, route and the rest step aside (css/screens.css)
    syncQuick();
    beep({ n: 2, hz: 1320 });
    const gpsWasOn = !!ctx.gpsOn?.();
    ctx.holdGPS('mob');
    toast('<b>🆘 Man overboard</b><span>Getting your position…</span>', 'is-mob');
    const p = await ctx.getFreshPosition(10000, { gpsWasOn });
    if (!p) {
      ctx.releaseGPS('mob');
      ctx.closeAll?.();
      toast('<b>🆘 No GPS fix</b><span class="mob-do">Throw a flotation device. Keep eyes on the person. Call MAYDAY on VHF 16 if needed.</span><span>Could not get your position, so note the time.</span><button type="button" data-act="hide">OK</button>', 'is-mob');
      return;
    }
    const m = { lon: p.lon, lat: p.lat, t: Date.now(), acc: p.acc ?? null };
    ctx.closeAll?.(); // a card that was still loading may have opened meanwhile
    saveMob(m);
    mobMark = m;
    drawMarks();
    goTo.start({ lon: m.lon, lat: m.lat, name: 'Man overboard' }, { kind: 'mob' });
    document.body.classList.add('mob-on'); syncQuick(); // starting Go To ends an earlier one, which cleared this
    ctx.releaseGPS('mob'); // Go To holds GPS from here
    toast(`<b>🆘 Marked ${esc(timeStr(m.t))}</b><span class="mob-do">Throw a flotation device. Keep eyes on the person. Steer back on the bar at the top. Call MAYDAY on VHF 16 if needed.</span><span class="mob-at">${esc(formatLatLon(m.lat, m.lon))}</span><button type="button" data-act="hide">OK</button>`, 'is-mob');
    // the mark sits in the middle of the map that is still in sight, between the bar and the banner
    const barB = document.getElementById('goto-bar')?.getBoundingClientRect().bottom || 0;
    const midY = (barB + banner.getBoundingClientRect().top) / 2 - window.innerHeight / 2;
    map.easeTo({ center: [m.lon, m.lat], zoom: Math.max(map.getZoom(), 14), offset: [0, Math.round(midY)], duration: 600 });
  }
  function mobStopped() { mobMark = null; document.body.classList.remove('mob-on'); syncQuick(); drawMarks(); if (banner.classList.contains('is-mob')) banner.hidden = true; }

  // ---- anchor alarm ----
  function renderSheet() {
    const me = ctx.getMyPosition();
    sheet.innerHTML = `<button class="close-btn" data-act="close" aria-label="Close">✕</button>
      <h2>⚓ Anchor alarm</h2>
      ${anchor ? `<p class="onw-big">Watching: ${anchor.r} ft around the spot you set at ${esc(timeStr(anchor.t))}.</p>
        <p id="anchor-now" class="onw-now">${anchorNowText()}</p>
        <button type="button" class="wide-btn onw-danger-btn" data-act="anchor-stop">Stop the anchor alarm</button>`
      : `<p>Drop the hook, let the boat settle back on the line, then set it here. If GPS says you've moved outside the circle, the app beeps, buzzes and shows a red banner.</p>
        <div class="onw-step" role="group" aria-label="Alarm radius">
          <button type="button" class="onw-stepbtn" data-act="r-" aria-label="Smaller circle">−</button>
          <output id="anchor-r">${radius} ft</output>
          <button type="button" class="onw-stepbtn" data-act="r+" aria-label="Bigger circle">+</button>
        </div>
        <p class="small muted">Radius: about twice your anchor line out. You set the spot where the boat sits, and the boat can swing all the way round to the other side of the anchor. GPS wanders 15 to 30 ft, so don't go much under 100 ft.</p>
        <button type="button" class="wide-btn onw-go-btn" data-act="anchor-set" ${me ? '' : 'disabled'}>⚓ Set anchor here</button>
        ${me ? '' : '<p class="small">Waiting for GPS… (GPS turns on when you open this.)</p>'}`}
      <p class="warn">Keep the screen on and the app open: a web app loses GPS when the screen sleeps or you switch apps. The screen stays on while the alarm runs. Plug in the tablet; this uses battery.</p>
      <p class="small muted">Fishing aid only. Not for navigation. Don't rely on it alone overnight.</p>`;
  }
  function anchorNowText() {
    const me = ctx.getMyPosition();
    if (!anchor || !me) return 'Waiting for GPS…';
    const ft = distanceNM(anchor, me) * FT_PER_NM;
    return `${Math.round(ft)} ft from the anchor spot${me.acc ? ` (GPS ±${Math.round(me.acc * 3.28)} ft)` : ''}.`;
  }
  // GPS-lost watchdog: a web app gets no fixes when the screen sleeps or GPS drops, so say so instead of staying quiet
  const GPS_LOST_MS = 60000;
  let lastAnchorFix = 0, gpsLostWarned = 0, watchdog = null, silencedFt = 0;
  function checkGpsLost() {
    if (!anchor) return;
    const now = Date.now();
    if (now - lastAnchorFix > GPS_LOST_MS && now - gpsLostWarned > GPS_LOST_MS) {
      gpsLostWarned = now;
      toast(`<b>⚓ No GPS for ${Math.round((now - lastAnchorFix) / 60000) || 1} min</b><span>The anchor alarm can't tell if you're dragging. Keep the screen on and the app open.</span>` +
        `<button type="button" data-act="hide">OK</button><button type="button" data-act="anchor-stop">Stop alarm</button>`, 'is-anchor');
      beep({ n: 2 });
    }
  }
  function onAnchorFix() {
    const me = ctx.getMyPosition();
    if (!anchor || !me) return;
    lastAnchorFix = Date.now(); gpsLostWarned = 0;
    const r = anchorCheck(anchor, me, anchor.r, aState);
    // silenced, but the boat has dragged another full radius: alarm again
    if (silenced && r.alarm && r.ft > silencedFt + anchor.r) silenced = false;
    const now = sheet.querySelector('#anchor-now');
    if (now) now.textContent = anchorNowText();
    if (r.alarm) {
      toast(`<b>⚓ ANCHOR DRAGGING</b><span>${Math.round(r.ft)} ft from the anchor spot (alarm at ${anchor.r} ft).</span>` +
        `<button type="button" data-act="silence">${silenced ? 'Silenced' : 'Silence'}</button><button type="button" data-act="anchor-stop">Stop alarm</button>`, 'is-anchor');
      if (!alarmTimer && !silenced) { beep({ n: 4 }); alarmTimer = setInterval(() => { if (!silenced) beep({ n: 4 }); }, 2500); }
    } else if (!r.outside) {
      // back inside: quiet again, and the next drag alarms again
      clearInterval(alarmTimer); alarmTimer = null; silenced = false;
      if (banner.classList.contains('is-anchor')) banner.hidden = true;
    }
  }
  function setAnchor(at, r = radius, t = Date.now()) {
    anchor = { lon: at.lon, lat: at.lat, t, r };
    aState.outCount = 0;
    try { localStorage.setItem(ANCHOR_KEY, JSON.stringify(anchor)); } catch { /* storage blocked */ }
    if (!anchorOff) anchorOff = ctx.onFix(onAnchorFix);
    lastAnchorFix = Date.now(); gpsLostWarned = 0;
    if (!watchdog) watchdog = setInterval(checkGpsLost, 15000);
    ctx.holdWake('anchor');
    drawMarks();
    sync();
  }
  function stopAnchor() {
    anchor = null;
    try { localStorage.removeItem(ANCHOR_KEY); } catch { /* ignore */ }
    anchorOff?.(); anchorOff = null;
    clearInterval(watchdog); watchdog = null;
    clearInterval(alarmTimer); alarmTimer = null; silenced = false;
    if (banner.classList.contains('is-anchor')) banner.hidden = true;
    ctx.releaseGPS('anchor');
    ctx.releaseWake('anchor');
    drawMarks();
    sync();
  }
  let sheetFixOff = null;
  function openAnchor() {
    ctx.closeAll?.();
    ctx.holdGPS('anchor'); // GPS on while the sheet is open or the alarm runs
    renderSheet();
    sheet.hidden = false;
    if (!sheetFixOff) sheetFixOff = ctx.onFix(() => { if (!sheet.hidden && !anchor && sheet.querySelector('[data-act="anchor-set"]')?.disabled) renderSheet(); });
  }
  function closeSheet() {
    sheet.hidden = true;
    sheetFixOff?.(); sheetFixOff = null;
    if (!anchor) ctx.releaseGPS('anchor');
  }
  function sync() {
    const b = document.getElementById('tm-anchor');
    b?.setAttribute('aria-pressed', String(!!anchor));
    if (!sheet.hidden) renderSheet();
    ctx.onChange?.();
  }
  sheet.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') closeSheet();
    else if (act === 'r-' || act === 'r+') {
      radius = Math.min(ANCHOR_MAX_FT, Math.max(ANCHOR_MIN_FT, radius + (act === 'r+' ? 25 : -25)));
      try { localStorage.setItem(ANCHOR_R_KEY, String(radius)); } catch { /* ignore */ }
      sheet.querySelector('#anchor-r').textContent = `${radius} ft`;
    } else if (act === 'anchor-set') {
      const me = ctx.getMyPosition();
      if (me) setAnchor(me);
    } else if (act === 'anchor-stop') stopAnchor();
  });
  banner.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'hide') { banner.hidden = true; if (!mobMark) { document.body.classList.remove('mob-on'); syncQuick(); } }
    else if (act === 'silence') { silenced = true; const me = ctx.getMyPosition(); silencedFt = anchor && me ? distanceNM(anchor, me) * FT_PER_NM : 0; clearInterval(alarmTimer); alarmTimer = null; const b = e.target.closest('button'); b.textContent = 'Silenced'; }
    else if (act === 'anchor-stop') stopAnchor();
  });

  // anchor set before a reload: keep watching
  try {
    const a = JSON.parse(localStorage.getItem(ANCHOR_KEY) || 'null');
    if (a && Number.isFinite(a.lon)) { ctx.holdGPS('anchor'); setAnchor(a, a.r || radius, a.t); }
  } catch { /* nothing saved */ }

  document.addEventListener('gpschange', syncQuick);
  syncQuick();

  return {
    mob,
    mobStopped,
    openAnchor,
    stopAnchor,
    close: closeSheet,
    get anchorOn() { return !!anchor; },
  };
}

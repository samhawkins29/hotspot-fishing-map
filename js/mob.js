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
import { beep, soundBlocked } from './beep.js';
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
  let mobMarks = [];           // running man overboard marks, the one you steer to first
  let marking = false;         // waiting for the first position
  const mobOn = () => document.body.classList.contains('mob-on');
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
    for (const m of mobMarks) f.push({ type: 'Feature', properties: { k: 'mob' }, geometry: { type: 'Point', coordinates: [m.lon, m.lat] } });
    if (anchor) {
      f.push({ type: 'Feature', properties: { k: 'circle' }, geometry: circlePolygon(anchor.lon, anchor.lat, anchor.r * 0.3048, 64) });
      f.push({ type: 'Feature', properties: { k: 'anchor' }, geometry: { type: 'Point', coordinates: [anchor.lon, anchor.lat] } });
    }
    map.getSource(SRC).setData({ type: 'FeatureCollection', features: f });
  }

  // ---- man overboard ----
  // Every mark is kept on this device (newest first, 20). `on`: still running, so a reload brings it back.
  const readMobs = () => { try { const l = JSON.parse(localStorage.getItem(MOB_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
  function writeMobs(list) { try { localStorage.setItem(MOB_KEY, JSON.stringify(list.slice(0, 20))); } catch { /* storage blocked: the mark still shows */ } }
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
  // For the browser a tap only counts when the button is still under the finger at the end and the finger held still. A sheet that opens or
  // the Go To bar can move the button in the middle of a press, and a hand on a boat shakes. So it starts when the finger (or mouse, or
  // pen) lifts near where it came down, or near where the button is now. Slide well away before lifting to call it off.
  const NEAR = 24;
  const presses = new Map();   // finger -> where the button was. More than one: a palm may rest on it while a finger taps
  let clickBox = null;         // the same for a mouse or pen
  const within = (x, y, b) => !!b?.width && x >= b.left - NEAR && x <= b.right + NEAR && y >= b.top - NEAR && y <= b.bottom + NEAR;
  const onIt = (x, y, was) => within(x, y, was) || within(x, y, quick.getBoundingClientRect());
  /** A frightened hand taps twice: for a moment the second tap hits nothing, not the map or Stop under it. */
  function shield() {
    const d = document.createElement('div');
    d.id = 'mob-shield';
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;touch-action:none';
    d.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); });
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 700);
  }
  const start = () => { shield(); mob(); };
  quick.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) presses.set(t.identifier, quick.getBoundingClientRect()); }, { passive: true });
  quick.addEventListener('touchend', (e) => {
    if (e.cancelable) e.preventDefault(); // no click as well: it would land on whatever is under the finger now
    for (const t of e.changedTouches) {
      const was = presses.get(t.identifier);
      presses.delete(t.identifier);
      if (was && !mobOn() && onIt(t.clientX, t.clientY, was)) start();
    }
  });
  quick.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) presses.delete(t.identifier); });
  quick.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    clickBox = quick.getBoundingClientRect();
    try { quick.setPointerCapture(e.pointerId); } catch { /* the click alone, then */ }
  });
  quick.addEventListener('click', (e) => { // mouse and pen; keyboard and screen readers (detail 0) always count
    if (e.detail && clickBox && !onIt(e.clientX, e.clientY, clickBox)) return;
    start();
  });
  quick.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press is still a press
  document.body.appendChild(quick);
  const syncQuick = () => { quick.hidden = !ctx.gpsOn?.() || mobOn(); document.dispatchEvent(new CustomEvent('mobquick')); }; // js/cards.js keeps the cards clear of it
  const goBar = document.getElementById('goto-bar');
  if (goBar) new ResizeObserver(() => document.dispatchEvent(new CustomEvent('mobquick'))).observe(goBar); // it moves the button

  const DO = 'Throw a flotation device. Keep eyes on the person.';
  const mobAt = (m) => `${m.t ? `${esc(timeStr(m.t))}, ` : ''}${esc(formatLatLon(m.lat, m.lon))}`;
  const others = () => mobMarks.slice(1).map((m) => `<span class="mob-at">Also marked: ${mobAt(m)}</span>`).join('');
  /** What to do, then the time and place a Mayday call needs. After OK the time and place stay (small). */
  function mobBanner({ small = false } = {}) {
    const m = mobMarks[0];
    if (!m) return;
    if (small) toast(`<b>🆘</b><span class="mob-at">${mobAt(m)}</span>${others()}<button type="button" data-act="mob-steps">What to do</button>`, 'is-mob is-small');
    else {
      toast(`<b>🆘 Marked ${m.t ? esc(timeStr(m.t)) : ''}</b><button type="button" data-act="mob-ok">OK</button><span class="mob-do">${DO}${others() ? '' : ' Steer back on the bar at the top.'} Call MAYDAY on VHF 16 if needed.</span><span class="mob-at">${esc(formatLatLon(m.lat, m.lon))}</span>${others()}` +
        `${anchor && !others() ? '<span>The anchor alarm waits until you stop this.</span>' : ''}`, 'is-mob');
    }
  }
  function startMob(m) {
    mobMarks.unshift(m);
    drawMarks();
    goTo.start({ lon: m.lon, lat: m.lat, name: 'Man overboard' }, { kind: 'mob' });
    document.body.classList.add('mob-on'); syncQuick(); // starting Go To ends an earlier one, which cleared this
    mobBanner();
    // the mark sits in the middle of the map that is still in sight, between the bar and the banner
    const barB = document.getElementById('goto-bar')?.getBoundingClientRect().bottom || 0;
    const midY = (barB + banner.getBoundingClientRect().top) / 2 - window.innerHeight / 2;
    map.easeTo({ center: [m.lon, m.lat], zoom: Math.max(map.getZoom(), 14), offset: [0, Math.round(midY)], duration: 600 });
  }
  const newMark = (p) => {
    const m = { lon: p.lon, lat: p.lat, t: Date.now(), acc: p.acc ?? null, on: true };
    writeMobs([m, ...readMobs()]);
    return m;
  };

  // Tapped again while one is running (Tools, or a pinned button): never lose the first mark. This spot is
  // saved right away, because the boat keeps moving while you answer.
  let second = null;
  function mobAgain() {
    clearMap();
    if (second) return; // already asking
    const t = Date.now();
    const mine = second = { mark: ctx.getFreshPosition(10000, { gpsWasOn: true }).then((p) => (p ? { lon: p.lon, lat: p.lat, t, acc: p.acc ?? null } : null)).catch(() => null) };
    mine.mark.then((m) => { if (m) writeMobs([m, ...readMobs()]); });
    toast(`<b>🆘 Already steering back</b><span class="mob-do">Same person, or someone else overboard?</span><span class="mob-at">First mark: ${mobAt(mobMarks[0])}</span>` +
      '<button type="button" data-act="mob-same">Same person</button><button type="button" data-act="mob-new">Someone else</button>', 'is-mob');
  }
  async function mobNew() {
    const mine = second;
    if (!mine || mine.taken) return;
    mine.taken = true;
    toast(`<b>🆘 Man overboard</b><span class="mob-do">${DO}</span><span>Getting your position…</span>`, 'is-mob');
    const m = await mine.mark;
    if (second !== mine) return; // stopped meanwhile
    second = null;
    if (!m) { mobBanner(); banner.querySelector('.mob-do').textContent = `No GPS fix for the second person. ${DO} Still steering to the first mark.`; return; }
    m.on = true;
    writeMobs(readMobs().map((x) => (x.t === m.t && x.lon === m.lon && x.lat === m.lat ? m : x)));
    startMob(m);
  }

  // Every sheet and menu off the map, also Weather, Rules, Log catch and Anchor alarm. A sheet that fails to close never stops the rest.
  function clearMap() {
    try { ctx.closeAll?.(); } catch (e) { console.error(e); }
    for (const x of document.querySelectorAll('.sheet:not([hidden]) > .close-btn, #info-sheet:not([hidden]) .close-btn')) { try { x.click(); } catch (e) { console.error(e); } }
  }

  async function mob() {
    if (marking) return;
    if (goTo.active && goTo.kind === 'mob' && mobMarks.length) { mobAgain(); return; }
    marking = true;
    const gpsWasOn = !!ctx.gpsOn?.();
    ctx.holdGPS('mob'); // before the sheets close: Anchor alarm lets go of GPS when it does
    clearMap();
    document.body.classList.add('mob-on'); // Top spots, route and the rest step aside (css/screens.css)
    syncQuick();
    hushAnchor();
    beep({ n: 2, hz: 1320 });
    toast(`<b>🆘 Man overboard</b><span class="mob-do">${DO}</span><span>Getting your position…</span>`, 'is-mob');
    const p = await ctx.getFreshPosition(10000, { gpsWasOn }).catch(() => null);
    marking = false;
    clearMap(); // a card that was still loading may have opened meanwhile
    if (!p) {
      ctx.releaseGPS('mob');
      toast(`<b>🆘 No GPS fix</b><span class="mob-do">${DO} Call MAYDAY on VHF 16 if needed.</span><span>Could not get your position, so note the time: ${esc(timeStr(Date.now()))}.</span><button type="button" data-act="hide">OK</button>`, 'is-mob');
      return;
    }
    startMob(newMark(p));
    ctx.releaseGPS('mob'); // Go To holds GPS from here
  }
  function mobStopped() {
    mobMarks = []; second = null;
    writeMobs(readMobs().map(({ on, ...m }) => m));
    document.body.classList.remove('mob-on'); syncQuick(); drawMarks();
    if (banner.classList.contains('is-mob')) banner.hidden = true;
  }
  // The app was reloaded in the middle of it: js/goto.js carries on steering (from a timer set before this one),
  // so bring back the marks, the banner and the quiet screen too.
  setTimeout(() => {
    if (!goTo.active || goTo.kind !== 'mob' || mobMarks.length) return;
    const t = goTo.target, same = (m) => m.lon === t.lon && m.lat === t.lat;
    const saved = readMobs();
    mobMarks = [saved.find(same) || { lon: t.lon, lat: t.lat }, ...saved.filter((m) => m.on && !same(m))];
    document.body.classList.add('mob-on');
    syncQuick(); hushAnchor(); drawMarks(); mobBanner();
  }, 0);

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
      <p class="warn">Keep the screen on and the app open: a web app loses GPS when the screen sleeps or you switch apps. The screen stays on while the alarm runs. Plug in this device; it uses battery.</p>
      <p class="warn wake-no">This device did not let the app keep the screen on. Set its own screen timeout (Auto-Lock) to Never while you are anchored.</p>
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
    if (!anchor || mobOn()) return;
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
    if (mobOn()) return; // steering back to a person always leaves the circle, and they share this banner
    const r = anchorCheck(anchor, me, anchor.r, aState);
    // silenced, but the boat has dragged another full radius: alarm again
    if (silenced && r.alarm && r.ft > silencedFt + anchor.r) silenced = false;
    const now = sheet.querySelector('#anchor-now');
    if (now) now.textContent = anchorNowText();
    if (r.alarm) {
      toast(`<b>⚓ ANCHOR DRAGGING</b><span>${Math.round(r.ft)} ft from the anchor spot (alarm at ${anchor.r} ft).</span>${soundBlocked() ? '<span>No sound yet: tap the screen to turn it on.</span>' : ''}` +
        `<button type="button" data-act="silence">${silenced ? 'Silenced' : 'Silence'}</button><button type="button" data-act="anchor-stop">Stop alarm</button>`, 'is-anchor');
      if (!alarmTimer && !silenced) { beep({ n: 4 }); alarmTimer = setInterval(() => { if (!silenced) beep({ n: 4 }); }, 2500); }
    } else if (!r.outside) {
      // back inside: quiet again, and the next drag alarms again
      clearInterval(alarmTimer); alarmTimer = null; silenced = false;
      if (banner.classList.contains('is-anchor')) banner.hidden = true;
    }
  }
  function hushAnchor() { clearInterval(alarmTimer); alarmTimer = null; }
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
    if (act === 'hide') { banner.hidden = true; if (!mobMarks.length) { document.body.classList.remove('mob-on'); syncQuick(); } }
    else if (act === 'mob-ok') mobBanner({ small: true });
    else if (act === 'mob-steps') mobBanner();
    else if (act === 'mob-same') { second = null; mobBanner({ small: true }); }
    else if (act === 'mob-new') mobNew();
    else if (act === 'silence') { silenced = true; const me = ctx.getMyPosition(); silencedFt = anchor && me ? distanceNM(anchor, me) * FT_PER_NM : 0; clearInterval(alarmTimer); alarmTimer = null; const b = e.target.closest('button'); b.textContent = 'Silenced'; }
    else if (act === 'anchor-stop') stopAnchor();
  });

  // anchor set before a reload: keep watching
  try {
    const a = JSON.parse(localStorage.getItem(ANCHOR_KEY) || 'null');
    if (a && Number.isFinite(a.lon)) { ctx.holdGPS('anchor'); setAnchor(a, a.r || radius, a.t); setTimeout(askForSound, 1000); }
  } catch { /* nothing saved */ }
  // When the tablet closed the app and it is opened again, the browser keeps the alarm silent until someone touches the screen, so ask for that touch.
  function askForSound() {
    if (!anchor || !soundBlocked() || !banner.hidden) return; // a drag or man overboard already has the banner
    toast('<b>⚓ Anchor alarm: no sound yet</b><span>It is still watching. Tap so it can beep.</span><button type="button" data-act="sound-on">Turn sound on</button>', 'is-sound');
    const heard = () => setTimeout(() => {
      if (soundBlocked()) return;
      document.removeEventListener('pointerup', heard, true); document.removeEventListener('keydown', heard, true);
      if (banner.classList.contains('is-sound')) { banner.hidden = true; beep({ n: 1 }); }
    }, 300);
    document.addEventListener('pointerup', heard, true); document.addEventListener('keydown', heard, true);
  }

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

// Glue for the on-the-water tools (docs/ON-THE-WATER.md): Today card, Go To, man overboard, anchor alarm,
// share by link and the first-run tips. js/app.js calls initOnWater(ctx) once, after GPS is set up.
//
// ctx: { map, getMyPosition, getMotion, onFix(fn) -> off, holdGPS(tag), releaseGPS(tag), holdWake(tag),
//        releaseWake(tag), gpsOn(), getManifest(), closeAll(), onChange(), saveSpot(spot), safetyShown }
import { initGoTo } from './goto.js';
import { initMOB } from './mob.js';
import { initShare } from './share.js';
import { initToday } from './today.js';
import { showTour } from './tour.js';
import { iconSVG } from './icons.js';

export function initOnWater(ctx) {
  const $ = (s) => document.querySelector(s);

  let toastEl = null, toastTimer = null;
  // action: { label, run } adds a button, and the toast stays up longer
  function toast(text, action = null) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'onw-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = text;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = action.label;
      b.addEventListener('click', () => { toastEl.hidden = true; action.run(); });
      toastEl.append(b);
    }
    toastEl.classList.toggle('has-btn', !!action);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, action ? 8000 : 4000);
  }

  // A position right now for man overboard. If GPS was already on, a fix from the last few seconds will do;
  // if it was just turned on, only a new fix counts (an old one could be miles back). Waits up to ms.
  function getFreshPosition(ms = 10000, { gpsWasOn = true } = {}) {
    const asked = Date.now();
    const minT = gpsWasOn ? asked - 5000 : asked - 500;
    const me = ctx.getMyPosition();
    if (me && (me.t || 0) >= minT) return Promise.resolve(me);
    return new Promise((resolve) => {
      let done = false;
      const finish = (p) => { if (done) return; done = true; off(); clearTimeout(timer); resolve(p); };
      const off = ctx.onFix((p) => { if ((p.t || Date.now()) >= minT) finish(p); });
      const timer = setTimeout(() => {
        const last = ctx.getMyPosition();
        finish(last && gpsWasOn && asked - (last.t || 0) < 60000 ? last : null);
      }, ms);
      try {
        navigator.geolocation?.getCurrentPosition(
          (pos) => finish({ lon: pos.coords.longitude, lat: pos.coords.latitude, acc: pos.coords.accuracy, t: pos.timestamp || Date.now() }),
          () => { /* wait for the watch or the timer */ },
          { enableHighAccuracy: true, timeout: ms, maximumAge: gpsWasOn ? 5000 : 0 });
      } catch { /* no geolocation: the timer answers */ }
    });
  }

  let mob = null;
  const goTo = initGoTo({ ...ctx, onStop: (t, kind) => { if (kind === 'mob') mob?.mobStopped(); } });
  mob = initMOB({ ...ctx, getFreshPosition }, goTo);
  const share = initShare({ map: ctx.map, goTo, toast });
  const today = initToday({ map: ctx.map, getManifest: ctx.getManifest, getMyPosition: ctx.getMyPosition, gpsOn: ctx.gpsOn, openTides: ctx.openTides });

  // ---- Tools rows and Settings ----
  $('#tm-today')?.addEventListener('click', () => { ctx.closeAll(); today.open(); });
  $('#tm-mob')?.addEventListener('click', () => mob.mob());
  $('#tm-anchor')?.addEventListener('click', () => mob.openAnchor());
  $('#btn-tips')?.addEventListener('click', () => { ctx.closeAll(); showTour({ force: true }); });

  // ---- tap card buttons ----
  // one row that stays at the bottom of the tap card while it scrolls
  function cardButtonsHTML({ saved = false, log = false } = {}) {
    const btn = (attrs, icon, label) => `<button type="button" ${attrs}>${iconSVG(icon)}<span>${label}</span></button>`;
    return `<div class="onw-card-btns">${btn('class="is-primary" data-onw="goto"', 'route', 'Go to')}${btn('data-onw="spot"', 'pin', saved ? 'Edit spot' : 'Save spot')}`
      + `${log ? btn('id="btn-catch-here"', 'fish', 'Log catch') : ''}${btn('data-onw="share"', 'upload', 'Share')}</div>`;
  }
  function wireCardButtons(root, spot) {
    root?.querySelector('[data-onw="spot"]')?.addEventListener('click', () => ctx.saveSpot(spot));
    root?.querySelector('[data-onw="goto"]')?.addEventListener('click', () => {
      ctx.closeAll();
      goTo.start({ ...spot, name: spot.name || 'Map spot' });
    });
    root?.querySelector('[data-onw="share"]')?.addEventListener('click', () => share.shareSpot(spot));
  }

  // ---- shared link in the address, first-run tips, then the daily weather line ----
  // Opened from a shared link: show what was shared once the start screen is closed, and leave the
  // first-run tips for the next open, so cards never stack on top of each other.
  const sharedOnOpen = /share=/.test(location.hash);
  const afterSafety = (fn) => (ctx.safetyShown ? document.addEventListener('safetyclosed', fn, { once: true }) : fn());
  let calm;
  const opened = new Promise((r) => { calm = r; }); // the start screen and tips are done; never after a shared link
  afterSafety(async () => {
    if (sharedOnOpen) { share.openFromHash(); return; }
    // after the tips on the first open too: someone new must not pick a far spot without seeing that today is a day to stay in
    await showTour();
    if (!goTo.active) await today.dailyBar();
    calm();
  });

  return { opened, goTo, mob, share, today, toast, getFreshPosition, cardButtonsHTML, wireCardButtons };
}

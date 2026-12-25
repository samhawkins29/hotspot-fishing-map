// Day / Night / Sunlight themes. The colors live in css/theme.css; this file switches them,
// remembers the choice, fills the switch in Settings (#theme-slot) and tells the map (themechange event).
//
// Auto Night (off until you turn it on in Settings, under the look picker; Night turns the chart black, which is a
// surprise if you didn't ask for it): when your chosen look is Day, the app goes to Night after sunset and back to
// Day after sunrise, worked out on the device from the map center (js/sun.js). It never replaces Sunlight. Tapping Day or Night yourself wins until the next sunrise or
// sunset, then Auto takes over again.
import { isNightAt } from './sun.js';

export const THEMES = [
  { id: 'day', label: 'Day', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' },
  { id: 'night', label: 'Night', icon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>' },
  { id: 'sun', label: 'Sunlight', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v3M12 20v3M3.2 3.2l2.1 2.1M18.7 18.7l2.1 2.1M1 12h3M20 12h3M3.2 20.8l2.1-2.1M18.7 5.3l2.1-2.1"/></svg>' },
];
const HINTS = {
  day: 'Clean light look for daytime.',
  night: 'Dark panels and a dimmed chart, easy on the eyes after dark.',
  sun: 'Black on white with bold text and borders, for direct sun.',
};
const KEY = 'hotspot.theme.v1';
const AUTO_KEY = 'hotspot.theme.auto.v1';     // '1' = Auto Night on (off by default)
const OVR_KEY = 'hotspot.theme.override.v1';  // { theme, phase }: a manual Day/Night pick, good until the phase changes
const BAR = { day: '#ffffff', night: '#1d1f22', sun: '#ffffff' };
const valid = (t) => THEMES.some((x) => x.id === t);

export function getTheme() {
  const t = document.documentElement.getAttribute('data-theme');
  return valid(t) ? t : 'day';
}

export function setTheme(t, { save = true } = {}) {
  if (!valid(t)) return;
  document.documentElement.setAttribute('data-theme', t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[t]);
  if (save) { try { localStorage.setItem(KEY, t); } catch { /* storage blocked */ } }
  syncSwitch();
  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: t } }));
}

// ---- Auto Night ----
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};
/** The look you picked (what Auto works from). Same fallback as js/theme-boot.js. */
export function getBaseTheme() {
  const t = store.get(KEY);
  return valid(t) ? t : 'day'; // not the phone's own dark mode: that would open the chart in black
}
export const autoNightOn = () => store.get(AUTO_KEY) === '1';
let autoCenter = () => ({ lat: 28.5, lon: -82 }); // middle of Florida until the map says where it is
const phaseNow = () => { const c = autoCenter(); return isNightAt(new Date(), c.lat, c.lon) ? 'night' : 'day'; };
function readOverride() { try { return JSON.parse(store.get(OVR_KEY) || 'null'); } catch { return null; } }

/** Put the right look on for now: Night after sunset when the chosen look is Day (unless a manual pick holds). */
export function applyAutoNight() {
  if (!autoNightOn()) return;
  const base = getBaseTheme();
  let want = base;
  if (base === 'day') {
    const ph = phaseNow();
    const o = readOverride();
    if (o && o.phase === ph && valid(o.theme)) want = o.theme;
    else { if (o) store.set(OVR_KEY, null); want = ph; }
  }
  if (getTheme() !== want) setTheme(want, { save: false }); else syncSwitch();
}

/** A tap on the look picker. With Auto on, Day and Night are a pick for now (until sunrise/sunset). */
function pickTheme(t) {
  if (autoNightOn() && (t === 'day' || t === 'night')) {
    store.set(KEY, 'day');
    store.set(OVR_KEY, JSON.stringify({ theme: t, phase: phaseNow() }));
    setTheme(t, { save: false });
  } else {
    store.set(OVR_KEY, null);
    setTheme(t);
  }
}

export function setAutoNight(on) {
  store.set(AUTO_KEY, on ? '1' : null);
  store.set(OVR_KEY, null);
  if (on) applyAutoNight(); else setTheme(getBaseTheme(), { save: false });
  syncSwitch();
}

/** Start Auto Night: getCenter() -> { lat, lon } (the map center). Checks every minute and when the app comes back. */
export function startAutoNight(getCenter) {
  if (getCenter) autoCenter = () => { try { const c = getCenter(); return c && Number.isFinite(c.lat) ? c : { lat: 28.5, lon: -82 }; } catch { return { lat: 28.5, lon: -82 }; } };
  applyAutoNight();
  setInterval(applyAutoNight, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') applyAutoNight(); });
}

/** Call cb(theme) now and on every change. */
export function onTheme(cb) {
  cb(getTheme());
  document.addEventListener('themechange', (e) => cb(e.detail.theme));
}

let slot = null;
function syncSwitch() {
  if (!slot) return;
  const t = getTheme();
  slot.querySelectorAll('[data-theme-id]').forEach((b) => {
    const on = b.dataset.themeId === t;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  const auto = autoNightOn();
  const ab = slot.querySelector('#btn-autolook');
  if (ab) ab.setAttribute('aria-pressed', String(auto));
  const hint = slot.querySelector('.theme-hint');
  if (hint) {
    const base = getBaseTheme();
    hint.note = auto && base === 'day' && t === 'night' && readOverride()?.theme !== 'night' ? 'Night look until sunrise (Auto Night).'
      : auto && base === 'sun' ? `${HINTS[t]} Auto Night leaves Sunlight alone.` : HINTS[t];
  }
}

/** Fill the theme switch into #theme-slot (or the element given). */
export function mountThemeSwitch(el = document.getElementById('theme-slot')) {
  if (!el) return;
  slot = el;
  el.innerHTML = `<div class="theme-switch">
      <span class="theme-switch-label" id="theme-label">Look</span>
      <help-note class="theme-hint"></help-note>
      <div class="theme-seg" role="radiogroup" aria-labelledby="theme-label">
        ${THEMES.map((t) => `<button type="button" role="radio" data-theme-id="${t.id}">${t.icon}<span>${t.label}</span></button>`).join('')}
      </div>
      <button type="button" id="btn-autolook" class="tm-item theme-auto" aria-pressed="${autoNightOn()}"><span class="tm-ico">🌙</span><span class="tm-txt">Auto Night after sunset<help-note>Back to Day at sunrise. Never changes Sunlight.</help-note></span></button>
    </div>`;
  el.querySelectorAll('[data-theme-id]').forEach((b) => b.addEventListener('click', () => pickTheme(b.dataset.themeId)));
  el.querySelector('#btn-autolook').addEventListener('click', () => setAutoNight(!autoNightOn()));
  el.querySelector('.theme-seg').addEventListener('keydown', (e) => {
    const i = THEMES.findIndex((t) => t.id === getTheme());
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = THEMES[(i + d + THEMES.length) % THEMES.length].id;
    pickTheme(next);
    el.querySelector(`[data-theme-id="${next}"]`)?.focus();
  });
  syncSwitch();
}

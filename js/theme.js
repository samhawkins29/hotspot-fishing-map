// Day / Night / Sunlight themes. The colors live in css/theme.css; this file switches them,
// remembers the choice, fills the switch in Settings (#theme-slot) and tells the map (themechange event).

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
  const hint = slot.querySelector('.theme-hint');
  if (hint) hint.textContent = HINTS[t];
}

/** Fill the theme switch into #theme-slot (or the element given). */
export function mountThemeSwitch(el = document.getElementById('theme-slot')) {
  if (!el) return;
  slot = el;
  el.innerHTML = `<div class="theme-switch">
      <span class="theme-switch-label" id="theme-label">Look</span>
      <div class="theme-seg" role="radiogroup" aria-labelledby="theme-label">
        ${THEMES.map((t) => `<button type="button" role="radio" data-theme-id="${t.id}">${t.icon}<span>${t.label}</span></button>`).join('')}
      </div>
      <p class="theme-hint"></p>
    </div>`;
  el.querySelectorAll('[data-theme-id]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeId)));
  el.querySelector('.theme-seg').addEventListener('keydown', (e) => {
    const i = THEMES.findIndex((t) => t.id === getTheme());
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = THEMES[(i + d + THEMES.length) % THEMES.length].id;
    setTheme(next);
    el.querySelector(`[data-theme-id="${next}"]`)?.focus();
  });
  syncSwitch();
}

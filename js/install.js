// Install the app: Me > Install the app (and a line in Tools > Download this area).
// Android and Windows Chrome/Edge: one tap (the browser's own install prompt). iPhone and iPad: the
// Share > Add to Home Screen steps, with pictures in words. Other browsers: what to open instead.
// Hidden once the app runs installed. Nothing here changes the manifest (manifest.webmanifest).
//
// initInstall({ beforeOpen }) -> { open(), close(), toggle(), isOpen(), installed() }
// The beforeinstallprompt listener is attached when this module loads, so import it early.

let deferredPrompt = null;
let justInstalled = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => { try { fn(); } catch { /* ignore */ } });

const standaloneMQ = typeof matchMedia === 'function' ? matchMedia('(display-mode: standalone)') : null;
// Opened from the Google Play app (a Trusted Web Activity): the first page load has an android-app:// referrer.
// Remember it for the session, since later loads lose the referrer.
let fromPlayApp = false;
try {
  if ((document.referrer || '').startsWith('android-app://')) sessionStorage.setItem('hotspot.twa', '1');
  fromPlayApp = sessionStorage.getItem('hotspot.twa') === '1';
} catch { fromPlayApp = (document.referrer || '').startsWith('android-app://'); }
export const isInstalled = () => justInstalled || fromPlayApp || !!standaloneMQ?.matches || navigator.standalone === true;

/** Which steps to show first: 'ios' | 'android' | 'windows' | 'mac' | 'other'. */
export function detectDevice(ua = navigator.userAgent, platform = navigator.platform || '', touch = navigator.maxTouchPoints || 0) {
  if (/iPhone|iPad|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1)) return 'ios'; // iPadOS says "Mac"
  if (/Android/.test(ua)) return 'android';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh/.test(ua)) return 'mac';
  return 'other';
}
/** Browsers that can install this app on that device. */
export function browserOK(device, ua = navigator.userAgent) {
  if (device === 'ios') return !/FBAN|FBAV|Instagram|Line\//.test(ua); // in-app browsers can't add to Home Screen
  const chromium = /Chrome\/|Edg\/|SamsungBrowser\//.test(ua) && !/OPR\//.test(ua);
  return chromium;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // our own button instead of the browser's mini bar
    deferredPrompt = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    justInstalled = true;
    deferredPrompt = null;
    navigator.storage?.persist?.().catch(() => {}); // installed apps keep their saved data
    notify();
  });
  standaloneMQ?.addEventListener?.('change', notify);
}

const STEPS = {
  android: {
    title: 'Android tablet or phone (Chrome)',
    steps: ['Tap the <b>⋮</b> menu at the top right of Chrome.', 'Tap <b>Add to home screen</b> (or <b>Install app</b>), then <b>Install</b>.', 'Open <b>Hotspot</b> from its icon on the home screen.'],
    note: 'Samsung Internet works too: menu <b>≡</b> → <b>Add page to</b> → <b>Home screen</b>.',
  },
  ios: {
    title: 'iPhone or iPad (Safari)',
    steps: ['Open this page in <b>Safari</b> (in iOS 16.4 and newer, Chrome and Edge work too).', 'Tap the <b>Share</b> button: the square with an arrow pointing up (bottom of the screen on iPhone, top right on iPad).', 'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.', 'Open <b>Hotspot</b> from its icon. Always use the icon: a Safari tab can lose saved maps after 7 days unused.'],
    note: 'Needs iOS 16.4 or newer.',
  },
  windows: {
    title: 'Windows PC (Chrome or Edge)',
    steps: ['Click the <b>install</b> icon at the right end of the address bar (a screen with a down arrow), then <b>Install</b>.', 'No icon? <b>Chrome</b>: <b>⋮</b> menu → <b>Cast, save, and share</b> → <b>Install page as app</b>. <b>Edge</b>: <b>…</b> menu → <b>Apps</b> → <b>Install this site as an app</b>.', 'Open <b>Hotspot Fishing Map</b> from the Start menu or the taskbar.'],
  },
  mac: {
    title: 'Mac (Chrome, Edge or Safari)',
    steps: ['<b>Chrome or Edge</b>: click the install icon at the right end of the address bar, then <b>Install</b>.', '<b>Safari</b> (macOS Sonoma or newer): <b>File</b> → <b>Add to Dock</b>.'],
  },
};
const ORDER = ['android', 'ios', 'windows', 'mac'];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stepsHTML = (k) => `<ol class="inst-steps">${STEPS[k].steps.map((s) => `<li>${s}</li>`).join('')}</ol>${STEPS[k].note ? `<p class="small muted">${STEPS[k].note}</p>` : ''}`;

export function initInstall({ beforeOpen = () => {} } = {}) {
  const device = detectDevice();
  const sheet = document.createElement('section');
  sheet.id = 'install-sheet';
  sheet.className = 'sheet views-sheet install-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Install the app');
  document.body.appendChild(sheet);
  let note = '';

  function render() {
    // the Me menu row shows only while the app isn't installed
    const row = document.getElementById('me-install');
    if (row) row.hidden = isInstalled();
    if (sheet.hidden) return;
    const done = isInstalled();
    const mine = STEPS[device] ? device : null;
    const canTap = !!deferredPrompt && !done;
    const wrongBrowser = !done && mine && !browserOK(device);
    const after = `<h4>Then, before you go fishing</h4>
      <ol class="inst-steps"><li>Open the app from its icon twice with signal, so everything saves.</li>
      <li>Use <b>Tools → Download this area</b> for where you'll fish.</li></ol>`;
    sheet.innerHTML = `<button type="button" class="close-btn" data-inst-close aria-label="Close">✕</button>
      <h3>Install the app</h3>
      ${done
        ? `<p class="off-done" role="status">Installed ✓ ${justInstalled ? 'Open it from its icon on your home screen or Start menu.' : 'You\'re using the installed app.'}</p>`
        : `<p class="small muted">Installed, the app opens from its own icon, full screen, and keeps its saved maps for no-signal days. It's free and has no app store wait.</p>`}
      ${canTap ? '<button type="button" class="off-btn off-btn-go" data-inst-go>📲 Install on this device</button><p class="small muted">One tap. Your browser asks you to confirm.</p>' : ''}
      ${wrongBrowser ? `<p class="warn">This browser can't install apps here. Open this page in ${device === 'ios' ? '<b>Safari</b>' : '<b>Chrome</b> or <b>Edge</b>'} and try again.</p>` : ''}
      ${note ? `<p class="warn" role="status">${esc(note)}</p>` : ''}
      ${!done && mine ? `<h4>${esc(STEPS[mine].title)}</h4>${stepsHTML(mine)}` : ''}
      ${!done ? after : ''}
      <details class="off-more"${!mine ? ' open' : ''}><summary>${mine ? 'Other devices' : 'How to install'}</summary>
        ${ORDER.filter((k) => k !== mine).map((k) => `<h4>${esc(STEPS[k].title)}</h4>${stepsHTML(k)}`).join('')}
      </details>
      <p class="small muted">Fishing aid only. Not for navigation.</p>`;
  }

  sheet.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-inst-close]')) { close(); return; }
    if (b.matches('[data-inst-go]')) {
      const evt = deferredPrompt;
      if (!evt) { render(); return; }
      deferredPrompt = null; // a prompt can be used once
      b.disabled = true;
      try {
        await evt.prompt();
        const choice = await evt.userChoice;
        if (choice?.outcome === 'accepted') justInstalled = true;
        else note = 'Not installed. You can install any time from Me → Install the app.';
      } catch { note = 'The browser didn\'t open its install box. Use the steps below.'; }
      render();
    }
  });

  listeners.add(render);
  function isOpen() { return !sheet.hidden; }
  function open() { beforeOpen(); note = ''; sheet.hidden = false; render(); }
  function close() { sheet.hidden = true; }
  function toggle() { if (isOpen()) close(); else open(); }
  render();
  return { open, close, toggle, isOpen, installed: isInstalled };
}

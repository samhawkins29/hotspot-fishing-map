// Install the app: Me > Install the app (and a line in Plan > Download this area).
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
if (typeof document !== 'undefined') {
  const fromPlay = (document.referrer || '').startsWith('android-app://');
  try {
    if (fromPlay) sessionStorage.setItem('hotspot.twa', '1');
    fromPlayApp = sessionStorage.getItem('hotspot.twa') === '1';
  } catch { fromPlayApp = fromPlay; }
}
// Installed but opened in a browser tab: Chrome/Edge 140+ on desktop (and Android Chrome) can say so through
// getInstalledRelatedApps, using the manifest's related_applications (the app itself and the Play app).
let relatedInstalled = false;
export const isInstalled = () => justInstalled || fromPlayApp || relatedInstalled || !!standaloneMQ?.matches || globalThis.navigator?.standalone === true;
async function checkRelated() {
  try {
    const apps = await globalThis.navigator?.getInstalledRelatedApps?.();
    const was = relatedInstalled;
    relatedInstalled = Array.isArray(apps) && apps.length > 0;
    if (was !== relatedInstalled) notify();
  } catch { /* not supported or not allowed here */ }
}

/** Which steps to show first: 'ios' | 'android' | 'windows' | 'mac' | 'other'. */
export function detectDevice(ua = navigator.userAgent, platform = navigator.platform || '', touch = navigator.maxTouchPoints || 0,
  uaPlatform = navigator.userAgentData?.platform || '') {
  if (/iPhone|iPad|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1)) return 'ios'; // iPadOS says "Mac"
  if (/Android/.test(ua) || uaPlatform === 'Android') return 'android';
  // Chrome on big Android tablets (the Galaxy Tab) asks for desktop sites by default and then says "X11; Linux"
  // with no "Android": a touch screen or an ARM chip on Linux (not a Chromebook) means it's the tablet.
  if (/Linux/.test(ua) && !/CrOS/.test(ua) && (touch > 0 || /arm|aarch/i.test(platform))) return 'android';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh/.test(ua)) return 'mac';
  if (/CrOS|Linux/.test(ua)) return 'computer';
  return 'other';
}
/** Browsers that can install this app on that device. */
const IN_APP = /FBAN|FBAV|Instagram|Line\/|GSA\/|Snapchat|LinkedInApp|Twitter|; wv\)/; // Facebook, Google app, Android WebViews...
export function browserOK(device, ua = navigator.userAgent) {
  if (IN_APP.test(ua)) return false; // in-app browsers can't install
  if (device === 'ios') return true;
  if (device === 'mac' && /Version\/(1[7-9]|[2-9]\d)[.\d]* .*Safari\//.test(ua) && !/Chrome\/|Edg\//.test(ua)) return true; // Safari 17+: Add to Dock
  if (device === 'android' && /Firefox\/|OPR\//.test(ua)) return true; // both have Add app to Home screen
  return /Chrome\/|Edg\/|SamsungBrowser\//.test(ua) && !/OPR\//.test(ua);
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
  checkRelated();
}

const STEPS = {
  android: {
    title: 'Android tablet or phone (Chrome)',
    steps: ['Tap the <b>⋮</b> menu at the top right of Chrome.', 'Tap <b>Add to home screen</b> (or <b>Install app</b>), then <b>Install</b>.', 'Open <b>Hotspot</b> from its icon on the home screen.'],
    note: 'Samsung Internet works too: menu <b>≡</b> → <b>Add page to</b> → <b>Home screen</b>. Firefox: menu <b>⋮</b> → <b>Add app to Home screen</b>.',
  },
  ios: {
    title: 'iPhone or iPad (Safari)',
    steps: ['Open this page in <b>Safari</b> (Chrome and Edge work too on iOS 16.4 and newer).', 'Tap <b>Share</b> (the square with an arrow pointing up). On iOS 26, tap <b>•••</b> at the bottom right first, then <b>Share</b>. In Chrome or Edge, Share is in the address bar.', 'Scroll down (or tap <b>More</b>) and tap <b>Add to Home Screen</b>. Leave <b>Open as Web App</b> on, then tap <b>Add</b>.', 'Open <b>Hotspot</b> from its icon. Always use the icon: a Safari tab can lose saved maps after 7 days unused.'],
    note: 'The app itself needs iOS 16.4 or newer.',
  },
  windows: {
    title: 'Windows PC (Chrome or Edge)',
    steps: ['Click the <b>install</b> icon at the right end of the address bar (a screen with a down arrow), then <b>Install</b>.', 'No icon? <b>Chrome</b>: <b>⋮</b> menu → <b>Cast, save, and share</b> → <b>Install page as app</b>. <b>Edge</b>: <b>…</b> menu → <b>Apps</b> → <b>Install this site as an app</b>.', 'Open <b>Hotspot Fishing Map</b> from the Start menu or the taskbar.'],
  },
  mac: {
    title: 'Mac (Chrome, Edge or Safari)',
    // Safari can wipe a site's saved data after 7 days of use without a visit, and the Dock app starts with none of it (webkit.org/blog/10218, support.apple.com/104996)
    safari: { steps: ['In Safari (macOS Sonoma or newer), click <b>File</b> → <b>Add to Dock</b>.', 'Open <b>Hotspot</b> from the Dock.'],
      note: 'Always use the Dock icon: Safari can erase spots and maps saved in a tab after 7 days unused. The Dock app starts empty, so if you already saved spots, save them as a GPX file first (Me → My spots) and load that file in the Dock app.' },
    steps: ['Click the install icon at the right end of the address bar, then <b>Install</b>.', 'No icon? <b>Chrome</b>: <b>⋮</b> menu → <b>Cast, save, and share</b> → <b>Install page as app</b>. <b>Edge</b>: <b>…</b> menu → <b>Apps</b> → <b>Install this site as an app</b>.', 'Open <b>Hotspot Fishing Map</b> from the Dock or the Applications folder.'],
    note: 'Safari works too (macOS Sonoma or newer): <b>File</b> → <b>Add to Dock</b>.',
  },
  computer: {
    title: 'Chromebook or Linux (Chrome)',
    steps: ['Click the install icon at the right end of the address bar, then <b>Install</b>.', 'No icon? <b>⋮</b> menu → <b>Cast, save, and share</b> → <b>Install page as app</b>.'],
  },
};
const ORDER = ['android', 'ios', 'windows', 'mac', 'computer'];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const macSafari = () => /Macintosh/.test(navigator.userAgent) && /Version\/[\d.]+ Safari/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
const stepsHTML = (k0, s = k0 === 'mac' && macSafari() ? STEPS.mac.safari : STEPS[k0]) => `<ol class="inst-steps">${s.steps.map((s) => `<li>${s}</li>`).join('')}</ol>${s.note ? `<p class="small muted">${s.note}</p>` : ''}`;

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
      <li>Use <b>Plan → Download this area</b> for where you'll fish.</li></ol>`;
    sheet.innerHTML = `<button type="button" class="close-btn" data-inst-close aria-label="Close">✕</button>
      <h3>Install the app</h3>
      ${done
        ? `<p class="off-done" role="status">Installed ✓ ${justInstalled || (relatedInstalled && !standaloneMQ?.matches) ? `Open it from its icon ${device === 'mac' ? 'in the Dock or the Applications folder' : device === 'windows' ? 'in the Start menu' : 'on your home screen'}.` : 'You\'re using the installed app.'}</p>`
        : `<help-note class="small muted">Installed, the app opens from its own icon, full screen, and keeps its saved maps for no-signal days. It's free and has no app store wait. Already installed? Open it from its icon instead of the browser.</help-note>`}
      ${canTap ? '<button type="button" class="off-btn off-btn-go" data-inst-go>📲 Install on this device</button><help-note class="small muted">One tap. Your browser asks you to confirm.</help-note>' : ''}
      ${wrongBrowser ? `<p class="warn">This browser can't install apps here. Open this page in ${device === 'ios' ? '<b>Safari</b>' : '<b>Chrome</b> or <b>Edge</b>'} and try again.</p>` : ''}
      ${note ? `<p class="warn" role="status">${esc(note)}</p>` : ''}
      ${!done && mine ? `<h4>${esc(STEPS[mine].title)}</h4>${stepsHTML(mine)}` : ''}
      ${!done || justInstalled ? after : ''}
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
  function open() { beforeOpen(); note = ''; sheet.hidden = false; render(); checkRelated(); }
  function close() { sheet.hidden = true; }
  function toggle() { if (isOpen()) close(); else open(); }
  render();
  return { open, close, toggle, isOpen, installed: isInstalled };
}

// "Install as an app" in Settings. Shows only when Chrome or Edge says the app can be installed
// (Windows, Android, Chromebook), and hides once it is installed or opened as an app
// (Home Screen, Windows Start menu, Google Play or Microsoft Store version).
// iPhone has no install prompt: Safari > Share > Add to Home Screen.
const btn = document.querySelector('#settings-menu [data-install]');
let prompt = null;

const inApp = () => matchMedia('(display-mode: standalone)').matches
  || matchMedia('(display-mode: window-controls-overlay)').matches
  || document.referrer.startsWith('android-app://');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();          // no mini bar; the Settings item is the one place to install
  prompt = e;
  if (btn && !inApp()) btn.hidden = false;
});

window.addEventListener('appinstalled', () => { prompt = null; if (btn) btn.hidden = true; });

btn?.addEventListener('click', async () => {
  document.getElementById('settings-menu').hidden = true;
  document.getElementById('btn-settings')?.setAttribute('aria-expanded', 'false');
  if (!prompt) return;
  const p = prompt;
  prompt = null;
  btn.hidden = true;
  p.prompt();                  // if they say no, Chrome fires beforeinstallprompt again later
  await p.userChoice;
});

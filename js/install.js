// Install support: "Install on this device" button + plain-language install steps.
// Import this module early: the beforeinstallprompt listener is attached at import time
// so the event is not missed while the rest of the app loads.

let deferredPrompt = null;
let installed = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

const standaloneMQ = typeof matchMedia === 'function' ? matchMedia('(display-mode: standalone)') : null;
const isStandalone = () => !!(standaloneMQ && standaloneMQ.matches) || navigator.standalone === true;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own button instead of the mini-infobar
    deferredPrompt = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    ensurePersistentStorage();
    notify();
  });
  if (standaloneMQ && standaloneMQ.addEventListener) {
    standaloneMQ.addEventListener('change', notify);
  }
  if (isStandalone()) ensurePersistentStorage();
}

let persistPromise = null;
/**
 * Ask the browser to keep this app's storage (saved offline areas) from being evicted.
 * Safe to call many times; resolves true when storage is persistent.
 */
export function ensurePersistentStorage() {
  if (!persistPromise) {
    persistPromise = (async () => {
      try {
        if (!navigator.storage || !navigator.storage.persist) return false;
        if (navigator.storage.persisted && (await navigator.storage.persisted())) return true;
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    })().then((ok) => {
      if (!ok) persistPromise = null; // allow a retry later (e.g. after install)
      return ok;
    });
  }
  return persistPromise;
}

const HOW_TO = `
  <h4>Galaxy Tab (Chrome)</h4>
  <ol>
    <li>Tap the <b>⋮</b> menu (top right).</li>
    <li>Tap <b>Add to home screen</b>, then <b>Install</b>.</li>
    <li>Open the app from its icon on the home screen.</li>
  </ol>
  <p class="inst-tip">Tip: open it once on Wi-Fi, open the Layers panel, and let everything load before you head out.</p>
  <h4>Windows PC (Chrome or Edge)</h4>
  <ol>
    <li>Click the <b>install icon</b> at the right end of the address bar, then <b>Install</b>.</li>
    <li>No icon? <b>Chrome:</b> <b>⋮</b> menu → <b>Cast, save, and share</b> → <b>Install page as app</b>.
      <b>Edge:</b> <b>…</b> menu → <b>Apps</b> → <b>Install this site as an app</b>
      (in some versions it is under <b>More tools</b> → <b>Apps</b>).</li>
    <li>Open <b>Hotspot Fishing Map</b> from the Start menu.</li>
  </ol>
  <h4>Going offshore</h4>
  <p>Before you leave the dock, use <b>Save area for offline</b> (in this Layers panel) for the area you will fish. Offshore there is no signal.</p>
`;

/** Render the "Install app" section into slotEl (a div in the Layers panel). */
export function initInstall(slotEl) {
  if (!slotEl) return;
  slotEl.classList.add('inst');
  slotEl.innerHTML = `
    <h3 class="inst-title">Install app</h3>
    <button type="button" class="wide-btn inst-btn" hidden>Install on this device</button>
    <p class="inst-done" hidden>Installed ✓ — open it from your home screen / Start menu.</p>
    <details class="inst-how">
      <summary>How to install</summary>
      <div class="inst-body">${HOW_TO}</div>
    </details>`;
  const btn = slotEl.querySelector('.inst-btn');
  const done = slotEl.querySelector('.inst-done');
  const details = slotEl.querySelector('.inst-how');

  const render = () => {
    const isIn = installed || isStandalone();
    done.hidden = !isIn;
    btn.hidden = isIn || !deferredPrompt;
    if (isIn) details.open = false;
  };

  btn.addEventListener('click', async () => {
    ensurePersistentStorage();
    const evt = deferredPrompt;
    if (!evt) { details.open = true; return; }
    deferredPrompt = null; // a prompt event can only be used once
    btn.disabled = true;
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      if (choice && choice.outcome === 'accepted') installed = true;
    } catch {
      details.open = true;
    } finally {
      btn.disabled = false;
      render();
    }
  });

  listeners.add(render);
  render();
}

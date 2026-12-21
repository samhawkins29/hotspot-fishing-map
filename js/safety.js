// Safety and rules note shown once a day when the app opens.
const KEY = 'hotspot.safety.seen';
const TERMS_KEY = 'hotspot.terms.accepted';
const TERMS_VERSION = '1';
const LINKS = [
  ['Marine weather (NWS)', 'https://www.weather.gov/marine/'],
  ['Float plan (US Coast Guard)', 'https://uscgboating.org/recreational-boaters/floating-plan.php'],
  ['FWC saltwater rules', 'https://myfwc.com/fishing/saltwater/recreational/'],
  ['NOAA rules: Atlantic', 'https://www.fisheries.noaa.gov/southeast/rules-regulations/current-fishing-regulations-south-atlantic'],
  ['NOAA rules: Gulf', 'https://www.fisheries.noaa.gov/southeast/rules-regulations/fishing-regulations-and-seasonal-closures-gulf-america'],
];

export function showSafetyNote({ force = false } = {}) {
  const today = new Date().toLocaleDateString('en-CA');
  try {
    const t = JSON.parse(localStorage.getItem(TERMS_KEY) || 'null');
    if (!force && localStorage.getItem(KEY) === today && t?.version === TERMS_VERSION) return false;
  } catch { /* private mode: show it */ }
  if (document.querySelector('.safety-wrap')) return false;
  const wrap = document.createElement('div');
  wrap.className = 'safety-wrap';
  wrap.innerHTML = `<div class="safety" role="dialog" aria-modal="true" aria-labelledby="safety-title">
    <h2 id="safety-title">Before you head out</h2>
    <ul>
      <li>Check the marine forecast and seas, and turn back if it builds.</li>
      <li>Leave a float plan with someone on shore.</li>
      <li>Carry life jackets, VHF radio, EPIRB or PLB, and flares.</li>
      <li>Know your boat's fuel range. Keep a third in reserve.</li>
      <li>Check current FWC rules (state waters) and NOAA Fisheries rules (federal waters). They change often.</li>
    </ul>
    <p class="safety-links">${LINKS.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</p>
    <p class="safety-foot">Fishing aid only. Not for navigation.</p>
    <p class="safety-terms">By tapping I agree you accept the <a href="terms.html" target="_blank" rel="noopener">Terms of Use</a>.</p>
    <button type="button" class="safety-ok">I agree</button>
  </div>`;
  document.body.appendChild(wrap);
  const close = () => {
    try {
      localStorage.setItem(KEY, today);
      localStorage.setItem(TERMS_KEY, JSON.stringify({ version: TERMS_VERSION, at: new Date().toISOString() }));
    } catch { /* ignore */ }
    wrap.remove();
    document.dispatchEvent(new CustomEvent('safetyclosed')); // first-run tips and the Today card wait for this
  };
  wrap.querySelector('.safety-ok').addEventListener('click', close);
  wrap.querySelector('.safety-ok').focus();
  return true;
}

import { REPORTS_URL } from './reports-url.js';
// Safety and rules note: shown until you agree, then again only when the terms change (Samuel, Dec 25).
// Raise TERMS_VERSION when terms.html changes in a way people must agree to again. Settings > Safety note opens it any time.
const TERMS_KEY = 'hotspot.terms.accepted';
const TERMS_VERSION = REPORTS_URL ? '2' : '1'; // 2: trip reports, once they are on (docs/TRIP-REPORTS.md)
const LINKS = [
  ['Marine weather (NWS)', 'https://www.weather.gov/marine/'],
  ['Float plan (US Coast Guard)', 'https://uscgboating.org/recreational-boaters/floating-plan.php'],
  ['FWC saltwater rules', 'https://myfwc.com/fishing/saltwater/recreational/'],
  ['NOAA rules: Atlantic', 'https://www.fisheries.noaa.gov/southeast/rules-regulations/current-fishing-regulations-south-atlantic'],
  ['NOAA rules: Gulf', 'https://www.fisheries.noaa.gov/southeast/rules-regulations/fishing-regulations-and-seasonal-closures-gulf-america'],
];

export function showSafetyNote({ force = false } = {}) {
  try {
    const t = JSON.parse(localStorage.getItem(TERMS_KEY) || 'null');
    if (!force && t?.version === TERMS_VERSION) return false;
  } catch { /* private mode: show it */ }
  if (document.querySelector('.safety-wrap')) return false;
  const wrap = document.createElement('div');
  wrap.className = 'safety-wrap';
  wrap.innerHTML = `<div class="safety" role="dialog" aria-modal="true" aria-labelledby="safety-title" tabindex="-1">
    <h2 id="safety-title">Before you head out</h2>
    <ul>
      <li>Check the marine forecast and seas, and turn back if it builds.</li>
      <li>Leave a float plan with someone on shore.</li>
      <li>Carry life jackets, VHF radio, EPIRB or PLB, and flares.</li>
      <li>Know your boat's fuel range. Keep a third in reserve.</li>
      <li>Check current FWC rules (state waters) and NOAA Fisheries rules (federal waters). They change often.</li>
    </ul>
    ${REPORTS_URL ? '<p class="safety-new"><b>New:</b> you can tell us how your trip went, fish or no fish. We use the reports, with help from AI, to improve the hot spots. It is off unless you say yes: <b>Tools &gt; How was the trip?</b></p>' : ''}
    <details class="more safety-more"><summary>Forecast, float plan and rules pages</summary><div class="more-body safety-links">${LINKS.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</div></details>
    <div class="safety-end"><p class="safety-foot">Fishing aid only. Not for navigation.</p>
    <p class="safety-terms">By tapping "I agree" you accept the <a href="terms.html" target="_blank" rel="noopener">Terms of Use</a>.</p>
    <button type="button" class="safety-ok">I agree</button></div>
  </div>`;
  document.body.appendChild(wrap);
  const close = () => {
    try {
      localStorage.setItem(TERMS_KEY, JSON.stringify({ version: TERMS_VERSION, at: new Date().toISOString() }));
    } catch { /* ignore */ }
    wrap.remove();
    document.dispatchEvent(new CustomEvent('safetyclosed')); // first-run tips and the Today card wait for this
  };
  wrap.querySelector('.safety-ok').addEventListener('click', close);
  // Focus the dialog itself, not "I agree": focusing the button scrolled a phone straight to the bottom,
  // past the title and the safety list (iPhone back-check, Dec 21). Start at the top.
  const dlg = wrap.querySelector('.safety');
  dlg.focus({ preventScroll: true });
  wrap.scrollTop = 0; dlg.scrollTop = 0;
  return true;
}

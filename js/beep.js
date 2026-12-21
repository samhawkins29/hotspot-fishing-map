// Loud short beeps (WebAudio) and a buzz (Vibration API) for the arrival, man overboard and anchor alarms,
// plus boatOnTop() so the on-the-water marks never hide your own boat.
// Browsers only allow sound after a tap, so the first tap on the page unlocks it.
let ctx = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => audio(), { once: true, capture: true });

/** n beeps of `ms` at `hz`, and a matching buzz. */
export function beep({ n = 3, hz = 1760, ms = 180, gap = 120 } = {}) {
  try { navigator.vibrate?.(Array.from({ length: n * 2 - 1 }, (_, i) => (i % 2 ? gap : ms))); } catch { /* no vibration */ }
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + 0.02;
  for (let i = 0; i < n; i++) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; o.frequency.value = hz;
    const s = t0 + (i * (ms + gap)) / 1000, e = s + ms / 1000;
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.5, s + 0.01);
    g.gain.setValueAtTime(0.5, e - 0.02); g.gain.exponentialRampToValueAtTime(0.0001, e);
    o.connect(g).connect(a.destination); o.start(s); o.stop(e + 0.01);
  }
}

/** Keep your own boat (blue dot and arrow) drawn above marks the on-the-water tools add. */
export function boatOnTop(map) {
  for (const id of ['me-acc', 'me-dot', 'me-arrow']) if (map.getLayer(id)) map.moveLayer(id);
}

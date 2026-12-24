// First-run tips: three short cards after the "I agree" screen on the very first run (the left rail, pick a
// fish, tap the map). Next / Skip; never shown again (remembered on this device). Settings > Show tips again.
//
// showTour({ force }) -> Promise that settles when the tips close (right away if already seen).
const KEY = 'hotspot.tour.v1';

const TIPS = [
  { sel: '#rail', title: 'Everything is on the left', text: 'Search, Maps, Layers and Views change the map. Plan is for before you go, Tools is for on the water. Tap one to open it, tap again to close. On a phone held upright it sits along the bottom.' },
  { sel: '#btn-layers', title: 'Pick a fish', text: 'Open Layers and switch on a fish (or tap Views for a one-tap setup). The map lights up where that fish should be this month, with the best spots numbered.' },
  { sel: '#map', title: 'Tap the map', text: 'Tap any spot, reef or wreck for depth, water temp, why fish hold there, and buttons to log a catch, go to it or share it.' },
];

export function tourSeen() {
  try { return localStorage.getItem(KEY) === 'done'; } catch { return true; }
}

export function showTour({ force = false } = {}) {
  if (!force && tourSeen()) return Promise.resolve(false);
  if (document.querySelector('.tour-wrap')) return Promise.resolve(false);
  return new Promise((resolve) => {
    let i = 0;
    const wrap = document.createElement('div');
    wrap.className = 'tour-wrap';
    const ring = document.createElement('div');
    ring.className = 'tour-ring';
    const card = document.createElement('div');
    card.className = 'tour-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'tour-title');
    wrap.append(ring, card);
    document.body.appendChild(wrap);

    function place() {
      const t = TIPS[i];
      const el = document.querySelector(t.sel);
      const r = el?.getBoundingClientRect();
      const W = window.innerWidth, H = window.innerHeight;
      const whole = !r || (r.width > W * 0.8 && r.height > H * 0.8); // the map: no ring, card in the middle
      ring.hidden = whole;
      if (!whole) Object.assign(ring.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
      card.innerHTML = `<p class="tour-step">Tip ${i + 1} of ${TIPS.length}</p><h2 id="tour-title">${t.title}</h2><p>${t.text}</p>
        <div class="tour-btns"><button type="button" class="tour-skip" data-act="skip">${i === TIPS.length - 1 ? 'Close' : 'Skip'}</button>
        <button type="button" class="tour-next" data-act="next">${i === TIPS.length - 1 ? 'Got it' : 'Next'}</button></div>`;
      card.style.left = card.style.top = '';
      const cw = card.offsetWidth, ch = card.offsetHeight;
      let left, top;
      if (whole) { left = (W - cw) / 2; top = (H - ch) / 2; }
      else if (r.right + cw + 24 < W) { left = r.right + 16; top = Math.min(Math.max(8, r.top), H - ch - 8); } // beside the rail
      else { left = (W - cw) / 2; top = r.top > H / 2 ? r.top - ch - 16 : r.bottom + 16; }  // above / below a bottom bar
      card.style.left = `${Math.max(8, Math.min(left, W - cw - 8))}px`;
      card.style.top = `${Math.max(8, Math.min(top, H - ch - 8))}px`;
      card.querySelector('.tour-next').focus();
    }
    function done() {
      try { localStorage.setItem(KEY, 'done'); } catch { /* ignore */ }
      wrap.remove();
      window.removeEventListener('resize', place);
      resolve(true);
    }
    card.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'skip') done();
      else if (act === 'next') { if (++i >= TIPS.length) done(); else place(); }
    });
    window.addEventListener('resize', place);
    place();
  });
}

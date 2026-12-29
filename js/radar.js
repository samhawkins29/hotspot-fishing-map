// Live rain radar and lightning (Layers > Weather), straight from NOAA's MRMS files (js/mrms.js), about every 5 minutes
// while it is on and the app is on screen. Off by default: each radar picture is a 2 to 4 MB download.
// The age of the picture is always on the map: storms move, so an old picture is marked, then taken off.
//
// const radar = initRadar(map, { beforeId(), lightningBeforeId(), onChange() })
//   radar.item  layer row    radar.swatches    radar.alert    radar.tapRow(lon, lat)
import { mapChip } from './map-chips.js';
import { cellIndex } from './raster.js';
import { distanceNM, bearingDeg } from './geo.js';
import { RADAR, LIGHTNING, listUrls, parseList, WINDOW } from './mrms.js';
import { RADAR_SWATCHES, rainWords } from './radar-colors.js';

const KEY = 'hotspot.radar.v1', MIN = 60000;
export const EVERY_MIN = 5, RETRY_MIN = 1;
export const OLD_MIN = 15, HIDE_MIN = 60; // our own cutoffs: say it's old, then stop drawing it
const LOOP_MIN = 30, STEP_MIN = 10;
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const compass = (b) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(b / 45) % 8];

/** Age of a picture -> { min, text, old, gone }. */
export const AHEAD_MIN = 3; // a picture from the future: the clock on this device is behind, so its age can't be known
export function ageOf(time, now = Date.now()) {
  const min = Math.max(0, Math.round((now - time) / MIN));
  return { min, text: min < 1 ? 'just now' : `${min} min ago`, old: min > OLD_MIN, gone: min > HIDE_MIN || time - now > AHEAD_MIN * MIN };
}
/** The files to play: the newest at or before 30, 20 and 10 minutes back, then the newest. */
export function loopFiles(files) {
  const last = files.at(-1), out = [];
  for (let back = LOOP_MIN; back > 0 && last; back -= STEP_MIN) {
    const f = files.filter((x) => x.time <= last.time - back * MIN).at(-1);
    if (f && last.time - f.time < (back + STEP_MIN) * MIN && !out.includes(f)) out.push(f);
  }
  return last ? [...out, last] : [];
}
/** One bolt per ~2 nm square, so a big storm doesn't cover the map. Each sits on a real strike. */
export function thin(flat) {
  const seen = new Map();
  for (let i = 0; i < flat.length; i += 2) {
    const k = `${Math.floor(flat[i] / 0.04)},${Math.floor(flat[i + 1] / 0.04)}`;
    if (!seen.has(k)) seen.set(k, [flat[i], flat[i + 1]]);
  }
  return [...seen.values()];
}

function boltImage() {
  const s = 44, c = Object.assign(document.createElement('canvas'), { width: s, height: s }), x = c.getContext('2d');
  x.beginPath();
  [[25, 3], [10, 25], [20, 25], [16, 41], [34, 17], [23, 17], [29, 3]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.closePath(); x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#1a1a1a'; x.stroke(); x.fillStyle = '#fff04d'; x.fill();
  return x.getImageData(0, 0, s, s);
}

export function initRadar(map, opts = {}) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const supported = typeof DecompressionStream === 'function' && typeof OffscreenCanvas === 'function';
  const st = { on: !!saved.on, opacity: Math.max(0.3, saved.opacity ?? 0.7), busy: false, error: '', files: [], frames: new Map(), newest: null, bolts: null, boltTime: 0, nextAt: 0, playing: false, shown: null };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: st.on, opacity: st.opacity })); } catch { /* storage blocked */ } };

  // the later of two clocks, so setting the device's clock back can't make an old picture new again
  let wall0 = Date.now(), perf0 = performance.now();
  const nowT = () => { const w = Date.now(), p = wall0 + performance.now() - perf0; if (w > p) { wall0 = w; perf0 = performance.now(); return w; } return p; };
  const clockBehind = () => st.newest - Date.now() > AHEAD_MIN * MIN;

  const due = () => Date.now() >= st.nextAt || st.nextAt - Date.now() > EVERY_MIN * MIN;

  let worker = null, turn = 0;
  const waiting = new Map();
  function ask(kind, key) {
    if (!worker) {
      worker = new Worker(new URL('./radar-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { const w = waiting.get(data.n); waiting.delete(data.n); if (data.error) w?.no(new Error(data.error)); else w?.ok(data); };
      worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('worker failed')); waiting.clear(); worker = null; };
    }
    return new Promise((ok, no) => { const n = ++turn; waiting.set(n, { ok, no }); worker.postMessage({ n, kind, key }); });
  }
  async function list(product, backMin) {
    const now = Date.now(), out = [];
    for (const u of listUrls(product, now - backMin * MIN, now)) {
      const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      out.push(...parseList(await r.text()));
    }
    return out.sort((a, b) => a.time - b.time);
  }
  async function frame(f) {
    if (st.frames.has(f.time)) return;
    const r = await ask('radar', f.key);
    st.frames.set(f.time, { time: r.time, url: URL.createObjectURL(r.blob), coordinates: r.coordinates, grid: r.grid });
  }
  function drop() { // keep what the replay can use; readings only for the newest
    for (const [t, f] of st.frames) {
      if (t === st.newest) continue;
      f.grid = null;
      if (st.newest - t > (LOOP_MIN + STEP_MIN) * MIN) { URL.revokeObjectURL(f.url); st.frames.delete(t); }
    }
  }

  async function check() {
    if (!st.on || st.busy || !supported) return;
    st.busy = true; ui();
    try {
      // half of it still helps: lightning can fail while the radar loads, and the other way round
      const [r, l] = await Promise.allSettled([
        (async () => {
          const files = await list(RADAR, LOOP_MIN + STEP_MIN + 5);
          if (!files.length) throw new Error('no new radar files');
          await frame(files.at(-1));
          st.files = files; st.newest = files.at(-1).time;
          drop();
        })(),
        (async () => {
          const f = (await list(LIGHTNING, 20)).at(-1);
          if (!f) throw new Error('no new lightning files');
          const d = await ask('lightning', f.key);
          st.bolts = d.strikes; st.boltTime = d.time;
        })(),
      ]);
      st.error = r.status === 'rejected' ? 'radar' : l.status === 'rejected' ? 'lightning' : '';
      for (const x of [r, l]) if (x.status === 'rejected') console.warn('radar or lightning unavailable:', x.reason?.message);
    } finally {
      st.busy = false;
      st.nextAt = Date.now() + (st.error ? RETRY_MIN : EVERY_MIN) * MIN;
      if (!st.playing) show(st.newest);
      draw();
    }
  }

  function show(time) {
    const f = st.frames.get(time);
    if (!f) return;
    st.shown = time;
    if (!st.on) return;
    const before = opts.beforeId?.(), src = map.getSource('radar');
    if (src) { src.updateImage({ url: f.url, coordinates: f.coordinates }); return; }
    map.addSource('radar', { type: 'image', url: f.url, coordinates: f.coordinates });
    map.addLayer({ id: 'radar', type: 'raster', source: 'radar', paint: { 'raster-fade-duration': 0, 'raster-resampling': 'nearest', 'raster-opacity': st.opacity } }, before);
  }

  function draw() {
    const now = nowT(), r = st.newest && !clockBehind() && !ageOf(st.newest, now).gone, b = st.bolts && !ageOf(st.boltTime, now).gone;
    if (map.getLayer('radar')) {
      map.setLayoutProperty('radar', 'visibility', st.on && r ? 'visible' : 'none');
      map.setPaintProperty('radar', 'raster-opacity', st.opacity);
      const before = opts.beforeId?.(); // hot spots may have loaded after the radar
      if (before) map.moveLayer('radar', before);
    }
    if (st.on && b && !map.getSource('lightning')) {
      if (!map.hasImage('bolt')) map.addImage('bolt', boltImage(), { pixelRatio: 2 });
      map.addSource('lightning', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'lightning', type: 'symbol', source: 'lightning',
        layout: { 'icon-image': 'bolt', 'icon-size': ['interpolate', ['linear'], ['zoom'], 5, 0.6, 9, 1], 'icon-allow-overlap': true, 'icon-ignore-placement': true } }, opts.lightningBeforeId?.());
    }
    if (map.getLayer('lightning')) {
      map.setLayoutProperty('lightning', 'visibility', st.on && b && !st.playing ? 'visible' : 'none');
      if (b && st.drawnBolts !== st.boltTime) {
        st.drawnBolts = st.boltTime;
        map.getSource('lightning').setData({ type: 'FeatureCollection', features: thin(st.bolts).map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } })) });
      }
    }
    ui();
  }

  // ---- replay of the last 30 minutes ----
  let playTimer = null;
  function stop() {
    clearTimeout(playTimer); playTimer = null;
    if (st.playing) { st.playing = false; show(st.newest); }
    draw();
  }
  async function play() {
    if (st.playing) { stop(); return; }
    st.playing = true; draw();
    try {
      const files = loopFiles(st.files);
      for (const f of files) { await frame(f); if (!st.playing) return; }
      let i = 0;
      const next = () => {
        if (!st.playing) return;
        if (i >= files.length * 5) { stop(); return; }
        const f = files[i++ % files.length];
        show(f.time); ui();
        playTimer = setTimeout(next, f === files.at(-1) ? 1500 : 700);
      };
      next();
    } catch (e) { console.warn('radar replay unavailable', e); st.playing = false; st.playError = true; show(st.newest); draw(); }
  }

  // ---- words: on the map, and under the row in Layers ----
  const chip = mapChip('radar-chip', 'status');
  const el = document.createElement('div');
  el.className = 'rd-box';
  el.innerHTML = `<p class="rd-now"></p><button type="button" class="rp-fish rd-play"></button>
    <p class="small muted">Clear here doesn't promise clear weather: far offshore, radar looks over low showers. Watch the sky.</p>
    <p class="small muted">Needs signal. Up to 4 MB every ${EVERY_MIN} minutes.</p>`;
  const now = el.querySelector('.rd-now'), btn = el.querySelector('.rd-play');
  btn.addEventListener('click', () => { st.playError = false; play(); });

  function status() {
    if (!supported) return { text: 'This browser can\'t show live radar. Try an up-to-date Chrome.', bad: true };
    if (!st.newest) return st.busy ? { text: 'Loading radar…' } : { text: 'No radar: no signal, or NOAA is not answering. Trying again every minute.', bad: true };
    if (clockBehind()) return { text: 'The clock on this device is wrong, so the radar\'s age can\'t be known. Set the clock.', bad: true };
    if (st.playing && !ageOf(st.newest, nowT()).old) return st.shown === st.newest || st.frames.size < 2 ? { text: `Radar ${clock(st.shown)} (newest)` } : { text: `Radar ${clock(st.shown)} (earlier)` };
    const a = ageOf(st.newest, nowT());
    if (a.gone) return { text: `No radar now: the last picture is from ${clock(st.newest)}, too old to show`, bad: true };
    if (a.old) return { text: `OLD radar, ${clock(st.newest)} (${a.text}). Storms have moved.`, bad: true };
    const l = st.bolts && ageOf(st.boltTime, nowT());
    return { text: `Radar ${clock(st.newest)}, ${a.text}${!l || l.gone ? '. Lightning did not load' : l.old ? `. Lightning is OLD, ${l.text}` : ''}`, bad: !l || l.old };
  }
  function ui() {
    const s = status();
    chip.hidden = !st.on; chip.classList.toggle('bad', !!s.bad);
    if (chip.textContent !== s.text) chip.textContent = s.text;
    el.hidden = !st.on;
    now.textContent = s.text; now.classList.toggle('bad', !!s.bad);
    btn.hidden = !st.newest || clockBehind() || ageOf(st.newest, nowT()).old; // an old storm isn't replayed as if it were now
    btn.textContent = st.playing ? '■ Stop' : '▶ Play the last 30 minutes';
    if (st.playError) now.textContent += '. The replay did not load.';
  }

  setInterval(() => {
    if (!st.on) return;
    if (!document.hidden && due()) check();
    if (st.playing && ageOf(st.newest, nowT()).old) stop();
    if (!st.playing) draw(); // the age counts up, and an old picture comes off, with or without signal
  }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.on) { draw(); if (due()) check(); } });
  window.addEventListener('online', () => { if (st.on && st.error) check(); });
  ui();

  return {
    swatches: RADAR_SWATCHES,
    start() { if (st.on) check(); },
    item: {
      id: 'radar', label: 'Rain radar and lightning', attach: el,
      get on() { return st.on; },
      get opacity() { return st.opacity; },
      setOn(v) {
        st.on = !!v; save();
        if (st.on) { show(st.newest); if (due()) check(); } else if (st.playing) stop();
        draw();
      },
      setOpacity(v) { st.opacity = Math.max(0.3, Math.min(1, v)); save(); draw(); },
    },
    /** Tap card rows: what the radar shows at a spot and the nearest ground strike. */
    tapRow(lon, lat) {
      const f = st.on && !clockBehind() && st.frames.get(st.newest), a = f && ageOf(st.newest, nowT());
      let h = '';
      if (f?.grid && !a.gone) {
        const i = cellIndex(f.grid, lon, lat), v = i < 0 ? -999 : f.grid.data[i] / 10;
        h += `<dt>Radar</dt><dd class="rd-tap">${rainWords(v)} <span class="small ${a.old ? 'rd-old' : 'muted'}">(${a.old ? 'OLD, ' : ''}${a.text})</span></dd>`;
      }
      if (st.on && st.bolts && !clockBehind() && !ageOf(st.boltTime, nowT()).gone) {
        let best = null, nm = Infinity;
        const far = Math.min((WINDOW.north - lat) * 60, (lat - WINDOW.south) * 60, ...[lon - WINDOW.west, WINDOW.east - lon].map((d) => d * 60 * Math.cos(lat * Math.PI / 180))); // nm to the edge of what we load
        for (let i = 0; i < st.bolts.length; i += 2) { const p = { lon: st.bolts[i], lat: st.bolts[i + 1] }, d = distanceNM({ lon, lat }, p); if (d < nm) { nm = d; best = p; } }
        h += `<dt>Lightning</dt><dd class="rd-bolt">${far <= 0 ? 'No data here' : best && nm <= Math.min(100, far) ? `Nearest strike ${nm < 10 ? nm.toFixed(1) : Math.round(nm)} nm ${compass(bearingDeg({ lon, lat }, best))}` : best && nm <= 100 ? `One ${Math.round(nm)} nm ${compass(bearingDeg({ lon, lat }, best))}, maybe closer ones past the edge of the data` : `None seen within ${Math.round(Math.min(100, far))} nm`} <span class="small muted">(30 min to ${clock(st.boltTime)}, ground strikes)</span></dd>`;
      }
      return h;
    },
  };
}

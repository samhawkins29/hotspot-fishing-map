// Two charts, one map: when the chart you picked doesn't come, the other one stands in (Samuel, Dec 27 2026: "Map taking
// forever to load on phone and never loading"; NOAA's chart server was taking calls and answering none of them).
//
// The other chart takes over only when it is really to be had for the spot on screen, so the map never swaps one hole for
// another. It then stays until you pick a chart, the app is opened again, or it has a hole itself: no flipping back and forth.
// One exception: the sharp chart, when that is the one you picked, comes back by itself once there is signal.
//
// initChartBackup({ map, ... }) -> { reset() }
//   on()          is a chart on the map at all?
//   showsSharp()  is it the sharp one?
//   pickedSharp() is the sharp one the one you picked?
//   noaaLate()    ms the NOAA chart has been incomplete; sharpHole() ms the sharp chart has had a hole
//   getSharp()    -> promise of the sharp chart (js/chart-sharp.js), fails when it can't be had
//   loading()     the sharp chart is wanted and its list of files isn't here yet
//   noaaURLs(tile) the addresses a piece of the NOAA chart may be saved under
//   show(sharp)   put that chart on the map -> is it standing in for the one you picked?
import { placeNote } from './chart-tiles.js';

const READY_MS = 3000;  // NOAA this late: get the sharp chart ready behind it
const SWAP_MS = 5000;   // and still not there now: show it. When NOAA's server is well a screen takes 1 to 3 s
const HOLE_MS = 3000;
const AGAIN_MS = 10000; // neither is to be had: look again after this
const NOTE_MS = 8000;
const GIVE_UP_MS = 30000; // no answer about the other chart: ask again later

/** The middle of the screen and four points towards its corners, as chart pieces of zoom z. */
function onScreen(map, z) {
  const { clientWidth: w, clientHeight: h } = map.getContainer(), n = 2 ** z, all = new Map();
  for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.75], [0.85, 0.75]]) {
    const { lng, lat } = map.unproject([w * fx, h * fy]), r = lat * Math.PI / 180;
    const t = { z, x: Math.floor((lng + 180) / 360 * n), y: Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n) };
    all.set(`${t.x}/${t.y}`, t);
  }
  return [...all.values()];
}

export function initChartBackup({ map, on, showsSharp, pickedSharp, noaaLate, sharpHole, getSharp, noaaURLs, loading = () => false, show }) {
  let busy = false, next = 0, turn = 0;
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const note = Object.assign(document.createElement('div'), { className: 'chart-wait chart-swap', hidden: true });
  note.setAttribute('role', 'status');
  map.getContainer().after(note);
  let noteOff = 0, loadingSince = 0;
  function say(text) {
    clearTimeout(noteOff);
    note.textContent = text; note.hidden = false; placeNote(note);
    noteOff = setTimeout(() => { note.hidden = true; }, NOTE_MS);
  }

  const inTime = (p) => Promise.race([p, wait(GIVE_UP_MS).then(() => { throw new Error('no answer'); })]);

  async function toSharp() {
    const mine = turn;
    await inTime(getSharp().then((sharp) => sharp.has(onScreen(map, sharp.zoom()))));
    const back = pickedSharp(); // nothing to wait for
    while (!back && mine === turn && noaaLate() && noaaLate() < SWAP_MS) await wait(200);
    if (mine !== turn || !on() || showsSharp() || !(back || noaaLate())) return; // NOAA came after all, or you picked something
    if (show(true)) say(navigator.onLine === false ? 'NOAA chart not saved here. Sharp chart is on' : 'NOAA isn\'t answering. Sharp chart is on');
  }
  async function toNoaa() {
    const mine = turn, z = Math.max(0, Math.round(map.getZoom() + 1)); // 256 px pieces: one zoom closer than the map
    const saved = globalThis.caches ? await Promise.all(noaaURLs(onScreen(map, z)[0]).map((u) => caches.match(u))) : [];
    if (!saved.some(Boolean)) throw new Error('not saved');
    // signal just back: the sharp chart fills its own holes, one by one. Leave it be if it can be had
    const coming = await Promise.race([getSharp().then((sharp) => sharp.has(onScreen(map, sharp.zoom()))).then(() => true, () => false), wait(HOLE_MS)]);
    if (coming) throw new Error('on its way');
    if (mine !== turn || !on() || !showsSharp() || !sharpHole()) return;
    if (show(false)) say('Sharp chart not saved here. NOAA chart is on');
  }
  setInterval(async () => {
    loadingSince = loading() && on() ? loadingSince || Date.now() : 0;
    if (loadingSince && Date.now() - loadingSince > 1500) { say('Chart loading…'); clearTimeout(noteOff); } else if (note.textContent === 'Chart loading…') note.hidden = true;
    if (!note.hidden) placeNote(note); // GPS or a Go To may have started since
    if (busy || document.hidden || !on() || Date.now() < next) return;
    const go = showsSharp() ? sharpHole() > HOLE_MS && toNoaa : (noaaLate() > READY_MS || (pickedSharp() && !loading() && navigator.onLine !== false)) && toSharp;
    if (!go) return;
    busy = true;
    try { await go(); } catch { next = Date.now() + AGAIN_MS; }
    busy = false;
  }, 500);
  window.addEventListener('online', () => { next = 0; });
  map.on('moveend', () => { next = 0; }); // another place may be saved
  /** You picked a chart yourself: whatever was going on no longer counts. */
  return { reset() { turn++; next = 0; clearTimeout(noteOff); note.hidden = true; } };
}

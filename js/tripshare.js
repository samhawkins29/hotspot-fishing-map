// "How was the trip?": a short trip report the angler can choose to share with us, fish or no fish.
// Off until they say yes. Nothing leaves the phone until they tap Send on a report, and only the
// cleaned report (js/trip-format.js) is kept or sent: no name, spots rounded on the phone.
// With no signal a report waits here and goes out later. Format, server and setup: docs/TRIP-REPORTS.md
//
// const trips = initTripShare(map, { sheet, url, getMyPosition, getCatches, getSpecies, getSuggested, scorePlace, placeInfo, satLoaded })
//   sheet: the Fish on! sheet (js/catchlog.js); url: '' = the whole thing stays off
//   scorePlace(lon, lat, ids) -> Promise<{ id: score | 'closed' | null }>, placeInfo(lon, lat) -> Promise<{ depth_ft, inshore }>
import { TRIP_SCHEMA, CONSENT, HOURS, GRID, MAX_PLACES, MAX_FISH, cleanTrip } from './trip-format.js';
import { distanceNM, formatLatLon } from './geo.js';

const YES_KEY = 'hotspot.trips.consent', KEY_KEY = 'hotspot.trips.key', BOX_KEY = 'hotspot.trips.v1', DRAFT_KEY = 'hotspot.trips.draft';
const SAME_SPOT_NM = 0.5, GPS_FRESH_MS = 120000, SEND_WAIT_MS = 20000;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const pad2 = (n) => String(n).padStart(2, '0');
const dayOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dayOf(d); };
const HOW = { troll: 'Trolling', bottom: 'Bottom', cast: 'Casting', live_bait: 'Live bait', other: 'Other' };
const WHY = { app: 'Hot spot on this map', own: 'My own spot', other: 'Other' };
const LONG = { 0.5: 'Under 1 hr', 1: '1 hr', 2: '2-3 hrs', 4: '4-5 hrs', 6: '6+ hrs' };

/** Today's logged catches, grouped into the spots they came from. */
export function spotsFromCatches(catches, date) {
  const out = [];
  for (const c of catches.filter((r) => r.time_local?.slice(0, 10) === date)) {
    let s = out.find((x) => distanceNM(x, c) < SAME_SPOT_NM);
    if (!s) { if (out.length >= MAX_PLACES) continue; s = newSpot(); s.lon = c.lon; s.lat = c.lat; out.push(s); }
    const id = String(c.species_id).startsWith('other:') ? 'other' : c.species_id;
    s.caught[id] = (s.caught[id] || 0) + (c.count || 1);
  }
  return out;
}
const newSpot = () => ({ lat: null, lon: null, lat2: null, lon2: null, hours: null, picked: null, caught: {} });

export function initTripShare(map, opts) {
  const { sheet, url } = opts;
  if (!url) return null;
  const names = () => new Map(opts.getSpecies().map((s) => [s.id, s.name]));
  const nameOf = (id) => (id === 'other' ? 'Other fish' : names().get(id) || id);
  const agreed = () => load(YES_KEY)?.v === CONSENT;
  const box = () => load(BOX_KEY) || []; // [{ trip, state: 'waiting' | 'sent' | 'deleting' | 'refused' }]
  const listeners = [];
  let draft = null, busy = false, note = '';

  const head = (t) => `<button class="close-btn" data-trip="close" aria-label="Close">✕</button><h2>${t}</h2>`;
  function show(html, keep) {
    const y = sheet.scrollTop;
    sheet.innerHTML = html;
    sheet.hidden = false;
    document.getElementById('info-sheet')?.setAttribute('hidden', '');
    sheet.scrollTop = keep ? y : 0;
  }
  const saveBox = (b) => { const ok = store(BOX_KEY, b.length ? b : null); listeners.forEach((f) => f()); return ok; };

  // ---- the ask ----
  function askView() {
    show(`${head('Help make the hot spots better')}
      <p>Tell us how your trips go, <b>fish or no fish</b>. We use the reports, with help from AI, to check the hot spots and improve them.</p>
      <ul class="ts-facts">
        <li><b>What we get:</b> the day, the fish you were after, how many you caught, how and how long you fished, why you picked the spot, about where, and the depth and our score there.</li>
        <li><b>Your spots:</b> rounded before they leave your phone, to about a quarter mile (an eighth in bays and rivers). Other users never see them.</li>
        <li><b>Never sent:</b> your name, your notes or the exact spot.</li>
        <li><b>You're in charge:</b> nothing goes until you tap Send on a trip. Stop, or delete what you sent, any time.</li>
      </ul>
      <button class="wide-btn cl-done" data-trip="yes">Yes, I'll share my trips</button>
      <button class="wide-btn" data-trip="close">No thanks</button>
      <p class="small muted">For ages 18 and up. <a href="privacy.html#trips" target="_blank" rel="noopener">Privacy details</a></p>`);
  }
  function agree() {
    const key = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (!load(KEY_KEY)) store(KEY_KEY, key);
    store(YES_KEY, { v: CONSENT, at: new Date().toISOString() });
    formView();
  }

  // ---- the report ----
  function startDraft(date = daysAgo(0)) {
    const spots = spotsFromCatches(opts.getCatches(), date);
    const caught = new Set(spots.flatMap((s) => Object.keys(s.caught)).filter((id) => id !== 'other'));
    return { date, fish: opts.getPicked().filter((id) => caught.has(id) || !caught.size).slice(0, 3), method: null, spots: spots.length ? spots : [newSpot()] };
  }
  const chips = (act, list, on, extra = '') => list.map(([v, t]) => `<button class="ts-chip" data-trip="${act}" data-v="${esc(v)}" ${extra} aria-pressed="${on(v)}">${esc(t)}</button>`).join('');
  const whereText = (s, end) => { const la = end ? s.lat2 : s.lat, lo = end ? s.lon2 : s.lon; return la == null ? '' : formatLatLon(la, lo); };

  function spotHTML(s, i) {
    const many = draft.spots.length > 1, troll = draft.method === 'troll';
    const ids = [...new Set([...draft.fish, ...Object.keys(s.caught)])];
    const where = (end) => `<div class="ts-where"><span>${troll ? `<b>${end ? 'Lines in' : 'Lines out'}:</b> ` : ''}${whereText(s, end) ? `✓ ${esc(whereText(s, end))}` : '<span class="muted">Not set</span>'}</span>
        <button class="cl-small" data-trip="gps" data-i="${i}" data-end="${end ? 1 : ''}">I'm here now</button>
        <button class="cl-small" data-trip="map" data-i="${i}" data-end="${end ? 1 : ''}">Pick on map</button></div>`;
    return `<fieldset class="ts-spot"><legend>${many ? `Spot ${i + 1}` : 'Where you fished'}</legend>
      ${where(false)}${troll ? where(true) : ''}
      ${ids.map((id) => `<div class="cl-row cl-count"><span>${esc(nameOf(id))}</span>
        <button class="cl-step" data-trip="less" data-i="${i}" data-v="${esc(id)}" aria-label="One less ${esc(nameOf(id))}">−</button><strong>${s.caught[id] || 0}</strong>
        <button class="cl-step" data-trip="more" data-i="${i}" data-v="${esc(id)}" aria-label="One more ${esc(nameOf(id))}">+</button></div>`).join('')}
      ${ids.length ? '<p class="small">Caught none? Leave it at 0. That helps just as much.</p>' : ''}
      <p class="ts-q">How long?</p><div class="ts-chips">${chips('hours', HOURS.map((h) => [h, LONG[h]]), (v) => s.hours === v, `data-i="${i}"`)}</div>
      <p class="ts-q">Why there?</p><div class="ts-chips">${chips('picked', Object.entries(WHY), (v) => s.picked === v, `data-i="${i}"`)}</div>
      ${many ? `<button class="cl-small ts-drop" data-trip="drop" data-i="${i}">Remove this spot</button>` : ''}</fieldset>`;
  }
  function missing() {
    if (!draft.fish.length) return 'Pick the fish you were after.';
    if (!draft.method) return 'Pick how you fished.';
    for (const [i, s] of draft.spots.entries()) {
      const at = draft.spots.length > 1 ? ` for spot ${i + 1}` : '';
      if (s.lat == null) return `Set where you fished${at}.`;
      if (draft.method === 'troll' && s.lat2 == null) return `Set where you brought the lines in${at}.`;
      if (!s.hours) return `Pick how long${at}.`;
      if (!s.picked) return `Pick why you fished there${at}.`;
    }
    return '';
  }
  function formView(keep) {
    draft ||= load(DRAFT_KEY) || startDraft();
    store(DRAFT_KEY, draft);
    const c = map.getCenter(), s0 = draft.spots[0];
    const near = [...new Set([...draft.fish, ...opts.getPicked(), ...opts.getSuggested(s0.lon ?? c.lng, s0.lat ?? c.lat)])].slice(0, Math.max(6, draft.fish.length));
    const rest = opts.getSpecies().filter((s) => !near.includes(s.id));
    const n = box().filter((x) => x.state !== 'deleting').length;
    show(`${head('How was the trip?')}
      <div class="ts-chips">${chips('date', [[daysAgo(0), 'Today'], [daysAgo(1), 'Yesterday'], [daysAgo(2), '2 days ago']], (v) => v === draft.date)}</div>
      <p class="ts-q">What were you after?</p>
      <div class="ts-chips">${chips('fish', near.map((id) => [id, nameOf(id)]), (v) => draft.fish.includes(v))}
        <select class="ts-chip" id="ts-more" aria-label="Another fish"><option value="">Another fish…</option>${rest.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></div>
      <p class="ts-q">How did you fish?</p><div class="ts-chips">${chips('method', Object.entries(HOW), (v) => v === draft.method)}</div>
      ${draft.spots.map(spotHTML).join('')}
      ${draft.spots.length < MAX_PLACES ? '<button class="wide-btn" data-trip="add">+ Another spot</button>' : ''}
      <p class="ts-note" role="status">${esc(note)}</p>
      <button class="wide-btn cl-done" data-trip="send">Send</button>
      <div class="cl-row"><button class="cl-small" data-trip="peek">See exactly what is sent</button><button class="cl-small" data-trip="mine">Sent trips (${n})</button></div>`, keep);
    note = '';
  }

  /** The report as it will be sent: rounded and cleaned. Scores and depth are read at the exact spot first, on the phone. */
  async function build() {
    const places = [];
    for (const s of draft.spots) {
      const ids = [...new Set([...draft.fish, ...Object.keys(s.caught).filter((id) => s.caught[id] > 0)])].slice(0, MAX_FISH);
      const info = await opts.placeInfo(s.lon, s.lat).catch(() => ({}));
      const scores = await opts.scorePlace(s.lon, s.lat, ids.filter((id) => id !== 'other'), Number(draft.date.slice(5, 7))).catch(() => ({}));
      const troll = draft.method === 'troll';
      places.push({
        lat: s.lat, lon: s.lon, lat2: troll ? s.lat2 : null, lon2: troll ? s.lon2 : null, grid: troll ? GRID.troll : info.inshore ? GRID.inshore : GRID.open,
        hours: s.hours, picked: s.picked, method: draft.method, depth_ft: info.depth_ft ?? null,
        fish: ids.map((id) => ({ id, target: draft.fish.includes(id), caught: s.caught[id] || 0, score: scores[id] ?? null })),
      });
    }
    return cleanTrip({ schema: TRIP_SCHEMA, id: draft.id ||= crypto.randomUUID(), date: draft.date, rules: await rulesHash(), sat: !!opts.satLoaded(), consent: CONSENT, places });
  }
  let hash = null;
  async function rulesHash() {
    try {
      hash ||= [...new Uint8Array(await crypto.subtle.digest('SHA-256', await (await fetch('data/hotspot-rules.json')).arrayBuffer()))].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('');
    } catch { /* not saved for offline yet: sent without it */ }
    return hash;
  }

  async function send() {
    if (busy) return;
    note = missing();
    if (note) { formView(true); sheet.querySelector('.ts-note').scrollIntoView({ block: 'center' }); return; }
    busy = true;
    sheet.querySelector('[data-trip="send"]').textContent = 'Saving…';
    try {
      const trip = await build();
      if (!trip) { note = 'That spot is outside Florida waters, so it can\'t be used.'; formView(true); return; }
      if (!saveBox([...box(), { trip, state: 'waiting' }])) { note = 'This phone is out of storage, so the report was not saved.'; formView(true); return; }
      draft = null; store(DRAFT_KEY, null);
      thanksView(trip.id);
      await flush();
      if (sheet.querySelector('.ts-thanks')) thanksView(trip.id);
    } finally { busy = false; }
  }
  function thanksView(id) {
    const s = box().find((x) => x.trip.id === id)?.state;
    show(`${head(s === 'sent' ? '✓ Sent. Thank you!' : '✓ Saved. Thank you!')}
      <p class="ts-thanks">${s === 'sent' ? 'Your report will be used to check the hot spots.' : s === 'refused' ? 'It could not be sent. It is still on this phone.' : 'It goes out by itself the next time you open the app with signal.'}</p>
      <button class="wide-btn cl-done" data-trip="close">Done</button>
      <button class="wide-btn" data-trip="mine">Sent trips</button>`);
  }

  const lineOf = (p) => p.fish.filter((f) => f.target || f.caught).map((f) => `${nameOf(f.id)} ${f.caught}`).join(', ');
  function mineView() {
    const rows = box().filter((x) => x.state !== 'deleting').reverse(), gone = box().some((x) => x.state === 'deleting');
    const said = { waiting: 'Waiting for signal', sent: 'Sent', refused: 'Not accepted, only on this phone' };
    show(`${head('Sent trips')}
      ${rows.length ? `<ul class="cl-list">${rows.map(({ trip, state }) => `<li class="ts-row"><span><b>${esc(new Date(`${trip.date}T12:00`).toLocaleDateString([], { month: 'short', day: 'numeric' }))}</b> · ${esc(said[state])}<br><span class="small">${esc(trip.places.map(lineOf).join(' · '))}</span></span>
        <button class="cl-small" data-trip="del" data-v="${esc(trip.id)}">Delete</button></li>`).join('')}</ul>` : '<p class="muted">No trips sent from this phone.</p>'}
      ${gone ? '<p class="small" role="status">Deleted trips are removed from our records the next time you have signal.</p>' : ''}
      <button class="wide-btn" data-trip="${agreed() ? 'form' : 'open'}">Report a trip</button>
      ${rows.length ? '<button class="wide-btn" data-trip="delall">Delete everything I sent</button>' : ''}
      ${agreed() ? '<button class="wide-btn" data-trip="stop">Stop sharing</button>' : '<p class="small">Sharing is off.</p>'}
      <p class="small muted">Clearing this site's data also loses the code that lets this phone delete its trips. Delete them first.</p>`);
  }
  async function peek() {
    note = missing();
    if (note) { formView(true); return; }
    const t = await build();
    show(`${head('Exactly what is sent')}<p class="small">This, plus a random code that lets only this phone delete it. No name. The spots are already rounded.</p>
      <pre class="ts-raw">${esc(JSON.stringify(t, null, 1))}</pre><button class="wide-btn cl-done" data-trip="form">Back</button>`);
  }

  // ---- sending ----
  async function post(path, body) {
    const r = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: load(KEY_KEY), ...body }), credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(SEND_WAIT_MS) });
    return r.status;
  }
  let going = null;
  /** Send what waits. Safe to call often: the server keeps one copy of each report. */
  function flush() {
    going ||= (async () => {
      for (const { trip, state } of box()) {
        if (state !== 'waiting' && state !== 'deleting') continue;
        if (state === 'waiting' && !agreed()) continue;
        let code;
        try { code = await post(state === 'waiting' ? '/v1/trips' : '/v1/delete', state === 'waiting' ? { trip } : { id: trip.id }); } catch { break; } // no signal: next time
        const b = box(), x = b.find((y) => y.trip.id === trip.id);
        if (!x) continue;
        if (state === 'deleting') { if (code === 200) saveBox(b.filter((y) => y !== x)); continue; }
        if (x.state !== 'waiting') continue; // deleted while it was on its way: the delete goes next time
        if (code === 200) x.state = 'sent'; else if (code === 409 || code === 422) x.state = 'refused'; else break; // busy or too many today
        saveBox(b);
      }
    })().finally(() => { going = null; });
    return going;
  }
  function drop(all, id) {
    // a waiting report may already have reached us on a weak signal, so it is deleted there too
    saveBox(box().map((x) => (all || x.trip.id === id ? { ...x, state: 'deleting' } : x)));
    mineView();
    Promise.resolve(going).then(flush).then(() => { if (!sheet.hidden && sheet.querySelector('[data-trip="del"], [data-trip="stop"]')) mineView(); });
  }
  window.addEventListener('online', () => flush());
  if (box().some((x) => x.state === 'waiting' || x.state === 'deleting')) setTimeout(flush, 8000); // after the map has had the signal

  // ---- picking a spot ----
  async function useGps(i, end) {
    const p = opts.getMyPosition();
    let at = p && (!p.t || Date.now() - p.t < GPS_FRESH_MS) ? p : null;
    at ||= await new Promise((done) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((g) => done({ lon: g.coords.longitude, lat: g.coords.latitude }), () => done(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }) : done(null)));
    if (!draft?.spots[i]) return;
    if (at) setSpot(i, end, at.lon, at.lat); else note = 'No GPS fix. Pick it on the map instead.';
    if (!sheet.hidden) formView(true);
  }
  function setSpot(i, end, lon, lat) { const s = draft.spots[i]; if (end) { s.lon2 = lon; s.lat2 = lat; } else { s.lon = lon; s.lat = lat; } }
  function pickOnMap(i, end) {
    sheet.hidden = true;
    document.querySelector('.ts-pick')?.remove();
    const s = draft.spots[i], lon = end ? s.lon2 ?? s.lon : s.lon, lat = end ? s.lat2 ?? s.lat : s.lat;
    if (lon != null) map.jumpTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), 10) });
    const el = document.createElement('div');
    el.className = 'ts-pick';
    el.innerHTML = '<span class="ts-cross" aria-hidden="true"></span><div class="ts-bar"><p>Move the map until the cross is on your spot.</p><button class="wide-btn cl-done">Use this spot</button><button class="wide-btn">Cancel</button></div>';
    document.body.appendChild(el);
    const box = map.getContainer().getBoundingClientRect(), mid = map.project(map.getCenter()), cross = el.querySelector('.ts-cross');
    cross.style.left = `${box.left + mid.x}px`; cross.style.top = `${box.top + mid.y}px`;
    const [use, no] = el.querySelectorAll('button');
    const back = () => { el.remove(); formView(true); };
    use.addEventListener('click', () => { const c = map.getCenter(); setSpot(i, end, c.lng, c.lat); back(); });
    no.addEventListener('click', back);
    use.focus({ preventScroll: true });
  }

  sheet.addEventListener('change', (e) => {
    if (e.target.id !== 'ts-more' || !e.target.value) return;
    draft.fish.push(e.target.value); formView(true);
  });
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('[data-trip]');
    if (!b) return;
    const act = b.dataset.trip, v = b.dataset.v, i = Number(b.dataset.i), s = draft?.spots[i];
    if (act === 'close') sheet.hidden = true;
    else if (act === 'yes') agree();
    else if (act === 'open') open();
    else if (act === 'form') formView();
    else if (act === 'mine') mineView();
    else if (act === 'peek') peek();
    else if (act === 'send') send();
    else if (act === 'del') drop(false, v);
    else if (act === 'delall') { if (b.dataset.sure) drop(true); else { b.dataset.sure = '1'; b.textContent = 'Tap again to delete them all'; } }
    else if (act === 'stop') {
      store(YES_KEY, null);
      saveBox(box().map((x) => (x.state === 'waiting' ? { ...x, state: 'deleting' } : x))); // not sent yet: never will be
      draft = null; store(DRAFT_KEY, null);
      mineView(); flush();
    } else if (!draft) return;
    else {
      if (act === 'gps') { b.textContent = 'Finding you…'; useGps(i, !!b.dataset.end); return; }
      if (act === 'map') { pickOnMap(i, !!b.dataset.end); return; }
      if (act === 'date') { const keep = draft.fish, how = draft.method; draft = startDraft(v); if (keep.length) draft.fish = keep; draft.method = how; }
      if (act === 'fish') draft.fish = draft.fish.includes(v) ? draft.fish.filter((x) => x !== v) : [...draft.fish, v];
      if (act === 'method') draft.method = v;
      if (act === 'hours') s.hours = Number(v);
      if (act === 'picked') s.picked = v;
      if (act === 'more') s.caught[v] = Math.min(500, (s.caught[v] || 0) + 1);
      if (act === 'less') s.caught[v] = Math.max(0, (s.caught[v] || 0) - 1);
      if (act === 'add') draft.spots.push(newSpot());
      if (act === 'drop') draft.spots.splice(i, 1);
      formView(true);
    }
  });

  function open() {
    if (!agreed()) { askView(); return; }
    const d = load(DRAFT_KEY); // a half-filled report from an earlier day is no use
    draft = d && d.date >= daysAgo(2) && d.spots?.length ? d : startDraft();
    formView();
  }
  return { open, flush, onChange: (f) => listeners.push(f), get waiting() { return box().filter((x) => x.state === 'waiting').length; } };
}

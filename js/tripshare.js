// "How was the trip?": a short trip report the angler can choose to share with us, fish or no fish.
// Off until they say yes. Nothing leaves the phone until they tap Send on a report, and only the
// cleaned report (js/trip-format.js) is kept or sent: no name, spots rounded on the phone.
// With no signal a report waits here and goes out later. Format, server and setup: docs/TRIP-REPORTS.md
//
// const trips = initTripShare(map, { sheet, url, getMyPosition, getCatches, getSpecies, getPicked, getSuggested, scorePlace, placeInfo })
//   sheet: the Fish on! sheet (js/catchlog.js); url: '' = the whole thing stays off
//   scorePlace(lon, lat, ids) -> Promise<{ scores: { id: score | 'closed' | null }, sat: was water temperature loaded }>, placeInfo(lon, lat) -> Promise<{ depth_ft, inshore }>
import { TRIP_SCHEMA, CONSENT, HOURS, GRID, MAX_PLACES, MAX_FISH, cleanTrip } from './trip-format.js';
import { distanceNM, formatLatLon } from './geo.js';

const YES_KEY = 'hotspot.trips.consent', KEY_KEY = 'hotspot.trips.key', BOX_KEY = 'hotspot.trips.v1', DRAFT_KEY = 'hotspot.trips.draft';
const SAME_SPOT_NM = 0.5, GPS_FRESH_MS = 120000, SEND_WAIT_MS = 20000, READ_WAIT_MS = 6000;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const pad2 = (n) => String(n).padStart(2, '0');
const dayOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dayOf(d); };
const HOW = { troll: 'Trolling', bottom: 'Bottom', cast: 'Casting', live_bait: 'Live bait', other: 'Other' };
const WHY = { app: 'Hot spot on this map', own: 'My own spot', other: 'Other' };
const LONG = { 0.5: 'Under 1 hr', 1: '1 hr', 2: '2-3 hrs', 4: '4-5 hrs', 6: '6+ hrs' };

/** Adds the day's logged catches that no report has used yet to the draft's spots, grouped by where they came from. */
export function addCatches(draft, catches, used = new Set()) {
  for (const c of catches) {
    if (c.time_local?.slice(0, 10) !== draft.date || used.has(c.id) || draft.catches.includes(c.id)) continue;
    let s = draft.spots.find((x) => x.lat != null && distanceNM(x, c) < SAME_SPOT_NM) || draft.spots.find((x) => x.lat == null && !Object.keys(x.caught).length);
    if (!s) { if (draft.spots.length >= MAX_PLACES) continue; s = newSpot(); draft.spots.push(s); }
    if (s.lat == null) { s.lon = c.lon; s.lat = c.lat; }
    const id = String(c.species_id).startsWith('other:') ? 'other' : c.species_id;
    s.caught[id] = (s.caught[id] || 0) + (c.count || 1);
    draft.catches.push(c.id);
  }
  return draft;
}
const newSpot = () => ({ lat: null, lon: null, lat2: null, lon2: null, fish: [], method: null, hours: null, picked: null, caught: {} });
/** p, or null when it takes too long: a stuck download must not keep a report from being saved. */
const within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((done) => setTimeout(() => done(null), ms))]);

export function initTripShare(map, opts) {
  const { sheet, url } = opts;
  if (!url) return null;
  const names = () => new Map(opts.getSpecies().map((s) => [s.id, s.name]));
  const nameOf = (id) => (id === 'other' ? 'Other fish' : names().get(id) || id);
  const agreed = () => load(YES_KEY)?.v === CONSENT;
  const box = () => load(BOX_KEY) || []; // [{ trip, state: 'waiting' | 'sent' | 'deleting' | 'refused', catches: [ids of the logged catches in it, never sent] }]
  const kept = () => box().filter((x) => x.state !== 'deleting');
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
      ${kept().length ? `<button class="wide-btn" data-trip="mine">Trips I sent before (${kept().length})</button>` : ''}
      <p class="small muted">For ages 18 and up. <a href="privacy.html#trips" target="_blank" rel="noopener">Privacy details</a></p>`);
  }
  function agree() {
    const key = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (!load(KEY_KEY)) store(KEY_KEY, key);
    store(YES_KEY, { v: CONSENT, at: new Date().toISOString() });
    formView();
  }

  // ---- the report ----
  const used = () => new Set(kept().flatMap((x) => x.catches || []));
  const startDraft = (date = daysAgo(0)) => addCatches({ date, edited: false, catches: [], spots: [newSpot()] }, opts.getCatches(), used());
  const chips = (act, list, on, extra = '') => list.map(([v, t]) => `<button class="ts-chip" data-trip="${act}" data-v="${esc(v)}" ${extra} aria-pressed="${on(v)}">${esc(t)}</button>`).join('');
  const whereText = (s, end) => { const la = end ? s.lat2 : s.lat, lo = end ? s.lon2 : s.lon; return la == null ? '' : formatLatLon(la, lo); };

  function spotHTML(s, i) {
    const many = draft.spots.length > 1, troll = s.method === 'troll';
    const ids = [...new Set([...s.fish, ...Object.keys(s.caught)])];
    const where = (end) => `<div class="ts-where"><span>${troll ? `<b>${end ? 'Lines in' : 'Lines out'}:</b> ` : ''}${whereText(s, end) ? `✓ ${esc(whereText(s, end))}` : '<span class="muted">Not set</span>'}</span>
        <button class="cl-small" data-trip="gps" data-i="${i}" data-end="${end ? 1 : ''}">I'm here now</button>
        <button class="cl-small" data-trip="map" data-i="${i}" data-end="${end ? 1 : ''}">Pick on map</button></div>`;
    // no fish is picked for them: a zero only means something for a fish they say they were after, at this spot
    const c = map.getCenter(), mine = `data-i="${i}"`;
    const near = [...new Set([...s.fish, ...Object.keys(s.caught), ...draft.spots.flatMap((x) => x.fish), ...opts.getPicked(), ...opts.getSuggested(s.lon ?? c.lng, s.lat ?? c.lat)])].filter((id) => id !== 'other').slice(0, Math.max(6, s.fish.length));
    const rest = opts.getSpecies().filter((x) => !near.includes(x.id));
    return `<fieldset class="ts-spot"><legend>${many ? `Spot ${i + 1}` : 'Your spot'}</legend>
      <p class="ts-q">What were you after${many ? ' here' : ''}?</p>
      <div class="ts-chips">${chips('fish', near.map((id) => [id, nameOf(id)]), (v) => s.fish.includes(v), mine)}
        <select class="ts-chip ts-more" ${mine} aria-label="Another fish"><option value="">Another fish…</option>${rest.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>
      <p class="ts-q">How did you fish?</p><div class="ts-chips">${chips('method', Object.entries(HOW), (v) => v === s.method, mine)}</div>
      <p class="ts-q">Where?</p>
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
    for (const [i, s] of draft.spots.entries()) {
      const at = draft.spots.length > 1 ? ` for spot ${i + 1}` : '';
      if (!s.fish.length) return `Pick the fish you were after${at}.`;
      if (!s.method) return `Pick how you fished${at}.`;
      if (s.lat == null) return `Set where you fished${at}.`;
      if (s.method === 'troll' && s.lat2 == null) return `Set where you brought the lines in${at}.`;
      if (!s.hours) return `Pick how long${at}.`;
      if (!s.picked) return `Pick why you fished there${at}.`;
    }
    return '';
  }
  function formView(keep) {
    draft ||= startDraft();
    if (draft.edited) store(DRAFT_KEY, draft);
    const again = kept().some((x) => x.trip.date === draft.date);
    show(`${head('How was the trip?')}
      <div class="ts-chips">${chips('date', [[daysAgo(0), 'Today'], [daysAgo(1), 'Yesterday'], [daysAgo(2), '2 days ago']], (v) => v === draft.date)}</div>
      ${again ? '<p class="ts-again">You already sent a trip for this day. Send another only for a different trip.</p>' : ''}
      ${draft.spots.map(spotHTML).join('')}
      ${draft.spots.length < MAX_PLACES ? '<button class="wide-btn" data-trip="add">+ Another spot</button>' : ''}
      <p class="ts-note" role="status">${esc(note)}</p>
      <button class="wide-btn cl-done" data-trip="send">Send</button>
      <div class="cl-row"><button class="cl-small" data-trip="peek">See exactly what is sent</button><button class="cl-small" data-trip="mine">Sent trips (${kept().length})</button></div>`, keep);
    note = '';
  }

  /** The report as it will be sent: rounded and cleaned. Scores and depth are read at the exact spot first, on the phone. */
  async function build() {
    const d = draft;
    let sat = false;
    const places = await Promise.all(d.spots.map(async (s) => {
      const ids = [...new Set([...s.fish, ...Object.keys(s.caught).filter((id) => s.caught[id] > 0)])].slice(0, MAX_FISH), troll = s.method === 'troll';
      const [info, read] = await Promise.all([within(opts.placeInfo(s.lon, s.lat), READ_WAIT_MS), within(opts.scorePlace(s.lon, s.lat, ids.filter((id) => id !== 'other'), Number(d.date.slice(5, 7))), READ_WAIT_MS)]);
      if (read?.sat) sat = true;
      return {
        lat: s.lat, lon: s.lon, lat2: troll ? s.lat2 : null, lon2: troll ? s.lon2 : null, grid: troll ? GRID.troll : info?.inshore ? GRID.inshore : GRID.open,
        hours: s.hours, picked: s.picked, method: s.method, depth_ft: info?.depth_ft ?? null,
        fish: ids.map((id) => ({ id, target: s.fish.includes(id), caught: s.caught[id] || 0, score: read?.scores[id] ?? null })),
      };
    }));
    return cleanTrip({ schema: TRIP_SCHEMA, id: d.id ||= crypto.randomUUID(), date: d.date, rules: await within(rulesHash(), READ_WAIT_MS), sat, consent: CONSENT, places });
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
      const from = draft.catches, trip = await build();
      if (!trip) { note = 'That spot is outside Florida waters, so it can\'t be used.'; formView(true); return; }
      if (!saveBox([...box().filter((x) => x.trip.id !== trip.id), { trip, state: 'waiting', catches: from }])) { note = 'This phone is out of storage, so the report was not saved.'; formView(true); return; }
      draft = null; store(DRAFT_KEY, null);
      const shown = !sheet.hidden; // closed while it was saving: leave it closed
      if (shown) thanksView(trip.id);
      await flush();
      if (!sheet.hidden && sheet.querySelector('.ts-thanks')) thanksView(trip.id);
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
    const rows = kept().reverse(), gone = box().some((x) => x.state === 'deleting');
    const said = { waiting: 'Waiting for signal', sent: 'Sent', refused: 'Not accepted, only on this phone' };
    show(`${head('Sent trips')}<div class="ts-mine"></div>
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
  const next = (done) => { // deletes first, so nothing can hold them up
    const b = box().filter((x) => !done.has(x.trip.id + x.state));
    return b.find((x) => x.state === 'deleting') || (agreed() ? b.find((x) => x.state === 'waiting') : null);
  };
  async function sendWaiting() {
    const done = new Set();
    for (let x = next(done); x; x = next(done)) { // read again each time: Stop, Delete or another tab may have changed it
      const { trip, state } = x;
      done.add(trip.id + state);
      let code;
      try { code = await post(state === 'waiting' ? '/v1/trips' : '/v1/delete', state === 'waiting' ? { trip } : { id: trip.id }); } catch { return; } // no signal: next time
      if (state === 'deleting') { if (code === 200) saveBox(box().filter((y) => y.trip.id !== trip.id)); else return; continue; }
      const to = code === 200 ? 'sent' : [409, 410, 422].includes(code) ? 'refused' : null;
      if (!to) return; // busy, or too many today: next time
      saveBox(box().map((y) => (y.trip.id === trip.id && y.state === 'waiting' ? { ...y, state: to } : y))); // deleted while it was on its way: the delete goes next
    }
  }
  let going = null, more = false;
  /** Send what waits, in one tab at a time. Safe to call often: the server keeps one copy of each report. */
  function flush() {
    if (going) { more = true; return going; }
    going = (async () => { do { more = false; await (navigator.locks ? navigator.locks.request('hotspot-trips', sendWaiting) : sendWaiting()); } while (more); })().finally(() => { going = null; });
    return going;
  }
  const refreshMine = () => { if (!sheet.hidden && sheet.querySelector('.ts-mine')) mineView(); };
  function drop(all, id) {
    // a waiting report may already have reached us on a weak signal, so it is deleted there too
    const ok = saveBox(box().map((x) => (all || x.trip.id === id ? { trip: { id: x.trip.id }, state: 'deleting' } : x)));
    mineView();
    if (!ok) sheet.insertAdjacentHTML('beforeend', '<p class="ts-note" role="alert">This phone is out of storage, so that did not work. Free some space and try again.</p>');
    flush().then(refreshMine);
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
  function setSpot(i, end, lon, lat) { const s = draft.spots[i]; draft.edited = true; if (end) { s.lon2 = lon; s.lat2 = lat; } else { s.lon = lon; s.lat = lat; } }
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
    if (!e.target.classList.contains('ts-more') || !e.target.value || !draft) return;
    draft.spots[Number(e.target.dataset.i)].fish.push(e.target.value); draft.edited = true; formView(true);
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
      saveBox(box().map((x) => (x.state === 'waiting' ? { trip: { id: x.trip.id }, state: 'deleting' } : x))); // not sent yet: never will be
      draft = null; store(DRAFT_KEY, null);
      mineView(); flush().then(refreshMine);
    } else if (!draft) return;
    else {
      if (act === 'gps') { b.textContent = 'Finding you…'; useGps(i, !!b.dataset.end); return; }
      if (act === 'map') { pickOnMap(i, !!b.dataset.end); return; }
      if (act === 'date') { // another day's logged catches don't belong in it; what was typed in by hand stays
        if (!draft.edited || draft.catches.length) draft = startDraft(v); else { draft.date = v; addCatches(draft, opts.getCatches(), used()); }
        formView(true); return;
      }
      draft.edited = true;
      if (act === 'fish') s.fish = s.fish.includes(v) ? s.fish.filter((x) => x !== v) : [...s.fish, v];
      if (act === 'method') s.method = v;
      if (act === 'hours') s.hours = Number(v);
      if (act === 'picked') s.picked = v;
      if (act === 'more') s.caught[v] = Math.min(500, (s.caught[v] || 0) + 1);
      if (act === 'less') s.caught[v] = Math.max(0, (s.caught[v] || 0) - 1);
      if (act === 'add') draft.spots.push({ ...newSpot(), method: draft.spots.at(-1).method });
      if (act === 'drop') draft.spots.splice(i, 1);
      formView(true);
    }
  });

  function open() {
    if (!agreed()) { askView(); return; }
    const d = load(DRAFT_KEY); // a half-filled report from an earlier day is no use
    draft = d?.edited && d.date >= daysAgo(2) && d.date <= daysAgo(0) && d.spots?.length ? addCatches(d, opts.getCatches(), used()) : startDraft();
    formView();
  }
  return { open, flush, onChange: (f) => listeners.push(f), get waiting() { return box().filter((x) => x.state === 'waiting').length; } };
}

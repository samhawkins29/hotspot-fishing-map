// Float plan (Plan > Float plan): tell someone ashore where you're going, who's aboard
// and when you'll be back, and what to do if you're late. There is no server: the app writes the
// message and opens your own email or text app with it filled in (or Android's share list). You press
// Send there. "We're back" sends the all-clear the same way.
//
// const fp = initFloatPlan({ map, getMyPosition, getRoute, getTrip });
//   getMyPosition() -> { lon, lat } | null
//   getRoute() -> route plan ({ points:[{lon,lat,name}], totalNm, stops, runIn }) when the trolling route is on, else null
//   getTrip() -> trip prep plan from localStorage 'hotspot.tripprep.v1' ({ date, regionName, fishNames, kind, day }) or null;
//     day (js/dayplan.js) = { text, leaveAt, backAt, fromName, fish } fills the times, where and the hour by hour plan
//   fp.open(), fp.close(), fp.toggle()
//
// Boat, crew and contact are remembered on this device; the trip part (times, where) is kept until its
// back-by day has passed, then starts fresh.
// What goes in follows the US Coast Guard float plan form (boat description, people, safety gear,
// where and when, what to do if overdue). Privacy: nothing leaves the device unless you send it.
import { formatLatLon } from './geo.js';
import { placeName } from './ramps.js';
import { INLETS, DEFAULT_INLET, fromLabel, pickedInlet, portById, portsFor } from './inlets.js';
import { floridaZone } from './solunar.js';
import { distNM } from './ramps-engine.js';

const STORE = 'hotspot.floatplan.v1';
const TRIP_KEY = 'hotspot.tripprep.v1';
const OVERDUE_GRACE_H = 1;
const POSITION_OLD_MS = 10 * 60e3;
const MAP_NEAR_NM = 120; // the middle of the map counts as where you're going only this close to where you leave from
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');

// <input type="datetime-local"> value for a Date (local time)
export const toLocalInput = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
export function fromLocalInput(v) { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d : null; }
export function niceTime(d, timeZone = undefined) {
  if (!d) return '';
  return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone });
}
// Destin is an hour behind Jacksonville, so every time in the message names its clock: the one where you leave from.
export const zoneName = (tz) => (tz === 'America/Chicago' ? 'Central time' : tz ? 'Eastern time' : '');
/** The clock on the wall in that zone now, as a Date in this device's own time (like the typed times). */
export const wallNow = (tz, now = new Date()) => (tz ? new Date(now.toLocaleString('en-US', { timeZone: tz })) : new Date(now));

/** Trip defaults for today: leave at the next quarter hour, back 9 hours later. */
export function tripDefaults(now = new Date()) {
  const leave = new Date(now);
  leave.setSeconds(0, 0);
  leave.setMinutes(Math.ceil(leave.getMinutes() / 15) * 15);
  const back = new Date(leave.getTime() + 9 * 3600e3);
  return { leave: toLocalInput(leave), back: toLocalInput(back), where: '', from: '' };
}

export const FIELDS = {
  contact: [['toName', 'Their name', 'e.g. Sarah'], ['toEmail', 'Their email', 'name@example.com', 'email'], ['toPhone', 'Their mobile (for a text)', '904 555 0123', 'tel']],
  boat: [['boatName', 'Boat name', 'e.g. Reel Time'], ['boatDesc', 'Make, length, hull and top colors', 'e.g. 23 ft Contender, white hull, blue T-top'],
    ['boatReg', 'Registration number', 'FL 1234 AB'], ['engines', 'Engines and fuel', 'e.g. Twin 200 Yamaha, 120 gal'],
    ['gear', 'Radio and safety gear', 'e.g. VHF ch 16, EPIRB, life raft']],
  crew: [['skipper', 'Captain', 'Your name'], ['skipperPhone', 'Captain\'s cell', '904 555 0100', 'tel'], ['crew', 'Everyone else aboard', 'Names, one per line or with commas']],
};

/** The message text. Pure: give it the saved plan and a few extras (tested in dev/trip-check.mjs). */
export function buildMessage(p, { now = new Date(), position = null, back = false } = {}) {
  const leave = fromLocalInput(p.leave), ret = fromLocalInput(p.back);
  const who = p.boatName ? `the ${p.boatName}` : 'our boat', z = p.tz ? ` ${zoneName(p.tz)}` : '';
  if (back) {
    return {
      subject: `Back safe: ${p.boatName || 'boat'} ${niceTime(now, p.tz)}${z}`,
      body: `We're back safe${p.from ? ` at ${p.from}` : ''} as of ${niceTime(now, p.tz)}${z}. You can stand down on our float plan.\n\n${p.skipper || ''}`.trim(),
    };
  }
  const crew = String(p.crew || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const aboard = [p.skipper ? `${p.skipper} (captain${p.skipperPhone ? `, cell ${p.skipperPhone}` : ''})` : (p.skipperPhone ? `Captain's cell ${p.skipperPhone}` : ''), ...crew].filter(Boolean);
  const lateBy = ret ? new Date(ret.getTime() + OVERDUE_GRACE_H * 3600e3) : null;
  const L = [];
  L.push(`${p.toName ? `${p.toName}, here` : 'Here'} is our float plan for ${who}${leave ? ` on ${leave.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}` : ''}.`);
  L.push('');
  L.push(`LEAVING: ${leave ? niceTime(leave) + z : '(time not set)'}${p.from ? ` from ${p.from}` : ''}`);
  L.push(`BACK BY: ${ret ? niceTime(ret) + z : '(time not set)'}${p.from ? ` at ${p.from}` : ''}`);
  if (p.where) { L.push(''); L.push(p.fromDay ? 'OUR PLAN FOR THE DAY:' : 'WHERE WE ARE GOING:'); L.push(p.where.trim()); }
  if (p.target) L.push(`Fishing for: ${p.target}`);
  L.push('');
  L.push(`PEOPLE ABOARD (${aboard.length || '?'}):`);
  for (const a of aboard) L.push(`- ${a}`);
  L.push('');
  L.push('BOAT:');
  for (const [k, label] of [['boatName', 'Name'], ['boatDesc', 'Description'], ['boatReg', 'Registration'], ['engines', 'Engines'], ['gear', 'Radio and safety gear']]) {
    if (p[k]) L.push(`- ${label}: ${p[k]}`);
  }
  if (p.vehicle) L.push(`- Truck and trailer: ${p.vehicle}`);
  if (position) {
    // an old fix (GPS off since the dock) says its time, so nobody searches there thinking it is new
    const at = position.t ? new Date(position.t) : now;
    L.push(''); L.push(`Our position ${now - at > POSITION_OLD_MS ? `at ${niceTime(at, p.tz)}${z}` : 'when I sent this'}: ${formatLatLon(position.lat, position.lon)}`);
  }
  L.push('');
  L.push(`IF WE'RE LATE: if you haven't heard from us by ${lateBy ? niceTime(lateBy) + z : `${OVERDUE_GRACE_H} hour after our back-by time`}, ${p.skipperPhone ? `try the captain's cell (${p.skipperPhone}) first. If you can't reach us, call` : 'call'} the Coast Guard (or 911 and ask for the Coast Guard) and read them this message.`);
  L.push('');
  L.push('I\'ll send "back safe" when we\'re in.');
  return { subject: `Float plan: ${p.boatName || 'our boat'}, back by ${ret ? niceTime(ret) + z : '?'}`, body: L.join('\n') };
}

export const mailtoURL = (to, m) => `mailto:${encodeURIComponent(to || '').replace(/%40/g, '@').replace(/%2C/g, ',')}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
// "?&body=" works on both Android and iPhone messages apps
export const smsURL = (to, m) => `sms:${String(to || '').replace(/[^\d+,]/g, '')}?&body=${encodeURIComponent(m.body)}`;

/** Fill "where" from the trolling route if it's on, else from the middle of the map. */
export function describeWhere({ route, center }) {
  if (route?.points?.length >= 2) {
    const pts = route.points;
    const first = pts[0], last = pts[pts.length - 1];
    const lines = [`Trolling line ${placeName(first, route.leave ? pickedInlet() : null)}${route.totalNm ? `, about ${Math.round(route.totalNm)} nm long` : ''}, ${pts.length} stops:`];
    for (const p of pts) lines.push(`- ${p.name ? `${p.name}: ` : ''}${formatLatLon(p.lat, p.lon)}`);
    if (route.runIn?.from) lines.push(route.leave ? `Leaving from ${route.leave.name}, running out from ${route.leave.inlet}.` : `Running out from ${route.runIn.from}.`);
    return { where: lines.join('\n'), near: last };
  }
  if (center) return { where: `Fishing around ${formatLatLon(center.lat, center.lon)} (${placeName(center)}).`, near: center };
  return { where: '', near: null };
}
/** Nearest inlet name to a point (for "leaving from"), or the home inlet. */
export function inletNear(pt) {
  let best = INLETS.find((i) => i.id === DEFAULT_INLET) || INLETS[0], bd = Infinity;
  if (pt) for (const it of portsFor(pt.lon)) { const d = distNM(pt.lat, pt.lon, it.lat, it.lon); if (d < bd) { bd = d; best = it; } }
  return best ? best.name.replace(/\s*\(.*\)$/, '') : '';
}

function loadPlan() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* first time */ }
  // the trip part (times, where) is kept until its day has passed, so you can fill it in the night before
  const today = toLocalInput(wallNow(p.tz)).slice(0, 10);
  const back = String(p.back || p.leave || '').slice(0, 10);
  if (!back || back < today) Object.assign(p, tripDefaults(), { leave: '', back: '', auto: null, tz: '', sentAt: null, backAt: null, target: '', dayStamp: '', fromDay: false });
  return p;
}
function readTrip(getTrip) {
  try { return getTrip ? getTrip() : JSON.parse(localStorage.getItem(TRIP_KEY)); } catch { return null; }
}

export function initFloatPlan({ map, getMyPosition, getRoute, getTrip } = {}) {
  let p = loadPlan();
  let note = '';
  const sheet = document.createElement('section');
  sheet.id = 'floatplan-sheet';
  sheet.className = 'sheet trip-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Float plan');
  document.body.appendChild(sheet);

  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* storage blocked */ } };
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  function field([k, label, ph, type = 'text']) {
    const big = k === 'where' || k === 'crew';
    const input = big
      ? `<textarea data-k="${k}" rows="${k === 'where' ? (p.fromDay ? 7 : 4) : 2}" placeholder="${esc(ph)}">${esc(p[k] || '')}</textarea>`
      : `<input data-k="${k}" type="${type}" value="${esc(p[k] || '')}" placeholder="${esc(ph)}"${type === 'email' ? ' autocomplete="email" inputmode="email"' : type === 'tel' ? ' inputmode="tel"' : ''}>`;
    return `<label class="cl-field">${esc(label)}${input}</label>`;
  }
  function summary(keys) {
    const s = keys.map((k) => p[k]).filter(Boolean).join(' · ');
    return s ? esc(s.length > 70 ? `${s.slice(0, 69)}…` : s) : '<span class="fp-todo">Fill in once, the app remembers</span>';
  }
  // Where you leave from, and its clock. What the app filled in itself (p.auto) follows when you pick another place; what you typed or sent stays.
  function whereFrom(day) {
    if (p.sentAt) return;
    const c = map?.getCenter(), at = portById(day?.from) || pickedInlet() || getMyPosition?.() || (c && { lat: c.lat, lon: c.lng });
    const tz = at ? floridaZone(at.lat, at.lon) : '', picked = fromLabel(), a = p.auto || {};
    if ((!p.leave && !p.back) || (a.tz !== tz && a.leave && p.leave === a.leave && p.back === a.back)) {
      const t = tripDefaults(wallNow(tz));
      p.leave = a.leave = t.leave; p.back = a.back = t.back;
    }
    // a plan from before this was noted down said "Mayport" whatever you had picked
    if ('picked' in a ? a.picked !== picked : picked && p.from === inletNear(null)) {
      if (!('picked' in a) || p.from === a.from) p.from = '';
      if (a.where && p.where === a.where) p.where = '';
    }
    p.tz = tz;
    p.auto = { ...a, picked, tz };
  }
  let changed = false; // the day plan moved on from what this message says
  function fillTrip() {
    const trip = readTrip(getTrip);
    whereFrom(trip?.day);
    // A day planned in Trip prep fills this in, and later changes to it come through. Not once you typed over the plan or
    // sent it: then the sheet says the day changed and you choose.
    const day = trip?.day?.text && trip.date >= toLocalInput(new Date()).slice(0, 10) ? trip.day : null;
    const stamp = day ? [day.leaveAt, day.backAt, day.fromName, day.text].join('|') : '';
    changed = false;
    if (day && p.dayStamp !== stamp) {
      if (!p.sentAt && (p.fromDay || !p.dayStamp)) {
        Object.assign(p, { where: day.text, fromDay: true, leave: day.leaveAt, back: day.backAt, from: day.fromName, target: (day.fish || []).join(', '), dayStamp: stamp, tripDay: trip.date });
      } else changed = true;
    }
    if (trip?.fishNames?.length && !p.target) p.target = trip.fishNames.join(', ');
    // a trip planned for a later day (Trip prep): default to that morning, once
    const today = toLocalInput(new Date()).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(trip?.date || '') && trip.date > today && p.tripDay !== trip.date && !p.sentAt) {
      p.leave = `${trip.date}T06:00`;
      p.back = `${trip.date}T15:00`;
      p.tripDay = trip.date;
    }
    if (!p.where) {
      const c = map ? map.getCenter() : null, i = pickedInlet();
      // a map still on other water (Mayport, leaving from Destin) would send the search there: leave it empty instead
      const near = c && !(i && distNM(c.lat, c.lng, i.lat, i.lon) > MAP_NEAR_NM);
      const d = describeWhere({ route: getRoute?.(), center: near ? { lon: c.lng, lat: c.lat } : null });
      p.where = p.auto.where = d.where;
    }
    if (!p.from) {
      const me = getMyPosition?.();
      const r = getRoute?.(), c = map?.getCenter();
      p.from = p.auto.from = fromLabel() || !me && r?.leave?.inlet || inletNear(me || r?.runIn?.path?.[0] || r?.points?.[0] || (c && { lon: c.lng, lat: c.lat })); // the route's own inlet: its first stop can be nearer another one
    }
  }

  // times that would make the person ashore call too early, too late or not at all
  function timeProblem() {
    const leave = fromLocalInput(p.leave), ret = fromLocalInput(p.back);
    if (!ret) return 'Set a Back by time. It tells them when to call the Coast Guard.';
    if (leave && ret <= leave) return 'Back by is before Leaving. Check both times.';
    if (!p.sentAt && ret < wallNow(p.tz)) return 'Back by has already passed. Check the time.';
    return '';
  }

  // the Email / Text buttons follow the contact fields as you type (no full redraw, so the keyboard stays put)
  function renderSend() {
    const haveTo = p.toEmail || p.toPhone;
    const el = sheet.querySelector('#fp-send');
    if (!el) return;
    el.innerHTML = `
        ${p.toEmail || !p.toPhone ? `<button type="button" class="wide-btn fp-go" data-act="email"${p.toEmail ? '' : ' aria-describedby="fp-need"'}>Email it${p.toName ? ` to ${esc(p.toName)}` : ''}</button>` : ''}
        ${p.toPhone ? `<button type="button" class="wide-btn fp-go" data-act="sms">Text it${p.toName ? ` to ${esc(p.toName)}` : ''}</button>` : ''}
        <div class="cl-row">
          ${canShare ? '<button type="button" class="cl-small" data-act="share">Share another way</button>' : ''}
          <button type="button" class="cl-small" data-act="copy">Copy the text</button>
          <button type="button" class="cl-small" data-act="preview" aria-expanded="${!!p.fromDay}">Preview</button>
        </div>
        ${timeProblem() ? `<p class="warn" role="alert">${esc(timeProblem())}</p>` : ''}
        ${haveTo ? '' : '<p id="fp-need" class="small muted">Add their email or mobile number above, or use Share.</p>'}
        ${typeof navigator !== 'undefined' && navigator.onLine === false ? '<p class="small fp-offline" role="note">You\'re offline. Sending needs signal: your email or text app keeps the message and sends it when you get signal. Send it at the dock if you can.</p>' : ''}
        ${p.fromDay ? '<p class="fp-spots">This message has your fishing spots in it. Read it before you send it, and take out anything you want to keep to yourself.</p>' : ''}
        <pre class="fp-preview"${p.fromDay ? '' : ' hidden'}>${p.fromDay ? esc(msg().body) : ''}</pre>
        ${note ? `<p class="fp-note" role="status">${esc(note)}</p>` : ''}`;
  }

  function render() {
    const sent = p.sentAt ? new Date(p.sentAt) : null;
    const contactOpen = !(p.toEmail || p.toPhone); // asked once; folded to one line after that
    sheet.innerHTML = `
      <button class="close-btn" data-close="floatplan-sheet" aria-label="Close">✕</button>
      <h2>Float plan</h2>
      <help-note class="small muted">Tell someone ashore where you're going and when you'll be back. If you're late, they know where the Coast Guard should look.</help-note>

      ${changed ? `<p class="warn">Your trip plan has changed since this was ${p.sentAt ? 'sent' : 'filled in'}. ${p.sentAt ? 'Fill it in again and send the new one, so they look in the right place.' : 'Fill it in again to use the new plan.'}</p><button type="button" class="wide-btn" data-act="fill">↻ Fill in from my trip plan</button>` : ''}
      <details class="fp-more"${contactOpen ? ' open' : ''}><summary><strong>Who gets it</strong><small>${summary(['toName', 'toPhone', 'toEmail'])}</small></summary>
        ${FIELDS.contact.map(field).join('')}
      </details>

      <details class="fp-more"${p.fromDay && !changed ? '' : ' open'}><summary><strong>This trip</strong><small>${p.fromDay ? `From your trip plan: ${esc(niceTime(fromLocalInput(p.leave)))}, back ${esc(niceTime(fromLocalInput(p.back)))}` : summary(['from', 'target'])}</small></summary>
      <div class="fp-two">${field(['leave', `Leaving${p.tz ? ` (${zoneName(p.tz)})` : ''}`, '', 'datetime-local'])}${field(['back', `Back by${p.tz ? ` (${zoneName(p.tz)})` : ''}`, '', 'datetime-local'])}</div>
      ${field(['from', 'Leaving from (ramp, marina or inlet)', fromLabel() ? `e.g. ${fromLabel()}` : 'Name of the ramp or marina'])}
      ${field(['where', p.fromDay ? 'Your plan for the day' : 'Where you\'re going', 'Area, spots, how far out'])}
      <button type="button" class="cl-small fp-fill" data-act="fill">↻ Fill in from ${readTrip(getTrip)?.day?.text ? 'my trip plan' : `the map${getRoute?.() ? ' and trolling route' : ''}`}</button>
      ${field(['target', 'Fishing for (optional)', 'e.g. wahoo, blackfin tuna'])}
      </details>

      <details class="fp-more"${p.boatName ? '' : ' open'}><summary><strong>Boat</strong><small>${summary(['boatName', 'boatDesc', 'boatReg'])}</small></summary>
        ${FIELDS.boat.map(field).join('')}${field(['vehicle', 'Truck and trailer (where parked)', 'e.g. Silver F-150, ramp parking lot'])}
      </details>
      <details class="fp-more"${p.skipper ? '' : ' open'}><summary><strong>People aboard</strong><small>${summary(['skipper', 'crew'])}</small></summary>
        ${FIELDS.crew.map(field).join('')}
      </details>

      <div class="fp-send" id="fp-send"></div>

      ${sent ? `<div class="fp-backbox">
        <p>Plan opened in your app ${esc(niceTime(sent))}. When you're back at the dock, let them know:</p>
        <button type="button" class="wide-btn fp-back" data-act="back">✓ We're back safe</button>
      </div>` : ''}
      <p class="small muted">Nothing is sent by the app: it opens your own email or text app with the message filled in, and you press Send. Your details stay on this device. The app does not watch the clock for you; your contact does.</p>`;
    renderSend();
  }

  const msg = (back = false) => buildMessage(p, { position: getMyPosition?.() || null, back });

  async function act(a, btn) {
    note = '';
    if (a === 'fill') { p.where = ''; p.target = p.target || ''; p.from = ''; p.dayStamp = ''; p.fromDay = false; p.sentAt = null; fillTrip(); save(); render(); return; }
    if (a === 'preview') {
      const pre = sheet.querySelector('.fp-preview');
      pre.textContent = msg().body;
      pre.hidden = !pre.hidden;
      btn.setAttribute('aria-expanded', String(!pre.hidden));
      return;
    }
    const back = a === 'back';
    const m = msg(back);
    if (a === 'email' || (back && p.toEmail && !p.toPhone)) {
      location.href = mailtoURL(p.toEmail, m);
    } else if (a === 'sms' || (back && p.toPhone)) {
      location.href = smsURL(p.toPhone, m);
    } else if (a === 'share' || back) {
      try { await navigator.share({ title: m.subject, text: m.body }); } catch { return; }
    } else if (a === 'copy') {
      try { await navigator.clipboard.writeText(`${m.subject}\n\n${m.body}`); note = 'Copied. Paste it into any message.'; } catch { note = 'Could not copy here. Use Preview and copy it by hand.'; }
      renderSend(); return;
    }
    if (back) { p.backAt = new Date().toISOString(); p.sentAt = null; note = 'All-clear ready to send. Press Send in your app.'; }
    else { p.sentAt = new Date().toISOString(); note = 'Opened your app with the plan filled in. Press Send there.'; }
    save(); render();
  }

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { close(); return; }
    const b = e.target.closest('[data-act]');
    if (b) act(b.dataset.act, b);
  });
  sheet.addEventListener('input', (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    p[k] = e.target.value;
    if (k === 'where') p.fromDay = false; // yours now: a change to the day plan won't write over it
    save();
    // the message on screen is always the one that would be sent
    const pre = sheet.querySelector('.fp-preview');
    if (pre && !pre.hidden) pre.textContent = msg().body;
    if (['toEmail', 'toPhone', 'toName', 'leave', 'back'].includes(k)) renderSend();
  });

  function open() {
    p = loadPlan();
    fillTrip();
    save();
    note = '';
    render();
    sheet.hidden = false;
    sheet.scrollTop = 0;
  }
  function close() { sheet.hidden = true; }
  return { open, close, toggle: () => (sheet.hidden ? open() : close()), get isOpen() { return !sheet.hidden; }, get sent() { return !!loadPlan().sentAt; } };
}

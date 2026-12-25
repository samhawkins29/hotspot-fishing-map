// My spots (Me > My spots): save a place by name, type in coordinates, edit, delete, save as GPX.
// Spots live in the same on-device list as waypoints loaded from a GPX file (js/gpx.js), so there is one list.
// Works offline. Nothing is uploaded.
//
// parseLatLon(text) -> { lat, lon } or null (pure; dev/spots-check.mjs)
// spotsGPX(features) -> GPX text (pure)
// initSpots(ctx) -> { open(), close(), openNew({ lon, lat, name }), openEdit(uid), saveHere({ lon, lat, acc }) }
// ctx: { map, gpx, getMyPosition(), depthNow(lon, lat), goTo(spot), show(spot), beforeOpen(), toast(text, { label, run }) }
import { distanceNM, bearingDeg, formatLatLon } from './geo.js';

const NOT_NAV = 'Fishing aid only. Not for navigation.';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX_NAME = 40;
const ROUGH_M = 50; // GPS worse than this is said when a spot is saved with one tap
const FIRST = 40; // rows drawn before "Show all" (an imported file can hold thousands)

/**
 * Read a position the way anglers write it:
 *   30.2, -80.75 · 30.2 80.75 · 30 12.5 N 80 45.0 W · N30° 12.500' W080° 45.000' · 30-12.5 / 80-45.0 · 30 12 30 N 80 45 00 W
 * No E or W and no minus sign means west (Florida). Returns null when it can't be read for sure.
 */
export function parseLatLon(text) {
  let s = String(text ?? '').trim().toUpperCase()
    .replace(/LATITUDE|LONGITUDE|LAT|LONG?\b/g, ' ')
    .replace(/[−–—]/g, '-').replace(/[°º˚'’′‘"”″“:;/|()]/g, ' ');
  if (!s || /[^0-9NSEW.,+\-\s]/.test(s)) return null;
  s = s.replace(/(\d)\s*-\s*(?=\d)/g, '$1 ').replace(/,/g, ' ');
  const tok = s.match(/[NSEW]|[+-]?\d+(?:\.\d+)?|\S/g) || [];
  const letters = tok.filter((t) => /^[NSEW]$/.test(t));
  const nums = tok.filter((t) => /^[+-]?\d/.test(t));
  if (letters.length + nums.length !== tok.length) return null; // a stray sign or dot
  if (![2, 4, 6].includes(nums.length) || ![0, 2].includes(letters.length)) return null;
  const half = nums.length / 2;
  let parts = [nums.slice(0, half), nums.slice(half)], hemi = ['', ''];
  if (letters.length) {
    // letters sit all before or all after their numbers: N 30 W 80, or 30 N 80 W
    const want = /^[NSEW]$/.test(tok[0]) ? [0, half + 1] : [half, tok.length - 1];
    if (!want.every((i) => /^[NSEW]$/.test(tok[i]))) return null;
    hemi = letters;
    const isLat = hemi.map((h) => h === 'N' || h === 'S');
    if (isLat[0] === isLat[1]) return null;
    if (!isLat[0]) { parts.reverse(); hemi = [hemi[1], hemi[0]]; }
  }
  const deg = (p) => {
    const v = p.map(Number);
    if (v.slice(1).some((x) => x < 0 || x >= 60)) return NaN;
    if (p.slice(0, -1).some((x) => x.includes('.'))) return NaN; // only the last part may have decimals
    const a = Math.abs(v[0]) + (v[1] || 0) / 60 + (v[2] || 0) / 3600;
    return p[0].startsWith('-') ? -a : a;
  };
  let [lat, lon] = parts.map(deg);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  // decimal pair written longitude first (-80.75, 30.2): Florida is never north of 60
  if (!letters.length && Math.abs(lat) > 60 && Math.abs(lon) < 60) [lat, lon, parts] = [lon, lat, [parts[1], parts[0]]];
  if (hemi[0]) { if (lat < 0) return null; if (hemi[0] === 'S') lat = -lat; }
  if (hemi[1]) { if (lon < 0) return null; if (hemi[1] === 'W') lon = -lon; } else if (!/^[+-]/.test(parts[1][0])) lon = -lon;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  // half a position ("30 12.5") must not read as latitude 30, longitude 12.5
  if (!letters.length && Math.abs(lon) < 60) return null;
  return { lat, lon };
}

/** Outside the waters the app covers (Florida, the Gulf side and the near Bahamas): likely a typing slip. */
export const farAway = (p) => p.lat < 22 || p.lat > 32.5 || p.lon < -90 || p.lon > -76;

const xml = (v) => esc(String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''));
export function spotsGPX(features, now = new Date()) {
  const wpts = features.map((f) => {
    const p = f.properties || {}, [lon, lat] = f.geometry.coordinates;
    // GPX 1.1 fixes the order: ele, time, name, desc, sym
    return `  <wpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(7)}">` +
      (Number.isFinite(p.ele_m) ? `<ele>${p.ele_m}</ele>` : '') + (p.time ? `<time>${xml(p.time)}</time>` : '') +
      `<name>${xml(p.name)}</name>` + (p.desc ? `<desc>${xml(p.desc)}</desc>` : '') + (p.sym ? `<sym>${xml(p.sym)}</sym>` : '') + '</wpt>';
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Hotspot Fishing Map" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>My spots</name><desc>${NOT_NAV}</desc><time>${now.toISOString()}</time></metadata>
${wpts.join('\n')}
</gpx>
`;
}

/** "Spot 4": the next number not used yet. */
export function nextName(names) {
  let n = 0;
  for (const x of names) { const m = /^spot (\d{1,6})$/i.exec(String(x || '').trim()); if (m) n = Math.max(n, Number(m[1])); }
  return `Spot ${n + 1}`;
}

export const KINDS = [
  { icon: 'gpx-default', label: 'Dot', sym: '' },
  { icon: 'gpx-fish', label: 'Fish', sym: 'Fishing Area' },
  { icon: 'gpx-reef', label: 'Reef', sym: 'Reef' },
  { icon: 'gpx-wreck', label: 'Wreck', sym: 'Shipwreck' },
  { icon: 'gpx-flag', label: 'Flag', sym: 'Flag, Blue' },
];

export function initSpots(ctx) {
  const { gpx } = ctx;
  let form = null;     // { uid?, name, pos, desc, icon } while adding or editing
  let filter = '', all = false, armed = false, busy = false, err = '';

  const sheet = document.createElement('section');
  sheet.id = 'spots-sheet';
  sheet.className = 'sheet views-sheet spots-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'My spots');
  document.body.appendChild(sheet);
  const $ = (s) => sheet.querySelector(s);

  const spots = () => gpx.features();
  const atOf = (f) => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });

  function rows() {
    const me = ctx.getMyPosition();
    const q = filter.trim().toLowerCase();
    const list = spots().filter((f) => !q || `${f.properties.name} ${f.properties.desc || ''}`.toLowerCase().includes(q))
      .map((f, i) => ({ f, i, nm: me ? distanceNM(me, atOf(f)) : null }));
    // nearest first with GPS on, newest first without
    list.sort((a, b) => (me ? a.nm - b.nm : b.i - a.i));
    const cut = all ? list : list.slice(0, FIRST);
    if (!list.length) return q ? `<p class="rp-none">None of your spots match “${esc(filter)}”.</p>` : '';
    return `<ul class="fk-list">${cut.map(({ f, nm }) => {
      const at = atOf(f);
      const far = nm == null ? '' : `${nm.toFixed(1)} nm at ${String(Math.round(bearingDeg(me, at)) % 360).padStart(3, '0')}°T · `;
      return `<li class="sp-row"><button type="button" class="fk-row" data-show="${esc(f.properties.uid)}"><span class="fk-main"><b>${esc(f.properties.name)}</b><small>${esc(far)}${esc(formatLatLon(at.lat, at.lon))}</small></span></button>` +
        `<button type="button" class="rp-btn" data-edit="${esc(f.properties.uid)}" aria-label="Edit ${esc(f.properties.name)}">Edit</button></li>`;
    }).join('')}</ul>${list.length > cut.length ? `<button type="button" class="rp-btn" data-all>Show all ${list.length}</button>` : ''}`;
  }

  function preview() {
    const p = parseLatLon(form.pos);
    if (!form.pos.trim()) return '';
    if (!p) return '<p class="small sp-bad">I can\'t read that yet. Try 30 12.500 N 80 45.000 W, or 30.2083, -80.75.</p>';
    const { ft, held } = ctx.depthNow(p.lon, p.lat);
    return `<p class="small"><b>${esc(formatLatLon(p.lat, p.lon))}</b> · ${ft ? `about ${ft.toLocaleString()} ft deep${held ? '' : ' (average, the chart can show less)'}` : 'land or no depth here'}</p>` +
      (farAway(p) ? '<p class="warn">That is outside Florida waters. Check the numbers.</p>' : '');
  }

  function formHTML() {
    const me = ctx.getMyPosition();
    return `<h2>${form.uid ? 'Edit spot' : 'Save a spot'}</h2>
      <form class="sp-form" autocomplete="off">
        <label><span>Name</span><input class="vw-name" name="name" maxlength="${MAX_NAME}" value="${esc(form.name)}" enterkeyhint="done"></label>
        <label><span>Position</span><input class="vw-name" name="pos" value="${esc(form.pos)}" placeholder="30 12.500 N 80 45.000 W" autocapitalize="characters" spellcheck="false" enterkeyhint="done"></label>
        ${me && !form.uid ? '<button type="button" class="rp-btn" data-here>Use where I am now</button>' : ''}
        <div class="sp-preview" aria-live="polite">${preview()}</div>
        <div class="rp-fishes" role="group" aria-label="Marker">${KINDS.map((k) => `<button type="button" class="rp-fish${form.icon === k.icon ? ' on' : ''}" data-icon="${k.icon}" aria-pressed="${form.icon === k.icon}">${k.label}</button>`).join('')}</div>
        <label><span>Note</span><textarea class="vw-name" name="desc" rows="2" maxlength="500">${esc(form.desc)}</textarea></label>
        <p class="warn sp-err"${err ? '' : ' hidden'}>${esc(err)}</p>
        <button type="submit" class="wide-btn onw-go-btn">Save spot</button>
        <div class="rp-btns"><button type="button" class="rp-btn" data-cancel>Cancel</button>
        ${form.uid ? `<button type="button" class="rp-btn vw-del${armed ? ' armed' : ''}" data-del>${armed ? 'Tap again to delete' : 'Delete this spot'}</button>` : ''}</div>
      </form>`;
  }

  function listHTML() {
    const n = spots().length;
    return `<h2>My spots</h2>
      <help-note class="small muted vw-intro">Your own places, saved on this device. Tap one to see it on the map. To save a place from the map, tap it and choose Save spot.</help-note>
      <button type="button" class="wide-btn onw-go-btn" data-new>＋ Add a spot by coordinates</button>
      ${n > 8 ? `<input type="search" class="vw-name rp-search" data-filter placeholder="Find a spot" aria-label="Find a spot" value="${esc(filter)}">` : ''}
      <div class="sp-list">${n ? rows() : '<p class="rp-none">No spots saved yet.</p>'}</div>
      ${n ? '<button type="button" class="wide-btn" data-gpx>⬇ Save my spots as a GPX file</button>' : ''}
      <p class="small muted">Spots stay on this device only. If you clear the browser's data or lose the device, they are gone, so save a GPX file now and then. ${NOT_NAV}</p>`;
  }

  function render() {
    sheet.innerHTML = `<button type="button" class="close-btn" data-x aria-label="Close">✕</button>${form ? formHTML() : listHTML()}`;
  }

  function show() { ctx.beforeOpen?.(); sheet.scrollTop = 0; sheet.hidden = false; }
  function open() { form = null; filter = ''; all = false; err = ''; render(); show(); gpx.ready.then(() => { if (!sheet.hidden && !form) render(); }); }
  function close() { sheet.hidden = true; form = null; armed = false; }

  const posText = (at) => formatLatLon(at.lat, at.lon).replace(/\s+/g, ' ');
  // coords kept exactly as tapped unless the position box is changed (the text is rounded to about 6 ft)
  function openNew(at = null) {
    armed = false; err = '';
    const pos = at ? posText(at) : '';
    form = { name: String(at?.name || nextName(spots().map((f) => f.properties.name))).slice(0, MAX_NAME), pos, desc: '', icon: 'gpx-default', exact: at && { lon: at.lon, lat: at.lat, pos } };
    render(); show();
    const box = $(at ? '[name=name]' : '[name=pos]');
    box.focus(); if (at) box.select();
  }
  function openEdit(uid) {
    const f = spots().find((x) => x.properties.uid === uid);
    if (!f) return;
    armed = false; err = '';
    const at = atOf(f), pos = posText(at);
    form = { uid, name: f.properties.name, pos, desc: f.properties.desc || '', icon: f.properties.icon, wasIcon: f.properties.icon, exact: { ...at, pos } };
    render(); show();
  }

  async function save() {
    if (busy) return;
    const at = form.exact && form.pos === form.exact.pos ? form.exact : parseLatLon(form.pos);
    if (!at) { err = 'Type the position first, like 30 12.500 N 80 45.000 W.'; showErr(); return; }
    const name = form.name.trim() || nextName(spots().map((f) => f.properties.name));
    const props = { name, desc: form.desc.trim() };
    if (form.icon !== form.wasIcon) { props.icon = form.icon; props.sym = KINDS.find((k) => k.icon === form.icon)?.sym || ''; }
    busy = true;
    const { kept, uid } = form.uid ? await gpx.updateSpot(form.uid, at, props) : await gpx.addSpot(at, props);
    busy = false;
    close();
    ctx.show({ lon: at.lon, lat: at.lat, uid });
    ctx.toast(kept ? `Saved: ${name}` : `${name} is on the map, but this device would not store it. It will be gone when you close the app.`);
  }
  /** Save where the boat is right away, with the next free name; the name can wait for a calm moment. */
  async function saveHere(at) {
    if (busy) return;
    busy = true;
    try {
      await gpx.ready; // or a name already in the saved list could be given twice
      const name = nextName(spots().map((f) => f.properties.name));
      const { kept, uid } = await gpx.addSpot({ lon: at.lon, lat: at.lat }, { name });
      const rough = at.acc > ROUGH_M ? ` GPS was only good to about ${Math.round((at.acc * 3.28084) / 50) * 50} ft.` : '';
      ctx.toast(kept ? `Saved: ${name}.${rough}` : `${name} is on the map, but this device would not store it. It will be gone when you close the app.`, { label: 'Name it', run: () => openEdit(uid) });
    } finally { busy = false; }
  }
  function showErr() { const e = $('.sp-err'); e.textContent = err; e.hidden = !err; }

  function download() {
    const f = new File([spotsGPX(spots())], `my-spots-${new Date().toLocaleDateString('en-CA')}.gpx`, { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(f), a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  sheet.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  sheet.addEventListener('input', (e) => {
    if (e.target.matches('[data-filter]')) { filter = e.target.value; all = false; $('.sp-list').innerHTML = rows(); return; }
    if (!form || !e.target.name) return;
    form[e.target.name] = e.target.value;
    if (e.target.name === 'pos') { err = ''; showErr(); $('.sp-preview').innerHTML = preview(); }
  });
  sheet.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('x' in d) close();
    else if ('new' in d) openNew();
    else if ('cancel' in d) open();
    else if ('gpx' in d) download();
    else if ('all' in d) { all = true; $('.sp-list').innerHTML = rows(); }
    else if (d.edit) openEdit(d.edit);
    else if (d.show) { const f = spots().find((x) => x.properties.uid === d.show); close(); if (f) ctx.show({ ...atOf(f), uid: d.show }); }
    else if ('here' in d) {
      const me = ctx.getMyPosition();
      if (!me) return;
      form.pos = posText(me); form.exact = { lon: me.lon, lat: me.lat, pos: form.pos };
      $('[name=pos]').value = form.pos; err = ''; showErr(); $('.sp-preview').innerHTML = preview();
    } else if (d.icon) {
      form.icon = d.icon;
      for (const k of sheet.querySelectorAll('[data-icon]')) { const on = k.dataset.icon === d.icon; k.classList.toggle('on', on); k.setAttribute('aria-pressed', on); }
    } else if ('del' in d) {
      if (!armed) { armed = true; b.classList.add('armed'); b.textContent = 'Tap again to delete'; return; }
      const name = form.name;
      await gpx.removeSpot(form.uid);
      open();
      ctx.toast(`Deleted: ${name}`);
    }
  });

  return { open, close, openNew, openEdit, saveHere };
}

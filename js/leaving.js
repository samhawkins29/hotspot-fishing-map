// "Leaving from": the one place to say which boat ramp, marina or inlet the trip starts from (docs/LEAVING.md).
// The button at the top left of the map shows it; the "Leaving from" buttons in Plan my trip, Fish to target now and Best ramp open
// the same sheet. The choice itself is kept in js/inlets.js, and every feature follows it.
//
// initLeaving({ map, getMe(), openSheet(sheet), backTo: { [sheet id]: () => void }, onBestRamp(), toast(text), box() }) -> { open(back), close() }
//   getMe -> { lat, lon } with GPS on, else null: the list starts with what is nearest to you
//   box   -> the usual start box, for moving the map when the new inlet is off the screen
import { PORTS, fromLabel, inGulfStates, pickedInlet, pickedPlace, pickInlet, pickPlace, portById as inletOf, shortInlet, waterOff } from './inlets.js';
import { askWest } from './west.js';
import { STATES } from './staterules.js';
import { distanceNM, shutOn } from './geo.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RECENT_KEY = 'hotspot.from.recent.v1', MAX_RECENT = 5;
const FIRST = 8;       // rows before "Show more"
const KINDS = [['ramp', 'Ramps'], ['marina', 'Marinas'], ['inlet', 'Inlets']];
const KIND_NAME = { ramp: 'Boat ramp', marina: 'Marina', inlet: 'Inlet' };
const nmText = (v) => (v < 1 ? 'under 1 nm' : `${v < 10 ? Math.round(v * 10) / 10 : Math.round(v)} nm`);

let job = null, lists = null;
const NO_GULF = { ramps: [], marinas: [], caution: {}, sources: {} }; // Florida's list never fails with the other states' file; that one is tried again next time
/** Ramps and marinas with their way out, once: { ramp: [], marina: [], inlet: [], caution }. Works offline (both files are saved). */
export function loadPlaces() {
  const get = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); });
  return (job ||= Promise.all([get('data/ramps.json'), get('data/launches.json'), get('data/gulf-launches.json').catch((e) => { console.warn('ramps west of Florida', e); setTimeout(() => { job = null; }); return NO_GULF; })]).then(([r, l, g]) => (lists = {
    ramp: r.ramps.filter((x) => !x.closed && l.rampOut[x.id]).map((x) => ({ kind: 'ramp', id: x.id, name: x.name, lat: x.lat, lon: x.lon, city: x.city, county: x.county, water: x.water, out: l.rampOut[x.id], small: x.small, wash: x.washdown === true ? x.extraSrc || true : null, shut: shutOn(x, new Date().toLocaleDateString('en-CA')) ? x.closedUntil : null, note: x.note2 })).concat(g.ramps.map(gulfRow('ramp', g))),
    marina: l.marinas.map((x) => ({ kind: 'marina', ...x })).concat(g.marinas.map(gulfRow('marina', g))),
    inlet: PORTS.map((i) => ({ kind: 'inlet', id: i.id, name: i.name, lat: i.lat, lon: i.lon, state: i.state })),
    caution: { ...l.caution, ...g.caution },
  })).catch((e) => { job = null; throw e; }));
}
/** A ramp or marina from Alabama to Texas (data/gulf-launches.json), with what its list says about it and how old the list is. */
const gulfRow = (kind, g) => (x) => { const [who, year] = g.sources[x.src]; return { kind, ...x, from: year ? `From ${who}, ${year}. Call or look before you go: it can be closed or changed.` : `From ${who} with no date on it. It may be gone by now, so call first.` }; };
/** "Closed until about March 2027" for a ramp shut for work. */
const shutText = (day) => `Closed until about ${new Date(`${day}T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
/** A ramp or marina as the app keeps it, going out of its nearest inlet or the one named. */
export function asPlace(x, inlet = null) {
  const [id, nm] = x.out.find((o) => o[0] === inlet) || x.out[0];
  return { kind: x.kind, id: x.id, name: x.name, lat: x.lat, lon: x.lon, inlet: id, nm };
}
/** The place for a ramp id from another screen (Best ramp), or null when we know no way out for it. */
export async function placeOfRamp(id) {
  const x = (await loadPlaces().catch(() => null))?.ramp.find((r) => r.id === id);
  return x ? asPlace(x) : null;
}

export function initLeaving({ map, getMe = () => null, openSheet, backTo = {}, onBestRamp, toast = () => {}, box }) {
  const btn = document.getElementById('btn-from');
  const sheet = document.createElement('section');
  sheet.id = 'leaving-sheet';
  sheet.className = 'sheet views-sheet leaving-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Leaving from');
  document.body.appendChild(sheet);
  let kind = 'ramp', query = '', more = false, err = '', back = null;

  const recent = () => { try { return (JSON.parse(localStorage.getItem(RECENT_KEY)) || []).filter((p) => p?.name && inletOf(p.inlet || p.id)); } catch { return []; } };
  const same = (a, b) => !!a && !!b && a.kind === b.kind && a.id === b.id;
  const now = () => pickedPlace() || (pickedInlet() ? { kind: 'inlet', id: pickedInlet().id, name: pickedInlet().name, lat: pickedInlet().lat, lon: pickedInlet().lon } : null);
  function remember(p) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify([p, ...recent().filter((q) => !same(p, q))].slice(0, MAX_RECENT))); } catch { /* storage blocked */ }
  }
  const showButton = () => {
    const v = fromLabel();
    btn.innerHTML = `<small>Leaving from</small><b><span>${esc(v || 'Nearest inlet')}</span></b>`;
    btn.setAttribute('aria-label', v ? `Leaving from ${v}. Change` : 'Choose where you are leaving from');
  };

  /** What the list is sorted from: you, then where you leave from now, then the middle of the map. */
  function near() {
    const me = getMe(), p = now(), c = map.getCenter();
    return me ? { ...me, text: 'Nearest to you' } : p && inGulfStates(p.lon) === inGulfStates(c.lng) ? { lat: p.lat, lon: p.lon, text: `Nearest to ${p.kind === 'inlet' ? shortInlet(p) : p.name}` } : { lat: c.lat, lon: c.lng, text: 'Nearest to the middle of the map' };
  }
  function found() {
    const at = near(), words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const all = words.length ? [...lists.inlet, ...lists.marina, ...lists.ramp] : lists[kind];
    const hit = (x) => { const t = `${x.name} ${x.city || ''} ${x.county || ''} ${x.water || ''} ${STATES[x.state]?.name || ''}`.toLowerCase(); return words.every((w) => t.includes(w)); };
    // a search word in the name counts before one in the town or the water
    const inName = (x) => (words.every((w) => x.name.toLowerCase().includes(w)) ? 0 : 1);
    // each side of the Florida line is offered its own places; a search finds them all
    const side = inGulfStates(at.lon), mine = (x) => words.length || !!x.state === side;
    return { at, rows: all.filter((x) => mine(x) && hit(x)).map((x) => ({ x, d: distanceNM(at, x), n: words.length ? inName(x) : 0 })).sort((a, b) => a.n - b.n || a.d - b.d).map((r) => r.x) };
  }
  function row(x) {
    const o = x.out?.[0], on = same(x, now());
    const bits = [x.shut && shutText(x.shut), query && KIND_NAME[x.kind], [x.city, x.state && STATES[x.state].name].filter(Boolean).join(', '), o && `${nmText(o[1])} to ${inletOf(o[0]).exit ? 'open water, ' : ''}${shortInlet(inletOf(o[0]))}`, x.gas && 'gas', x.private && 'private', x.small && 'small boats'].filter(Boolean);
    return `<li><button type="button" class="lv-row${on ? ' on' : ''}" data-lv="${esc(`${x.kind}|${x.id}`)}" aria-pressed="${on}"><b>${esc(x.name)}</b>${bits.length ? `<small>${esc(bits.join(' · '))}</small>` : ''}</button></li>`;
  }
  function nowHTML() {
    const p = now();
    if (!p) return '<p class="lv-now">Nothing picked yet, so the app uses the inlet nearest the middle of the map.</p>';
    const x = p.kind === 'inlet' ? null : lists?.[p.kind].find((q) => q.id === p.id), warn = lists?.caution[p.inlet || p.id];
    const i = inletOf(p.inlet || p.id);
    return `<div class="lv-now"><b>${esc(p.name)}</b>${p.kind === 'inlet' ? '' : `<span>${esc(nmText(p.nm))} by water to ${i.exit ? 'open water off ' : ''}${esc(shortInlet(i))}</span>`}
      ${x?.out?.length > 1 ? `<div class="rp-fishes" role="group" aria-label="Which inlet do you go out of?"><span>Going out:</span>${x.out.map(([id, nm]) => `<button type="button" class="rp-fish${id === p.inlet ? ' on' : ''}" data-lv-out="${id}" aria-pressed="${id === p.inlet}">${esc(shortInlet(inletOf(id)))}, ${esc(nmText(nm))}</button>`).join('')}</div>` : ''}
      ${x?.from ? `<span class="small">${esc(`${x.facts ? `${x.facts[0].toUpperCase()}${x.facts.slice(1)}. ` : ''}${x.from}`)}</span>` : ''}
      ${x?.shut ? `<p class="warn">${esc(`${shutText(x.shut)}. ${x.note || 'Call before you go.'}`)}</p>` : ''}
      ${warn ? `<p class="warn">${esc(warn)}</p>` : ''}</div>`;
  }
  function listHTML() {
    if (err) return `<p class="warn">${esc(err)}</p>`;
    if (!lists) return '<p class="rp-busy">Loading ramps and marinas…</p>';
    const { at, rows } = found(), cut = more ? rows.slice(0, 60) : rows.slice(0, FIRST);
    if (!rows.length) return '<p class="rp-none">Nothing by that name. Try the town, or pick the inlet you go out of.</p>';
    return `<p class="small muted">${esc(at.text)} first${query ? `, ${rows.length} found` : ''}</p><ul class="lv-list">${cut.map(row).join('')}</ul>
      ${rows.length > cut.length && !more ? '<button type="button" class="rp-btn" data-lv-more>Show more</button>' : ''}
      ${more && rows.length > cut.length ? '<p class="small muted">Type a name or a town to see the rest.</p>' : ''}`;
  }
  const kindsHTML = () => KINDS.map(([id, t]) => `<button type="button" data-lv-kind="${id}" aria-pressed="${!query && kind === id}">${t}</button>`).join('');
  function drawList() {
    sheet.querySelector('.lv-results').innerHTML = listHTML();
    sheet.querySelector('.lv-kinds').innerHTML = kindsHTML();
  }
  function render() {
    const others = recent().filter((p) => !same(p, now()));
    sheet.innerHTML = `
      <button type="button" class="close-btn" data-lv-close aria-label="Close">✕</button>
      <h2>Leaving from</h2>
      ${nowHTML()}
      ${others.length ? `<h3 class="tp-h">Switch to</h3><div class="rp-fishes lv-recent">${others.map((p) => `<button type="button" class="rp-fish" data-lv-recent="${esc(`${p.kind}|${p.id}`)}">${esc(p.kind === 'inlet' ? shortInlet(p) : p.name)}</button>`).join('')}</div>` : ''}
      <input type="search" class="vw-name lv-search" placeholder="Search a ramp, marina, inlet or town" aria-label="Search a ramp, marina, inlet or town" value="${esc(query)}">
      <div class="rp-scope lv-kinds" role="group" aria-label="Kind of place">${kindsHTML()}</div>
      <div class="lv-results" aria-live="polite">${listHTML()}</div>
      <button type="button" class="dp-link" data-lv-best>Not sure? Find the best ramp for a fish</button>
      ${pickedInlet() ? '<button type="button" class="dp-link" data-lv-none>Always use the inlet nearest the map</button>' : ''}
      <details class="more"><summary>See more: about this list</summary><div class="more-body"><p class="small">Florida's ramps and marinas are from the state's lists (FWC). From Alabama to Texas they are from state and NOAA lists; pick one to see which, and how old it is. FWC last checked many marinas between 2014 and 2018, so call ahead: a name, gas or who may use it can have changed. If your own dock isn't listed, pick the inlet you go out of. Miles are rough distances by water; they don't know bridge heights or shallow spots. Lists on the map count from the inlet. Plan my trip adds the run from your ramp or marina.</p></div></details>
      <p class="small muted">Fishing aid only. Not for navigation.</p>`;
  }

  /** Bring the new inlet on screen, so the map, the list and the weather are all about the same water. */
  function follow() {
    const i = pickedInlet();
    if (!i || map.getBounds().contains([i.lon, i.lat])) return;
    map.once('moveend', () => document.dispatchEvent(new CustomEvent('tripshown')));
    map.fitBounds(waterOff(i, box()), { duration: 0 });
  }
  function pick(p) {
    remember(p);
    askWest(p.lon); // its forecast, tides and depths
    if (p.kind === 'inlet') pickInlet(p.id); else pickPlace(p);
    follow();
    const warn = lists?.caution[pickedInlet().id];
    if (warn) toast(warn); // the button already shows what you picked
  }
  const done = () => { const b = back; close(); b?.(); };

  sheet.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    const d = t.dataset;
    if ('lvClose' in d) done();
    else if (d.lvKind) { kind = d.lvKind; query = ''; more = false; sheet.querySelector('.lv-search').value = ''; drawList(); }
    else if ('lvMore' in d) { more = true; drawList(); }
    else if ('lvBest' in d) { close(); onBestRamp?.(); }
    else if ('lvNone' in d) { pickInlet(''); done(); }
    else if (d.lvOut) { const p = pickedPlace(), x = lists[p.kind].find((q) => q.id === p.id); pick(asPlace(x, d.lvOut)); render(); sheet.querySelector(`[data-lv-out="${d.lvOut}"]`)?.focus(); }
    else if (d.lvRecent) { pick(recent().find((p) => `${p.kind}|${p.id}` === d.lvRecent)); done(); }
    else if (d.lv) {
      const [k, id] = d.lv.split('|'), x = lists[k].find((q) => q.id === id);
      pick(k === 'inlet' ? { ...x } : same(x, now()) ? pickedPlace() : asPlace(x)); // the inlet you chose for it stays
      done();
    }
  });
  sheet.addEventListener('input', (e) => { if (e.target.classList.contains('lv-search')) { query = e.target.value.trim(); more = false; drawList(); } });

  function open(then = null) {
    back = then; query = ''; more = false; err = '';
    kind = now()?.kind || kind;
    render();
    sheet.hidden = false;
    sheet.scrollTop = 0;
    if (!lists) loadPlaces().catch((e) => { console.error(e); err = 'Could not load the ramps and marinas. Open the app once with signal so it can save them. Inlets still work in Search.'; }).then(() => { if (!sheet.hidden) render(); });
  }
  function close() { sheet.hidden = true; back = null; }
  const api = { open, close };

  btn.addEventListener('click', () => (sheet.hidden ? openSheet({ open: () => open() }) : close()));
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-leaving]');
    if (b) openSheet({ open: () => open(backTo[b.dataset.leaving]) });
  });
  document.addEventListener('inletchange', showButton);
  showButton();
  return api;
}

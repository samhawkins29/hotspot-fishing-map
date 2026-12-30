// The drive, inside Plan my trip step 2 (js/dayplan.js): where to fuel, where to buy ice last, a search for marine stores, trailer shops and
// tires, and where to wash the boat on the way home. The sums are in js/drive-engine.js. How it decides, and its limits: docs/ROAD-STOPS.md
//
// initDrive({ getTrip, change(), redraw(), isOpen(id), place(), day(), getMe() }) -> { outHTML(), homeHTML(), click(e), change(e), input(e), lines() }
//   place() -> the ramp or marina the trip leaves from (js/inlets.js pickedPlace shape) or null, day() -> { leave: minutes, lat, lon } or null
//   trip.drive = { home: town name, stops: [the stops you added, copied so they last when our list changes] }
//   localStorage 'hotspot.home.v1' = the town you last came from; a new trip starts with it. Never sent anywhere.
import { readNet, readStops, planDrive, picks, washes, findStops, isFuel, milesApart, NEAR_MI } from './drive-engine.js';
import { sunTimes, clock, span } from './dayplan-engine.js';
import { loadPlaces } from './leaving.js';
import { portById } from './inlets.js';
import { loadMarks, saveMarks } from './ramps.js';

const HOME_KEY = 'hotspot.home.v1';
const FEW = 5, MORE = 25;
const FIND = [['trailer', 'Trailer shops'], ['marine', 'Marine stores'], ['tire', 'Tires'], ['tackle', 'Bait and tackle'], ['fuel', 'Gas'], ['ice', 'Ice'], ['wash', 'Boat wash']];
const KINDS = { fuel: ['truck', 'big'], ice: ['ice', 'icestore'], trailer: ['trailer'], marine: ['marine'], tire: ['tire'], tackle: ['tackle'], wash: ['wash'] };
const WHAT = { truck: 'Gas', big: 'Gas', ice: 'Ice', icestore: 'Ice', wash: 'Wash', trailer: 'Trailer shop', marine: 'Marine store', tire: 'Tires', tackle: 'Bait and tackle' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mi = (v) => (v < 1 ? 'under a mile' : `${v < 10 ? Math.round(v * 10) / 10 : Math.round(v)} mi`);
const min = (v) => span(Math.max(1, v < 60 ? Math.round(v) : Math.round(v / 5) * 5));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };

let files = null;
function load() {
  const get = (u, how) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r[how](); });
  return (files ||= Promise.all([get('data/road-stops.json', 'json'), get('data/drive-net.json', 'json'), get('data/drive-net.bin', 'arrayBuffer'), loadPlaces()])
    .then(([d, head, buf, places]) => {
      // the three files are made together: a mix of an old and a new one would send you down the wrong road
      if (d.release !== head.release || buf.byteLength !== head.points * 8 + head.pieces * 20 + head.bends * 4) throw new Error('road files do not match');
      return { d, net: readNet(head, buf), stops: readStops(d), towns: new Map(d.towns.map((t) => [t[0].toLowerCase(), { name: t[0], lat: t[1], lon: t[2], node: t[3], mi: 0, min: 0 }])), places };
    }).catch((e) => { files = null; throw e; }));
}

export function initDrive({ getTrip, change, redraw, isOpen, place, day, getMe = () => null }) {
  let F = null, err = '', loading = false, got = null, gotKey = '', kind = 'trailer', words = '', where = 'ramp', more = false, note = '';

  const drive = () => { const t = getTrip(); t.drive ||= {}; t.drive.stops ||= []; return t.drive; };
  const homeName = () => { const d = drive(); return d.home ?? store.get(HOME_KEY) ?? ''; };
  const home = () => F?.towns.get(homeName().toLowerCase()) || null;
  function ensure() {
    if (F || loading || err) return;
    loading = true;
    load().then((v) => { F = v; }, (e) => { console.warn('the drive', e); err = 'The road list isn\'t on this device yet. Open this page once with a signal.'; }).finally(() => { loading = false; redraw(); if (err) setTimeout(() => { err = ''; }, 5000); });
  }
  /** The drive for the ramp and the town we have now, worked out once. */
  function result() {
    const p = place(), end = p && F?.d.ends[p.id];
    if (!end) return null;
    const h = home(), key = `${p.id}|${h?.name || ''}`;
    if (key !== gotKey) { got = planDrive(F.net, F.stops, h, end); gotKey = key; }
    return got;
  }

  // ---- words ----
  const src = (keys) => (keys || []).map((k) => F.d.sources[k]).filter(Boolean).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a> <span class="tp-grade" title="Source grade, A best to F">${esc(s.grade)}</span>`).join(' · ');
  const factOf = (s) => F.d.facts[s.chain && F.d.facts[s.chain] ? s.chain : { truck: '', big: 'big', ice: 'ice', wash: s.chain }[s.kind]] || null;
  const added = (key) => drive().stops.some((x) => x.key === key);
  const mapLink = (s) => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
  const nameOf = (s) => (s.chain && ['Love\'s', 'Pilot', 'Flying J', 'Buc-ee\'s', 'Publix', 'Walmart', 'Wawa', 'RaceTrac'].includes(s.chain) && s.city ? `${s.chain}, ${s.city}` : s.name);
  const addrOf = (s) => [s.addr, nameOf(s).endsWith(s.city) ? '' : s.city].filter(Boolean).join(', ');
  /** One stop: how far, what we know about it, directions, call, add. way: 'out' to the ramp, 'find' in the search, 'home' going home. */
  function row(r, way = 'out', label = '') {
    const s = r.s, f = factOf(s), on = added(s.key);
    const bits = way === 'home'
      ? [`${mi(r.fromEndMi)} from the ramp`, r.homeExtra != null && (r.homeExtra < 1 ? 'on your way home' : `adds ${min(r.homeExtra)} going home`)]
      : [`${min(r.toEndMin)} ${way === 'find' ? 'from' : 'before'} the ramp`, r.extra != null && (r.extra < 1 ? 'on your way' : `adds ${min(r.extra)}`), r.mile != null && r.mile >= 1 && `mile ${Math.round(r.mile)}`];
    return `<li class="dv-stop">${label ? `<small class="dv-label">${esc(label)}</small>` : ''}<b>${esc(nameOf(s))}</b>
      <span>${esc(bits.filter(Boolean).join(' · '))}</span><small>${esc(addrOf(s))}</small>${f ? `<small>${esc(f.room)}</small>` : ''}
      <div class="dv-acts"><a class="tp-btn" href="${esc(mapLink(s))}" target="_blank" rel="noopener" aria-label="Directions to ${esc(nameOf(s))}">Directions</a>${s.tel ? `<a class="tp-btn" href="tel:${esc(s.tel)}" aria-label="Call ${esc(nameOf(s))}">Call</a>` : ''}<button type="button" class="tp-btn" data-dv-add="${esc(s.key)}" aria-pressed="${on}" aria-label="${on ? 'Take off' : 'Add'} ${esc(nameOf(s))}">${on ? '✓ Added' : 'Add'}</button></div></li>`;
  }
  const rows = (list, way) => `<ul class="dv-list">${list.map((r) => row(r, way)).join('')}</ul>`;
  const fold = (id, title, body) => `<details class="more" data-tp-fold="${id}"${isOpen(id) ? ' open' : ''}><summary>${title}</summary><div class="more-body">${body}</div></details>`;

  /** "Leave Jacksonville by about 1:15 AM": the dock time less the driving, in the town's own time zone. */
  function leaveBy(h, d) {
    const t = day();
    if (!t || !d.way) return '';
    const date = getTrip().date, there = sunTimes(date, t.lat, t.lon), here = sunTimes(date, h.lat, h.lon);
    const m = Math.floor(((there.start - here.start) / 60e3 + t.leave - d.way.min) / 15) * 15;
    const zone = there.tz !== here.tz ? (here.tz === 'America/Chicago' ? ' Central' : ' Eastern') : '';
    return `To be there when you leave the dock at ${clock(t.leave)}${zone ? (there.tz === 'America/Chicago' ? ' Central' : ' Eastern') : ''}, leave ${h.name} by ${clock(m)}${zone}${m < 0 ? ' the night before' : ''}. Add time for stops, traffic and launching.`;
  }
  function townField() {
    return `<div class="tp-row dv-home"><label class="tp-field"><span>Driving in from</span><input type="text" class="vw-name" data-dv-home list="dv-towns" autocomplete="off" placeholder="Your town" value="${esc(homeName())}"></label>
      <datalist id="dv-towns">${[...F.towns.values()].map((t) => `<option value="${esc(t.name)}"></option>`).join('')}</datalist>
      ${getMe() ? '<button type="button" class="tp-btn" data-dv-gps>Use the town I\'m in</button>' : ''}</div>
      ${note ? `<p class="dp-note" role="status">${esc(note)}</p>` : ''}`;
  }
  function mineHTML() {
    const list = drive().stops;
    if (!list.length) return '';
    return `<p><b>Your stops</b></p><ul class="dv-mine">${list.map((s) => `<li><span><b>${esc(s.name)}</b> <small>${esc([s.what, s.addr].filter(Boolean).join(' · '))}</small></span><a class="tp-btn" href="${esc(mapLink(s))}" target="_blank" rel="noopener" aria-label="Directions to ${esc(s.name)}">Directions</a><button type="button" class="tp-btn" data-dv-off="${esc(s.key)}" aria-label="Take off ${esc(s.name)}">✕</button></li>`).join('')}</ul>`;
  }
  function resultsHTML() {
    const d = result();
    if (!d) return '';
    const list = findStops(d, { kinds: words.trim() ? null : KINDS[kind], words, where }), cut = list.slice(0, more ? MORE : FEW);
    if (!list.length) return `<p class="tp-empty">${words.trim() ? 'Nothing by that name in our list.' : where === 'way' ? 'None within 10 minutes of your way.' : 'None within an hour of the ramp.'} Our list isn't complete.</p>`;
    return `${rows(cut, 'find')}${list.length > cut.length ? (more ? '<p class="small muted">Type a name or a town to see the rest.</p>' : `<button type="button" class="tp-btn" data-dv-more>Show more (${list.length})</button>`) : ''}`;
  }
  function findHTML(d) {
    return `<input type="search" class="vw-name dv-search" data-dv-words placeholder="Name or town, like West Marine" aria-label="Search stores and stops" value="${esc(words)}">
      <div class="rp-fishes dv-kinds" role="group" aria-label="What are you looking for?">${FIND.map(([id, t]) => `<button type="button" class="rp-fish${!words.trim() && id === kind ? ' on' : ''}" data-dv-kind="${id}" aria-pressed="${!words.trim() && id === kind}">${t}</button>`).join('')}</div>
      ${d.way ? `<div class="rp-scope" role="group" aria-label="Where to look">${[['ramp', 'Near the ramp'], ['way', 'On the drive']].map(([id, t]) => `<button type="button" data-dv-where="${id}" aria-pressed="${where === id}">${t}</button>`).join('')}</div>` : ''}
      <div class="dv-results" aria-live="polite">${resultsHTML()}</div>`;
  }
  const breakHTML = () => `<p><b>Stuck on a highway?</b> Dial *347 for the Highway Patrol. They can send a Road Ranger, who helps for free where they patrol. In danger, call 911.</p>
      <p><b>What breaks most:</b> tires, then wheel bearings, then axles. Carry a spare trailer tire, spare bearings and grease.</p>
      <p><button type="button" class="dp-link" data-dv-jump="trailer">Find a trailer shop</button> <button type="button" class="dp-link" data-dv-jump="tire">Find tires</button></p>
      <p class="tp-src">${src(['ranger', 'boatus'])}</p>`;
  const aboutHTML = () => `<p>Room for a trailer is what the chain says about itself, not something we measured. Where it says "not checked", look at the lot before you pull in.</p>
      <p>We don't have opening hours, prices or whether a store has what you need today. Call first.</p>
      <p>Minutes are at the posted speed, 65 mph at most, with no traffic. This isn't turn-by-turn: tap Directions for that. It doesn't know low bridges or closed roads.</p>
      <p class="tp-src">Stops and roads: map release ${esc(F.d.release.split('.')[0])}. ${esc(F.d.source)} Roads: © OpenStreetMap contributors.</p>
      <p class="tp-src">${src(['loves', 'pilot', 'bucees', 'tpk', 'publix', 'walmart', 'twice'])}</p>`;

  function noRamp() {
    const p = place();
    if (portById(p?.inlet)?.state) return '<p>Our list of gas, ice and stores covers Florida only so far.</p>';
    return p ? '<p>We don\'t have a road to this place, so there is no drive to show.</p>' : '<p>Pick the ramp or marina you launch from, not only the inlet, to see gas, ice and stores for the drive.</p><button type="button" class="tp-btn" data-leaving="trip-sheet">Pick a ramp or marina</button>';
  }
  /** Above your hours: the drive to the ramp. One line until you open it. */
  function outHTML() {
    if (isOpen('drive') || homeName()) ensure();
    const h = home(), d = F && result(), sum = d?.way ? `${Math.round(d.way.mi)} miles, about ${min(d.way.min)} from ${h.name}` : 'Gas, ice and stores on the way to the ramp';
    let body = '';
    if (isOpen('drive')) {
      if (err) body = `<p class="warn">${esc(err)}</p>`;
      else if (!F) body = '<p class="rp-busy">Loading the road list…</p>';
      else if (!d) body = noRamp();
      else {
        const p = picks(d);
        body = `${townField()}
          ${d.way ? `${d.way.roads.length ? `<p>${esc(d.way.roads.join(', then '))}</p>` : ''}<p>${esc(leaveBy(h, d))}</p>` : h ? '<p class="warn">We found no road between the two.</p>' : ''}
          ${mineHTML()}
          <h4>Gas before the ramp</h4>${p.fuel || p.closer ? `<ul class="dv-list">${p.fuel ? row(p.fuel, 'out', 'Last truck stop or travel center') : ''}${p.closer ? row(p.closer, 'out', p.fuel ? 'Closer to the ramp' : 'Last big station') : ''}</ul>` : '<p>No big station on your way in the last 45 minutes. Search under Find a store or shop.</p>'}
          ${p.onWay.length > (p.fuel ? 1 : 0) ? fold('dv-way', `Every truck stop on the way (${p.onWay.length})`, rows(p.onWay)) : ''}
          <h4>Ice, last thing</h4>${p.ice.length ? rows(p.ice.slice(0, 1)) : '<p>No ice in our list close to this ramp.</p>'}
          ${p.ice.length > 1 ? fold('dv-ice', `More ice near the ramp (${p.ice.length - 1})`, rows(p.ice.slice(1))) : ''}
          <help-note class="small">Buy ice close to the ramp so less of it melts on the road. Cool the box down first, keep it in the shade, and pack twice as much ice as food and drinks. <span class="tp-src">${src(['yeti'])}</span></help-note>
          ${fold('dv-find', 'Find a store or shop', findHTML(d))}
          ${fold('dv-break', 'If something breaks', breakHTML())}
          ${fold('dv-about', 'About this list', aboutHTML())}`;
      }
    }
    return `<details class="more dv-fold" data-tp-fold="drive"${isOpen('drive') ? ' open' : ''}><summary><span>Drive to the ramp <small>${esc(sum)}</small></span></summary><div class="more-body">${body}</div></details>`;
  }

  function washRamps(d) {
    const marks = loadMarks(), p = place();
    return [...F.places.ramp, ...F.places.marina].filter((x) => x.id !== p.id && (x.wash || marks.has(x.id)) && F.d.ends[x.id])
      .map((x) => ({ x, at: d.fromEnd(F.d.ends[x.id][0]) })).filter((r) => r.at.mi <= NEAR_MI).sort((a, b) => a.at.min - b.at.min);
  }
  /** Under the miles: rinse, then the drive home. */
  function homeHTML() {
    let body = '';
    if (isOpen('wash')) {
      ensure();
      const d = F && result();
      if (err) body = `<p class="warn">${esc(err)}</p>`;
      else if (!F) body = '<p class="rp-busy">Loading the road list…</p>';
      else if (!d) body = noRamp();
      else {
        const p = place(), mine = loadMarks().has(p.id), x = [...F.places.ramp, ...F.places.marina].find((q) => q.id === p.id), w = washes(d), others = washRamps(d);
        const here = x?.wash ? `<p><b>${esc(p.name)} has a washdown.</b> ${typeof x.wash === 'string' ? `<a href="${esc(x.wash)}" target="_blank" rel="noopener">Source</a>` : ''}</p>`
          : `<p>${mine ? `<b>You marked a washdown at ${esc(p.name)}.</b>` : `<b>No public record of a washdown at ${esc(p.name)}.</b> It may still have one, so look or ask.`}</p><button type="button" class="tp-btn" data-dv-mark="${esc(p.id)}" aria-pressed="${mine}">${mine ? '✓ Has a washdown' : 'It has a washdown'}</button>`;
        const none = !others.length && !w.near.length;
        body = `${here}
          ${others.length ? `<h4>Ramps with a washdown within ${NEAR_MI} miles</h4><ul class="dv-list">${others.map((r) => `<li class="dv-stop"><b>${esc(r.x.name)}</b><span>${mi(r.at.mi)} from the ramp</span>${typeof r.x.wash === 'string' ? `<small><a href="${esc(r.x.wash)}" target="_blank" rel="noopener">Source</a></small>` : '<small>You marked it.</small>'}<div class="dv-acts"><a class="tp-btn" href="${esc(mapLink(r.x))}" target="_blank" rel="noopener">Directions</a></div></li>`).join('')}</ul>` : ''}
          ${w.near.length ? `<h4>Washes within ${NEAR_MI} miles</h4>${rows(w.near.slice(0, 3), 'home')}` : ''}
          ${none ? `<p>Nothing in our list within ${NEAR_MI} miles where a boat may fit.</p>` : ''}
          ${w.way.length ? (none ? `<h4>On the way home</h4>${rows(w.way.slice(0, 3), 'home')}` : fold('dv-washway', `On the way home (${w.way.length})`, rows(w.way.slice(0, 8), 'home'))) : ''}
          ${!d.way ? '<p class="small">Add your town under Drive to the ramp to see washes on the way home.</p>' : ''}
          <help-note class="small">Rinse the trailer with fresh water after every salt trip, and flush the engines for about 10 minutes the way the engine maker says. <span class="tp-src">${src(['sws', 'yamaha'])}</span></help-note>`;
      }
    }
    return `<details class="more dv-fold" data-tp-fold="wash"${isOpen('wash') ? ' open' : ''}><summary><span>Wash down and drive home <small>Rinse the boat and trailer after salt water</small></span></summary><div class="more-body">${body}</div></details>`;
  }

  // ---- taps ----
  function setHome(name) {
    const t = F.towns.get(name.trim().toLowerCase());
    if (name.trim() && !t) { note = 'Pick a town from the list. Small places may be missing: use the nearest town.'; redraw(); return; }
    note = '';
    drive().home = t?.name || '';
    store.set(HOME_KEY, t?.name || '');
    change(); redraw();
  }
  const drawResults = () => {
    const box = document.querySelector('#trip-sheet .dv-results');
    if (!box) return;
    box.innerHTML = resultsHTML();
    for (const b of document.querySelectorAll('#trip-sheet [data-dv-kind]')) { const on = !words.trim() && b.dataset.dvKind === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    for (const b of document.querySelectorAll('#trip-sheet [data-dv-where]')) b.setAttribute('aria-pressed', b.dataset.dvWhere === where);
  };
  function click(e) {
    const b = e.target.closest('button');
    if (!b || !Object.keys(b.dataset).some((k) => k.startsWith('dv'))) return false;
    const D = b.dataset, list = drive().stops;
    if (D.dvAdd) {
      if (added(D.dvAdd)) drive().stops = list.filter((s) => s.key !== D.dvAdd);
      else { const s = F.stops.find((x) => x.key === D.dvAdd); list.push({ key: s.key, name: nameOf(s), what: WHAT[s.kind], addr: addrOf(s), tel: s.tel, lat: s.lat, lon: s.lon }); sortMine(); }
      change(); redraw();
    } else if (D.dvOff) { drive().stops = list.filter((s) => s.key !== D.dvOff); change(); redraw(); }
    else if (D.dvKind) { kind = D.dvKind; words = ''; more = false; const i = document.querySelector('#trip-sheet .dv-search'); if (i) i.value = ''; drawResults(); }
    else if (D.dvWhere) { where = D.dvWhere; more = false; drawResults(); }
    else if ('dvMore' in D) { more = true; drawResults(); }
    else if (D.dvJump) { kind = D.dvJump; words = ''; more = false; const f = document.querySelector('#trip-sheet [data-tp-fold="dv-find"]'); f.open = true; drawResults(); f.scrollIntoView({ block: 'start' }); }
    else if (D.dvMark) { const m = loadMarks(); if (m.has(D.dvMark)) m.delete(D.dvMark); else m.add(D.dvMark); saveMarks(m); redraw(); }
    else if ('dvGps' in D) {
      const me = getMe(), t = me && [...F.towns.values()].map((x) => ({ x, d: milesApart(me, x) })).sort((a, c) => a.d - c.d)[0];
      if (t?.d < 40) setHome(t.x.name); else { note = 'No town in our list near you.'; redraw(); }
    } else return false;
    return true;
  }
  /** Your stops in the order you reach them. */
  function sortMine() {
    const d = result();
    if (!d) return;
    const at = new Map(d.stops.map((r) => [r.s.key, r])), wash = (s) => s.key.startsWith('wash|');
    const rank = (s) => { const r = at.get(s.key); return r ? (wash(s) ? 1e5 + r.fromEndMin : -r.toEndMin) : 0; };
    drive().stops.sort((a, b) => rank(a) - rank(b));
  }
  return {
    /** Before a trip is saved: the town goes with it, also when it was only remembered. */
    pin() { drive().home = homeName(); },
    outHTML, homeHTML, click,
    change(e) { if (!('dvHome' in (e.target.dataset || {}))) return false; setHome(e.target.value); return true; },
    input(e) { if (!('dvWords' in (e.target.dataset || {}))) return false; words = e.target.value; more = false; drawResults(); return true; },
    /** For the printed plan: the drive and your stops, one line each. */
    lines() {
      const d = F && result(), h = home(), out = [];
      if (d?.way) out.push(`Drive from ${h.name}: ${Math.round(d.way.mi)} miles, about ${min(d.way.min)} without stops or traffic${d.way.roads.length ? ` (${d.way.roads.join(', ')})` : ''}`);
      for (const s of getTrip().drive?.stops || []) out.push(`${s.what}: ${s.name}, ${s.addr}${s.tel ? `, ${s.tel}` : ''}`);
      return out;
    },
  };
}

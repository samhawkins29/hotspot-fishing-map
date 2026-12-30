// Fishing piers (Plan > Fishing piers): every public pier, jetty and fishing bridge on FWC's list. Pick one to see if it is
// really open, what it costs, what anglers catch there this month, how to fish it and the rules that matter on a pier.
// Words, sources, grades and catch numbers: data/piers.json (tools/piers/). Docs: docs/PIERS.md.
// Alabama to Texas: data/gulf-piers.json (tools/gulf_ramps_2026_12/build_piers.py), each with a `state`. The list shows one side of
// the Florida line, and those cards never show a Florida license, shark rule or catch number.
//
// initPiers({ map, getMyPosition, onMap(pier), onTides(pier), onRigs(fishId) }) -> { open(id?), close(), search() }
//   search() -> [{ name, lon, lat, id }] for the search box, empty until the list has loaded
import { distanceNM } from './geo.js';
import { rulesFold, keepAt, disclaimerHTML } from './fishrules.js';
import { inGulfStates, pickedInlet, shortInlet } from './inlets.js';
import { STATES, loadStates, onStates, stateFiles } from './staterules.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const niceDate = (d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PAGE = 20, MAX_FISH = 8, MI_PER_NM = 1.15078;
const STORE = 'hotspot.piers.v1';
const KIND = { pier: 'Pier', jetty: 'Jetty', bridge: 'Fishing bridge' };
// what each checked status is called; anything not checked by hand is "Not checked"
const STATUS = { open: ['Open', 'pr-ok'], part: ['Partly open', 'pr-warn'], listed: ['Call first', 'pr-warn'], call: ['Call first', 'pr-warn'], closed: ['Closed', 'pr-bad'], nofish: ['No fishing', 'pr-bad'], private: ['Not public', 'pr-bad'], permit: ['Permit needed', 'pr-warn'] };
const SHUT = new Set(['closed', 'nofish', 'private']);
export const PIER_COLORS = { salt: '#00796b', fresh: '#5d7fa3', shut: '#8a8a8a' };

let dataP = null;
export function loadPiers() {
  const get = (f) => fetch(f).then((r) => { if (!r.ok) throw new Error(`piers ${r.status}`); return r.json(); });
  if (!dataP) dataP = Promise.all([get('data/piers.json'), get('data/gulf-piers.json').catch((e) => { console.warn(e); return null; })])
    .then(([fl, gulf]) => { if (!gulf) dataP = null; return joinPiers(fl, gulf); }) // the other states missing: Florida still works, and the next opening tries again
    .catch((e) => { dataP = null; throw e; });
  return dataP;
}
/** Florida's file and the other states' as one. gulf null = that file did not load. */
export function joinPiers(fl, gulf) {
  if (!gulf) return { ...fl, noGulf: true };
  return { ...fl, sources: { ...fl.sources, ...gulf.sources }, catch: { ...fl.catch, ...gulf.catch }, piers: [...fl.piers, ...gulf.piers], gulfChecked: gulf.checked };
}
/** The dots for the map layer. A place we only know to about half a mile gets none. */
export function pierDots(data) {
  return { type: 'FeatureCollection', features: data.piers.filter((p) => !p.rough).map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    properties: { id: p.id, name: p.name, look: SHUT.has(p.status?.is) ? 'shut' : p.salt ? 'salt' : 'fresh' } })) };
}

/** What anglers caught on piers like this one: { n, pct, like } or null. like: how close the match is. */
export function catchFor(data, p, month) {
  if (!p.water) return null;
  for (const [key, like] of [[`${p.region}|${p.water}|${p.kind}`, 'kind'], [`${p.region}|${p.water}`, 'water'], [`${p.region}|any`, 'area']]) {
    const hit = data.catch[key]?.[month - 1];
    if (hit) return { ...hit, like };
  }
  return null;
}
/** 20.1 -> "1 in 5 anglers" */
export const oneIn = (pct) => (pct >= 45 ? 'about half of anglers' : `1 in ${Math.round(100 / pct)} anglers`);

const srcHTML = (data, ids = []) => ids.map((id) => {
  const s = data.sources[id];
  return ` <a class="lt-src" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">${esc(s.title.split(/[:,(]/)[0])}</a><span class="tp-grade" title="Source grade, A best to F">${esc(s.grade)}</span>`;
}).join(' ·');
const linesHTML = (data, lines) => `<ul class="tp-list">${lines.map((l) => `<li>${esc(l.text)}${srcHTML(data, l.src)}</li>`).join('')}</ul>`;
const foldHTML = (data, s, open) => `<details class="rp-more pr-sec" data-pr-sec="${esc(s.id)}"${open ? ' open' : ''}><summary>${esc(s.title)}</summary>${linesHTML(data, s.lines)}</details>`;
const chip = (p) => { const s = STATUS[p.status?.is]; return s ? `<span class="pr-chip ${s[1]}">${s[0]}</span>` : '<span class="pr-chip">Not checked</span>'; };
const placeOf = (p) => [p.city, p.county && `${p.county} ${p.state === 'LA' ? 'Parish' : 'County'}`, p.state && STATES[p.state].name].filter(Boolean).join(', ');

function gulfLicenseHTML(data, p) {
  const l = stateFiles().rules?.states?.[p.state]?.lines?.find((x) => x.k === 'License'), st = STATES[p.state];
  const law = l ? `${esc(l.t)} <a class="lt-src" href="${esc(l.u)}" target="_blank" rel="noopener">${esc(st.agency)}</a>` : `Ask <a class="lt-src" href="${esc(st.link)}" target="_blank" rel="noopener">${esc(st.agency)}</a> what you need.`;
  return p.own_license ? `${esc(p.own_license.text)}${srcHTML(data, p.own_license.src)}<br><span class="small">In the whole state: ${law}</span>` : law;
}
function licenseHTML(data, p) {
  if (p.state) return gulfLicenseHTML(data, p);
  if (!p.salt) return 'You need a freshwater license unless you are exempt.' + srcHTML(data, ['fwc_license']);
  if (p.license?.[1] === 'fwc_piers') return "FWC's list says this pier has a license that covers you. Ask before you fish." + srcHTML(data, ['fwc_piers']);
  if (p.license) return 'You do not need your own.' + srcHTML(data, [p.license[1]]);
  return 'Bring your own, unless the pier tells you its license covers you. Florida residents can get a free shoreline license.' + srcHTML(data, ['fwc_license', 'fwc_shoreline']);
}

function fishHTML(data, p, month) {
  if (!p.salt) return '<h3>What you can catch</h3><p>This one is on fresh water. The app only covers saltwater fish.</p>';
  const got = catchFor(data, p, month);
  if (!got && p.state) return `<h3>What you can catch</h3><p>${p.state === 'TX' ? "NOAA's angler survey does not cover Texas" : "NOAA's angler survey stopped in Louisiana after 2013"}, so we leave this blank. We never fill it in with Florida's numbers.</p>${disclaimerHTML(p)}`;
  if (!got) return '<h3>What you can catch</h3><p>There are no angler interviews for piers this far up the river, so we leave this blank.</p>';
  const all = Object.entries(got.pct).map(([id, pct]) => ({ id, pct, ...data.fish[id] }));
  const go = all.filter((f) => f.kind !== 'also').slice(0, MAX_FISH), also = all.filter((f) => f.kind === 'also').slice(0, 4);
  const row = (f) => {
    const closed = f.app && keepAt(f.app, p, true);
    const inside = [f.how && `<p>${esc(f.how)}${srcHTML(data, f.src)}</p>`,
      f.kind === 'shark' && (p.state ? `<p>Read ${esc(STATES[p.state].name)}'s shark rules before you target one.</p>` : '<p>Read "Sharks: read this first" below before you target one.</p>'),
      f.app && `<button type="button" class="tp-btn" data-pr-rigs="${esc(f.app)}">Rigs for this fish</button>`, f.app && rulesFold(f.app, p)].filter(Boolean).join('');
    return `<details class="pr-fish"><summary><b>${esc(f.name)}</b><span class="pr-odds">${oneIn(f.pct)}</span>${closed === 'closed' ? '<span class="hs-closed">Release only now</span>' : closed === 'check' ? `<span class="hs-closed">${p.state ? 'Check rules' : 'Special terms'}</span>` : ''}</summary><div class="pr-in">${inside}</div></details>`;
  };
  const like = { kind: `${{ pier: 'piers and docks', jetty: 'jetties', bridge: 'bridges' }[p.kind]} on this kind of water`, water: 'piers, jetties and bridges on this kind of water', area: 'piers, jetties and bridges of every kind' }[got.like];
  return `<h3>What anglers catch in ${MONTHS[month - 1]}</h3>
    ${go.map(row).join('')}
    ${also.length ? `<p>Also common: ${esc(also.map((f) => f.name).join(', '))}.</p>` : ''}
    <p class="small muted">From ${got.n.toLocaleString()} anglers NOAA interviewed on ${like} in ${p.state ? esc(STATES[p.state].name) : 'this part of Florida'}, not at this pier alone. It counts fish kept and let go, in ${MONTHS[(month + 10) % 12]} to ${MONTHS[month % 12]}, 2015 to 2025.${srcHTML(data, [p.state ? 'noaa_anglers_gulf' : 'noaa_anglers'])}</p>
    ${disclaimerHTML(p.state ? p : null)}`;
}

export function cardHTML(data, p, month) {
  const st = p.status, list = p.state ? 'noaa_register' : 'fwc_piers';
  const status = st ? `<p><b>${esc(st.text)}</b>${srcHTML(data, st.src)}</p><p class="small">We checked on ${esc(niceDate(p.checked || (p.state ? data.gulfChecked : data.checked)))}. Storms and repairs can close a pier any day, so call before you drive.</p>`
    : p.state ? `<p><b>We have not checked if this one is open.</b> It is on NOAA's list of places its interviewers visit, 2026. Call before you drive.${srcHTML(data, [list])}</p>`
    : `<p><b>We have not checked this one.</b> It is on the state's list of public piers${p.seen ? `, and the state last visited in ${p.seen}` : ''}. Call before you drive.${srcHTML(data, ['fwc_piers'])}</p>`;
  const pay = p.pay && !p.facts ? p.state ? `There may be a fee.${srcHTML(data, [list])}` : `The ${p.pay.join(' and the ')} may charge a fee.${srcHTML(data, [list])}` : '';
  const rows = [['Where', esc([placeOf(p), p.on].filter(Boolean).join(' · '))], ['Hours', p.hours && `${esc(p.hours)}${srcHTML(data, [p.hours_src || 'fwc_piers'])}`], ['Cost', pay], ['License', licenseHTML(data, p)],
    ['Has', p.has && `${esc(p.has.join(', '))}${srcHTML(data, [list])}`], ['Does not have', p.lacks && esc(p.lacks.join(', '))]].filter(([, v]) => v);
  const sections = data.sections.filter((s) => s.id !== 'bridges' || p.kind === 'bridge').map((s) => (p.state ? { ...s, lines: s.lines.filter((l) => !/Keys/.test(l.text)) } : s));
  // Florida's license and shark rules stay in Florida. Freeing a hooked bird is the same everywhere, the law about feeding them is not
  const rules = p.state ? data.rules.filter((s) => s.id === 'birds').map((s) => ({ ...s, lines: s.lines.filter((l) => !/\blaw\b/.test(l.text)) })) : data.rules;
  const drive = p.rough ? encodeURIComponent(`${p.name}, ${p.city}, ${STATES[p.state].name}`) : `${p.lat},${p.lon}`;
  return `<h2 class="pr-name">${esc(p.name)}</h2>
    <div class="pr-status ${STATUS[st?.is]?.[1] || ''}">${chip(p)} <span>${KIND[p.kind]}, ${p.salt ? 'salt water' : 'fresh water'}</span>${status}</div>
    ${p.rough ? '<p class="small">We only know roughly where this one is, so it has no dot on the map.</p>' : ''}
    <div class="pr-btns">${p.rough ? '' : '<button type="button" class="wide-btn" data-pr-act="map">Show on map</button>'}<a class="wide-btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=${drive}" target="_blank" rel="noopener">Drive there</a>
      ${p.salt ? '<button type="button" class="wide-btn" data-pr-act="tides">Tides</button>' : ''}</div>
    ${p.facts ? linesHTML(data, p.facts) : ''}
    <dl class="kv pr-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${fishHTML(data, p, month)}
    ${p.salt ? `${sections.map((s) => foldHTML(data, s)).join('')}${rules.map((s) => foldHTML(data, s)).join('')}` : ''}
    <p class="small"><b>Fishing aid only. Not for navigation.</b></p>`;
}

/** Piers for the list: words match name, city, county or water; nearest first. Private ones only when searched for.
 *  Without words, only the side of the Florida line that `from` is on: nobody in Pensacola wants Alabama's license rules by surprise. */
export function findPiers(data, { text = '', water = 'salt', from }) {
  const gulf = inGulfStates(from.lon);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return data.piers.filter((p) => (water === 'all' || p.salt === (water === 'salt')) && (words.length || (p.status?.is !== 'private' && !!p.state === gulf))
    && words.every((w) => `${p.name} ${placeOf(p)} ${p.on}`.toLowerCase().includes(w)))
    .map((p) => ({ p, mi: distanceNM(from, p) * MI_PER_NM })).sort((a, b) => a.mi - b.mi);
}

export function initPiers({ map, getMyPosition = () => null, onMap, onTides, onRigs } = {}) {
  let water = 'salt';
  try { water = JSON.parse(localStorage.getItem(STORE))?.water || 'salt'; } catch { /* first time */ }
  let data = null, err = '', text = '', shown = PAGE, picked = null, listTop = 0, atMap = false;
  const sheet = document.createElement('section');
  sheet.id = 'piers-sheet';
  sheet.className = 'sheet views-sheet piers-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Fishing piers');
  document.body.appendChild(sheet);
  const close = '<button type="button" class="close-btn" data-pr-act="close" aria-label="Close">✕</button>';

  /** Where the list counts from, and is that past the Florida line? The same order as listHTML: you, the picked port, the map. */
  const west = () => inGulfStates((getMyPosition() || (atMap ? null : pickedInlet()) || { lon: map.getCenter().lng }).lon);
  function listHTML() {
    const me = getMyPosition(), port = me || atMap ? null : pickedInlet(), c = port ? { lng: port.lon, lat: port.lat } : map.getCenter();
    const from = me || { lon: c.lng, lat: c.lat }, gulf = inGulfStates(from.lon);
    const hits = findPiers(data, { text, water, from });
    if (gulf && data.noGulf) return '<p class="warn">The piers from Alabama to Texas did not load. Open this again when you have signal.</p>';
    if (gulf && !hits.length && water === 'fresh' && !text) return '<p>We only have salt water piers from Alabama to Texas.</p>';
    if (!hits.length) return `<p>No piers match.${water === 'all' ? '' : ' Try All.'}</p>`;
    return `<p class="small muted">${hits.length} ${hits.length === 1 ? 'place' : 'places'}, nearest to ${me ? 'you' : port ? esc(shortInlet(port)) : 'the middle of the map'} first. Miles are in a straight line.${me || !pickedInlet() ? '' : ` <button type="button" class="dp-link" data-pr-act="near">Use ${port ? 'the middle of the map' : esc(shortInlet(pickedInlet()))}</button>`}</p>
      ${hits.slice(0, shown).map(({ p, mi }) => `<button type="button" class="pr-row" data-pr-id="${esc(p.id)}"><span class="pr-row-txt"><b>${esc(p.name)}</b><small>${esc(placeOf(p))} · ${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi</small></span>${chip(p)}</button>`).join('')}
      ${hits.length > shown ? '<button type="button" class="wide-btn" data-pr-act="more">Show more</button>' : ''}`;
  }
  function render() {
    if (err || !data) { sheet.innerHTML = `${close}<h2>Fishing piers</h2>${err ? `<p class="warn">${esc(err)}</p>` : '<p class="rp-busy">Loading…</p>'}`; return; }
    if (picked) {
      sheet.innerHTML = `${close}<button type="button" class="tp-btn pr-back" data-pr-act="back">‹ All piers</button>${cardHTML(data, picked, new Date().getMonth() + 1)}`;
      return;
    }
    const gulf = west();
    const seg = [['salt', 'Salt'], ['fresh', 'Fresh'], ['all', 'All']];
    sheet.innerHTML = `${close}<h2>Fishing piers</h2>
      <help-note class="small">No boat needed. ${gulf ? "Public piers, jetties and fishing bridges from Alabama to Texas. Texas has the ones we could find, not all." : "Every public pier, jetty and fishing bridge on the state's list."}</help-note>
      <input class="vw-name pr-find" type="search" placeholder="Pier, town or county" aria-label="Find a pier, town or county" value="${esc(text)}">
      <div class="rp-scope" role="group" aria-label="Kind of water">${seg.map(([id, t]) => `<button type="button" data-pr-water="${id}" aria-pressed="${id === water}">${t}</button>`).join('')}</div>
      <button type="button" class="wide-btn" data-pr-act="all">Show them all on the map</button>
      ${foldHTML(data, data.sections[0])}
      <div class="pr-list">${listHTML()}</div>
      <p class="small muted">${gulf ? `We looked for news of each big pier on ${esc(niceDate(data.gulfChecked || data.checked))}. Florida's piers show when you are in Florida, or when you type a name.` : `We checked the biggest ocean piers and any with news of a closure on ${esc(niceDate(data.checked))}. The rest say Not checked.`}</p>`;
  }
  async function ensure() {
    try { data = await loadPiers(); err = ''; } catch (e) { console.error(e); err = 'Could not load the piers. Open the app once with signal so it can save them for offline use.'; }
  }
  onStates(() => { if (picked?.state && !sheet.hidden) { const y = sheet.scrollTop; render(); sheet.scrollTop = y; } }); // the state's rules came in
  const show = (p) => { if (p.state) loadStates(); listTop = sheet.scrollTop; picked = p; render(); sheet.scrollTop = 0; };

  sheet.addEventListener('input', (e) => {
    if (!e.target.classList.contains('pr-find')) return;
    text = e.target.value; shown = PAGE;
    sheet.querySelector('.pr-list').innerHTML = listHTML();
  });
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pr-act], [data-pr-id], [data-pr-water], [data-pr-rigs]');
    if (!b) return;
    const d = b.dataset;
    if (d.prId) return show(data.piers.find((p) => p.id === d.prId));
    if (d.prRigs) return onRigs?.(d.prRigs);
    if (d.prWater) {
      water = d.prWater; shown = PAGE;
      try { localStorage.setItem(STORE, JSON.stringify({ water })); } catch { /* storage blocked */ }
      return render();
    }
    if (d.prAct === 'close') api.close();
    else if (d.prAct === 'back') { picked = null; render(); sheet.scrollTop = listTop; }
    else if (d.prAct === 'more') { shown += PAGE; sheet.querySelector('.pr-list').innerHTML = listHTML(); }
    else if (d.prAct === 'all') { api.close(); onMap?.(null); }
    else if (d.prAct === 'near') { atMap = !atMap; render(); }
    else if (d.prAct === 'map') { api.close(); onMap?.(picked); }
    else if (d.prAct === 'tides') onTides?.(picked);
  });

  const api = {
    async open(id) {
      sheet.hidden = false;
      picked = null;
      if (!data || data.noGulf) { if (!data) render(); await ensure(); }
      if (sheet.hidden) return;
      picked = (id && data?.piers.find((p) => p.id === id)) || null;
      if (picked?.state) loadStates();
      render();
      sheet.scrollTop = 0;
    },
    close() { sheet.hidden = true; },
    search() {
      if (!data) { ensure(); return []; }
      return data.piers.map((p) => ({ name: p.name, lon: p.lon, lat: p.lat, pier: p.id, sub: `${KIND[p.kind]}, ${p.city || p.county}${p.state ? `, ${STATES[p.state].name}` : ''}` }));
    },
  };
  return api;
}

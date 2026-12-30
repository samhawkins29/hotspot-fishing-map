// Fishing piers (Plan > Fishing piers): every public pier, jetty and fishing bridge on FWC's list. Pick one to see if it is
// really open, what it costs, what anglers catch there this month, how to fish it and the rules that matter on a pier.
// Words, sources, grades and catch numbers: data/piers.json (tools/piers/). Docs: docs/PIERS.md.
//
// initPiers({ map, getMyPosition, onMap(pier), onTides(pier), onRigs(fishId) }) -> { open(id?), close(), search() }
//   search() -> [{ name, lon, lat, id }] for the search box, empty until the list has loaded
import { distanceNM } from './geo.js';
import { rulesFold, keepAt, disclaimerHTML } from './fishrules.js';
import { pickedInlet, shortInlet } from './inlets.js';
import { STATES } from './staterules.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const niceDate = (d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PAGE = 20, MAX_FISH = 8, MI_PER_NM = 1.15078;
const STORE = 'hotspot.piers.v1';
const KIND = { pier: 'Pier', jetty: 'Jetty', bridge: 'Fishing bridge' };
// what each checked status is called; anything not checked by hand is "Not checked"
const STATUS = { open: ['Open', 'pr-ok'], part: ['Partly open', 'pr-warn'], call: ['Call first', 'pr-warn'], closed: ['Closed', 'pr-bad'], nofish: ['No fishing', 'pr-bad'], private: ['Not public', 'pr-bad'], permit: ['Permit needed', 'pr-warn'] };
const SHUT = new Set(['closed', 'nofish', 'private']);
export const PIER_COLORS = { salt: '#00796b', fresh: '#5d7fa3', shut: '#8a8a8a' };

let dataP = null;
export function loadPiers() {
  if (!dataP) dataP = fetch('data/piers.json').then((r) => { if (!r.ok) throw new Error(`piers ${r.status}`); return r.json(); }).catch((e) => { dataP = null; throw e; });
  return dataP;
}
/** The dots for the map layer. */
export function pierDots(data) {
  return { type: 'FeatureCollection', features: data.piers.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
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
const placeOf = (p) => [p.city, p.county && `${p.county} County`].filter(Boolean).join(', ');

function licenseHTML(data, p) {
  if (!p.salt) return 'You need a freshwater license unless you are exempt.' + srcHTML(data, ['fwc_license']);
  if (p.license?.[1] === 'fwc_piers') return "FWC's list says this pier has a license that covers you. Ask before you fish." + srcHTML(data, ['fwc_piers']);
  if (p.license) return 'You do not need your own.' + srcHTML(data, [p.license[1]]);
  return 'Bring your own, unless the pier tells you its license covers you. Florida residents can get a free shoreline license.' + srcHTML(data, ['fwc_license', 'fwc_shoreline']);
}

function fishHTML(data, p, month) {
  if (!p.salt) return '<h3>What you can catch</h3><p>This one is on fresh water. The app only covers saltwater fish.</p>';
  const got = catchFor(data, p, month);
  if (!got) return '<h3>What you can catch</h3><p>There are no angler interviews for piers this far up the river, so we leave this blank.</p>';
  const all = Object.entries(got.pct).map(([id, pct]) => ({ id, pct, ...data.fish[id] }));
  const go = all.filter((f) => f.kind !== 'also').slice(0, MAX_FISH), also = all.filter((f) => f.kind === 'also').slice(0, 4);
  const row = (f) => {
    const closed = f.app && keepAt(f.app, p, true);
    const inside = [f.how && `<p>${esc(f.how)}${srcHTML(data, f.src)}</p>`,
      f.kind === 'shark' && '<p>Read "Sharks: read this first" below before you target one.</p>',
      f.app && `<button type="button" class="tp-btn" data-pr-rigs="${esc(f.app)}">Rigs for this fish</button>`, f.app && rulesFold(f.app, p)].filter(Boolean).join('');
    return `<details class="pr-fish"><summary><b>${esc(f.name)}</b><span class="pr-odds">${oneIn(f.pct)}</span>${closed === 'closed' ? '<span class="hs-closed">Release only now</span>' : closed === 'check' ? '<span class="hs-closed">Special terms</span>' : ''}</summary><div class="pr-in">${inside}</div></details>`;
  };
  const like = { kind: `${{ pier: 'piers and docks', jetty: 'jetties', bridge: 'bridges' }[p.kind]} on this kind of water`, water: 'piers, jetties and bridges on this kind of water', area: 'piers, jetties and bridges of every kind' }[got.like];
  return `<h3>What anglers catch in ${MONTHS[month - 1]}</h3>
    ${go.map(row).join('')}
    ${also.length ? `<p>Also common: ${esc(also.map((f) => f.name).join(', '))}.</p>` : ''}
    <p class="small muted">From ${got.n.toLocaleString()} anglers NOAA interviewed on ${like} in this part of Florida, not at this pier alone. It counts fish kept and let go, in ${MONTHS[(month + 10) % 12]} to ${MONTHS[month % 12]}, 2015 to 2025.${srcHTML(data, ['noaa_anglers'])}</p>
    ${disclaimerHTML()}`;
}

export function cardHTML(data, p, month) {
  const st = p.status;
  const status = st ? `<p><b>${esc(st.text)}</b>${srcHTML(data, st.src)}</p><p class="small">We checked on ${esc(niceDate(data.checked))}. Storms and repairs can close a pier any day, so call before you drive.</p>`
    : `<p><b>We have not checked this one.</b> It is on the state's list of public piers${p.seen ? `, and the state last visited in ${p.seen}` : ''}. Call before you drive.${srcHTML(data, ['fwc_piers'])}</p>`;
  const pay = p.pay && !p.facts ? `The ${p.pay.join(' and the ')} may charge a fee.${srcHTML(data, ['fwc_piers'])}` : '';
  const rows = [['Where', esc([placeOf(p), p.on].filter(Boolean).join(' · '))], ['Hours', p.hours && `${esc(p.hours)}${srcHTML(data, [p.hours_src || 'fwc_piers'])}`], ['Cost', pay], ['License', licenseHTML(data, p)],
    ['Has', p.has && `${esc(p.has.join(', '))}${srcHTML(data, ['fwc_piers'])}`], ['Does not have', p.lacks && esc(p.lacks.join(', '))]].filter(([, v]) => v);
  const sections = data.sections.filter((s) => s.id !== 'bridges' || p.kind === 'bridge');
  return `<h2 class="pr-name">${esc(p.name)}</h2>
    <div class="pr-status ${STATUS[st?.is]?.[1] || ''}">${chip(p)} <span>${KIND[p.kind]}, ${p.salt ? 'salt water' : 'fresh water'}</span>${status}</div>
    <div class="pr-btns"><button type="button" class="wide-btn" data-pr-act="map">Show on map</button><a class="wide-btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=${p.lat},${p.lon}" target="_blank" rel="noopener">Drive there</a>
      ${p.salt ? '<button type="button" class="wide-btn" data-pr-act="tides">Tides</button>' : ''}</div>
    ${p.facts ? linesHTML(data, p.facts) : ''}
    <dl class="kv pr-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${fishHTML(data, p, month)}
    ${p.salt ? `${sections.map((s) => foldHTML(data, s)).join('')}${data.rules.map((s) => foldHTML(data, s)).join('')}` : ''}
    <p class="small"><b>Fishing aid only. Not for navigation.</b></p>`;
}

/** Piers for the list: words match name, city, county or water; nearest first. Private ones only when searched for. */
export function findPiers(data, { text = '', water = 'salt', from }) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return data.piers.filter((p) => (water === 'all' || p.salt === (water === 'salt')) && (words.length || p.status?.is !== 'private')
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

  function listHTML() {
    const me = getMyPosition(), port = me || atMap ? null : pickedInlet(), c = port ? { lng: port.lon, lat: port.lat } : map.getCenter();
    const hits = findPiers(data, { text, water, from: me || { lon: c.lng, lat: c.lat } });
    if (!hits.length) return `<p>No piers match.${water === 'all' ? '' : ' Try All.'}</p>`;
    const far = port?.state ? `<p class="warn">This list is Florida only so far. The piers in ${esc(STATES[port.state].name)} are not in it yet.</p>` : '';
    return `${far}<p class="small muted">${hits.length} ${hits.length === 1 ? 'place' : 'places'}, nearest to ${me ? 'you' : port ? esc(shortInlet(port)) : 'the middle of the map'} first. Miles are in a straight line.${me || !pickedInlet() ? '' : ` <button type="button" class="dp-link" data-pr-act="near">Use ${port ? 'the middle of the map' : esc(shortInlet(pickedInlet()))}</button>`}</p>
      ${hits.slice(0, shown).map(({ p, mi }) => `<button type="button" class="pr-row" data-pr-id="${esc(p.id)}"><span class="pr-row-txt"><b>${esc(p.name)}</b><small>${esc(placeOf(p))} · ${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi</small></span>${chip(p)}</button>`).join('')}
      ${hits.length > shown ? '<button type="button" class="wide-btn" data-pr-act="more">Show more</button>' : ''}`;
  }
  function render() {
    if (err || !data) { sheet.innerHTML = `${close}<h2>Fishing piers</h2>${err ? `<p class="warn">${esc(err)}</p>` : '<p class="rp-busy">Loading…</p>'}`; return; }
    if (picked) {
      sheet.innerHTML = `${close}<button type="button" class="tp-btn pr-back" data-pr-act="back">‹ All piers</button>${cardHTML(data, picked, new Date().getMonth() + 1)}`;
      return;
    }
    const seg = [['salt', 'Salt'], ['fresh', 'Fresh'], ['all', 'All']];
    sheet.innerHTML = `${close}<h2>Fishing piers</h2>
      <help-note class="small">No boat needed. Every public pier, jetty and fishing bridge on the state's list.</help-note>
      <input class="vw-name pr-find" type="search" placeholder="Pier, town or county" aria-label="Find a pier, town or county" value="${esc(text)}">
      <div class="rp-scope" role="group" aria-label="Kind of water">${seg.map(([id, t]) => `<button type="button" data-pr-water="${id}" aria-pressed="${id === water}">${t}</button>`).join('')}</div>
      <button type="button" class="wide-btn" data-pr-act="all">Show them all on the map</button>
      ${foldHTML(data, data.sections[0])}
      <div class="pr-list">${listHTML()}</div>
      <p class="small muted">We checked the biggest ocean piers and any with news of a closure on ${esc(niceDate(data.checked))}. The rest say Not checked.</p>`;
  }
  async function ensure() {
    try { data = await loadPiers(); err = ''; } catch (e) { console.error(e); err = 'Could not load the piers. Open the app once with signal so it can save them for offline use.'; }
  }
  const show = (p) => { listTop = sheet.scrollTop; picked = p; render(); sheet.scrollTop = 0; };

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
      if (!data) { render(); await ensure(); }
      if (sheet.hidden) return;
      picked = (id && data?.piers.find((p) => p.id === id)) || null;
      render();
      sheet.scrollTop = 0;
    },
    close() { sheet.hidden = true; },
    search() {
      if (!data) { ensure(); return []; }
      return data.piers.map((p) => ({ name: p.name, lon: p.lon, lat: p.lat, pier: p.id, sub: `${KIND[p.kind]}, ${p.city || p.county}` }));
    },
  };
  return api;
}

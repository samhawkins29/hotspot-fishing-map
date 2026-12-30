// Guides (Plan > Guides): plain-language how-to guides kept as data, one file per guide.
//
// data/guides/index.json lists the guides; data/guides/<id>.json holds one guide. See docs/GUIDES.md for the
// format. Guides are read-only text plus small pickers (area, fish): no settings. They work offline once cached.
// Size, bag and season limits are never stored in a guide: a { "fwc": ... } block shows the daily FWC/NOAA
// disclaimer and links instead (js/fishrules.js).
//
// initGuides({ beforeOpen }) -> { open(id?), close(), toggle() }
// openGuide(id) opens one guide from anywhere (trip prep rundowns link here).
import { iconFor, iconSVG } from './icons.js';
import { disclaimerHTML, rulesBlock, fishRulesReady } from './fishrules.js';
import { rigArtHTML, bindRigArt } from './rig-art.js';
import { loadPremium, buildView } from './rig-premium.js';
import { bookRigSized } from './tripprep-engine.js';
import { pickedInlet, portById } from './inlets.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// **bold** is the only markup allowed in guide text (escaped first, so data can't inject HTML)
const txt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const PICK_KEY = 'hotspot.guides.pick.v1';
const REGIONS = ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN'].map((id) => ({ id }));
const TRIP_KEY = 'hotspot.tripprep.v1';

let indexP = null, tackleP = null, bookP = null;
const guideP = new Map();
const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); });
export function loadIndex() {
  if (!indexP) indexP = getJSON('data/guides/index.json').catch((e) => { indexP = null; throw e; });
  return indexP;
}
export function loadGuide(id) {
  if (!/^[a-z0-9_-]+$/.test(id)) return Promise.reject(new Error('bad guide id'));
  if (!guideP.has(id)) guideP.set(id, getJSON(`data/guides/${id}.json`).catch((e) => { guideP.delete(id); throw e; }));
  return guideP.get(id);
}
function loadTackle() {
  if (!tackleP) tackleP = getJSON('data/tackle.json').catch(() => { tackleP = null; return null; });
  return tackleP;
}
// Samuel's Rig Book rigs (tools/import_rigbook.py); optional
function loadBook() {
  if (!bookP) bookP = getJSON('data/rigbook.json').catch(() => { bookP = null; return null; });
  return bookP;
}
const RIG_BOOK = 'https://samhawkins29.github.io/Rig-Book/';
function drawing(rig, key, opts = {}) {
  try { return rigArtHTML(rig, { key, ...opts }); } catch (e) { console.warn('rig drawing', rig?.name, e); return ''; }
}
// size picked per rig in guides (no fish to tie it to): kept for this visit only
const guideSizes = {};
/** A trip prep rig (data/tackle.json) as a tappable drawing; rigs with size options get the Size drop-down. */
function tackleRigHTML(id, t) {
  let art = t.art, sz = null;
  if (t.sizes?.length) {
    sz = t.sizes.find((s) => s.id === guideSizes[id]) || t.sizes.find((s) => s.id === t.default_size) || t.sizes[0];
    art = sz.art || art;
  }
  const parts = sz?.parts || t.parts;
  const v = buildView(`tackle:${id}`, art, sz?.id);
  return `<div class="gd-rig"><b>${esc(t.name)}</b>
    ${art ? drawing({ ...v.art, name: t.name }, `gtk|${id}`, { build: v.build, sizes: t.sizes, size: sz?.id, sizeFor: sz?.for }) : ''}
    ${parts?.length ? `<details class="tp-how"><summary>Parts list</summary><p class="gd-parts">${parts.map(esc).join('; ')}</p></details>` : ''}
    ${t.when ? `<p class="gd-muted">${esc(t.when)}</p>` : ''}</div>`;
}
function bookRigHTML(r0) {
  const r = bookRigSized(r0, guideSizes[`book:${r0.id}`]);
  const v = buildView(`book:${r.id}`, r, r.sizeId);
  return `<div class="tp-book gd-book">
      <p class="tp-book-name"><b>${esc(r.name)}</b>${r.origin === 'samuel' ? ' <span class="tp-book-who">Samuel\'s rig</span>' : r.captain ? ` <span class="tp-book-who">${esc(r.captain)}</span>` : ''}</p>
      ${r.summary ? `<p class="gd-muted">${esc(r.summary)}</p>` : ''}
      ${drawing(v.art, `gbook|${r.id}`, { build: v.build, sizes: r.sizeSets, size: r.sizeId, sizeFor: r.sizeFor })}
      <a class="tp-btn tp-book-link" href="${RIG_BOOK}#/rig/${encodeURIComponent(r.id)}" target="_blank" rel="noopener">Step through in Rig Book</a>
    </div>`;
}

function savedPicks() { try { return JSON.parse(localStorage.getItem(PICK_KEY)) || {}; } catch { return {}; } }
function savePick(key, val) { try { const p = savedPicks(); p[key] = val; localStorage.setItem(PICK_KEY, JSON.stringify(p)); } catch { /* storage blocked */ } }
/** Default pick: for a port, where the trip leaves from. Else what the person chose last, the trip prep area, or the first option. */
function defaultPick(key, options) {
  if (key === 'port') {
    const from = pickedInlet()?.id;
    const o = from && options.find((x) => x.near?.includes(from));
    if (o) return o.id;
  }
  const p = savedPicks()[key];
  if (p && options.some((o) => o.id === p)) return p;
  if (key === 'region') {
    try { const t = JSON.parse(localStorage.getItem(TRIP_KEY)); if (t?.region && options.some((o) => o.id === t.region)) return t.region; } catch { /* none */ }
  }
  return options[0]?.id;
}

/** A fish id as a name: 'greater_amberjack' to 'Greater amberjack'. */
const ruleName = (id) => { const n = id.replace(/_/g, ' '); return n[0].toUpperCase() + n.slice(1); };

/** Render guide blocks to HTML. ctx = { guide, tackle } */
export function blocksHTML(blocks, ctx) {
  return (blocks || []).map((b) => blockHTML(b, ctx)).join('');
}
function srcHTML(ids, ctx) {
  if (!ids?.length) return '';
  const all = ctx.guide?.sources || {};
  const items = ids.map((id) => all[id]).filter(Boolean);
  if (!items.length) return '';
  return `<p class="gd-src">Source: ${items.map((s) => (s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title))).join(' · ')}</p>`;
}
function blockHTML(b, ctx) {
  let h = '';
  if (b.h) h += `<h4>${txt(b.h)}</h4>`;
  if (b.p) h += `<p>${txt(b.p)}</p>`;
  if (b.list) h += `<ul class="gd-list">${b.list.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>`;
  if (b.steps) h += `<ol class="gd-list">${b.steps.map((x) => `<li>${txt(x)}</li>`).join('')}</ol>`;
  if (b.table) {
    h += `<div class="gd-table-wrap"><table class="gd-table"><thead><tr>${b.table.head.map((c) => `<th>${txt(c)}</th>`).join('')}</tr></thead>`
      + `<tbody>${b.table.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${txt(c)}</th>` : `<td>${txt(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  if (b.tip) h += `<p class="gd-tip">${txt(b.tip)}</p>`;
  if (b.warn) h += `<p class="gd-warn">${txt(b.warn)}</p>`;
  if (b.verdict) h += `<div class="gd-verdict"><b>${txt(b.verdict.title || 'Bottom line')}</b><p>${txt(b.verdict.text)}</p></div>`;
  if (b.fwc) h += `<div class="gd-fwc">${typeof b.fwc === 'string' ? `<p>${txt(b.fwc)}</p>` : ''}${disclaimerHTML()}</div>`;
  if (b.rigs) {
    // ids from data/tackle.json rigs or from Samuel's Rig Book (data/rigbook.json)
    h += b.rigs.map((id) => {
      const t = ctx.tackle?.rigs?.[id];
      if (t) return tackleRigHTML(id, t);
      const r = ctx.book?.rigs?.find((x) => x.id === id);
      return r ? bookRigHTML(r) : '';
    }).join('');
  }
  if (b.rules) h += `<div class="gd-rules">${b.rules.map((id) => `<h4>${esc(ruleName(id))}</h4>${rulesBlock(id, b.region ?? ctx.picks?.region ?? pickedInlet()?.state ?? defaultPick('region', REGIONS))}`).join('')}</div>`;
  if (b.pick) h += pickHTML(b.pick, ctx);
  if (b.guide && (!ctx.index || ctx.index.has(b.guide.id))) h += `<p><button type="button" class="gd-link" data-gd-open="${esc(b.guide.id)}">${txt(b.guide.label || 'Open guide')} ›</button></p>`;
  h += srcHTML(b.src, ctx);
  return h;
}
function pickHTML(pk, ctx) {
  const key = pk.key || 'pick';
  // a port shows up once one of its inlets is on our map and on the side of the Florida line you leave from
  const options = key === 'port' ? pk.options.filter((o) => !o.near || o.near.some((n) => { const p = portById(n); return p && !p.state === !pickedInlet()?.state; })) : pk.options;
  const cur = ctx.picks?.[key] ?? defaultPick(key, options);
  const opt = options.find((o) => o.id === cur) || options[0];
  return `<div class="gd-pick"><label class="gd-pick-lbl">${txt(pk.label)}
      <select class="gd-select" data-gd-pick="${esc(key)}">${options.map((o) => `<option value="${esc(o.id)}"${o.id === opt?.id ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>
    <div class="gd-pick-body">${opt ? blocksHTML(opt.blocks, ctx) : ''}</div></div>`;
}

/** Whole guide (sections fold so the first screen is short). */
export function guideHTML(g, ctx) {
  ctx = { ...ctx, guide: g };
  const toc = g.sections.map((s) => `<button type="button" class="gd-chip" data-gd-jump="${esc(s.id)}">${esc(s.short || s.title)}</button>`).join('');
  const secs = g.sections.map((s, i) => `<details class="gd-sec" id="gd-${esc(g.id)}-${esc(s.id)}"${i === 0 || ctx.open?.has(s.id) ? ' open' : ''} data-gd-sec="${esc(s.id)}">
      <summary>${esc(s.title)}</summary><div class="gd-sec-body">${blocksHTML(s.blocks, ctx)}</div></details>`).join('');
  return `<article class="gd-doc">
    <h2 class="gd-title">${esc(g.title)}</h2>
    ${g.summary ? `<p class="gd-sum">${txt(g.summary)}</p>` : ''}
    <nav class="gd-toc" aria-label="Jump to">${toc}</nav>
    ${secs}
    ${g.updated ? `<p class="gd-muted">Last checked ${esc(g.updated)}. Fishing aid only. Not for navigation.</p>` : ''}
  </article>`;
}

let instance = null;
/** Open a guide by id from anywhere in the app (no-op until initGuides ran). */
export function openGuide(id) { instance?.open(id); }

export function initGuides({ beforeOpen } = {}) {
  const sheet = document.createElement('section');
  sheet.id = 'guides-sheet';
  sheet.className = 'sheet views-sheet guides-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Guides');
  document.body.appendChild(sheet);
  let current = null; // guide id or null for the list
  let picks = {};
  let openSecs = new Set();
  const openGroups = new Set(); // groups you opened in the list

  const close = '<button type="button" class="close-btn" data-gd-close aria-label="Close">✕</button>';
  async function renderList() {
    sheet.innerHTML = `${close}<h3>Guides</h3><help-note class="gd-muted">How-to guides for Florida fishing. Tap one to read it. Works offline.</help-note><div class="gd-cards">Loading…</div>`;
    try {
      const idx = await loadIndex();
      if (current) return;
      const card = (g) => `<button type="button" class="gd-card" data-gd-open="${esc(g.id)}">
          <span class="gd-card-ico" aria-hidden="true">${iconSVG(iconFor(g.icon) || 'book')}</span><span class="gd-card-txt"><b>${esc(g.title)}</b><small>${esc(g.summary || '')}</small></span></button>`;
      // the first group is in view; the others are one line each, naming what is inside
      const names = (list) => list.slice(0, 3).map((g) => g.title.split(':')[0]).join(', ') + (list.length > 3 ? ` and ${list.length - 3} more` : '');
      sheet.querySelector('.gd-cards').innerHTML = idx.groups.map((k, n) => {
        const list = idx.guides.filter((g) => (idx.groups.some((x) => x.id === g.group) ? g.group : idx.groups.at(-1).id) === k.id);
        return !list.length ? '' : n === 0 ? list.map(card).join('')
          : `<details class="more" data-gd-group="${esc(k.id)}"${openGroups.has(k.id) ? ' open' : ''}><summary><span>${esc(k.title)} (${list.length}) <small>${esc(names(list))}</small></span></summary><div class="more-body gd-cards">${list.map(card).join('')}</div></details>`;
      }).join('');
    } catch {
      sheet.querySelector('.gd-cards').textContent = 'Guides could not load. Open the app once with signal so they are saved for offline.';
    }
  }
  async function renderGuide(id, keepScroll = false) {
    const scroll = sheet.scrollTop;
    if (!keepScroll) sheet.innerHTML = `${close}<button type="button" class="gd-back" data-gd-back>‹ All guides</button><p>Loading…</p>`;
    try {
      const [g, tackle, book, idx] = await Promise.all([loadGuide(id), loadTackle(), loadBook(), loadIndex().catch(() => null), fishRulesReady, loadPremium()]);
      if (current !== id) return;
      // links to guides that aren't in this build are hidden
      const index = idx ? new Set(idx.guides.map((x) => x.id)) : null;
      sheet.innerHTML = `${close}<button type="button" class="gd-back" data-gd-back>‹ All guides</button>${guideHTML(g, { tackle, book, index, picks, open: openSecs })}`;
      sheet.scrollTop = keepScroll ? scroll : 0;
    } catch {
      sheet.innerHTML = `${close}<button type="button" class="gd-back" data-gd-back>‹ All guides</button><p>This guide could not load. Open the app once with signal so it is saved for offline.</p>`;
    }
  }
  function render() { return current ? renderGuide(current) : renderList(); }

  sheet.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-gd-close')) api.close();
    else if (t.hasAttribute('data-gd-back')) { current = null; render(); }
    else if (t.dataset.gdOpen) { current = t.dataset.gdOpen; picks = {}; openSecs = new Set(); render(); }
    else if (t.dataset.gdJump) {
      const d = sheet.querySelector(`[data-gd-sec="${CSS.escape(t.dataset.gdJump)}"]`);
      if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    }
  });
  // rig drawings: tap a part for its card; the Size drop-down redraws the rig with that matched set
  bindRigArt(sheet, {
    onBuild: () => (current ? renderGuide(current, true) : null),
    onSize(key, sizeId) {
      const [kind, id] = key.split('|');
      if (kind === 'gbook') guideSizes[`book:${id}`] = sizeId;
      else if (kind === 'gtk') guideSizes[id] = sizeId;
      else return;
      if (current) renderGuide(current, true);
    },
  });
  // "Full guide" button on a fish card
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-fish-guide]');
    if (b) api.open(b.dataset.fishGuide);
  });
  sheet.addEventListener('toggle', (e) => {
    const s = e.target.dataset?.gdSec, k = e.target.dataset?.gdGroup;
    if (k) openGroups[e.target.open ? 'add' : 'delete'](k);
    if (s) (e.target.open ? openSecs.add(s) : openSecs.delete(s));
  }, true);
  sheet.addEventListener('change', (e) => {
    const key = e.target.dataset?.gdPick;
    if (!key) return;
    picks[key] = e.target.value;
    savePick(key, e.target.value);
    if (current) renderGuide(current, true);
  });

  const api = {
    open(id) { beforeOpen?.(); if (id) { current = id; picks = {}; openSecs = new Set(); } sheet.hidden = false; render(); },
    close() { sheet.hidden = true; },
    toggle() { sheet.hidden ? api.open() : api.close(); },
    get current() { return current; },
  };
  instance = api;
  return api;
}

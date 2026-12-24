// Searchable layers / species panel.
// createSearchPanel(containerEl, { sections }) -> controller
//   sections: [{ id, title, collapsed?, limit?, items: [{ id, label, keywords?, on, opacity?, swatches?, note?,
//               onToggle(on), onOpacity?(x), filterKey? }],
//               filters?: [{ id, label }],    // optional category chips; items without filterKey always show
//               legend? }                     // optional one-line text under the chips (season dot key)
//   item.hint: one short line on what it is for; item.note: the full explanation (what it shows, what anglers use it
//     for, why it is on marine charts). Both are helpful notes: with Settings > Helpful notes on, the hint shows under
//     the label and the note is behind ⋯; off, both wait behind a small "!" on the row (js/notes.js).
//   item.alert: a line that always shows (closed season, safety, old data); item.facts: plain info behind ⋯, not a note
//   item.parent: id of the item this one sits under (indented, kept together)
//   item.choices: [{ id, label }] + item.value + item.onChoose(id, item) -> segmented one-of picker instead of a checkbox
//   item.opacityLabel / item.showOpacity: rename or hide the ⋯ slider
//   item.inlineOpacity: show the slider right under the row while the layer is on (not behind ⋯)
//   item.keyOpen: show the color key right under the row while the layer is on (not behind ⋯)
//   item.rare: waits behind "More" until it is on or searched for
//   section.fixed: rows keep their order (normally the ones that are on come first); section.sub: small text by the title
//   item.status: optional 'peak' | 'fair' | 'slow' | 'off' -> colored dot before the label (good time to fish, not legal season)

import { notesOn } from './notes.js';

const SYNONYMS = {
  mahi: ['dolphinfish', 'dolphin', 'dorado'],
  dolphin: ['dolphinfish', 'mahi'],
  kings: ['king mackerel', 'kingfish'],
  king: ['king mackerel', 'kingfish'],
  kingfish: ['king mackerel'],
  ajs: ['amberjack'],
  aj: ['amberjack'],
  ono: ['wahoo'],
  sails: ['sailfish'],
  temp: ['sea surface temperature', 'sst', 'temperature', 'water temp'],
  temperature: ['sst', 'sea surface temperature'],
  sst: ['sea surface temperature', 'temperature'],
  water: ['sea surface temperature', 'sst'],
  chloro: ['chlorophyll'],
  chl: ['chlorophyll'],
  color: ['chlorophyll', 'water color'],
  green: ['chlorophyll'],
  reef: ['structure', 'reefs', 'artificial reef', 'wreck'],
  reefs: ['structure', 'reef'],
  wreck: ['wrecks', 'structure'],
  wrecks: ['wreck', 'structure'],
  structure: ['reef', 'wreck', 'hard bottom'],
  bottom: ['hard bottom', 'reef'],
  depth: ['contours', 'bathymetry'],
  contour: ['contours', 'depth'],
  chart: ['nautical chart', 'noaa'],
  map: ['nautical chart'],
  snapper: ['red snapper', 'mangrove snapper', 'vermilion snapper'],
  grouper: ['gag', 'red grouper', 'scamp'],
  tuna: ['blackfin tuna', 'yellowfin tuna'],
  marlin: ['blue marlin', 'white marlin'],
  waypoints: ['gpx', 'marks'],
  marks: ['waypoints', 'gpx'],
  gpx: ['waypoints'],
  hotspot: ['hot spots', 'fish'],
  hotspots: ['hot spots', 'fish'],
  front: ['temperature break', 'fronts', 'break'],
  break: ['front', 'temperature break'],
};

const STATUS_WORDS = { peak: 'Hot month', fair: 'Fair month', slow: 'Slow month', off: 'Not around now' };

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function haystack(item, section) {
  return ' ' + norm([item.label, ...[].concat(item.keywords || []), section.title].join(' ')) + ' ';
}

/** True when every query word (or one of its synonyms) matches a word prefix in the haystack. */
function matches(hay, qWords) {
  return qWords.every((w) => {
    const alts = [w, ...(SYNONYMS[w] || [])].map(norm);
    return alts.some((a) => hay.includes(' ' + a) || (a.length >= 4 && hay.includes(a)));
  });
}

/** Shared with the rail search (js/rail.js): split a query into words, and test a text against them. */
export function queryWords(q) { return norm(q).split(' ').filter(Boolean); }
export function textMatches(text, words) { return matches(' ' + norm(text) + ' ', words); }

export function createSearchPanel(containerEl, { sections = [] } = {}) {
  let data = sections;
  let query = '';
  const expanded = new Set();   // sections with "show all"
  const collapsed = new Set(data.filter((s) => s.collapsed).map((s) => s.id));
  const openMore = new Set();   // items with opacity row open
  const openNote = new Set();   // items with their "!" note open (Helpful notes off)
  const FILTER_KEY = 'hotspot.panel.filters.v1';
  let activeFilter = {};        // section id -> filter id ('' = all)
  try { activeFilter = JSON.parse(localStorage.getItem(FILTER_KEY)) || {}; } catch { activeFilter = {}; }

  containerEl.classList.add('sp');
  containerEl.innerHTML = `
    <div class="sp-search">
      <input type="search" class="sp-input" placeholder="Search layers or fish (e.g. mahi, temp, reef)" aria-label="Search layers and species" autocomplete="off">
      <button type="button" class="sp-clear" aria-label="Clear search" hidden>✕</button>
    </div>
    <div class="sp-body"></div>`;
  const input = containerEl.querySelector('.sp-input');
  const clearBtn = containerEl.querySelector('.sp-clear');
  const body = containerEl.querySelector('.sp-body');

  input.addEventListener('input', () => { query = input.value; clearBtn.hidden = !query; render(); });
  clearBtn.addEventListener('click', () => { input.value = ''; query = ''; clearBtn.hidden = true; render(); input.focus(); });

  function findItem(id) {
    for (const s of data) for (const it of s.items) if (it.id === id) return it;
    return null;
  }

  function itemHTML(it) {
    const sw = (it.swatches || []).map((s) =>
      `<span class="sp-swatch"><i class="${s.line ? 'line' : ''}" style="background:${esc(s.color)}"></i>${esc(s.label)}</span>`).join('');
    const hasOpacity = typeof it.opacity === 'number' && it.onOpacity && it.showOpacity !== false;
    const inlineOp = hasOpacity && it.inlineOpacity;
    const more = openMore.has(it.id);
    const pct = hasOpacity ? Math.round(it.opacity * 100) : 0;
    const opRow = (cls) => `<div class="sp-opacity${cls}"><span>${esc(it.opacityLabel || 'Opacity')}</span><input type="range" min="0" max="100" step="5" value="${pct}" aria-label="${esc(it.opacityLabel || `${it.label} opacity`)}"><output>${pct}%</output></div>`;
    const inline = inlineOp ? opRow(' sp-inline-op') : '';
    const notes = notesOn();
    const help = !!(it.hint || it.note);
    const lines = (notes && it.hint ? `<small class="sp-hint">${esc(it.hint)}</small>` : '') + (it.alert ? `<small class="sp-hint sp-alert">${esc(it.alert)}</small>` : '');
    const inMore = [it.facts, notes ? it.note : ''].filter(Boolean);
    const keyRow = sw && it.keyOpen ? `<div class="sp-swatches sp-key">${sw}</div>` : '';
    const hasMore = (hasOpacity && !inlineOp) || (sw && !keyRow) || inMore.length;
    const extra = more && hasMore ? `<div class="sp-extra">
        ${hasOpacity && !inlineOp ? opRow('') : ''}
        ${sw && !keyRow ? `<div class="sp-swatches">${sw}</div>` : ''}
        ${inMore.map((t) => `<div class="sp-note">${esc(t)}</div>`).join('')}
      </div>` : '';
    const noteOpen = !notes && help && openNote.has(it.id);
    const noteBtn = !notes && help ? `<button type="button" class="sp-bang" aria-expanded="${noteOpen}" aria-label="What is ${esc(it.label)}?"><span class="hn-btn" aria-hidden="true">!</span></button>` : '';
    const noteBox = noteOpen ? `<div class="sp-extra">${[it.hint && `${it.hint}.`, it.note].filter(Boolean).map((t) => `<div class="sp-note">${esc(t)}</div>`).join('')}</div>` : '';
    const moreBtn = hasMore ? `<button type="button" class="sp-more" aria-expanded="${more}" aria-label="More options for ${esc(it.label)}">⋯</button>` : '';
    if (it.choices) {
      // one-of-several picker (base map): label + segmented buttons, no checkbox
      return `<div class="sp-item sp-pick" data-id="${esc(it.id)}">
      <div class="sp-row">
        <div class="sp-pick-main"><span class="sp-label">${esc(it.label)}${lines}</span>
          <div class="sp-seg" role="radiogroup" aria-label="${esc(it.label)}">${it.choices.map((c) =>
            `<button type="button" class="sp-seg-btn" role="radio" data-choice="${esc(c.id)}" aria-checked="${c.id === it.value}">${esc(c.label)}</button>`).join('')}</div>
        </div>
        ${noteBtn}${moreBtn}
      </div>
      ${noteBox}
      ${extra}
    </div>`;
    }
    return `<div class="sp-item${it.on ? ' on' : ''}${it.parent ? ' sp-sub' : ''}" data-id="${esc(it.id)}">
      <div class="sp-row">
        <label class="sp-toggle"><input type="checkbox" ${it.on ? 'checked' : ''}>${it.status ? `<span class="sp-dot s-${esc(it.status)}" role="img" aria-label="${esc(STATUS_WORDS[it.status] || it.status)}" title="${esc(STATUS_WORDS[it.status] || it.status)}"></span>` : ''}<span class="sp-label">${esc(it.label)}${lines}</span></label>
        ${noteBtn}${moreBtn}
      </div>
      ${noteBox}
      ${keyRow}
      ${inline}
      ${extra}
      ${it.attach ? `<div class="sp-attach" data-attach="${esc(it.id)}"></div>` : ''}
    </div>`;
  }

  function render() {
    const qWords = norm(query).split(' ').filter(Boolean);
    let html = '';
    let total = 0;
    for (const s of data) {
      let items = s.items;
      const f = s.filters?.length ? (activeFilter[s.id] || '') : '';
      if (f && !s.filters.some((x) => x.id === f)) activeFilter[s.id] = '';
      else if (f && !qWords.length) items = items.filter((it) => !it.filterKey || it.filterKey === f); // a search looks past the filter chip
      if (qWords.length) items = items.filter((it) => matches(haystack(it, s), qWords));
      if (qWords.length && !items.length) continue;
      total += items.length;
      const isCollapsed = !qWords.length && collapsed.has(s.id);
      const limit = s.limit ?? 6;
      // when not searching: show items that are on first, then the rest
      // sub-items (it.parent = parent id) always stay right under their parent
      if (!qWords.length) {
        const subs = new Map();
        for (const i of items) if (i.parent) (subs.get(i.parent) || subs.set(i.parent, []).get(i.parent)).push(i);
        const tops = items.filter((i) => !i.parent || !items.some((p) => p.id === i.parent));
        const ordered = s.fixed ? tops : [...tops.filter((i) => i.choices || i.on || (subs.get(i.id) || []).some((c) => c.on)), ...tops.filter((i) => !(i.choices || i.on || (subs.get(i.id) || []).some((c) => c.on)))];
        items = ordered.flatMap((i) => [i, ...(subs.get(i.id) || [])]);
      }
      const rare = s.fixed && !qWords.length ? items.filter((i) => i.rare && !i.on) : [];
      const folds = s.fixed ? rare.length > 0 : items.length > limit + 1;
      const showAll = qWords.length || expanded.has(s.id) || !folds;
      const shown = showAll ? items : s.fixed ? items.filter((i) => !rare.includes(i)) : items.slice(0, limit);
      const onCount = s.items.filter((i) => i.on).length;
      html += `<section class="sp-section" data-sid="${esc(s.id)}">
        <button type="button" class="sp-head" aria-expanded="${!isCollapsed}">
          <span>${esc(s.title)}${s.sub ? ` <small class="sp-headsub">${esc(s.sub)}</small>` : ''}</span>${onCount && !s.sub ? `<span class="sp-count">${onCount} on</span>` : ''}<span class="sp-chev">${isCollapsed ? '▸' : '▾'}</span>
        </button>
        ${isCollapsed || !s.filters?.length ? '' : `<div class="sp-chips" role="group" aria-label="Filter ${esc(s.title)}">${
          [{ id: '', label: 'All' }, ...s.filters].map((x) => `<button type="button" class="sp-chip" data-filter="${esc(x.id)}" aria-pressed="${(activeFilter[s.id] || '') === x.id}">${esc(x.label)}</button>`).join('')}</div>`}
        ${isCollapsed || !s.legend ? '' : `<div class="sp-legend"><span class="sp-legend-where">${esc(s.legend)}:</span> <span class="sp-dot s-peak"></span>Hot <span class="sp-dot s-fair"></span>Fair <span class="sp-dot s-slow"></span>Slow <span class="sp-dot s-off"></span>Not around <span class="sp-legend-note">Not legal season.</span></div>`}
        ${isCollapsed ? '' : `<div class="sp-items">${shown.map(itemHTML).join('')}
          ${!showAll ? `<button type="button" class="sp-showall">${s.fixed ? `More (${rare.length})` : `Show all ${items.length}`}</button>` : ''}
          ${!qWords.length && expanded.has(s.id) && folds ? `<button type="button" class="sp-showall less">Show fewer</button>` : ''}
        </div>`}
      </section>`;
    }
    if (qWords.length && !total) html = `<p class="sp-empty">Nothing matches “${esc(query)}”.</p>`;
    body.innerHTML = html;
    // it.attach: a live element kept under its row (e.g. the water temp legend), put back after each redraw
    body.querySelectorAll('.sp-attach').forEach((ph) => { const it = findItem(ph.dataset.attach); if (it?.attach) ph.replaceWith(it.attach); });
  }

  body.addEventListener('click', (e) => {
    const chip = e.target.closest('.sp-chip');
    if (chip) {
      activeFilter[chip.closest('.sp-section').dataset.sid] = chip.dataset.filter;
      try { localStorage.setItem(FILTER_KEY, JSON.stringify(activeFilter)); } catch { /* private mode */ }
      render();
      return;
    }
    const head = e.target.closest('.sp-head');
    if (head) {
      const sid = head.parentElement.dataset.sid;
      collapsed.has(sid) ? collapsed.delete(sid) : collapsed.add(sid);
      render();
      return;
    }
    const all = e.target.closest('.sp-showall');
    if (all) {
      const sid = all.closest('.sp-section').dataset.sid;
      all.classList.contains('less') ? expanded.delete(sid) : expanded.add(sid);
      render();
      return;
    }
    const seg = e.target.closest('.sp-seg-btn');
    if (seg) {
      const it = findItem(seg.closest('.sp-item').dataset.id);
      if (!it || it.value === seg.dataset.choice) return;
      it.value = seg.dataset.choice;
      try { it.onChoose?.(it.value, it); } catch (err) { console.error(err); }
      render();
      return;
    }
    const bang = e.target.closest('.sp-bang');
    if (bang) {
      const id = bang.closest('.sp-item').dataset.id;
      openNote.has(id) ? openNote.delete(id) : openNote.add(id);
      render();
      return;
    }
    const more = e.target.closest('.sp-more');
    if (more) {
      const id = more.closest('.sp-item').dataset.id;
      openMore.has(id) ? openMore.delete(id) : openMore.add(id);
      render();
    }
  });
  body.addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    const el = e.target.closest('.sp-item');
    const it = findItem(el.dataset.id);
    if (!it) return;
    it.on = e.target.checked;
    el.classList.toggle('on', it.on);
    try { it.onToggle?.(it.on); } catch (err) { console.error(err); }
    // update section count without re-rendering (keeps focus and scroll)
    const sec = el.closest('.sp-section');
    const s = data.find((x) => x.id === sec.dataset.sid);
    const n = s.sub ? 0 : s.items.filter((i) => i.on).length;
    let c = sec.querySelector('.sp-count');
    if (n && !c) { c = document.createElement('span'); c.className = 'sp-count'; sec.querySelector('.sp-head').insertBefore(c, sec.querySelector('.sp-chev')); }
    if (c) { if (n) c.textContent = `${n} on`; else c.remove(); }
  });
  body.addEventListener('input', (e) => {
    if (e.target.type !== 'range') return;
    const it = findItem(e.target.closest('.sp-item').dataset.id);
    if (!it) return;
    it.opacity = Number(e.target.value) / 100;
    e.target.nextElementSibling.textContent = `${e.target.value}%`;
    try { it.onOpacity?.(it.opacity); } catch (err) { console.error(err); }
  });

  document.addEventListener('noteschange', () => { openNote.clear(); render(); });
  render();

  return {
    setSections(next) {
      data = next;
      for (const s of data) if (s.collapsed && !collapsed.has(s.id) && !s._seen) collapsed.add(s.id);
      data.forEach((s) => { s._seen = true; });
      render();
    },
    updateItem(id, patch) {
      const it = findItem(id);
      if (!it) return;
      Object.assign(it, patch);
      render();
    },
    focusSearch() { input.focus(); },
    render,
  };
}

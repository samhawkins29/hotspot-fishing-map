// Left rail extras: pinned icons ("+" to add your own) and the search-everything panel.
// initRail(actions) -> { renderPins(), renderPinMenu(), onSearchOpen(), isPinned(kind, id), togglePin(pin) }
//
// actions (all supplied by js/app.js):
//   items()            -> [{ id, label, keywords, on, group }]  fish and layer rows from the Layers panel
//   toggleItem(id)     -> turn a fish / layer row on or off
//   tools()            -> [{ id, label, icon, where, pin, on, keywords }]  rows from the Plan, Tools, Me and Settings menus (keywords: data-kw)
//   viewOn(kind, id)   -> whether a map view is on (its pin lights up; tapping it again turns it off)
//   runTool(id)        -> press that row
//   presets()          -> [{ id, title, why }]
//   saved()            -> [{ id, name }]
//   useView(kind, id)  -> kind 'preset' | 'view'
//   places()           -> [{ name, lon, lat, kind }]  inlets and towns
//   reefs()            -> [{ name, lon, lat, n, category, depth }]  named reefs and wrecks (null until loaded)
//   waypoints()        -> [{ name, lon, lat }]
//   coords(text)       -> { lon, lat, label } when the text is a position, else null
//   goTo(hit)          -> fly to a place / reef / waypoint and show what's there
//   closeAll()         -> close the rail menus and panels
//   inSeason()         -> [ids] fish in season where the map is, for the empty search
//   showingFish()      -> ids of the fish showing on the map now ([] when none)
//   fishName(id)       -> common name of a fish
//   switchFish(id)     -> show only this fish (Search: "Switch to ...")
import { queryWords, textMatches } from './panel.js';
import { PRESET_ICONS as VIEW_ICONS, PRESET_SHORT } from './views.js';

const PIN_KEY = 'hotspot.rail.pins.v1';
const MAX_PINS = 8;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// names (places, reefs, waypoints, labels): every query word starts a word in the name, no synonyms
const nameMatch = (name, words) => { const nw = queryWords(name); return words.every((w) => nw.some((x) => x.startsWith(w))); };
// Names people use for a fish that are not in its label. Fish id -> names.
const ALSO_CALLED = { spotted_seatrout: 'speckled trout specks', cobia: 'ling lemonfish' };
/** Is this fish called that? Its label ("trout" finds Spotted seatrout), a synonym or another name, not just what it eats. */
const fishNamed = (it, words) => textMatches(`${it.label} ${ALSO_CALLED[it.id] || ''}`, words);
/** A word of a fish's name one letter away from the one typed, or the word as typed. */
function closeFishWord(w, items) {
  if (w.length < 5) return w;
  for (const it of items) {
    if (it.group !== 'fish') continue;
    for (const n of queryWords(`${it.label} ${ALSO_CALLED[it.id] || ''}`)) if (oneOff(w, n)) return n;
  }
  return w;
}
function oneOff(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return a === b;
  let i = 0, j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}
const short = (s, n = 22) => { const t = String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// Rows that left the Tools menu on Dec 24, 2026: a pin of one keeps working as the thing that replaced it.
const MOVED = {
  'tool:btn-breaks': { kind: 'layer', id: 'breaks', label: 'Temperature breaks', icon: '〰' },
  'tool:btn-savegpx': { kind: 'tool', id: 'btn-route', label: 'Trolling route', icon: '➜' },
};
function loadPins() {
  try {
    const p = JSON.parse(localStorage.getItem(PIN_KEY));
    if (!Array.isArray(p)) return [];
    const seen = new Set();
    return p.map((x) => MOVED[`${x.kind}:${x.id}`] || x)
      .filter((x) => !seen.has(`${x.kind}:${x.id}`) && seen.add(`${x.kind}:${x.id}`)).slice(0, MAX_PINS);
  } catch { return []; }
}

export function initRail(actions) {
  let pins = loadPins();
  const $ = (s) => document.querySelector(s);
  const pinsEl = $('#rail-pins');
  const pinMenu = $('#pin-menu');
  const input = $('#search-input');
  const results = $('#search-results');

  const keyOf = (kind, id) => `${kind}:${id}`;
  const isPinned = (kind, id) => pins.some((p) => keyOf(p.kind, p.id) === keyOf(kind, id));
  function store() { try { localStorage.setItem(PIN_KEY, JSON.stringify(pins)); } catch { /* storage blocked: pins last this visit */ } }

  function togglePin(pin) {
    if (isPinned(pin.kind, pin.id)) pins = pins.filter((p) => keyOf(p.kind, p.id) !== keyOf(pin.kind, pin.id));
    else {
      if (pins.length >= MAX_PINS) pins.shift();
      pins.push({ kind: pin.kind, id: pin.id, label: pin.label, icon: pin.icon });
    }
    store();
    renderPins();
    if (!pinMenu.hidden) renderPinMenu();
    if (!$('#search-panel').hidden) renderResults();
    document.dispatchEvent(new CustomEvent('railpins'));
  }

  // whether a pinned toggle is on right now (fish, layers and on/off tools light up on the rail)
  function pinOn(p) {
    if (p.kind === 'fish' || p.kind === 'layer') return !!actions.items().find((it) => it.id === p.id)?.on;
    if (p.kind === 'tool') return actions.tools().find((t) => t.id === p.id)?.on;
    if ((p.kind === 'preset' || p.kind === 'view') && actions.viewOn) return actions.viewOn(p.kind, p.id);
    return undefined;
  }

  function renderPins() {
    const live = new Map(actions.tools().map((t) => [t.id, t])); // names and icons as they are now, not as they were pinned
    pinsEl.innerHTML = pins.map((saved, i) => {
      const t = saved.kind === 'tool' && live.get(saved.id);
      const p = t ? { ...saved, label: t.label, icon: t.icon } : saved;
      const on = pinOn(p);
      return `<button type="button" class="rail-btn rail-pin" data-pin="${i}" title="${esc(p.label)}"${on === undefined ? '' : ` aria-pressed="${!!on}"`}>` +
        `<span class="rail-ico">${esc(p.icon || '★')}</span><span class="rail-lbl">${esc(short(p.label))}</span></button>`;
    }).join('');
  }
  pinsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pin]');
    const p = b && pins[Number(b.dataset.pin)];
    if (!p) return;
    actions.closeAll();
    if (p.kind === 'fish' || p.kind === 'layer') actions.toggleItem(p.id);
    else if (p.kind === 'tool') actions.runTool(p.id);
    else actions.useView(p.kind, p.id);
    renderPins();
  });

  // ---- "+" menu: pick views and tools to pin, unpin what's there ----
  function pinRow(pin, sub) {
    const on = isPinned(pin.kind, pin.id);
    return `<button type="button" class="tm-item${on ? ' is-pinned' : ''}" data-k="${esc(pin.kind)}" data-id="${esc(pin.id)}" data-l="${esc(pin.label)}" data-i="${esc(pin.icon)}" aria-pressed="false">` +
      `<span class="tm-ico">${esc(pin.icon)}</span><span class="tm-txt">${esc(pin.title || pin.label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
  }
  function renderPinMenu() {
    const mine = pins.map((p) => `<div class="tm-pinrow">${pinRow(p, '')}<button type="button" class="tm-unpin" data-unpin="${esc(keyOf(p.kind, p.id))}" aria-label="Unpin ${esc(p.label)}">✕</button></div>`).join('');
    const views = [
      ...actions.saved().map((v) => ({ kind: 'view', id: v.id, label: v.name, icon: '★' })),
      ...actions.presets().map((v) => ({ kind: 'preset', id: v.id, label: PRESET_SHORT[v.id] || v.title, title: v.title, icon: VIEW_ICONS[v.id] || '▦' })),
    ];
    const tools = actions.tools().filter((t) => t.pin && !isPinned('tool', t.id));
    const menus = [...new Set(tools.map((t) => t.where))];
    const grid = (rows) => `<div class="tm-group tm-grid">${rows.join('')}</div>`;
    pinMenu.innerHTML = `
      <div class="tm-title"><h2>Pin to the bar</h2><button type="button" class="close-btn" data-close-menu aria-label="Close">✕</button></div>
      ${pins.length ? `<p class="tm-hint">Tap ✕ to take one off. Up to ${MAX_PINS}.</p>${mine}` : '<p class="tm-hint">Your pins show as their own buttons on the bar, one tap away.</p>'}
      <p class="tm-head">Map views</p>${grid(views.filter((v) => !isPinned(v.kind, v.id)).map((v) => pinRow(v, '')))}
      ${menus.map((m) => `<p class="tm-head">${esc(m)}</p>${grid(tools.filter((t) => t.where === m).map((t) => pinRow({ kind: 'tool', id: t.id, label: t.label, icon: t.icon || '•' }, '')))}`).join('')}
      <p class="tm-hint">To pin a fish or a layer, find it in Search and tap the pin.</p>`;
  }
  pinMenu.addEventListener('click', (e) => {
    const un = e.target.closest('[data-unpin]');
    if (un) {
      const p = pins.find((x) => keyOf(x.kind, x.id) === un.dataset.unpin);
      if (p) togglePin(p);
      return;
    }
    const b = e.target.closest('[data-k]');
    if (b && !isPinned(b.dataset.k, b.dataset.id)) togglePin({ kind: b.dataset.k, id: b.dataset.id, label: b.dataset.l, icon: b.dataset.i });
  });

  // ---- Search everything ----
  const GROUPS = [
    { id: 'coord', title: 'Position', icon: '⌖', limit: 1 },
    { id: 'fish', title: 'Fish', icon: '🐟', limit: 6 },
    { id: 'layer', title: 'Layers', icon: '◧', limit: 6 },
    { id: 'tool', title: 'Plan and tools', icon: '🧰', limit: 6 },
    { id: 'view', title: 'Map views', icon: '▦', limit: 6 },
    { id: 'place', title: 'Places', icon: '📍', limit: 6 },
    { id: 'pier', title: 'Fishing piers', icon: '🌉', limit: 6 },
    { id: 'reef', title: 'Reefs and wrecks', icon: '🪸', limit: 8 },
    { id: 'wpt', title: 'My spots', icon: '📌', limit: 8 },
  ];
  let hits = [];

  function collect(words) {
    const out = [];
    const add = (g, arr) => { for (const h of arr) out.push({ g, ...h }); };
    const items = actions.items();
    add('fish', items.filter((it) => it.group === 'fish' && (fishNamed(it, words) || nameMatch(it.keywords || '', words)))
      .map((it) => ({ id: it.id, label: it.label, on: it.on, pin: { kind: 'fish', id: it.id, label: it.label, icon: '🐟' } })));
    add('layer', items.filter((it) => it.group !== 'fish' && textMatches(`${it.label} ${it.keywords || ''}`, words))
      .map((it) => ({ id: it.id, label: it.label, on: it.on, pin: { kind: 'layer', id: it.id, label: it.label, icon: '◧' } })));
    add('tool', actions.tools().filter((t) => textMatches(`${t.label} ${t.keywords || ''} tool`, words))
      .map((t) => ({ id: t.id, label: t.label, sub: `In ${t.where}`, icon: t.icon, on: t.on, pin: t.pin && { kind: 'tool', id: t.id, label: t.label, icon: t.icon } })));
    add('view', [
      ...actions.saved().filter((v) => textMatches(`${v.name} view saved my`, words))
        .map((v) => ({ id: v.id, kind: 'view', label: v.name, sub: 'My view', icon: '★', on: actions.viewOn?.('view', v.id), pin: { kind: 'view', id: v.id, label: v.name, icon: '★' } })),
      ...actions.presets().filter((v) => textMatches(`${v.title} ${v.id} ${v.why} view`, words))
        .map((v) => ({ id: v.id, kind: 'preset', label: v.title, sub: v.why, icon: VIEW_ICONS[v.id], on: actions.viewOn?.('preset', v.id), pin: { kind: 'preset', id: v.id, label: PRESET_SHORT[v.id] || v.title, icon: VIEW_ICONS[v.id] || '▦' } })),
    ]);
    add('place', actions.places().filter((p) => nameMatch(`${p.name} ${p.kind}`, words)).sort((a, b) => (b.rank || 0) - (a.rank || 0))
      .map((p) => ({ label: p.name, sub: p.kind, lon: p.lon, lat: p.lat, zoom: p.zoom })));
    add('pier', (actions.piers?.() || []).filter((p) => nameMatch(p.name, words)).map((p) => ({ label: p.name, sub: p.sub, lon: p.lon, lat: p.lat, pier: p.pier })));
    const reefs = actions.reefs();
    if (reefs) add('reef', reefs.filter((r) => nameMatch(r.name, words))
      .map((r) => ({ label: r.name, sub: [r.n > 1 ? `${r.n} spots` : '', r.category, r.depth ? `~${r.depth} ft` : ''].filter(Boolean).join(' · '), lon: r.lon, lat: r.lat, zoom: 12, reef: r })));
    add('wpt', actions.waypoints().filter((w) => nameMatch(w.name, words))
      .map((w) => ({ label: w.name || 'Waypoint', sub: w.desc || 'Your spot', lon: w.lon, lat: w.lat, zoom: 12, wpt: w })));
    return out;
  }

  function rowHTML(h, i) {
    const grp = GROUPS.find((g) => g.id === h.g);
    const toggles = h.g === 'fish' || h.g === 'layer' || ((h.g === 'tool' || h.g === 'view') && h.on !== undefined);
    const pin = h.pin ? `<button type="button" class="srch-pin" data-pinhit="${i}" aria-pressed="${isPinned(h.pin.kind, h.pin.id)}" aria-label="${isPinned(h.pin.kind, h.pin.id) ? 'Unpin' : 'Pin'} ${esc(h.label)} to the bar">📌</button>` : '';
    return `<div class="srch-row"><button type="button" class="srch-go" data-hit="${i}"${toggles ? ` aria-pressed="${!!h.on}"` : ''}>` +
      `<span class="srch-ico">${esc(h.icon || grp.icon)}</span><span class="srch-txt">${esc(h.label)}${h.sub ? `<small>${esc(h.sub)}</small>` : ''}</span></button>${pin}</div>`;
  }

  function renderResults() {
    const words = queryWords(input.value);
    if (!words.length) {
      hits = [];
      // nothing typed yet: the fish that are around, one tap away
      hits = (actions.inSeason?.() || []).map((id) => ({ g: 'fish', id, label: actions.fishName?.(id) || id, on: (actions.showingFish?.() || []).includes(id) }));
      results.innerHTML = (hits.length ? `<section class="srch-group"><h3>In season here now</h3><div class="srch-fish">${hits.map((h, i) => `<button type="button" class="srch-go" data-hit="${i}" aria-pressed="${h.on}">${esc(short(h.label, 30))}</button>`).join('')}</div></section>`
        : '<p class="srch-empty">Fish are still loading.</p>')
        + '<help-note class="srch-empty">Or type any fish, reef, wreck, town, inlet, tool, or coordinates (30 12.5 N 80 45.0 W).</help-note>'
        + (actions.reefs() ? '' : '<p class="srch-empty small">Reefs and wrecks are still loading.</p>');
      return;
    }
    const at = actions.coords?.(input.value); // typed coordinates: go straight there
    let found = collect(words), near = '';
    if (!at && !found.length) { // nothing by that spelling: the fish one letter away ("snaper")
      const fixed = words.map((w) => closeFishWord(w, actions.items()));
      if (fixed.some((w, i) => w !== words[i])) {
        found = collect(fixed).filter((h) => h.g === 'fish');
        if (found.length) { words.splice(0, words.length, ...fixed); near = `<p class="srch-empty small">Showing “${esc(words.join(' '))}”.</p>`; }
      }
    }
    hits = [...(at ? [{ g: 'coord', label: `Go to ${at.label}`, sub: 'Then tap Save spot to keep it', lon: at.lon, lat: at.lat, zoom: 11 }] : []), ...found];
    // a fish by that name comes first (people come here to pick a fish), then groups where a name itself matches come first (typing "reef" puts reefs before fish that live on reefs)
    const share = (g) => { const l = hits.filter((h) => h.g === g.id); return l.length ? l.filter((h) => nameMatch(h.label, words)).length / l.length : 0; };
    const order = GROUPS.map((g, i) => ({ g, i, s: g.id === 'coord' ? 3 : g.id === 'fish' && hits.some((h) => h.g === 'fish' && fishNamed(h, words)) ? 2 : share(g) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.g);
    let html = '';
    for (const g of order) {
      const list = hits.map((h, i) => [h, i]).filter(([h]) => h.g === g.id)
        .sort(([a], [b]) => (g.id === 'fish' ? fishNamed(b, words) - fishNamed(a, words) : nameMatch(b.label, words) - nameMatch(a.label, words)));
      if (!list.length) continue;
      const shown = list.slice(0, g.limit);
      html += `<section class="srch-group"><h3>${esc(g.title)}</h3>${shown.map(([h, i]) => rowHTML(h, i)).join('')}` +
        (list.length > shown.length ? `<p class="srch-empty small">${list.length - shown.length} more. Keep typing to narrow it down.</p>` : '') + '</section>';
    }
    results.innerHTML = near + html || `<p class="srch-empty">Nothing matches “${esc(input.value)}”.</p>`;
  }
  input.addEventListener('input', () => { askHit = null; renderResults(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') results.querySelector('.srch-go')?.click(); });
  // Picking a second fish from Search asks first: "Show both" or "Switch to <fish>" (Switch is the default).
  let askHit = null;
  function askFish(h) {
    askHit = h;
    const now = (actions.showingFish?.() || []).map((id) => actions.fishName?.(id) || id);
    results.innerHTML = `<div class="srch-ask" role="group" aria-labelledby="srch-ask-q">
      <p id="srch-ask-q" class="srch-ask-q">${esc(now.join(', '))} ${now.length === 1 ? 'is' : 'are'} on the map. Add <b>${esc(h.label)}</b> or switch to it?</p>
      <div class="srch-ask-btns">
        <button type="button" class="srch-ask-btn" data-ask="both">Show both</button>
        <button type="button" class="srch-ask-btn is-primary" data-ask="switch">Switch to ${esc(h.label)}</button>
      </div>
      <button type="button" class="srch-ask-back" data-ask="back">Back to results</button>
    </div>`;
    results.querySelector('[data-ask="switch"]').focus();
  }
  results.addEventListener('click', (e) => {
    const ask = e.target.closest('[data-ask]');
    if (ask) {
      const h = askHit;
      askHit = null;
      if (ask.dataset.ask === 'back' || !h) { renderResults(); return; }
      if (ask.dataset.ask === 'switch') actions.switchFish?.(h.id); else actions.toggleItem(h.id);
      actions.closeAll(); renderPins();
      return;
    }
    const pb = e.target.closest('[data-pinhit]');
    if (pb) { const h = hits[Number(pb.dataset.pinhit)]; if (h?.pin) togglePin(h.pin); return; }
    const b = e.target.closest('[data-hit]');
    const h = b && hits[Number(b.dataset.hit)];
    if (!h) return;
    if (h.g === 'fish') {
      const showing = actions.showingFish?.() || [];
      if (!h.on && showing.length && !showing.includes(h.id)) { askFish(h); return; }
      // picking a fish is the end of the search: close it so the map shows
      actions.toggleItem(h.id); actions.closeAll(); renderPins(); return;
    }
    if (h.g === 'layer') { actions.toggleItem(h.id); renderResults(); renderPins(); return; }
    if (h.g === 'tool') { actions.closeAll(); actions.runTool(h.id); renderPins(); return; }
    if (h.g === 'view') { actions.closeAll(); actions.useView(h.kind, h.id); return; }
    actions.closeAll();
    actions.goTo(h);
  });

  renderPins();
  return {
    renderPins,
    renderPinMenu,
    isPinned,
    togglePin,
    /** The fish list or the reefs finished loading while Search is open. */
    refreshSearch() { if (!$('#search-panel').hidden && !askHit) renderResults(); },
    onSearchOpen() { actions.piers?.(); renderResults(); setTimeout(() => input.focus(), 50); },
  };
}

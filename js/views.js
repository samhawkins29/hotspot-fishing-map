// Map views: one tap sets the map up for a kind of fishing (which base map, which layers, which fish),
// plus views the user saves themselves (kept in localStorage, so they work offline).
//
// initViews({ capture, apply, restore, hotspots, onOpen? }) -> { open(), close(), isActive(kind, id) }
//   capture() -> state                 current map setup (see app.js viewState)
//   apply(state, { camera, restore })  set the map to a state; layers missing from state are left alone
//   restore(before, after, now)        what to put back when a view is turned off (js/restore.js)
//   onChange()                         a view turned on or off (app.js lights up pinned views on the bar)
//
// Views turn on and off like the other tools: tap a view that is on (its card, its pin on the bar, or Search) and the
// map goes back to how it was before, except for anything you changed yourself since.
//   canShow(id) -> promise of false when a layer has too little to show where the map is (clouds); see standIn below
//   onUsed()                           a view was just turned on (app.js folds the cards on a phone, so the map shows)
//   hotspots() -> hotspots controller  (or null) for picking fish that are in season where the map is
//
// State: { basemap, overlay, layers: { id: { on, opacity? } }, species: [ids] | null, camera?: { center, zoom } }
//
// Which layers each preset turns on comes from the sourced fish guide (data/fish-guide.json) and the hot spot rules:
// see docs/VIEWS.md for the source behind every preset. Each one has at most one full-color picture (js/stack.js).

const STORE_KEY = 'hotspot.views.v1';
const ACTIVE_KEY = 'hotspot.views.active.v1'; // the view that is on: { kind, id, before, after }
const MAX_SAVED = 30;

// Every layer a preset controls. Layers not listed here (waypoints, cloud gaps) are never touched.
const MANAGED = ['contours', 'depthshade', 'relief', 'structures', 'piers', 'hardbottom', 'reefzones', 'oldgrounds', 'sst', 'chl', 'sarg', 'breaks', 'gulfstream', 'currents', 'height', 'bottomtemp', 'route', 'cobia-run'];

const LABELS = {
  contours: 'Depth lines', depthshade: 'Bottom depth', relief: 'Shaded relief', structures: 'Reefs & wrecks', piers: 'Fishing piers', hardbottom: 'Hard bottom',
  reefzones: 'Reef zones', oldgrounds: '1963 grounds', sst: 'Water temp', chl: 'Water color', sarg: 'Weedlines', breaks: 'Temp breaks',
  gulfstream: 'Gulf Stream', currents: 'Currents', height: 'Sea height', bottomtemp: 'Bottom temp', route: 'Trolling route', 'cobia-run': 'Cobia beach run',
};
const BASE_LABELS = { chart: 'Chart', photo: 'Satellite photo', today: "Today's satellite" };

const INSHORE_FISH = ['sheepshead', 'southern_flounder', 'gulf_flounder', 'spotted_seatrout', 'red_drum'];

// rail / pin icons for the presets
export const PRESET_SHORT = { wahoo: 'Wahoo view', mahi: 'Mahi view', kings: 'Kings view', reef: 'Reef view', inshore: 'Inshore view', cobia: 'Cobia view', clean: 'Just chart' };
export const PRESET_ICONS = { wahoo: '🐟', mahi: '🐬', kings: '👑', reef: '🪸', inshore: '🦀', cobia: '🦈', clean: '⚓' };

// shows: what is on the map, in plain words (always on the card). why: why that matters for this fish (a helpful note).
// Every fact in `why` is in data/fish-guide.json or docs/VIEWS.md with its source.
export const PRESET_VIEWS = [
  {
    id: 'wahoo', title: 'Troll for wahoo',
    shows: 'Water temp, temperature breaks, the Gulf Stream edge, weed, and a trolling line drawn for you.',
    why: 'Wahoo like steep bottom and water of about 68-86°F. A magenta glow marks where a temperature break crosses the ledge.',
    basemap: 'chart', on: ['contours', 'structures', 'sst', 'breaks', 'gulfstream', 'sarg', 'route'],
    fish: { pick: ['wahoo'] },
  },
  {
    id: 'mahi', title: 'Troll blue water for mahi',
    shows: 'Blue water against green, floating weed, temperature breaks, and a trolling line drawn for you.',
    why: 'Mahi want clear blue water with weed on it. When clouds hide the water color, you get water temp instead.',
    // clouds can leave most of the water color blank; the water temp has no gaps, so it stands in then
    basemap: 'chart', on: ['contours', 'chl', 'sarg', 'breaks', 'gulfstream', 'route'],
    standIn: { for: 'chl', use: 'sst', note: 'Clouds hide the water color here, so this shows water temp.' },
    fish: { pick: ['dolphinfish'] },
  },
  {
    id: 'kings', title: 'Kingfish nearshore',
    shows: 'Water temp, temperature breaks, reefs, wrecks and hard bottom, and a trolling line drawn for you.',
    why: 'Kings follow schools of bait over ledges, wrecks and hard bottom. 68°F water is the line that moves them north or south.',
    basemap: 'chart', on: ['contours', 'structures', 'hardbottom', 'sst', 'breaks', 'route'],
    fish: { pick: ['king_mackerel'] },
  },
  {
    id: 'reef', title: 'Bottom fish the reefs',
    shows: 'The shape of the bottom in color, reefs, wrecks and hard bottom. The fish are the ones in season here.',
    why: 'Snapper and grouper live on ledges, rock and wrecks. Tap a spot for its depth and bottom temp.',
    basemap: 'chart', on: ['contours', 'depthshade', 'relief', 'structures', 'hardbottom'],
    fish: { group: 'reef_bottom', count: 3 },
  },
  {
    id: 'inshore', title: 'Inshore: sheepshead, flounder, trout',
    shows: 'A satellite photo with the chart lightly on top, and marked reefs and wrecks.',
    why: 'The photo shows the oyster bars, grass, docks and creek mouths they feed around. Zoom in on a bay, river or jetty.',
    basemap: 'photo', overlay: 0.4, on: ['structures'],
    fish: { pick: INSHORE_FISH, count: 3, inSeason: true },
  },
  {
    id: 'cobia', title: 'Cobia run',
    shows: 'A pink band along the beach to search, water temp, reefs and wrecks.',
    why: 'Captains check the rays along the beach for cobia, and try the wrecks too. Most tag signals came at 68-86°F.',
    basemap: 'chart', on: ['contours', 'structures', 'sst', 'cobia-run'],
    fish: { pick: ['cobia'] },
  },
  {
    id: 'clean', title: 'Just the chart',
    shows: 'The chart, depth lines and reefs. Everything else off.',
    why: 'A clean start when the map has too much on it.',
    basemap: 'chart', on: ['contours', 'structures'],
    fish: { none: true },
  },
];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function loadSavedViews() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(v) ? v.filter((x) => x && x.id && x.name && x.state) : [];
  } catch { return []; }
}
function storeSavedViews(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, MAX_SAVED))); return true; } catch { return false; }
}

/** Fish for a preset: fixed ones, or the best in season where the map is this month. */
export function pickFish(spec, hs, center) {
  if (!hs || !spec || spec.none) return [];
  const known = new Map(hs.species.map((s) => [s.id, s]));
  const seas = center ? hs.seasonAt(center.lng, center.lat) : null;
  const val = (id) => seas?.values?.[id] ?? 0;
  let pool = spec.pick ? spec.pick.filter((id) => known.has(id))
    : hs.species.filter((s) => s.group === spec.group && !s.infoOnly).map((s) => s.id);
  if (!spec.count) return pool;
  // keep list order as the tie-break so the preferred fish win ties
  const order = new Map(pool.map((id, i) => [id, i]));
  const ranked = [...pool].sort((a, b) => val(b) - val(a) || order.get(a) - order.get(b));
  let chosen = ranked.filter((id) => val(id) >= 0.75);
  if (!chosen.length) chosen = ranked.filter((id) => val(id) >= 0.5);
  if (!chosen.length) chosen = spec.group ? ['red_snapper', 'gag'].filter((id) => known.has(id)) : pool;
  return chosen.slice(0, spec.count);
}

/** Map state for a preset, at the current map position. */
export function presetState(p, hs, center) {
  const layers = {};
  for (const id of MANAGED) layers[id] = { on: p.on.includes(id) };
  return { basemap: p.basemap, overlay: p.overlay ?? 0, layers, species: pickFish(p.fish, hs, center) };
}

/** known (optional): only name layers this version of the app has. */
function summary(state, hs, known) {
  const on = MANAGED.filter((id) => state.layers?.[id]?.on && (!known || known[id])).map((id) => LABELS[id]);
  const fish = (state.species || []).map((id) => hs?.speciesName(id) || id);
  return { base: BASE_LABELS[state.basemap] || 'Chart', on, fish };
}

export function initViews({ capture, apply, restore = null, hotspots, map, pins = null, onChange = null, canShow = null, onUsed = null }) {
  // pins (optional, js/rail.js): { isPinned(kind, id), toggle({ kind, id, label, icon }) } -> a "+" on each card pins it to the rail
  const pinBtn = (kind, id, label, icon) => (pins ? `<button type="button" class="vw-pin" data-pin-kind="${esc(kind)}" data-pin-id="${esc(id)}" data-pin-label="${esc(label)}" data-pin-icon="${esc(icon)}" aria-pressed="${!!pins.isPinned(kind, id)}" aria-label="${pins.isPinned(kind, id) ? 'Unpin' : 'Pin'} ${esc(label)} to the side bar">${pins.isPinned(kind, id) ? '📌' : '+'}</button>` : '');
  let saved = loadSavedViews();
  let undoState = null;
  let active = (() => { try { const a = JSON.parse(localStorage.getItem(ACTIVE_KEY)); return a && a.kind && a.id && a.before && a.after ? a : null; } catch { return null; } })();
  function setActive(a) {
    active = a;
    onChange?.();
    try { if (a) localStorage.setItem(ACTIVE_KEY, JSON.stringify(a)); else localStorage.removeItem(ACTIVE_KEY); } catch { /* storage blocked */ }
  }
  const isActive = (kind, id) => !!active && active.kind === kind && active.id === id;
  let armedDelete = null;
  let toastTimer = null;

  const sheet = document.createElement('section');
  sheet.id = 'views-sheet';
  sheet.className = 'sheet views-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Map views');
  document.body.appendChild(sheet);

  const toast = document.createElement('div');
  toast.className = 'vw-toast';
  toast.hidden = true;
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);

  function presetCard(p) {
    const st = presetState(p, null, null);
    const s = summary(st, null, capture().layers);
    const fish = p.fish.none ? 'No fish hot spots'
      : p.fish.group || p.fish.inSeason ? 'Fish: the ones in season here'
        : `Fish: ${p.fish.pick.map((id) => hotspots()?.speciesName(id) || id).join(', ')}`;
    const on = isActive('preset', p.id);
    return `<div class="vw-card-wrap"><button type="button" class="vw-card${on ? ' is-on' : ''}" data-preset="${esc(p.id)}" aria-pressed="${on}">
      <b>${esc(p.title)}</b>${on ? '<span class="vw-on">On · tap to turn off</span>' : ''}
      <span class="vw-shows">${esc(p.shows)}</span>
      <help-note class="vw-why">${esc(p.why)}</help-note>
      <span class="vw-what">${esc(s.base)} · ${esc(s.on.join(', ') || 'no layers')} · ${esc(fish)}</span>
    </button>${pinBtn('preset', p.id, PRESET_SHORT[p.id] || p.title, PRESET_ICONS[p.id] || '▦')}</div>`;
  }

  function mineRow(v) {
    const s = summary(v.state, hotspots());
    const parts = [s.base, ...s.on];
    const fish = s.fish.length ? ` · ${s.fish.join(', ')}` : '';
    const armed = armedDelete === v.id;
    return `<div class="vw-mine-row">
      <div class="vw-card-wrap" style="flex:1"><button type="button" class="vw-card vw-mine${isActive('view', v.id) ? ' is-on' : ''}" data-mine="${esc(v.id)}" aria-pressed="${isActive('view', v.id)}">
        <b>${esc(v.name)}</b>${isActive('view', v.id) ? '<span class="vw-on">On · tap to turn off</span>' : ''}
        <span class="vw-what">${esc(parts.join(', '))}${esc(fish)}${v.state.camera ? ' · goes to the saved spot' : ''}</span>
      </button>${pinBtn('view', v.id, v.name, '★')}</div>
      <button type="button" class="vw-del${armed ? ' armed' : ''}" data-del="${esc(v.id)}" aria-label="Delete ${esc(v.name)}">${armed ? 'Delete' : '🗑'}</button>
    </div>`;
  }

  function render() {
    sheet.innerHTML = `
      <button type="button" class="close-btn" data-vw-close aria-label="Close">✕</button>
      <h2>Map views</h2>
      <help-note class="small muted vw-intro">One tap sets up the map for how you're fishing. Fish are picked for where the map is and this month.</help-note>
      <div class="vw-grid">${PRESET_VIEWS.map(presetCard).join('')}</div>
      <h3>My views</h3>
      <div class="vw-mine-list">${saved.length ? saved.map(mineRow).join('')
        : '<p class="small muted">None yet. Set the map up the way you like it, then save it here. Saved on this device and works offline.</p>'}</div>
      <form class="vw-save" autocomplete="off">
        <input type="text" class="vw-name" maxlength="40" placeholder="Name this view (e.g. Jax ledge, winter)" aria-label="Name for the saved view">
        <button type="submit" class="wide-btn vw-save-btn">Save current map</button>
      </form>
      <help-note class="small muted">A saved view keeps the base map, layers, fish and the map spot.</help-note>`;
  }

  function showToast(text, canUndo) {
    clearTimeout(toastTimer);
    toast.innerHTML = `<span>${esc(text)}</span>${canUndo ? '<button type="button" class="vw-undo">Undo</button>' : ''}`;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 7000);
  }
  toast.addEventListener('click', async (e) => {
    if (!e.target.closest('.vw-undo') || !undoState) return;
    const st = undoState;
    undoState = null;
    toast.hidden = true;
    setActive(null);
    await apply(st, { camera: false, restore: true });
  });

  // Tap a view: turn it on. Tap the view that is on: turn it off and put the map back.
  async function use(kind, id, state, label, camera, preset = null) {
    close();
    if (isActive(kind, id)) {
      const a = active;
      setActive(null);
      undoState = null;
      if (restore) await apply(restore(a.before, a.after, capture()), { camera: false, restore: true });
      showToast(`${label} view off`, false);
      return;
    }
    const swap = preset?.standIn;
    let note = '';
    if (swap && canShow && !(await canShow(swap.for))) {
      state.layers[swap.for] = { on: false };
      state.layers[swap.use] = { on: true };
      note = swap.note;
    }
    const now = capture();
    undoState = now;
    // switching straight from one view to another: turning the new one off goes back to the map before either
    const before = active ? active.before : now;
    await apply(state, { camera });
    setActive({ kind, id, before, after: capture() });
    onUsed?.();
    showToast(`${label} view on.${note ? ` ${note}` : ''}`, true);
  }

  function nextName() {
    const fish = (capture().species || []).map((id) => hotspots()?.speciesName(id) || id);
    const base = fish.length ? fish.slice(0, 2).join(' & ') : 'My view';
    let name = base, n = 2;
    while (saved.some((v) => v.name === name)) name = `${base} ${n++}`;
    return name;
  }

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-vw-close]')) { close(); return; }
    const pb = e.target.closest('[data-pin-kind]');
    if (pb && pins) {
      pins.toggle({ kind: pb.dataset.pinKind, id: pb.dataset.pinId, label: pb.dataset.pinLabel, icon: pb.dataset.pinIcon });
      render();
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      const id = del.dataset.del;
      if (armedDelete === id) {
        saved = saved.filter((v) => v.id !== id);
        storeSavedViews(saved);
        armedDelete = null;
      } else armedDelete = id;
      render();
      return;
    }
    if (armedDelete) { armedDelete = null; render(); }
    const pre = e.target.closest('[data-preset]');
    if (pre) {
      const p = PRESET_VIEWS.find((x) => x.id === pre.dataset.preset);
      if (p) use('preset', p.id, presetState(p, hotspots(), map.getCenter()), p.title, false, p);
      return;
    }
    const mine = e.target.closest('[data-mine]');
    if (mine) {
      const v = saved.find((x) => x.id === mine.dataset.mine);
      if (v) use('view', v.id, v.state, v.name, true);
    }
  });
  sheet.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = sheet.querySelector('.vw-name');
    const name = (input.value.trim() || nextName()).slice(0, 40);
    const state = capture();
    const existing = saved.findIndex((v) => v.name.toLowerCase() === name.toLowerCase());
    const entry = { id: existing >= 0 ? saved[existing].id : `v${Date.now().toString(36)}`, name, created: new Date().toISOString(), state };
    if (existing >= 0) saved.splice(existing, 1);
    saved.unshift(entry);
    const ok = storeSavedViews(saved);
    render();
    showToast(ok ? `Saved "${name}"` : 'Could not save: this browser blocked storage', false);
  });

  function open() { armedDelete = null; toast.hidden = true; render(); sheet.hidden = false; }
  function close() { sheet.hidden = true; }

  // used by pinned rail icons and search
  function usePreset(id) { const p = PRESET_VIEWS.find((x) => x.id === id); if (p) use('preset', p.id, presetState(p, hotspots(), map.getCenter()), p.title, false, p); }
  function useSaved(id) { const v = saved.find((x) => x.id === id); if (v) use('view', v.id, v.state, v.name, true); }

  return { open, close, usePreset, useSaved, isActive, render: () => { if (!sheet.hidden) render(); }, toggle() { sheet.hidden ? open() : close(); }, get saved() { return saved; } };
}

// Phones: one Map button on the bar instead of Maps, Layers and Views, with a row of three tabs over the bar to switch
// between them (docs/UI-CHECK.md). The panels are the same ones the tablet opens; only the way in is different.
// The button and the row show in the phone layouts only (css/layouts.css).
//
// initMapTabs({ open(id), close(id) })   id = 'layers-panel' | 'views-sheet' | 'maps-menu'
const TABS = { 'layers-panel': 'btn-layers', 'views-sheet': 'btn-views', 'maps-menu': 'btn-maps' };
const KEY = 'hotspot.maptab.v1'; // the tab used last, on this device

export function initMapTabs({ open, close }) {
  const $ = (id) => document.getElementById(id);
  const btn = $('btn-map'), row = $('map-tabs');
  const now = () => Object.keys(TABS).find((id) => $(id) && !$(id).hidden) || null;
  let last = 'layers-panel';
  try { const v = localStorage.getItem(KEY); if (TABS[v]) last = v; } catch { /* storage blocked */ }

  row.innerHTML = Object.entries(TABS).map(([id, b]) => `<button type="button" data-map-tab="${id}" aria-haspopup="dialog" aria-controls="${id}">${$(b).innerHTML}</button>`).join('');
  btn.addEventListener('click', () => { const id = now(); if (id) close(id); else open(last); });
  row.addEventListener('click', (e) => {
    const id = e.target.closest('[data-map-tab]')?.dataset.mapTab;
    if (id && id !== now()) open(id);
  });

  function sync() {
    const id = now();
    row.hidden = !id;
    btn.setAttribute('aria-expanded', String(!!id));
    row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mapTab === id)));
    if (id && id !== last) { last = id; try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ } }
  }
  const ob = new MutationObserver(sync);
  for (const id of Object.keys(TABS)) if ($(id)) ob.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  sync();
}

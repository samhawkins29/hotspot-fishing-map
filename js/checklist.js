// Boat checklist (Plan > Boat checklist): a pre-departure check you tick off at the
// dock. Two lists: "Quick" (the main items, one screen) and "Step by step" (the full sequence from home
// to the ramp to running out, in order). Both can be edited: add your own items, take items off, move
// them. Your lists and ticks are saved on this device and work offline.
//
// const list = initChecklist({ onOpenFloatPlan });   list.open(), list.close(), list.toggle()
//
// Items marked "req" are carried because the US Coast Guard or FWC require them on a typical 16-26 ft
// Florida boat; the rest are good practice. Sources (checked 2026-12-20):
//   FWC equipment for vessels 16 to 26 ft: https://myfwc.com/boating/safety-education/equipment/vessels-16-to-259-feet/
//   USCG fire extinguisher rules (2022): https://www.uscg.mil/Portals/0/BoatingSafety/DOCS/Fire-Extinguishers-for-Rec-Boaters.pdf
//   USCG engine cut-off switch rule (April 2021), Florida boating ID card (born on/after Jan 1, 1988).
// Rules change. The sheet says to confirm with the USCG and FWC.

const STORE = 'hotspot.checklist.v1';
const STALE_MS = 14 * 3600 * 1000; // ticks older than this are from the last trip: start fresh
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const MODES = { quick: 'Quick list', steps: 'Step by step' };

// [id, text, required?]
export const QUICK = [
  ['plug', 'Drain plug in and tight'],
  ['pfd', 'Life jacket for everyone aboard, plus a throwable cushion or ring', true],
  ['fire', 'Fire extinguisher: gauge in the green, pin in, not past 12 years', true],
  ['flares', 'Flares or day and night signals, not expired', true],
  ['horn', 'Horn or whistle', true],
  ['lights', 'Navigation lights work', true],
  ['kill', 'Kill switch lanyard on the driver', true],
  ['papers', 'Registration and Florida boating ID card aboard', true],
  ['vhf', 'VHF radio check, EPIRB or PLB aboard'],
  ['firstaid', 'First aid kit'],
  ['fuel', 'Fuel for a third out, a third back, a third spare'],
  ['bilge', 'Bilge pump works, battery switch on'],
  ['trim', 'Engines trimmed down before you start them'],
  ['weather', 'Marine forecast and inlet checked'],
  ['float', 'Float plan sent to someone ashore'],
];

// [id, text, required?, stage]
export const STEPS = [
  ['s-weather', 'Check the marine forecast, seas and the inlet', false, 'At home'],
  ['s-float', 'Send your float plan to someone ashore', false, 'At home'],
  ['s-fuel', 'Fuel and oil topped up (a third out, a third back, a third spare)', false, 'At home'],
  ['s-pfd', 'Count life jackets: one that fits each person, kids sized for kids', true, 'At home'],
  ['s-throw', 'Throwable cushion or ring aboard', true, 'At home'],
  ['s-fire', 'Fire extinguisher: gauge in the green, pin in, nozzle clear, not past 12 years', true, 'At home'],
  ['s-flares', 'Flares or day and night signals aboard and not expired', true, 'At home'],
  ['s-papers', 'Registration, Florida boating ID card and photo ID', true, 'At home'],
  ['s-firstaid', 'First aid kit stocked, sunscreen, water', false, 'At home'],
  ['s-charge', 'Phone and handheld VHF charged', false, 'At home'],
  ['s-hitch', 'Hitch locked, safety chains crossed, trailer lights work', false, 'Trailer'],
  ['s-tires', 'Trailer tires and wheel bearings look good', false, 'Trailer'],
  ['s-plug', 'Drain plug in and tight', false, 'At the ramp (staging area)'],
  ['s-straps', 'Transom straps off (leave the bow strap on)', false, 'At the ramp (staging area)'],
  ['s-load', 'Gear, ice and bait loaded; lines ready', false, 'At the ramp (staging area)'],
  ['s-battery', 'Battery switch on, electronics on', false, 'At the ramp (staging area)'],
  ['s-trimup', 'Engines trimmed up to clear the ramp', false, 'At the ramp (staging area)'],
  ['s-lines', 'Bow and stern lines ready', false, 'At the ramp (staging area)'],
  ['s-trimdown', 'Once floating, trim engines down so the water intakes are under', false, 'Launch'],
  ['s-blower', 'Inboard or enclosed gas engine: run the blower 4 minutes first', true, 'Launch'],
  ['s-start', 'Start engines, check each has a water stream (tell-tale)', false, 'Launch'],
  ['s-winch', 'Unhook the bow strap and back off the trailer', false, 'Launch'],
  ['s-kill', 'Kill switch lanyard on the driver', true, 'Before you run out'],
  ['s-brief', 'Show the crew the life jackets, extinguisher, radio, EPIRB and how to stop the engine', false, 'Before you run out'],
  ['s-vhf', 'VHF radio check; EPIRB or PLB aboard and registered', false, 'Before you run out'],
  ['s-bilge', 'Bilge dry and the pump works', false, 'Before you run out'],
  ['s-lights', 'Navigation lights work (required sunset to sunrise)', true, 'Before you run out'],
  ['s-horn', 'Horn or whistle at hand', true, 'Before you run out'],
  ['s-back', 'Tell your float plan contact you are back', false, 'Coming home'],
  ['s-flush', 'Flush engines with fresh water, wash down the boat', false, 'Coming home'],
  ['s-drain', 'Pull the drain plug and let the bilge drain', false, 'Coming home'],
  ['s-trailer', 'Engines up, straps on, gear tied down for the road', false, 'Coming home'],
];

const toItems = (rows) => rows.map(([id, text, req, stage]) => ({ id, text, ...(req ? { req: true } : {}), ...(stage ? { stage } : {}) }));
export const defaultItems = (mode) => toItems(mode === 'steps' ? STEPS : QUICK);

/** Saved state, with defaults filled in and stale ticks cleared. Pure (pass now) for tests. */
export function normalize(raw, now = Date.now()) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const mode = s.mode === 'steps' ? 'steps' : 'quick';
  const lists = { quick: Array.isArray(s.lists?.quick) ? s.lists.quick : null, steps: Array.isArray(s.lists?.steps) ? s.lists.steps : null };
  let checked = s.checked && typeof s.checked === 'object' ? s.checked : {};
  const touched = Number(s.touched) || 0;
  if (touched && now - touched > STALE_MS) checked = {};
  return { mode, lists, checked, touched: Object.keys(checked).length ? touched : 0 };
}
export const itemsFor = (state, mode = state.mode) => state.lists[mode] || defaultItems(mode);

/** Add an item to a list (to the end of the stage when step by step). Returns a new array. */
export function addItem(items, text, stage) {
  const t = String(text || '').trim().slice(0, 140);
  if (!t) return items;
  const item = { id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, text: t, ...(stage ? { stage } : {}) };
  if (!stage) return [...items, item];
  let at = -1;
  items.forEach((it, i) => { if (it.stage === stage) at = i; });
  return at < 0 ? [...items, item] : [...items.slice(0, at + 1), item, ...items.slice(at + 1)];
}
export function moveItem(items, id, dir) {
  const i = items.findIndex((it) => it.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= items.length) return items;
  const out = items.slice();
  // at the edge of a step-by-step stage the item first crosses into the next stage, staying in place
  if (items[i].stage !== items[j].stage) { out[i] = { ...items[i], stage: items[j].stage }; return out; }
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
export const removeItem = (items, id) => items.filter((it) => it.id !== id);
export function progress(items, checked) {
  const done = items.filter((it) => checked[it.id]).length;
  return { done, total: items.length };
}

export function initChecklist({ onOpenFloatPlan } = {}) {
  let state = normalize((() => { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } })());
  let editing = false;
  let addStage = '';

  const sheet = document.createElement('section');
  sheet.id = 'checklist-sheet';
  sheet.className = 'sheet trip-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Boat checklist');
  document.body.appendChild(sheet);

  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage blocked: lasts this visit */ } }
  const items = () => itemsFor(state);
  function setItems(list) { state.lists[state.mode] = list; save(); render(); }

  function row(it, i, list) {
    const on = !!state.checked[it.id];
    const req = it.req ? '<span class="ck-req">Required</span>' : '';
    if (editing) {
      return `<li class="ck-edit-row">
        <span class="ck-edit-txt">${esc(it.text)}${req}</span>
        <button type="button" class="ck-mini" data-up="${esc(it.id)}" aria-label="Move up"${i === 0 ? ' disabled' : ''}>▲</button>
        <button type="button" class="ck-mini" data-down="${esc(it.id)}" aria-label="Move down"${i === list.length - 1 ? ' disabled' : ''}>▼</button>
        <button type="button" class="ck-mini ck-del" data-del="${esc(it.id)}" aria-label="Take off: ${esc(it.text)}">✕</button></li>`;
    }
    const n = state.mode === 'steps' ? `<span class="ck-n">${i + 1}</span>` : '';
    return `<li><button type="button" class="ck-item" data-ck="${esc(it.id)}" aria-pressed="${on}">
      <span class="ck-box" aria-hidden="true">${on ? '✓' : ''}</span>${n}<span class="ck-txt">${esc(it.text)}${req}</span></button></li>`;
  }

  function render() {
    const list = items();
    const { done, total } = progress(list, state.checked);
    const all = total > 0 && done === total;
    let body = '';
    let stage = null;
    list.forEach((it, i) => {
      if (state.mode === 'steps' && it.stage !== stage) {
        if (stage !== null) body += '</ul>';
        stage = it.stage;
        body += `<h3 class="ck-stage">${esc(stage || 'Other')}</h3><ul class="ck-list">`;
      }
      body += row(it, i, list);
    });
    if (state.mode === 'steps') body += stage !== null ? '</ul>' : '';
    else body = `<ul class="ck-list">${body}</ul>`;

    const stages = [...new Set(list.map((it) => it.stage).filter(Boolean))];
    if (!stages.includes(addStage)) addStage = stages[stages.length - 1] || '';
    const floatOpen = list.some((it) => /float/.test(it.id) && !state.checked[it.id]);

    sheet.innerHTML = `
      <button class="close-btn" data-close="checklist-sheet" aria-label="Close">✕</button>
      <h2>Boat checklist</h2>
      <div class="ck-modes" role="group" aria-label="Which list">
        ${Object.entries(MODES).map(([k, v]) => `<button type="button" class="cl-opt" data-mode="${k}" aria-pressed="${state.mode === k}">${v}</button>`).join('')}
      </div>
      ${editing ? '<help-note class="small muted">Take items off with ✕, move them with the arrows, or add your own at the bottom.</help-note>'
        : `<p class="ck-prog${all ? ' ck-all' : ''}" role="status">${all ? '✓ All done. Have a good trip.' : `${done} of ${total} done`}</p>`}
      ${body}
      ${editing ? `
        <div class="ck-add">
          ${state.mode === 'steps' && stages.length ? `<label class="cl-field">Add to<select id="ck-stage">${stages.map((s) => `<option${s === addStage ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label>` : ''}
          <div class="cl-other"><input id="ck-new" maxlength="140" placeholder="New item, e.g. Spare prop and wrench" aria-label="New checklist item" enterkeyhint="done"><button type="button" class="cl-go" data-act="add">Add</button></div>
        </div>
        <div class="cl-row">
          <button type="button" class="cl-small" data-act="defaults">Put back the standard list</button>
          <button type="button" class="cl-small ck-done-edit" data-act="edit">Done editing</button>
        </div>`
      : `
        ${floatOpen && onOpenFloatPlan ? '<button type="button" class="wide-btn ck-float" data-act="float">📨 Send your float plan</button>' : ''}
        <div class="cl-row">
          <button type="button" class="cl-small" data-act="reset">Start fresh</button>
          <button type="button" class="cl-small" data-act="edit">Edit this list</button>
        </div>`}
      <p class="small muted">"Required" marks gear the US Coast Guard or FWC require on most 16 to 26 ft boats in Florida coastal water. Bigger boats need more. Rules change: confirm with the <a href="https://myfwc.com/boating/safety-education/equipment/" target="_blank" rel="noopener">FWC equipment list</a> and the Coast Guard. Your list and ticks stay on this device.</p>`;
  }

  sheet.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-close]')) { close(); return; }
    const ck = t.closest('[data-ck]');
    if (ck) {
      const id = ck.dataset.ck;
      if (state.checked[id]) delete state.checked[id]; else state.checked[id] = true;
      state.touched = Date.now();
      save(); render();
      sheet.querySelector(`[data-ck="${CSS.escape(id)}"]`)?.focus();
      return;
    }
    const m = t.closest('[data-mode]');
    if (m) { state.mode = m.dataset.mode; save(); render(); return; }
    const up = t.closest('[data-up]'), down = t.closest('[data-down]'), del = t.closest('[data-del]');
    if (up) { setItems(moveItem(items(), up.dataset.up, -1)); return; }
    if (down) { setItems(moveItem(items(), down.dataset.down, 1)); return; }
    if (del) { delete state.checked[del.dataset.del]; setItems(removeItem(items(), del.dataset.del)); return; }
    const act = t.closest('[data-act]')?.dataset.act;
    if (act === 'edit') { editing = !editing; render(); }
    else if (act === 'reset') { state.checked = {}; state.touched = 0; save(); render(); }
    else if (act === 'defaults') {
      if (confirmTwice(t.closest('[data-act]'))) { state.lists[state.mode] = null; save(); render(); }
    } else if (act === 'add') addFromInput();
    else if (act === 'float') { close(); onOpenFloatPlan?.(); }
  });
  sheet.addEventListener('change', (e) => { if (e.target.id === 'ck-stage') addStage = e.target.value; });
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ck-new') addFromInput(); });

  // "Put back the standard list" drops your own items: the first tap asks, the second does it
  function confirmTwice(btn) {
    if (btn.dataset.sure) return true;
    btn.dataset.sure = '1';
    btn.textContent = 'Tap again: your own items will go';
    return false;
  }
  function addFromInput() {
    const inp = sheet.querySelector('#ck-new');
    if (!inp?.value.trim()) return;
    setItems(addItem(items(), inp.value, state.mode === 'steps' ? addStage : undefined));
    sheet.querySelector('#ck-new')?.focus();
  }

  function open() {
    state = normalize(state); // clears last trip's ticks after a long gap
    editing = false;
    render();
    sheet.hidden = false;
    sheet.scrollTop = 0;
  }
  function close() { sheet.hidden = true; editing = false; }
  return { open, close, toggle: () => (sheet.hidden ? open() : close()), get isOpen() { return !sheet.hidden; }, get progress() { state = normalize(state); return progress(items(), state.checked); } };
}

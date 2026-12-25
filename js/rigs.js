// Rigs (Plan > Rigs): pick a fish and see every rig for it, what to tie and how to tie it, without planning a trip.
//
// Same rigs, drawings and size drop-downs as Trip prep (cards come from js/tripprep.js): data/tackle.json,
// Samuel's Rig Book (data/rigbook.json) and the knot drawings (data/rig-knots.json). Nothing is stored here.
// A size picked here is the size Trip prep shows, and the other way round.
//
// initRigs({ hotspots, onTripPrep }) -> { open(fishId?), close() }
import { loadData, loadSizes, saveSize, tackleRigCard, bookRigCard, compareHTML } from './tripprep.js';
import { resolveFish, sizedRig, gradedRig, bookRigSized, compareFor } from './tripprep-engine.js';
import { bindRigArt, loadRigKnots, knotGuideHTML } from './rig-art.js';

const PICK_KEY = 'hotspot.rigs.fish.v1';
const ALL = 'all';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GROUPS = [['offshore_pelagic', 'Offshore blue water'], ['reef_bottom', 'Reef and bottom'], ['coastal_pelagic', 'Nearshore'], ['inshore', 'Inshore and flats']];
// "Every rig" is grouped by how you fish it; the Rig Book has its own names for the same groups
const KINDS = [['troll', 'Trolling'], ['bottom', 'Bottom'], ['deepdrop', 'Deep drop'], ['lure', 'Lures and jigs'], ['live', 'Live bait'], ['float', 'Floats'],
  ['inshore', 'Inshore (Rig Book)'], ['surf', 'Surf'], ['chum', 'Chum'], ['bait', 'Catch your own bait']];
const BOOK_KIND = { trolling: 'troll', jigging: 'lure' };

/** Fish that have at least one rig, by group: [{ label, fish: [{ id, name }] }]. */
export function fishWithRigs(kb, rules, book) {
  const has = (id) => !!(resolveFish(kb, id)?.rigs || []).some((r) => kb.rigs[r]) || !!book?.rigs?.some((r) => r.species?.includes(id));
  const all = (rules.species || []).filter((s) => has(s.id)).map((s) => ({ id: s.id, name: s.common_name, group: s.group }));
  const known = new Set(GROUPS.map(([g]) => g));
  return [...GROUPS.map(([g, label]) => ({ label, fish: all.filter((s) => s.group === g) })), { label: 'Sharks and others', fish: all.filter((s) => !known.has(s.group)) }]
    .filter((g) => g.fish.length).map((g) => ({ ...g, fish: g.fish.sort((a, b) => a.name.localeCompare(b.name)) }));
}
/** Every rig for one fish, or every rig there is: [{ key, kind, name, sub, rig, book }], best sourced first. */
export function rigsFor(kb, book, fishId, sizes = {}) {
  const one = fishId !== ALL;
  const ids = one ? (resolveFish(kb, fishId)?.rigs || []).filter((r) => kb.rigs[r]) : Object.keys(kb.rigs);
  const tackle = ids.map((id) => gradedRig(kb, sizedRig({ id, ...kb.rigs[id] }, fishId, sizes)))
    .sort((a, b) => a.weak - b.weak)
    .map((r) => ({ key: `tackle:${r.id}`, kind: r.kind, name: r.name, sub: r.when || '', rig: r, book: false }));
  const fromBook = (book?.rigs || []).filter((r) => !one || r.species?.includes(fishId))
    .sort((a, b) => (b.origin === 'samuel') - (a.origin === 'samuel'))
    .map((r) => ({ key: `book:${r.id}`, kind: BOOK_KIND[r.category] || r.category, name: r.name, sub: [r.origin === 'samuel' ? 'Samuel\'s Rig Book' : 'Rig Book', r.summary].filter(Boolean).join(' · '), rig: bookRigSized(r, sizes[`book:${r.id}`]), book: true }));
  return [...tackle, ...fromBook];
}

export function initRigs({ hotspots, onTripPrep } = {}) {
  const sheet = document.createElement('section');
  sheet.id = 'rigs-sheet';
  sheet.className = 'sheet views-sheet rigs-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Rigs');
  document.body.appendChild(sheet);

  let data = null, knots = [], err = '', fish = null, list = [];
  const openKinds = new Set(); // unfolded groups in the "all rigs" list
  const openRigs = new Set(); // unfolded rigs, so a size change redraws in place
  const close = '<button type="button" class="close-btn" data-rg-close aria-label="Close">✕</button>';

  function saved() { try { return localStorage.getItem(PICK_KEY); } catch { return null; } }
  /** The fish on the map, else the last one picked here, else every rig. */
  function startFish() {
    const ids = new Set(fishWithRigs(data.kb, data.rules, data.book).flatMap((g) => g.fish.map((f) => f.id)));
    const hs = hotspots?.();
    const onMap = hs?.item.on ? hs.selected.find((id) => ids.has(id)) : null;
    const s = saved();
    return onMap || (s && (s === ALL || ids.has(s)) ? s : ALL);
  }
  function card(x) {
    const cmp = fish === ALL ? null : compareFor(data.kb, data.rules, fish);
    return x.book ? bookRigCard(x.rig, cmp) : tackleRigCard(x.rig, { fishId: fish, cmp });
  }
  // folded to a name and one line; the drawing is made when it is opened
  const fold = (x) => `<details class="gd-sec rg-rig" data-rg-rig="${esc(x.key)}"${openRigs.has(x.key) ? ' open' : ''}>
      <summary><span class="rg-sum"><b>${esc(x.name)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span></summary>
      <div class="gd-sec-body rg-body">${openRigs.has(x.key) ? card(x) : ''}</div></details>`;

  function render() {
    if (err) { sheet.innerHTML = `${close}<h3>Rigs</h3><p class="warn">${esc(err)}</p>`; return; }
    if (!data) { sheet.innerHTML = `${close}<h3>Rigs</h3><p>Loading…</p>`; return; }
    const top = sheet.scrollTop;
    const { kb, rules, book } = data;
    list = rigsFor(kb, book, fish, loadSizes());
    const groups = fishWithRigs(kb, rules, book);
    const cmp = fish === ALL ? null : compareFor(kb, rules, fish);
    const body = fish === ALL
      ? KINDS.map(([k, label]) => { const xs = list.filter((x) => x.kind === k); return xs.length ? `<details class="gd-sec rg-group" data-rg-kind="${k}"${openKinds.has(k) ? ' open' : ''}><summary>${esc(label)}<span class="rg-n">${xs.length}</span></summary><div class="gd-sec-body">${xs.map(fold).join('')}</div></details>` : ''; }).join('')
      : list.map(fold).join('');
    sheet.innerHTML = `${close}<h3>Rigs</h3>
      <help-note class="gd-muted">Pick a fish, open a rig, then tap any part of the drawing to see what it is, why it's there and how to tie it. Works offline.</help-note>
      <label class="gd-pick-lbl">What are you fishing for?<select class="gd-select" data-rg-fish>
        <option value="${ALL}"${fish === ALL ? ' selected' : ''}>All fish</option>
        ${groups.map((g) => `<optgroup label="${esc(g.label)}">${g.fish.map((f) => `<option value="${esc(f.id)}"${f.id === fish ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}
      </select></label>
      ${fish === ALL ? '<h4 class="rg-kind">Or browse by how you fish</h4>' : `<p class="gd-muted">${list.length} rig${list.length === 1 ? '' : 's'}</p>`}
      ${body}
      ${compareHTML(cmp).replace('<details class="tp-cmp" open>', '<details class="tp-cmp">')}
      ${knots.length ? `<details class="gd-sec rg-group" data-rg-kind="knots"${openKinds.has('knots') ? ' open' : ''}><summary>Knots, step by step<span class="rg-n">${knots.length}</span></summary><div class="gd-sec-body">${knots.map((k) => knotGuideHTML(k)).join('')}</div></details>` : ''}
      <p><button type="button" class="gd-link" data-rg-trip>Plan the whole trip in Trip prep ›</button></p>
      <p class="gd-muted">A fish that isn't in the list has no published rig we could find yet. Rigs and sizes are a starting point from the sources listed on each one. Captains named on a rig have not reviewed or endorsed this app. Fishing aid only. Not for navigation.</p>`;
    sheet.scrollTop = top;
  }

  async function ensure() {
    if (data) return;
    try {
      const [[kb, rules, , book], k] = await Promise.all([loadData(), loadRigKnots().catch(() => [])]);
      data = { kb, rules, book }; knots = k || []; err = '';
    } catch (e) {
      console.warn('rigs', e);
      err = 'The rigs could not load. Open the app once with signal so they are saved for offline.';
    }
  }
  function pick(id) {
    fish = id;
    openRigs.clear();
    const first = rigsFor(data.kb, data.book, fish)[0];
    if (fish !== ALL && first) openRigs.add(first.key); // the top rig is open, so there's a drawing right away
  }

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-rg-close]')) api.close();
    else if (e.target.closest('[data-rg-trip]')) onTripPrep?.();
  });
  sheet.addEventListener('change', (e) => {
    if (!e.target.matches('[data-rg-fish]')) return;
    pick(e.target.value);
    try { localStorage.setItem(PICK_KEY, fish); } catch { /* storage blocked: kept for this visit */ }
    render();
    sheet.scrollTop = 0;
  });
  sheet.addEventListener('toggle', (e) => {
    const kind = e.target.dataset?.rgKind;
    if (kind) { if (e.target.open) openKinds.add(kind); else openKinds.delete(kind); return; }
    const key = e.target.dataset?.rgRig;
    if (!key) return;
    if (!e.target.open) { openRigs.delete(key); return; }
    openRigs.add(key);
    const body = e.target.querySelector('.rg-body'), x = list.find((r) => r.key === key);
    if (x && !body.innerHTML.trim()) body.innerHTML = card(x);
  }, true);
  bindRigArt(sheet, {
    onBuild: render,
    onSize(key, sizeId) { saveSize(key.replace('|', ':'), sizeId); render(); },
  });

  const api = {
    async open(id) {
      sheet.hidden = false;
      render();
      const first = !data;
      await ensure();
      if (sheet.hidden) return;
      if (!err) {
        const want = id || startFish();
        if (first || want !== fish) pick(want);
      }
      render();
    },
    close() { sheet.hidden = true; },
  };
  return api;
}

// Boat trouble (Tools > Boat trouble): what to do when the engine or the boat gives trouble, one step at a time, plus how to
// call for help, upkeep and a kit to keep aboard. Works with no signal. Words and sources: data/boat-help.json.
// How it is built and how to add to it: docs/BOAT-HELP.md.
//
// const help = initBoatHelp({ getMyPosition, onFix, gpsOn, gpsStart });   help.open(id?), help.close(), help.toggle()
import { iconSVG } from './icons.js';
import { moreHTML } from './more.js';
import { formatLatLon } from './geo.js';
import { loadBoat, saveBoat } from './boat.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); // **bold** is the only markup in the data
const KIT_KEY = 'hotspot.boatkit.v1';
const PLAN_KEY = 'hotspot.floatplan.v1'; // the float plan already asks for the boat's name and what it looks like
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };

let dataP = null;
const loadData = () => (dataP ||= fetch('data/boat-help.json').then((r) => { if (!r.ok) throw new Error(`boat-help ${r.status}`); return r.json(); }).catch((e) => { dataP = null; throw e; }));

/** Which notes fit: { engine, boat, twin }. twin is null when the number of engines isn't known. */
export function mine(data, b = {}) {
  return { engine: data.engines.find((e) => e.id === b.engineMake) || null, boat: data.boats.find((x) => x.id === b.make) || null, twin: b.engines === 2 ? true : b.engines === 1 ? false : null };
}
/** Notes for one step: [{ who, text }]. With no engine picked, every brand's note shows, so nothing is missed. */
export function stepNotes(step, me, data) {
  const out = [];
  if (step.boat && me.boat?.notes?.[step.boat]) out.push({ who: me.boat.name, text: me.boat.notes[step.boat] });
  for (const e of data.engines) if (step.eng?.[e.id] && (!me.engine || me.engine.id === e.id)) out.push({ who: e.name, text: step.eng[e.id] });
  if (step.multi && me.twin !== false) out.push({ who: 'Two engines', text: step.multi });
  return out;
}
/** Every source behind one trouble, for the boat and engine picked. */
export function sourcesFor(trouble, me) {
  const ids = new Set(trouble.steps.flatMap((s) => s.src));
  if (me.boat && trouble.steps.some((s) => s.boat && me.boat.notes?.[s.boat])) for (const id of me.boat.src) ids.add(id);
  return [...ids];
}
export const CALLS = {
  mayday: { label: 'MAYDAY', when: 'Someone\'s life or the boat is in danger right now.', say: 'MAYDAY, MAYDAY, MAYDAY' },
  pan: { label: 'PAN-PAN', when: 'Urgent, but nobody is in danger yet: no engine, a slow leak, drifting toward trouble. You can change it to MAYDAY.', say: 'PAN-PAN, PAN-PAN, PAN-PAN, all stations' },
  tow: { label: 'Need a tow', when: 'Safe and anchored, just can\'t get home. The Coast Guard can pass it to your towing company, or ask nearby boats to help.', say: 'Coast Guard, Coast Guard, Coast Guard' },
};
const OLD_MS = 120000; // an older fix is never read out as where you are now
const ago = (t, now) => { const m = Math.round((now - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`; };
/** What to read out, as lines. pos: { lat, lon, t } or null. */
export function script(kind, { pos, name, looks, problem, now = Date.now() } = {}) {
  const old = pos?.t && now - pos.t > OLD_MS;
  const boat = name || '(boat name)';
  return [
    `${CALLS[kind].say}.`,
    kind === 'tow' ? `This is ${boat}.` : `This is ${boat}, ${boat}, ${boat}.`,
    old ? `My last known position, ${ago(pos.t, now)}, was ${formatLatLon(pos.lat, pos.lon)}.` : pos ? `My position is ${formatLatLon(pos.lat, pos.lon)}.` : 'My position is (read it off the plotter or GPS).',
    problem ? `${problem}.` : '(Say what is wrong and what help you need.)',
    '(How many) people aboard. (Anyone hurt?)',
    `${looks ? `We are a ${looks}` : '(Length, color and kind of boat)'}. Over.`,
  ];
}

export function initBoatHelp({ getMyPosition, onFix, gpsOn, gpsStart } = {}) {
  const sheet = document.createElement('section');
  sheet.id = 'boathelp-sheet';
  sheet.className = 'sheet trip-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Boat trouble');
  document.body.appendChild(sheet);

  let data = null, view = { at: 'home' }, offFix = null;
  const back = []; // where Back goes
  const top = (title) => `<button type="button" class="close-btn" data-bh="close" aria-label="Close">✕</button><h2>${esc(title)}</h2>`;
  const backBtn = () => '<button type="button" class="bh-back" data-bh="back">‹ Back</button>';
  const srcList = (ids) => `<ul class="bh-src">${ids.map((id) => data.sources[id]).filter(Boolean).map((s) => `<li><b class="bh-grade" title="Source rating">${esc(s.grade)}</b> <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul><p class="small muted">A is the strongest source, D the weakest. D is a boating magazine or website. The words are ours.</p>`;
  const callBar = (why) => `<button type="button" class="bh-call" data-bh="call">${iconSVG('radio')}<span><b>${why ? esc(why) : 'Call for help first if:'}</b>${why ? '' : `<span>${esc(data.callFirst.join(', ').toLowerCase())}</span>`}<u>What to say on VHF 16</u></span></button>`;

  // ---- first screen ----
  function boatLine(me) {
    const b = [me.boat?.name, me.engine && `${me.twin ? 'twin ' : ''}${me.engine.name}`].filter(Boolean).join(', ');
    return `<button type="button" class="bh-boat" data-bh="boat">${iconSVG('boat')}<span>${b ? `<b>${esc(b)}</b><small>Steps fit this boat. Tap to change</small>` : '<b>Pick your boat and engine</b><small>Then the steps fit your boat</small>'}</span></button>`;
  }
  function home() {
    const me = mine(data, loadBoat());
    const group = (g) => data.troubles.filter((t) => t.group === g && !(t.id === 'twin' && me.twin === false));
    const card = (t) => `<button type="button" class="bh-card${t.group === 'now' ? ' is-now' : ''}" data-trouble="${esc(t.id)}">${iconSVG(t.icon)}<span><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></span></button>`;
    return `${top('Boat trouble')}
      ${callBar()}
      <div class="bh-grid is-now">${group('now').map(card).join('')}</div>
      <h3>Engine</h3><div class="bh-grid">${group('engine').map(card).join('')}</div>
      <h3>Boat</h3><div class="bh-grid">${group('boat').map(card).join('')}</div>
      ${boatLine(me)}
      <h3>Before it breaks</h3>
      <div class="bh-grid"><button type="button" class="bh-card" data-bh="kit">${iconSVG('tools')}<span><b>Kit to keep aboard</b><small>Tools and spares</small></span></button>
      <button type="button" class="bh-card" data-bh="care">${iconSVG('calendar')}<span><b>Upkeep</b><small>What to check, and when</small></span></button></div>
      <p class="small muted">General help for outboards. Your own manual comes first. If you aren't sure, stop and call.</p>`;
  }

  // ---- one trouble, one step at a time ----
  function trouble(t) {
    const me = mine(data, loadBoat()), n = t.steps.length, at = view.step ?? 0;
    const step = (s, i) => {
      if (i !== at) return `<li class="bh-step${i < at ? ' is-done' : ''}"><button type="button" data-step="${i}"><span class="bh-n">${i < at ? '✓' : i + 1}</span><span>${txt(s.do)}</span></button></li>`;
      const seeT = data.troubles.find((x) => x.id === s.see);
      return `<li class="bh-step is-on" aria-current="step"><h3 tabindex="-1"><span class="bh-n">${i + 1}</span><span>${txt(s.do)}</span></h3>
        ${s.warn ? `<p class="bh-warn">${iconSVG('warn')}<span>${txt(s.warn)}</span></p>` : ''}
        ${s.how ? `<p>${txt(s.how)}</p>` : ''}
        ${stepNotes(s, me, data).map((x) => `<p class="bh-mine"><b>${esc(x.who)}</b> ${txt(x.text)}</p>`).join('')}
        ${s.see === 'call' ? '<button type="button" class="bh-see" data-bh="call">What to say on the radio</button>' : seeT ? `<button type="button" class="bh-see" data-trouble="${esc(seeT.id)}">Go to: ${esc(seeT.title)}</button>` : ''}
        <div class="bh-go">${s.act ? '' : '<button type="button" data-bh="fixed">It works now</button>'}<button type="button" class="is-main" data-step="${i + 1}">${!s.act ? 'Still stuck, next' : s.do.endsWith('?') ? 'Next' : 'Done, next'}</button></div></li>`;
    };
    const over = at >= n;
    return `${top(t.title)}${backBtn()}
      ${callBar(t.call || 'Call if it gets worse, or dark or weather is coming')}
      ${view.fixed ? `<div class="bh-end is-ok" role="status"><h3 tabindex="-1">Good. Head in now</h3><p>Go easy, and keep looking at the gauges and the water stream. Get it checked before the next trip. Called someone? Tell them you are OK.</p>
        <div class="bh-go"><button type="button" data-step="${view.was ?? 0}">It stopped again</button></div></div>`
        : `<ol class="bh-steps">${t.steps.map(step).join('')}</ol>
      ${over ? `<div class="bh-end" role="status"><h3 tabindex="-1">${t.group === 'now' ? 'Stay with the boat and the radio' : 'That is all you can safely try out here'}</h3><p>${txt(t.end)}</p>
        <div class="bh-go"><button type="button" data-step="0">Start over</button><button type="button" class="is-main" data-bh="call">Call for help</button></div></div>` : ''}`}
      ${moreHTML('Where this comes from', srcList(sourcesFor(t, me)))}`;
  }

  // ---- calling for help ----
  function call() {
    const p = read(PLAN_KEY), pos = getMyPosition?.() || null, now = Date.now(), old = pos?.t && now - pos.t > OLD_MS;
    const kind = CALLS[view.kind] ? view.kind : 'mayday', t = data.troubles.find((x) => x.id === view.from);
    return `${top('Call for help')}${backBtn()}
      <div class="bh-kinds" role="group" aria-label="Which call">${Object.entries(CALLS).map(([k, c]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${esc(c.label)}</button>`).join('')}</div>
      <p><b>Use it when:</b> ${esc(CALLS[kind].when)}</p>
      <p class="bh-pos"><b>You are at</b><span>${pos ? esc(formatLatLon(pos.lat, pos.lon)).replace(/([NS]) /, '$1 <i>').concat('</i>') : 'No position yet'}</span>${pos?.t ? `<small${old ? ' class="is-old"' : ''}>${old ? 'Old: from ' : 'From '}${ago(pos.t, now)}${old ? '. If the plotter works, read it off that' : ''}</small>` : ''}</p>
      ${gpsOn?.() ? '' : '<button type="button" class="bh-see" data-bh="gps">Turn on GPS</button>'}
      <h3>VHF channel 16, high power. Say it slowly:</h3>
      <div class="bh-say">${script(kind, { pos, name: p.boatName, looks: p.boatDesc, problem: t && t.id !== 'dead' ? { fire: 'We are on fire', water: 'We are taking on water' }[t.id] || '' : '' }).map((l) => `<p>${esc(l)}</p>`).join('')}</div>
      <ul class="bh-list">${kind === 'mayday' ? '<li><b>Sinking, on fire or leaving the boat? Set off the EPIRB or PLB now.</b> Don\'t wait for an answer.</li>' : ''}
        <li>Let go of the button and listen 10 seconds. No answer? Say it again, and keep going.</li>
        ${kind === 'mayday' ? '<li>Red DISTRESS button on the radio? Lift the cover and use it too, the way its label says. It sends your position if the radio has GPS and an MMSI number.</li>' : ''}
        <li>No radio? Call 911 if you have bars.</li>
        <li>${kind === 'mayday' ? 'Use your flares when someone could see them.' : 'It got worse and nobody answers? Make it a MAYDAY, and set off the EPIRB or PLB.'}</li>
        <li>Fixed it? Call back and cancel.</li></ul>
      ${moreHTML('Where this comes from', srcList(data.callSrc))}`;
  }

  // ---- your boat ----
  function boat() {
    const b = loadBoat(), me = mine(data, b);
    const opts = (list, cur) => `<option value="">Pick one</option>${list.map((x) => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="other"${cur === 'other' ? ' selected' : ''}>Another one</option>`;
    return `${top('Your boat')}${backBtn()}
      <label class="bh-field">Boat<select data-pick="make">${opts(data.boats, b.make)}</select></label>
      ${me.boat ? `<p class="small muted">${me.boat.notes ? `Notes come from the ${esc(me.boat.read)}. Another model or year can differ.` : esc(me.boat.about)}</p>` : ''}
      <label class="bh-field">Engine<select data-pick="engineMake">${opts(data.engines, b.engineMake)}</select></label>
      ${me.engine ? `<p class="small muted">We read: ${esc(me.engine.read)}. Numbers can differ on yours.</p>` : ''}
      <div class="bh-field" role="group" aria-label="How many engines">How many engines<div class="bh-kinds"><button type="button" data-engines="1" aria-pressed="${b.engines === 1}">One</button><button type="button" data-engines="2" aria-pressed="${b.engines === 2}">Two or more</button></div></div>
      <button type="button" class="bh-main" data-bh="back">Done</button>
      <p class="small muted">Saved on this device only. The weather call uses the same number of engines.</p>
      ${me.boat?.src?.length ? moreHTML('Where this comes from', srcList(me.boat.src)) : ''}`;
  }

  // ---- kit and upkeep ----
  function kit() {
    const b = loadBoat(), have = read(KIT_KEY), all = data.kit.flatMap((g) => g.items), done = all.filter(([id]) => have[id]).length;
    return `${top('Kit to keep aboard')}${backBtn()}
      <p class="ck-prog" role="status">${done} of ${all.length} aboard</p>
      ${data.kit.map((g) => `<h3 class="ck-stage">${esc(g.title)}</h3><ul class="ck-list">${g.items.map(([id, label]) => { const note = data.kitEngine[b.engineMake]?.[id]; return `<li><button type="button" class="ck-item" data-kit="${esc(id)}" aria-pressed="${!!have[id]}"><span class="ck-box" aria-hidden="true">${have[id] ? '✓' : ''}</span><span class="ck-txt">${esc(label)}${note ? `<small class="bh-kitnote">${esc(note)}</small>` : ''}</span></button></li>`; }).join('')}</ul>`).join('')}
      <p class="small muted">Keep it dry, and look it over a few times a year. The gear the law asks for is in Plan, Boat checklist.</p>
      ${moreHTML('Where this comes from', srcList([...new Set(data.kit.flatMap((g) => g.src))]))}`;
  }
  function care() {
    const me = mine(data, loadBoat()), s = me.engine && data.schedule[me.engine.id];
    const list = (c) => `<h3>${esc(c.title)}</h3><ul class="bh-list">${c.items.map((i) => `<li>${txt(i)}</li>`).join('')}</ul>`;
    return `${top('Upkeep')}${backBtn()}${data.care.map(list).join('')}
      <h3>${s ? `${esc(me.engine.name)}: by engine hours` : 'By engine hours'}</h3>
      ${s ? `<dl class="bh-sched">${s.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${s.note ? `<p class="small muted">${esc(s.note)}</p>` : ''}<p class="small muted">Whichever comes first. The chart in your own manual wins.</p>`
        : `<p>It depends on the engine.</p><button type="button" class="bh-see" data-bh="boat">Pick your engine</button>`}
      ${moreHTML('Where this comes from', srcList([...new Set([...data.care.flatMap((c) => c.src), ...(s?.src || [])])]))}`;
  }

  const VIEWS = { home, call, boat, kit, care };
  function render({ keep = false, focus = '' } = {}) {
    const y = sheet.scrollTop;
    const t = view.at === 'trouble' && data.troubles.find((x) => x.id === view.id);
    sheet.innerHTML = t ? trouble(t) : (VIEWS[view.at] || home)();
    sheet.scrollTop = keep ? y : 0;
    const f = focus && sheet.querySelector(focus);
    if (f) { f.focus({ preventScroll: true }); if (f.tagName === 'H3') f.parentElement.scrollIntoView({ block: 'nearest' }); }
  }
  function go(next) { back.push(view); view = next; render(); sheet.querySelector('h2')?.setAttribute('tabindex', '-1'); sheet.querySelector('h2')?.focus({ preventScroll: true }); }

  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.bh === 'close') close();
    else if (!data) return;
    else if (d.bh === 'back') { view = back.pop() || { at: 'home' }; render(); }
    else if (d.bh === 'call') go({ at: 'call', from: view.id, kind: ['fire', 'water'].includes(view.id) || !view.id ? 'mayday' : 'pan' });
    else if (d.bh === 'gps') { gpsStart?.(); b.textContent = 'Getting your position…'; b.disabled = true; }
    else if (d.bh === 'fixed') { view = { ...view, fixed: true, was: view.step ?? 0 }; render({ focus: '.bh-end h3' }); }
    else if (d.bh) go({ at: d.bh });
    else if (d.trouble) go({ at: 'trouble', id: d.trouble, step: 0 });
    else if (d.step) { view = { ...view, fixed: false, step: Number(d.step) }; render({ keep: true, focus: '.is-on h3, .bh-end h3' }); }
    else if (d.kind) { view = { ...view, kind: d.kind }; render({ keep: true, focus: `[data-kind="${d.kind}"]` }); }
    else if (d.engines) { saveBoat({ engines: Number(d.engines) }); render({ keep: true, focus: `[data-engines="${d.engines}"]` }); }
    else if (d.kit) {
      const have = read(KIT_KEY);
      if (have[d.kit]) delete have[d.kit]; else have[d.kit] = true;
      try { localStorage.setItem(KIT_KEY, JSON.stringify(have)); } catch { /* storage blocked */ }
      render({ keep: true, focus: `[data-kit="${CSS.escape(d.kit)}"]` });
    }
  });
  sheet.addEventListener('change', (e) => {
    const k = e.target.dataset?.pick;
    if (!k) return;
    const patch = { [k]: e.target.value || null }, now = loadBoat();
    // what the boat's own manual is written for, only where you haven't said otherwise
    const def = k === 'make' && data.boats.find((x) => x.id === e.target.value)?.defaults;
    if (def) { if (!now.engineMake) patch.engineMake = def.engine; if (!now.engines) patch.engines = def.engines; }
    saveBoat(patch);
    render({ keep: true, focus: `[data-pick="${k}"]` });
  });

  async function open(id) {
    sheet.hidden = false;
    back.length = 0;
    view = id ? { at: 'trouble', id, step: 0 } : { at: 'home' };
    offFix ||= onFix?.(() => { if (view.at === 'call' && data && !sheet.contains(document.activeElement?.closest?.('details'))) render({ keep: true, focus: document.activeElement?.dataset?.kind ? `[data-kind="${document.activeElement.dataset.kind}"]` : '' }); });
    if (!data) {
      sheet.innerHTML = `${top('Boat trouble')}<p>Loading…</p>`;
      try { data = await loadData(); } catch {
        sheet.innerHTML = `${top('Boat trouble')}<p class="bh-warn"><span><b>In danger? Call MAYDAY on VHF 16</b> with your position, what is wrong and how many are aboard.</span></p><p>The steps could not load. Open the app once with signal, and they are saved for next time.</p>`;
        return;
      }
      if (sheet.hidden) return;
    }
    render();
  }
  function close() { sheet.hidden = true; offFix?.(); offFix = null; }
  return { open, close, toggle: () => (sheet.hidden ? open() : close()) };
}

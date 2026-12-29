// Fishing rules sheet (Tools > Fishing rules). First "Can I keep it?": pick a fish and see today's copied rules for
// the water on screen. Then which rules apply where, the official pages, new notices, and the rest under "See more".
// Limits come only from data/fish-rules.json (js/fishrules.js). The confirm line always shows, never folded.
//
// waters(): the places whose rules may matter, the likeliest first: [{ how: 'gps' | 'port' | 'map', region, lon, lat, name }]. The sheet names the
// one it uses and offers the others: with the map still on Mayport, a boat off Destin was shown Atlantic rules.
// initRulesSheet({ fetchJSON, species(), waters(), onMap() }) -> { open() }
import { fishRulesReady, fishRulesData, rulesBlock, rulesNotices, termsNow, termsLinks, disclaimerHTML } from './fishrules.js';
import { moreHTML } from './more.js';
import { AREA_NAME } from './fish-water.js';
import { STATES } from './staterules.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); // **bold** only
const linkRow = (l) => `<a class="rl-link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`;
const PLAIN = 'Check current FWC rules for state waters and NOAA Fisheries rules for federal waters before you fish.';
const NOTICES_FIRST = 2;
const GULF = new Set(['SW', 'BIGBEND', 'PAN', ...Object.keys(STATES)]);
const areaName = (id) => (STATES[id] ? `the water off ${STATES[id].name}` : AREA_NAME[id]);

export function initRulesSheet({ fetchJSON, species, waters, onMap }) {
  const sheet = document.getElementById('rules-sheet'), body = document.getElementById('rules-body');
  let picked = null; // fish chosen in the box, for this visit
  let short = '';
  let how = null;    // the water chosen with a button, for this visit
  const HOW = { gps: 'where you are (GPS)', port: 'where you leave from', map: 'the middle of the map' };
  function water() {
    const list = waters(), w = list.find((x) => x.how === how) || list[0] || null;
    // another place only when its rules can differ
    return { w, others: list.filter((x, i) => x !== w && x.region !== w.region && list.findIndex((y) => y.region === x.region) === i) };
  }

  function fishBlock() {
    const out = body.querySelector('#rules-fish-out');
    const { w, others } = water();
    out.innerHTML = picked ? rulesBlock(picked, w) : '';
    body.querySelector('#rules-water').innerHTML = w ? `For ${esc(areaName(w.region))}, ${HOW[w.how]}${w.name ? `: ${esc(w.name)}` : ''}. ${others.map((x) => `<button type="button" class="dp-link" data-rl-how="${x.how}">Use ${x.how === 'map' ? 'the middle of the map' : x.how === 'gps' ? 'where I am' : esc(x.name)} (${esc(areaName(x.region))})</button>`).join(' ')}` : 'Move the map to the water you fish, so the right rules show.';
    // in view, because it has a deadline and a step to do; the picked fish's own rules already say it
    const names = new Map(species().map((s) => [s.id, s.name]));
    body.querySelector('#rules-first').innerHTML = (STATES[w?.region] ? [] : termsNow()).filter((t) => names.has(t.id) && (!t.coast || !w || (t.coast === 'Gulf side') === GULF.has(w.region)) && !(t.id === picked && out.querySelector('.fr-do')))
      .map((t) => `<p class="hs-warn"><b>${esc(names.get(t.id))}${t.coast ? `, ${t.coast}` : ''}:</b> open${t.until ? ` through ${esc(t.until)}` : ''}, but ${esc(t.short[0].toLowerCase() + t.short.slice(1))} ${termsLinks(t, { only: true })}</p>`).join('');
    const st = STATES[w?.region];
    if (st) body.querySelector('#rules-short').textContent = `Check with ${st.agency} for state waters and NOAA Fisheries for federal waters before you fish.`;
    else if (short) body.querySelector('#rules-short').textContent = short;
    body.querySelector('#rules-short').hidden = !!picked; // the fish's own rules end with the same line
  }
  // the fish list comes with the hot spots, which can load after this sheet is opened on a slow start
  let waiting = null;
  function whenFish() {
    clearInterval(waiting);
    waiting = setInterval(() => {
      if (sheet.hidden) clearInterval(waiting);
      else if (species().length) { clearInterval(waiting); open(true); }
    }, 400);
  }
  async function open(again = false) {
    if (!again) body.innerHTML = `<p>Loading…</p><p class="warn">${PLAIN}</p>`; // the sheet is already open; never the last place's rules meanwhile
    let r = null;
    try { r = await fetchJSON('data/regulations.json'); await fishRulesReady; } catch { /* shown in plain words below */ }
    if (!r?.where) { body.innerHTML = `<p class="warn">${PLAIN}</p>${disclaimerHTML()}`; return; }
    short = r.short;
    const known = fishRulesData()?.species || {};
    const list = species().filter((s) => known[s.id]);
    const map = onMap().find((id) => list.some((s) => s.id === id));
    if (!list.some((s) => s.id === picked)) picked = map || null;
    const main = r.main_links.map((n) => r.links.find((l) => l.label === n)).filter(Boolean);
    const rest = r.links.filter((l) => !main.includes(l));
    const news = rulesNotices();
    const newsList = (a) => `<ul class="rl-news">${a.map((n) => `<li>${linkRow({ url: n.url, label: n.t })}</li>`).join('')}</ul>`;
    body.innerHTML = `${list.length ? `<label class="gd-pick-lbl" for="rules-fish">Can I keep it? Pick your fish
        <select id="rules-fish" class="gd-select"><option value="">Choose a fish</option>${list.map((s) => `<option value="${esc(s.id)}"${s.id === picked ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <p class="small" id="rules-water"></p>
      <div id="rules-first"></div>
      <div id="rules-fish-out" aria-live="polite"></div>` : '<p id="rules-water"></p><div id="rules-first"></div><div id="rules-fish-out"></div>'}
      <p class="warn" id="rules-short">${esc(r.short)}</p>
      <h3>Which rules apply</h3>
      <ul class="rl-where">${r.where.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>
      <h3>Official pages</h3>
      <div class="rl-links">${main.map(linkRow).join('')}</div>
      ${news.length ? `<h3>New rule notices</h3>${newsList(news.slice(0, NOTICES_FIRST))}` : ''}
      ${moreHTML('See more', `${news.length > NOTICES_FIRST ? `<h4>Older notices</h4>${newsList(news.slice(NOTICES_FIRST))}` : ''}
        ${r.more.map((m) => `<h4>${esc(m.title)}</h4><ul class="rl-where">${m.list.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>`).join('')}
        <h4>More official pages</h4><div class="rl-links">${rest.map(linkRow).join('')}</div>${disclaimerHTML()}`)}`;
    fishBlock();
    if (!species().length) setTimeout(whenFish, 400);
  }
  body.addEventListener('change', (e) => {
    if (e.target.id !== 'rules-fish') return;
    picked = e.target.value || null;
    fishBlock();
  });
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rl-how]');
    if (b) { how = b.dataset.rlHow; fishBlock(); }
  });
  return { open: () => { how = null; open(); } };
}

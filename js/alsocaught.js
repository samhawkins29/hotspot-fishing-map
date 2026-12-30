// "Focus on wahoo": what else a boat after one fish has a real chance at on the same trip, and one way of fishing that gives a
// shot at both. Shown in Fish to target now (js/fishrank.js) and step 1 of Plan my trip (js/tripprep.js). docs/SCORING.md.
//
// The odds are counts, never a guess: of the boats that said they were after this fish in this part of Florida, how many also
// caught the other one (NOAA dock interviews, data/also-caught.json, tools/also_caught_2026_12). The ways to fish are cited lines
// (data/two-fish.json) and graded captain tips that name both fish. No number or no source: it says so, or shows nothing.
import { tipsFor, anglerTipsFor } from './tripprep-engine.js';
import { SPECIAL_TRIP } from './fishrank-engine.js';

export const MIN_PCT = 5; // named only when at least 1 boat in 20 caught one, and at least 3 boats did (the file leaves out fewer)
const SHOW = 3, MIN_SEASON = 0.4, MAX_TIP_FISH = 4; // a tip that lists more fish than this isn't about fishing for these two
const HOW = new Set(['technique', 'bait', 'rig', 'tackle', 'depth', 'location', 'boat_handling']);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let job = null;
/** The files behind it, or null when the counts can't be read (then nothing shows). */
export function loadAlso(base = 'data/') {
  const get = (f) => fetch(base + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return (job ||= Promise.all(['also-caught.json', 'two-fish.json', 'expert-tips.json', 'community-tips.json', 'tip-grades.json'].map(get))
    .then(([also, two, tips, community, grades]) => { if (!also) job = null; return also && { also, two, tips, community, grades }; }));
}

/** The counts for a fish here around this month, else for the whole year: { boats, hits, year }, or null when too few boats were asked. */
export function countsFor(also, region, id, month) {
  const f = also?.regions?.[region]?.[id];
  if (!f) return null;
  const [boats, hits] = f.months[month - 1] || f.year;
  return { boats, hits, year: !f.months[month - 1] };
}

/**
 * What else to expect on a trip for `id`. rows: every fish in reach today or on the trip's date ({ id, group, region, season, ... } from
 * hotspots.rankFish); keep(row) -> 'open' | 'closed' | 'check' | ...; trolled(id): is it caught by trolling?
 * -> null, or { id, boats, year, pct, same, stop, shut: [{ id, pct, boats, said }], hardly: [id], ways, trade, tips }
 *    same: caught the same way, so with the same lines out. stop: a reef fish on a trolling trip, or the other way round.
 *    hardly: trolled fish that are around too, but that boats after this one hardly ever had
 */
export function suggest(d, { id, rows, month, keep = () => 'open', trolled = () => false }) {
  const me = rows.find((r) => r.id === id), region = me?.region, c = me && countsFor(d?.also, region, id, month);
  if (!c) return null;
  const row = new Map(rows.map((r) => [r.id, r])), pct = (f) => Math.round(100 * (c.hits[f] || 0) / c.boats);
  // captains and clubs: graded C or better, written for this area, about these two fish
  const all = [...tipsFor(d.tips, id, region, month, 99, d.grades), ...anglerTipsFor(d.community, d.grades, id, region, month, 99)]
    .filter((t) => t.species.length <= MAX_TIP_FISH && t.regions.includes(region));
  // named together for this very month by someone graded A or B
  const said = (f) => all.find((t) => t.species.includes(f) && t.months.includes(month) && 'AB'.includes(t.grade)) || null;
  const around = d.also.worth.filter((f) => f !== id && row.get(f)?.season >= MIN_SEASON);
  const named = around.map((f) => ({ id: f, group: row.get(f).group, pct: pct(f), boats: c.hits[f] || 0, said: said(f) }))
    .filter((o) => (o.boats && o.pct >= MIN_PCT) || o.said).sort((a, b) => b.pct - a.pct);
  const state = (o) => keep(row.get(o.id)), shut = named.filter((o) => ['closed', 'check'].includes(state(o))), others = named.filter((o) => !shut.includes(o));
  const hardly = around.filter((f) => trolled(id) && trolled(f) && !SPECIAL_TRIP[f] && !named.some((o) => o.id === f));
  const both = (fish) => others.some((o) => fish.includes(o.id));
  const lines = (list) => (list || []).filter((e) => e.fish.includes(id) && (!e.regions || e.regions.includes(region)) && (!e.months || e.months.includes(month)))
    .sort((a, b) => !!b.regions - !!a.regions);
  const same = others.filter((o) => trolled(o.id) === trolled(id)), stop = others.filter((o) => !same.includes(o));
  return { id, region, boats: c.boats, year: c.year, pct: pct(id), same, stop, shut, hardly, ways: lines(d.two?.ways), trade: lines(d.two?.trade),
    tips: all.filter((t) => HOW.has(t.category) && both(t.species)).slice(0, 3) };
}

/** Is there anything worth saying? Without a second fish the list already says it all. */
export const worthSaying = (s) => !!s && s.same.length + s.stop.length > 0;

/**
 * The card. name(id) -> plain name; trolls: this fish is trolled; act(id) -> { attr, on } for the button on each fish (add it to the trip, or show it on the map).
 * One line until you open it: the fish and what else those boats caught. fold, open: [the card, its See more], the attribute and whether it is open.
 */
export function alsoHTML(s, d, { name, act, month, trolls = false, fold = [], open = [] }) {
  if (!worthSaying(s)) return '';
  const n = (id) => esc(name(id)), low = (id) => (/^(Spanish|Atlantic|Florida|African|Gulf) /.test(name(id)) ? n(id) : n(id)[0].toLowerCase() + n(id).slice(1));
  const tipBy = (t) => `${esc(t.who)} (${esc(t.grade)})`;
  const src = (keys) => [...new Set(keys)].map((k) => d.two?.sources[k]).filter(Boolean)
    .map((x) => `${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>` : esc(x.label)} (${esc(x.grade)})`).join('; ');
  const often = (o) => o.boats && o.pct >= MIN_PCT;
  const btn = (o) => { const a = act(o.id); return `<button type="button" class="ac-fish${a.on ? ' on' : ''}" ${a.attr}><b>${n(o.id)}</b><small>${often(o) ? `${o.pct}%` : 'captains name it'}</small></button>`; };
  const row = (label, list) => (list.length ? `<p>${label}</p><div class="ac-list">${list.slice(0, SHOW).map(btn).join('')}</div>` : '');
  const list = (ids) => (ids.length < 2 ? ids.join('') : `${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}`);
  const way = s.ways[0], tip = !way && s.tips[0], stop = trolls || !s.same.length ? s.stop : []; // on a bottom or bay trip, trolling on the side waits under See more
  const rest = [...s.same.slice(SHOW), ...s.stop.filter((o) => !stop.slice(0, SHOW).includes(o))];
  const when = s.year ? 'any time of year' : `around ${new Date(2026, month - 1, 1).toLocaleDateString('en-US', { month: 'long' })}`;
  // one captain can name two of the fish in one tip: say it once
  const named = [...s.same, ...s.stop].filter((o) => o.said), said = [...new Map(named.map((o) => [o.said.id, o.said])).values()];
  const more = [
    rest.length ? `<p><b>Also:</b> ${rest.map((o) => `${low(o.id)} ${often(o) ? `${o.pct}%` : '(captains name it)'}`).join(', ')}.</p>` : '',
    s.shut.length ? `<p><b>You may hook these too, but they are closed or have special rules:</b> ${list(s.shut.map((o) => low(o.id)))}. Check the FWC Fish Rules app.</p>` : '',
    ...said.map((t) => `<p><b>${tipBy(t)}:</b> ${esc(t.claim)} ${named.filter((o) => o.said === t).map((o) => `${o.boats || 'Fewer than 3'} of ${s.boats} boats had ${low(o.id)}.`).join(' ')}</p>`),
    ...s.trade.map((e) => `<p><b>The trade:</b> ${esc(e.text)}</p>`),
    ...s.ways.slice(1).map((e) => `<p><b>Another way:</b> ${esc(e.text)}</p>`),
    ...s.tips.filter((t) => t !== tip && !said.some((x) => x.id === t.id)).map((t) => `<p><b>${tipBy(t)}:</b> ${esc(t.claim)}</p>`),
    way || tip ? '' : '<p>No good source found yet for one way of fishing that suits both.</p>',
    `<p class="small muted">Counted from ${s.boats} boats that said they were after ${low(s.id)} in this part of Florida, ${when}, 2015 to 2025, fish let go included. It is what happened to other boats, not a promise, and it can't say if both fish came from the same spot.</p>`,
    `<p class="small muted">Sources, graded A to C: ${src(['mrip', ...s.ways.flatMap((e) => e.src), ...s.trade.flatMap((e) => e.src)])}${s.tips.length || said.length ? '; each captain\'s tip has its grade beside the name' : ''}.</p>`,
  ].join('');
  const other = trolls ? 'If you also stop and drop a bait:' : 'If you also troll:';
  const top = [...s.same, ...stop].slice(0, 3).map((o) => low(o.id));
  return `<details class="more ac-card" ${fold[0] || ''}${open[0] ? ' open' : ''}><summary><span>Focus on ${low(s.id)} <small>What else you may catch: ${list(top)}</small></span></summary><div class="more-body">
    <p>Of the boats after ${low(s.id)} here, ${s.pct}% caught one. They also caught:</p>
    ${row(stop.length ? 'Fishing the same way:' : '', s.same).replace('<p></p>', '')}
    ${row(other, stop)}
    ${s.hardly.length ? `<p><b>Don't count on ${list(s.hardly.map(low))}.</b> Around, but fewer than 1 in 20 of these boats had one.</p>` : ''}
    ${way || tip ? `<p><b>How:</b> ${way ? esc(way.text) : `${tipBy(tip)}: ${esc(tip.claim)}`}</p>` : ''}
    <details class="more more-sub" ${fold[1] || ''}${open[1] ? ' open' : ''}><summary>See more</summary><div class="more-body">${more}</div></details></div></details>`;
}

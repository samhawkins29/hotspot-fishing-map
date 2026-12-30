// The fish part of the tap card, the same for offshore (js/hotspots.js) and inshore (js/inshore.js) fish.
// In view: score, season, warnings, one line on why, what to look for, the rig and bait, today's rules.
// Under "See more": every other line, by question. Rules for what goes where: docs/CARDS.md.
import { moreHTML, firstLine } from './more.js';
import { rulesFold, rulesChip } from './fishrules.js';
import { guideRegion, hasState, lookFor, topTip } from './fishguide.js';
import { resolveFish, gradedRig, FISH_GUIDES } from './tripprep-engine.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
let tackleP = null;

/** data/tackle.json with the source grades on it, or null when it can't be read (the card shows without rig and bait). */
export function loadTackle(grades, base = 'data/') {
  tackleP ??= fetch(`${base}tackle.json`).then((r) => (r.ok ? r.json() : null)).then((kb) => { if (kb && grades?.sources) kb.source_grades = grades.sources; return kb; })
    .catch(() => { tackleP = null; return null; });
  return tackleP;
}

/** The rig that comes first on Plan > Rigs and what to put on it: { rig, bait, estimate } or null. */
export function firstRig(kb, id) {
  const t = resolveFish(kb, id);
  if (!t) return null;
  const rig = t.rigs.filter((r) => kb.rigs[r]).map((r) => gradedRig(kb, { id: r, ...kb.rigs[r] })).sort((a, b) => a.weak - b.weak)[0];
  if (!rig) return null;
  // a lure rig takes a lure, unless its name says it carries bait
  const lure = (rig.kind === 'troll' || rig.kind === 'lure') && !/bait|ballyhoo|shrimp/i.test(rig.name);
  const bait = (lure ? t.lures[0] : t.baits[0]) || t.baits[0] || t.lures[0] || '';
  return { rig: rig.name, bait: bait.replace(/\s*\([^)]{22,}\)/g, ''), estimate: t.basis === 'estimate' };
}

function rigHTML(kb, id) {
  const f = kb && firstRig(kb, id);
  if (!f) return '';
  return `<p class="hs-rig"><span><strong>Use:</strong> ${esc(f.rig)}${f.bait ? `. ${esc(f.bait)}` : ''}${f.estimate ? ' (our estimate)' : ''}.</span>
    <button type="button" class="hs-rig-btn" data-rigs-for="${esc(id)}">Rigs ›</button></p>`;
}

/** The same card where the app has no scores: off Mississippi, Louisiana and Texas, and on Alabama's reefs. f: { id, name, st, stateName, month, low } and { how, where, food }.
 *  low: it does have scores in this water, but not on this spot. lost: the scores could not be had, so nothing is known about the spot. */
export function stateCardHTML(f, { guide, kb }) {
  const look = firstLine(lookFor(guide, f.id, f.area, f.month)), tip = topTip(guide, f.id, f.area, f.month);
  return `<div class="hs-card hs-info hs-state">
    <h3>${esc(f.name)} off ${esc(f.stateName)}</h3>
    <p class="small">${f.low && f.lost ? 'The score did not load. Tap again when you have signal.' : f.low ? 'Scores too low to show: not the right depth, or no rig, wreck or reef we know of here.' : 'No score here yet: this fish is not tested here yet.'}${hasState(guide, f.id, f.st) ? '' : ` We have no research or captain tip on this fish from ${esc(f.stateName)}, so these lines come from elsewhere.`}</p>
    ${look ? `<p><strong>Look for:</strong> ${esc(look)}</p>` : ''}${tip ? `<p><strong>${tip.from ? `How they do it in ${esc(tip.from)}` : 'How'}:</strong> ${esc(firstLine(tip.text))}</p>` : ''}
    ${tip && !tip.from ? '' : rigHTML(kb, f.id) /* our usual rig could argue with that captain */}
    ${rulesFold(f.id, f.water)}
    ${moreHTML('See more', moreHTML('How to catch it', f.how, { sub: true }) + moreHTML('Season and where to look', f.where, { sub: true }) + moreHTML('What it eats', f.food, { sub: true }), { cls: 'hs-more-fish' })}
  </div>`;
}

/**
 * f: { id, name, score, cls, pill, conf, region, lon, lat, month, warn, why, limiting, reg } and the folded parts { spot, how, where, food } (HTML).
 * cold: leave the fish alone, so no advice in view. kb: loadTackle().
 */
export function fishCardHTML(f, { guide, kb, cold = false }) {
  const area = guideRegion(f.region, f.lon, f.lat);
  const look = cold ? '' : firstLine(lookFor(guide, f.id, area, f.month)), why = cold ? '' : firstLine(f.why), tip = cold ? null : topTip(guide, f.id, area, f.month);
  const spot = (f.why && !cold ? `<p>${esc(cap(f.why))}</p>` : '') + (f.limiting ? `<p><strong>Holding it back:</strong> ${esc(f.limiting)}.</p>` : '') + (f.spot || '');
  const guideBtn = FISH_GUIDES[f.id] ? `<p><button type="button" class="gd-link" data-fish-guide="${FISH_GUIDES[f.id]}">Full ${FISH_GUIDES[f.id] === 'grouper' ? 'grouper' : esc(f.name.toLowerCase())} guide ›</button></p>` : '';
  return `<div class="hs-card hs-${esc(f.cls.replace(' ', '-'))}">
    <div class="hs-chips"><h3>${esc(f.name)}: ${f.score}/100</h3> <span class="hs-badge">${esc(cap(f.cls))}</span> ${f.pill} ${rulesChip(f.id, f, { onlyStop: true })} <span class="hs-conf">${esc(f.conf)} confidence</span></div>
    ${f.warn || ''}
    ${why ? `<p><strong>Why here:</strong> ${esc(cap(why))}</p>` : ''}${look ? `<p><strong>Look for:</strong> ${esc(look)}</p>` : ''}${tip ? `<p><strong>${tip.from ? `How they do it in ${esc(tip.from)}` : 'How'}:</strong> ${esc(firstLine(tip.text))}</p>` : ''}
    ${cold ? '' : rigHTML(kb, f.id)}
    ${f.reg ? `<p class="hs-reg">${esc(f.reg)}</p>` : ''}
    ${rulesFold(f.id, f)}
    ${moreHTML('See more', moreHTML('Why this spot', spot, { sub: true, open: true }) + moreHTML('How to catch it', (f.how || '') + guideBtn, { sub: true })
    + moreHTML('Season and where to look', f.where, { sub: true }) + moreHTML('What it eats', f.food, { sub: true }), { cls: 'hs-more-fish' })}
  </div>`;
}

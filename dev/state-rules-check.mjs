// node dev/state-rules-check.mjs : whose rules count at a spot off Alabama, Mississippi, Louisiana and Texas, and what the card says there
// (js/staterules.js, js/fishrules.js, data/state-rules.json, data/gulf-waters.json). The date is held at 2026-12-29 for the real seasons.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const RealDate = Date;
let now = '2026-12-29T09:00:00';
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return +new RealDate(now); } };
let asked = 0;
globalThis.fetch = async () => { asked++; return { ok: false }; };
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const F = await import('../js/fishrules.js'), S = await import('../js/staterules.js'), C = await import('../js/closed-seasons.js'), E = await import('../js/fishrank-engine.js');
const { boxRules } = await import('../js/box-limits.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); console.log('ok   ' + m); n++; };
const eq = (a, b, m) => { assert.equal(a, b, `${m}: got ${a}, want ${b}`); console.log('ok   ' + m); n++; };
const rules = json('state-rules.json'), waters = json('gulf-waters.json'), fl = json('fish-rules.json');
F.setFishRules({ ...fl, checked_date: '2026-12-29' });
await F.fishRulesReady; F.setFishRules({ ...fl, checked_date: '2026-12-29' });
for (const s of Object.values(rules.states)) { s.checked = '2026-12-29'; for (const r of Object.values(s.species)) r.checked = '2026-12-29'; }
const p = (lon, lat, region = 'PAN') => ({ region, lon, lat });
const DESTIN = { lon: -86.51, lat: 30.38 }, ORANGE = { lon: -87.56, lat: 30.27 };
const from = (x) => S.setLanding(() => x);
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// ---- nothing loads, and nothing changes, in Florida ----
const before = asked;
ok(!text(F.rulesBlock('red_snapper', p(-86.6, 30.2))).match(/Alabama|Mississippi|Louisiana|Texas/) && asked === before, 'off Destin: no other state on the card, and their files are not asked for');
ok(!text(F.rulesBlock('red_snapper', p(-87.45, 30.2))).includes('Alabama') && asked === before, 'just east of the line: still only Florida');
eq(S.gulf('red_snapper', p(-81.3, 30.3, 'NE')), null, 'Mayport is not another state');
// ---- before the files arrive ----
const gs = p(-87.7, 30.15), deep = p(-87.8, 29.6), bay = p(-88.0, 30.45);
eq(F.keepAt('sheepshead', bay, true), 'check', 'files not here yet: never open');
ok(/Florida's rules do not apply here/.test(text(F.rulesBlock('sheepshead', bay))) && /Alabama Marine Resources/.test(F.rulesBlock('sheepshead', bay)), 'files not here yet: the card says to check with Alabama');
S.setStates(rules, waters);

// ---- where ----
for (const [w, lon, lat, st, fish, water] of [
  ['Mobile Bay', -88, 30.45, 'AL', 'red_drum', 'state'], ['5 miles off Gulf Shores, red snapper', -87.7, 30.15, 'AL', 'red_snapper', 'state'], ['the same spot, king mackerel', -87.7, 30.15, 'AL', 'king_mackerel', 'federal'],
  ['12 miles off Gulf Shores', -87.7, 30.02, 'AL', 'red_snapper', 'federal'], ['Mississippi Sound', -88.9, 30.33, 'MS', 'spotted_seatrout', 'state'], ['off Horn Island', -88.7, 30.13, 'MS', 'cobia', 'federal'],
  ['Chandeleur Sound', -88.95, 29.9, 'LA', 'red_drum', 'state'], ['6 miles off Grand Isle, snapper', -90, 29.12, 'LA', 'red_snapper', 'state'], ['7 miles off Galveston, king mackerel', -94.7, 29.2, 'TX', 'king_mackerel', 'state'],
  ['Galveston, 15 miles out', -94.6, 29, 'TX', 'red_snapper', 'federal'], ['far out off Alabama, near the Florida line', -87.53, 29.5, 'AL', 'red_snapper', 'federal']]) {
  const g = S.gulf(fish, p(lon, lat));
  ok(g.st === st && g.water === water, `${w}: ${st}, ${water} water (${g.st}, ${g.water})`);
}
// ---- red snapper, December 29 ----
from(null);
eq(F.keepAt('red_snapper', deep, false), 'closed', 'off Alabama, going home to Alabama: red snapper closed');
from(DESTIN);
eq(F.keepAt('red_snapper', deep, false), 'check', 'off Alabama, home to Destin: Florida is open, but read about passing Alabama first');
eq(F.keepAt('red_snapper', gs, false), 'closed', 'in Alabama state water, home to Destin: closed');
let t = text(F.rulesFold('red_snapper', deep));
ok(/Off Alabama, landing in Florida|Rules off Alabama, landing in Florida/.test(t) && /may not have one on board in its state water, not even passing through/.test(t) && /Florida saltwater license/.test(t), 'that card warns about Alabama water and names the Florida license');
eq(F.keepAt('red_snapper', deep, false, '2027-01-06'), 'unset', 'January 6: Florida has announced nothing yet');
from(null);
eq(F.keepAt('red_snapper', p(-88.7, 30.2), false), 'closed', 'Mississippi: closed'); eq(F.keepAt('red_snapper', p(-90, 28.6), false), 'closed', 'Louisiana: closed');
eq(F.keepAt('red_snapper', p(-94.7, 29.2), true), 'open', 'Texas state water: open'); eq(F.keepAt('red_snapper', p(-94.6, 29), false), 'closed', 'Texas federal water: closed');
// ---- faults the second reader found ----
from(ORANGE);
eq(F.keepAt('red_snapper', p(-87.3, 30.0), false), 'closed', 'caught off Pensacola, landing in Orange Beach: closed, because Alabama is'); t = text(F.rulesBlock('red_snapper', p(-87.3, 30.0)));
ok(/Rules in Florida, landing in Alabama/.test(t) && /Alabama, where you land/.test(t), 'and the card shows both states');
from(DESTIN); const deepMS = p(-88.7, 29.6); t = text(F.rulesBlock('red_snapper', deepMS));
ok(/in Mississippi state water/.test(t) && /Alabama.s red snapper season is closed|Alabama&#39;s red snapper season is closed/.test(t) && /State Reef Fish Angler/.test(t), 'off Mississippi, home to Destin: both states on the way are named, and Florida\'s reef fish sign-up');
from(null);
for (const [lon, lat, st, near] of [[-87.46, 30.40, 'AL', 'FL'], [-87.42, 30.40, 'FL', 'AL']]) { const g = S.gulf('red_drum', p(lon, lat)); ok(g?.st === st && g.near === near, `Perdido Bay ${lon}, ${lat}: ${st}, and ${near} counts too (${g?.st}, ${g?.near})`); }
eq(S.gulf('red_drum', p(-87.27, 30.38)), null, 'Pensacola Bay is only Florida');
eq(S.gulf('cobia', p(-88.7, 29.93)).st, 'MS', 'cobia off the Chandeleurs at 88.7 W is off Mississippi (50 CFR 622.2)');
eq(F.keepAt('shortfin_mako', p(-88.9, 30.33), true), 'check', 'Mississippi mako: never open'); eq(F.keepAt('great_hammerhead', p(-88.9, 30.33), true), 'check', 'nor great hammerhead');
ok(/no more than one day.{1,6}s bag/.test(text(F.rulesBlock('southern_flounder', p(-94.8, 29.5)))), 'Texas flounder: one day\'s bag');
// ---- Alabama's other fish ----
eq(F.keepAt('sheepshead', bay, true), 'open', 'Alabama sheepshead: open'); eq(F.keepAt('southern_flounder', bay, true, '2026-11-15'), 'closed', 'Alabama flounder: closed in November');
eq(F.keepAt('southern_flounder', bay, true, '2027-11-30'), 'closed', 'and on November 30 next year'); 
eq(F.keepAt('red_drum', deep, false), 'closed', 'red drum in federal water: closed'); eq(F.keepAt('red_drum', p(-87.7, 30.15), false), 'closed', 'red drum 5 miles off Gulf Shores is federal water too');
eq(F.keepAt('greater_amberjack', gs, true), 'closed', 'amberjack in Alabama water follows NOAA: closed'); eq(F.keepAt('gray_triggerfish', gs, true), 'open', 'triggerfish: open today');
eq(F.keepAt('gray_triggerfish', gs, true, '2027-01-10'), 'closed', 'triggerfish: closed January 10'); eq(F.keepAt('scamp', deep, false, '2027-01-01'), 'closed', 'scamp: closed January 1');
eq(F.keepAt('scamp', deep, false), 'open', 'scamp: open December 29');
eq(F.keepAt('wahoo', deep, false), 'check', 'a fish Alabama does not list is never called open'); ok(/not the same as no limit/.test(text(F.rulesBlock('wahoo', deep))), 'and the card says so');
eq(F.keepAt('goliath_grouper', deep, false), 'closed', 'goliath: never');
// ---- Louisiana is not re-checked every day ----
eq(F.keepAt('spotted_seatrout', p(-90, 29.2), true), 'check', 'Louisiana never says open'); eq(F.keepAt('southern_flounder', p(-90, 29.2), true, '2026-11-01'), 'closed', 'but its closed dates still count');
ok(/were copied by AI on Dec 29, 2026\. They are not re-checked/.test(text(F.rulesBlock('spotted_seatrout', p(-90, 29.2)))), 'and the card gives the date it was read');
eq(F.keepAt('southern_flounder', p(-94.8, 29.4), true, '2026-12-14'), 'closed', 'Texas flounder: closed December 14'); eq(F.keepAt('southern_flounder', p(-94.8, 29.4), true, '2026-12-15'), 'open', 'and open the 15th');
// ---- a changed page ----
rules.states.AL.species.sheepshead.changed = '2026-12-29'; rules.states.AL.species.sheepshead.now = 'Sheepshead 12" min. FL 6 per person';
t = text(F.rulesBlock('sheepshead', bay)); ok(F.keepAt('sheepshead', bay, true) === 'check' && /took our copy down/.test(t) && /6 per person/.test(t) && !/8 per person/.test(t), 'changed words: our number is gone, the page\'s new words show');
delete rules.states.AL.species.sheepshead.changed;
now = '2027-01-05T09:00:00'; eq(F.keepAt('sheepshead', bay, true), 'check', 'a week without a check: no longer says open'); now = '2026-12-29T09:00:00';
// ---- the rest of the app ----
from(DESTIN);
ok(boxRules(F.bagWords('red_snapper', deep), false, 12).rules && /don't add up Alabama/.test(boxRules(F.bagWords('red_snapper', gs), true, 12).unread), 'Fill the box: Florida limits out in federal water, says it can\'t add up in Alabama water');
from(ORANGE); ok(/Alabama/.test(boxRules(F.bagWords('red_snapper', deep), false, 12).unread), 'and not when landing in Alabama'); from(null);
eq(E.watersOf({ ...gs, shore: 5, id: 'red_drum' }).inState, false, '5 miles off Alabama is not state water for red drum'); eq(E.watersOf({ ...gs, shore: 5, id: 'gag' }).inState, true, 'and is for gag');
eq(E.watersOf({ region: 'PAN', lon: -86.5, lat: 30.3, shore: 5, id: 'red_drum' }).inState, true, 'Florida keeps its 9 miles');
ok(/Alabama Marine Resources/.test(C.keepOnDate('red_snapper', deep, false, '2026-12-30').text) && !/FWC/.test(C.keepOnDate('red_snapper', deep, false, '2026-12-30').text), 'the day plan names Alabama, not FWC');
// ---- every fish, every state: the card builds, names its source, and tells people to confirm ----
for (const [st, w] of [['AL', bay], ['MS', p(-88.9, 30.33)], ['LA', p(-90, 29.2)], ['TX', p(-94.8, 29.5)]]) {
  let k = 0;
  for (const id of Object.keys(fl.species)) { const h = F.rulesBlock(id, w); assert.ok(h.includes('Always confirm with') && !/undefined|null|NaN/.test(text(h)), `${st} ${id}`); k++; }
  const sp = rules.states[st].species; for (const [id, r] of Object.entries(sp)) assert.ok(r.url?.startsWith('https://') && (r.size || r.bag) && fl.species[id], `${st} ${id} has a source and a rule`);
  ok(k === Object.keys(fl.species).length, `${st}: all ${k} cards build and say who to confirm with; ${Object.keys(sp).length} fish have a state rule with a link`);
}
assert.deepEqual([...S.REEF].sort(), [...rules.reef].sort()); ok(true, 'the reef fish list is the same in the app and the daily job');
console.log(`\nALL ${n} CHECKS PASSED`);

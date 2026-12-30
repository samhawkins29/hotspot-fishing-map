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
const { boxRules, crewBox, readStateLine } = await import('../js/box-limits.js');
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
// Fill the box: every state that counts, the smaller number wins, words we don't know leave the fish out
const box = (ids, w, inState, crew) => crewBox(ids.map((id) => ({ id, ...boxRules(F.bagWords(id, w), inState, 12) })), crew);
const one = (id, w, inState, crew = 3) => box([id], w, inState, crew).fish[0];
const AL = rules.states.AL.species, num = (t) => Number(t.match(/\d+/)[0]);
from(null);
eq(one('sheepshead', bay, true).max, 3 * num(AL.sheepshead.bag), 'Fill the box: 3 people, Alabama sheepshead');
eq(one('cobia', bay, true, 4).max, 2, 'cobia: the boat limit holds for 4 people');
eq(box(['gag', 'red_grouper', 'scamp'], gs, true, 1).total, 4, 'Alabama grouper: 4 a person together'); eq(box(['white_grunt', 'red_porgy'], bay, true, 1).total, 20, 'Alabama grunts and porgies share 20');
eq(box(['southern_flounder', 'gulf_flounder'], bay, true, 1).total, num(AL.southern_flounder.bag), 'both flounders share one limit');
eq(one('red_snapper', p(-93.6, 29.0), false, 1).max, 2, 'red snapper off western Louisiana in federal water: NOAA\'s 2, not the state\'s 4');
ok(/no federal limit/.test(one('sheepshead', deep, false).unread), 'no federal limit written down: left out, not guessed');
ok(/gives no limit/.test(one('wahoo', deep, false).unread), 'a fish Alabama does not list is left out'); ok(one('striped_mullet', p(-90, 29.2), true).unread, 'pounds are not fish');
{ const both = one('spotted_seatrout', p(-87.46, 30.40), true, 1); ok(both.max === Math.min(num(AL.spotted_seatrout.bag), one('spotted_seatrout', p(-87.2, 30.38), true, 1).max), 'on the Perdido Bay line the smaller of Alabama\'s and Florida\'s counts'); }
AL.sheepshead.changed = '2026-12-29'; ok(/changed its page/.test(one('sheepshead', bay, true).unread), 'a changed page is not added up'); delete AL.sheepshead.changed;
now = '2027-01-05T09:00:00'; ok(one('sheepshead', bay, true).unread, 'nor a copy a week old'); now = '2026-12-29T09:00:00';
for (const odd of ['5 per person except Sundays', '5 per person, counted in 9 mystery fish together', 'None may be kept', '5']) eq(readStateLine(odd), null, `"${odd}" is not read`);
{ // which lines are left out today: sharks, tarpon tags, bluefin, seasons by gear, and fish nobody may keep
  const left = Object.entries(rules.states).flatMap(([st, b]) => Object.entries(b.species).filter(([, r]) => r.bag && !readStateLine(r.bag)).map(([id]) => id));
  const SIDE = /shark|bonnethead|hammerhead|mako|tarpon|bluefin|goliath|striped_mullet|swordfish/; eq(left.filter((id) => !SIDE.test(id)).join(), '', 'every other fish\'s bag limit can be added up');
  eq(Object.entries(rules.federal).filter(([, r]) => !readStateLine(r.bag)).map(([id]) => id).join(), 'goliath_grouper,red_drum', 'and NOAA\'s, but for the two nobody may keep');
}
{ const Y = await import('../js/yourbox.js'), show = (id, w, shore) => { const spot = { ...w, shore }; return text(Y.boxHTML(Y.yourBox([{ id, spot, keep: C.keepOnDate(id, spot, true, '2026-12-29') }], 3, '2026-12-29'), { name: (x) => x, open: true })); };
  from(null); let h = show('gray_triggerfish', gs, 5); ok(/up to 3 fish/.test(h) && !/FWC|State Reef Fish Angler/.test(h) && /Alabama Marine Resources/.test(h), 'Your box in Alabama water: its number, who to ask, and no Florida sign-up');
  h = show('sheepshead', p(-90, 29.2), 1); ok(/Not counted/.test(h) && /Louisiana/.test(h), 'and Louisiana fish are not counted');
  from(DESTIN); ok(/State Reef Fish Angler/.test(show('vermilion_snapper', deep, 40)), 'home to Destin: Florida\'s sign-up shows'); }
// ---- more than one stop: a fish on board has to be legal at every stop (found by a second reader, Dec 29) ----
{ const Y = await import('../js/yourbox.js'), PCOLA = { lon: -87.21, lat: 30.33 }, GALV = { lon: -94.72, lat: 29.34 };
  const trip = (land, date, ...stops) => { from(land); const f = stops.map(([id, lon, lat, shore]) => { const spot = { ...p(lon, lat), shore }, w = E.watersOf({ id, ...spot });
    return { id, spot, keep: C.keepOnDate(id, { ...spot, region: w.region }, w.inState, date, E.STATE_WATERS_ONLY.has(id)) }; }); return Y.yourBox(f, 3, date); };
  const D = '2026-12-29', J = '2027-01-10';
  for (const [name, want, ...t] of [
    ['red snapper off Pensacola, then trout in Mobile Bay', 9, PCOLA, D, ['red_snapper', -87.3, 30.0, 22], ['spotted_seatrout', -88.0, 30.45, 0.5]],
    ['red snapper, then triggerfish in Alabama water', 3, PCOLA, D, ['red_snapper', -87.3, 30.0, 22], ['gray_triggerfish', -87.7, 30.15, 5]],
    ['red snapper, then gray snapper in Mobile Bay', 15, PCOLA, D, ['red_snapper', -87.3, 30.0, 22], ['gray_snapper', -88.0, 30.45, 0.5]],
    ['red snapper, then kingfish where Alabama\'s water still counts for snapper', 9, DESTIN, D, ['red_snapper', -87.3, 30.0, 22], ['king_mackerel', -87.7, 30.15, 5]],
    ['black grouper in January, then kingfish in federal water', 9, PCOLA, J, ['black_grouper', -87.2, 30.28, 3], ['king_mackerel', -87.3, 30.0, 22]],
    ['yellowfin grouper in January, then vermilion in federal water', 30, DESTIN, J, ['yellowfin_grouper', -86.6, 30.3, 5], ['vermilion_snapper', -86.6, 30.0, 24]],
    ['Texas red snapper, then kingfish in federal water', 9, GALV, D, ['red_snapper', -94.7, 29.2, 6], ['king_mackerel', -94.6, 29.0, 18]],
    ['redfish in Pensacola Bay, then kingfish in federal water', 9, PCOLA, D, ['red_drum', -87.27, 30.38, 0.5], ['king_mackerel', -87.3, 30.0, 22]],
    ['trout in Mississippi, sheepshead in Mobile Bay', 42, null, D, ['spotted_seatrout', -88.9, 30.33, 0.5], ['sheepshead', -88.0, 30.45, 0.5]],
    ['cobia in Mississippi, sheepshead in Mobile Bay', 26, null, D, ['cobia', -88.9, 30.33, 0.5], ['sheepshead', -88.0, 30.45, 0.5]],
    ['pompano off Pensacola, trout in Mobile Bay', 18, PCOLA, D, ['florida_pompano', -87.2, 30.28, 3], ['spotted_seatrout', -88.0, 30.45, 0.5]],
    ['gray snapper in Mobile Bay, mutton and yellowtail in Pensacola Bay', 30, null, D, ['gray_snapper', -88.0, 30.45, 0.5], ['mutton_snapper', -87.27, 30.38, 0.5], ['yellowtail_snapper', -87.27, 30.38, 0.5]],
  ]) { const b = trip(...t); ok(b.total <= want, `${name}: ${b.total}, the law allows ${want}`); ok(b.total > 0 || /snapper|cobia/.test(name), `${name}: and something is counted`); }
  const b = trip(PCOLA, D, ['red_snapper', -87.3, 30.0, 22], ['spotted_seatrout', -88.0, 30.45, 0.5]); ok(/You may not have one on board in Alabama state water/.test(Y.boxLine(b.rows[0], 3)), 'and the stop card says why');
  eq(trip(DESTIN, D, ['red_snapper', -86.6, 30.0, 24], ['vermilion_snapper', -86.7, 30.0, 24]).total, 36, 'two stops off Destin still add up as before'); from(ORANGE); }
from(DESTIN); ok(one('red_snapper', deep, false).max > 0, 'home to Destin from federal water: Florida\'s and NOAA\'s limits');
from(ORANGE); eq(one('red_snapper', deep, false, 2).max, 2 * num(AL.red_snapper.bag), 'and home to Alabama, Alabama\'s');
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

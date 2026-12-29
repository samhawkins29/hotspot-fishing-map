// node dev/season-dates-check.mjs : open or closed on any day, and the right FWC region for a point (js/fishrules.js, data/fish-rules.json)
// The daily job can run hours late and a tablet offshore can't fetch it, so the app has to turn a season over by itself.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const RealDate = Date;
let now = null;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : now ? [now] : [])); } static now() { return now ? +new RealDate(now) : RealDate.now(); } };
globalThis.fetch = async () => ({ ok: false });
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const F = await import('../js/fishrules.js'), C = await import('../js/closed-seasons.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); console.log('ok   ' + m); n++; };
const real = json('fish-rules.json');

// ---- turning over, on rules written here so a new season doesn't break the check ----
const place = (coasts, st, ahead = [], more = {}) => ({ coasts, label: '', size: ['x'], bag: ['1'], season: ['x'], status_state: st, status_federal: st, ahead, ...more });
const both = (from, s) => ({ from, state: s, federal: s });
F.setFishRules({ checked_date: '2026-12-31', region_coast: real.region_coast, species: {
  shuts: { places: [place(['atlantic'], 'open', [both('2027-01-01', 'closed'), both('2027-05-01', 'open')])] },
  fedshuts: { places: [place(['gulf'], 'open', [{ from: '2027-01-01', federal: 'closed' }])] },
  yearly: { places: [place(['gulf'], 'open', [both('2027-01-05', 'unset')])] },
  terms: { places: [place(['atlantic'], 'open', [], { terms: { text: 'Declared trips only.', url: 'https://myfwc.com/' } })] },
  declare: { places: [place(['atlantic'], 'open', [both('2027-01-01', 'closed'), both('2027-06-01', 'open')], { terms: { text: 'Long.', short: 'Only if you declare.', url: 'https://myfwc.com/', links: [{ label: 'Declare', url: 'https://a.test/' }, { label: 'Permit', url: 'https://b.test/' }] } })] },
  always: { places: [place(['atlantic', 'gulf'], 'open')] },
  regions: { regional: true, places: [{ ...place(['atlantic'], 'closed'), label: 'Indian River Lagoon Region' }, { ...place(['atlantic'], 'open'), label: 'Northeast Region' }] },
} });
const at = (d) => { now = `${d}T09:00:00`; };
at('2026-12-31');
ok(F.keepAt('shuts', 'NE', false) === 'open' && /Closes Jan 1, 2027/.test(F.rulesBlock('shuts', 'NE')), 'December 31: open, and the card says it closes January 1');
ok(F.keepAt('shuts', 'NE', false, '2027-02-10') === 'closed' && F.keepAt('shuts', 'NE', false, '2027-05-01') === 'open', 'planning ahead: closed February 10, open May 1');
at('2027-01-01');
ok(F.keepAt('shuts', 'NE', false) === 'closed' && F.closedNow('shuts', 'NE') === true && F.rulesStatus('shuts', 'NE') === 'closed' && /Closed now/.test(F.rulesFold('shuts', 'NE')), 'January 1 with yesterday\'s rules file: closed everywhere it shows');
ok(F.keepAt('fedshuts', 'PAN', true) === 'open' && F.keepAt('fedshuts', 'PAN', false) === 'closed' && F.rulesStatus('fedshuts', 'PAN') === 'mixed', 'a federal-only closure starts in federal water only');
at('2027-01-08');
ok(F.keepAt('shuts', 'NE', false) === 'closed' && F.keepAt('always', 'NE', false) === null && !/Open now/.test(F.rulesBlock('always', 'NE')), 'a week with no signal: closed stays closed, and nothing is called open');
at('2026-12-31');
ok(F.keepAt('yearly', 'PAN', false, '2027-06-10') === 'unset' && C.keepOnDate('yearly', 'PAN', false, '2027-06-10').state === 'check' && /No open season has been announced/.test(C.keepOnDate('yearly', 'PAN', false, '2027-06-10').text), 'a season set each year: next June is "not announced", never open');
F.fishRulesData().checked_date = '2027-01-04'; at('2027-01-05');
ok(F.keepAt('yearly', 'PAN', false) === 'closed', 'the day after the last announced day it is closed');
F.fishRulesData().checked_date = '2026-12-31'; at('2026-12-31');
ok(F.keepAt('terms', 'NE', true) === 'check' && !/Open now/.test(F.rulesFold('terms', 'NE')) && /Declared trips only/.test(F.rulesBlock('terms', 'NE')), 'open only with a permit or a declared trip: never plain "Open now", in state waters too');

const dec = C.keepOnDate('declare', 'NE', false, '2026-12-31');
ok(dec.state === 'check' && dec.terms.links[0].url === 'https://a.test/' && /through Dec 31, 2026\), but only if you declare/.test(dec.text), 'open if you declare: says so, until when, with the link');
ok(!C.keepOnDate('declare', 'NE', false, '2027-01-02').terms && F.termsFor('declare', 'NE', '2027-01-02') === null, 'closed on the day: no link to declare a trip that can\'t keep one');
ok(/fr-first/.test(F.rulesFold('declare', 'NE')) && !/fr-first/.test(F.rulesFold('terms', 'NE')) && !/fr-first/.test(F.rulesFold('always', 'NE')), 'the fish card keeps the link in view, only for a fish that needs it');
ok(C.opensAfter('declare', 'NE', false, '2027-01-02') === 'Jun 1, 2027' && C.opensAfter('yearly', 'PAN', false, '2027-01-08') === '', 'a closed fish says when it opens, or nothing when no date is published');

// ---- FWC regions ----
const irl = { region: 'ECF', lon: -80.6, lat: 28.2 }, ponce = { region: 'ECF', lon: -80.95, lat: 29.1 };
ok(F.keepAt('regions', irl, true) === 'closed' && F.keepAt('regions', ponce, true) === 'open', 'a point gets its own FWC region: closed at Melbourne, open north of New Smyrna Beach');
ok(F.keepAt('regions', 'ECF', true) === 'check' && F.rulesStatus('regions', 'ECF') === 'varies' && F.closedNow('regions', 'ECF') === false, 'no point and the regions differ: "depends on the area", never open');
const R = (region, lon, lat) => F.fwcRegion(region, lon, lat);
ok(R('NE', -81.4, 30.4) === 'Northeast Region' && R('SE', -80.15, 27.1) === 'Indian River Lagoon Region' && R('SE', -80.03, 26.8) === 'Southeast Region' && R('KEYS', -81.8, 24.5) === 'Southwest Region', 'Mayport, Stuart, Palm Beach and Key West are in the right FWC regions');
ok(R('BIGBEND', -85.0, 29.7) === 'Panhandle Region' && R('BIGBEND', -83.1, 29.1) === 'Big Bend Region' && R('SW', -82.7, 27.75) === 'Tampa Bay Region' && R('SW', -82.6, 27.35) === 'Sarasota Bay Region' && R('SW', -82.2, 26.7) === 'Charlotte Harbor Region' && R('SW', -81.8, 26.0) === 'Southwest Region', 'Apalachicola, Cedar Key, Tampa Bay, Sarasota, Boca Grande and Naples too');

// ---- the real file ----
F.setFishRules(real);
at(real.checked_date);
const all = Object.values(real.species).flatMap((r) => [...r.places, ...Object.values(r.federal || {}).flat()]);
ok(all.every((p) => Array.isArray(p.ahead) && p.ahead.every((a, i, l) => a.from > real.checked_date && (!i || a.from > l[i - 1].from))), 'every rule carries its dates ahead, in order');
ok(real.species.red_drum.places.some((p) => p.label === 'Indian River Lagoon Region' && p.status_state === 'closed'), 'redfish in the Indian River Lagoon region is in the file as catch and release');
ok(!F.keepAt('goliath_grouper', 'NE', true, '2027-04-01').includes('open') && F.keepAt('goliath_grouper', 'NE', false, '2027-04-01') === 'closed', 'goliath is never plain "open": permit and tag in state waters, closed in federal');
ok(F.keepAt('red_snapper', 'NE', true) !== 'open', 'Atlantic red snapper is never plain "open"');
ok(real.species.red_snapper.places.some((p) => p.terms?.links?.[0].url === 'https://app.myfwc.com/crossdoi/EFP/') && F.termsFor('red_snapper', 'PAN') === null, 'it links to where FWC takes the declaration, on the Atlantic side only');
if (real.checked_date < '2027-01-01') {
  const jan = (id, r, s = false) => F.keepAt(id, r, s, '2027-01-01');
  ok(['red_grouper', 'black_grouper', 'scamp', 'red_hind', 'rock_hind', 'graysby', 'yellowfin_grouper', 'gag'].every((id) => jan(id, 'NE') === 'closed'), 'Atlantic shallow-water grouper: closed January 1');
  ok(F.keepAt('red_snapper', 'PAN', false, '2027-01-02') !== 'closed' && F.keepAt('red_snapper', 'PAN', false, '2027-01-10') === 'unset', 'Gulf red snapper: the last announced days are January 1 to 4');
  ok(F.keepAt('red_grouper', 'NE', false, '2027-04-30') === 'closed' && F.keepAt('red_grouper', 'NE', false, '2027-05-02') === 'open', 'Atlantic red grouper opens May 1 in Florida; the May 31 date on NOAA\'s table is for the Carolinas');
  ok(jan('scamp', 'PAN') === 'closed' && jan('gray_triggerfish', 'PAN') === 'closed' && jan('black_grouper', 'SW') === 'closed', 'Gulf scamp, triggerfish and black grouper offshore: closed January 1');
}
console.log(`${n} season date checks passed`);

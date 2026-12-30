// "Your box" in Plan my trip: the most fish a crew may keep on one day, added up from FWC's own words in data/fish-rules.json.
// Pure functions, no DOM. No limit is written here. docs/DAY-PLAN.md, "Fill the box".
//
// Reading words is risky, so it fails safe: every bag line has to match one of the patterns below from start to end. A line it
// doesn't know means that fish is not added up and the screen says to read the rule. In federal water, or when we can't tell,
// both the state and the federal limit count, so the smaller one wins: a boat comes home through state waters.
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const n = (v) => NUM[v] ?? Number(v);
const N = '(\\d+|one|two|three|four|five|six)';
const EACH = '(?: ?/ ?person| per (?:person|harvester|angler))(?: per day| ?/ ?day)?';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const GROUP_NAMES = { snapper: 'snapper', grouper: 'grouper and tilefish', reef: 'reef fish', gagblack: 'gag and black grouper', billfish: 'billfish' };

// "within the 10 snapper aggregate bag limit" -> { id: 'snapper', per: 10 }; "not included in ..." -> no group; undefined = words we don't know
function group(t) {
  t = t.trim().replace(/^\(|\)$/g, '').trim();
  if (!t || /^not included in the \d+[ -]snapper aggregate bag limit$/.test(t)) return [];
  const m = t.match(new RegExp(`^(?:,? ?(?:within|included in|as part of|under)) (?:the |their )?${N}[ -](?:fish )?(?:per harvester per day )?(?:state )?(snapper(?:-grouper)?|grouper(?:/tilefish)?|reef[ -]fish) aggregate(?: bag limit)?(?: for grouper and tilefish(?: in atlantic state waters)?)?$`))
    || t.match(new RegExp(`^(?:within|included in) the ${N}-fish aggregate bag limit for (grouper and tilefish)(?: in atlantic state waters)?$`));
  if (!m) return undefined;
  return [{ id: /reef/.test(m[2]) ? 'reef' : /^snapper/.test(m[2]) ? 'snapper' : 'grouper', per: n(m[1]) }];
}
const rx = (s) => new RegExp(`^${s}$`);
// each: [pattern, (match) => rule | null (words that change nothing for a private boat)]. { per } a person a day, { boat } a boat a day,
// { boat, more: true } whichever is MORE, { weight } a limit in pounds, which can't be added up as fish
const LINES = [
  // charter and headboat crews: the app plans for a private boat, and the screen says so
  [rx('(?:(?:0|zero) fish bag limit for charter captain and crew|charter captain and crew: zero|for-hire captain and crew retention prohibited|captain and crew bag limit retention prohibited|daily for-hire recreational bag limit: .*)'), () => null],
  [rx('(?:daily private recreational bag limit: )?(\\d+)(?: fish)? per person,? or (\\d+)(?: fish)? per vessel, whichever is (less|greater)'), (m) => ({ per: n(m[1]), boat: n(m[2]), more: m[3] === 'greater' })],
  [rx(`${N}(?: fish)?${EACH}[;,] (\\d+)(?: fish)?(?: per)? vessel(?: limit)?`), (m) => ({ per: n(m[1]), boat: n(m[2]) })],
  [rx(`${N}(?: fish)?${EACH}[;,]? up to (\\d+) per vessel(?: \\(private boat with hms angling permit\\))?`), (m) => ({ per: n(m[1]), boat: n(m[2]) })],
  [rx(`${N} per person not to exceed a maximum of (\\d+) per recreational \\(not for-hire\\) vessel or \\d+ per for-hire vessel\\. charter boats limited to \\d+ per vessel\\. regardless of the length of the trip, no more than the daily limit may be possessed on board a vessel`), (m) => ({ per: n(m[1]), boat: n(m[2]) })],
  [rx('1 gag or black within the 3 grouper aggregate'), () => ({ per: 1, groups: [{ id: 'gagblack', per: 1 }, { id: 'grouper', per: 3 }] })],
  [rx('vessel limit: combined (\\d+) gag/black grouper per vessel per day'), (m) => ({ groups: [{ id: 'gagblack', boat: n(m[1]) }] })],
  [rx(`${N} per vessel per day (within .*)`), (m) => { const g = group(m[2]); return g && { boat: n(m[1]), groups: g }; }],
  [rx('vessel limit: (?:no more than )?(\\d+)(?: sharks)? per vessel'), (m) => ({ boat: n(m[1]) })],
  [rx(`vessel limit: (\\d+) per trip during (${MONTHS.join('|')}) and (${MONTHS.join('|')})`), (m) => ({ boat: n(m[1]), months: [MONTHS.indexOf(m[2]) + 1, MONTHS.indexOf(m[3]) + 1] })],
  [rx(`${N} billfish per person`), (m) => ({ per: n(m[1]), groups: [{ id: 'billfish', per: n(m[1]) }] })],
  [rx('3 per person per day \\(no more than 3 per person on board, however long the trip\\)'), () => ({ per: 3 })],
  [rx('(?:no federal bag limit|unlimited)'), () => ({ none: true })],
  [rx('(?:two|2) fish or 100 (?:pounds|lbs\\.?)(?: per person)?,?(?: per day)?,?(?: ?-)? whichever is more'), () => ({ weight: true })],
  [rx('100 pounds(?: or 2)? per person(?:, whichever is greater)?'), () => ({ weight: true })],
  [rx('3 fish per person from nassau through miami-dade counties'), () => ({ per: 3 })],
  [rx('(\\d+) per person for anglers fishing from private recreational vessels and \\d+ per person on for-hire vessels'), (m) => ({ per: n(m[1]) })],
  [rx('(\\d+) per harvester \\(includes monroe county\\)'), (m) => ({ per: n(m[1]) })],
  [rx('(\\d+) per harvester per day \\(can include one over 24"\\)'), (m) => ({ per: n(m[1]) })],
  [rx('effective since dec\\. 1, 2021: (\\d+) per person/per species'), (m) => ({ per: n(m[1]) })],
  [rx('(\\d+) blueline tilefish (within .*)'), (m) => { const g = group(m[2]); return g && { per: n(m[1]), groups: g }; }],
  [rx('included in 20 reef fish aggregate|included in the 20 reef fish aggregate'), () => ({ groups: [{ id: 'reef', per: 20 }] })],
  [rx('(\\d+) under their (\\d+)-reef fish aggregate'), (m) => ({ per: n(m[1]), groups: [{ id: 'reef', per: n(m[2]) }] })],
  // the plain one last: "Up to 5 per person within the 10 snapper aggregate bag limit"
  [rx(`(?:up to )?${N}(?: fish)?${EACH}(.*)`), (m) => { const g = group(m[2]); return g && { per: n(m[1]), groups: g }; }],
];

/** One bag line -> { scope: 'state' | 'federal' | 'both', rule } with rule null when it changes nothing, or null when we can't read it. */
export function readLine(line) {
  let t = String(line).toLowerCase().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim(), scope = 'both';
  const s = t.match(/^(state and federal|state only|state|federal): (.*)$/);
  if (s) { t = s[2]; scope = s[1].startsWith('state and') ? 'both' : s[1].startsWith('state') ? 'state' : 'federal'; }
  for (const [re, make] of LINES) {
    const m = t.match(re);
    if (!m) continue;
    const rule = make(m);
    return rule === undefined ? null : { scope, rule };
  }
  return null;
}

// Alabama, Mississippi, Louisiana, Texas and NOAA's Gulf limits are in our own short words (tools/staterules_map.py), so they get their own patterns.
// The same promise: start to end, or the fish is left out.
const KIND = { snapper: 'snapper', grouper: 'grouper', 'reef fish': 'reef' };
const together = (per, kind) => ({ id: KIND[kind], per });
const STATE_LINES = [
  [/^(\d+) per person(?: per day)?$/, (m) => ({ per: +m[1] })],
  [/^(\d+) per person; (?:one|two) of them may be over \d+"$/, (m) => ({ per: +m[1] })],
  [/^(\d+) per person\. one over \d+" a year with the [a-z ]+ tag, and one more with the bonus tag$/, (m) => ({ per: +m[1] })], // the tags add to it: left out
  [/^(\d+) per person, (?:no more than|up to) (\d+) per boat(?: per trip)?$/, (m) => ({ per: +m[1], boat: +m[2] })],
  [/^(\d+) per boat$/, (m) => ({ boat: +m[1] })],
  [/^(\d+) per person, counted in (\d+) (snapper|grouper|reef fish)(?: per person)? together$/, (m) => ({ per: +m[1], groups: [together(+m[2], m[3])] })],
  [/^counted in (\d+) (reef fish) per person together$/, (m) => ({ groups: [together(+m[1], m[2])] })],
  [/^(\d+) (snapper|grouper) per person together$/, (m) => ({ groups: [together(+m[1], m[2])] })],
  [/^(?:(\d+) per person, counted in )?(\d+) per person, all (grouper) together \(no more than \d+ red and \d+ gag\)$/, (m) => ({ per: +(m[1] || m[2]), groups: [together(+m[2], m[3])] })],
  [/^(\d+) per person, all reef fish with no limit of their own together$/, (m) => ({ groups: [{ id: 'reef_rest', name: 'reef fish with no limit of their own', per: +m[1] }] })],
  [/^(\d+) per person, together with lesser amberjack$/, (m) => ({ per: +m[1] })],
  [/^no (?:state )?limit$/, () => ({ none: true })],
  [/^\d+ pounds per person$/, () => ({ weight: true })],
];
/** One of our own bag lines for a Gulf state or for federal water there -> rule, or null when we can't read it. */
export function readStateLine(line) {
  const t = String(line).toLowerCase().trim().replace(/\.$/, '');
  for (const [re, make] of STATE_LINES) { const m = t.match(re); if (m) return make(m); }
  return null;
}

/**
 * What bounds one fish at one spot. bag = bagWords() from js/fishrules.js: { places: [{ bag, federal }], hms, extra, stale, season },
 * and off Alabama to Texas also gulf: [{ bag, federal }] in our own words.
 * -> { rules: [...] } or { unread: 'why it can't be added up' }.
 */
export function boxRules(bag, inState, month) {
  if (!bag) return { unread: 'no rule on this device' };
  if (bag.unread) return { unread: bag.unread };
  if (bag.stale) return { unread: 'the rule has not been re-checked for a few days' };
  if (bag.season) return { unread: 'we could not read its season' };
  const rules = [];
  let said = false;
  for (const p of bag.places) {
    if (p.federal && inState) continue;
    for (const line of p.bag || []) {
      const r = readLine(line);
      if (!r) return { unread: 'we could not read its bag limit' };
      if (!r.rule || (r.scope === 'federal' && inState)) continue;
      if (r.rule.months && !r.rule.months.includes(month)) continue;
      said = true;
      rules.push(r.rule);
    }
  }
  for (const p of bag.gulf || []) {
    if (p.federal && inState) continue;
    const r = readStateLine(p.bag);
    if (!r) return { unread: 'we could not add up its bag limit' };
    said = true;
    rules.push(r);
  }
  if (bag.hms) {
    const r = readLine(bag.hms);
    if (!r) return { unread: 'its federal limit changes during the season' };
    said = true;
    if (r.rule) rules.push(r.rule);
  }
  if (!said) return { unread: 'no bag limit is given' };
  // one limit for several fish (all flounders, all sharks): the number is the fish's own, so it is never typed here
  for (const g of bag.shared || []) for (const r of [...rules]) if (r.per != null || r.boat != null) rules.push({ groups: [{ id: g.id, name: g.name, per: r.per, boat: r.boat, more: r.more }] });
  // outside state waters the shared federal limits count too; without them the total could come out too high
  if (!inState) {
    if (!bag.extra) return { unread: 'the federal shared limits are not on this device' };
    for (const e of bag.extra) rules.push({ per: e.each, groups: [{ id: e.id, per: e.per, name: e.name }] });
  }
  return { rules };
}

const cut = (a, b) => Math.min(a ?? Infinity, b ?? Infinity);
const own = (r, crew) => (r.more ? Math.max(r.per * crew, r.boat) : cut(r.per == null ? null : r.per * crew, r.boat));

/**
 * The most this crew may keep. fish: [{ id, rules } | { id, unread }] in the order they matter.
 * -> { fish: [{ id, max, per, boat, groups, takes, unread, weight }], groups: [{ id, name, max, per, fish }], total, uncounted }
 * max: the most of that fish alone. takes: its part of the total, after what fish before it used of a shared limit.
 * The shared limits sit one inside another, so filling them fish by fish gives the biggest box there is.
 */
export function crewBox(fish, crew) {
  const groups = new Map(), out = [];
  for (const f of fish) {
    if (f.unread) { out.push({ id: f.id, unread: f.unread }); continue; }
    let max = Infinity, per = Infinity, boat = Infinity;
    const mine = new Set();
    for (const r of f.rules) {
      if (r.per != null || r.boat != null) max = Math.min(max, own(r, crew));
      if (r.per != null && !r.more) per = Math.min(per, r.per);
      if (r.boat != null) boat = Math.min(boat, r.boat);
      for (const g of r.groups || []) {
        mine.add(g.id);
        const was = groups.get(g.id) || { id: g.id, name: g.name || GROUP_NAMES[g.id], max: Infinity, per: Infinity, fish: [] };
        was.max = Math.min(was.max, own(g, crew));
        if (g.per != null) was.per = Math.min(was.per, g.per);
        if (!was.fish.includes(f.id)) was.fish.push(f.id);
        groups.set(g.id, was);
      }
    }
    const weight = f.rules.some((r) => r.weight);
    out.push({ id: f.id, max, per: Number.isFinite(per) ? per : null, boat: Number.isFinite(boat) ? boat : null, groups: [...mine], weight });
  }
  // a shared limit counts only with every fish known to share it, so a fish's own most is bounded by it too
  for (const f of out) if (!f.unread) for (const g of f.groups) f.max = Math.min(f.max, groups.get(g).max);
  const left = new Map([...groups].map(([id, g]) => [id, g.max]));
  let total = 0;
  for (const f of out) {
    if (f.unread) continue;
    if (f.weight || !Number.isFinite(f.max)) { f.max = null; f.unread = f.weight ? 'its limit is in pounds, not fish' : 'it has no bag limit'; continue; }
    f.takes = Math.max(0, Math.min(f.max, ...f.groups.map((g) => left.get(g))));
    for (const g of f.groups) left.set(g, left.get(g) - f.takes);
    total += f.takes;
  }
  return { fish: out, groups: [...groups.values()], total, uncounted: out.filter((f) => f.unread).map((f) => f.id) };
}

/** Fish that would add at least one more to the box, best first: a third grouper adds nothing once two already share its limit. */
export function addsToBox(list, crew) {
  const keep = [];
  for (const f of list) {
    const r = crewBox([...keep, f], crew).fish.at(-1);
    if (r.takes > 0) keep.push(f);
  }
  return keep;
}

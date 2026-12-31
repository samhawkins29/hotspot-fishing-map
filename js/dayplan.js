// Day planner inside Plan my trip (js/tripprep.js): step 2 "My day" (a spot for each fish and why that spot, the order, the hours, the forecast for that date, miles against the boat's range, what to do when it's slow).
// The sums are in js/dayplan-engine.js. How it decides: docs/DAY-PLAN.md.
//
// initDayPlan({ map, hotspots, getTrip, change(), redraw(), data(), route, keepOn, limits, openGear, showOnMap })
//   getTrip() -> the trip record in js/tripprep.js; this file owns trip.day:
//     { from, place (the ramp or marina, js/inlets.js pickedPlace), leave, back, order, mins: {fish: minutes}, spots: {fish: spot}, text, leaveAt, backAt, fromName }
//     spot = { lat, lon, name, score, run, auto: true (ours) | false (yours), key, why..., line?: { nm, outLat, outLon }, was?: the spot it moved from }
//   and trip.look: how the day looked when you last said Got it (js/tripwatch.js)
//   change() saves the trip, redraw() draws the sheet again, data() -> { kb, rules, rundown }
//   boxLine(id) -> how many of this fish the crew may keep, and how big, or '' (js/yourbox.js)
//   keepOn(id, spot, date) -> { state: 'open' | 'closed' | 'check' | null, text }
//
// After the miles are worked out it fires 'dayplan' on document: { dayNm, farthestNm, points (where you leave from, then the
// stops in order), cruiseKn, date, el }, el being
// the empty #tp-longtrip box under the range line. setLongTrip(fn) lets a long-trip module add miles: fn(detail) ->
// { kind, addNm, why: [] } or null (js/boat.js check()).
import { askWest, onWest, withWest } from './west.js';
import { CLOSE } from './close-calls.js';
import { termsLinks } from './fishrules.js';
import { pickedInlet, nearestInlet, portById } from './inlets.js';
import { askAgency, noScores, stateAt } from './staterules.js';
import { loadBite, guideRegion } from './fishguide.js';
import { placeName } from './ramps.js';
import { distNM } from './ramps-engine.js';
import { formatLatLon } from './geo.js';
import { clockText } from './refresh.js';
import { initFishWater } from './fish-water.js';
import { loadBoat, saveBoat, usableNm, check, BOAT_SOURCE } from './boat.js';
import { runParams } from './fishrank-engine.js';
import { tidesBetween } from './solunar.js';
import { stationName } from './tidetable.js';
import { motorZoneNote, motorZoneNoteAt } from './motor-zones.js';
import { dayLabel, sourceLine, pickZone, BORROW_NM, OFFSHORE_NOTE } from './forecast.js';
import { depthAt } from './depth.js';
import { limits as callLimits, feet } from './forecast.js';
import { follows, daysTo, dayNumbers, numbersLine, compareTrip } from './tripwatch.js';
import { sunTimes, clock, span, roundTo, toMin, toHHMM, hoursFor, slowLines, moveAfter, trollSpeed, planDay, fitStops, cuts, weatherAt, onTheWay, dayCall } from './dayplan-engine.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (n) => String(n).replace(/\s*\(.*\)$/, '');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const nm = (v) => `${v < 10 ? Math.round(v * 10) / 10 : Math.round(v)} nm`;
const MAP_KEY = 'hotspot.tripmap.v1'; // the planned trip shows on the map
const STEP_MIN = 15;
const TAP_PX = 30; // a finger this close to a numbered stop means that stop
const DEFAULT_BACK = 15 * 60; // 3 PM, the float plan's default too
const MOVED_NM = 3;           // a newer pick this far off is worth a word
const RUNS = [5, 10, 20, 30, 50, 75]; // "How far will you run?", nautical miles one way from the inlet
const BETTER = 10;            // points: a spot past your limit has to beat the one inside it by this much to be worth a word
const GOOD = 60;              // a spot scoring this inside your limit is good enough: nothing to say
const NEAR_NM = 10;           // a run this short stays about where the near-shore boat counts are from
const INLET_FT = 30;          // about how deep it is just outside an inlet
const AHEAD = 7;              // days offered in the forecast row

const STAY = { kind: 'call', tone: 'bad', short: 'Stay in' }; // the first look at a trip already says so

let longTrip = null;
export function setLongTrip(fn) { longTrip = fn; }

const files = {};
const SAT = 'data/sat/';
onWest(() => { for (const [url, f] of Object.entries(files)) if (url.startsWith(SAT)) f.at = 0; });
async function load(url, keepMs = 20 * 60e3) {
  const c = files[url];
  if (c?.data && Date.now() - c.at < keepMs) return c.data;
  try { const r = await fetch(url); if (r.ok) files[url] = { at: Date.now(), data: url.startsWith(SAT) ? await withWest(url.slice(SAT.length), await r.json()) : await r.json() }; } catch { /* offline: keep what we have */ }
  return files[url]?.data || null;
}

const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return localIso(d); };

export function initDayPlan({ map, hotspots, getTrip, change, redraw, data, isOpen = () => false, roadHTML = () => '', homeHTML = () => '', saveHTML = () => '', route = () => null, keepOn, limits = () => ({}), buoyAt = () => null, drawLine = null, goTo = null, onStops = null, undoLine = () => {}, openDay = () => {}, boxLine = () => '', waterAge = () => '', heading = () => false, floatSent = () => false, whyNot = () => '', hide, show }) {
  let bite = null, forecast = null, outlook = null, tides = null, wind = null;
  let rows = null, legs = null, legKey = '', plan = null, busy = false, err = '', seq = 0, note = '', computed = '', planFor = '', water = null, spotsNow = {}, changes = [], sameTrip = false, firstStay = false;

  const day = () => { const t = getTrip(); t.day ||= {}; t.day.mins ||= {}; t.day.spots ||= {}; return t.day; };
  const month = () => Number(getTrip().date.split('-')[1]);
  const inlet = () => portById(day().from) || pickedInlet() || (() => { const c = map.getCenter(); return nearestInlet(c.lat, c.lng); })();
  const start = () => { const i = inlet(); return i.exit || i; };
  const name = (id) => plain(data().rules?.species.find((s) => s.id === id)?.common_name || id);
  const fish = (id) => data().rundown?.fish.find((f) => f.id === id);
  const trolled = (id) => !!hotspots()?.isTrolled(id);
  const methodOf = (id) => (trolled(id) ? 'troll' : { reef_bottom: 'bottom', inshore: 'inshore' }[hotspots()?.groupOf(id)] || null);
  const regionOf = (s) => s?.region || getTrip().region;

  // ---- where the boat leaves from ----
  const place = () => (day().place?.inlet === inlet().id ? day().place : null);
  const fromName = () => place()?.name || plain(inlet().name);
  /** Dock to where the trip starts: by water from the ramp or marina (js/leaving.js), else only a long channel or reef gap. */
  function dockNm() {
    const i = inlet();
    return place()?.nm ?? (i.exit ? distNM(i.lat, i.lon, i.exit.lat, i.exit.lon) : 0);
  }

  // ---- working it out ----
  /** How far you said you'll run, one way from the inlet, or null for any distance. */
  const runPick = () => (RUNS.includes(day().run) ? day().run : null);
  const boatLimit = () => { const u = usableNm(); return u == null ? null : Math.max(0, u / 2 - dockNm()); };
  /** The farthest a spot may be from the inlet: your boat's range or the run you picked, whichever is shorter. */
  const limitNm = () => { const all = [boatLimit(), runPick()].filter((v) => v != null); return all.length ? Math.min(...all) : null; };
  const pickLimits = () => runPick() != null && limitNm() === runPick();
  const spotKey = () => [inlet().id, month(), Math.round(limitNm() ?? -1)].join('|');
  const placeOf = (s) => placeName(s, inlet());
  const stops = () => getTrip().fish.map((id) => ({ id, s: day().spots[id] })).filter((x) => x.s);

  async function loadWeather(from = inlet()) {
    askWest(from.lon);
    [forecast, outlook, tides, wind] = await Promise.all(['forecast', 'outlook', 'tides', 'wind'].map((f) => load(`data/sat/${f}_latest.json`)));
  }
  async function compute() {
    const my = ++seq, t = getTrip(), what = `${inlet().id}|${t.fish.join(',')}`;
    // another inlet or other fish: never leave the old day on the screen while the new one is worked out
    if (plan && planFor !== what) { plan = null; busy = true; redraw(); }
    planFor = what;
    const [bt, best, waters] = await Promise.all([loadBite(), load('data/fish-best-water.json', Infinity), load('data/fish-waters.json', Infinity), loadWeather()]);
    bite = bt;
    water ||= best && data().rules ? initFishWater({ facts: best, rules: data().rules, waters }) : null;
    if (my !== seq) return;
    if (!t.fish.length) { rows = plan = null; busy = false; redraw(); return; }
    const hs = hotspots();
    if (!hs) { busy = true; redraw(); setTimeout(() => { if (my === seq) compute(); }, 1000); return; }
    busy = true; err = ''; redraw();
    try {
      const key = spotKey(), all = `${key}|${t.fish.join(',')}`;
      const got = noScores(inlet()) ? [] : await hs.daySpots(start(), t.fish, month(), limitNm(), true); // no scores there: the spots are yours to pick
      if (my !== seq) return;
      rows = new Map(got.map((r) => [r.id, r]));
      computed = all;
      const d = day();
      for (const id of Object.keys(d.spots)) if (!t.fish.includes(id)) delete d.spots[id];
      for (const id of t.fish) {
        const s = d.spots[id], r = rows.get(id);
        // our own pick follows the inlet, month and range; a spot you chose stays put
        if (!s || (s.auto && s.key !== key)) {
          if (s) delete t.look; // another month, inlet or range: nothing to compare with
          if (r?.spots.length) d.spots[id] = fromRow(id, 0, true); else delete d.spots[id];
        } else await freshen(my, d, id, s, r);
        if (my !== seq) return;
      }
      spotsNow = {};
      const last = t.look?.key === lookKey() ? t.look.spots : null;
      for (const id of t.fish) if (d.spots[id]) spotsNow[id] = await reading(id, last?.[id] || d.spots[id]);
      if (my !== seq) return;
      await measure(my);
    } catch (e) {
      if (my !== seq) return;
      console.warn('day planner', e);
      err = 'The spots could not be worked out. Close this and try again in a moment.';
    }
    if (my !== seq) return;
    busy = false;
    settle();
  }
  /** The newest water at one place: { lat, lon, region, shore, sst, score }. score 0: nothing points to this fish there now. */
  async function reading(id, { lat, lon, region, shore }) {
    const west = noScores(inlet()), got = await hotspots().scoreAt(lon, lat, [id], month()).catch(() => null); // Florida's scores stop at the line
    return { lat, lon, region: region || got?.region, shore: shore ?? null, sst: got?.env?.sstF ?? null, score: (!west && got?.scores.find((x) => x.id === id)?.score) || 0 };
  }
  /** Our own spots follow the newest water: in the last days before the trip, not while a Go To runs, and only with water readings on hand. */
  const following = () => follows(getTrip().date) && !heading() && !!waterAge();
  /** A spot already in the day, scored again. Ours moves when somewhere else now beats it by more than "about equal"; yours never does. */
  async function freshen(my, d, id, s, r) {
    if (s.line) return;
    const here = r?.spots.find((o) => distNM(o.lat, o.lon, s.lat, s.lon) < 0.5), at = here ? null : await reading(id, s), score = here?.score ?? at.score, best = r?.spots[0];
    if (my !== seq) return; // you changed something meanwhile
    // the first look at a trip only takes the picture: a move has to be told
    const told = getTrip().look?.key === lookKey() && (here || at.sst != null);
    const next = { ...s, score: score || null, top: r?.top || s.top };
    if (told && s.auto && best && best.score - score > CLOSE && distNM(best.lat, best.lon, s.lat, s.lon) >= MOVED_NM && following()) {
      const { was, ...old } = next;
      // from where it stood when you last looked, not from a stop on the way
      d.spots[id] = { ...fromRow(id, 0, true), was: was && distNM(was.lat, was.lon, best.lat, best.lon) < MOVED_NM ? undefined : was || old };
    } else d.spots[id] = next;
  }
  /** What makes it the same trip to compare: change any of it yourself and there is nothing to compare with. What the app changes doesn't count (keepLook). */
  function lookKey(t = getTrip()) {
    const d = t.day || {}, own = t.fish.map((id) => d.spots?.[id]).filter((s) => s && !s.auto).map((s) => [s.lat, s.lon]);
    const L = callLimits(limits());
    return JSON.stringify([t.date, d.from, d.place?.id || '', d.run || 0, [...t.fish].sort(), own, L.goSeas, L.goWind, L.line || 0]);
  }
  /** Something the app did, or you taking it back: the picture to compare with stays. */
  function keepLook(fn) {
    const t = getTrip(), same = t.look?.key === lookKey();
    fn();
    if (same) t.look = { ...t.look, key: lookKey() };
  }
  /** The day in a few numbers, for a trip from any inlet (the one being planned, or a saved one). */
  function picture(t) {
    const w = weather(t.date, t), call = dayCall(w), from = ['nws', 'model'].find((k) => w.some((x) => x.from === k)) || null;
    const n = dayNumbers(w.filter((x) => x.from === from).flatMap((x) => x.nums));
    return { key: lookKey(t), at: Date.now(), from, level: call?.level || null, seas: n.seas ? Math.max(n.seas[1], n.odd || 0) : null, wind: n.wind?.[1] ?? null };
  }
  /** Compare with the last look; the first look at a trip, or one you changed yourself, starts a new one. */
  function lookAgain() {
    const t = getTrip();
    const now = { ...picture(t), spots: spotsNow };
    const rules = () => { now.keep = Object.fromEntries(stops().map(({ id, s }) => [id, keepOn(id, { ...s, ...now.spots[id], shore: now.spots[id]?.shore ?? s.shore }, t.date).state])); };
    sameTrip = t.look?.key === now.key;
    firstStay = !sameTrip && now.level === 'stay';
    rules();
    if (sameTrip) { changes = compareTrip(t.look, now, { name }); return; }
    // a stop picked a moment ago has not been read yet
    now.spots = Object.fromEntries(stops().map(({ id, s }) => [id, spotsNow[id]?.lat === s.lat && spotsNow[id].lon === s.lon ? spotsNow[id] : { lat: s.lat, lon: s.lon, region: s.region, shore: s.shore ?? null, sst: null, score: s.score || null }]));
    rules();
    t.look = now; changes = []; sameTrip = true;
    for (const s of Object.values(day().spots)) delete s.was;
    delete t.swapped;
  }
  /** You have seen it: from here on, changes count from now. */
  async function gotIt() {
    const t = getTrip(), my = seq, got = {};
    for (const { id, s } of stops()) got[id] = await reading(id, s);
    if (my !== seq || t !== getTrip()) return;
    spotsNow = got;
    delete t.look; lookAgain(); change(); redraw();
  }
  function fromRow(id, n, auto) {
    const r = rows.get(id), s = r.spots[n];
    return { lat: s.lat, lon: s.lon, name: s.name, score: s.score, run: s.run, depth: s.depth, region: s.region, shore: s.shore, season: s.season, onReef: s.onReef, top: r.top, auto, key: spotKey() };
  }
  /** Miles by water between the inlet and every stop (a trolling line has a start and an end). */
  async function measure(my) {
    const list = stops(), nodes = [start(), ...list.flatMap(({ s }) => [{ lat: s.lat, lon: s.lon }, s.line ? { lat: s.line.outLat, lon: s.line.outLon } : null])].filter(Boolean);
    const key = JSON.stringify(nodes.map((n) => [n.lat, n.lon]));
    await Promise.all(list.map(({ s }) => motorZoneNoteAt(s.lon, s.lat))); // a stop in the Keys: may the motor run there?
    if (key === legKey || !list.length) return;
    const m = await hotspots().legs(nodes);
    if (my !== seq) return;
    let k = 1;
    const at = list.map(({ s }) => { const a = k++; return { in: a, out: s.line ? k++ : a }; });
    // no water route on the depth grid (behind a bridge, a creek): fall back to a straight line and say so
    const pair = (a, b) => m[a][b] ?? distNM(nodes[a].lat, nodes[a].lon, nodes[b].lat, nodes[b].lon);
    legs = { ids: list.map((x) => x.id), nm: (i, j) => pair(i < 0 ? 0 : at[i].out, j < 0 ? 0 : at[j].in), guess: m.some((r) => r.some((v) => v == null)) };
    legKey = key;
  }
  /** The plan from what we have: runs after every change, no waiting. */
  function settle() {
    const d = day(), t = getTrip(), list = stops();
    plan = null; sameTrip = false;
    if (list.length && legs && legs.ids.join() === list.map((x) => x.id).join()) {
      const boat = loadBoat(), i = inlet(), sun = sunTimes(t.date, i.lat, i.lon);
      // leave at sunrise unless you say so; a plan for today can't start in the past
      const nowMin = (Date.now() - sun.start) / 60e3, early = nowMin > sun.rise && nowMin < 1440 ? Math.min(1425, Math.ceil(nowMin / STEP_MIN) * STEP_MIN) : roundTo(sun.rise);
      const spec = {
        stops: list.map(({ id, s }) => ({ id, mins: d.mins[id] ?? null, hours: hoursFor(bite, id, regionOf(s), month(), sun), troll: trolled(id), speed: trollSpeed(data().kb, id, regionOf(s), month()), lineNm: s.line?.nm ?? null })),
        dist: legs.nm, dockNm: dockNm(), cruiseKn: boat.cruiseKn, leave: toMin(d.leave) ?? early, back: toMin(d.back) ?? DEFAULT_BACK,
        order: d.order ? d.order.map((id) => list.findIndex((x) => x.id === id)).filter((k) => k >= 0) : null,
      };
      plan = { ...planDay(spec), spec, sun, list, boat };
    }
    writeText();
    if (plan) lookAgain();
    change();
    redraw();
    if (plan) announce();
  }
  let extra = null;
  function announce() {
    const el = document.getElementById('tp-longtrip');
    const detail = { dayNm: plan.dayNm, farthestNm: plan.farthestNm, points: [{ lat: start().lat, lon: start().lon, name: fromName() }, ...plan.order.map((k) => ({ lat: plan.list[k].s.lat, lon: plan.list[k].s.lon, name: name(plan.list[k].id) }))], cruiseKn: plan.boat.cruiseKn, date: getTrip().date, el };
    const next = longTrip?.(detail) || null, was = JSON.stringify(extra);
    extra = next;
    if (JSON.stringify(next) !== was) { redraw(); detail.el = document.getElementById('tp-longtrip'); }
    document.dispatchEvent(new CustomEvent('dayplan', { detail }));
  }

  // ---- words ----
  const where = (s) => (s.line ? `Trolling line, ${nm(s.line.nm)} long, starting ${placeOf(s)}` : s.name ? `${s.name}, ${placeOf(s)}` : placeOf(s));
  /** When you are back, saying so when it is after midnight. */
  const homeAt = () => `${clock(plan.home)}${plan.home >= 1440 ? ' the next day' : ''}`;
  function writeText() {
    const d = day();
    if (!plan) { delete d.text; delete d.leaveAt; delete d.backAt; return; }
    const { spec, order, rows: R } = plan, date = getTrip().date;
    const L = [];
    if (R[0].from != null) L.push(`${clock(spec.leave)}: leave ${fromName()}`);
    R.forEach((r, n) => {
      const s = plan.list[r.k].s;
      L.push(`${r.from != null ? `${clock(r.from)} to ${clock(r.to)}` : `Stop ${n + 1}`}: ${name(r.id)}, ${trolled(r.id) ? 'trolling' : 'fishing'} ${s.line ? where(s).replace(/^Trolling line/, 'a line') : `${s.name ? 'at ' : ''}${where(s)}`} (${formatLatLon(s.lat, s.lon)}${s.line ? ` to ${formatLatLon(s.line.outLat, s.line.outLon)}` : ''})`);
    });
    if (plan.home != null) L.push(`${homeAt()}: back at ${fromName()}`);
    L.push(`Farthest out: about ${nm(plan.farthestNm)} by water. Times are rough, and we may move a few miles if the fish aren't biting.`);
    d.text = L.join('\n');
    d.leaveAt = `${date}T${toHHMM(spec.leave)}`;
    const back = Math.max(spec.back, plan.home ?? 0), on = new Date(`${date}T12:00`);
    on.setDate(on.getDate() + Math.floor(back / 1440));
    d.backAt = `${localIso(on)}T${toHHMM(back % 1440)}`;
    d.fromName = fromName();
    d.fish = order.map((k) => name(plan.list[k].id));
  }
  function whyHTML(id, s) {
    if (s.line) return 'You picked the trolling line on the map.';
    if (!s.auto && s.score == null) return noScores(inlet()) ? 'You picked this spot. This plan has no scores there yet.' : 'You picked this spot. It has no score: nothing we track points to this fish here this month.';
    const bits = [];
    if (s.auto) {
      // the reef under the pin can score a little under the water around it, and an older saved day may hold another pick
      if (s.top && s.top.score > s.score) bits.push(`It scores ${s.score} of 100. The best in reach scores ${s.top.score}${s.top.score - s.score <= CLOSE ? `, about equal${s.top.run - s.run >= 1 ? `, and this one saves ${nm(s.top.run - s.run)} of running each way` : ''}` : ''}.`);
      else bits.push(`It has the best score in reach: ${s.score} of 100${s.top ? '. Any spot as good is a longer run' : ''}.`);
    } else bits.push(`You picked this spot. It scores ${s.score} of 100${s.top && s.top.score > s.score ? `; the best in reach scores ${s.top.score}` : ''}.`);
    if (s.season != null) bits.push(s.season >= 0.75 ? 'Peak month here.' : s.season >= 0.4 ? 'Some around this month.' : 'Few around this month.');
    return bits.join(' ');
  }
  const factsOf = (s) => [s.depth > 0 ? `${Math.round(s.depth)} ft` : '', formatLatLon(s.lat, s.lon)].filter(Boolean).join(' · ');
  function keepHTML(id, s) {
    const k = keepOn(id, s, getTrip().date);
    return k.text ? `<p class="${k.state === 'closed' ? 'warn' : 'tp-gear'}">${esc(k.text)}${k.terms?.links ? ` ${termsLinks(k.terms)}` : ''}</p>` : '';
  }
  const srcHTML = (keys) => [...new Set(keys)].map((k) => bite?.sources[k]).filter(Boolean)
    .map((s) => `${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label)} <span class="tp-grade" title="Source grade, A best to F">${esc(s.grade)}</span>`).join(' · ');

  // folded text: the app's shared "See more" row; it stays open when the sheet is drawn again (data-tp-fold, js/tripprep.js)
  const seeMore = (key, title, body, cls = '') => `<details class="more${cls}" data-tp-fold="${esc(key)}"${isOpen(key) ? ' open' : ''}><summary>${title}</summary><div class="more-body">${body}</div></details>`;

  // ---- step 2: the spot of each stop ----
  const noteHTML = () => (note ? `<p class="dp-note" role="status">${esc(note)}</p>` : '');
  const pickBtn = (id) => `<button type="button" class="tp-btn" data-dp-map="${esc(id)}">Pick on the map</button>`;
  const mins = (v) => { const kn = loadBoat().cruiseKn; return kn ? span(Math.round((v / kn) * 60 / 5) * 5 || 5) : ''; };
  /** Is this spot the wrong water for the fish (too close in, too far out, too shallow, too deep)? */
  const wrongFor = (id, s) => { const w = water?.waterNote({ id, area: s.region, month: month(), spots: [s] }); return !!w && w.kind !== 'ok'; };
  /** Step 1: how far you want to run. */
  function runHTML() {
    const on = runPick();
    return `<label class="tp-field"><span>How far will you run?</span><select class="vw-name" data-dp-run><option value="">Any distance</option>${RUNS.map((v) =>
      `<option value="${v}"${v === on ? ' selected' : ''}>${v} nm${mins(v) ? ` (${mins(v)})` : ''}</option>`).join('')}</select></label>`;
  }
  /** A fish that isn't realistic inside the run you picked: { text, more } or null. Only from an answer for this very inlet, month and run. */
  function shortRun(id) {
    const r = pickLimits() && computed.startsWith(`${spotKey()}|`) ? rows?.get(id) : null, best = r?.spots[0];
    if (!r?.far) return null;
    const run = runPick(), where = `within ${run} nm of ${plain(inlet().name)}`, at = (v) => `${nm(v)}${mins(v) ? ` (${mins(v)})` : ''}`;
    if (!best) { // nothing at all inside it: what boats close in caught, when that is about the water you'd fish
      const i = start(), w = run <= NEAR_NM && water?.waterNote({ id, area: getTrip().region, month: month(), spots: [{ lat: i.lat, lon: i.lon, depth: INLET_FT }] });
      return { text: `${name(id)} isn't realistic ${where}. ${r.far.run - r.pastNm < 5 ? `Plan on running about ${at(r.far.run)}.` : `The nearest fair water is about ${at(r.pastNm)} out, the best about ${at(r.far.run)}.`}`,
        more: w && w.kind === 'close' ? `${w.text} ${w.more}` : '' };
    }
    const w = water?.waterNote({ id, area: best.region, month: month(), spots: r.spots }), top = Math.max(r.top.score, best.score);
    const bad = ['close', 'shallow'].includes(w?.kind);
    if (r.far.score - top < BETTER || (!bad && top >= GOOD)) return null;
    return { text: w?.kind === 'ok' ? `${cap(where)} ${w.text.charAt(0).toLowerCase()}${w.text.slice(1)} Our best-scoring water is about ${at(r.far.run)} out.` : `${name(id)} ${bad ? 'isn\'t realistic' : 'is a long shot'} ${where}. Better water is about ${at(r.far.run)} out.`,
      more: [w?.kind === 'ok' ? '' : w?.text, w?.more, `Best score ${where}: ${Math.round(top)} of 100. Farther out: ${r.far.score}.`].filter(Boolean).join(' ') };
  }
  /** Step 1: what your run rules out, one line a fish, the reason under See more. */
  function shortRunHTML(fits) {
    const out = getTrip().fish.map((id) => ({ id, s: shortRun(id) })).filter((x) => x.s);
    const chips = fits.length && pickLimits() ? `<p>Better within ${runPick()} nm:</p><div class="rp-fishes">${fits.join('')}</div>` : '';
    if (!out.length) return getTrip().fish.length || !chips ? '' : `<div class="tp-left">${chips}</div>`;
    const more = out.filter((x) => x.s.more).map((x) => `<p>${out.length > 1 ? `<b>${esc(name(x.id))}:</b> ` : ''}${esc(x.s.more)}</p>`).join('');
    return `<div class="tp-left" role="status">${out.map((x) => `<p><b>${esc(x.s.text)}</b></p>`).join('')}
      ${chips}
      ${more ? seeMore('run', 'See more', more) : ''}</div>`;
  }
  /** A fish with no good spot in reach: why, and a way to pick one yourself. */
  function noSpotHTML(id) {
    if (noScores(inlet())) return `<section class="tp-fish"><h3>${esc(name(id))}</h3><p>Pick a spot on the map: a reef, a rig or a place you know. This plan has no scores there yet to pick one for you.</p><div class="tp-actions">${pickBtn(id)}</div></section>`;
    const r = rows.get(id), port = plain(inlet().name), short = shortRun(id);
    const why = short ? esc(short.text) : r?.pastNm != null ? `The nearest good spot is about ${nm(r.pastNm)} out, too far for your boat's range from ${esc(port)}.` : esc(whyNot(id) || `No good spot in reach of ${port} this month.`);
    return `<section class="tp-fish"><h3>${esc(name(id))}</h3><p>${why} Try another fish, or pick a spot yourself.</p><div class="tp-actions">${pickBtn(id)}</div></section>`;
  }
  const newerSpot = (id, s) => {
    const best = rows?.get(id)?.spots[0];
    return s.auto && best && distNM(best.lat, best.lon, s.lat, s.lon) >= MOVED_NM ? best : null;
  };
  /** Folded under a stop: why this spot, and every way to change it. */
  function spotHTML(id, s, moves) {
    const others = (rows?.get(id)?.spots || []).map((o, n) => ({ o, n })).filter(({ o }) => distNM(o.lat, o.lon, s.lat, s.lon) > 0.5);
    const line = route()?.plan;
    // a line already in the day stays as it was; the one on the map is offered again once it is another line or runs the other way
    const same = s.line && line?.points?.length > 1 && distNM(line.points[0].lat, line.points[0].lon, s.lat, s.lon) < 0.1 && distNM(line.points.at(-1).lat, line.points.at(-1).lon, s.line.outLat, s.line.outLon) < 0.1;
    const lineBtn = !trolled(id) || same ? '' : line?.points?.length > 1 && route().showing
      ? `<button type="button" class="tp-btn" data-dp-line="${esc(id)}">Use the trolling line on the map (${nm(line.totalNm)})</button>`
      : drawLine && !s.line ? `<button type="button" class="tp-btn" data-dp-draw="${esc(id)}">Draw a trolling line here</button>` : '';
    return `<p><b>Why here:</b> ${esc(whyHTML(id, s))}</p>
      <help-note class="small muted">You get the best score in reach. Spots within ${CLOSE} points are about equal, so there the shorter run goes first. The score is how well the water suits the fish, not a promise of a bite. Spots use the season on your date and the newest satellite water on this device, so look again the day before.</help-note>
      ${seeMore(`spot-${id}`, 'Change this stop', `${moves}
      <div class="tp-actions">${pickBtn(id)}${lineBtn}</div>
      ${others.length ? `<p><b>Other good spots</b></p>${others.map(({ o, n }) => `<button type="button" class="dp-alt" data-dp-spot="${esc(id)}" data-n="${n}"${n === 0 ? ' data-auto="1"' : ''}><b>${esc(o.name || placeOf(o))}</b><small>${esc([o.name ? placeOf(o) : '', `${nm(o.run)} from the dock`, o.depth > 0 ? `${Math.round(o.depth)} ft` : '', `score ${o.score}`].filter(Boolean).join(' · '))}</small></button>`).join('')}` : ''}`, ' more-sub')}`;
  }

  // ---- step 2: my day ----
  function weather(date, t = getTrip()) {
    const i = portById(t.day?.from) || inlet(), pts = [i, ...t.fish.map((id) => t.day?.spots?.[id]).filter(Boolean)];
    const at = (p) => weatherAt({ forecast, outlook, date, lat: p.lat, lon: p.lon, user: limits(), buoy: buoyAt(wind, p.lat, p.lon) });
    return [...pts, ...crossed(pts)].map(at);
  }
  // one point in every forecast area the run crosses without stopping there, and one where there is no forecast.
  // Kept while the stops and the forecast stay the same: the day row asks for it once per day shown.
  let crossing = { key: '', fc: null, list: [] };
  function crossed(pts) {
    const key = pts.map((p) => `${p.lat},${p.lon}`).join(' ');
    if (crossing.key === key && crossing.fc === forecast) return crossing.list;
    const idOf = (p) => { const hit = pickZone(forecast, p.lat, p.lon); return hit ? `${hit.zone.id}${hit.nm > BORROW_NM ? ' borrowed' : ''}` : 'none'; };
    const seen = new Set(pts.map(idOf)), list = [];
    for (const p of onTheWay(pts, (q) => depthAt(q.lon, q.lat) != null)) {
      const id = idOf(p);
      if (!seen.has(id)) { seen.add(id); list.push(p); }
    }
    crossing = { key, fc: forecast, list };
    return list;
  }
  /** Changed since you last looked, with a way back for whatever the app moved. */
  function changesHTML() {
    const t = getTrip(), d = day(), moved = t.fish.filter((id) => d.spots[id]?.was), rows = changes.filter((c) => !moved.includes(c.id));
    if (!sameTrip) return '';
    if (t.swapped) rows.push({ tone: 'info', text: `${t.swapped.why} So your fish are now ${t.fish.map(name).join(', ')}. They were ${t.swapped.fish.map(name).join(', ')}.`, btn: '<button type="button" class="tp-btn" data-tp-unswap>Keep my old fish</button>' });
    for (const id of moved) {
      const s = d.spots[id], w = s.was;
      rows.push({ tone: 'info', text: `${changes.find((c) => c.id === id)?.reads || ''} ${name(id)} moved to ${where(s)}. With the newest water it scores ${s.score} there${w.score ? ` and ${w.score} at the old spot` : ', and the old spot no longer looks good for it'}.`, btn: `<button type="button" class="tp-btn" data-dp-back="${esc(id)}">Go back to the old spot</button>` });
    }
    const since = dayLabel(localIso(new Date(t.look.at)));
    if (!rows.length) return daysTo(localIso(new Date(t.look.at))) < 0 ? `<p class="small muted dp-same" role="status">${navigator.onLine === false ? 'No signal. ' : ''}No big change since ${esc(since)}${forecast?.generated ? `, by the forecast this device got ${esc(clockText(Date.parse(forecast.generated)))}` : ''}.</p>` : '';
    return `<section class="dp-changes" role="status"><h3>Changed since ${esc(since)}</h3><ul>${rows.map((r) => `<li class="dp-${r.tone}">${esc(r.text)}${r.btn ? ` ${r.btn}` : ''}</li>`).join('')}</ul>
      ${(t.swapped || moved.length) && floatSent() ? '<p><b>Your float plan was already opened to send. Send it again with the new stops.</b></p>' : ''}
      <button type="button" class="tp-btn tp-print" data-dp-seen>Got it</button></section>`;
  }
  /** What the spots know about the water, and how far that is from your day. A satellite reading is never called a forecast. */
  function waterHTML() {
    const age = waterAge(), n = daysTo(getTrip().date);
    if (!age) return '';
    return `<p class="small muted">Your spots use satellite water readings ${esc(age)}. ${n > 0 ? `Your trip is ${n === 1 ? 'tomorrow' : `${n} days off`} and we have no forecast of water temperature, so open this again as the day gets closer.` : ''}</p>`;
  }
  function weatherHTML() {
    const t = getTrip(), w = weather(t.date), call = dayCall(w);
    let h = '';
    if (call) h += `<div class="td-call td-${call.level}" role="status"><b>${esc(call.label)}</b><span>${esc(call.reason)}</span></div>`;
    const src = ['nws', 'model'].find((k) => w.some((x) => x.from === k));
    if (src) h += `<p class="dp-nums"><b>${esc(numbersLine(dayNumbers(w.filter((x) => x.from === src).flatMap((x) => x.nums)), src))}</b>${src === 'model' ? ' From NOAA\'s computer model. No forecaster has checked it.' : ''}</p>`;
    const rest = src === 'nws' ? w.filter((x) => x.from === 'model').flatMap((x) => x.nums) : [];
    if (rest.length) h += `<p class="dp-nums"><b>Part of your run has only NOAA's computer model for this day:</b> ${esc(numbersLine(dayNumbers(rest), 'model'))}</p>`;
    // an alert the call already names is not said twice
    for (const a of new Set(w.flatMap((x) => (x.alerts || []).map((q) => q.event)))) if (!call?.reason.includes(a)) h += `<p class="td-alert">⚠ <b>${esc(a)}</b></p>`;
    const seen = new Set(), zones = [];
    for (const x of w) {
      if (!x.from || seen.has(x.zone.id)) continue;
      seen.add(x.zone.id);
      zones.push(`<p class="dp-wx"><b>${esc(String(x.zone.name).replace(/\s+/g, ' '))}:</b> ${x.lines.map((l) => `${l.name && x.lines.length > 1 ? `${esc(l.name)}: ` : ''}${esc(l.text)}`).join('; ')}${x.from === 'model' ? ' (computer model, no forecaster has checked it)' : ''}</p>`);
    }
    const nws = w.find((x) => x.from === 'nws'), model = w.some((x) => x.from === 'model');
    if (!forecast) h += '<p class="warn">No marine forecast is saved on this device yet. Open the app with a signal before you go.</p>';
    else if (!nws) h += `<p class="warn">${model ? 'The NWS forecast doesn\'t reach this day yet, so there is no Go or Stay in call.' : 'There is no wind or wave forecast for this day yet.'} ${lookFrom(t.date)}</p>`;
    else if (nws.ageH > 12) h += `<p class="warn">This forecast is ${Math.round(nws.ageH)} hours old. Get a fresh one before you go.</p>`;
    // who said so and when, right under the call; stops can fall under two NWS offices, so the oldest one counts
    const issued = w.filter((x) => x.from === 'nws').map((x) => x.issued).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
    if (issued) h += `<p class="small muted">${esc(sourceLine(issued))}</p>`;
    // the call first, then what changed, then the other days
    const news = changesHTML();
    if (news) h += `</section>${news}<section class="tp-fish">`;
    const chips = Array.from({ length: AHEAD }, (_, n) => addDays(n)).map((date) => {
      const c = dayCall(weather(date)), on = date === t.date;
      return c || on ? `<button type="button" class="dp-daychip${on ? ' on' : ''}" data-dp-date="${date}" aria-pressed="${on}"><b>${esc(dayLabel(date).replace(/,.*,|,/, ''))}</b><span class="dp-lv dp-${c?.level || 'none'}">${esc(c?.label || 'No call yet')}</span></button>` : '';
    }).join('');
    if (chips) h += `<div class="dp-days" role="group" aria-label="Move the day">${chips}</div>`;
    if (zones.length) h += seeMore('wx', zones.length > 1 ? 'Wind and seas, near and far' : 'Wind and seas', zones.join(''));
    return `<section class="tp-fish"><h3>Wind and seas</h3>${h}<p class="small muted">${[call ? boatLineText() : '', w.some((x) => x.zone?.offshore) ? OFFSHORE_NOTE : '', 'A rough guide: you\'re the captain, so read the full forecast and look at the water.'].filter(Boolean).map(esc).join(' ')}</p></section>`;
  }
  /** NWS forecasters write about five days ahead (docs/ON-THE-WATER.md). */
  function lookFrom(date) {
    const d = new Date(`${date}T12:00`); d.setDate(d.getDate() - 4);
    return daysTo(localIso(d)) > 0 ? `NWS forecasters look about 5 days ahead, so open this again around ${dayLabel(localIso(d))}.` : 'Look again closer to the day.';
  }
  /** Whose numbers the call goes by. The boat is typed in on Weather and tides, only there. */
  function boatLineText() {
    const L = callLimits(limits());
    return L.line ? `For your ${L.lengthFt} ft boat: limit ${feet(L.line)} ft.` : 'Same numbers for every boat until you add yours in Plan > Weather and tides.';
  }
  function rangeHTML() {
    const b = plan.boat, slot = '<div id="tp-longtrip"></div>';
    const miles = `<p><b>${nm(plan.dayNm)}</b> for the day: ${nm(plan.runNm)} running${plan.trollNm ? ` and up to ${nm(plan.trollNm)} trolling` : ''}. Farthest out: ${nm(plan.farthestNm)}.</p>`;
    const gaps = [plan.uncounted.length ? `Trolling miles for ${plan.uncounted.map((id) => name(id).toLowerCase()).join(' and ')} are not counted: ${b.cruiseKn ? 'we have no sourced trolling speed for it here this month' : 'they need your boat\'s cruising speed'}.` : '',
      legs?.guess ? 'Part of a run is a straight line, because our depth map shows no water route there.' : ''].filter(Boolean).map((x) => `<p class="tp-muted">${esc(x)}</p>`).join('');
    const c = check(plan.dayNm, extra || {}, b);
    if (!c) return miles + gaps + slot;
    const cut = c.fits ? [] : cuts(plan.spec, plan, extra || {}, b);
    const fit = cut.find((x) => x.fits);
    const what = c.fits ? '' : !cut.length ? ' Pick a closer spot, or another fish.' : fit ? ` Dropping ${name(plan.list[fit.k].id).toLowerCase()} makes it fit.` : ` Dropping ${name(plan.list[cut[0].k].id).toLowerCase()} saves the most, ${nm(cut[0].savesNm)}, but it still would not fit. Pick closer spots too.`;
    return `<div class="dp-range ${c.fits ? 'dp-fits' : 'dp-short'}" role="status"><b>${c.fits ? 'Within your range' : `Too far by ${nm(c.shortNm)}`}</b>
      <span>${c.fits ? '' : 'Don\'t run this day as planned.'}${esc(what)} You need ${nm(c.needNm)} and can plan on ${nm(c.usableNm)}, two thirds of your full-tank range. The last third stays in reserve.${c.addNm ? ` That includes ${nm(c.addNm)} extra for a long trip, explained below.` : ''}</span></div>
      ${slot}${miles}${gaps}
      <p class="small">This is a check, not a guarantee. Wind, current and weather all shorten a boat's real range. <a href="${esc(BOAT_SOURCE.url)}" target="_blank" rel="noopener">The one-third rule</a></p>`;
  }
  /** The miles, one line until you open it. A day too long for your range, or a long trip with more to say, is never folded. */
  function milesHTML() {
    const b = plan.boat, c = check(plan.dayNm, extra || {}, b), title = `Miles${b.rangeOn && b.rangeNm ? ' and range' : ''}`;
    const body = `${rangeHTML()}<button type="button" class="dp-link" data-tp-tab="fish" data-fold="boat">${b.cruiseKn ? 'Change my boat\'s speed or range' : 'Check my days against my boat\'s range'}</button>`;
    if ((c && !c.fits) || extra) return `<section class="tp-fish"><h3>${title}</h3>${body}</section>`;
    const sum = `${nm(plan.dayNm)} for the day, farthest out ${nm(plan.farthestNm)}${c ? '. Within your range' : ''}`;
    return seeMore('miles', `<span>${title} <small>${esc(sum)}</small></span>`, body);
  }
  function boatHTML() {
    const b = loadBoat();
    return `<div class="tp-row">
        <label class="tp-field"><span>Cruising speed (knots)</span><input type="number" inputmode="decimal" min="1" max="80" class="vw-name" data-dp-boat="cruiseKn" value="${b.cruiseKn ?? ''}" placeholder="Your boat's"></label>
        ${b.rangeOn ? `<label class="tp-field"><span>Range on a full tank (nautical miles)</span><input type="number" inputmode="decimal" min="1" max="3000" class="vw-name" data-dp-boat="rangeNm" value="${b.rangeNm ?? ''}" placeholder="Full tank, don't take off a reserve"></label>` : ''}
      </div>
      <label class="dp-check"><input type="checkbox" data-dp-boat="rangeOn"${b.rangeOn ? ' checked' : ''}> Check my days against my boat's range</label>`;
  }
  function slowHTML(id, s, from, to) {
    const slow = slowLines(bite, id, guideRegion(regionOf(s), s?.lon, s?.lat), month(), methodOf(id));
    if (!slow.lines.length) return { html: '<p class="tp-muted"><b>If it\'s slow:</b> no good source found yet for this fish here.</p>', src: [] };
    const mv = moveAfter(slow);
    const mark = mv && from != null && from + mv < to ? ` <b>No bite by ${clock(from + mv)}? Time to move.</b>` : '';
    return { html: `<p><b>If it's slow${slow.own ? '' : { bottom: ' (bottom fishing in general)', inshore: ' (inshore fishing in general)' }[methodOf(id)] || ''}:</b> ${esc(slow.lines.map((l) => l.text).join(' '))}${mark}</p>`, src: slow.lines.flatMap((l) => l.src) };
  }
  function howHTML(id) {
    const f = fish(id);
    if (!f) return '';
    const how = f.troll[0]?.line ? `${f.troll[0].method}, ${f.troll[0].line}` : f.focus[0] || '';
    const rig = f.rigs[0]?.name || f.bookRigs?.[0]?.name || '', kind = f.rigs[0]?.kind;
    // the bait list is for the fish, not the rig: a trolling or lure rig isn't fished with the live bait on it
    const bait = kind && !['troll', 'lure'].includes(kind) ? f.baits.slice(0, 2).join(' or ') : '';
    return `${how ? `<p><b>How:</b> ${esc(cap(how))}${/[.!?]$/.test(how) ? '' : '.'}</p>` : ''}
      ${rig ? `<p><b>Rig:</b> ${esc(rig)}${bait ? `, with ${esc(bait)}` : ''}. <button type="button" class="dp-link" data-tp-tab="ready" data-fish="${esc(id)}">Show me the gear</button></p>` : ''}`;
  }
  function dayHTML() {
    const t = getTrip(), d = day();
    if (!t.fish.length) return '<p class="tp-empty">Pick a fish first.</p>';
    if (err) return `<p class="warn">${esc(err)}</p>`;
    if (!plan) return busy || !rows ? '<p class="rp-busy">Finding the best spots and working out your day…</p>' : noteHTML() + t.fish.filter((id) => !d.spots[id]).map(noSpotHTML).join('');
    const { spec, sun, boat } = plan, used = [];
    const missing = t.fish.filter((id) => !d.spots[id]);
    const zone = sun.tz === 'America/Chicago' ? ' Times are Central.' : '';
    const why = { hours: 'This order puts you on each fish in its best hours without wasting time running.', back: 'Farthest spot first, then work your way home.', short: 'This order runs the fewest miles.', yours: 'Your own order.', one: '' }[plan.why];
    if (plan.why === 'back') used.push(...(bite?.day.order[0].src || []));
    const warn = [];
    const fishing = plan.rows.reduce((a, r) => a + (r.mins || 0), 0);
    if (boat.cruiseKn && fishing * 1.25 < plan.runMin) warn.push(`Most of this day is running: ${span(plan.runMin)} of running for ${span(fishing)} of fishing. For more fishing, try another kind of trip or pick a closer spot under See more.`);
    if (plan.tight) warn.push('There isn\'t enough time to fish every stop. Drop a fish, leave earlier or come back later.');
    else if (plan.lateMin) warn.push(`This gets you back ${span(plan.lateMin)} after your back-by time.`);
    if (plan.home >= 1440) warn.push(`This isn't a day trip at ${boat.cruiseKn} knots: you would be back at ${homeAt()}.`);
    else if (plan.home != null && plan.home > sun.set) warn.push(`You would come home in the dark: sunset is ${clock(sun.set)}.`);
    else if (spec.back > sun.set) warn.push(`Your back-by time is after sunset (${clock(sun.set)}).`);
    if (spec.leave < sun.rise - 30) warn.push(`You would leave in the dark: sunrise is ${clock(sun.rise)}.`);
    const time = (label, k, v) => `<label class="tp-field"><span>${label}</span><input type="time" step="900" class="vw-name" data-dp-time="${k}" value="${toHHMM(v)}"></label>`;
    const cards = plan.rows.map((r, n) => {
      const { id, s } = plan.list[r.k], H = spec.stops[r.k].hours, slow = slowHTML(id, s, r.from ?? null, r.to);
      used.push(...slow.src, ...H.flatMap((h) => h.src));
      const sharp = H.filter((h) => !h.day), list = sharp.map((h) => `${clock(h.from)} to ${clock(h.to)}`).join(' and ');
      // first stop and too late for it: when you would have to leave
      const early = n === 0 && r.runMin != null && !r.best && sharp[0]?.to <= r.from ? Math.floor((sharp[0].from - r.runMin) / STEP_MIN) * STEP_MIN : null;
      const best = sharp.length ? `Bites best ${list}.${r.from == null || r.best ? '' : early > 0 ? ` You get there too late for that. You would have to leave by ${clock(early)}${early < sun.rise - 30 ? ', in the dark' : ''}.` : ' You are not there then.'}` : H.length ? 'Feeds by day. No good source yet for the best hours.' : 'No good source yet for its best hours here.';
      const newer = newerSpot(id, s), n1 = esc(name(id));
      const moves = `${r.mins != null ? `<div class="onw-step" role="group" aria-label="Time at ${n1}"><span>Time here</span><button type="button" class="onw-stepbtn" data-dp-min="${esc(id)}" data-by="-15" aria-label="15 minutes less">−</button><output>${span(r.mins)}</output><button type="button" class="onw-stepbtn" data-dp-min="${esc(id)}" data-by="15" aria-label="15 minutes more">+</button></div>` : ''}
        ${plan.rows.length > 1 ? `<div class="tp-actions"><button type="button" class="tp-btn" data-dp-up="${esc(id)}"${n ? '' : ' disabled'}>▲ Fish it earlier</button><button type="button" class="tp-btn" data-dp-down="${esc(id)}"${n < plan.rows.length - 1 ? '' : ' disabled'}>▼ Fish it later</button></div>` : ''}`;
      return `<li class="dp-stop"><div class="dp-head"><span class="dp-n">${n + 1}</span><div class="dp-title"><b>${n1}</b>${r.from != null ? `<span class="dp-time">${clock(r.from)} to ${clock(r.to)}</span>` : ''}</div></div>
        <p>${esc(cap(where(s)))}</p>
        <p class="tp-facts">${nm(r.legNm)} ${n ? 'from the last stop' : 'run'}${r.runMin != null ? `, about ${span(r.runMin)}` : ''} · ${esc(factsOf(s))}</p>
        ${s.auto && s.score < 75 ? `<p class="tp-gear dp-fair">Nothing very good in reach this month with the newest water data. This is the best we found: ${s.score}.</p>` : ''}
        ${s.run > runParams(hotspots()?.groupOf(id)).maxRun ? `<p class="warn"><b>A long run: ${nm(s.run)} each way.</b> ${s.auto ? `No closer water out of ${esc(plain(inlet().name))} is worth a trip for this fish. ` : ''}${usableNm() == null ? 'Check it against your boat\'s range before you plan on it. <button type="button" class="dp-link" data-tp-tab="fish" data-fold="boat">Add my range</button>' : ''}</p>` : ''}
        <p class="dp-when">${esc(best)}</p>
        ${newer ? `<p class="tp-gear">Newer water data now points ${esc(placeOf(newer))}. <button type="button" class="tp-btn" data-dp-spot="${esc(id)}" data-n="0" data-auto="1">Use the new spot</button></p>` : ''}
        ${motorZoneNote(s.lon, s.lat) ? `<p class="warn motor-zone">${esc(motorZoneNote(s.lon, s.lat))}</p>` : ''}
        ${keepHTML(id, s)}
        ${boxLine(id) ? `<p class="dp-box"><b>Box:</b> ${esc(boxLine(id))}</p>` : ''}
        <div class="tp-actions"><button type="button" class="tp-btn" data-dp-go="${esc(id)}">Go to</button></div>
        ${seeMore(`stop-${id}`, 'See more', `${howHTML(id)}${slow.html}${spotHTML(id, s, moves)}`)}
      </li>`;
    }).join('');
    const changed = d.order || Object.keys(d.mins).length;
    let tideLine = '';
    const i = inlet(), st = (tides?.stations || []).map((x) => ({ x, d: distNM(i.lat, i.lon, x.lat, x.lon) })).sort((a, b) => a.d - b.d)[0];
    if (st && st.d < 40) {
      const tt = tidesBetween(tides.base, st.x.e, sun.start, sun.start + 1440 * 60e3).map((e) => `${e.high ? 'high' : 'low'} ${clock((e.t - sun.start) / 60e3)}`);
      if (tt.length) tideLine = ` Tides at ${stationName(st.x.name)}: ${tt.join(', ')}.`;
    }
    const allow = bite?.day.reserve[0]?.src || [];
    if (boat.rangeOn && boat.rangeNm) used.push(...allow);
    return `<p class="tp-sub dp-date">${esc(new Date(`${t.date}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}, out of ${esc(fromName())}</p>
      ${noteHTML()}${weatherHTML()}
      ${roadHTML()}
      <section class="tp-fish"><h3>Your hours</h3>
        ${boat.cruiseKn ? `<div class="tp-row">${time('Leave the dock', 'leave', spec.leave)}${time('Back by', 'back', spec.back)}</div>` : `<label class="tp-field dp-speed"><span>How fast does your boat cruise, in knots?</span><input type="number" inputmode="decimal" min="1" max="80" class="vw-name" data-dp-boat="cruiseKn" value="" placeholder="Your boat's speed"><small>Enter it once and every stop gets a clock time.</small></label>`}
        <p class="tp-facts">Sunrise ${clock(sun.rise)}, sunset ${clock(sun.set)}.${esc(tideLine)}${zone}</p>
        ${warn.map((w) => `<p class="warn">${esc(w)}</p>`).join('')}
        ${missing.length ? `<p class="warn">Not in the day: ${esc(missing.map(name).join(', '))}. The reason is below, and you can pick your own spot.</p>` : ''}
        ${waterHTML()}
        <p>${esc(why)}${changed ? ' <button type="button" class="dp-link" data-dp-auto>Go back to the suggested plan</button>' : ''}</p>
        <ol class="dp-list">${boat.cruiseKn ? `<li class="dp-end"><b>${clock(spec.leave)}</b> Leave ${esc(fromName())}</li>` : ''}${cards}<li class="dp-end">${plan.home != null ? `<b>${homeAt()}</b> ` : ''}Back at ${esc(fromName())}, ${nm(plan.homeNm)} run</li></ol>
        ${missing.map(noSpotHTML).join('')}
        ${boat.cruiseKn ? '<help-note class="small muted">Fishing time is split evenly between your fish until you change it. Times are rough: they leave out the no-wake zone, waiting at the ramp and finding the spot.</help-note>' : ''}
        <div class="tp-actions"><button type="button" class="tp-btn" data-dp-show>See the stops on the map</button></div>
      </section>
      ${milesHTML()}
      ${homeHTML()}
      ${saveHTML()}
      <div class="tp-actions">
        <button type="button" class="tp-btn" data-tp-clear>Start over</button>
      </div>
      ${used.length ? `<details class="more" data-tp-fold="src"${isOpen('src') ? ' open' : ''}><summary>Where this advice comes from</summary><div class="more-body"><p class="tp-src">${srcHTML(used)}</p><p class="small muted">Graded A to F by how far we trust each source. Nothing graded under C is used.</p></div></details>` : ''}
      <p class="tp-foot">Confirm seasons and limits ${askAgency(inlet()?.state) ? `with ${askAgency(inlet().state)}` : 'in the FWC Fish Rules app or with FWC'} and NOAA before you keep a fish. <b>Fishing aid only. Not for navigation.</b></p>`;
  }

  // ---- taps ----
  async function remeasure() { const my = ++seq; busy = false; try { await measure(my); } catch (e) { console.warn('day planner', e); } if (my === seq) settle(); }
  function swap(id, by) {
    const ids = plan.order.map((k) => plan.list[k].id), i = ids.indexOf(id), j = i + by;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    day().order = ids;
    settle();
  }
  function click(e) {
    const b = e.target.closest('button');
    if (!b || !Object.keys(b.dataset).some((k) => k.startsWith('dp'))) return false;
    const D = b.dataset, d = day();
    note = '';
    if (D.dpUp) swap(D.dpUp, -1);
    else if (D.dpDown) swap(D.dpDown, 1);
    else if (D.dpMin) {
      const r = plan.rows.find((x) => x.id === D.dpMin);
      d.mins[D.dpMin] = Math.max(15, roundTo(r.mins) + Number(D.by));
      settle();
    } else if ('dpAuto' in D) { d.order = null; d.mins = {}; settle(); }
    else if (D.dpSpot) { d.spots[D.dpSpot] = fromRow(D.dpSpot, Number(D.n), !!D.auto); remeasure(); }
    else if (D.dpLine) { useLine(D.dpLine); }
    else if (D.dpDraw) { draw(D.dpDraw); }
    else if (D.dpMap) pickOnMap(D.dpMap);
    else if (D.dpGo) goStop(D.dpGo);
    else if (D.dpDate) { getTrip().date = D.dpDate; compute(); }
    else if ('dpSeen' in D) { gotIt().catch((x) => console.warn('day planner', x)); }
    else if (D.dpBack) { keepLook(() => { const { was, ...old } = d.spots[D.dpBack].was; d.spots[D.dpBack] = { ...old, auto: false }; }); remeasure(); }
    else if ('dpShow' in D) showStops();
    else return false;
    return true;
  }
  function changeEv(e) {
    const el = e.target;
    if (el.dataset?.dpTime) { day()[el.dataset.dpTime] = el.value || null; settle(); return true; }
    if ('dpRun' in (el.dataset || {})) { day().run = Number(el.value) || null; change(); return true; }
    if (el.dataset?.dpBoat) {
      const k = el.dataset.dpBoat, was = limitNm();
      saveBoat({ [k]: k === 'rangeOn' ? el.checked : el.value });
      if (limitNm() !== was) compute(); else settle();
      return true;
    }
    return false;
  }
  function useLine(id) {
    const p = route()?.plan;
    if (!(p?.points?.length > 1)) { note = 'There is no trolling line on the map yet.'; redraw(); return; }
    const a = p.points[0], z = p.points.at(-1), old = day().spots[id];
    day().spots[id] = { lat: a.lat, lon: a.lon, name: '', region: old?.region, shore: old?.shore, season: old?.season, score: null, auto: false, line: { nm: p.totalNm, outLat: z.lat, outLon: z.lon, pts: p.points.map((q) => [+q.lon.toFixed(5), +q.lat.toFixed(5)]) } };
    remeasure();
  }
  async function draw(id) {
    note = 'Drawing a trolling line…'; redraw();
    const ok = await drawLine(id, day().spots[id]);
    note = ok ? '' : 'No trolling line fits there right now. Pick another spot, or draw one from Tools.';
    if (ok) { setOnMap(true); useLine(id); } else redraw(); // on, so the switch can take the line off again
  }
  // put the map's middle on a spot of your own
  const bar = document.createElement('div');
  bar.id = 'dp-pick'; bar.hidden = true;
  document.body.appendChild(bar);
  function pickOnMap(id) {
    const s = day().spots[id];
    if (s) map.jumpTo({ center: [s.lon, s.lat] });
    hide();
    bar.innerHTML = `<span class="dp-cross" aria-hidden="true"></span><div class="dp-pickbar"><p>Move the map until the cross is on your ${esc(name(id).toLowerCase())} spot.</p><button type="button" class="tp-btn tp-print" data-ok>Use this spot</button><button type="button" class="tp-btn" data-no>Cancel</button></div>`;
    bar.hidden = false;
    // the cross sits on the map's own middle, wherever the rail and bars leave it
    const box = map.getContainer().getBoundingClientRect(), mid = map.project(map.getCenter()), cross = bar.querySelector('.dp-cross');
    cross.style.left = `${box.left + mid.x}px`; cross.style.top = `${box.top + mid.y}px`;
    bar.onclick = async (e) => {
      const ok = e.target.closest('[data-ok]');
      if (!ok && !e.target.closest('[data-no]')) return;
      bar.hidden = true;
      show();
      if (ok) {
        const c = map.getCenter(), got = await hotspots()?.scoreAt(c.lng, c.lat, [id], month()).catch(() => null);
        const ft = got?.env?.depth || (noScores(inlet()) ? depthAt(c.lng, c.lat) : null); // west of our scores the depth map still knows
        const x = got?.scores.find((q) => q.id === id), shut = got?.closed?.ids.includes(id);
        if (!(ft > 0)) note = 'That point is on land or off our depth map. Your old spot is still there.';
        else if (shut) note = `${got.closed.name} is closed to ${name(id).toLowerCase()}, so that spot was not used.`;
        else {
          note = '';
          const west = noScores(inlet()); // Florida's scores and seasons stop at the line
          day().spots[id] = { lat: c.lat, lon: c.lng, name: '', region: (west && stateAt(c.lng, c.lat, id)) || got?.region, depth: ft, score: (!west && x?.score) || null, top: rows?.get(id)?.top || null, auto: false,
            shore: null, season: got?.region && !west ? hotspots().seasonOf(id, c.lng, c.lat, month()) : null };
          await remeasure();
          return;
        }
      }
      redraw();
    };
  }
  function goStop(id) {
    const s = day().spots[id];
    bar.hidden = true;
    goTo?.({ lat: s.lat, lon: s.lon, name: `${name(id)}: ${s.name || placeOf(s)}` });
  }
  /** The fish we pick must fit one trip (docs/DAY-PLAN.md, "Fish that fit one trip"). ids: best first. keepFirst: the first one stays. */
  async function fitFish(ids, keepFirst = false) {
    const hs = hotspots();
    bite = await loadBite();
    const got = new Map((await hs.daySpots(start(), ids, month(), limitNm())).map((r) => [r.id, r.spots[0]]));
    const list = ids.filter((id) => got.get(id)).map((id) => ({ id, s: got.get(id) }));
    if (list.length < 2) return list.map((x) => x.id);
    const m = await hs.legs([start(), ...list.map((x) => x.s)]), at = [start(), ...list.map((x) => x.s)];
    const i = inlet(), sun = sunTimes(getTrip().date, i.lat, i.lon), d = day();
    return fitStops({ stops: list.map(({ id, s }) => ({ id, mins: null, hours: hoursFor(bite, id, s.region, month(), sun) })),
      dist: (a, b) => m[a + 1][b + 1] ?? distNM(at[a + 1].lat, at[a + 1].lon, at[b + 1].lat, at[b + 1].lon),
      dockNm: dockNm(), cruiseKn: loadBoat().cruiseKn, leave: toMin(d.leave) ?? roundTo(sun.rise), back: toMin(d.back) ?? DEFAULT_BACK }, { keepFirst }).map((k) => list[k].id);
  }
  // ---- the trip on the map: one switch (Plan > My trip on the map, "See the stops on the map", "Take them off"), kept on the device ----
  // It draws what the trip record holds, so it works before the scores load, with no signal and with a saved trip.
  let onMap = (() => { try { return localStorage.getItem(MAP_KEY) === '1'; } catch { return false; } })();
  let shown = null; // the stops on the map: { pts }
  const label = (id) => { const t = getTrip(); return data().rules ? name(id) : t.fishNames?.[t.fish.indexOf(id)] || name(id); };
  /** The stops in the order you fish them. */
  function mapStops() {
    const t = getTrip(), at = (id) => { const n = (t.day?.fish || []).indexOf(label(id)); return n < 0 ? 99 : n; };
    return t.fish.filter((id) => t.day?.spots?.[id]).sort((a, b) => at(a) - at(b)).map((id, k) => ({ ...t.day.spots[id], id, n: k + 1, who: label(id) }));
  }
  const pt = (coordinates, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates } });
  /** Put the map in step with the trip and the switch. */
  function drawTrip() {
    const pts = onMap ? mapStops() : [];
    if (!pts.length) { clearStops(); return; }
    const fc = { type: 'FeatureCollection', features: [
      ...pts.map((p) => pt([p.lon, p.lat], { n: String(p.n), who: p.who })),
      ...pts.filter((p) => p.line?.pts?.length > 1).map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.line.pts } }))] };
    const src = map.getSource('dayplan');
    if (src) src.setData(fc);
    else if (!map.getStyle()?.layers) { map.once('load', drawTrip); return; } // the app is still opening
    else {
      const isPt = ['==', ['geometry-type'], 'Point'], isLine = ['==', ['geometry-type'], 'LineString'], round = { 'line-join': 'round', 'line-cap': 'round' };
      map.addSource('dayplan', { type: 'geojson', data: fc });
      map.addLayer({ id: 'dayplan-line-casing', type: 'line', source: 'dayplan', filter: isLine, layout: round, paint: { 'line-color': '#fff', 'line-width': 8 } });
      map.addLayer({ id: 'dayplan-line', type: 'line', source: 'dayplan', filter: isLine, layout: round, paint: { 'line-color': '#0b3d5c', 'line-width': 4 } });
      map.addLayer({ id: 'dayplan-dot', type: 'circle', source: 'dayplan', filter: isPt, paint: { 'circle-radius': 14, 'circle-color': '#0b3d5c', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
      map.addLayer({ id: 'dayplan-n', type: 'symbol', source: 'dayplan', filter: isPt, layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 15, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#fff' } });
      map.addLayer({ id: 'dayplan-who', type: 'symbol', source: 'dayplan', filter: isPt, layout: { 'text-field': ['get', 'who'], 'text-font': ['Noto Sans Regular'], 'text-size': 15, 'text-offset': [0, 1.3], 'text-anchor': 'top' }, paint: { 'text-color': '#000', 'text-halo-color': '#fff', 'text-halo-width': 2.5 } });
    }
    shown = { pts };
  }
  function clearStops() {
    shown = null;
    for (const l of ['dayplan-who', 'dayplan-n', 'dayplan-dot', 'dayplan-line', 'dayplan-line-casing']) if (map.getLayer(l)) map.removeLayer(l);
    if (map.getSource('dayplan')) map.removeSource('dayplan');
  }
  /** The switch. Off also puts back what drawing a trolling line turned on (js/app.js); the trip itself is never touched. */
  function setOnMap(on) {
    onMap = on;
    try { if (on) localStorage.setItem(MAP_KEY, '1'); else localStorage.removeItem(MAP_KEY); } catch { /* storage blocked */ }
    drawTrip();
    if (!on) { if (!picking()) bar.hidden = true; undoLine(); }
    document.dispatchEvent(new CustomEvent('tripmap'));
  }
  const picking = () => !bar.hidden && !!bar.querySelector('.dp-cross');
  function say(p) {
    bar.innerHTML = `<div class="dp-pickbar"><p>${p ? `${p.n} ${esc(p.who)}: ${esc(where(p))}` : `Your day: ${esc(shown.pts.map((q) => `${q.n} ${q.who}`).join(', '))}. Tap a number to go there.`}</p>${p ? `<button type="button" class="tp-btn tp-print" data-go="${esc(p.id)}">Go to</button>` : ''}<button type="button" class="tp-btn${p ? '' : ' tp-print'}" data-back>Back to my day</button><button type="button" class="tp-btn" data-off>Take them off</button></div>`;
    bar.hidden = false;
    bar.onclick = (e) => {
      const go = e.target.closest('[data-go]');
      if (go) goStop(go.dataset.go);
      else if (e.target.closest('[data-back]')) { bar.hidden = true; openDay(); } else if (e.target.closest('[data-off]')) setOnMap(false);
    };
  }
  /** Turn the trip on and go to it. A map already on every stop stays where it is, unless always. */
  function showStops(always = true) {
    hide();
    setOnMap(true);
    if (!shown) return;
    onStops?.();
    const i = start(), all = [i, ...shown.pts], box = map.getContainer(), pad = { top: 90, left: 70, right: 70, bottom: 220 };
    const inView = all.every((p) => { const q = map.project([p.lon, p.lat]); return q.x > pad.left && q.x < box.clientWidth - pad.right && q.y > pad.top && q.y < box.clientHeight - pad.bottom; });
    const xs = all.map((p) => p.lon), ys = all.map((p) => p.lat);
    if (always || !inView) map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: pad, maxZoom: 11, duration: 0 });
    say();
  }
  /** A tap on the map: on a numbered stop, its own spot and a Go to, never a card for wherever the finger landed. */
  function tapStop(at) {
    if (!shown || picking()) return false;
    const near = shown.pts.map((p) => { const q = map.project([p.lon, p.lat]); return { p, d: Math.hypot(q.x - at.x, q.y - at.y) }; }).sort((a, b) => a.d - b.d)[0];
    if (near.d > TAP_PX) { bar.hidden = true; return false; } // another spot: its card needs the room; the numbers stay
    say(near.p);
    return true;
  }
  // a menu or another screen opens from the bar at the side: this one gives it the room
  document.addEventListener('pointerdown', (e) => { if (!bar.hidden && !picking() && e.target.closest('#rail')) bar.hidden = true; });

  return {
    compute, fitFish, following, keepLook, lookKey,
    /** What changed since the last look, for the bar on the map: [{ kind, tone, short }]. */
    get news() { return firstStay ? [STAY] : sameTrip ? [...changes.filter((c) => !day().spots[c.id]?.was), ...getTrip().fish.filter((id) => day().spots[id]?.was).map((id) => ({ kind: 'spot', tone: 'info', short: `${name(id)} spot moved` }))] : []; },
    /** A saved trip's weather against the last look at it: [{ tone, text, short }]. Spots and fish are looked at when it is opened. */
    async checkSaved(t) {
      await loadWeather(portById(t.day?.from));
      const now = picture(t);
      if (t.look?.key === now.key) return { items: compareTrip(t.look, now, { name }) };
      return { items: now.level === 'stay' ? [STAY] : [], look: { ...now, spots: {}, keep: {} } }; // never looked at, or your boat changed: start here
    },
 tapStop, drawTrip, dayHTML, boatHTML, click, change: changeEv, runHTML, shortRunHTML, wrongFor, inlet, fromName, limitNm, limitIsRun: pickLimits, portName: () => plain(inlet().name),
    setNote(s) { note = s; },
    /** Trip prep was opened: put the map bar away. */
    opened() { bar.hidden = true; },
    /** Plan > My trip on the map. any: there is a trip with stops to show. */
    onMap: { get on() { return onMap && !!mapStops().length; }, get any() { return !!mapStops().length; }, show: () => showStops(false), hide: () => setOnMap(false),
      forget() { onMap = false; try { localStorage.removeItem(MAP_KEY); } catch { /* storage blocked */ } } },
    reset() { seq++; rows = plan = legs = null; legKey = computed = note = err = ''; busy = false; },
    get ready() { return computed === `${spotKey()}|${getTrip().fish.join(',')}`; },
    get plan() { return plan; },
    /** When and where the boat leaves the dock, for the drive there (js/drive.js). */
    get dock() { const i = place() || inlet(); return plan && plan.boat.cruiseKn ? { leave: plan.spec.leave, lat: i.lat, lon: i.lon } : null; },
    place,
    inletStart: start,
  };
}

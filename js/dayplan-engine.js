// Day planner engine (Plan > Trip prep): puts the picked fish in order, gives each one its hours, adds up the miles
// and looks up what to do when the bite is slow. No DOM here, so dev/dayplan-check.mjs can test it in Node.
// How it decides, and where each number comes from: docs/DAY-PLAN.md.
//
// Best hours and slow-bite lines come only from data/slow-bite.json, trolling speeds only from data/tackle.json, both
// with a source per line. No source means a gap, never a guess. Times are minutes after midnight where the boat leaves from.
import { sunElevation } from './sun.js';
import { floridaZone, dayBounds } from './solunar.js';
import { pickZone, datePeriods, parsePeriod, periodLine, alertsFor, goCall, outlookDays, outlookLine } from './forecast.js';
import { check, usableNm } from './boat.js';
import { distanceNM } from './geo.js';

const MIN = 60e3, STEP = 15;
const inList = (list, v) => !list || list.includes(v);

/** Sunrise and sunset on a date ('YYYY-MM-DD'): { tz, start (ms at midnight), rise, set }. */
export function sunTimes(date, lat, lon) {
  const tz = floridaZone(lat, lon);
  const { start } = dayBounds(Date.parse(`${date}T12:00:00Z`), tz);
  const up = (m) => sunElevation(new Date(start + m * MIN), lat, lon) >= -0.833;
  const flip = (a, b) => { const from = up(a); while (b - a > 1) { const m = (a + b) >> 1; if (up(m) === from) a = m; else b = m; } return b; };
  return { tz, start, rise: flip(0, 750), set: flip(750, 1439) };
}

export const roundTo = (m, step = STEP) => Math.round(m / step) * step;
/** 435 -> "7:15 AM" */
export function clock(m) {
  const t = ((Math.round(m) % 1440) + 1440) % 1440, h = Math.floor(t / 60);
  return `${h % 12 || 12}:${String(t % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
/** 95 -> "1 h 35 min" */
export function span(m) {
  const t = Math.round(m), h = Math.floor(t / 60);
  return [h ? `${h} h` : '', t % 60 || !h ? `${t % 60} min` : ''].filter(Boolean).join(' ');
}
/** "07:30" -> 450, or null */
export function toMin(v) { const m = /^(\d{1,2}):(\d\d)$/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : null; }
export const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function hourOf(v, sun) {
  const m = /^(sunrise|sunset)([+-]\d+)?$/.exec(v);
  return m ? (m[1] === 'sunrise' ? sun.rise : sun.set) + Number(m[2] || 0) : toMin(v);
}
/** The hours a fish bites best here this month: [{ from, to, day, src }]. Empty = no source found. */
export function hoursFor(bite, id, region, month, sun) {
  return (bite?.hours?.[id] || []).filter((h) => inList(h.regions, region) && inList(h.months, month))
    .map((h) => ({ from: hourOf(h.from, sun), to: hourOf(h.to, sun), day: !!h.day, src: h.src }));
}
/** What to do when it's slow. own = lines about this fish here; else the ones for this kind of fishing; else none (a gap). */
export function slowLines(bite, id, region, month, method = null) {
  const areas = String(region).split('+'); // 'KEYS+MIAMI': the map's region and a smaller area in it (guideRegion in fishguide.js)
  const here = (l) => (l || []).filter((e) => areas.some((r) => inList(e.regions, r)) && inList(e.months, month));
  const own = here(bite?.slow?.[id]);
  return own.length ? { own: true, lines: own } : { own: false, lines: here(bite?.general?.[method]) };
}
/** Minutes with no bite before the source moves on, or null when none gives a number. */
export const moveAfter = (slow) => slow.lines.find((e) => e.moveMin)?.moveMin ?? null;

/** Trolling speed in knots for a fish here this month, { max, min } from the first trolling entry, or null when no source gives one. */
export function trollSpeed(kb, id, region, month) {
  const e = (kb?.trolling || []).find((x) => x.region === region && String(x.species).split('|').includes(id) && inList(x.months, month));
  return e?.speed_kn?.max ? { min: e.speed_kn.min ?? null, max: e.speed_kn.max } : null;
}

const overlap = (a, b, w) => Math.max(0, Math.min(b, w.to) - Math.max(a, w.from));
const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

/**
 * Lay out one order of stops.
 * d = { stops, dist(i, j), dockNm, cruiseKn, leave, back }; stops[k] = { id, mins (your own time there) | null, hours, troll, speed, lineNm }
 * dist(-1, k) is inlet to stop, dist(k, -1) home, dist(k, l) between stops: nm by water.
 */
export function layOut(d, order) {
  const { stops, dist, dockNm = 0, cruiseKn = null, leave, back } = d;
  const legs = order.map((k, n) => dist(n ? order[n - 1] : -1, k) + (n ? 0 : dockNm));
  const homeNm = order.length ? dist(order.at(-1), -1) + dockNm : 0;
  const runNm = legs.reduce((a, b) => a + b, 0) + homeNm;
  const runMin = cruiseKn ? (runNm / cruiseKn) * 60 : null;
  // your own times stand; the rest of the day is shared out evenly
  const own = order.filter((k) => stops[k].mins != null), rest = order.filter((k) => stops[k].mins == null);
  const left = runMin == null ? null : back - leave - runMin - own.reduce((a, k) => a + stops[k].mins, 0);
  const share = left == null || !rest.length ? 0 : Math.max(0, Math.floor(left / rest.length / 5) * 5);
  let t = leave, trollNm = 0;
  const uncounted = [];
  const rows = order.map((k, n) => {
    const s = stops[k], row = { k, id: s.id, legNm: legs[n] };
    const mins = s.mins ?? (cruiseKn ? share : null);
    if (cruiseKn) {
      row.runMin = (legs[n] / cruiseKn) * 60;
      row.from = roundTo(t + row.runMin, 5);
      row.to = row.from + mins;
      row.best = (s.hours || []).filter((w) => !w.day).reduce((a, w) => a + overlap(row.from, row.to, w), 0);
      t = row.to;
    }
    row.mins = mins;
    if (s.troll) {
      row.trollNm = s.speed && mins != null ? (mins / 60) * s.speed.max : s.lineNm ?? null;
      if (row.trollNm == null) uncounted.push(s.id); else trollNm += row.trollNm;
    }
    return row;
  });
  const home = cruiseKn ? roundTo(t + (homeNm / cruiseKn) * 60, 5) : null;
  return {
    order, rows, legs, homeNm, runNm, runMin, trollNm, uncounted, dayNm: runNm + trollNm, home,
    farthestNm: Math.max(0, ...order.map((k) => dist(-1, k) + dockNm)),
    lateMin: home == null ? 0 : Math.max(0, home - back - 5), // 5 minutes of rounding
    tight: cruiseKn != null && rows.some((r) => r.mins < STEP),
  };
}

const CLOSE_MIN = 15, NO_CLOCK_KN = 20; // no cruising speed yet: 15 minutes is judged as 5 nm
/**
 * The day: your order (d.order), or the best one we can work out. A minute in a fish's best hours counts for one, a minute
 * of running counts against one. Times this rough can't tell orders less than CLOSE_MIN apart, so among those the farthest
 * spot goes first and you work your way home.
 * -> layOut() plus { why: 'yours' | 'hours' | 'back' | 'short' | 'one' }
 */
export function planDay(d) {
  const all = d.stops.map((_, k) => k);
  if (!all.length) return null;
  const mine = d.order?.length === all.length && all.every((k) => d.order.includes(k));
  let best = null, why = all.length < 2 ? 'one' : 'yours';
  if (mine) best = layOut(d, d.order);
  else {
    const far = (p) => d.dist(-1, p.order[0]);
    const worth = (p) => (d.cruiseKn ? p.rows.reduce((a, r) => a + r.best, 0) - p.runMin : (-p.runNm / NO_CLOCK_KN) * 60);
    const tries = perms(all).map((o) => layOut(d, o)), top = Math.max(...tries.map(worth));
    best = tries.filter((p) => worth(p) > top - CLOSE_MIN).reduce((a, b) => (far(b) > far(a) + 0.1 || (far(b) > far(a) - 0.1 && worth(b) > worth(a)) ? b : a));
    if (all.length > 1) why = d.cruiseKn && best.rows.some((r) => r.best > 0) ? 'hours' : far(best) >= Math.max(...all.map((k) => d.dist(-1, k))) - 0.1 ? 'back' : 'short';
  }
  return { ...best, why };
}

export const MIN_STOP = 60; // minutes: a stop we pick for you gets at least an hour (our choice, no source gives one)
/**
 * Which of these stops make one trip: up to three, the best fish first. d.stops is in that order, with no times set.
 * Every stop gets MIN_STOP or more, and there is at least as much fishing as running. When even the first fish alone is
 * mostly running (wahoo on the ledge), a stop may still join if it is on the way: no more than CLOSE_MIN of extra running.
 * -> indexes into d.stops. keepFirst: the first fish is what the trip is for, so it always stays.
 */
export function fitStops(d, { keepFirst = false, most = 3 } = {}) {
  const day = { ...d, cruiseKn: d.cruiseKn || NO_CLOCK_KN, order: null }, all = d.stops.map((_, k) => k);
  const lay = (set) => { const p = planDay({ ...day, stops: set.map((k) => d.stops[k]), dist: (a, b) => d.dist(a < 0 ? -1 : set[a], b < 0 ? -1 : set[b]) }); return { run: p.runMin, fish: p.rows.reduce((a, r) => a + r.mins, 0), least: Math.min(...p.rows.map((r) => r.mins)) }; };
  const alone = all.map((k) => lay([k]));
  const base = keepFirst ? 0 : all.reduce((a, k) => (alone[k].fish - alone[k].run > alone[a].fish - alone[a].run ? k : a), 0);
  const sets = (n, from = 0) => (n ? all.slice(from).flatMap((k) => sets(n - 1, k + 1).map((s) => [k, ...s])) : [[]]);
  for (let n = Math.min(most, all.length); n > 0; n--) {
    for (const set of sets(n)) {
      if (keepFirst && set[0] !== 0) continue;
      const p = lay(set);
      if (p.least >= MIN_STOP && (p.fish >= p.run || (set.includes(base) && p.run <= alone[base].run + CLOSE_MIN))) return set;
    }
  }
  return [base];
}

/** Which one stop to drop when the day is past the boat's range: [{ k, savesNm, fits }], the ones that fit first. */
export function cuts(d, plan, extra = {}, boat = undefined) {
  if (plan.order.length < 2) return [];
  return plan.order.map((k) => {
    // the same hours at the stops that stay, so dropping one saves its miles instead of handing them to the next fish
    const keep = { ...d, stops: d.stops.map((s, i) => ({ ...s, mins: plan.rows.find((r) => r.k === i)?.mins ?? s.mins })) };
    const p = layOut(keep, plan.order.filter((x) => x !== k));
    return { k, savesNm: plan.dayNm - p.dayNm, fits: !!check(p.dayNm, extra, boat)?.fits };
  }).sort((a, b) => b.fits - a.fits || b.savesNm - a.savesNm);
}
export { check as checkRange, usableNm };

// ---- weather for the day ----
/** Every time between waves a forecast names: "3 feet at 9 seconds and east 1 foot at 5 seconds" -> [9, 5]. */
export const waveSeconds = (text) => [...String(text || '').matchAll(/(\d+)(?: to (\d+))? seconds?\b/gi)].flatMap((m) => [m[1], m[2]].filter(Boolean).map(Number));
const callFor = (args) => ({ args, call: goCall(args) }); // dayCall() joins the args of every stop
/**
 * The marine forecast for one spot on one date.
 * -> { from: 'nws' | 'model' | null, zone, lines, nums (the same in numbers, js/tripwatch.js dayNumbers), call | null, issued, ageH }. No call past the days NWS forecasts.
 */
export function weatherAt({ forecast, outlook, date, lat, lon, user = {}, buoy = null, now = Date.now() }) {
  const hit = pickZone(forecast, lat, lon), zone = hit?.zone;
  if (!zone) return { from: null, zone: null, lines: [], nums: [], call: null };
  const issued = zone.updated || forecast.generated || null, ageH = issued ? (now - Date.parse(issued)) / 36e5 : 0;
  const { start, end } = dayBounds(Date.parse(`${date}T12:00:00Z`), floridaZone(lat, lon));
  // every period that covers part of 6 am to 6 pm: one can be a whole day and night, or run over two days
  const all = datePeriods(zone.periods, issued, now), HOUR = 60 * MIN;
  const day = all.filter((p, i) => p.end != null && (i ? all[i - 1].end : now) < start + 18 * HOUR && p.end > start + 6 * HOUR);
  const today = now >= start && now < end;
  // an alert counts when it still runs on the day; one with no end time counts today only
  const alerts = alertsFor(forecast, zone.id, Math.max(now, start)).filter((a) => a.ends || today);
  if (day.length) {
    return { from: 'nws', zone, issued, ageH, alerts, lines: day.map((p) => ({ name: p.name, text: periodLine(parsePeriod(p.text)) })), nums: day.map((p) => ({ ...parsePeriod(p.text), periods: waveSeconds(p.text) })),
      ...callFor({ periods: day, n: day.length, alerts, buoy: today ? buoy : null, user, ageH, alertsKnown: forecast.alerts != null, awayNm: hit.nm }) };
  }
  const x = outlookDays(outlook, zone.id, all.at(-1)?.date, now).find((q) => q.d === date);
  return x ? { from: 'model', zone, issued: outlook.cycle || null, alerts, lines: [{ name: '', text: outlookLine(x) }], nums: [{ windLo: x.w[0], windHi: x.w[1], seasLo: x.s?.[0] ?? null, seasHi: x.s?.[1] ?? null, periods: x.p ? [x.p] : [] }], call: null } : { from: null, zone, lines: [], nums: [], call: null, alerts };
}

/**
 * Points about every mile on the way from stop to stop and home again, for the forecast areas a run crosses without stopping in:
 * Destin to the deep rigs passes two of them. Straight lines, so a run around land can count an area it doesn't enter. wet(p) = false leaves a point out (land).
 */
export function onTheWay(stops, wet = () => true) {
  const out = [];
  stops.forEach((a, i) => {
    const b = stops[(i + 1) % stops.length], n = Math.floor(distanceNM(a, b));
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1), p = { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
      if (wet(p)) out.push(p);
    }
  });
  return out;
}

/**
 * One call for the whole day, from the inlet's and every spot's forecast together, so it gives the highest seas and
 * wind of the day and not just the first stop's. A spot with no forecast can't be a "Go".
 */
export function dayCall(list) {
  const called = list.filter((w) => w.call?.level);
  if (!called.length) return null;
  const all = called.map((w) => w.args), max = (k) => Math.max(...all.map((a) => a.buoy?.[k] ?? -Infinity));
  const buoy = all.some((a) => a.buoy) ? Object.fromEntries(['windKt', 'gustKt', 'seasFt'].map((k) => [k, Number.isFinite(max(k)) ? max(k) : null])) : null;
  const periods = all.flatMap((a) => a.periods);
  const day = goCall({ periods, n: periods.length, alerts: all.flatMap((a) => a.alerts), buoy, user: all[0].user,
    ageH: Math.max(...all.map((a) => a.ageH)), alertsKnown: all.every((a) => a.alertsKnown), awayNm: Math.max(...all.map((a) => a.awayNm || 0)) });
  if (called.length < list.length && day.level === 'go') return { level: 'think', label: 'Think twice', reason: 'There is no forecast for part of this day. Check it before you go.' };
  return day;
}

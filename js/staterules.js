// Whose water a spot is in west of Florida, and that state's fishing rules: Alabama, Mississippi, Louisiana and Texas.
// data/state-rules.json (tools/fetch_state_rules.py, daily) and data/gulf-waters.json (the water lines) load only when someone looks at
// that water, so nothing here slows the start. js/fishrules.js is the only caller for rules; it never asks for a spot in Florida.
export const STATES = {
  AL: { name: 'Alabama', agency: 'Alabama Marine Resources', link: 'https://www.outdooralabama.com/fishing/saltwater-recreational-size-creel-limits', all: 3 },
  MS: { name: 'Mississippi', agency: 'Mississippi Marine Resources', link: 'https://dmr.ms.gov/recreational-catch-limits/', all: 3 },
  LA: { name: 'Louisiana', agency: 'Louisiana Wildlife and Fisheries', link: 'https://www.wlf.louisiana.gov/page/recreational-saltwater-finfish', all: 3 },
  TX: { name: 'Texas', agency: 'Texas Parks and Wildlife', link: 'https://tpwd.texas.gov/regulations/outdoor-annual/fishing/saltwater-fishing/bag-length-limits/', all: 9 },
};
/** What a screen that ranks fish says at a port with no scores or seasons yet (js/inlets.js GULF_INLETS), or '' for a Florida one. */
export const noScores = (port) => (!port?.state ? '' : port.state === 'AL' ? `No fish scores or seasons off ${STATES.AL.name} yet. They have to be tested on real catches there first, and Florida's would be wrong.`
  : `No list of best fish or spots off ${STATES[port.state].name} yet. Only red snapper has a score there so far, tested on real catches by depth: pick it and the map shows where to look.`);
// Gulf reef fish by federal rule (50 CFR 622, Appendix A) that are in the app: state water reaches 9 nautical miles for them in every state
/** Who to confirm a rule with when you leave from this region: a state's own agency, else FWC. */
export const askAgency = (region) => (STATES[region] ? STATES[region].agency : '');
export const REEF = new Set(['red_snapper', 'vermilion_snapper', 'gray_snapper', 'mutton_snapper', 'yellowtail_snapper', 'lane_snapper', 'cubera_snapper', 'silk_snapper',
  'queen_snapper', 'blackfin_snapper', 'gag', 'red_grouper', 'black_grouper', 'scamp', 'yellowfin_grouper', 'snowy_grouper', 'yellowedge_grouper', 'goliath_grouper',
  'greater_amberjack', 'banded_rudderfish', 'almaco_jack', 'gray_triggerfish', 'hogfish', 'golden_tilefish', 'blueline_tilefish']);
/** How far out a state's water goes for this fish, in nautical miles. No fish named: the shorter one. */
export const reachOf = (st, id) => (REEF.has(id) ? 9 : STATES[st].all);

// Where 50 CFR 622.2 splits the water "off" each state
const AL_FL = -(87 + 31.1 / 60), MS_AL = -(88 + 23.1 / 60), LA_MS = -(89 + 10 / 60);
const TX_LA = [[-93.795, 29.535], [-92.8833, 26.19]];
const NEAR_NM = 1, LAND_NM = 200;

let rules = null, waters = null, job = null, failed = false, landing = () => null;
const get = (f) => fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
/** Load both files once. onReady runs when they are here (or could not be had). */
export function loadStates() {
  job ||= Promise.all([get('data/state-rules.json'), get('data/gulf-waters.json').catch(() => null)])
    .then(([r, w]) => { rules = r; waters = w; failed = false; })
    .catch(() => { failed = true; setTimeout(() => { job = null; }, 20000); }) // try again later: no signal now may be signal soon
    .finally(() => { for (const f of heard) f(); });
  return job;
}
const heard = new Set();
export const onStates = (f) => heard.add(f);
export const stateFiles = () => ({ rules, failed });
export function setStates(r, w) { rules = r; waters = w; failed = false; } // dev checks
/** Where the boat goes home to: a function that gives { lon, lat } or null (js/app.js, the "Leaving from" pick). */
export function setLanding(f) { landing = f; }

function inRing(ring, x, y) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const inside = (polys, x, y) => polys.some((p) => inRing(p[0], x, y) && !p.slice(1).some((h) => inRing(h, x, y)));

// Perdido Bay and the river above it: the border runs up the middle, not along the line used at sea
const inPerdido = (lon, lat) => lon > -87.65 && lon < -87.35 && lat > 30.265 && lat < 31.01;
/** 'AL' | 'MS' | 'LA' | 'TX' for a point in or off that state, else null (Florida, the Atlantic, or no point). id: the fish, because state water reaches farther for reef fish. */
export function stateAt(lon, lat, id = null) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon >= -87.35) return null;
  if (inPerdido(lon, lat)) {
    if (waters) return inside(waters.states.AL.all, lon, lat) ? 'AL' : null;
    loadStates(); // which side of the bay takes the lines
  }
  if (lon >= AL_FL) return null;
  if (waters) for (const st of Object.keys(STATES)) if (inside(!id || REEF.has(id) ? waters.states[st].reef : waters.states[st].all, lon, lat)) return st;
  if (lon > MS_AL) return 'AL';
  if (lon > LA_MS) return 'MS';
  const [[x1, y1], [x2, y2]] = TX_LA;
  return lon < x1 + ((x2 - x1) * (Math.min(y1, Math.max(y2, lat)) - y1)) / (y2 - y1) ? 'TX' : 'LA';
}
/** The region id the rules go by: the state's own id west of Florida, else the app's region. w: a region id or { region, lon, lat }. */
export function regionFor(w) {
  if (!w || typeof w !== 'object') return w;
  return stateAt(w.lon, w.lat) || w.region;
}

const nm = (a, b) => Math.hypot((a.lon - b.lon) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), a.lat - b.lat) * 60;
/** 'state' | 'federal' | 'line' (within a mile of it: count both) for this fish at a point, or null when we have no lines or no point. */
function waterAt(st, id, lon, lat) {
  if (!waters || !Number.isFinite(lon)) return null;
  const mine = (x, y) => Object.values(waters.states).some((s) => inside(REEF.has(id) ? s.reef : s.all, x, y)) || (x > AL_FL && y > (REEF.has(id) ? 30.13 : 30.23)); // Florida's own strip
  const here = mine(lon, lat), dy = NEAR_NM / 60, dx = dy / Math.cos(lat * Math.PI / 180);
  for (let k = 0; k < 16; k++) if (mine(lon + dx * Math.cos(k * Math.PI / 8), lat + dy * Math.sin(k * Math.PI / 8)) !== here) return 'line';
  return here ? 'state' : 'federal';
}

/** Within a mile of the Florida line on a point in Alabama: 'FL'. On the Florida side of Perdido Bay within a mile of Alabama: 'AL'. */
function nextDoor(st, lon, lat) {
  if (!Number.isFinite(lon) || (st && st !== 'AL')) return null;
  if (!inPerdido(lon, lat)) return st && (AL_FL - lon) * 60 * Math.cos(lat * Math.PI / 180) < NEAR_NM ? 'FL' : null;
  if (!waters) return st ? 'FL' : 'AL';
  const dy = 1.5 / 60, // the middle of the bay is only known by whose shore is nearer
    dx = dy / Math.cos(lat * Math.PI / 180);
  for (let k = 0; k < 16; k++) if (inside(waters.states.AL.all, lon + dx * Math.cos(k * Math.PI / 8), lat + dy * Math.sin(k * Math.PI / 8)) !== (st === 'AL')) return st ? 'FL' : 'AL';
  return null;
}
const COAST = ['TX', 'LA', 'MS', 'AL', 'FL'];

/**
 * Null when only Florida's rules count. Else { st, land, water, near, pass }.
 * st: the state the spot is in or off ('FL' when a boat fishing there goes home to another state). land: the state it goes home to, or null when
 * nothing near is picked. water: see waterAt. near: a state right next door that counts too. pass: the states whose water it may cross on the way.
 */
export function gulf(id, w) {
  const o = w && typeof w === 'object' ? w : { region: w }, point = Number.isFinite(o.lon);
  let st = stateAt(o.lon, o.lat, id) || (STATES[o.region] ? o.region : null);
  const near = point ? nextDoor(st, o.lon, o.lat) : null, to = point && (st || o.lon < -84) ? landing() : null;
  const land = to && nm(to, o) <= LAND_NM ? stateAt(to.lon, to.lat) || 'FL' : null;
  if (!st) { if (!near && (!land || land === 'FL')) return null; st = 'FL'; }
  if (!rules) loadStates();
  const a = COAST.indexOf(st), b = COAST.indexOf(land || st);
  return { st, land, near, water: st === 'FL' ? null : waterAt(st, id, o.lon, o.lat), pass: COAST.filter((s, k) => s !== 'FL' && s !== land && k >= Math.min(a, b) && k <= Math.max(a, b)), at: o };
}

// Federal closed areas (data/closed-areas.json): runs the real hot spot worker and checks that
// snapper-grouper fish score 0 inside the North Florida MPA and Oculina, Gulf fish score 0 in
// Steamboat Lumps / Madison-Swanson, The Edges only Jan-Apr, and wahoo/tuna are untouched; Florida Keys
// sanctuary no-take zones (SPAs, ecological reserves) close every fish and their reefs never get a ring.
// The Dry Tortugas National Park Research Natural Area (NPS no-take) closes every fish; Garden Key stays open.
// Run: node dev/closed-areas-check.mjs
import { readFileSync } from 'node:fs';
import { GRID, packStructures } from '../js/hotspot-engine.js';
import { compileClosedAreas, areaIndexAt, areaCloses, areaLabel } from '../js/closed-areas.js';

const root = new URL('../', import.meta.url);
let lastMsg = null;
globalThis.postMessage = (m) => { lastMsg = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { lastMsg = null; globalThis.onmessage({ data: m }); if (lastMsg?.type === 'error') throw new Error(lastMsg.message); return lastMsg; };
const J = (f) => JSON.parse(readFileSync(new URL(f, root)));
const rules = J('data/hotspot-rules.json'), areas = J('data/closed-areas.json');
const dh = J('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
const S = packStructures(J('data/structures.json'), J('data/reef-fill.json'));
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S, closedAreas: areas });
send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });

const W = GRID.width;
const box = (id) => { const a = areas.areas.find((x) => x.id === id); const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
function maxIn(id, sp, month, pad = 0) {
  const [w, s, e, n] = box(id);
  const { score } = send({ type: 'score', ids: [sp], month });
  let mx = 0;
  for (let y = Math.round((GRID.north - n - pad) / GRID.step); y <= Math.round((GRID.north - s + pad) / GRID.step); y++)
    for (let x = Math.round((w - pad - GRID.west) / GRID.step); x <= Math.round((e + pad - GRID.west) / GRID.step); x++) {
      const lon = GRID.west + x * GRID.step, lat = GRID.north - y * GRID.step;
      const inside = lon > w + 0.011 && lon < e - 0.011 && lat > s + 0.011 && lat < n - 0.011;
      if (pad ? !inside : inside) mx = Math.max(mx, score[y * W + x]);
    }
  return mx;
}
let fail = 0;
const check = (label, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} (${got})`); if (!ok) fail++; };
check('red snapper Dec inside North Florida MPA = 0', maxIn('north_florida_mpa', 'red_snapper', 12) === 0, maxIn('north_florida_mpa', 'red_snapper', 12));
check('vermilion Dec inside North Florida MPA = 0', maxIn('north_florida_mpa', 'vermilion_snapper', 12) === 0, maxIn('north_florida_mpa', 'vermilion_snapper', 12));
check('red snapper still scores just outside the MPA', maxIn('north_florida_mpa', 'red_snapper', 12, 0.15) > 0, maxIn('north_florida_mpa', 'red_snapper', 12, 0.15));
check('wahoo Dec inside North Florida MPA still scores (trolling allowed)', maxIn('north_florida_mpa', 'wahoo', 12) > 0, maxIn('north_florida_mpa', 'wahoo', 12));
check('red snapper inside Oculina closed area = 0', maxIn('oculina_eca', 'red_snapper', 6) === 0, maxIn('oculina_eca', 'red_snapper', 6));
check('red grouper Dec inside Steamboat Lumps = 0', maxIn('steamboat_lumps', 'red_grouper', 12) === 0, maxIn('steamboat_lumps', 'red_grouper', 12));
check('king mackerel inside Madison-Swanson = 0 (all but HMS)', maxIn('madison_swanson', 'king_mackerel', 4) === 0, maxIn('madison_swanson', 'king_mackerel', 4));
const exp = send({ type: 'explain', lon: -80.13, lat: 30.40, ids: ['red_snapper', 'wahoo'], month: 12 });
check('tap inside North Florida MPA names the area and red snapper', exp.closed?.name === 'North Florida MPA' && exp.closed.ids.includes('red_snapper') && !exp.closed.ids.includes('wahoo'), JSON.stringify(exp.closed?.ids));
const edges = (m) => send({ type: 'explain', lon: -85.0, lat: 28.5, ids: ['red_grouper'], month: m }).closed?.ids.length || 0;
check('The Edges closes red grouper in March, not in July', edges(3) === 1 && edges(7) === 0, `${edges(3)}/${edges(7)}`);

// ---- Florida Keys National Marine Sanctuary no-take zones (all fish, all year)
const CA = compileClosedAreas(areas, rules);
const kIdx = (id) => CA.areas.findIndex((a) => a.id === id);
function maxInPoly(id, sp, month) {
  const k = kIdx(id), [w, s, e, n] = CA.areas[k].bbox;
  const { score, ring } = send({ type: 'score', ids: [sp], month });
  let mx = 0, cells = 0;
  for (let y = Math.floor((GRID.north - n) / GRID.step); y <= Math.ceil((GRID.north - s) / GRID.step); y++)
    for (let x = Math.floor((w - GRID.west) / GRID.step); x <= Math.ceil((e - GRID.west) / GRID.step); x++) {
      if (areaIndexAt(CA, GRID.west + x * GRID.step, GRID.north - y * GRID.step) !== k) continue;
      cells++; mx = Math.max(mx, score[y * W + x]);
    }
  let ringed = 0;
  for (let j = 0; j < S.n; j++) if (ring[j] > 0 && areaIndexAt(CA, S.lon[j], S.lat[j]) === k) ringed++;
  return { mx, cells, ringed };
}
const keysAreas = areas.areas.filter((a) => a.id.startsWith('fknms_') && !a.id.startsWith('fknms_wma_'));
check('Keys no-take zones loaded (SPAs, Western Sambo, Tortugas North/South)', keysAreas.length >= 20 && ['fknms_western_sambo_ecological_reserve', 'fknms_tortugas_north_ecological_reserve', 'fknms_tortugas_south_ecological_reserve', 'fknms_carysfort_reef_sanctuary_preservation_area'].every((id) => kIdx(id) >= 0), keysAreas.length);
check('every Keys zone cites its source and date', keysAreas.every((a) => a.rule === 'all_fish' && /2026/.test(a.cite) && /arcgis\.com/.test(a.source || '')), '');
for (const id of ['fknms_carysfort_reef_sanctuary_preservation_area', 'fknms_western_sambo_ecological_reserve', 'fknms_looe_key_sanctuary_preservation_area']) {
  const m = maxInPoly(id, 'mutton_snapper', 12);
  check(`mutton snapper Dec inside ${CA.areas[kIdx(id)].name} = 0, no ring on its reefs`, m.mx === 0 && m.ringed === 0, `${m.cells} cells, max ${m.mx}, ${m.ringed} rings`);
}
// waters nobody may enter (Everglades, sanctuary wildlife areas) and the two paddle-only bays, added Dec 29, 2026
const shut = areas.areas.filter((a) => /^(ever_|fknms_wma_)/.test(a.id));
check('no-entry and paddle-only waters loaded, each with source and date', shut.length >= 20 && shut.every((a) => ['no_entry', 'paddle_only'].includes(a.rule) && /2026/.test(a.cite) && a.source), shut.length);
for (const [name, lon, lat] of [['Little Madeira Bay', -80.63, 25.185], ['Joe Bay', -80.56, 25.225]]) {
  const k = areaIndexAt(CA, lon, lat);
  check(`${name}: snook, redfish and tarpon closed all year`, k >= 0 && CA.areas[k].name === name && [1, 7].every((m) => ['common_snook', 'red_drum', 'tarpon'].every((f) => areaCloses(CA, k, f, m))), k >= 0 ? CA.areas[k].name : 'open');
}
check('the January 19, 2027 anchoring ban is on 12 sanctuary zones and no zone still says "tightening"', areas.areas.filter((a) => /January 19, 2027/.test(a.text)).length === 12 && !areas.areas.some((a) => /tightening/.test(a.text)), '');
const tn = maxInPoly('fknms_tortugas_north_ecological_reserve', 'yellowtail_snapper', 6);
check('yellowtail inside Tortugas North Ecological Reserve = 0', tn.cells > 0 && tn.mx === 0, `${tn.cells} cells, max ${tn.mx}`);
const tw = maxInPoly('fknms_tortugas_north_ecological_reserve', 'wahoo', 12);
check('wahoo inside Tortugas North = 0 too (no-take covers every fish)', tw.mx === 0, tw.mx);
const car = CA.areas[kIdx('fknms_carysfort_reef_sanctuary_preservation_area')];
const cx = car.ring.reduce((a, p) => a + p[0], 0) / car.ring.length, cy = car.ring.reduce((a, p) => a + p[1], 0) / car.ring.length;
const ec = send({ type: 'explain', lon: cx, lat: cy, ids: ['mutton_snapper', 'wahoo'], month: 12 });
check('tap inside Carysfort SPA names it and closes mutton snapper and wahoo', /Carysfort/.test(ec.closed?.name || '') && ec.closed.ids.length === 2 && ec.results.length === 0, JSON.stringify(ec.closed?.ids));
// mutton snapper still lights reefs just outside the Keys zones
const { score: ms, ring: mr } = send({ type: 'score', ids: ['mutton_snapper'], month: 12 });
let keysOut = 0, keysRings = 0;
for (let y = Math.round((GRID.north - 25.4) / GRID.step); y <= Math.round((GRID.north - 24.4) / GRID.step); y++)
  for (let x = Math.round((-82.0 - GRID.west) / GRID.step); x <= Math.round((-80.1 - GRID.west) / GRID.step); x++) if (ms[y * W + x] > 0) keysOut++;
for (let j = 0; j < S.n; j++) if (mr[j] > 0 && S.lat[j] < 25.4 && S.lon[j] > -82) keysRings++;
check('mutton snapper Dec still shows on Keys reefs outside the no-take zones', keysOut > 100 && keysRings > 10, `${keysOut} cells, ${keysRings} rings`);
// small zones: tap Molasses Reef SPA (smaller than one grid cell) and every Keys zone's own cell
const mol = send({ type: 'explain', lon: -80.3751, lat: 25.0091, ids: ['mutton_snapper'], month: 12 });
check('tap on Molasses Reef (small SPA) closes mutton snapper', /Molasses/.test(mol.closed?.name || '') && mol.results.length === 0, mol.closed?.name || 'open');
let missed = [];
for (const a of keysAreas) {
  const k = kIdx(a.id);
  const v = a.ring.find((p) => true);
  // centre of the grid cell holding one zone corner: a tap there must name a closed area
  const lon = GRID.west + Math.round((v[0] - GRID.west) / GRID.step) * GRID.step, lat = GRID.north - Math.round((GRID.north - v[1]) / GRID.step) * GRID.step;
  const r = send({ type: 'explain', lon, lat, ids: ['mutton_snapper'], month: 12 });
  if (!r.closed) missed.push(a.id);
}
check('every Keys zone closes at least the grid cell around its corners', missed.length === 0, missed.length ? missed.join(', ') : `${keysAreas.length} zones`);
// Dry Tortugas National Park Research Natural Area (NPS no-take, 36 CFR 7.27), outline from the NOAA MPA Inventory
const rnaId = 'drto_research_natural_area', rna = areas.areas.find((a) => a.id === rnaId);
check('Dry Tortugas RNA loaded, closes all fish, cites 36 CFR 7.27 and its NOAA source', rna && rna.rule === 'all_fish' && !rna.months && /36 CFR 7\.27/.test(rna.cite) && /2026/.test(rna.cite) && /arcgis\.com/.test(rna.source || '') && rna.text.length > 40, rna ? rna.ring.length + ' vertices' : 'missing');
const rr = send({ type: 'explain', lon: -82.93, lat: 24.68, ids: ['red_grouper', 'yellowtail_snapper', 'wahoo'], month: 6 });
check('tap inside the Dry Tortugas RNA closes red grouper, yellowtail and wahoo', /Research Natural Area/.test(rr.closed?.name || '') && rr.closed.ids.length === 3 && rr.results.length === 0, JSON.stringify(rr.closed?.ids));
check('Garden Key (Fort Jefferson) circle is outside the RNA (cut-out kept)', areaIndexAt(CA, -82.8725, 24.6280) !== kIdx(rnaId) && areaIndexAt(CA, -82.93, 24.68) === kIdx(rnaId), `${areaIndexAt(CA, -82.8725, 24.6280)}`);
const rg = maxInPoly(rnaId, 'red_grouper', 6);
check('red grouper Jun inside the Dry Tortugas RNA = 0, no ring on its reefs', rg.cells > 0 && rg.mx === 0 && rg.ringed === 0, `${rg.cells} cells, max ${rg.mx}, ${rg.ringed} rings`);
// new zones (Dry Tortugas RNA) cover grid cells: one cell centre inside, and the cell at its first corner names a closed area
const newZones = [rnaId];
const thin = newZones.filter((id) => { const k = kIdx(id), [w, s, e, n] = CA.areas[k].bbox;
  for (let y = Math.floor((GRID.north - n) / GRID.step); y <= Math.ceil((GRID.north - s) / GRID.step); y++)
    for (let x = Math.floor((w - GRID.west) / GRID.step); x <= Math.ceil((e - GRID.west) / GRID.step); x++)
      if (areaIndexAt(CA, GRID.west + x * GRID.step, GRID.north - y * GRID.step) === k) return false;
  return true; });
const cornerMiss = newZones.filter((id) => { const v = CA.areas[kIdx(id)].ring[0];
  const lon = GRID.west + Math.round((v[0] - GRID.west) / GRID.step) * GRID.step, lat = GRID.north - Math.round((GRID.north - v[1]) / GRID.step) * GRID.step;
  return !send({ type: 'explain', lon, lat, ids: ['mutton_snapper'], month: 12 }).closed; });
check('every new zone covers at least one grid cell and closes the cell at its corner', thin.length === 0 && cornerMiss.length === 0, [...thin, ...cornerMiss].join(', ') || `${newZones.length} zone(s)`);
// map label from the area's own months (The Edges Jan-Apr, no months = name only)
check('closed-area map labels come from each area\'s months', areaLabel(areas.areas.find((a) => a.id === 'the_edges')) === 'The Edges (Jan-Apr)' && areaLabel({ name: 'X', months: [5, 6, 7, 8, 9, 10] }) === 'X (May-Oct)' && areaLabel({ name: 'Y', months: null }) === 'Y', '');
// Madison-Swanson / Steamboat Lumps: no trolling window since Aug 20, 2021 (86 FR 38418)
check('king mackerel inside Steamboat Lumps = 0 in July too (no summer trolling exception)', maxIn('steamboat_lumps', 'king_mackerel', 7) === 0, maxIn('steamboat_lumps', 'king_mackerel', 7));

// ---- FWC seasonal closures: every fish, only in the closed months; corner points as FWC lists them
const FWC = [
  ['western_dry_rocks', [4, 5, 6, 7], [[24, 26.217, 81, 57.007], [24, 25.676, 81, 57.002], [24, 25.686, 81, 55.489], [24, 26.227, 81, 55.493]]],
  ['biscayne_bonefish', [3, 4, 5], [[25, 27.895, 80, 8.8], [25, 27.588, 80, 7.395], [25, 26.62, 80, 7.687], [25, 26.922, 80, 9.1]]],
];
const allIds = rules.species.filter((s) => !s.infoOnly && !s.info_only).map((s) => s.id);
for (const [id, months, pts] of FWC) {
  const a = areas.areas.find((x) => x.id === id), k = kIdx(id);
  check(`${id}: corners match FWC, cites the rule and its FWC page`, a && a.ring.length === 5 && pts.every(([d1, m1, d2, m2], i) => Math.abs(a.ring[i][1] - d1 - m1 / 60) < 2e-6 && Math.abs(-a.ring[i][0] - d2 - m2 / 60) < 2e-6) && /68B-/.test(a.cite) && /myfwc\.com/.test(a.source), a?.cite);
  const lon = a.ring.slice(0, 4).reduce((t, p) => t + p[0], 0) / 4, lat = a.ring.slice(0, 4).reduce((t, p) => t + p[1], 0) / 4;
  const by = {};
  let ringed = 0, openMax = 0, shutMax = 0;
  for (let m = 1; m <= 12; m++) {
    const r = send({ type: 'explain', lon, lat, ids: allIds, month: m });
    by[m] = r.closed?.ids.length || 0;
    if (months.includes(m)) by[m] = by[m] > 50 && r.results.length === 0 ? 'shut' : 'LEAK';
    const s = send({ type: 'score', ids: ['mutton_snapper', 'gray_snapper', 'permit', 'bonefish', 'yellowtail_snapper'].filter((x) => allIds.includes(x)), month: m });
    let mx = 0;
    const [w, so, e, n] = CA.areas[k].bbox;
    for (let y = Math.floor((GRID.north - n) / GRID.step); y <= Math.ceil((GRID.north - so) / GRID.step); y++)
      for (let x = Math.floor((w - GRID.west) / GRID.step); x <= Math.ceil((e - GRID.west) / GRID.step); x++)
        if (areaIndexAt(CA, GRID.west + x * GRID.step, GRID.north - y * GRID.step) === k) mx = Math.max(mx, s.score[y * W + x]);
    if (months.includes(m)) { shutMax = Math.max(shutMax, mx); for (let j = 0; j < S.n; j++) if (s.ring[j] > 0 && areaIndexAt(CA, S.lon[j], S.lat[j]) === k) ringed++; } else openMax = Math.max(openMax, mx);
  }
  check(`${id}: a tap closes every fish in months ${months.join(',')} and none in the others`, Object.entries(by).every(([m, v]) => v === (months.includes(+m) ? 'shut' : 0)), JSON.stringify(by));
  check(`${id}: no score or ring inside while closed`, shutMax === 0 && ringed === 0, `max ${shutMax}, ${ringed} rings`);
  check(`${id}: still scores in the open months`, openMax > 0, openMax);
}
check('map labels show the closed months', areaLabel(areas.areas.find((a) => a.id === 'western_dry_rocks')) === 'Western Dry Rocks (Apr-Jul)' && areaLabel(areas.areas.find((a) => a.id === 'biscayne_bonefish')) === 'Biscayne NP bonefish area (Mar-May)', '');

if (fail) { console.log(`${fail} failed`); process.exit(1); }
console.log('all closed-area checks passed');

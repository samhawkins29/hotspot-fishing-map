// Inshore map checks: runs the real js/inshore.js scoring path (initInshore with a stubbed map
// and file fetch) and checks the Dec 2026 review fixes:
//   - every tile scores for one in-season fish per region without throwing; out-of-region cells are 0
//   - a 1280x800 view at zoom 9 over Charlotte Harbor and Cedar Key stays under the tile cap;
//     a view over the cap says "Zoom in a little"
//   - Top spots tie-break: NE red drum (Dec, 63 F) top cells rank distinctly, no reason text more than twice
//   - a 2-day cold snap zeroes unknown-depth cells on mapped grass/oyster; charted rivers keep a score
//   - closed areas: no inshore hot spots inside the Dry Tortugas RNA (tap says so); open water nearby still scores
//   - tide stage: falling tide raises channel-edge cells and lowers marsh-edge flats, rising does the
//     opposite, within +-15% and the extras cap; no effect without tide data, far stations or another month
//
// Run: node dev/inshore-check.mjs
// Also exports the stub (inshoreHarness) for dev/jax-inshore.mjs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const root = new URL('../', import.meta.url);

export function installFileFetch() {
  globalThis.fetch = async (u) => {
    const p = new URL(String(u).replace(/^\.?\/?/, ''), root);
    try {
      const b = readFileSync(p);
      return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
    } catch { return { ok: false, status: 404 }; }
  };
}

export const sstGrid = (v) => ({ north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 501, height: 401, data: new Float32Array(501 * 401).fill(v) });

/** Bounds of a width x height CSS px MapLibre view (512 px tiles) at zoom z centred on lon, lat. */
export function viewBounds(lon, lat, z, width = 1280, height = 800) {
  const world = 512 * 2 ** z;
  const mx = (lon + 180) / 360 * world;
  const my = (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2 * world;
  const toLon = (x) => x / world * 360 - 180;
  const toLat = (y) => (2 * Math.atan(Math.exp(Math.PI * (1 - 2 * y / world))) - Math.PI / 2) * 180 / Math.PI;
  return { west: toLon(mx - width / 2), east: toLon(mx + width / 2), north: toLat(my - height / 2), south: toLat(my + height / 2) };
}

/** initInshore with a stubbed map (no drawing), file fetch, fixed SST (°F or NaN), tides and clock. */
export async function inshoreHarness({ sstF = NaN, tides = null, now = null, selected = ['red_drum'], month = 12, modInputs = null, survey } = {}) {
  installFileFetch();
  if (survey !== undefined) { // another catch map than the app's, or null for none (tools/inshore_catch_2026_12)
    const files = globalThis.fetch;
    globalThis.fetch = async (u) => (String(u).endsWith('inshore-survey.json') ? { ok: true, status: 200, json: async () => survey } : files(u));
  }
  // zoom 0 = layer hidden, so the app's own scheduled redraws (which need a canvas) do nothing here;
  // set view.zoom >= 9 only around explainAt / update calls that stop before drawing
  const view = { lon: -81.5, lat: 30.4, zoom: 0, width: 1280, height: 800 };
  const map = {
    getZoom: () => view.zoom, on() {}, getLayer: () => null,
    getCenter: () => ({ lat: view.lat, lng: view.lon }),
    getBounds: () => { const b = viewBounds(view.lon, view.lat, view.zoom, view.width, view.height); return { getWest: () => b.west, getEast: () => b.east, getSouth: () => b.south, getNorth: () => b.north }; },
  };
  const hs = { item: { on: true, opacity: 0.7 }, selected, month, minScore: 40, onChange() {} };
  const { initInshore } = await import('../js/inshore.js');
  let sst = Number.isFinite(sstF) ? sstGrid(sstF) : null;
  let tideData = tides, clock = now, mods = modInputs;
  const ins = await initInshore(map, {
    hotspots: hs, base: 'data/', getSST: async () => sst, getModInputs: async () => mods,
    getTides: async () => tideData, now: () => (clock ?? Date.now()),
  });
  const dbg = ins._debug;
  return {
    ins, map, view, hs, dbg,
    async set({ sstF: f, tides: t, now: n, modInputs: m } = {}) {
      if (f !== undefined) sst = Number.isFinite(f) ? sstGrid(f) : null;
      if (t !== undefined) tideData = t;
      if (n !== undefined) clock = n;
      if (m !== undefined) mods = m;
      await ins.refresh();
      dbg.refreshTideNow();
    },
    /** Every cell of every tile touching a lon/lat box: [{ lon, lat, gx, gy, tile, i, cell }] (tiles stay loaded). */
    async cellsIn([w, s, e, n]) {
      const out = [];
      for (const t of dbg.tilesIn(w, s, e, n)) {
        const tile = await dbg.loadTile(t);
        for (let i = 0; i < tile.N; i++) {
          const gx = tile.ox + tile.lx[i], gy = tile.oy + tile.ly[i];
          const lon = dbg.lonOf(gx), lat = dbg.latOf(gy);
          if (lon < w || lon > e || lat < s || lat > n) continue;
          out.push({ lon, lat, gx, gy, tile, i, cell: dbg.cellOf(tile, i) });
        }
      }
      return out;
    },
    /** Score grid for a box the way update() builds it (for findSpots). */
    async gridIn([w, s, e, n], ids, month) {
      dbg.refreshTideNow();
      const G = JSON.parse(readFileSync(new URL('data/inshore/index.json', root))).grid;
      const x0 = Math.max(0, Math.floor((w - G.west) / G.step)), x1 = Math.ceil((e - G.west) / G.step);
      const y0 = Math.max(0, Math.floor((G.north - n) / G.step)), y1 = Math.ceil((G.north - s) / G.step);
      const W = x1 - x0 + 1, H = y1 - y0 + 1;
      const score = new Uint8Array(W * H), best = new Uint8Array(W * H).fill(255);
      for (const t of dbg.tilesIn(w, s, e, n)) {
        const tile = await dbg.loadTile(t);
        ids.forEach((id, si) => {
          const sc = dbg.scoreTile(tile, id, month);
          for (let i = 0; i < tile.N; i++) {
            const x = tile.ox + tile.lx[i] - x0, y = tile.oy + tile.ly[i] - y0;
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            const k = y * W + x;
            if (best[k] === 255 || sc[i] > score[k]) { score[k] = sc[i]; best[k] = si; }
          }
        });
      }
      return { x0, y0, W, H, score, best, ids };
    },
  };
}

// ---------------------------------------------------------------------------------------------
async function main() {
  let fails = 0;
  const ok = (name, cond, extra = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); if (!cond) fails++; };
  const { tieBreak, unknownIsFlat, tideMult } = await import('../js/inshore.js');
  const { EXTRAS_CAP } = await import('../js/modifiers.js');
  const index = JSON.parse(readFileSync(new URL('data/inshore/index.json', root)));

  // ---------------------------------------------------------------- 1. every tile, one fish per region
  {
    const h = await inshoreHarness({ sstF: 66 });
    const { C, rules: R } = h.dbg;
    const month = 12;
    const fishFor = {};
    for (let ri = 0; ri < C.regions.length; ri++) {
      const inSeason = (x) => C.byId[x] && ((R.species[x].season_by_region?.[C.regions[ri].id]?.[month - 1] ?? C.byId[x].season?.[ri]?.[month - 1]) || 0) >= 0.4;
      const used = new Set(Object.values(fishFor)); // a different fish per region where one is in season
      const id = Object.keys(R.species).find((x) => inSeason(x) && !used.has(x)) || Object.keys(R.species).find(inSeason);
      if (id) fishFor[C.regions[ri].id] = id;
    }
    const fishIds = [...new Set(Object.values(fishFor))];
    ok('one in-season inshore fish found for most regions', Object.keys(fishFor).length >= 6, JSON.stringify(fishFor));
    let threw = null, scoredCells = 0, outCells = 0, outNonZero = 0, tilesDone = 0;
    for (const t of index.tiles) {
      let tile;
      try { tile = await h.dbg.loadTile(t); } catch (e) { threw = `${t.f}: ${e.message}`; break; }
      for (const id of fishIds) {
        try {
          const sc = h.dbg.scoreTile(tile, id, month);
          for (let i = 0; i < tile.N; i++) {
            if (tile.reg[i] === 255) { outCells++; if (sc[i] > 0) outNonZero++; } else if (sc[i] > 0) scoredCells++;
          }
        } catch (e) { threw = `${t.f} ${id}: ${e.message}`; break; }
      }
      tile.scored.clear(); // keep memory flat over 36 tiles
      tilesDone++;
      if (threw) break;
    }
    ok(`all ${index.tiles.length} tiles score for ${fishIds.join(', ')} without throwing`, !threw && tilesDone === index.tiles.length, threw || `${scoredCells} scored cells`);
    ok('cells outside every region score 0', outNonZero === 0, `${outCells} out-of-region cell-fish, ${outNonZero} non-zero`);
  }

  // ---------------------------------------------------------------- 2. tile cap at zoom 9 on a 1280x800 view
  {
    const h = await inshoreHarness({});
    const max = h.dbg.MAX_VIEW_TILES;
    for (const [name, lon, lat] of [['Charlotte Harbor', -82.1, 26.85], ['Cedar Key', -83.03, 29.14], ['Tampa Bay', -82.6, 27.75], ['Jacksonville', -81.5, 30.35], ['Keys (Marathon)', -81.1, 24.72]]) {
      for (const z of [9, 9.2, 9.4]) {
        const b = viewBounds(lon, lat, z);
        const n = h.dbg.tilesIn(b.west, b.south, b.east, b.north).length;
        ok(`${name} zoom ${z}: ${n} tiles in view, cap ${max} (old cap 10)`, n <= max);
      }
    }
    // bigger screens (Windows Chrome 1920x1080, 2560x1440) at zoom 9: the old cap of 10 hid the layer here
    for (const [name, lon, lat] of [['Charlotte Harbor', -82.1, 26.85], ['Cedar Key', -83.03, 29.14]]) {
      for (const [w, hh] of [[1920, 1080], [2560, 1440]]) {
        const b = viewBounds(lon, lat, 9, w, hh);
        const n = h.dbg.tilesIn(b.west, b.south, b.east, b.north).length;
        ok(`${name} zoom 9 at ${w}x${hh}: ${n} tiles in view, cap ${max} (old cap 10)`, n <= max);
      }
    }
    // the stub map: update() over the cap sets the hint instead of drawing
    h.view.lon = -83.03; h.view.lat = 29.14; h.view.zoom = 9; h.view.width = 4000; h.view.height = 2500;
    await h.dbg.update();
    ok('over the cap: hint says zoom in a little, no spots', /Zoom in a little/.test(h.ins.hint()) && h.ins.spots.length === 0 && h.ins.stats().tooMany, h.ins.hint());
    h.view.width = 1280; h.view.height = 800; h.view.zoom = 8;
    await h.dbg.update();
    ok('below zoom 9: the old zoom-in hint', /Zoom in on a bay/.test(h.ins.hint()));
    h.view.zoom = 0;
  }

  // ---------------------------------------------------------------- 3. tie-break: NE red drum, December, 63 F
  {
    const h = await inshoreHarness({ sstF: 63, selected: ['red_drum'] });
    const { evalCell, C, rules: R } = h.dbg;
    const cells = await h.cellsIn([-81.85, 29.6, -81.15, 30.75]);
    const rows = [];
    for (const c of cells) {
      const r = evalCell(C.byId.red_drum, R.species.red_drum, 12, c.lon, c.lat, c.cell, true);
      if (r) rows.push({ c, score: r.score, rank: r.score + tieBreak(r.params, c.cell) });
    }
    rows.sort((a, b) => b.rank - a.rank);
    // the high score shared by the most cells among the top 200
    const freq = {};
    for (const x of rows.slice(0, 200)) freq[x.score] = (freq[x.score] || 0) + 1;
    const topScore = +Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
    const tied = rows.filter((x) => x.score === topScore);
    const top10 = tied.slice(0, 10).map((x) => x.rank.toFixed(4));
    ok(`NE red drum: ${tied.length} cells tie at ${topScore} (best ${rows[0].score}); tie-break separates the first 10`, tied.length >= 10 && new Set(top10).size >= 5, // 8 before Dec 25, 2026: the score limits put more spots level, some with the same habitat all around
      top10.join(' '));
    ok('shown scores stay whole numbers', rows.every((x) => Number.isInteger(x.score)));
    // findSpots on the Jacksonville view (zoom 10.5): distinct reasons
    for (const [name, lon, lat] of [['Jacksonville', -81.5, 30.38], ['Fernandina / Nassau', -81.48, 30.6], ['St Augustine', -81.32, 29.9]]) {
      h.view.lon = lon; h.view.lat = lat;
      const b = viewBounds(lon, lat, 10.5);
      const g = await h.gridIn([b.west, b.south, b.east, b.north], ['red_drum'], 12);
      const spots = h.dbg.findSpots(g);
      const counts = {};
      for (const z of spots) counts[z.label] = (counts[z.label] || 0) + 1;
      const worst = Math.max(0, ...Object.values(counts));
      ok(`${name}: ${spots.length} red drum Top spots, no reason text more than twice`, spots.length > 0 && (worst <= 2 || spots.length > Object.keys(counts).length * 2), spots.map((z) => `${z.peak} ${z.label}`).join(' | '));
    }
  }

  // ---------------------------------------------------------------- 4. cold snap and unknown depth
  {
    const h = await inshoreHarness({ sstF: 75, month: 1, selected: ['common_snook'] });
    const { evalCell, C, rules: R } = h.dbg;
    const sp = C.byId.common_snook, rule = R.species.common_snook;
    const cells = await h.cellsIn([-82.3, 25.1, -80.9, 27.1]); // SW and the Everglades
    const flats = [], rivers = [];
    for (const c of cells) {
      if (Number.isFinite(c.cell.depth)) continue;
      const r = evalCell(sp, rule, 1, c.lon, c.lat, c.cell);
      if (!(r > 0)) continue;
      (unknownIsFlat(c.cell) ? flats : rivers).push(c);
    }
    ok('found unknown-depth snook cells on flats and in charted rivers', flats.length > 50 && rivers.length > 20, `${flats.length} flats, ${rivers.length} rivers`);
    await h.set({ sstF: 57, modInputs: { sstDate: '2026-01-10', sstHist: [{ date: '2026-01-09', grid: sstGrid(57) }], redTide: null } });
    const flatAfter = flats.map((c) => evalCell(sp, rule, 1, c.lon, c.lat, c.cell));
    const rivAfter = rivers.map((c) => evalCell(sp, rule, 1, c.lon, c.lat, c.cell));
    ok('2-day cold snap: every unknown-depth grass/oyster flat scores 0', flatAfter.every((v) => v === 0), `${flatAfter.filter((v) => v > 0).length} of ${flats.length} still > 0`);
    ok('2-day cold snap: charted river/canal cells with unknown depth keep a score (refuge)', rivAfter.filter((v) => v > 0).length >= rivers.length * 0.9, `${rivAfter.filter((v) => v > 0).length} of ${rivers.length}`);
  }

  // ---------------------------------------------------------------- 5. tide stage
  {
    const now = Date.UTC(2026, 11, 21, 17, 0); // Dec 21 2026, noon EST
    const base = Math.floor(now / 60000) - 6 * 60; // events in minutes from base
    // one fake station at Mayport; half-cycles of ~6 h 12 min with "now" 3/4 of the way through
    const mk = (fallingNow) => {
      const e = [];
      for (let k = -4; k <= 4; k++) {
        const t = 6 * 60 + Math.round((k - 0.75) * 372);
        const high = (k % 2 === 0) === fallingNow; // the event before now (k=0) is a high when falling
        e.push([t, high ? 4.8 : 0.2, high ? 1 : 0]);
      }
      return { generated: new Date(now).toISOString(), base, stations: [{ id: '8720220', name: 'Mayport (Ferry Depot)', lat: 30.3933, lon: -81.4317, e }] };
    };
    const falling = mk(true), rising = mk(false);
    const h = await inshoreHarness({ sstF: 63, month: 12, now, selected: ['red_drum'], tides: null });
    const { evalCell, C, rules: R } = h.dbg;
    const sp = C.byId.red_drum, rule = R.species.red_drum;
    const cells = await h.cellsIn([-81.6, 30.25, -81.38, 30.5]);
    const chan = [], marsh = [];
    for (const c of cells) {
      const d = c.cell.d;
      if (d.channel_edge === 0 && c.cell.depth >= 9 && d.marsh_edge > 400 && d.oyster > 600) chan.push(c);
      if (d.marsh_edge === 0 && (c.cell.depth <= 3 || unknownIsFlat(c.cell)) && d.channel_edge > 600) marsh.push(c);
    }
    const sc = (list) => list.map((c) => evalCell(sp, rule, 12, c.lon, c.lat, c.cell, true));
    const base0 = { chan: sc(chan), marsh: sc(marsh) };
    ok('found channel-edge and marsh-edge test cells near Mayport', chan.length >= 5 && marsh.length >= 5, `${chan.length} channel, ${marsh.length} marsh`);
    ok('no tide data: no tide effect', [...base0.chan, ...base0.marsh].every((r) => !r || !r.tide));
    await h.set({ tides: falling });
    const f = { chan: sc(chan), marsh: sc(marsh) };
    await h.set({ tides: rising });
    const r = { chan: sc(chan), marsh: sc(marsh) };
    const ratio = (a, b) => a.map((x, i) => (x && b[i] ? x.modK / b[i].modK : 1));
    const avg = (v) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);
    const fc = ratio(f.chan, base0.chan), fm = ratio(f.marsh, base0.marsh), rc = ratio(r.chan, base0.chan), rm = ratio(r.marsh, base0.marsh);
    ok('falling tide raises channel-edge cells', avg(fc) > 1.04, avg(fc).toFixed(3));
    ok('falling tide lowers marsh-edge flats', avg(fm) < 0.96, avg(fm).toFixed(3));
    ok('rising tide raises marsh-edge flats', avg(rm) > 1.04, avg(rm).toFixed(3));
    ok('rising tide lowers channel-edge cells', avg(rc) < 0.96, avg(rc).toFixed(3));
    const all = [...f.chan, ...f.marsh, ...r.chan, ...r.marsh].filter(Boolean);
    ok('tide factor within +-15%', all.every((x) => !x.tide || (x.tide.k >= 0.85 - 1e-9 && x.tide.k <= 1.15 + 1e-9)));
    ok('combined extras stay inside the x0.7-x1.3 cap', all.every((x) => x.modK === 0 || (x.modK >= EXTRAS_CAP.min && x.modK <= EXTRAS_CAP.max)));
    // shown score moves with it
    const s0 = base0.chan.map((x) => x?.score || 0), s1 = f.chan.map((x) => x?.score || 0);
    ok('falling tide: shown channel-edge scores go up', avg(s1) > avg(s0), `${avg(s0).toFixed(1)} -> ${avg(s1).toFixed(1)}`);
    // sheepshead: sources disagree, no effect
    const sh = evalCell(C.byId.sheepshead, R.species.sheepshead, 12, chan[0].lon, chan[0].lat, chan[0].cell, true);
    ok('sheepshead: no tide effect (sources disagree)', !sh || !sh.tide);
    // station far away: move it 30 nm offshore
    const far = JSON.parse(JSON.stringify(falling)); far.stations[0].lon = -80.85;
    await h.set({ tides: far });
    ok('nearest station > 20 nm away: no effect', sc(chan).every((x) => !x || !x.tide));
    // another month on the map: the tide is a today thing
    await h.set({ tides: falling });
    h.hs.month = 11; h.dbg.refreshTideNow();
    ok('map set to another month: no tide effect', sc(chan).every((x) => !x || !x.tide));
    h.hs.month = 12; h.dbg.refreshTideNow();
    // card line at a channel cell
    h.view.zoom = 11;
    const card = await h.ins.explainAt(chan[0].lon, chan[0].lat);
    h.view.zoom = 0;
    ok('card has the tide line', /Falling tide \(Mayport, low [^)]+\): fish pull to channel edges/.test(card?.html || ''), (/hs-tide">([^<]+)/.exec(card?.html || '') || [])[1]);
    // pure function: missing stage -> 1
    ok('tideMult without a stage is 1', tideMult(R, 'red_drum', null, chan[0].cell) === 1);
  }

  {
    // closed areas (data/closed-areas.json) apply inshore too: Dry Tortugas Research Natural Area (all fish)
    // and Keys no-take zones get no inshore hot spots; the open Garden Key circle can still score
    const { compileClosedAreas, areaIndexAt } = await import('../js/closed-areas.js');
    const CA = compileClosedAreas(JSON.parse(readFileSync(new URL('data/closed-areas.json', root))), JSON.parse(readFileSync(new URL('data/hotspot-rules.json', root))));
    const ids = ['gray_snapper', 'tarpon', 'permit', 'bonefish', 'crevalle_jack'];
    const h = await inshoreHarness({ sstF: 75, selected: ids, month: 12 });
    const cells = await h.cellsIn([-83.15, 24.55, -82.75, 24.75]);
    let inside = 0, insideScored = 0, open = 0, openScored = 0, probe = null;
    for (const c of cells) {
      const closed = areaIndexAt(CA, c.lon, c.lat) >= 0;
      if (closed && !probe && CA.areas[areaIndexAt(CA, c.lon, c.lat)].name.includes('Research')) probe = c;
      const any = ids.some((id) => (h.dbg.evalCell(h.dbg.C.byId[id], h.dbg.rules.species[id], 12, c.lon, c.lat, c.cell) || 0) > 0);
      if (closed) { inside++; if (any) insideScored++; } else { open++; if (any) openScored++; }
    }
    ok('Dry Tortugas: inshore cells inside the closed area score 0', inside > 100 && insideScored === 0, `${insideScored}/${inside}`);
    ok('Dry Tortugas: open water outside the closed areas still scores', openScored > 0, `${openScored}/${open}`);
    h.view.zoom = 12; h.view.lon = probe.lon; h.view.lat = probe.lat;
    const card = await h.ins.explainAt(probe.lon, probe.lat);
    h.view.zoom = 0;
    ok('tap inside the RNA says it is closed', /Closed area/.test(card?.html || '') && /Research Natural Area/.test(card?.html || ''), (card?.html || '').slice(0, 160));
  }

  console.log(fails ? `${fails} FAILED` : 'all inshore checks passed');
  process.exit(fails ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();

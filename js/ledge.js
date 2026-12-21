// "The ledge": the 100-300 ft water at the top of the shelf-edge drop, where the
// bottom falls away fast (off Mayport the 130-250 ft strip right before it drops
// to 600+ ft). Where a temperature break crosses it is the classic wahoo setup.
//
// Built once from the app depth grid (data/depth.bin, ~0.5 nm cells):
//   ledge = bottom 100-300 ft AND bottom at least DROP_FT deeper within ~3 nm,
//   then grown by ~1 nm so a break running just inshore of the drop still counts.
//   The grown cells stay inside 90-300 ft (Dec 21: before, the buffer reached 400 ft
//   water, 17% of the Atlantic mask, while the card says 100-300 ft), and nothing
//   inside the Bahamas boxes from hotspot-rules.json region_assignment.exclude_boxes counts.
//
//   const L = buildLedge(depthGrid, LEDGE, excludeBoxes?);   L.at(lon, lat) -> true/false
//   splitLedgeBreaks(features, L)      -> break pieces that run over the ledge
//   ledgeBreaksForScoring(pieces)      -> the pieces fresh enough for the wahoo hot spot boost

export const LEDGE = Object.freeze({ minFt: 100, maxFt: 300, dropFt: 120, dropWithinNm: 3, bufferNm: 1 });

/** Separable square max filter (radius in cells) on a Float32Array. */
function maxFilter(src, w, h, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, x - r), e = Math.min(w - 1, x + r); k <= e; k++) if (src[o + k] > m) m = src[o + k];
      tmp[o + x] = m;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let m = 0;
      for (let k = Math.max(0, y - r), e = Math.min(h - 1, y + r); k <= e; k++) if (tmp[k * w + x] > m) m = tmp[k * w + x];
      out[y * w + x] = m;
    }
  }
  return out;
}

/**
 * grid = { width, height, north, south, west, east, values (Uint16 ft, 0 = land) }.
 * excludeBoxes = optional [{ bbox: [west, south, east, north] }] (hotspot-rules.json
 * region_assignment.exclude_boxes): cells inside get no ledge.
 */
export function buildLedge(grid, cfg = LEDGE, excludeBoxes = null) {
  const { width: w, height: h, values } = grid;
  const cellNm = ((grid.north - grid.south) / (h - 1)) * 60;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = values[i];
  const deep = maxFilter(d, w, h, Math.max(1, Math.round(cfg.dropWithinNm / cellNm)));
  const core = new Uint8Array(w * h);
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    if (v >= cfg.minFt && v <= cfg.maxFt && deep[i] - v >= cfg.dropFt) core[i] = 1;
  }
  // grow by bufferNm into offshore water (90 ft+) so a break just inshore of the drop counts;
  // capped at maxFt so the mask matches the "100-300 ft" the card promises
  const grow = maxFilter(Float32Array.from(core), w, h, Math.max(1, Math.round(cfg.bufferNm / cellNm)));
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < d.length; i++) if (core[i] || (grow[i] && d[i] >= 90 && d[i] <= cfg.maxFt)) mask[i] = 1;
  const sx = (w - 1) / (grid.east - grid.west), sy = (h - 1) / (grid.north - grid.south);
  for (const b of excludeBoxes || []) {
    const bb = b?.bbox;
    if (!Array.isArray(bb) || bb.length !== 4) continue;
    // edges inclusive (small slack for float error), like regionOf's bbox test
    const x0 = Math.max(0, Math.ceil((bb[0] - grid.west) * sx - 1e-6)), x1 = Math.min(w - 1, Math.floor((bb[2] - grid.west) * sx + 1e-6));
    const y0 = Math.max(0, Math.ceil((grid.north - bb[3]) * sy - 1e-6)), y1 = Math.min(h - 1, Math.floor((grid.north - bb[1]) * sy + 1e-6));
    for (let y = y0; y <= y1; y++) mask.fill(0, y * w + x0, y * w + x1 + 1);
  }
  return {
    mask, cfg,
    at(lon, lat) {
      const x = Math.round((lon - grid.west) * sx), y = Math.round((grid.north - lat) * sy);
      return x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
    },
    depth(lon, lat) {
      const x = Math.round((lon - grid.west) * sx), y = Math.round((grid.north - lat) * sy);
      return x >= 0 && y >= 0 && x < w && y < h ? values[y * w + x] : 0;
    },
  };
}

const nmBetween = (a, b) => {
  const dy = (b[1] - a[1]) * 60, dx = (b[0] - a[0]) * 60 * Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy);
};

/**
 * Cut every break line into the pieces that run over the ledge (sampled every ~0.25 nm).
 * Returns LineString features with the break's t / dT / key plus ledge: true, nm and the
 * bottom depth range under the piece. Pieces shorter than minNm are dropped.
 */
export function splitLedgeBreaks(features, L, minNm = 0.75) {
  const out = [];
  for (const f of features) {
    if (f.geometry?.type !== 'LineString') continue;
    const c = f.geometry.coordinates;
    let run = [], len = 0, dMin = Infinity, dMax = 0;
    const flush = () => {
      if (run.length >= 2 && len >= minNm) {
        const p = f.properties || {};
        const props = { t: p.t, dT: p.dT, key: !!p.key, strong: !!p.strong, ledge: true,
          nm: Math.round(len * 10) / 10, dMin: Math.round(dMin), dMax: Math.round(dMax) };
        if (p.soft) props.soft = true;
        if (Number.isFinite(p.age_h)) props.age_h = p.age_h;
        out.push({ type: 'Feature', properties: props,
        geometry: { type: 'LineString', coordinates: run } });
      }
      run = []; len = 0; dMin = Infinity; dMax = 0;
    };
    for (let i = 1; i < c.length; i++) {
      const a = c[i - 1], b = c[i];
      const seg = nmBetween(a, b);
      const n = Math.max(1, Math.ceil(seg / 0.25));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const t = k / n;
        const p = [Math.round((a[0] + (b[0] - a[0]) * t) * 1e4) / 1e4, Math.round((a[1] + (b[1] - a[1]) * t) * 1e4) / 1e4];
        if (L.at(p[0], p[1])) {
          if (run.length) len += nmBetween(run[run.length - 1], p);
          run.push(p);
          const dep = L.depth(p[0], p[1]);
          if (dep > 0) { dMin = Math.min(dMin, dep); dMax = Math.max(dMax, dep); }
        } else flush();
      }
    }
    flush();
  }
  return out;
}

/** Oldest readings (hours) a ledge break may be built on and still feed the wahoo hot spot boost. */
export const LEDGE_BOOST_MAX_AGE_H = 36;

/**
 * Ledge-break pieces for the hot spot worker: drops pieces drawn on readings older than
 * maxAgeH (the boost would point at where the break was two days ago). age_h is the age
 * when the file was built; sinceBuildH (hours since then) is added so a file that sat
 * for half a day ages too. Pieces with no age_h (files built before Dec 21) are kept, as before.
 */
export function ledgeBreaksForScoring(pieces, maxAgeH = LEDGE_BOOST_MAX_AGE_H, sinceBuildH = 0) {
  const extra = Number.isFinite(sinceBuildH) && sinceBuildH > 0 ? sinceBuildH : 0;
  // soft breaks (2 °F over ~10 nm on day-old blended data) are drawn but never boost the score
  return (pieces || []).filter((f) => !f?.properties?.soft && !(Number.isFinite(f?.properties?.age_h) && f.properties.age_h + extra > maxAgeH));
}

/** Break strength 0.6 (3 °F in ~5 nm) .. 1 (5 °F or more). */
export const breakStrength = (dT) => Math.max(0.6, Math.min(1, 0.6 + 0.2 * ((dT || 3) - 3)));

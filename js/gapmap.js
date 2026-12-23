// Cloud gaps on the satellite pictures: which spots were cloudy and are filled with an older reading, and how old.
// Pure functions (no page, no map), used by js/satellite.js and tested by dev/gaps-check.mjs.
//
// An age grid holds, for each cell, how many hours older than the picture its reading is (255 = land or no data).

/** Age steps shown on the map and in the pop-up. The older the reading, the heavier the gray. */
export const GAP_BANDS = [
  { under: 24, label: 'Under 1 day', alpha: 50 },
  { under: 48, label: '1–2 days', alpha: 90 },
  { under: Infinity, label: 'Over 2 days', alpha: 130 },
];
export const bandOf = (h) => (h < 24 ? 0 : h < 48 ? 1 : 2);

/**
 * Band per cell (0 = seen in this picture or no data, 1..3 = GAP_BANDS index + 1), with lone specks removed.
 * over: hours a reading may trail the picture before it counts as a gap. pictureH: age of the picture itself,
 * so the bands say how old the reading is now, not how old it was when the picture was taken.
 */
export function gapCells(age, width, height, { over = 3, pictureH = 0 } = {}) {
  const n = width * height, out = new Uint8Array(n);
  const gap = (i) => age[i] !== 255 && age[i] > over;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (!gap(i)) continue;
    let near = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if ((dx || dy) && xx >= 0 && yy >= 0 && xx < width && yy < height && gap(yy * width + xx)) near++;
    }
    if (near >= 3) out[i] = bandOf(age[i] + pictureH) + 1;
  }
  return out;
}

/**
 * Where to write the ages: for each patch of one band, its roomiest cell (one per ~1 degree block, so a
 * huge patch gets several). Returns [{ x, y, ageH, room }], room = cells to the nearest edge of the patch.
 */
export function gapLabels(cells, age, width, height, { block = 50, minRoom = 3, pictureH = 0 } = {}) {
  // distance to the nearest cell of another band (two-pass city-block)
  const d = new Uint16Array(width * height);
  const at = (x, y, b) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : cells[y * width + x] === b ? d[y * width + x] : 0);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, b = cells[i];
    if (b) d[i] = Math.min(at(x - 1, y, b), at(x, y - 1, b)) + 1;
  }
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) {
    const i = y * width + x, b = cells[i];
    if (b) d[i] = Math.min(d[i], at(x + 1, y, b) + 1, at(x, y + 1, b) + 1);
  }
  const out = [];
  for (let by = 0; by < height; by += block) for (let bx = 0; bx < width; bx += block) {
    const best = [null, null, null];
    for (let y = by; y < Math.min(height, by + block); y++) for (let x = bx; x < Math.min(width, bx + block); x++) {
      const i = y * width + x, b = cells[i];
      if (b && d[i] >= minRoom && (!best[b - 1] || d[i] > best[b - 1].room)) best[b - 1] = { x, y, ageH: age[i] + pictureH, room: d[i] };
    }
    out.push(...best.filter(Boolean));
  }
  return out;
}

/** Share of the picture that is gap fill, with the newest, oldest and median age of the fill (hours behind the picture). */
export function gapStats(age, over = 3) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < age.length; i++) hist[age[i]]++;
  let n = 0, filled = 0, newest = 0, oldest = 0, median = 0;
  for (let a = 0; a < 255; a++) {
    n += hist[a];
    if (a > over && hist[a]) { filled += hist[a]; newest ||= a; oldest = a; }
  }
  for (let a = over + 1, seen = 0; a < 255; a++) { seen += hist[a]; if (seen * 2 >= filled) { median = a; break; } }
  return { share: n ? filled / n : 0, newest, oldest, median };
}

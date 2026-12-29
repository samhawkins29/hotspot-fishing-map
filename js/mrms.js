// Read NOAA MRMS radar and lightning files on the device (no server of ours in between).
// Files: https://noaa-mrms-pds.s3.amazonaws.com (NOAA Open Data, readable from any web page), a new one about every 2 min.
// Each is a gzipped GRIB2 message holding one PNG-packed grid of the lower 48: 7000 x 3500 cells of 0.01 degree.
// The PNG is read row by row and only the Florida window is kept, so a tablet never holds the whole picture.
// Checked cell by cell against a separate Python reader: dev/radar-check.mjs. No DOM here (runs in js/radar-worker.js and Node).
export const BUCKET = 'https://noaa-mrms-pds.s3.amazonaws.com/';
export const RADAR = 'MergedReflectivityQCComposite_00.50';  // strongest echo at any height, dBZ; -99 nothing, -999 radar can't see here
export const LIGHTNING = 'NLDN_CG_030min_AvgDensity_00.00';  // cloud-to-ground flashes, last 30 min; -1 or -3 none
export const WINDOW = { north: 32.5, south: 23, west: -94, east: -76.5 };

const pad = (n) => String(n).padStart(2, '0');
const dayOf = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const stampOf = (d) => `${dayOf(d)}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;

/** Addresses that list every file of a product since `since` (two when that spans midnight UTC). */
export function listUrls(product, since, now) {
  const days = [...new Set([dayOf(new Date(since)), dayOf(new Date(now))])];
  return days.map((day) => {
    const prefix = `CONUS/${product}/${day}/`;
    return `${BUCKET}?list-type=2&prefix=${encodeURIComponent(prefix)}&start-after=${encodeURIComponent(`${prefix}MRMS_${product}_${stampOf(new Date(since))}`)}`;
  });
}
/** File names and times out of a listing, oldest first. */
export function parseList(xml) {
  return [...String(xml).matchAll(/<Key>([^<]*_(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)\.grib2\.gz)<\/Key>/g)]
    .map(([, key, y, mo, d, h, mi, s]) => ({ key, time: Date.UTC(+y, mo - 1, +d, +h, +mi, +s) }))
    .sort((a, b) => a.time - b.time);
}

async function unzip(bytes, how) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(how))).arrayBuffer());
}
// GRIB2 numbers: the top bit is the sign, not two's complement
const signed16 = (v) => (v & 0x8000 ? -(v & 0x7fff) : v);
const signed32 = (v) => (v & 0x80000000 ? -(v & 0x7fffffff) : v);

/**
 * MRMS .grib2.gz bytes -> { time, north, south, west, east, width, height, data: Float32Array } for the window
 * (cell centers, row 0 = north: the grid shape js/raster.js uses). Throws on anything it doesn't fully understand.
 */
export async function decodeMRMS(gz, win = WINDOW) {
  const b = await unzip(gz, 'gzip'), dv = new DataView(b.buffer);
  if (b.length < 20 || dv.getUint32(0) !== 0x47524942 || b[7] !== 2) throw new Error('not a GRIB2 file');
  const sec = {};
  for (let p = 16; p + 5 < b.length && dv.getUint32(p) !== 0x37373737;) {
    const n = dv.getUint32(p);
    if (n < 5 || p + n > b.length) throw new Error('file is cut short');
    sec[b[p + 4]] = p; p += n;
  }
  if (!sec[1] || !sec[3] || !sec[5] || !sec[7]) throw new Error('file is cut short');
  const s1 = sec[1], time = Date.UTC(dv.getUint16(s1 + 12), b[s1 + 14] - 1, b[s1 + 15], b[s1 + 16], b[s1 + 17], b[s1 + 18]);

  const g = sec[3];
  if (dv.getUint16(g + 12) !== 0 || b[g + 71] !== 0) throw new Error('unknown grid');
  const W = dv.getUint32(g + 30), H = dv.getUint32(g + 34), deg = (o) => signed32(dv.getUint32(g + o)) / 1e6;
  const lat0 = deg(46), lon0 = ((deg(50) + 540) % 360) - 180, dx = deg(63), dy = deg(67);

  const s5 = sec[5];
  if (dv.getUint16(s5 + 9) !== 41) throw new Error('unknown packing');
  const ref = dv.getFloat32(s5 + 11), scale = 2 ** signed16(dv.getUint16(s5 + 15)), div = 10 ** signed16(dv.getUint16(s5 + 17));

  const x0 = Math.max(0, Math.ceil((win.west - lon0) / dx - 1e-6)), x1 = Math.min(W - 1, Math.floor((win.east - lon0) / dx + 1e-6));
  const y0 = Math.max(0, Math.ceil((lat0 - win.north) / dy - 1e-6)), y1 = Math.min(H - 1, Math.floor((lat0 - win.south) / dy + 1e-6));
  const width = x1 - x0 + 1, height = y1 - y0 + 1, data = new Float32Array(width * height);

  const grid = { time, north: lat0 - y0 * dy, south: lat0 - y1 * dy, west: lon0 + x0 * dx, east: lon0 + x1 * dx, width, height, data };
  // 0 bits per cell: the same value everywhere, and no picture. That is what a country with no lightning at all looks like.
  if (b[s5 + 19] === 0) { data.fill(ref); return grid; }

  // the PNG inside: header, then the picture in zlib pieces
  let p = sec[7] + 5;
  const end = sec[7] + dv.getUint32(sec[7]), idat = [];
  if (dv.getUint32(p) !== 0x89504e47) throw new Error('unknown packing');
  let depth = 0, channels = 0;
  for (p += 8; p + 8 <= end;) {
    const n = dv.getUint32(p), type = dv.getUint32(p + 4);
    if (type === 0x49484452) {
      depth = b[p + 16]; channels = { 0: 1, 2: 3, 6: 4 }[b[p + 17]];
      if (dv.getUint32(p + 8) !== W || dv.getUint32(p + 12) !== H || !channels || (depth !== 8 && depth !== 16) || b[p + 20]) throw new Error('unknown packing');
    } else if (type === 0x49444154) idat.push(b.subarray(p + 8, p + 8 + n));
    else if (type === 0x49454e44) break;
    p += n + 12;
  }
  const bpp = channels * depth / 8, rowLen = W * bpp;
  const reader = new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let row = new Uint8Array(rowLen + 1), prev = new Uint8Array(rowLen + 1), fill = 0, y = 0;
  while (y <= y1) {
    const { done, value } = await reader.read();
    if (done) throw new Error('file is cut short');
    for (let o = 0; o < value.length && y <= y1;) {
      const n = Math.min(value.length - o, rowLen + 1 - fill);
      row.set(value.subarray(o, o + n), fill); fill += n; o += n;
      if (fill <= rowLen) continue;
      unfilter(row, prev, bpp);
      if (y >= y0) {
        const out = (y - y0) * width;
        for (let x = 0, q = 1 + x0 * bpp; x < width; x++) {
          let v = 0;
          for (let k = 0; k < bpp; k++) v = v * 256 + row[q++];
          data[out + x] = (ref + v * scale) / div;
        }
      }
      [row, prev] = [prev, row]; fill = 0; y++;
    }
  }
  reader.cancel().catch(() => {});
  return grid;
}

/** Undo one PNG row filter in place. Byte 0 of a row is the filter type. */
function unfilter(row, prev, bpp) {
  const n = row.length, f = row[0];
  if (f === 1) for (let i = 1 + bpp; i < n; i++) row[i] += row[i - bpp];
  else if (f === 2) for (let i = 1; i < n; i++) row[i] += prev[i];
  else if (f === 3) for (let i = 1; i < n; i++) row[i] += ((i > bpp ? row[i - bpp] : 0) + prev[i]) >> 1;
  else if (f === 4) {
    for (let i = 1; i < n; i++) {
      const a = i > bpp ? row[i - bpp] : 0, u = prev[i], c = i > bpp ? prev[i - bpp] : 0;
      const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      row[i] += pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
    }
  } else if (f !== 0) throw new Error('unknown packing');
}

/** Cells with a ground strike -> flat [lon, lat, lon, lat, ...]. */
export function strikes(g) {
  const out = [];
  for (let i = 0; i < g.data.length; i++) {
    if (g.data[i] > 0) out.push(g.west + (i % g.width) * (g.east - g.west) / (g.width - 1), g.north - Math.floor(i / g.width) * (g.north - g.south) / (g.height - 1));
  }
  return out;
}

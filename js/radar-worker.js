// Downloads, decodes and draws one NOAA radar or lightning file off the main thread (js/radar.js asks, js/mrms.js decodes).
import { BUCKET, decodeMRMS, strikes } from './mrms.js';
import { renderMercator, rgba } from './raster.js';
import { colorOf } from './radar-colors.js';

self.onmessage = async ({ data: { n, kind, key } }) => {
  try {
    const res = await fetch(BUCKET + key, { signal: AbortSignal.timeout(kind === 'radar' ? 90000 : 30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const g = await decodeMRMS(await res.arrayBuffer());
    if (kind === 'lightning') { self.postMessage({ n, time: g.time, strikes: strikes(g) }); return; }
    // a gray frame at the edge of what we load, so clear map beyond it doesn't read as clear sky
    const W = g.width, EDGE = 4, edge = (i) => { const x = i % W; return x < EDGE || x >= W - EDGE || i < W * EDGE || i >= g.data.length - W * EDGE; };
    const { canvas, coordinates } = renderMercator(g, (i) => { const c = edge(i) ? [70, 70, 70, 255] : colorOf(g.data[i]); return c ? rgba(...c) : 0; }, { canvas: new OffscreenCanvas(1, 1) });
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const grid = { ...g, data: Int16Array.from(g.data, (v) => Math.round(v * 10)) }; // tenths of dBZ, for a tap
    self.postMessage({ n, time: g.time, blob, coordinates, grid }, [grid.data.buffer]);
  } catch (e) { self.postMessage({ n, error: String(e?.message || e) }); }
};

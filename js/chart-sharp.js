// The sharp chart: turning it on and off, its looks, and what a tap says about it. Loaded only when somebody picks it.
//
// initSharpChart(map, maplibregl) -> { show('all' | 'marks' | 'none'), setOff(ids), tapHTML(point), ready(), files(bbox) }
//   'marks' = lines, dangers, buoys and words without the shading, for use over a satellite photo.
import { chartSource, chartIndex, latestIndex, refreshIndex, filesFor, zoneDetails } from './chart-tilefiles.js';
import { SRC, UNDER, OVER, MARKS, chartLayers, chartLook, addChartSymbols } from './chart-draw.js';
import { describe } from './chart-explain.js';
import { getTheme } from './theme.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initSharpChart(map, maplibregl) {
  let mode = 'none', off = [], drawn = '';

  function draw() {
    const theme = getTheme(), want = mode === 'none' ? '' : `${theme}|${off}`;
    if (!map.getSource(SRC)) { if (!want) return; map.addSource(SRC, chartSource(maplibregl)); }
    if (want && want !== drawn) {
      addChartSymbols(map, chartLook(theme));
      for (const l of chartLayers(theme, off)) {
        if (!map.getLayer(l.id)) { map.addLayer(l); continue; } // js/stack.js puts it in its place
        for (const [k, v] of Object.entries(l.paint || {})) map.setPaintProperty(l.id, k, v);
        for (const [k, v] of Object.entries(l.layout || {})) map.setLayoutProperty(l.id, k, v);
      }
      drawn = want;
    }
    for (const l of chartLayers(theme, off)) {
      if (!map.getLayer(l.id)) continue;
      const on = l.layout?.visibility !== 'none' && (mode === 'all' || (mode === 'marks' && MARKS(l.id)));
      if ((map.getLayoutProperty(l.id, 'visibility') !== 'none') !== on) map.setLayoutProperty(l.id, 'visibility', on ? 'visible' : 'none');
    }
  }
  document.addEventListener('themechange', draw);

  // ---- tap
  const POINTS = ['buoy', 'danger', 'light', 'landmark', 'bottom'].map((x) => OVER + x);
  const LINES = [...['bridge', 'overhead', 'danger-line', 'shorework', 'range'].map((x) => OVER + x), UNDER + 'cable'];
  const AREAS = [UNDER + 'zone-fill', OVER + 'danger-area', UNDER + 'water', UNDER + 'grass', UNDER + 'sparse'];
  const there = (ids) => ids.filter((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
  const FIRST = ['wrecks', 'obstrn', 'uwtroc', 'boy', 'bcn', 'lights'];
  // zones that keep you out or can hurt you come before shipping and whale zones
  const ZONE_ORDER = ['mipare', 'resare', 'dmpgrd', 'cblare', 'pipare', 'ctnare', 'achare', 'marcul'];
  const order = (list, c) => { const i = list.findIndex((x) => c.startsWith(x)); return i < 0 ? list.length : i; };

  function item(d) {
    return `<details class="sc-item"${d.open ? ' open' : ''}><summary>${esc(d.title)}</summary>
      ${d.warn ? `<p class="warn">${esc(d.warn)}</p>` : ''}${d.facts.length ? `<ul class="small">${d.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      <p class="small">${esc([d.what, d.angler].filter(Boolean).join(' '))}</p></details>`;
  }

  /** "On the chart here": what is under the finger, the charted depth, and every zone the spot is in. */
  async function tapHTML({ x, y }) {
    if (mode === 'none') return '';
    const near = map.queryRenderedFeatures([[x - 16, y - 16], [x + 16, y + 16]], { layers: there([...POINTS, ...LINES]) }).map((f) => f.properties);
    const under = map.queryRenderedFeatures([x, y], { layers: there(AREAS) }).map((f) => f.properties);
    const seen = new Set(), things = [], zones = [];
    const put = (list, d) => { const key = d.title + d.facts[0]; if (!seen.has(key)) { seen.add(key); list.push(d); } };
    near.sort((a, b) => order(FIRST, a.c) - order(FIRST, b.c));
    for (const p of near) {
      const d = describe(p.c, { ...p, SORDAT: p.yr });
      for (const l of p.lights ? JSON.parse(p.lights) : []) d.facts.push(...describe('lights', l).facts);
      if (p.has?.includes('fogsig')) d.facts.push('Has a horn, bell or whistle');
      if (p.has?.includes('rtpbcn')) d.facts.push('Shows as a code on radar (racon)');
      put(things, d);
    }
    let depth = '';
    for (const p of under) {
      if (p.id != null) {
        const z = await zoneDetails(p.id).catch(() => p); // no signal and not saved: at least the kind of zone
        put(zones, { ...describe(p.c, { ...z, SORDAT: z.yr }), c: p.c });
      } else if (p.c === 'depare' || p.c === 'drgare') {
        if (p.d1 == null) continue;
        depth = p.c === 'drgare' ? `Dredged channel, ${p.d1} ft` : p.d1 < 0 ? `Dries at low tide${p.d2 > 0 ? `, up to ${p.d2} ft deep` : ''}` : `${p.d1}${p.d2 != null ? ` to ${p.d2}` : '+'} ft at low tide`;
      } else put(things, describe(p.c, { ...p, SORDAT: p.yr }));
    }
    zones.sort((a, b) => order(ZONE_ORDER, a.c) - order(ZONE_ORDER, b.c));
    if (!things.length && !zones.length && !depth) return '';
    if (things.length) things[0].open = true;
    const few = things.slice(0, 5), rest = things.slice(5);
    return `<div class="sc-here"><h3>On the chart here</h3>${depth ? `<p class="small">Charted depth: ${esc(depth)}</p>` : ''}${few.map(item).join('')}
      ${rest.length ? `<details class="sc-item"><summary>${rest.length} more close by</summary>${rest.map(item).join('')}</details>` : ''}
      ${zones.length ? `<h4>You are inside</h4>${zones.map(item).join('')}` : ''}
      <p class="small muted">From NOAA's chart data. Not for navigation.</p></div>`;
  }

  return {
    show(m) { mode = m; draw(); },
    setOff(ids) { off = [...ids]; draw(); },
    tapHTML,
    /** Ready once this is done; fails when the chart can't be had. */
    async ready() { await chartIndex(); },
    /** Ask if the chart was rebuilt since the app was opened. */
    refresh: refreshIndex,
    /** The chart's files for a box, to save for offline. */
    files: (bbox) => filesFor(latestIndex(), bbox),
  };
}

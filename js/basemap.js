// Base map picker: NOAA chart, satellite photo, or today's satellite pass.
//
// Sources (all free and public, no key; see README "Base maps"):
//  - Satellite photo = Sentinel-2 cloudless yearly mosaic by EOX (10 m, whole world, clear water shows
//    shoals, reefs and sand) with USGS / USDA NAIP aerial photos on top from zoom 12 (0.3-0.6 m, US only,
//    newest flight first). EOX tiles are CC BY-NC-SA 4.0: free for non-commercial use with the credit below.
//  - Today = NASA GIBS VIIRS true color from the most recent full day: 250 m, shows clouds, mud lines,
//    sargassum and water color as it was that afternoon. Public domain.
// The chart stays as a layer above the photo; its opacity slider (in the row's ⋯) lets you lay the chart
// over the photo. Contours, reefs, SST and hot spots all draw on top of whatever base is picked.

const EOX_YEARS = [2025, 2024, 2023];          // newest first; the first one that answers is used
const GIBS_LAYERS = [
  'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
  'VIIRS_NOAA21_CorrectedReflectance_TrueColor',
  'MODIS_Terra_CorrectedReflectance_TrueColor',
];
const eoxUrl = (y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-${y}_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg`;
const gibsUrl = (layer, date) =>
  `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
const NAIP_URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage' +
  '?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&interpolation=RSP_BilinearInterpolation&f=image';

// A tile over north-east Florida, used to check which layer names / years the servers have.
const PROBE = { z: 6, x: 17, y: 26 };
const fill = (tpl) => tpl.replace('{z}', PROBE.z).replace('{y}', PROBE.y).replace('{x}', PROBE.x);

export const BASEMAP_CHOICES = [
  { id: 'chart', label: 'Chart' },
  { id: 'photo', label: 'Satellite' },
  { id: 'today', label: "Today's satellite" },
];

/** Latest full day of polar-orbiter imagery over Florida (passes ~1-2 PM local, ~3 h to process). */
export function latestFullDay(now = new Date()) {
  const d = new Date(now);
  if (d.getUTCHours() < 22) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function firstThatLoads(urls) {
  for (const u of urls) {
    try {
      // weak signal: don't hang the base map on a server check
      const res = await fetch(fill(u), { mode: 'cors', signal: AbortSignal.timeout?.(5000) });
      if (res.ok && (res.headers.get('content-type') || '').startsWith('image/')) return u;
    } catch { /* try the next one */ }
  }
  return urls[0]; // nothing answered (offline or blocked): use the first and let the map try
}

/**
 * initBasemap(map, { beforeId, mode, onChange(mode) })
 * beforeId: layer the imagery goes under (the chart), so the chart can be laid over the photo.
 */
export function initBasemap(map, { beforeId = 'chart', mode = 'chart', onChange } = {}) {
  let current = BASEMAP_CHOICES.some((c) => c.id === mode) ? mode : 'chart';
  let todayDate = null;
  const ready = {};

  function addRaster(id, tiles, extra = {}) {
    if (map.getSource(id)) return;
    const { attribution, minzoom = 0, maxzoom = 17, tileSize = 256, paint = {} } = extra;
    map.addSource(id, { type: 'raster', tiles: [tiles], tileSize, minzoom: 0, maxzoom, attribution });
    map.addLayer({ id, type: 'raster', source: id, minzoom, layout: { visibility: 'none' },
      paint: { 'raster-fade-duration': 150, ...paint } }, map.getLayer(beforeId) ? beforeId : undefined);
  }

  async function ensurePhoto() {
    if (ready.photo) return ready.photo;
    ready.photo = (async () => {
      const s2 = await firstThatLoads(EOX_YEARS.map(eoxUrl));
      const year = s2.match(/s2cloudless-(\d{4})/)?.[1] || '';
      addRaster('base-s2', s2, {
        maxzoom: 15,
        attribution: `<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless - https://s2maps.eu</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data ${year})`,
      });
      addRaster('base-naip', NAIP_URL, { minzoom: 12, maxzoom: 17, attribution: 'USGS, USDA NAIP aerial imagery' });
      return { year };
    })();
    return ready.photo;
  }

  async function ensureToday() {
    const date = latestFullDay();
    if (ready.today && todayDate === date) return ready.today;
    todayDate = date;
    ready.today = (async () => {
      const layer = (await firstThatLoads(GIBS_LAYERS.map((l) => gibsUrl(l, date)))).match(/best\/([^/]+)\//)[1];
      if (map.getLayer('base-today')) map.removeLayer('base-today');
      if (map.getSource('base-today')) map.removeSource('base-today');
      addRaster('base-today', gibsUrl(layer, date), {
        maxzoom: 9,
        attribution: `NASA GIBS / ${layer.startsWith('MODIS') ? 'MODIS' : 'VIIRS'} true color ${date}`,
      });
      return { date, layer };
    })();
    return ready.today;
  }

  function show() {
    const vis = { 'base-s2': current === 'photo', 'base-naip': current === 'photo', 'base-today': current === 'today' };
    for (const [id, on] of Object.entries(vis)) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }

  async function set(next) {
    if (!BASEMAP_CHOICES.some((c) => c.id === next)) next = 'chart';
    current = next;
    show();
    onChange?.(current);
    try {
      if (next === 'photo') await ensurePhoto();
      if (next === 'today') await ensureToday();
    } catch (err) { console.warn('base map', err); }
    if (current === next) show();
  }

  return {
    get mode() { return current; },
    set,
    /** Short line for the panel row. */
    hint() {
      if (current === 'photo') return 'Cloud-free satellite photo, sharp aerial photos close in';
      if (current === 'today') return `NASA satellite pass from ${fmtDay(todayDate || latestFullDay())}, clouds included`;
      return 'NOAA nautical chart';
    },
  };
}

function fmtDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

// Share a route or a spot by link. Everything is packed into the link itself (after the #), so there is no
// server and nothing is uploaded: the link holds only the points you chose to share, never your GPS track.
// Opening such a link shows the points as their own layer with a "Shared route" card and Save as GPX.
//
// Link: <app>#share=1.<r|p>.<coords>.<names>.<title>
//   coords: lat/lon in 1/100000 degree (about 1 m), first absolute then differences, zigzag varints, base64url
//   names, title: UTF-8 base64url ('' when none); names joined by a unit separator (\u001f)
//
// const sh = initShare(ctx);  sh.shareSpot({ lon, lat, name }); sh.shareRoute(points, title); sh.openFromHash()
// ctx: { map, goTo, closeAll(), toast(text) }
import { isReady, whenReady } from './map-ready.js';
import { distanceNM, bearingDeg, formatLatLon } from './geo.js';
import { boatOnTop } from './beep.js';

export const MAX_SHARE_POINTS = 250;
const SCALE = 1e5;
const SRC = 'shared';
const NOT_NAV = 'Fishing aid only. Not for navigation.';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brg3 = (b) => `${String(Math.round(b) % 360).padStart(3, '0')}°T`;

// ---- encoding (pure; works in Node too) ----
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function bytesToB64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const k = Math.min(3, bytes.length - i) + 1;
    for (let j = 0; j < k; j++) s += B64[(n >> (18 - 6 * j)) & 63];
  }
  return s;
}
function b64uToBytes(s) {
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const chunk = s.slice(i, i + 4);
    let n = 0;
    for (let j = 0; j < 4; j++) {
      const v = j < chunk.length ? B64.indexOf(chunk[j]) : 0;
      if (v < 0) throw new Error('bad link');
      n = (n << 6) | v;
    }
    const k = chunk.length - 1;
    for (let j = 0; j < k; j++) out.push((n >> (16 - 8 * j)) & 255);
  }
  return Uint8Array.from(out);
}
const utf8 = (s) => new TextEncoder().encode(s);
const unutf8 = (b) => new TextDecoder().decode(b);

function pushVarint(out, v) {
  let z = v < 0 ? -2 * v - 1 : 2 * v; // zigzag
  while (z >= 128) { out.push((z % 128) | 128); z = Math.floor(z / 128); }
  out.push(z);
}

/** points: [{ lat, lon, name? }] -> the part after '#'. */
export function encodeShare({ kind = 'route', points = [], title = '' }) {
  const pts = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon)).slice(0, MAX_SHARE_POINTS);
  const bytes = [];
  let plat = 0, plon = 0;
  for (const p of pts) {
    const la = Math.round(p.lat * SCALE), lo = Math.round(p.lon * SCALE);
    pushVarint(bytes, la - plat); pushVarint(bytes, lo - plon);
    plat = la; plon = lo;
  }
  const names = pts.map((p) => String(p.name || '').slice(0, 40));
  const namePart = names.some(Boolean) ? bytesToB64u(utf8(names.join('\u001f'))) : '';
  const titlePart = title ? bytesToB64u(utf8(String(title).slice(0, 60))) : '';
  return `share=1.${kind === 'spot' ? 'p' : 'r'}.${bytesToB64u(bytes)}.${namePart}.${titlePart}`;
}

/** The part after '#' (or a full URL) -> { kind, points, title } or null when it isn't a valid share link. */
export function decodeShare(hash) {
  const m = String(hash || '').match(/(?:^|[#&])share=1\.([rp])\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]*)\.([A-Za-z0-9_-]*)/);
  if (!m) return null;
  try {
    const b = b64uToBytes(m[2]);
    const vals = [];
    let z = 0, mul = 1;
    for (const x of b) {
      z += (x & 127) * mul;
      if (x & 128) { mul *= 128; continue; }
      vals.push(z % 2 ? -(z + 1) / 2 : z / 2);
      z = 0; mul = 1;
    }
    if (vals.length % 2 || !vals.length) return null;
    const names = m[3] ? unutf8(b64uToBytes(m[3])).split('\u001f') : [];
    const points = [];
    let la = 0, lo = 0;
    for (let i = 0; i < vals.length && points.length < MAX_SHARE_POINTS; i += 2) {
      la += vals[i]; lo += vals[i + 1];
      const lat = la / SCALE, lon = lo / SCALE;
      if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
      points.push({ lat, lon, name: (names[i / 2] || '').slice(0, 40) });
    }
    return { kind: m[1] === 'p' ? 'spot' : 'route', points, title: m[4] ? unutf8(b64uToBytes(m[4])).slice(0, 60) : '' };
  } catch { return null; }
}

/** GPX text for shared points: a route when there are 2+, waypoints otherwise. */
export function sharedGPX({ kind, points, title }) {
  const x = (v) => esc(v);
  const now = new Date().toISOString();
  const name = title || (kind === 'spot' ? 'Shared spot' : 'Shared route');
  const pt = (p, i, tag) => `  <${tag} lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><name>${x(p.name || `WP${i + 1}`)}</name></${tag}>`;
  const body = kind === 'route' && points.length > 1
    ? ` <rte>\n  <name>${x(name)}</name>\n${points.map((p, i) => pt(p, i, 'rtept')).join('\n')}\n </rte>`
    : points.map((p, i) => pt(p, i, 'wpt')).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Hotspot Fishing Map" xmlns="http://www.topografix.com/GPX/1/1">
 <metadata><name>${x(name)}</name><desc>${NOT_NAV} Shared by link. Check every point on an official chart.</desc><time>${now}</time></metadata>
${body}
</gpx>
`;
}

// ---- in the app ----
export function initShare(ctx) {
  const { map } = ctx;
  let shown = null;
  const card = document.createElement('section');
  card.id = 'shared-card';
  card.className = 'sheet onw-sheet';
  card.hidden = true;
  card.setAttribute('aria-label', 'Shared route');
  document.body.appendChild(card);

  function linkFor(data) {
    const base = location.href.split('#')[0];
    return `${base}#${encodeShare(data)}`;
  }
  async function send(data, what) {
    const url = linkFor(data);
    const text = `${what} from Hotspot Fishing Map. ${NOT_NAV}`;
    if (navigator.share) {
      try { await navigator.share({ title: data.title || what, text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      ctx.toast?.('Link copied. Paste it in a text or email.');
    } catch {
      window.prompt('Copy this link:', url);
    }
  }
  const shareSpot = (s) => send({ kind: 'spot', points: [{ lat: s.lat, lon: s.lon, name: s.name || '' }], title: s.name || '' }, 'A fishing spot');
  const shareRoute = (points, title = '') => send({ kind: 'route', points: points.map((p) => ({ lat: p.lat, lon: p.lon, name: p.name || '' })), title }, 'A fishing route');

  function ensureLayers() {
    if (!map.getSource(SRC)) map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    if (!map.getLayer('shared-line')) {
      map.addLayer({ id: 'shared-line-casing', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7 } });
      map.addLayer({ id: 'shared-line', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ad1457', 'line-width': 3.5 } });
      map.addLayer({ id: 'shared-pt', type: 'circle', source: SRC, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 9, 'circle-color': '#ad1457', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 } });
      map.addLayer({ id: 'shared-num', type: 'symbol', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
        layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-allow-overlap': true }, paint: { 'text-color': '#ffffff' } });
    }
  }
  function draw() {
    if (!isReady(map)) { whenReady(map, draw); return; }
    ensureLayers();
    boatOnTop(map);
    const f = [];
    if (shown) {
      if (shown.kind === 'route' && shown.points.length > 1) f.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: shown.points.map((p) => [p.lon, p.lat]) } });
      shown.points.forEach((p, i) => f.push({ type: 'Feature', properties: { n: String(i + 1) }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }));
    }
    map.getSource(SRC).setData({ type: 'FeatureCollection', features: f });
  }
  function renderCard() {
    if (!shown) { card.hidden = true; return; }
    const P = shown.points, route = shown.kind === 'route' && P.length > 1;
    let total = 0;
    const legs = P.slice(1).map((p, i) => { const nm = distanceNM(P[i], p); total += nm; return `<li><span>→ ${esc(p.name || `Point ${i + 2}`)}</span><b>${nm.toFixed(1)} nm ${brg3(bearingDeg(P[i], p))}</b></li>`; });
    card.innerHTML = `<button class="close-btn" data-act="close" aria-label="Close">✕</button>
      <h2>🔗 ${route ? 'Shared route' : 'Shared spot'}${shown.title ? `: ${esc(shown.title)}` : ''}</h2>
      <p>${route ? `${P.length} points, ${total.toFixed(1)} nm.` : esc(formatLatLon(P[0].lat, P[0].lon))}${P[0].name && !route && P[0].name !== shown.title ? ` ${esc(P[0].name)}` : ''}</p>
      ${route ? `<ol class="onw-legs"><li><span>Start: ${esc(P[0].name || 'Point 1')}</span><b>${esc(formatLatLon(P[0].lat, P[0].lon))}</b></li>${legs.join('')}</ol>` : ''}
      <div class="onw-btns">
        <button type="button" class="wide-btn" data-act="gpx">⬇ Save as GPX</button>
        <button type="button" class="wide-btn" data-act="goto">➜ Go to ${route ? 'the first point' : 'it'}</button>
        <button type="button" class="wide-btn" data-act="remove">Remove from map</button>
      </div>
      <p class="small muted">Someone shared this with you by link. It shows only what they chose to share. ${NOT_NAV} Check it on the chart.</p>`;
    card.hidden = false;
  }
  function show(data, { fit = true } = {}) {
    shown = data;
    draw();
    renderCard();
    if (fit && data.points.length) {
      if (data.points.length === 1) map.jumpTo({ center: [data.points[0].lon, data.points[0].lat], zoom: Math.max(map.getZoom(), 11) });
      else {
        const xs = data.points.map((p) => p.lon), ys = data.points.map((p) => p.lat);
        map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 80, duration: 0, maxZoom: 12 });
      }
    }
  }
  function remove() {
    shown = null; draw(); card.hidden = true;
    if (/share=/.test(location.hash)) history.replaceState(null, '', location.href.split('#')[0]);
  }
  function download() {
    const f = new File([sharedGPX(shown)], `shared-${shown.kind}-${new Date().toISOString().slice(0, 10)}.gpx`, { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  card.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') card.hidden = true;
    else if (act === 'remove') remove();
    else if (act === 'gpx' && shown) download();
    else if (act === 'goto' && shown) { const p = shown.points[0]; card.hidden = true; ctx.goTo.start({ lon: p.lon, lat: p.lat, name: p.name || (shown.title || 'Shared spot') }); }
  });
  function openFromHash() {
    const d = decodeShare(location.hash);
    if (d) show(d);
    return !!d;
  }
  window.addEventListener('hashchange', openFromHash);

  return { shareSpot, shareRoute, openFromHash, show, remove, linkFor, get shown() { return shown; } };
}

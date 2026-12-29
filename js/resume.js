// Pick up where you left off: Android closes a web app it needs the memory from, and one Back swipe leaves it, so the app
// comes back on the fish and the piece of map you had, with Follow me on if it was on. On this device only.
// A new day still opens calm on the water off your inlet (docs/LAYERS.md), except for a trip through the night.
// Layers, the look and a Go To in progress were already kept by their own files.
//
// const r = initResume();
//   r.start                    what to come back to, or null: { center, zoom, picked, fishOn, follow, followGPS }
//   r.watch({ map, read })     keep it up to date; read() -> { picked, fishOn, follow, followGPS } (picked undefined = not known yet)
//   r.save()                   something in read() changed
//   r.forgetMap()              open on the inlet next time, until the map is moved again
const KEY = 'hotspot.resume.v1';
export const NIGHT_H = 6; // hours away that still count as the same trip after midnight

const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/** The saved place if it is from today, or from less than NIGHT_H hours ago; else null. */
export function usable(saved, now = Date.now()) {
  if (!saved || !Number.isFinite(saved.at) || saved.at > now + 60e3) return null;
  if (day(saved.at) !== day(now) && now - saved.at > NIGHT_H * 3600e3) return null;
  const c = saved.center, ok = Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Number.isFinite(saved.zoom);
  return {
    center: ok ? c : null, zoom: ok ? saved.zoom : null,
    picked: Array.isArray(saved.picked) ? saved.picked.filter((x) => typeof x === 'string') : [],
    fishOn: saved.fishOn !== false, follow: !!saved.follow, followGPS: !!saved.followGPS,
  };
}

export function initResume() {
  let start = null;
  try { start = usable(JSON.parse(localStorage.getItem(KEY))); } catch { /* nothing saved */ }
  let now = { ...start }, read = null, timer = null;

  function save() {
    clearTimeout(timer); timer = null;
    if (!read) return;
    for (const [k, v] of Object.entries(read())) if (v !== undefined) now[k] = v; // the fish load late: keep the saved ones till then
    try { localStorage.setItem(KEY, JSON.stringify({ ...now, at: Date.now() })); } catch { /* storage blocked */ }
  }
  const soon = () => { timer ||= setTimeout(save, 500); };

  return {
    start,
    save: soon,
    watch(opts) {
      read = opts.read;
      opts.map.on('moveend', () => {
        const c = opts.map.getCenter();
        now.center = [+c.lng.toFixed(5), +c.lat.toFixed(5)];
        now.zoom = +opts.map.getZoom().toFixed(2);
        soon();
      });
      // the last sure moment before Android may close the app
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
      window.addEventListener('pagehide', save);
    },
    forgetMap() { now.center = now.zoom = null; soon(); },
  };
}

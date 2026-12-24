// When the map can take layers. MapLibre's 'load' event and isStyleLoaded() also wait for the picture tiles on screen, so a
// slow NOAA chart server held up every layer. The chart now starts as a blank tile and gets its real address once
// the map is ready (js/app.js), and code that adds layers asks here instead of isStyleLoaded().
const ready = new WeakSet();

/** Call right after the map is made, before anything else listens for 'load'. */
export function watchReady(map) { map.once('load', () => ready.add(map)); }
export const isReady = (map) => ready.has(map) || !!map.isStyleLoaded();
/** Run fn now if the map can take layers, else as soon as it can. */
export function whenReady(map, fn) { if (isReady(map)) fn(); else map.once('load', () => fn()); }

/** A see-through 1 px picture, so a source has nothing to wait for. */
export const BLANK_TILE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

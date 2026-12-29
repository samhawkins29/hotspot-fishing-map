// One set of simple line icons for the whole app (drawn for this app, 24 x 24, stroke = text color),
// so every button looks the same in Day, Night and Sunlight instead of a mix of colored emoji.
//
// The code keeps using the old emoji/symbol as the icon "name" (that's what pins saved on the device
// store too). hydrateIcons() swaps a known symbol for its line icon wherever it is the icon of a button,
// including buttons other modules build later.

const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  views: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.9 1.9 0 0 0 2.7 2.7l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.5-.5-2.4 3-2.2z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  waves: '<path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5"/><path d="M5 4h14"/>',
  follow: '<path d="m3 11 18-8-8 18-2-8-8-2z"/>',
  scale: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>',
  gps: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/>',
  screen: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 6v5M9.5 8.5h5"/><path d="M11 18h2"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  ruler: '<path d="m3 17 14-14 4 4L7 21l-4-4z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
  road: '<path d="M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v2"/>',
  fish: '<path d="M2 12c3-5 9-7 14-3l5-3-1.5 6L21 18l-5-3c-5 4-11 2-14-3z"/><circle cx="7.5" cy="11" r=".8" fill="currentColor"/>',
  crown: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5L3 8z"/>',
  reef: '<path d="M12 21V11M12 14l-4-3V7M12 12l4-3V5M8 21h8"/><path d="M6 21v-5l-2-2M18 21v-6l2-2"/>',
  crab: '<ellipse cx="12" cy="14" rx="6" ry="4"/><path d="M6 13 3 9l1-4M18 13l3-4-1-4M7 17l-3 3M17 17l3 3M9 10V8M15 10V8"/>',
  shark: '<path d="M2 14c4-1 7-1 10-5l2-5 1 6c3 1 5 2 7 4-6 2-14 2-20 0z"/>',
  anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10h8"/><path d="M4 14a8 8 0 0 0 16 0"/>',
  satellite: '<path d="m13 7 4 4M9 3l4 4-6 6-4-4 6-6zM11 15l4 4 6-6-4-4"/><path d="M4 20a3 3 0 0 0 3-3"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9H7z"/>',
  square: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  pin: '<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 14v7"/>',
  place: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  wave: '<path d="M2 16c2.5 0 3.5-3 6-3s3.5 3 6 3 3.5-3 6-3M2 10c2.5 0 3.5-3 6-3s3.5 3 6 3 3.5-3 6-3"/>',
  thermo: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4L3.5 9.5"/><path d="M3.5 4v5.5H9"/><path d="M4 13a8 8 0 0 0 14.3 4l2.2-2.5"/><path d="M20.5 20v-5.5H15"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 7 8.5-7"/>',
  checklist: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 9 1.5 1.5L12 8M8 15l1.5 1.5L12 14M14 9.5h2.5M14 15.5h2.5"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/><path d="M8 7h7M8 10.5h5"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  note: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15.5 2 2 4-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  boat: '<path d="M3 14h18l-3 6H6l-3-6z"/><path d="M7 14V9h6l3 5M10 9V5"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4v4H7z"/><path d="M14 12h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  ring: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="m5.6 5.6 3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
  save: '<path d="M7 17a4 4 0 0 1-.5-8A6 6 0 0 1 18 8a4.5 4.5 0 0 1 .5 9"/><path d="M12 11v9M8.5 16.5 12 20l3.5-3.5"/>',
  install: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 6v8M9 11.5l3 3 3-3M10.5 18.5h3"/>',
  chat: '<path d="M4 5h16v11H10l-4 4v-4H4V5z"/><path d="M8 9h8M8 12h5"/>',
  warn: '<path d="M12 3.5 2.5 20h19L12 3.5z"/><path d="M12 10v5M12 17.3v.4"/>',
  hook: '<circle cx="15" cy="4.5" r="1.8"/><path d="M15 6.3V15a5 5 0 0 1-10 0v-3l3 3"/>',
  kite: '<path d="M14 3l6 6-9 5-2-5zM11 14l-3 2 1 3-3 2"/>',
  pier: '<path d="M2 9h20M5 9v11M12 9v11M19 9v11M5 14h14"/><path d="M19 9V5l3-2"/>',
  flame: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500 0 2 1 2.500 1.500 2.500C11 9 10 6 12 3z"/>',
  drop: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>',
  impact: '<path d="m12 3 2 5 5-2-2 5 4 3-5 1 1 5-5-3-4 4v-6l-5-1 4-3-3-5 6 2 2-5z"/>',
  key: '<circle cx="7.500" cy="12" r="4"/><path d="M11.500 12H21v4M17 12v3"/>',
  pulse: '<path d="M2 12h5l2.500-7 4 14 2.500-7h6"/>',
  oil: '<path d="M3 11h4l2-3h6l5-2-3 12H7L3 11z"/><path d="M10 8V5h4v3"/>',
  gauge: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="m12 14 4-5"/><circle cx="12" cy="14" r="1.200"/>',
  prop: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-3-3-2-7 0-7s3 4 0 7zM13.700 13c4-1 7 1.500 6 3.200s-5 .800-6-3.200zM10.300 13c-1 4-5 5-6 3.200S6.300 12 10.300 13z"/>',
  twin: '<path d="M5 4h4l1 7H4l1-7zM15 4h4l1 7h-6l1-7zM7 11v9M17 11v9M5 20h4M15 20h4"/>',
  wheel: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.800"/><path d="M12 2v8M12 14v8M2 12h8M14 12h8"/>',
  bolt: '<path d="M13 2 5 14h6l-1 8 9-13h-6l1-7z"/>',
  tilt: '<path d="M4 20h7M7 20V9"/><path d="M11 4a9 9 0 0 1 9 9"/><path d="m17 10.500 3 2.500 1.500-3.500"/>',
  wrench: '<path d="M20.5 6.500 17 10l-3-3 3.500-3.500a5 5 0 0 0-6.500 6.500L3.500 17.500a2.100 2.100 0 0 0 3 3L14 13a5 5 0 0 0 6.500-6.500z"/>',
  radio: '<rect x="7" y="8" width="10" height="14" rx="2"/><path d="M9.500 8V2M10 12h4M10 15h4M12 18.500v.4"/>',
  tackle: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
};

// symbol in the code -> icon
const BY_SYMBOL = {
  '🔍': 'search', '🗺': 'map', '☰': 'layers', '▦': 'views', '🧰': 'tools', '＋': 'plus', '+': 'plus', '👤': 'user',
  '⚙': 'settings', '〰': 'waves', '➜': 'route', '⬇': 'download', '⇪': 'upload', '⇱': 'follow', '⚖': 'scale',
  '◎': 'gps', '💡': 'screen', '📄': 'file', '📏': 'ruler', '🛣': 'road', '🐟': 'fish', '🐬': 'fish', '👑': 'crown',
  '🪸': 'reef', '🦀': 'crab', '🦈': 'shark', '⚓': 'anchor', '🛰': 'satellite', '☁': 'cloud', '◧': 'square',
  '🗓': 'calendar', '☀': 'sun', '🚤': 'boat', '⛽': 'fuel', '🆘': 'ring', '⤓': 'save', '📲': 'install', '💬': 'chat', '⚠': 'warn',
  '🪝': 'hook', '★': 'star', '📝': 'note', '✕': 'close', '📌': 'pin', '📍': 'place', '🗑': 'trash', '🌊': 'wave', '🌡': 'thermo', '↶': 'undo', '🎣': 'fish', '📨': 'mail', '☑': 'checklist', '🧾': 'tackle', '📘': 'book', '🌙': 'moon', '🌉': 'pier', '🔧': 'wrench',
  '🧭': 'book', '🪨': 'reef', '🔦': 'hook', '🪁': 'kite', '🗡': 'hook', '⛵': 'fish',
};

export function iconSVG(name, cls = 'ico') {
  const p = P[name];
  return p ? `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${p}</svg>` : '';
}

const clean = (s) => s.replace(/\uFE0F/g, '').trim();
/** The icon name for a symbol (emoji) used in the code, or null. */
export const iconFor = (sym) => BY_SYMBOL[clean(sym || '')] || null;

// Where an icon sits: the whole first text of these elements is the icon...
const WHOLE = '.rail-ico, .tm-ico, .srch-ico, .gear-btn, .close-btn, .tm-unpin, .srch-pin, .vw-pin, .vw-del, .rt-gear';
// ...and these start with an icon followed by words
const LEADING = '.rt-toggle, .rt-gpx, .rt-settings, .measure-btn, .sheet h3';

function swap(el, leading) {
  const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  if (!tn) return;
  const txt = tn.textContent;
  let sym = clean(txt), rest = '';
  if (leading) { const m = txt.match(/^\s*(\S+)(\s+[\s\S]*)$/); if (!m) return; sym = clean(m[1]); rest = m[2]; }
  const name = BY_SYMBOL[sym];
  if (!name) return;
  const tpl = document.createElement('template');
  tpl.innerHTML = iconSVG(name);
  el.dataset.ico = sym;
  tn.replaceWith(tpl.content.firstChild, ...(leading ? [document.createTextNode(rest)] : []));
}

function hydrate(root) {
  if (root.nodeType !== 1) return;
  if (root.matches(WHOLE)) swap(root, false);
  if (root.matches(LEADING)) swap(root, true);
  root.querySelectorAll(WHOLE).forEach((el) => swap(el, false));
  root.querySelectorAll(LEADING).forEach((el) => swap(el, true));
}

/** Swap symbols for line icons now and in everything added to the page later. */
export function hydrateIcons(root = document.body) {
  hydrate(root);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') { const el = m.target.parentElement; if (el) hydrate(el); continue; }
      m.addedNodes.forEach((n) => (n.nodeType === 1 ? hydrate(n) : n.parentElement && hydrate(n.parentElement)));
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
}

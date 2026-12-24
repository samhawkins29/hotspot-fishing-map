// The hows, whats and whys per fish (data/fish-guide.json): why it's there, what it wants, what to look for, how to catch
// it, water temperature, and where it is by month and region. Every line has a graded source. Where no source says anything, the card says so instead of guessing.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NOW_LINES = 2; // lines that stay in view on the tap card
let guideP = null, biteP = null;

/** data/slow-bite.json: what to do when the bite is slow, best hours as clock times, and their sources (or null). */
export function loadBite(base = 'data/') {
  biteP ??= fetch(base + 'slow-bite.json').then((r) => (r.ok ? r.json() : null)).catch(() => { biteP = null; return null; });
  return biteP;
}

/** Put each fish's slow-bite lines beside its other guide lines, as `slow`. */
export function withSlow(guide, bite) {
  if (!guide || !bite) return guide;
  for (const [id, lines] of Object.entries(bite.slow)) if (guide.fish[id]) guide.fish[id].slow = lines;
  guide.sources = { ...bite.sources, ...guide.sources };
  return guide;
}

/** The guide file, or null when it can't be read (the card then shows without it). */
export function loadGuide(base = 'data/') {
  guideP ??= Promise.all([fetch(base + 'fish-guide.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), loadBite(base)]).then(([g, b]) => withSlow(g, b));
  return guideP;
}

// lines for this region; one written for this region comes before one for all of Florida
const here = (list, region) => (list || []).filter((e) => !e.regions || e.regions.includes(region)).sort((a, b) => !!b.regions - !!a.regions);

/** Where the fish is in this region and month. */
export function nowLines(guide, id, region, month) {
  return here(guide?.fish[id]?.year, region).filter((e) => e.months.includes(month));
}

/** How to catch it here this month. */
export function catchLines(guide, id, region, month) {
  return here(guide?.fish[id]?.catch, region).filter((e) => !e.months || e.months.includes(month));
}

/** In view on the tap card: this month here, then the first thing to look for. */
export function lookHTML(guide, id, region, month) {
  const f = guide?.fish[id];
  if (!f) return '';
  const now = nowLines(guide, id, region, month).slice(0, NOW_LINES).map((e) => e.text), look = here(f.look, region)[0]?.text;
  return (now.length ? `<p><strong>${MONTHS[month - 1]} here:</strong> ${esc(now.join(' '))}</p>` : '')
    + (look ? `<p><strong>Look for:</strong> ${esc(look)}</p>` : '');
}

/** Folded: the rest, with sources and their grades. `skipWants`: the food block already says what it eats.
 *  `leadShown`: lookHTML is on this card too; without it every line goes here. */
export function guideHTML(guide, id, region, month, { skipWants = false, leadShown = true } = {}) {
  const f = guide?.fish[id];
  if (!f) return '';
  const now = nowLines(guide, id, region, month), look = here(f.look, region), nowSkip = leadShown ? NOW_LINES : 0, lookSkip = leadShown ? 1 : 0, used = [], missing = [];
  const line = (label, list) => {
    if (!list?.length) return '';
    used.push(...list.flatMap((e) => e.src));
    return `<p><strong>${label}:</strong> ${esc(list.map((e) => e.text).join(' '))}</p>`;
  };
  const slow = here(f.slow, region).filter((e) => !e.months || e.months.includes(month));
  // the lines in view count as used too, so their sources are listed
  used.push(...now.slice(0, nowSkip).flatMap((e) => e.src), ...look.slice(0, lookSkip).flatMap((e) => e.src));
  let h = line('Why it\'s there', here(f.why, region)) + line(leadShown ? `More on ${MONTHS[month - 1]} here` : `${MONTHS[month - 1]} here`, now.slice(nowSkip)) + line(leadShown ? 'Also look for' : 'Look for', look.slice(lookSkip))
    + (skipWants ? '' : line('What it wants', f.wants)) + line('Water temperature', f.temp)
    + line('How to catch it', catchLines(guide, id, region, month)) + line('If it\'s slow', slow) + line('Best time', here(f.when, region)) + line('Bigger ones', here(f.bigger, region)) + line('Letting it go', here(f.release, region));
  if (!now.length) missing.push(`where it is here in ${MONTHS[month - 1]}`);
  if (!look.length) missing.push('what to look for');
  if (!f.temp) missing.push('the water temperature it likes');
  if (!slow.length) missing.push('what to do when the bite is slow');
  if (missing.length) h += `<p class="hs-small">No good source found yet for ${esc(missing.join(', or '))}.</p>`;
  const src = [...new Set(used)].map((s) => guide.sources[s]).filter(Boolean)
    .map((s) => `${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label)} (${esc(s.grade)})`);
  return src.length ? `${h}<p class="hs-small">Sources, graded A to C by how far we trust them: ${[...new Set(src)].join('; ')}.</p>` : h;
}

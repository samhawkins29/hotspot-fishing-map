// "See more": one pattern for the whole app. A card shows the essentials; everything else is one tap away, never gone.
// How much shows first, and what must never be folded: docs/CARDS.md ("See more"). Styles: .more in css/app.css.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * A fold. body is HTML ('' gives ''). sub: a plain heading inside a "See more". chip: HTML kept in view on the title line.
 */
export function moreHTML(label, body, { sub = false, open = false, chip = '', cls = '' } = {}) {
  if (!body) return '';
  return `<details class="more${sub ? ' more-sub' : ''}${cls ? ` ${cls}` : ''}"${open ? ' open' : ''}><summary>${esc(label)}${chip ? ` ${chip}` : ''}</summary><div class="more-body">${body}</div></details>`;
}

// a full stop after one of these does not end a sentence
const ABBR = /(?:\b(?:Capt|Capts|St|Dr|Mr|Mrs|Ms|Ft|vs|etc|approx|No|Jr|Sr|U\.S)|\b[A-Z])\.$/;

const ENOUGH = 30; // characters: a shorter first sentence takes the next one along
/** The first sentence of a text (up to a semicolon at most), for the line that stays in view. The full text goes in the fold. */
export function firstLine(text) {
  const t = String(text ?? '').trim();
  const re = /[.!?;](?=\s+\S)/g;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const s = t.slice(0, m.index + 1);
    if (s.length < ENOUGH || ABBR.test(s) || (s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length) continue;
    return s.replace(/;$/, '.');
  }
  return t;
}

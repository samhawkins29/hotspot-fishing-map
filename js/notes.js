// Helpful notes: the short explanations around the app, and the Settings switch that hides them.
//
// Write an explanation as   <help-note class="small muted">What this is for.</help-note>
// Notes on (the default): it reads like a normal paragraph. Notes off: only a small "!" stays; tap it to read
// the note, tap again to fold it. Works in any HTML the app builds, with no wiring. Inline markup only inside.
// Never use it for safety, "not for navigation", closures, fishing rules, warnings, data age or readings:
// those stay in plain text so the switch can't hide them. Layer rows: see `hint`, `note`, `alert` in js/panel.js.
// Guide: docs/HELP-NOTES.md
const KEY = 'hotspot.notes.v1';
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* storage blocked: notes stay on */ }

const apply = () => { document.documentElement.dataset.notes = on ? 'on' : 'off'; };
apply();

export const notesOn = () => on;

/** Show or hide every note, remember it on this device and tell the panels that draw their own ("noteschange"). */
export function setNotes(next) {
  on = !!next;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: lasts this visit */ }
  apply();
  document.querySelectorAll('help-note').forEach((n) => n.fold?.());
  document.dispatchEvent(new CustomEvent('noteschange', { detail: { on } }));
}

class HelpNote extends HTMLElement {
  connectedCallback() {
    if (this.btn) return; // moved in the page, already built
    const text = document.createElement('span');
    text.className = 'hn-text';
    text.append(...this.childNodes);
    // a menu row is itself a <button>, so the "!" is a span with the button role
    const btn = document.createElement('span');
    btn.className = 'hn-btn';
    btn.textContent = '!';
    btn.tabIndex = 0;
    btn.setAttribute('role', 'button');
    btn.setAttribute('aria-label', 'Show note');
    btn.setAttribute('aria-expanded', 'false');
    const tap = (e) => {
      // don't press the row, label or fold the note sits in
      e.preventDefault(); e.stopPropagation();
      btn.setAttribute('aria-expanded', String(this.toggleAttribute('open')));
    };
    btn.addEventListener('click', tap);
    btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') tap(e); });
    btn.addEventListener('keyup', (e) => { if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); } });
    this.btn = btn; this.text = text;
    this.append(btn, text);
  }
  fold() { this.removeAttribute('open'); this.btn?.setAttribute('aria-expanded', 'false'); }
  /** Change the words later (plain text). */
  set note(s) { this.text.textContent = s; }
}
customElements.define('help-note', HelpNote);

/** The switch in Settings. */
export function mountNotesSwitch(btn) {
  if (!btn) return;
  const sync = () => btn.setAttribute('aria-pressed', String(on));
  btn.addEventListener('click', () => { setNotes(!on); sync(); });
  sync();
}

// Small lines on the map that must stay in sight: how old the radar picture is, a storm warning where you are.
// They stack at the top left, under Leaving from, the water temp label and any Go To or man overboard bar. The bottom of the
// map is taken by the weather line, Top spots and the trolling route, which would cover them.
//
// mapChip('radar-chip', 'status') -> element; set its text, and hidden when there is nothing to say
const ABOVE = '#btn-from, #sat-badge, #top-right, .onw-bar, .chart-wait, .measure-box, #mob-quick';
let box = null;

function place() {
  if (![...box.children].some((c) => !c.hidden)) return;
  const me = box.getBoundingClientRect();
  let top = 0;
  const parts = [...document.querySelectorAll(ABOVE)].map((e) => e.getBoundingClientRect())
    .filter((r) => r.width && r.height && r.top < innerHeight / 2 && r.left < me.right && r.right > me.left).sort((a, b) => a.top - b.top);
  for (const r of parts) if (r.top < top + 8 + me.height) top = Math.max(top, r.bottom); // a gap big enough for the lines is used
  box.style.top = `${Math.round(top + 8)}px`;
}

export function mapChip(cls, role) {
  if (!box) {
    box = document.createElement('div');
    box.id = 'map-chips';
    document.body.append(box);
    setInterval(place, 400); // the parts above come, go and grow on their own
    addEventListener('resize', place);
  }
  const el = document.createElement('div');
  el.className = `map-chip ${cls}`; el.hidden = true; el.setAttribute('role', role);
  new MutationObserver(place).observe(el, { attributes: true, attributeFilter: ['hidden'], childList: true });
  box.append(el);
  return el;
}

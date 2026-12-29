// Rig drawings you can tap (trip prep rundowns and Plan > Guides).
//
// rigArtHTML(rig, opts) draws one rig as a clean SVG, top (rod end) to bottom, with each part's name and size beside
// it. Every part and every knot or crimp is a tap target: tap it and a card under the drawing says what it is, why
// it's used, how it is joined to the part above and where that comes from. Size options (matched sets of hook,
// leader, line, weight and hardware) show as a drop-down above the drawing; picking one calls onSize so the page
// can redraw the rig with that set.
//
// Rig format (the Rig Book's, data/rigbook.json, and data/tackle.json "art"):
//   { name, parts: [{ type, label, size, length, count, why, whySource, notes, sizeFrom, branch: { parts, connections } }],
//     connections: [{ type: knot|loop|crimp|clip, name, notes, size, sizeFrom }] }   connections[i] joins parts[i] to parts[i+1]
// Part text: data/rig-parts.json (types, variants matched on the label, joints, sources). No limits are ever shown here.
// Colors come from the --ra-* theme tokens in css/theme.css (Day, Night and Sunlight), so the drawing follows the theme.
//
// bindRigArt(root, { onSize(key, sizeId) }) wires taps once per container. Works offline once the files are cached.
//
// Knots: a knot or crimp card also has "How to tie" with the Rig Book's step drawings (data/rig-knots.json, copied by
// tools/import_rigbook.py). knotFor() picks the guide the way the Rig Book does (named knot, earliest match word,
// "tied in line" dropper loop, clips never); a knot the rig doesn't name gets one knot that works there, labeled so.

import { setBuild } from './rig-premium.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let partsP = null, PARTS = null;
/** Load the part explanations (data/rig-parts.json) once. */
export function loadRigParts() {
  if (!partsP) {
    partsP = fetch('data/rig-parts.json').then((r) => { if (!r.ok) throw new Error('rig-parts ' + r.status); return r.json(); })
      .then((j) => { PARTS = j; return j; })
      .catch((e) => { partsP = null; throw e; });
  }
  return partsP;
}
/** For Node checks: use already-loaded part text. */
export function setRigParts(j) { PARTS = j; partsP = Promise.resolve(j); }

let knotsP = null, KNOTS = null;
/** Load the knot guides (data/rig-knots.json) once. Optional: without them the card just has no "How to tie". */
export function loadRigKnots() {
  if (!knotsP) {
    knotsP = fetch('data/rig-knots.json').then((r) => { if (!r.ok) throw new Error('rig-knots ' + r.status); return r.json(); })
      .then((j) => { KNOTS = j.knots || []; return KNOTS; })
      .catch((e) => { knotsP = null; throw e; });
  }
  return knotsP;
}
/** For Node checks: use already-loaded knot guides. */
export function setRigKnots(j) { KNOTS = j.knots || []; knotsP = Promise.resolve(KNOTS); }

// ---------------------------------------------------------------------------------------------------------------
// Layout (SVG units; the drawing scales to the width it is given)
const W = 360;          // viewBox width
const S = 1.35;         // symbols are drawn this much bigger than their own units
const MX = 46;          // x of the main line
const BX = 122;         // x of a branch (dropper) line
const LX = 178;         // labels start here
const LW = W - LX - 6;  // label width
const ROW_MIN = 48;     // a row is at least a finger tall
const JOINT = 24;       // height of a knot / crimp row
const FS = 13.5, FS2 = 12, LH = 15.5; // label font sizes and line height
const CHARS = Math.floor(LW / (FS * 0.58)); // rough characters per label line
const CHARS2 = Math.floor(LW / (FS2 * 0.52));

const LINE_TYPES = new Set(['braid', 'mono', 'fluoro', 'wire', 'lead-core']);
const nameOf = { braid: 'Braid', mono: 'Mono', fluoro: 'Fluorocarbon', wire: 'Wire', 'lead-core': 'Lead core', 'bimini-loop': 'Bimini twist',
  swivel: 'Swivel', 'snap-swivel': 'Snap swivel', 'three-way-swivel': 'Three-way swivel', crimp: 'Crimp', 'trolling-lead': 'Trolling lead',
  sinker: 'Sinker', bead: 'Bead', 'dropper-loop': 'Dropper loop', hook: 'Hook', 'assist-hook': 'Assist hooks', jig: 'Jig', lure: 'Lure',
  bait: 'Bait', float: 'Float', 'release-clip': 'Release clip', light: 'Light', sabiki: 'Sabiki', dredge: 'Dredge' };

/** Wrap text into lines of at most n characters. */
function wrap(text, n) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= n) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---- Size-aware scaling: the picture changes with the size you pick ----
/** Hook size to a drawing scale: No. 4 small, 1/0 medium, 9/0 big, 18/0 huge. */
export function hookScale(size) {
  const s = String(size || '');
  const aught = s.match(/(\d+)\s*\/\s*0/);
  let n;
  if (aught) n = Number(aught[1]);
  else { const m = s.match(/(?:no\.?\s*|#|size\s*)(\d+)/i); n = m ? 1 - Number(m[1]) * 0.5 : 3; }
  return Math.max(0.62, Math.min(1.45, 0.72 + n * 0.055));
}
/** Weight to a drawing scale: 1/4 oz small, 8 oz medium, several pounds big. */
export function weightScale(size) {
  const s = String(size || '');
  const m = s.match(/(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*(?:-\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?)?\s*(oz|lb)\b/i);
  if (!m) return 1;
  const a = m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1]);
  const b = m[3] ? (m[4] ? Number(m[3]) / Number(m[4]) : Number(m[3])) : a;
  const oz = ((a + b) / 2) * (m[5].toLowerCase() === 'lb' ? 16 : 1);
  return Math.max(0.6, Math.min(1.5, 0.78 + Math.log2(Math.max(oz, 0.0625)) * 0.09));
}
/** Line strength to stroke width: 10 lb thin, 300 lb thick. */
export function lineWidth(size) {
  const m = String(size || '').match(/(\d+)\s*(?:-\s*(\d+))?\s*lb/);
  if (!m) return 2;
  const lb = Number(m[2] || m[1]);
  return Math.max(1.4, Math.min(3.4, 0.9 + Math.log10(lb) * 0.95));
}

// ---- Symbols: each draws around x = 0, from y = 0 down to its height; returns { h, svg, branchX } ----
const C = (cls) => `class="ra-${cls}"`;
function stem(y1, y2, cls = 'line', w) { return y2 > y1 ? `<line ${C(cls)} x1="0" y1="${y1}" x2="0" y2="${y2}"${w ? ` stroke-width="${w}"` : ''}/>` : ''; }
function eye(y, r = 4, cls = 'metal') { return `<circle ${C(cls)} cx="0" cy="${y + r}" r="${r}" fill="none"/>`; }

function hookPath(kind, s) {
  // eye at the top, shank down, bend, point and barb. kind: circle | j | treble
  const eyeC = `<circle cx="0" cy="${4 * s}" r="${3.4 * s}" fill="none"/>`;
  const j = (f) => `<path fill="none" d="M0 ${7.5 * s} L0 ${28 * s} C0 ${40 * s} ${f * -17 * s} ${40 * s} ${f * -17 * s} ${27 * s} L${f * -17 * s} ${20 * s}"/>
    <path fill="none" d="M${f * -17 * s} ${20 * s} l${f * 4.5 * s} ${5 * s}"/>`;
  if (kind === 'circle') {
    return `${eyeC}<path fill="none" d="M0 ${7.5 * s} L0 ${24 * s} C0 ${40 * s} ${-21 * s} ${41 * s} ${-21 * s} ${25 * s} C${-21 * s} ${15 * s} ${-12 * s} ${12 * s} ${-6 * s} ${16 * s}"/>
      <path fill="none" d="M${-6 * s} ${16 * s} l${-4.5 * s} ${2 * s}"/>`;
  }
  if (kind === 'treble') return `${eyeC}${j(1)}${j(-1)}<path fill="none" d="M0 ${28 * s} C0 ${36 * s} ${3 * s} ${38 * s} ${4 * s} ${38 * s}"/>`;
  return `${eyeC}${j(1)}`;
}

function fishShape(len, kind) {
  // head at top (y = 0), body down to y = len
  const w = len * (kind === 'ballyhoo' ? 0.16 : 0.24);
  const beak = kind === 'ballyhoo' ? `<path ${C('bait-line')} d="M-1 2 L-1 ${-len * 0.12}"/>` : '';
  return `${beak}<path ${C('bait')} d="M0 0 C${w} ${len * 0.08} ${w} ${len * 0.55} 0 ${len * 0.78} C${-w} ${len * 0.55} ${-w} ${len * 0.08} 0 0 Z"/>
    <path ${C('bait')} d="M0 ${len * 0.76} L${w * 0.9} ${len} L${-w * 0.9} ${len} Z"/>
    <circle ${C('bait-eye')} cx="${w * 0.35}" cy="${len * 0.1}" r="${Math.max(1.6, len * 0.035)}"/>`;
}

/** A spiny lobster from above, head at y = 0, tail fan at y = len, long antennae swept back. */
function lobsterShape(len) {
  const w = Math.min(len * 0.13, 27), body = len * 0.42; // (never wider than the space left of the line)
  let legs = '', rings = '';
  for (let i = 0; i < 4; i++) { const y = len * (0.14 + i * 0.075); legs += `M${-w * 0.9} ${y} l${-w * 0.65} ${len * 0.04} M${w * 0.9} ${y} l${w * 0.65} ${len * 0.04} `; }
  for (let i = 1; i < 5; i++) { const y = body + i * len * 0.085, k = w * (0.86 - i * 0.07); rings += `M${-k} ${y} Q0 ${y + len * 0.02} ${k} ${y} `; }
  return `<path ${C('bait-line')} fill="none" d="${legs}M${-w * 0.4} ${len * 0.03} C${-w * 1.7} ${-len * 0.02} ${-w * 1.75} ${len * 0.3} ${-w * 1.55} ${len * 0.6} M${w * 0.4} ${len * 0.03} C${w * 1.7} ${-len * 0.02} ${w * 1.75} ${len * 0.3} ${w * 1.55} ${len * 0.6}"/>
    <path ${C('bait')} d="M0 0 C${w} ${len * 0.03} ${w * 1.15} ${len * 0.2} ${w} ${body} L${w * 0.5} ${len * 0.86} L${-w * 0.5} ${len * 0.86} L${-w} ${body} C${-w * 1.15} ${len * 0.2} ${-w} ${len * 0.03} 0 0 Z"/>
    <path ${C('bait')} d="M${-w * 0.5} ${len * 0.85} L${-w * 1.3} ${len} L0 ${len * 0.97} L${w * 1.3} ${len} L${w * 0.5} ${len * 0.85} Z"/><path ${C('bait-line')} fill="none" d="M${-w} ${body} Q0 ${body + len * 0.03} ${w} ${body} ${rings}"/>
    <circle ${C('bait-eye')} cx="${-w * 0.4}" cy="${len * 0.05}" r="1.6"/><circle ${C('bait-eye')} cx="${w * 0.4}" cy="${len * 0.05}" r="1.6"/>`;
}

function drawPart(p, ctx) {
  const t = p.type, L = String(p.label || '').toLowerCase(), size = p.size || '';
  const H = ctx.h; // row height (lines stretch to it)
  if (/^no\s/i.test(L) && !LINE_TYPES.has(t)) {
    // a part a source leaves out ("No swivel (Salt Strong uses none)"): the line runs straight through a dashed outline
    return { h: 36, line: true, svg: `${stem(0, 36)}<rect class="ra-ghost" x="-7" y="7" width="14" height="22" rx="6"/>` };
  }
  switch (t) {
    case 'braid': {
      const w = lineWidth(size) * 0.62;
      let a = 'M0 0', b = 'M0 0';
      for (let y = 0; y < H; y += 10) { const e = Math.min(y + 10, H); a += ` Q3 ${y + 2.5} 0 ${y + 5} Q-3 ${y + 7.5} 0 ${e}`; b += ` Q-3 ${y + 2.5} 0 ${y + 5} Q3 ${y + 7.5} 0 ${e}`; }
      return { h: H, line: true, svg: `<path ${C('braid')} d="${a}" fill="none" stroke-width="${w}"/><path ${C('braid')} d="${b}" fill="none" stroke-width="${w}"/>` };
    }
    case 'mono': return { h: H, line: true, svg: stem(0, H, 'mono', lineWidth(size)) };
    case 'fluoro': {
      const w = lineWidth(size);
      return { h: H, line: true, svg: `<line ${C('fluoro-halo')} x1="0" y1="0" x2="0" y2="${H}" stroke-width="${w + 5}"/>${stem(0, H, 'fluoro', w)}` };
    }
    case 'wire': {
      const cable = /cable|strand/.test(L);
      const tw = (y, d) => `<path ${C('wire')} fill="none" d="M0 ${y} l3 ${d * 2} l-6 ${d * 2} l6 ${d * 2} l-3 ${d * 2}"/>`;
      return { h: H, line: true, svg: cable
        ? `<line ${C('wire')} x1="-1.4" y1="0" x2="-1.4" y2="${H}"/><line ${C('wire')} x1="1.4" y1="0" x2="1.4" y2="${H}"/>`
        : `${tw(0, 1)}${stem(8, H - 8, 'wire')}${tw(H, -1)}` };
    }
    case 'lead-core': {
      let s = ''; const cols = ['braid', 'bead', 'mono', 'fluoro'];
      for (let y = 0, k = 0; y < H; y += 10, k++) s += `<line ${C(cols[k % 4])} x1="0" y1="${y}" x2="0" y2="${Math.min(y + 10, H)}" stroke-width="3.4"/>`;
      return { h: H, line: true, svg: s };
    }
    case 'bimini-loop': {
      let tw = 'M0 0';
      for (let y = 0; y < 16; y += 4) tw += ` L-4 ${y + 2} L4 ${y + 4}`;
      return { h: Math.max(H, 52), line: true, svg: `<path ${C('braid')} d="${tw}" fill="none"/><path ${C('braid')} fill="none" stroke-width="2.4" d="M0 16 C-11 24 -9 44 0 ${Math.max(H, 52)} C9 44 11 24 0 16"/>` };
    }
    case 'swivel': {
      const ball = /ball/.test(L), black = /black/.test(L);
      return { h: 38, svg: `${eye(0, 4.5)}<rect ${C(black ? 'metal-dark' : 'metal-fill')} x="-6" y="9" width="12" height="20" rx="5.5"/>${ball ? `<circle ${C('metal')} cx="0" cy="19" r="2.6" fill="none"/>` : `<line ${C('metal')} x1="-6" y1="19" x2="6" y2="19"/>`}${eye(29, 4.5)}` };
    }
    case 'snap-swivel':
      return { h: 58, svg: `${eye(0, 4)}<rect ${C('metal-fill')} x="-5.5" y="8" width="11" height="17" rx="5"/>${eye(25, 3.6)}
        <path ${C('metal')} fill="none" d="M0 32 L-6 38 L-6 52 Q-6 57 0 57 Q6 57 6 52 L6 40 L1 36"/>` };
    case 'three-way-swivel':
      return { h: 46, branchX: 22, svg: `${eye(0, 4.5)}<circle ${C('metal-fill')} cx="0" cy="23" r="7.5"/>${eye(33, 4.5)}<line ${C('metal')} x1="7.5" y1="23" x2="13" y2="23"/><circle ${C('metal')} cx="17.5" cy="23" r="4.5" fill="none"/>` };
    case 'dropper-loop':
      // two floss loops on a wind-on with the light breakaway line tied between them (daytime swordfish)
      if (/two\b.*floss loops/.test(L)) return { h: 52, branchX: 30, line: true, svg: `${stem(0, 52, 'mono', 2.6)}<ellipse ${C('cord')} fill="none" cx="7" cy="10" rx="7" ry="5"/><ellipse ${C('cord')} fill="none" cx="7" cy="36" rx="7" ry="5"/><path ${C('tie')} fill="none" d="M14 10 Q30 11 30 20 Q30 34 14 36"/>` };
      return { h: 40, branchX: 30, line: true, svg: `${stem(0, 40, 'mono', 2.6)}<path ${C('mono')} fill="none" stroke-width="2.4" d="M0 14 C10 6 30 10 30 20 C30 30 10 34 0 26"/>` };
    case 'crimp':
      return { h: 26, svg: `${stem(0, 26, 'line')}<rect ${C('metal-fill')} x="-5.5" y="5" width="11" height="16" rx="2"/><line ${C('metal')} x1="-5.5" y1="11" x2="5.5" y2="11"/><line ${C('metal')} x1="-5.5" y1="15" x2="5.5" y2="15"/>` };
    case 'trolling-lead': {
      const s = weightScale(size); const h = 58 * s;
      return { h: h + 14, svg: `${eye(0, 4)}<path ${C('lead')} d="M0 8 C${12 * s} ${8 + h * 0.2} ${12 * s} ${8 + h * 0.78} 0 ${8 + h} C${-12 * s} ${8 + h * 0.78} ${-12 * s} ${8 + h * 0.2} 0 8 Z"/>${eye(h + 6, 4)}` };
    }
    case 'sinker': {
      const s = weightScale(size);
      if (/split[- ]?shot/.test(L)) return { h: 22, svg: `${stem(0, 22)}<circle ${C('lead')} cx="0" cy="11" r="${5 * s}"/><line ${C('lead-line')} x1="${-5 * s}" y1="11" x2="${5 * s}" y2="11"/>` };
      if (/pyramid/.test(L)) { const a = 16 * s; return { h: a * 1.5 + 10, svg: `${eye(0, 4)}<path ${C('lead')} d="M0 8 L${a * 0.75} ${8 + a * 1.4} L${-a * 0.75} ${8 + a * 1.4} Z"/>` }; }
      if (/sputnik|spider|grapnel/.test(L)) { const r = 9 * s; return { h: 2 * r + 22, svg: `${eye(0, 4)}<circle ${C('lead')} cx="0" cy="${8 + r}" r="${r}"/><path ${C('wire')} fill="none" d="M${-r * 0.6} ${8 + r * 1.6} l-7 12 M${r * 0.6} ${8 + r * 1.6} l7 12 M0 ${8 + 2 * r} l0 12"/>` }; }
      const sliding = /egg|slid|knocker|between/.test(L) || (!ctx.last && !/bank|teardrop|bell|ball|drop weight|pyramid|breakaway/.test(L));
      if (sliding) { const rx = 8.5 * s, ry = 15 * s; return { h: 2 * ry + 12, line: true, svg: `${stem(0, 2 * ry + 12)}<ellipse ${C('lead')} cx="0" cy="${ry + 6}" rx="${rx}" ry="${ry}"/><line ${C('lead-line')} x1="0" y1="6" x2="0" y2="${2 * ry + 6}"/>` }; }
      const k = 18 * s, brk = /breakaway|break[- ]away/.test(L);
      return { h: k * 1.9 + 12, svg: `${brk ? `<line ${C('tie')} x1="0" y1="0" x2="0" y2="10"/>` : eye(0, 4)}<path ${C('lead')} d="M0 9 C${k * 0.7} ${9 + k * 0.7} ${k * 0.85} ${9 + k * 1.2} ${k * 0.55} ${9 + k * 1.6} Q0 ${9 + k * 2.05} ${-k * 0.55} ${9 + k * 1.6} C${-k * 0.85} ${9 + k * 1.2} ${-k * 0.7} ${9 + k * 0.7} 0 9 Z"/>` };
    }
    case 'bead': {
      const n = Math.max(1, Math.min(p.count || 1, 4)); const h = 10 + n * 13;
      let s = stem(0, h);
      for (let i = 0; i < n; i++) s += `<circle ${C(/glow|lum/.test(L) ? 'glow' : 'bead')} cx="0" cy="${11 + i * 13}" r="6"/>`;
      return { h, svg: s };
    }
    case 'hook': {
      const s = hookScale(size); const kind = /treble/.test(L) ? 'treble' : /circle/.test(L) ? 'circle' : 'j';
      const n = Math.max(1, Math.min(p.count || 1, 2));
      const one = hookPath(kind, s);
      const h = 40 * s + 2;
      if (/skirt/.test(L)) {
        let sk = ''; for (let i = -3; i <= 3; i++) sk += `<path ${C('skirt')} fill="none" d="M${i * 1.3} ${10 * s} q${i * 1.4} ${12 * s} ${i * 2.4} ${24 * s}"/>`;
        return { h: Math.max(h, 38 * s), svg: `<g ${C('hook')}>${one}</g><path ${C('lure-head')} d="M0 ${7 * s} C${4 * s} ${7 * s} ${4.5 * s} ${11 * s} ${3.5 * s} ${12 * s} L${-3.5 * s} ${12 * s} C${-4.5 * s} ${11 * s} ${-4 * s} ${7 * s} 0 ${7 * s} Z"/>${sk}` };
      }
      if (n === 1) return { h, svg: `<g ${C('hook')}>${one}</g>` };
      return { h: h * 1.75, svg: `<g ${C('hook')}>${one}</g>${stem(28 * s, h * 0.75, 'wire')}<g ${C('hook')} transform="translate(0 ${h * 0.75})">${one}</g>` };
    }
    case 'assist-hook': {
      const n = /single/.test(L) ? 1 : Math.max(1, Math.min(p.count || 2, 3)); const s = 0.9; let out = `<circle ${C('metal')} cx="0" cy="4" r="4" fill="none"/>`;
      for (let i = 0; i < n; i++) {
        const dx = (i - (n - 1) / 2) * 16;
        out += `<path ${C('cord')} fill="none" d="M0 8 Q${dx} 14 ${dx} 22"/><g ${C('hook')} transform="translate(${dx} 20)">${hookPath('j', s)}</g>`;
      }
      return { h: 58, svg: out };
    }
    case 'jig': {
      const s = weightScale(size);
      if (/jig ?head|jighead/.test(L)) {
        const r = 8 * s;
        const plastic = /plastic|paddle|grub|twister|curly/.test(L) ? `<path ${C('plastic')} d="M-4 ${7 + 2 * r} C-6 ${2 * r + 20} -5 ${2 * r + 34} -1 ${2 * r + 42} L6 ${2 * r + 54} L-8 ${2 * r + 52} L-4 ${2 * r + 42} C-9 ${2 * r + 32} -9 ${2 * r + 18} -4 ${7 + 2 * r} Z"/>` : '';
        return { h: 2 * r + (plastic ? 58 : 34), svg: `${eye(0, 3.5)}<g ${C('hook')} transform="translate(0 ${2 * r - 2})">${hookPath(/circle/.test(L) ? 'circle' : 'j', 0.9)}</g>${plastic}<circle ${C('jig')} cx="0" cy="${7 + r}" r="${r}"/><circle ${C('bait-eye')} cx="${r * 0.35}" cy="${5 + r}" r="1.8"/>` };
      }
      if (/bucktail/.test(L)) {
        const r = 8 * s; let hair = ''; for (let i = -3; i <= 3; i++) hair += `<path ${C('hair')} fill="none" d="M${i * 2} ${7 + 2 * r} q${i * 2} 14 ${i * 3} 30"/>`;
        const tail = /twister|curly|grub|soft|plastic|trailer/.test(L) ? `<path ${C('plastic')} d="M-3 ${2 * r + 26} C-4 ${2 * r + 34} 3 ${2 * r + 40} 0 ${2 * r + 48} C6 ${2 * r + 54} 10 ${2 * r + 50} 7 ${2 * r + 58} C14 ${2 * r + 52} 8 ${2 * r + 40} 4 ${2 * r + 34} L3 ${2 * r + 26} Z"/>` : '';
        return { h: 2 * r + (tail ? 62 : 44), svg: `${eye(0, 3.5)}${tail}<path ${C('jig')} d="M0 7 C${r * 1.3} 7 ${r * 1.3} ${7 + 2 * r} 0 ${7 + 2 * r} C${-r * 1.3} ${7 + 2 * r} ${-r * 1.3} 7 0 7 Z"/>${hair}<g ${C('hook')} transform="translate(0 ${2 * r + 4})">${hookPath('j', 0.95)}</g>` };
      }
      if (/spoon/.test(L)) { const h = 40 * s; return { h: h + 22, svg: `${eye(0, 3.5)}<path ${C('spoon')} d="M0 8 C${12 * s} ${8 + h * 0.2} ${10 * s} ${8 + h} 0 ${8 + h} C${-10 * s} ${8 + h} ${-8 * s} ${8 + h * 0.2} 0 8 Z"/><g ${C('hook')} transform="translate(0 ${4 + h})">${hookPath('j', 0.6)}</g>` }; }
      if (/pompano|banana/.test(L)) return { h: 50, svg: `${eye(0, 3)}<g ${C('hook')} transform="translate(3 14)">${hookPath('j', 0.7)}</g><path ${C('jig')} d="M0 6 C9 10 11 22 6 30 L-3 30 C0 22 -2 12 0 6 Z"/><path ${C('hair')} fill="none" d="M2 30 l-4 12 M4 30 l0 12 M6 30 l3 12"/>` };
      if (/slow[- ]?pitch|flutter|butterfly/.test(L)) { const h = 62 * s; const tailEye = ctx.last ? '' : eye(8 + h - 1, 3.2); return { h: h + (tailEye ? 16 : 10), svg: `${eye(0, 4)}${tailEye}<path ${C('jig')} d="M0 8 C${16 * s} ${8 + h * 0.25} ${10 * s} ${8 + h * 0.8} 0 ${8 + h} C${-6 * s} ${8 + h * 0.7} ${-14 * s} ${8 + h * 0.3} 0 8 Z"/><path ${C('jig-shine')} fill="none" d="M2 ${14} C${8 * s} ${8 + h * 0.3} ${6 * s} ${8 + h * 0.6} 1 ${h}"/>` }; }
      const h = 66 * s; // speed / diamond / metal
      return { h: h + 10, svg: `${eye(0, 4)}<path ${C('jig')} d="M0 8 L${7 * s} ${8 + h * 0.3} L${4 * s} ${8 + h} L${-4 * s} ${8 + h} L${-7 * s} ${8 + h * 0.3} Z"/><line ${C('jig-shine')} x1="0" y1="12" x2="0" y2="${h}"/>` };
    }
    case 'lure': {
      if (/teaser|bird/.test(L)) return { h: 40, line: true, svg: `${stem(0, 40)}<path ${C('lure')} d="M0 12 C-6 14 -20 8 -24 16 C-14 16 -6 20 0 26 C6 20 14 16 24 16 C20 8 6 14 0 12 Z"/>` };
      if (/tube|surgical/.test(L)) return { h: 74, svg: `${eye(0, 3.5)}<path ${C('lure')} fill="none" stroke-width="6" d="M0 8 C10 24 -10 44 4 66"/><g ${C('hook')} transform="translate(4 58)">${hookPath('j', 0.6)}</g>` };
      if (/cedar/.test(L)) return { h: 64, svg: `${eye(0, 3)}<rect ${C('lead')} x="-6" y="6" width="12" height="12" rx="5"/><path ${C('wood')} d="M-6 18 L6 18 L3 58 L-3 58 Z"/>` };
      if (/feather/.test(L)) { let f = ''; for (let i = -3; i <= 3; i++) f += `<path ${C('skirt')} fill="none" d="M${i * 1.4} 18 q${i * 2} 18 ${i * 3.5} 34"/>`; return { h: 56, svg: `${eye(0, 3)}<path ${C('lead')} d="M0 6 C6 6 6 18 0 18 C-6 18 -6 6 0 6 Z"/>${f}` }; }
      if (/plug|popper|topwater|walk|nomad|dtx|minnow|diving|crank/.test(L) && !/skirt|ilander|chugger/.test(L)) {
        const lip = /nomad|dtx|diving|minnow|crank/.test(L);
        return { h: 76, svg: `${eye(0, 3)}${lip ? `<path ${C('lure-lip')} d="M-7 10 L7 10 L4 18 L-4 18 Z"/>` : ''}<path ${C('lure')} d="M0 ${lip ? 16 : 7} C10 ${lip ? 22 : 12} 10 54 0 62 C-10 54 -10 ${lip ? 22 : 12} 0 ${lip ? 16 : 7} Z"/><circle ${C('bait-eye')} cx="3" cy="${lip ? 25 : 16}" r="2.2"/><g ${C('hook')} transform="translate(0 60)">${hookPath('treble', 0.45)}</g>` };
      }
      if (/soft|plastic|paddle|shrimp|tail/.test(L)) return { h: 54, svg: `${stem(0, 6)}<path ${C('plastic')} d="M0 4 C6 8 6 34 2 42 L8 52 L-8 52 L-2 42 C-6 34 -6 8 0 4 Z"/>` };
      if (/ballyhoo/.test(L) && !/skirt|lure/.test(L)) return { h: 92, svg: `${stem(0, 10)}<g transform="translate(0 12)">${fishShape(78, 'ballyhoo')}</g>` };
      // skirted trolling lure (chrome head, sea witch, skirt)
      let sk = ''; for (let i = -4; i <= 4; i++) sk += `<path ${C('skirt')} fill="none" d="M${i * 1.6} 24 q${i * 1.2} 20 ${i * 2.6} 40"/>`;
      const hookIn = ctx.last ? `<g ${C('hook')} transform="translate(0 30)">${hookPath('j', 0.95)}</g>` : '';
      return { h: hookIn ? 74 : 70, line: /witch|skirt \(optional\)|optional/.test(L), svg: `${/witch|optional/.test(L) ? stem(0, 70) : eye(0, 3)}${hookIn}<path ${C('lure-head')} d="M0 6 C8 6 9 16 7 24 L-7 24 C-9 16 -8 6 0 6 Z"/>${sk}` };
    }
    case 'bait': {
      if (/lobster/.test(L)) return { h: 92, svg: `${stem(0, 6)}<g transform="translate(0 8)">${lobsterShape(78)}</g>` };
      if (/strip/.test(L)) return { h: 62, svg: `${stem(0, 6)}<path ${C('bait')} d="M-6 6 L7 5 C10 22 3 34 5 46 L2 58 L-1 47 C-7 34 -3 22 -6 6 Z"/><path ${C('bait-line')} fill="none" d="M1 10 C4 24 -2 34 2 50"/>` };
      if (/halved|quartered|cut|chunk|clipped/.test(L)) return { h: 40, svg: `${stem(0, 8)}<path ${C('bait')} d="M-12 10 L11 8 L14 30 L-10 34 Z"/><path ${C('bait-line')} fill="none" d="M-6 12 L-3 31 M4 10 L6 31"/>` };
      if (/fiddler/.test(L)) return { h: 46, svg: `${stem(0, 8)}<ellipse ${C('bait')} cx="0" cy="26" rx="11" ry="8"/><path ${C('bait')} d="M9 20 C18 10 28 12 26 20 C24 26 16 24 11 24 Z"/><path ${C('bait-line')} fill="none" d="M-9 22 l-8 -5 M-10 27 l-9 0 M-9 31 l-8 5 M8 30 l8 5"/>` };
      if (/crab/.test(L)) return { h: 46, svg: `${stem(0, 8)}<ellipse ${C('bait')} cx="0" cy="26" rx="15" ry="11"/><path ${C('bait-line')} fill="none" d="M-13 20 l-9 -6 M-14 26 l-10 0 M-13 32 l-9 6 M13 20 l9 -6 M14 26 l10 0 M13 32 l9 6"/>` };
      if (/shrimp/.test(L)) return { h: 56, svg: `${stem(0, 6)}<path ${C('bait')} d="M0 6 C14 10 16 36 4 48 L-2 54 L-6 48 C4 38 4 16 -6 10 Z"/><path ${C('bait-line')} fill="none" d="M-2 8 l-10 -8 M0 7 l-6 -10"/>` };
      if (/eel/.test(L)) return { h: 92, svg: `${stem(0, 6)}<path ${C('bait')} d="M-4 8 C-6 4 6 4 5 9 C16 26 -6 44 10 62 C17 72 4 82 4 91 L1 91 C0 82 11 73 4 64 C-12 46 8 28 -4 8 Z"/><circle ${C('bait-eye')} cx="1.5" cy="8" r="1.4"/>` };
      if (/squid/.test(L)) return { h: 84, svg: `${stem(0, 6)}<path ${C('bait')} d="M0 6 C12 14 11 44 8 54 L-8 54 C-11 44 -12 14 0 6 Z"/><path ${C('bait-line')} fill="none" d="M-6 54 q-3 14 -6 26 M-2 54 q-1 14 -2 28 M2 54 q1 14 2 28 M6 54 q3 14 6 26"/>` };
      if (/chunk|cut|crab|clam|piece|sewn/.test(L)) return { h: 40, svg: `${stem(0, 8)}<path ${C('bait')} d="M-12 10 L11 8 L14 30 L-10 34 Z"/><path ${C('bait-line')} fill="none" d="M-6 12 L-3 31 M4 10 L6 31"/>` };
      if (/ballyhoo/.test(L)) return { h: 92, svg: `${stem(0, 10)}<g transform="translate(0 12)">${fishShape(78, 'ballyhoo')}</g>` };
      return { h: 62, svg: `${stem(0, 6)}<g transform="translate(0 6)">${fishShape(54, 'fish')}</g>` };
    }
    case 'float': {
      if (/balloon/.test(L)) return { h: 50, line: true, svg: `${stem(0, 50)}<circle ${C('float')} cx="16" cy="18" r="12"/><path ${C('line')} fill="none" d="M16 30 Q10 38 0 36"/>` };
      if (/popping|cork/.test(L)) return { h: 64, line: true, svg: `${stem(0, 64)}<path ${C('float')} d="M-11 10 L11 10 L6 40 L-6 40 Z"/><circle ${C('bead')} cx="0" cy="46" r="3.5"/><circle ${C('bead')} cx="0" cy="54" r="3.5"/>` };
      return { h: 52, line: true, svg: `${stem(0, 52)}<path ${C('float')} d="M0 6 C8 14 8 38 0 46 C-8 38 -8 14 0 6 Z"/><line ${C('float-band')} x1="-6.6" y1="20" x2="6.6" y2="20"/>` };
    }
    case 'release-clip':
      return { h: 46, line: true, svg: `${stem(0, 46)}<path ${C('metal')} fill="none" d="M0 10 L16 10 L16 22 Q16 28 9 28 L0 28"/><circle ${C('metal-fill')} cx="16" cy="10" r="3"/>${/kite/.test(L) ? `<path ${C('tie')} fill="none" d="M16 10 L30 -2"/>` : ''}` };
    case 'dredge': {
      // six arms spreading down from a hub, a pair of baits on each, no hooks
      let s = stem(0, 12) + eye(8, 4), fish = '';
      for (let i = 0; i < 6; i++) {
        const x = -25 + i * 10, y = 34 + (i === 0 || i === 5 ? 0 : i === 1 || i === 4 ? 6 : 9);
        s += `<path ${C('metal')} fill="none" d="M0 17 L${x} ${y}"/><path ${C('line')} fill="none" stroke-width="1.2" d="M${x} ${y} L${x} ${y + 34}"/>`;
        for (const dy of [5, 34]) fish += `<g transform="translate(${x} ${y + dy})">${fishShape(24, 'fish')}</g>`;
      }
      return { h: 104, svg: `${s}${fish}<circle ${C('metal-fill')} cx="0" cy="17" r="4"/>` };
    }
    case 'light':
      return { h: 50, line: true, svg: `${stem(0, 50)}<rect ${C('light')} x="-6" y="10" width="12" height="30" rx="6"/><path ${C('light-ray')} fill="none" d="M-12 16 l-7 -4 M-13 25 l-8 0 M-12 34 l-7 4 M12 16 l7 -4 M13 25 l8 0 M12 34 l7 4"/>` };
    case 'sabiki': {
      let s = stem(0, 96, 'mono', 1.8);
      for (let i = 0; i < 4; i++) { const y = 8 + i * 19; s += `<path ${C('mono')} fill="none" stroke-width="1.4" d="M0 ${y} L10 ${y + 4}"/><path ${C('skirt')} d="M10 ${y + 2} l6 2 l-3 6 Z"/><g ${C('hook')} transform="translate(12 ${y + 4})">${hookPath('j', 0.38)}</g>`; }
      return { h: 100, svg: s };
    }
    default:
      return { h: 36, svg: `${stem(0, 36)}<rect ${C('metal')} x="-10" y="6" width="20" height="24" fill="none"/><text class="ra-q" x="0" y="23" text-anchor="middle">?</text>` };
  }
}


// ---- Rigged bait: the bait is drawn around the hooks that hold it, so you can see where each hook goes ----
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** lobster (drawn around both hooks, head and tail), compact (crab, shrimp, chunk, squid, eel: drawn on the last hook), ballyhoo, or fish (drawn around every hook in it). */
export function baitKind(label) {
  const L = String(label || '').toLowerCase();
  if (/lobster/.test(L)) return 'lobster';
  if (/crab|shrimp|chunk|cut|clam|strip|sewn|eel|squid|piece|soft|plastic|tail|grub/.test(L)) return 'compact';
  if (/ballyhoo/.test(L)) return 'ballyhoo';
  return 'fish';
}
/** A bait the rig names only in a hook's label ("Circle hook + live crab", "jighead tipped with bait"), or a live-bait
 *  stinger rig with no bait part. Returns the bait's label or null. */
export function impliedBait(rig) {
  const parts = rig.parts || [];
  if (!parts.length || parts.some((p) => p.type === 'bait')) return null;
  for (const p of parts) {
    if (!/^(hook|jig)$/.test(p.type)) continue;
    const L = String(p.label || '');
    const m = L.match(/\+\s*(.+)$/) || (/tipped with\s+bait$/i.test(L) ? [0, 'small piece of bait'] : L.match(/tipped with\s+(.+)$/i)) || (/bait sewn on/i.test(L) ? [0, 'bait, sewn on'] : null);
    if (m && !/plastic|twister|grub|soft/i.test(m[1])) return cap(m[1].replace(/\s*\(.*\)\s*$/, '').trim());
  }
  if (parts.some((p) => /stinger/i.test(p.label || '')) && /live bait/i.test(rig.summary || '')) return 'Live bait';
  return null;
}
/** Part rows above a bait that sit in or on it: hooks, stinger wire and its hinge, a chin weight, a jig head, and a
 *  ballyhoo's skirt. Returns their row indexes, top first (empty when the bait hangs on its own). */
function baitChain(rows, bi) {
  const kind = baitKind(rows[bi].p.label);
  const chain = [];
  let below = rows[bi].p;
  for (let i = bi - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.kind !== 'part') continue;
    if (r.col !== 'main') continue;
    const p = r.p, L = String(p.label || '').toLowerCase(), B = String(below.label || '').toLowerCase();
    const ok = /^(hook|assist-hook)$/.test(p.type) || (p.type === 'jig' && /head|bucktail/.test(L))
      || (LINE_TYPES.has(p.type) && /stinger|trailer/.test(L))
      || (/^(swivel|crimp)$/.test(p.type) && /stinger|trailer/.test(B))
      || (p.type === 'sinker' && (/chin/.test(L) || (kind === 'ballyhoo' && /optional|not used/.test(L))))
      || (kind === 'ballyhoo' && p.type === 'lure' && chain.length > 0);
    if (!ok) break;
    chain.unshift(i);
    below = p;
    if (p.type === 'lure') break;
  }
  return chain;
}
/** Half-width of the bait body (0-1) a fraction f of the way from nose to tail. */
function bodyW(f) { return f <= 0.36 ? Math.sin((f / 0.36) * Math.PI / 2) : Math.max(0.22, 1 - ((f - 0.36) / 0.5) * 0.78); }
/** A baitfish seen from the side, nose up at y0, tail at y1, with its dorsal fin ending just ahead of the first stinger. */
function riggedFish(x, y0, y1, kind, stingerY, bridle) {
  const len = y1 - y0;
  const bh = kind === 'ballyhoo';
  // (the belly leans left of the line, so a fish stays inside the drawing: x - 1.72 w >= 4)
  const w = bh ? clamp(len * 0.065, 8, 15) : clamp(len * 0.14, 15, Math.min(30, (x - 4) / 1.72));
  // the line, stinger wire and trebles run just inside the bait's back (right side); the belly hangs to the left
  const lean = bh ? 0 : 0.72;
  const P = (fx, fy) => `${(x + (fx - lean * bodyW(clamp(fy, 0, 0.86))) * w).toFixed(1)} ${(y0 + fy * len).toFixed(1)}`;
  const body = `M${P(0, 0)} C${P(0.75, 0.02)} ${P(1, 0.18)} ${P(1, 0.36)} C${P(1, 0.58)} ${P(0.55, 0.78)} ${P(0.22, 0.86)} L${P(-0.22, 0.86)} C${P(-0.55, 0.78)} ${P(-1, 0.58)} ${P(-1, 0.36)} C${P(-1, 0.18)} ${P(-0.75, 0.02)} ${P(0, 0)} Z`;
  const tail = `M${P(0.2, 0.85)} L${P(1.05, 1)} L${P(0, 0.93)} L${P(-1.05, 1)} L${P(-0.2, 0.85)} Z`;
  let fe = stingerY != null ? (stingerY - y0) / len - 0.03 : (bh ? 0.78 : 0.5);
  fe = clamp(fe, bh ? 0.6 : 0.32, 0.8);
  const fs = fe - (bh ? 0.12 : 0.2);
  const fin = `M${P(bodyW(fs), fs)} L${P(bodyW(fs) + 0.75, fs + (fe - fs) * 0.6)} L${P(bodyW(fe), fe)} Z`;
  const af = bh ? 0.66 : 0.6;
  const anal = `M${P(-bodyW(af), af)} L${P(-bodyW(af) - 0.5, af + 0.08)} L${P(-bodyW(af + 0.12), af + 0.12)} Z`;
  // a bridle: a small floss loop through the nose, the hook riding on top of it
  const loop = bridle ? `<ellipse ${C('cord')} fill="none" stroke-width="1.6" cx="${x}" cy="${(y0 + Math.min(10, len * 0.05)).toFixed(1)}" rx="${(w * 0.35).toFixed(1)}" ry="3.2"/>` : '';
  const beak = bh ? `<line ${C('bait-line')} x1="${x}" y1="${y0}" x2="${x}" y2="${(y0 - Math.min(26, len * 0.12)).toFixed(1)}" stroke-width="2.4"/>` : '';
  return `<g class="ra-rigged">${beak}<path ${C('bait')} d="${fin}"/><path ${C('bait')} d="${anal}"/><path ${C('bait')} d="${tail}"/><path ${C('bait')} d="${body}"/>
    <path ${C('bait-line')} fill="none" d="M${P(0.72, 0.12)} Q${P(0, 0.17)} ${P(-0.72, 0.12)}"/>
    <circle ${C('bait-eye')} cx="${(x + (0.38 - lean * bodyW(0.055)) * w).toFixed(1)}" cy="${(y0 + len * 0.055).toFixed(1)}" r="${clamp(w * 0.13, 1.8, 3.4).toFixed(1)}"/>${loop}</g>`;
}

function jointSymbol(c, y, x) {
  const t = c?.type || 'knot';
  // a split ring links the part above to the part below: it spans the whole knot row
  if (/split ring/i.test(c?.name || '') && !/solid ring/i.test(c?.name || '')) {
    return `<ellipse ${C('metal')} fill="none" cx="${x - 1.2}" cy="${y + JOINT / 2}" rx="4.6" ry="${JOINT / 2 + 1}"/><ellipse ${C('metal')} fill="none" cx="${x + 1.2}" cy="${y + JOINT / 2}" rx="4.6" ry="${JOINT / 2 + 1}"/>`;
  }
  const cy = y + JOINT - 7;
  if (t === 'crimp') return `<rect ${C('metal-fill')} x="${x - 4.5}" y="${cy - 7}" width="9" height="14" rx="1.5"/><line ${C('metal')} x1="${x - 4.5}" y1="${cy - 2}" x2="${x + 4.5}" y2="${cy - 2}"/><line ${C('metal')} x1="${x - 4.5}" y1="${cy + 2}" x2="${x + 4.5}" y2="${cy + 2}"/>`;
  if (t === 'clip') return `<path ${C('metal')} fill="none" d="M${x} ${cy - 8} l-4 4 l0 7 q0 4 4 4 q4 0 4 -4 l0 -6"/>`;
  if (t === 'loop') return `<circle ${C('knot-soft')} cx="${x}" cy="${cy}" r="4" fill="none"/>`;
  return `<rect ${C('knot-fill')} x="${x - 4}" y="${cy - 6}" width="8" height="12" rx="3"/><path ${C('knot')} fill="none" d="M${x - 4} ${cy - 3} L${x + 4} ${cy - 5} M${x - 4} ${cy + 1} L${x + 4} ${cy - 1} M${x - 4} ${cy + 5} L${x + 4} ${cy + 3}"/>`;
}


// ---- Cut list: how long to cut each piece of line or wire ----
// Finished lengths come from the rig's own sourced text (part.length). The extra each knot uses comes from the knot
// guides' own words ("Pass about 6 in of wire through the eye"). Nothing here is guessed: no length, no number.
const IN = (v, u) => (/ft/.test(u) ? v * 12 : v);
/** "18 in", "4-5 in", "about 3 ft", "10-15 ft", "18 in-2 ft", "~6 in" -> { lo, hi, about } in inches, or null. */
export function parseLength(t) {
  const s = String(t || '').toLowerCase();
  if (/arm'?s length|set by|remainder|rest of/.test(s)) return null; // not one measurable length: show the words
  const about = /about|~|approx|roughly/.test(s);
  let m = s.match(/(\d+(?:\.\d+)?)\s*(in|ft)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(in|ft)\b/);
  if (m) return { lo: IN(+m[1], m[2]), hi: IN(+m[3], m[4]), about };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(in|ft)\b/);
  if (m) return { lo: IN(+m[1], m[3]), hi: IN(+m[2], m[3]), about };
  m = s.match(/(\d+(?:\.\d+)?)\s*(in|ft)\b/);
  if (m) return { lo: IN(+m[1], m[2]), hi: IN(+m[1], m[2]), about };
  return null;
}
function fmtIn(lo, hi, about) {
  const one = (v) => (v >= 36 ? `${Math.round((v / 12) * 2) / 2} ft` : `${Math.round(v)} in`);
  const ft = hi >= 36;
  const txt = lo === hi ? one(lo) : ft ? `${Math.round((lo / 12) * 2) / 2}-${Math.round((hi / 12) * 2) / 2} ft` : `${Math.round(lo)}-${Math.round(hi)} in`;
  return (about ? 'about ' : '') + txt;
}
/** The tag one end of a piece uses in this knot, from the knot guide's text: { inches, name } or { inches: null }. */
function knotTag(f) {
  if (!f?.knot) return null;
  const txt = (f.knot.steps || []).slice(0, 3).map((x) => x.text || '').join(' ');
  const m = txt.match(/(?:pass|double|lay|overlap[^.]*?by|tie a loose overhand knot)\s*(?:about\s*)?(\d+)\s*in\b/i);
  return { inches: m ? Number(m[1]) : null, name: f.knot.name.replace(/\s*\(.*\)$/, '') };
}
const isMainLine = (p, i) => i === 0 && /main|backing|spool/i.test(p.label || '');
/** Rows of the cut list for a drawn rig: one per piece of line or wire below the main line. */
export function cutList(rows) {
  const out = [];
  rows.forEach((r, idx) => {
    if (r.kind !== 'part' || !LINE_TYPES.has(r.p.type) || (r.col === 'main' && isMainLine(r.p, idx))) return;
    const top = rows[idx - 1]?.kind === 'joint' ? rows[idx - 1] : null;
    const bot = rows[idx + 1]?.kind === 'joint' && rows[idx + 1].col === r.col ? rows[idx + 1] : null;
    const ends = [];
    for (const [j, where] of [[top, 'top'], [bot, 'bottom']]) {
      if (!j || !j.c) continue;
      const t = j.c.type || 'knot';
      if (t === 'loop' && !/knot|loop knot|surgeon|bimini/i.test(j.c.name || '')) continue; // threaded, slides: no tie
      if (t === 'clip') continue;
      const f = knotFor(j.c, j.above, j.below, j.up, j.down);
      const tag = knotTag(f);
      if (f?.knot?.id === 'crimp' || t === 'crimp') ends.push({ where, name: 'crimp', inches: null, note: 'a loop and a short tag' });
      else if (tag) ends.push({ where, name: /^[A-Z]{2}/.test(tag.name) ? tag.name : tag.name.charAt(0).toLowerCase() + tag.name.slice(1), inches: tag.inches });
      else ends.push({ where, name: /4-turn clinch/i.test(j.c.name || '') ? '4-turn clinch knot' : 'knot', inches: null });
    }
    const len = parseLength(r.p.length);
    const known = ends.filter((e) => e.inches);
    const add = known.reduce((a, e) => a + e.inches, 0);
    out.push({ idx, label: r.p.label || nameOf[r.p.type], size: r.p.size || '', finished: r.p.length || '', len, ends,
      cut: len ? (/up to|no more than|at most/i.test(r.p.length) ? 'up to ' : /at least|or longer|or more/i.test(r.p.length) ? 'at least ' : '') + fmtIn(len.lo + add, len.hi + add, len.about || add > 0) : null });
  });
  return out;
}
function cutListHTML(rows) {
  const list = cutList(rows);
  if (!list.length) return '';
  const endTxt = (e) => (e.inches ? `about ${e.inches} in for the ${e.name} at the ${e.where}` : `a little for the ${e.name === 'knot' ? 'knot' : e.name} at the ${e.where}${e.note ? ` (${e.note})` : ''}`);
  const li = list.map((c) => {
    const what = `<b>${esc(c.label)}</b>${c.size ? ` · ${esc(c.size)}` : ''}`;
    if (!c.finished) return `<li>${what}<br><span class="ra-cut-none">Length not given by this rig's sources.</span></li>`;
    const extra = c.ends.length ? ` (finished ${esc(c.finished)}, plus ${c.ends.map(endTxt).map(esc).join(' and ')})` : '';
    // crimps and knots with no tag length still use some line: say so before the number
    const over = c.cut && c.cut === c.finished && c.ends.length ? 'a little longer than ' : '';
    const cut = c.cut ? `Cut ${over}<b>${esc(c.cut)}</b>${extra}` : `Finished ${esc(c.finished)}${c.ends.length ? `; cut it longer by ${c.ends.map(endTxt).map(esc).join(' and ')}` : ''}`;
    return `<li>${what}<br>${cut}</li>`;
  }).join('');
  return `<details class="ra-cut" open><summary>Cut list: how long to cut each piece</summary><ol>${li}</ol>
    <p class="ra-note">Finished lengths come from the rig's sources. The extra for each knot is the tag its how-to-tie guide uses (tap the knot to see it); trim the tags after tying.</p></details>`;
}

// ---- Card text ----
function variantOf(entry, label) {
  for (const v of entry?.variants || []) { try { if (new RegExp(v.match, 'i').test(label || '')) return v; } catch { /* bad regex in data */ } }
  return null;
}
/** What the card says about one part: name, what, why, tip, sources. */
export function explainPart(p) {
  const base = PARTS?.types?.[p.type];
  if (!base) return { name: nameOf[p.type] || p.label || p.type, what: '', why: '', src: [] };
  const v = variantOf(base, p.label);
  return { name: v?.name || base.name, what: v?.what || base.what, why: v?.why || base.why, tip: v?.tip || (v ? '' : base.tip) || '', src: v?.src || base.src || [] };
}
/** What the card says about a knot, crimp, loop or clip. */
export function explainJoint(c) {
  const j = PARTS?.joins;
  if (!j) return { name: c?.name || 'Knot', what: '', why: '', src: [] };
  const named = c?.name ? j.named.find((n) => { try { return new RegExp(n.match, 'i').test(c.name); } catch { return false; } }) : null;
  const base = j[c?.type] || j.knot;
  const e = named || base;
  return { name: c?.name && !/^(knot|crimp|loop)$/i.test(c.name) ? c.name : e.name, what: e.what, why: e.why, tip: (!named && base.tip) || '', src: e.src || [] };
}

// ---- Knot guides ("How to tie") ----
const LINE_LIKE = new Set([...LINE_TYPES, 'bimini-loop']);
const EYED = new Set(['hook', 'swivel', 'snap-swivel', 'three-way-swivel', 'lure', 'jig']);
// Single-strand wire is haywired; cable (7-strand, 49-strand, coated) is crimped.
const isWire = (p) => p?.type === 'wire' && (/single[- ]strand/i.test(`${p.label || ''} ${p.size || ''}`)
  || !/cable|strand|7x7|49|multi|coated/i.test(`${p.label || ''} ${p.size || ''}`));
const isCable = (p) => p?.type === 'wire' && !isWire(p);
// A knot the rig doesn't name ("Knot", "Hook knot (not specified)", "Braid tied to snap swivel", no name at all)
const GENERIC = /^(knot|hook knot|swivel knot|leader knot|leader-to-swivel knot|leader knot to swivel|line-to-leader knot)\b|not specified|not named|^(braid|line|leader|main line) tied to /i;
const SLIDERS = new Set(['sinker', 'bead', 'float']);
/** Heaviest lb test in a line part's size ("80-130 lb" -> 130), or null. */
export function lineLb(p) {
  if (!p || !LINE_TYPES.has(p.type) || !p.size) return null;
  const m = [...String(p.size).matchAll(/(\d[\d,]*)\s*(?:-\s*(\d[\d,]*))?\s*lb/g)].map((x) => Number((x[2] || x[1]).replace(',', '')));
  return m.length ? Math.max(...m) : null;
}
/** A line's lb test; an unsized line ("Backbone between swivels") takes it from the same kind of line above it. */
function lbOf(line, up) {
  const own = lineLb(line);
  if (own) return own;
  const same = (up || []).find((p) => p !== line && p?.type === line?.type && lineLb(p));
  return same ? lineLb(same) : null;
}
/** The line a knot at this joint is tied in, looking past sliding sinkers, beads and floats. chain: nearest part first. */
function lineAt(chain) {
  for (const p of chain || []) { if (LINE_LIKE.has(p?.type)) return p; if (!SLIDERS.has(p?.type)) return null; }
  return null;
}

/**
 * Which knot guide fits this connection? above/below are the parts it joins; up/down (optional) are the parts above
 * and below in order, nearest first, so a knot under a sliding sinker can see the line it is tied in.
 * Returns { knot, suggested } or null. suggested = the rig doesn't name the knot; this is one that works there.
 */
export function knotFor(c, above, below, up = [above], down = [below]) {
  if (!KNOTS || !c || c.type === 'clip') return null;
  const get = (id) => KNOTS.find((k) => k.id === id) || null;
  const pick = (id, suggested) => { const k = get(id); return k ? { knot: k, suggested } : null; };
  if (c.knot) return pick(c.knot, false);
  const name = String(c.name || '').toLowerCase();
  if (/4-turn clinch/.test(name)) return null; // titanium: the improved clinch guide shows 5 wraps and an extra tuck, which is wrong here
  let best = null, at = Infinity;
  if (name) for (const k of KNOTS) for (const m of k.match || []) { const i = name.indexOf(m); if (i >= 0 && i < at) { best = k; at = i; } }
  if (best) return { knot: best, suggested: false };
  if (name === 'tied in line') {
    const loop = [above, below].find((p) => p?.type === 'dropper-loop');
    if (loop && !/floss/i.test(`${loop.label || ''} ${loop.notes || ''}`)) return pick('dropper-loop', false);
  }
  if (c.type === 'crimp') return pick('crimp', !name);
  if (c.type !== 'knot' || (name && !GENERIC.test(name))) return null;
  // Unnamed knot. A dropper loop is itself the knot (its own row opens that guide), and how the hook goes on varies.
  if ([above, below].some((p) => p?.type === 'dropper-loop')) return null;
  const lu = lineAt(up), ld = lineAt(down);
  // Wire: single-strand gets a haywire twist, cable a crimp, at a hook, swivel, lure or jig eye. Mono or fluoro to
  // single-strand wire gets an Albright; braid to wire or anything to cable, nothing.
  const wire = [above, below].find((p) => p?.type === 'wire');
  if (wire) {
    const other = wire === above ? below : above;
    // mono or fluoro to single-strand wire: an Albright (braid can slip in it, so nothing is suggested for braid)
    if ((other?.type === 'mono' || other?.type === 'fluoro') && isWire(wire)) return pick('albright', true);
    if (!EYED.has(other?.type)) return null;
    return pick(isWire(wire) ? 'haywire-twist' : 'crimp', true);
  }
  // Two lines (also through a sliding float, bead or sinker): braid to a mono or fluoro leader gets an FG knot; mono to
  // a leader up to 60 lb and no more than 2.5x the main line gets a uni-to-uni. Bigger jumps want a swivel, wind-on or
  // Bimini and Albright: nothing suggested.
  const ea = LINE_LIKE.has(above?.type) ? above : SLIDERS.has(above?.type) ? lu : null;
  const eb = LINE_LIKE.has(below?.type) ? below : SLIDERS.has(below?.type) ? ld : null;
  if (ea && eb) {
    if (ea.type === 'braid' && (eb.type === 'mono' || eb.type === 'fluoro')) return pick('fg-knot', true);
    if (ea.type === 'bimini-loop' || eb.type === 'bimini-loop') return null;
    const a = lbOf(ea, up), b = lbOf(eb, up);
    if (a && b && Math.max(a, b) <= 60 && Math.max(a, b) / Math.min(a, b) <= 2.5) return pick('uni-to-uni', true);
    return null;
  }
  // Line to an eye (hook, swivel, lure, sinker): a uni knot, the knot FWC names as good for braid that works in mono
  // and fluoro too. Heavy mono or fluoro (100 lb and up) is usually crimped instead, as is any line from 150 lb.
  const line = lu || ld;
  if (!line) return null;
  const lb = lbOf(line, up);
  if (lb && (lb >= 150 || (lb >= 100 && line.type !== 'braid'))) return pick('crimp', true);
  return pick('uni-knot', true);
}

const KC = { a: 'rk-a', b: 'rk-b', w: 'rk-w' };
const kc = (c) => KC[c] || 'rk-a';
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const strand = (c, d) => `<path class="rk-under" d="${esc(d)}"/><path class="${kc(c)}" d="${esc(d)}"/>`;
function knotPiece(p, mk) {
  const x = num(p.x), y = num(p.y);
  switch (p.k) {
    case 'line': return strand(p.c, p.d);
    case 'coil': case 'spiral': {
      const n = Math.max(1, num(p.n)), y1 = num(p.y1), step = (num(p.y2) - y1) / n, w = num(p.w) || 14;
      let d = p.k === 'coil' ? '' : `M${x} ${y1}`;
      for (let i = 0; i < n; i++) {
        const yy = y1 + i * step;
        d += p.k === 'coil' ? `M${x - w} ${yy + step * 0.1} L${x + w} ${yy + step * 0.9} `
          : ` Q${x + w * 1.4} ${yy + step * 0.25} ${x} ${yy + step * 0.5} Q${x - w * 1.4} ${yy + step * 0.75} ${x} ${yy + step}`;
      }
      return strand(p.c, d);
    }
    case 'twist': {
      const n = Math.max(1, num(p.n)), y1 = num(p.y1), len = num(p.y2) - y1, w = num(p.w) || 8, pts = 6 * n;
      let d1 = '', d2 = '';
      for (let i = 0; i <= pts; i++) {
        const yy = (y1 + (len * i) / pts).toFixed(1), sn = Math.sin((Math.PI * n * i) / pts) * w;
        d1 += `${i ? ' L' : 'M'}${(x + sn).toFixed(1)} ${yy}`;
        d2 += `${i ? ' L' : 'M'}${(x - sn).toFixed(1)} ${yy}`;
      }
      return strand(p.c1, d1) + strand(p.c2, d2);
    }
    case 'knot': return `<circle class="rk-under" cx="${x}" cy="${y}" r="${num(p.r)}"/><circle class="${kc(p.c)}" cx="${x}" cy="${y}" r="${num(p.r)}"/>`;
    case 'eye': return `<circle class="rk-metal" cx="${x}" cy="${y}" r="${num(p.r) || 9}"/>`;
    case 'hook': return `<path class="rk-hook" d="M${x} ${y + 8} V${y + 70} C${x} ${y + 100} ${x + 40} ${y + 100} ${x + 40} ${y + 70} V${y + 56} L${x + 32} ${y + 64}"/>`;
    case 'sleeve': { const w = num(p.w) || 22, h = num(p.h) || 40; return `<rect class="rk-metal rk-fill" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4"/>`; }
    case 'press': return `<path class="rk-arrow-solid" d="M${x - 32} ${y} l10 -6 v12 z M${x + 32} ${y} l-10 -6 v12 z"/><path class="rk-arrow" d="M${x - 40} ${y} H${x - 20} M${x + 40} ${y} H${x + 20}"/>`;
    case 'blob': return `<circle class="rk-a rk-solid" cx="${x}" cy="${y}" r="5"/>`;
    case 'bobbin': return `<rect class="rk-metal" x="${x - 12}" y="${y - 20}" width="24" height="40" rx="6"/><path class="rk-b" d="M${x - 12} ${y - 8} H${x + 12} M${x - 12} ${y} H${x + 12} M${x - 12} ${y + 8} H${x + 12}"/>`;
    case 'sinker': return `<path class="rk-metal rk-fill" d="M${x} ${y - 18} C${x + 16} ${y - 4} ${x + 16} ${y + 22} ${x} ${y + 22} C${x - 16} ${y + 22} ${x - 16} ${y - 4} ${x} ${y - 18} Z"/>`;
    case 'arrow': return `<path class="rk-arrow" marker-end="url(#${mk})" d="${esc(p.d)}"/>`;
    case 'text': return `<text class="rk-text" x="${x}" y="${y}" text-anchor="middle">${esc(p.t)}</text>`;
    default: return '';
  }
}
let kseq = 0;
/** SVG for one knot step (i is 0-based). Colors follow the --ra-* theme tokens. */
export function knotStepSVG(knot, i) {
  const st = knot.steps[i], mk = `rk-head-${++kseq}`;
  return `<svg class="rk-svg" viewBox="0 0 200 200" role="img" aria-label="${esc(knot.name)}, step ${i + 1}"><defs><marker id="${mk}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="rk-arrow-solid"/></marker></defs>${(st.art || []).map((p) => knotPiece(p, mk)).join('')}</svg>`;
}
/** The "How to tie" fold-out for a knot guide. */
function tieHTML(f, onCable, onTitanium) {
  const k = f.knot;
  const steps = k.steps.map((st, i) => `<li><div class="rk-pic">${knotStepSVG(k, i)}</div><p><b>${i + 1}.</b> ${esc(st.text)}</p></li>`).join('');
  const src = (k.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join(' · ');
  const wireOnly = k.kind === 'wire';
  return `<details class="ra-howto"><summary>How to tie${f.suggested ? ' (one that works here)' : ''}: ${esc(k.name)} <span class="ra-howto-n">(${k.steps.length} steps)</span></summary>
    ${f.suggested ? `<p class="ra-note">The rig doesn't name this knot. The ${esc(k.name.toLowerCase())} is a common, reliable choice for this joint; use the one you trust.</p>` : ''}
    ${k.id === 'crimp' && onCable ? '<p class="ra-tip">On cable, use brass or copper sleeves, never aluminum.</p>' : ''}
    ${k.id === 'crimp' && onTitanium ? '<p class="ra-tip">On titanium, run the tag end back down into the sleeve so three strands sit in it, then crimp. You need a tiny sleeve and a small crimping tool.</p>' : ''}
    ${wireOnly ? '' : '<p class="rk-key"><span class="rk-key-a">Main line</span><span class="rk-key-b">Tag end or leader</span></p>'}
    <ol class="ra-steps">${steps}</ol>
    ${k.note ? `<p class="ra-tip">${esc(k.note)}</p>` : ''}
    <p class="ra-src">Drawings from the Rig Book. Sources: ${src}</p></details>`;
}

/** One knot guide on its own (Plan > Rigs lists them all). */
export function knotGuideHTML(knot) { return tieHTML({ knot }); }

function srcLinks(ids, extraUrl) {
  const all = PARTS?.sources || {};
  const items = (ids || []).map((id) => all[id]).filter(Boolean);
  const links = items.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`);
  return links.length ? `<p class="ra-src">Sources: ${links.join(' · ')}</p>` : '';
}

// ---- Registry of drawn rigs (so a tap can find the part it hit) ----
const REG = new Map();
let seq = 0;

/** Flatten a rig into rows: parts (main and branch) and the joints between them, in drawing order. */
function rowsOf(rig) {
  const rows = [];
  const parts = rig.parts || [], cons = rig.connections || [];
  parts.forEach((p, i) => {
    if (i > 0) rows.push({ kind: 'joint', c: cons[i - 1] || null, col: 'main', above: parts[i - 1], below: p, id: `j${i - 1}`,
      up: parts.slice(0, i).reverse(), down: parts.slice(i) });
    rows.push({ kind: 'part', p, col: 'main', last: i === parts.length - 1, id: `p${i}`, n: String(i + 1) });
    const br = p.branch?.parts || [];
    br.forEach((bp, j) => {
      rows.push({ kind: 'joint', c: p.branch.connections?.[j] || null, col: 'branch', above: j ? br[j - 1] : p, below: bp, id: `j${i}-${j}`, first: j === 0,
        up: [...br.slice(0, j).reverse(), p], down: br.slice(j) });
      rows.push({ kind: 'part', p: bp, col: 'branch', last: j === br.length - 1, id: `p${i}-${j}`, n: `${i + 1}${String.fromCharCode(97 + j)}` });
    });
  });
  return rows;
}

function labelLines(p) {
  const main = wrap(`${p.premium ? '★ ' : ''}${p.label || nameOf[p.type] || p.type}`, CHARS);
  // chart-matched sizes are long ("Rated at least 80 lb, e.g. SPRO Power Swivel #6 (80 lb)"): the drawing shows the
  // rating, the card shows the rest
  const sz = p.sizeFrom === 'chart' && p.size ? p.size.split(/,|\s\(/)[0] : p.size;
  const bits = [sz, p.length].filter((v) => v);
  const sub = bits.length ? wrap(bits.join(' · '), CHARS2) : [];
  return { main, sub };
}

/**
 * Draw a rig. opts: { key, title, sizes: [{ id, label }], size, sizeFor, caption }
 * Returns HTML for a figure with the size drop-down (if any), the tappable drawing and an empty card.
 */
export function rigArtHTML(rig, opts = {}) {
  const key = opts.key || `ra${++seq}`;
  const ib = impliedBait(rig);
  if (ib) {
    const n = rig.parts.length;
    const cons = Array.from({ length: n - 1 }, (_, i) => (rig.connections || [])[i] || null);
    rig = { ...rig, parts: [...rig.parts, { type: 'bait', label: ib, implied: true,
      notes: 'The rig names this bait with the hook above. It is drawn so you can see where the hooks go.' }],
    connections: [...cons, { type: 'loop', name: rig.parts.some((p) => /stinger|series/i.test(p.label || '') || (p.type === 'hook' && p.count > 1)) ? 'Hooks set in the bait' : 'Hook set in the bait' }] };
  }
  const rows = rowsOf(rig);
  const besideJig = new Map(); // assist-hook row -> the jig row its hooks hang beside
  rows.forEach((r, i) => {
    if (r.kind !== 'part' || r.p.type !== 'assist-hook') return;
    const nx = rows.slice(i + 1).find((q) => q.kind === 'part');
    if (nx && nx.p.type === 'jig' && nx.col === r.col) besideJig.set(i, rows.indexOf(nx));
  });
  const rigged = new Map(); // bait row -> rows of the hooks and hardware that sit in it
  rows.forEach((r, i) => {
    if (r.kind !== 'part' || r.col !== 'main') return;
    // a bait, or a soft plastic threaded on the jig above it
    const trailer = r.p.type === 'lure' && /soft|plastic|tail|trailer|grub/i.test(r.p.label || '')
      && rows.slice(0, i).reverse().find((q) => q.kind === 'part')?.p.type === 'jig';
    if (r.p.type !== 'bait' && !trailer) return;
    const ch = baitChain(rows, i);
    if (ch.length) rigged.set(i, ch);
  });
  REG.set(key, { rig, rows });
  let y = 8, body = '', hits = '', bg = '';
  const hasBranch = rows.some((r) => r.col === 'branch');
  const branchOpen = []; // y ranges where the main line runs past branch rows
  rows.forEach((r, idx) => {
    const x = r.col === 'main' ? MX : BX;
    if (r.kind === 'joint') {
      const named = r.c?.name && !/^(threaded|knot)$/i.test(r.c.name);
      if (r.col === 'branch' && r.first) {
        // arm from the dropper loop / three-way out to the branch column
        const from = rows.slice(0, idx).reverse().find((q) => q.kind === 'part' && q.col === 'main');
        const ax = MX + (from?.branchX || 22 * S);
        body += `<path ${C('line')} fill="none" d="M${ax} ${from.armY} L${BX} ${from.armY} L${BX} ${y + JOINT}"/>`;
      } else if (!rigged.has(idx + 1)) {
        body += `<line ${C('line')} x1="${x}" y1="${y}" x2="${x}" y2="${y + JOINT}"/>`;
      }
      // the hook is already in the bait: no line or knot symbol between them, just the words
      body += `<g class="ra-j" data-ra-row="${idx}">${rigged.has(idx + 1) || besideJig.has(idx + 1) ? '' : jointSymbol(r.c, y, x)}`;
      if (named) body += `<text class="ra-jt" x="${x + 12}" y="${y + JOINT / 2 + 4}">${esc(wrap(`${r.c.premium ? '★ ' : ''}${jointWords(r.c)}`, Math.floor((LX - x - 14 + LW) / (11 * 0.5)))[0])}</text>`;
      body += '</g>';
      hits += `<rect class="ra-hit ra-hit-j" data-ra-row="${idx}" x="${r.col === 'main' ? 0 : BX - 22}" y="${y - 7}" width="${r.col === 'main' ? W : W - BX + 22}" height="${JOINT + 14}" tabindex="0" role="button" aria-label="${esc(explainJointName(r.c))}, tap to see what it is"/>`;
      if (r.col === 'branch') branchOpen.push([y, y + JOINT]);
      y += JOINT;
      return;
    }
    const lab = labelLines(r.p);
    const textH = lab.main.length * LH + lab.sub.length * (LH - 2) + 6;
    const probe = drawPart(r.p, { h: ROW_MIN / S, last: r.last });
    const inBait = rigged.has(idx) && baitKind(r.p.label) !== 'compact';
    // a circle-hook ballyhoo: the hook rides on the head, so the bait needs a long body below it
    const onHead = inBait && baitKind(r.p.label) === 'ballyhoo' && rigged.get(idx).some((i) => /chin/i.test(rows[i].p.label || '')) && rigged.get(idx).some((i) => /circle/i.test(rows[i].p.label || ''));
    const h = inBait ? Math.max(ROW_MIN, textH, onHead ? 150 : 58) : Math.max(ROW_MIN, textH, probe.line ? 0 : probe.h * S + 8);
    const sym = drawPart(r.p, { h: probe.line ? h / S : probe.h, last: r.last });
    const symH = sym.h * S;
    const joined = rows[idx - 1]?.kind === 'joint';
    const top = y + (r.p.type === 'sinker' && /chin/i.test(r.p.label || '') ? h - symH : sym.line || joined ? 0 : (h - symH) / 2);
    Object.assign(r, { y, h, top, symH });
    r.armY = top + (sym.branchX ? (r.p.type === 'dropper-loop' ? 20 : 23) * S : 0);
    r.branchX = sym.branchX ? sym.branchX * S : 0;
    if (rigged.has(idx)) {
      // drawn after the loop, around the hooks that hold it
    } else if (sym.line && symH < h - 1 && (!r.last || r.p.branch)) {
      body += `<line ${C('line')} x1="${x}" y1="${top + symH}" x2="${x}" y2="${y + h}"/>`;
    } else if (besideJig.has(idx)) {
      // the solid ring sits at the bottom of the row with the leader knot right on it; the split ring below links it
      // to the jig's eye. Cords and hooks are drawn after the loop, hanging beside the jig
      r.ringCy = y + h - 4 * S - 1;
      body += `<line ${C('line')} x1="${x}" y1="${y}" x2="${x}" y2="${r.ringCy - 4 * S - 12}"/>`;
    } else if (!sym.line) {
      // line runs through the row above and below the hardware, unless this is the end of the line
      body += `<line ${C('line')} x1="${x}" y1="${y}" x2="${x}" y2="${top}"/>`;
      const nj = rows[idx + 1];
      if (r.p.type === 'hook' && nj?.kind === 'joint' && /hook's eye/i.test(nj.c?.name || '')) {
        // a stinger tied to this hook's eye: its wire starts at the eye and runs down beside the shank
        const k = hookScale(r.p.size) * S, ey = top + 4 * k, ex = x + 3.4 * k;
        body += `<path ${C('wire')} fill="none" d="M${ex.toFixed(1)} ${ey.toFixed(1)} C${(ex + 9).toFixed(1)} ${(ey + 12).toFixed(1)} ${(ex + 6).toFixed(1)} ${(y + h - 14).toFixed(1)} ${x} ${y + h}"/>`;
      } else if ((!r.last || r.p.branch) && !rigged.has(idx + 2)) {
        // (no line below a hook that is already in the bait)
        body += `<line ${C('line')} x1="${x}" y1="${top + symH}" x2="${x}" y2="${y + h}"/>`;
      }
    }
    bg += `<rect class="ra-sel" data-ra-sel="${idx}" x="2" y="${y + 1}" width="${W - 4}" height="${h - 2}" rx="8"/>`;
    const ty = y + (h - textH) / 2 + LH - 1;
    // a faint leader line from the part to its label
    const lead = `<line class="ra-leadline" x1="${x + 18 * S}" y1="${ty - 5}" x2="${LX - 6}" y2="${ty - 5}"/>`;
    body += `<g class="ra-p" data-ra-row="${idx}">${r.col === 'main' && !r.p.branch ? lead : r.col === 'branch' ? lead : ''}${rigged.has(idx) ? '' : besideJig.has(idx) ? `${jointSymbol(rows[idx - 1]?.c || { type: 'knot' }, r.ringCy - 4 * S - JOINT + 1, x)}<circle class="ra-solid-ring" cx="${x}" cy="${r.ringCy}" r="${4 * S}" fill="none"/>` : `<g transform="translate(${x} ${top}) scale(${S})">${sym.svg}</g>`}`;
    body += `<text class="ra-lt" x="${LX}" y="${ty}">${lab.main.map((t, i) => `<tspan x="${LX}" dy="${i ? LH : 0}">${esc(t)}</tspan>`).join('')}`
      + `${lab.sub.map((t, i) => `<tspan class="ra-ls" x="${LX}" dy="${i || lab.main.length ? LH - 2 : 0}">${esc(t)}</tspan>`).join('')}</text>`;
    body += '</g>';
    hits += `<rect class="ra-hit" data-ra-row="${idx}" x="0" y="${y}" width="${W}" height="${h}" tabindex="0" role="button" aria-label="${esc(r.p.label || r.p.type)}${r.p.size ? `, ${esc(r.p.size)}` : ''}, tap to see what it is and why it's used"/>`;
    if (r.col === 'branch') branchOpen.push([y, y + h]);
    y += h;
  });
  // main line continues straight down past the branch rows
  for (const [a, b] of branchOpen) body = `<line ${C('line')} x1="${MX}" y1="${a}" x2="${MX}" y2="${b}"/>` + body;
  // baits go under the hooks, wire and knots, so each hook shows where it sits in the bait
  let under = '';
  for (const [bi, chain] of rigged) {
    const b = rows[bi], first = rows[chain[0]];
    const hooks = chain.filter((i) => /^(hook|assist-hook|jig)$/.test(rows[i].p.type));
    const lastHook = rows[hooks[hooks.length - 1] ?? chain[chain.length - 1]];
    const kind = baitKind(b.p.label);
    if (kind === 'compact') {
      const sym = drawPart(b.p, { h: 60, last: true });
      const bend = lastHook.top + lastHook.symH * (lastHook.p.type === 'jig' ? 0.88 : 0.78);
      under += `<g class="ra-p" data-ra-row="${bi}" transform="translate(${MX - 4} ${(bend - (/crab/i.test(b.p.label || '') ? 17 : 9) * S).toFixed(1)}) scale(${S})">${sym.svg}</g>`;
    } else {
      const y0 = first.p.type === 'lure' ? first.top + first.symH * 0.5 : first.p.type === 'sinker' ? first.top + 2 : first.top + first.symH * 0.45;
      const sting = hooks.slice(1).map((i) => rows[i]);
      const sy = sting.length ? sting[0].top + sting[0].symH * 0.4 : null;
      const bridle = [b.p, ...hooks.map((i) => rows[i].p)].some((q) => /bridle/i.test(q.label || ''));
      if (kind === 'lobster') { under += `<g class="ra-p" data-ra-row="${bi}" transform="translate(${MX} ${y0.toFixed(1)})">${lobsterShape(b.y + b.h - 4 - y0)}</g>`; continue; }
      const words = `${rows[bi - 1]?.c?.name || ''} ${lastHook.p.label || ''}`, y1 = b.y + b.h - 4;
      if (/ahead of the bait/i.test(words)) {
        // the hook rides clear of the bait: a short link from the bend to the nose
        const hb = lastHook.top + lastHook.symH;
        under += `<g class="ra-p" data-ra-row="${bi}"><line ${C('cord')} stroke-width="2" x1="${MX}" y1="${(hb - 8).toFixed(1)}" x2="${MX}" y2="${(hb + 12).toFixed(1)}"/>${riggedFish(MX, hb + 10, y1 + 6, kind, null, false)}</g>`;
        continue;
      }
      // hooked near the tail: the same fish, head down
      const flip = /^hooked near the tail/i.test(rows[bi - 1]?.c?.name || '') ? ` transform="translate(0 ${(y0 + y1).toFixed(1)}) scale(1 -1)"` : '';
      under += `<g class="ra-p" data-ra-row="${bi}"${flip}>${riggedFish(MX, y0, y1, kind, sy, bridle)}</g>`;
    }
  }
  // head assist hooks: cords from the ring down past the split ring, hooks hanging beside the top of the jig
  let over = '';
  for (const [ai, ji] of besideJig) {
    const a = rows[ai], j = rows[ji], x = a.col === 'main' ? MX : BX;
    const n = /single/i.test(a.p.label || '') ? 1 : Math.max(1, Math.min(a.p.count || 2, 3));
    const ry = a.ringCy + 4 * S, hy = j.top + j.symH * 0.14, half = 15 * S;
    let cords = '', hooks = '';
    for (let k = 0; k < n; k++) {
      const side = n === 1 ? -1 : k % 2 ? 1 : -1, dx = side * half;
      cords += `<path ${C('cord')} fill="none" d="M${x} ${ry.toFixed(1)} C${x + dx * 0.3} ${(ry + 12).toFixed(1)} ${x + dx} ${(hy - 16).toFixed(1)} ${x + dx} ${hy.toFixed(1)}"/>`;
      hooks += `<g ${C('hook')} transform="translate(${x + dx} ${(hy - 3).toFixed(1)}) scale(${side < 0 ? S * 0.9 : -S * 0.9} ${S * 0.9})">${hookPath('j', 1)}</g>`;
    }
    body += `<g class="ra-p" data-ra-row="${ai}">${cords}</g>`;
    over += `<g class="ra-p" data-ra-row="${ai}">${hooks}</g>`;
  }
  const height = y + 8;
  const sizeSel = opts.sizes?.length > 1
    ? `<label class="ra-size"><span>Size</span><select data-ra-size="${esc(key)}" aria-label="Size of ${esc(rig.name || 'this rig')}">${opts.sizes.map((s) => `<option value="${esc(s.id)}"${s.id === opts.size ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label>${opts.sizeFor ? `<p class="ra-size-for">${esc(opts.sizeFor)}</p>` : ''}`
    : '';
  return `<figure class="ra${opts.build?.on === 'premium' ? ' ra-premium' : ''}${hasBranch ? ' ra-has-branch' : ''}" data-ra="${esc(key)}">
    ${buildHTML(opts.build)}${sizeSel}
    <help-note class="ra-hint">Tap any part to see what it is and why it's used.</help-note>
    <div class="ra-wrap">
      <svg class="ra-svg" viewBox="0 0 ${W} ${height}" role="group" aria-label="Diagram of ${esc(rig.name || 'rig')}, top (rod end) to bottom">
        <g class="ra-bg">${bg}</g><g class="ra-under">${under}</g><g class="ra-body">${body}</g><g class="ra-body ra-over">${over}</g><g class="ra-hits">${hits}</g>
      </svg>
      <div class="ra-card" aria-live="polite" hidden></div>
    </div>
    ${KNOTS ? cutListHTML(rows) : `<div class="ra-cut-wait" data-ra-cut="${esc(key)}"></div>`}
    ${swapsHTML(opts.build)}
  </figure>`;
}
// ---- Everyday or premium (js/rig-premium.js, data/rig-premium.json) ----
const linkList = (src) => (src?.length ? `<p class="ra-src">Sources: ${src.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join(' · ')}</p>` : '');
/** The switch above a drawing, or one line when both versions are the same. */
function buildHTML(b) {
  if (!b) return '';
  if (b.same) return `<details class="ra-more ra-same"><summary>Everyday and premium are the same for this rig</summary><p>${esc(b.same)}</p>${linkList(b.src)}</details>`;
  return `<div class="ra-build" role="group" aria-label="Which version of the rig">${['everyday', 'premium'].map((k) => `<button type="button" data-ra-build="${k}" aria-pressed="${b.on === k}">${esc(b.names[k].label)}</button>`).join('')}</div>
    <p class="ra-size-for">${esc(b.names[b.on].line)}</p>`;
}
/** Under a premium drawing: each better part with its size and the brands to look for. */
function swapsHTML(b) {
  if (!b?.swaps?.length) return '';
  const size = (s) => [s.size, s.length].filter(Boolean).join(' · ');
  return `<div class="ra-swaps"><b>★ What's a little better, and what to look for</b>
    <ul>${b.swaps.map((s) => `<li><b>${esc(s.name)}</b>${size(s) ? ` <span>${esc(size(s))}</span>` : ''}<br>${esc(s.brands.map((x) => x.name).join(' or '))}</li>`).join('')}</ul>
    ${b.note ? `<p class="ra-note">${esc(b.note)}</p>` : ''}
    <p class="ra-note">Everything else stays the same. Brands are examples that make the right size; nobody paid to be listed.</p>${linkList(b.src)}</div>`;
}
/** In a part or joint card: why this one is a little better and which brands make it. */
function premiumHTML(p) {
  if (!p) return '';
  return `<div class="ra-here"><p><b>★ Why it's a little better:</b> ${esc(p.better)}</p><p><b>Brands to look for:</b> ${esc(p.brands.map((b) => `${b.name}${b.range ? ` (made in ${b.range})` : ''}`).join('; '))}</p></div>${p.tip ? `<p class="ra-tip">${esc(p.tip)}</p>` : ''}`;
}
/** How a joint reads beside the drawing: "attached with haywire twist", "crimped", or the rig's own words. */
export function jointWords(c) {
  const n = String(c?.name || '').trim();
  if (!n) return '';
  if (!/^(knot|crimp)$/.test(c?.type || 'knot')) return n;
  if (/^crimp$/i.test(n)) return 'crimped';
  if (/^crimp(ed)?\s|^dropper loop$/i.test(n)) return n;
  // descriptive names already say how ("Crimp hook to bite leader", "Knot (sinker rests on the hook eye)") stay as written
  if (/^\(|^knot\b|\b(to|on|onto|through|into|in|at|with|tied|attached|slid|clipped|threaded|wrapped|held|looped|joined)\b/i.test(n)) return n;
  return `attached with ${/^[A-Z]{2}/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1)}`;
}
function explainJointName(c) { return c?.name || ({ crimp: 'Crimp', loop: 'Loop', clip: 'Clip' }[c?.type] || 'Knot'); }

function cardHTML(entry, idx) {
  const rows = entry.rows, r = rows[idx];
  const parts = rows.map((q, i) => i).filter((i) => rows[i].kind === 'part');
  const pos = parts.indexOf(idx);
  let h;
  if (r.kind === 'joint') {
    const e = explainJoint(r.c);
    const between = `Joins ${esc(r.above?.label || 'the part above')} to ${esc(r.below?.label || 'the part below')}.`;
    h = `<div class="ra-card-head"><b>${esc(e.name)}</b><button type="button" class="ra-x" data-ra-close aria-label="Close">✕</button></div>
      <p class="ra-this">${between}${r.c?.size ? ` <b>${esc(r.c.size)}</b>${r.c.sizeFrom === 'chart' ? ' <span class="ra-badge">matched from chart</span>' : ''}` : ''}</p>
      ${premiumHTML(r.c?.premium)}${e.what ? `<p><b>What it is:</b> ${esc(e.what)}</p>` : ''}
      ${e.why ? `<p><b>Why:</b> ${esc(e.why)}</p>` : ''}
      ${r.c?.notes ? `<p class="ra-note">${esc(r.c.notes)}</p>` : ''}
      ${e.tip && !r.c?.premium ? `<p class="ra-tip">${esc(e.tip)}</p>` : ''}
      ${linkList(r.c?.premium?.src) || srcLinks(e.src)}
      ${(() => { const f = knotFor(r.c, r.above, r.below, r.up, r.down); return f ? tieHTML(f, [r.above, r.below].some(isCable), [r.above, r.below].some((p) => p?.type === 'wire' && /titanium/i.test(p.label || ''))) : ''; })()}`;
  } else {
    const p = r.p, e = explainPart(p);
    const bits = [p.size, p.length].filter(Boolean);
    const above = rows[idx - 1]?.kind === 'joint' ? rows[idx - 1].c : null;
    const joinTxt = above && (above.name || above.type) ? explainJointName(above) : '';
    h = `<div class="ra-card-head"><b>${esc(p.label || e.name)}</b><button type="button" class="ra-x" data-ra-close aria-label="Close">✕</button></div>
      <p class="ra-this">${esc(e.name)}${bits.length ? ` · <b>${esc(bits.join(' · '))}</b>` : ''}${p.sizeFrom === 'chart' ? ' <span class="ra-badge">matched from chart</span>' : ''}</p>
      ${premiumHTML(p.premium)}${p.why ? `<p class="ra-here"><b>Why it's on this rig:</b> ${esc(p.why)}${p.whySource ? ` <a href="${esc(p.whySource)}" target="_blank" rel="noopener">source</a>` : ''}</p>` : ''}
      ${e.what ? `<p><b>What it is:</b> ${esc(e.what)}</p>` : ''}
      ${e.why ? `<p><b>Why it's used:</b> ${esc(e.why)}</p>` : ''}
      ${e.tip && !p.premium?.tip ? `<p class="ra-tip">${esc(e.tip)}</p>` : ''}
      ${p.notes ? `<details class="ra-more"><summary>Rig Book notes</summary><p>${esc(p.notes)}</p></details>` : ''}
      ${joinTxt ? `<p class="ra-join">Joined to the part above with: <button type="button" class="ra-link" data-ra-go="${idx - 1}">${esc(joinTxt)}</button></p>` : ''}
      ${p.sizeFrom === 'chart' ? '<p class="ra-note">Matched to the heaviest line tied to it from the Rig Book\'s sourced swivel and crimp charts. Pick hardware by its lb rating; size numbers differ between brands.</p>' : ''}
      ${linkList(p.premium?.src) || srcLinks(e.src)}`;
  }
  const prev = parts[pos - 1], next = parts[pos + 1];
  const navPrev = r.kind === 'part' ? prev : parts.filter((i) => i < idx).pop();
  const navNext = r.kind === 'part' ? next : parts.find((i) => i > idx);
  h += `<div class="ra-nav">${navPrev != null ? `<button type="button" class="ra-btn" data-ra-go="${navPrev}">‹ Part above</button>` : '<span></span>'}${navNext != null ? `<button type="button" class="ra-btn" data-ra-go="${navNext}">Part below ›</button>` : ''}</div>`;
  return h;
}

function select(fig, idx) {
  const entry = REG.get(fig.dataset.ra);
  const card = fig.querySelector('.ra-card');
  if (!entry || !card) return;
  fig.querySelectorAll('.on').forEach((n) => n.classList.remove('on'));
  if (idx == null) { fig.classList.remove('ra-picked'); card.hidden = true; card.innerHTML = ''; return; }
  fig.classList.add('ra-picked');
  fig.querySelectorAll(`[data-ra-row="${idx}"], [data-ra-sel="${idx}"]`).forEach((n) => n.classList.add('on'));
  const show = () => { card.innerHTML = cardHTML(entry, idx); card.hidden = false; };
  const ready = PARTS && (KNOTS || entry.rows[idx]?.kind !== 'joint');
  if (ready) show();
  else { card.innerHTML = '<p class="ra-note">Loading…</p>'; card.hidden = false; Promise.all([loadRigParts(), loadRigKnots().catch(() => null)]).then(show).catch(() => { card.innerHTML = '<p class="ra-note">Part notes could not load. Open the app once with signal so it can save them for offline use.</p>'; }); }
  // keep the card in view on narrow screens without jumping the page around
  if (card.getBoundingClientRect().top > window.innerHeight - 80 || card.getBoundingClientRect().bottom < 0) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/** Wire up taps, keys and size changes inside a container (once). */
export function bindRigArt(root, { onSize, onBuild } = {}) {
  if (!root || root.dataset.raBound) return;
  root.dataset.raBound = '1';
  loadRigParts().catch(() => {});
  loadRigKnots().then(() => {
    document.querySelectorAll('[data-ra-cut]').forEach((n) => { const e = REG.get(n.dataset.raCut); if (e) n.outerHTML = cutListHTML(e.rows); });
  }).catch(() => {});
  root.addEventListener('click', async (e) => {
    const bld = e.target.closest('[data-ra-build]');
    if (bld && onBuild) {
      // one choice for every rig: redraw, and keep the rig that was tapped where it is on the screen
      const all = () => [...root.querySelectorAll('[data-ra-build]')];
      const i = all().indexOf(bld), y = bld.getBoundingClientRect().top;
      setBuild(bld.dataset.raBuild);
      await onBuild();
      const now = all()[i];
      if (now) { root.scrollTop += now.getBoundingClientRect().top - y; now.focus({ preventScroll: true }); }
      return;
    }
    const fig = e.target.closest('.ra');
    if (!fig || !root.contains(fig)) return;
    if (e.target.closest('[data-ra-close]')) { select(fig, null); return; }
    const go = e.target.closest('[data-ra-go]');
    if (go) { select(fig, Number(go.dataset.raGo)); return; }
    const hit = e.target.closest('.ra-hit');
    if (hit) {
      const idx = Number(hit.dataset.raRow);
      select(fig, fig.querySelector(`.ra-hit.on[data-ra-row="${idx}"]`) ? null : idx);
    }
  });
  root.addEventListener('keydown', (e) => {
    const hit = e.target.closest?.('.ra-hit');
    if (hit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hit.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  root.addEventListener('change', (e) => {
    const sel = e.target.closest?.('[data-ra-size]');
    if (sel && onSize) onSize(sel.dataset.raSize, sel.value);
  });
}

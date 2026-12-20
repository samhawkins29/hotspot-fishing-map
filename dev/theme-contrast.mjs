// Checks text contrast of every theme in css/theme.css (WCAG 2 ratios).
// Body text needs 4.5:1; Sunlight aims for 7:1. Run: node dev/theme-contrast.mjs
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../css/theme.css', import.meta.url), 'utf8');
const themes = {};
for (const m of css.matchAll(/:root(?:\[data-theme="(\w+)"\])?\s*(?:,\s*:root\[data-theme="(\w+)"\])?\s*\{([^}]*)\}/g)) {
  const name = m[2] || m[1];
  if (!name) continue;
  const vars = {};
  for (const v of m[3].matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[v[1]] = v[2].trim();
  themes[name] = vars;
}
const hex = (s) => { const h = s.replace('#', ''); const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255); };
const rgba = (s, bg) => {
  if (s.startsWith('#')) return hex(s);
  const n = s.match(/[\d.]+/g).map(Number); const a = n[3] ?? 1;
  return [0, 1, 2].map((i) => (n[i] / 255) * a + bg[i] * (1 - a));
};
const lum = (c) => { const [r, g, b] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const PAIRS = [
  ['text', 'surface'], ['text-2', 'surface'], ['text-3', 'surface'], ['text', 'surface-2'], ['text-2', 'surface-2'],
  ['link', 'surface'], ['accent-fg', 'accent'], ['accent-soft-fg', 'accent-soft'], ['readout-fg', 'readout-bg'],
  ['warn-fg', 'warn-bg'], ['danger-fg', 'danger'], ['success-fg', 'success'], ['toast-fg', 'toast-bg'],
];
let fail = 0;
for (const [name, v] of Object.entries(themes)) {
  const min = name === 'sun' ? 7 : 4.5;
  console.log(`\n${name} (needs ${min}:1)`);
  for (const [fg, bg] of PAIRS) {
    if (!v[fg] || !v[bg]) continue;
    const surf = hex(v.surface);
    const b = rgba(v[bg], surf); const f = rgba(v[fg], b);
    const r = ratio(f, b);
    const need = fg === 'text-3' ? Math.min(min, 4.5) : min;
    const ok = r >= need;
    if (!ok) fail++;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${fg} on ${bg}: ${r.toFixed(2)}`);
  }
}
if (fail) { console.log(`\n${fail} pair(s) below target`); process.exit(1); }
console.log('\nall pairs pass');

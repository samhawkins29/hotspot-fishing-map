// Are the project pages (CLAUDE.md, README.md, docs/) still true? Checks what a computer can: links and headings exist, files
// that are named exist, every file is listed in docs/FILES.md or docs/CHECKS.md, every page is listed in CLAUDE.md, menu paths
// like "Plan > Rigs" match the app, a few counts match the data, and CLAUDE.md stays short enough to be read.
// It can't tell whether a sentence is right. Run: node dev/docs-check.mjs
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = (f) => readFileSync(f, 'utf8'), json = (f) => JSON.parse(read(f));
const ls = (d, re) => readdirSync(d).filter((f) => re.test(f) && !/^(\.|__pycache__)/.test(f)).map((f) => `${d}/${f}`);
const problems = [];
const bad = (file, text) => problems.push(`${file}: ${text}`);

const guides = ['CLAUDE.md', 'README.md', ...ls('docs', /\.md$/)];
const all = [...guides, 'CHANGELOG.md', ...ls('docs/species', /\.md$/), ...ls('docs/expert-tips-research', /\.md$/)];

// ---- links and headings ----
const slug = (h) => h.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-');
const headings = (f) => { // a heading used twice gets -1, -2 like on GitHub
  const seen = {}, out = new Set();
  for (const [, h] of read(f).matchAll(/^#+ (.*)$/gm)) { const s = slug(h), n = seen[s] = (seen[s] ?? -1) + 1; out.add(n ? `${s}-${n}` : s); }
  return out;
};
const anchors = {};
const anchorsOf = (f) => (anchors[f] ??= headings(f));
for (const f of all) {
  for (const [, link] of read(f).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?|mailto|file):/.test(link)) continue;
    const [p, a] = link.split('#'), to = p ? normalize(join(dirname(f), p)) : f;
    if (!existsSync(to)) bad(f, `link to a file that isn't there: ${link}`);
    else if (a && to.endsWith('.md') && !anchorsOf(to).has(a)) bad(f, `link to a heading that isn't there: ${link}`);
  }
}

// ---- files named in the pages ----
for (const f of guides) {
  for (const [, code] of read(f).matchAll(/`([^`\n]+)`/g)) {
    for (const [p] of code.matchAll(/(?<![\w./-])(?:js|css|dev|tools|data|docs)\/[\w./-]+\.(?:js|mjs|css|json|py|sh|md|html|bin|png|txt|gz)\b/g)) {
      if (/^data\/(sat|chart)\//.test(p) || p === 'data/files.json') continue; // built when the site is published
      if (p === 'data/knots.json') continue; // in the Rig Book repo
      if (!existsSync(p)) bad(f, `names a file that isn't there: ${p}`);
    }
  }
}

for (const [, p] of read('docs/FILES.md').matchAll(/`((?:js|css|dev|tools|data|docs|\.github)\/[\w./-]*)`/g)) {
  if (!/^data\/(sat|chart)\//.test(p) && p !== 'data/files.json' && !existsSync(p)) bad('docs/FILES.md', `has a line for something that isn't there: ${p}`);
}

// ---- every file is listed ----
const listed = read('docs/FILES.md') + read('docs/CHECKS.md');
const files = [...ls('js', /\.js$/), ...ls('css', /\.css$/), ...ls('dev', /^/), ...ls('data', /^(?!(sat|chart)$)/),
  ...ls('tools', /^(?!requirements\.txt)/), ...ls('.github/workflows', /\.yml$/)]
  .filter((p) => p !== 'data/files.json').map((p) => (statSync(p).isDirectory() ? `${p}/` : p));
for (const p of files) if (!listed.includes(`\`${p}\``)) bad('docs/FILES.md', `no line for ${p}`);
const claude = read('CLAUDE.md');
for (const p of ls('docs', /\.md$/)) if (!claude.includes(`(${p})`)) bad('CLAUDE.md', `no line for the page ${p}`);

// ---- menu names ----
const menus = {};
for (const part of read('index.html').split('<div class="tm-title"><h2>').slice(1)) { // each menu runs from its title to the next one's
  menus[part.match(/^\w+/)[0]] = [...part.matchAll(/class="tm-txt">([^<]+)/g)].map((m) => m[1].replace(/&amp;/g, '&').trim());
}
for (const m of ['Plan', 'Tools', 'Me']) if (!menus[m]?.length) bad('index.html', `could not read the ${m} menu, so menu names were not checked`);
const own = { Plan: ['Get ready', 'More'], Tools: ['Measure distance'], Me: ['Load waypoints'] }; // steps and buttons inside a menu that aren't rows
for (const f of guides.filter((g) => g !== 'docs/HISTORY.md')) {
  for (const [, menu, row] of read(f).matchAll(/\b(Plan|Tools|Me) > \**([A-Z][^*`|\n]{2,40})/g)) {
    const names = [...(menus[menu] || []), ...own[menu]];
    if (names.length && !names.some((n) => row.startsWith(n) || n.startsWith(row.replace(/[^\w ].*$/, '').trim()))) bad(f, `no such row in the app: ${menu} > ${row}`);
  }
}

// ---- counts that go stale ----
const fish = json('data/hotspot-rules.json').species.length, tips = json('data/expert-tips.json');
const counts = [
  ['README.md', /`data\/hotspot-rules\.json` \((\d+) fish\)/, fish],
  ['README.md', /knowledge base for all (\d+) fish/, fish],
  ['docs/RAMPS.md', /\(all (\d+)\)/, fish],
  ['docs/SCORING.md', /v[\d.]+, (\d+) species/, fish],
  ['docs/TRIP-PREP.md', /hot spot rules \((\d+)\)/, fish],
  ['docs/EXPERT-TIPS.md', /\| Experts \| (\d+)/, tips.experts.length],
  ['docs/EXPERT-TIPS.md', /\| Sources \| (\d+)/, tips.sources.length],
  ['docs/EXPERT-TIPS.md', /\| Tips \| (\d+)/, tips.tips.length],
];
for (const [f, re, want] of counts) {
  const got = read(f).match(re)?.[1];
  if (got === undefined) bad(f, `the count ${re} is gone; update dev/docs-check.mjs`);
  else if (+got !== want) bad(f, `says ${got}, the data has ${want} (${re.source})`);
}

// ---- short enough to be read ----
const kb = Buffer.byteLength(claude) / 1000;
if (kb > 14) bad('CLAUDE.md', `is ${kb.toFixed(1)} KB. Keep it under 14: move detail to a page and link to it`);

for (const p of problems) console.log(`FAIL  ${p}`);
console.log(problems.length ? `\n${problems.length} problem(s)` : `OK: ${all.length} pages, ${files.length} files listed, CLAUDE.md ${kb.toFixed(1)} KB`);
process.exit(problems.length ? 1 : 0);

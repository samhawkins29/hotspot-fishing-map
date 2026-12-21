// App store readiness checks: manifest, icons, privacy page, service worker list, assetlinks template.
// node dev/store-check.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pngSize = (p) => {
  const b = readFileSync(new URL(`../${p}`, import.meta.url));
  assert.equal(b.toString('ascii', 1, 4), 'PNG', `${p} is not a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

// ---- manifest: what Chrome, PWABuilder, Google Play and the Microsoft Store need ----
const m = JSON.parse(read('manifest.webmanifest'));
for (const k of ['id', 'name', 'short_name', 'description', 'start_url', 'scope', 'display', 'icons', 'theme_color', 'background_color'])
  assert.ok(m[k], `manifest needs ${k}`);
assert.ok(m.short_name.length <= 12, 'short_name fits under a launcher icon');
assert.ok(m.description.includes('Not for navigation'), 'manifest description keeps the safety line');
assert.ok(!(m.categories || []).includes('navigation'), 'do not list the app as navigation');
assert.equal(m.id, '/hotspot-fishing-map/', 'id must stay the same or installed copies split in two');
for (const ic of m.icons) {
  assert.ok(existsSync(new URL(`../${ic.src}`, import.meta.url)), `missing ${ic.src}`);
  const [w, h] = pngSize(ic.src);
  assert.equal(`${w}x${h}`, ic.sizes, `${ic.src} is ${w}x${h}, manifest says ${ic.sizes}`);
  assert.ok(['any', 'maskable'].includes(ic.purpose), `${ic.src}: use separate any / maskable icons`);
}
const has = (purpose, size) => m.icons.some((i) => i.purpose === purpose && i.sizes === size);
assert.ok(has('any', '192x192') && has('any', '512x512'), 'needs 192 and 512 any icons');
assert.ok(has('maskable', '512x512'), 'needs a 512 maskable icon (Android launcher)');
assert.ok(m.icons.some((i) => parseInt(i.sizes, 10) >= 1024), 'needs a 1024 icon (Windows tiles from PWABuilder)');
assert.deepEqual(pngSize('store/play-icon-512.png'), [512, 512], 'Play store icon must be 512x512');

// ---- "already installed" check (navigator.getInstalledRelatedApps, used by the Install button) ----
assert.equal(m.prefer_related_applications, false, 'true would hide the install prompt and push people to the store');
const self = (m.related_applications || []).find((r) => r.platform === 'webapp');
const SITE = 'https://samhawkins29.github.io/hotspot-fishing-map/';
assert.ok(self, 'related_applications needs a webapp entry for this app');
assert.equal(self.url, `${SITE}manifest.webmanifest`, 'webapp entry points at this manifest');
assert.equal(self.id, new URL(m.id, SITE).href, 'webapp entry id must be the manifest id (desktop Chrome/Edge need it)');
const play = (m.related_applications || []).find((r) => r.platform === 'play');
assert.equal(play?.id, 'io.github.samhawkins29.hotspot', 'play entry uses the Play package id');

// ---- privacy page: same list as terms section 7 ----
const list = (html, from) => {
  const a = html.indexOf('<ul>', html.indexOf(from));
  return html.slice(a, html.indexOf('</ul>', a)).replace(/\s+/g, ' ').trim();
};
const terms = read('terms.html'), privacy = read('privacy.html');
assert.equal(list(privacy, 'privacy-list'), list(terms, 'id="privacy"'), 'privacy.html list differs from terms.html section 7');
assert.ok(terms.includes('href="privacy.html"'), 'terms links the privacy page');
assert.ok(privacy.includes('Not for navigation'), 'privacy page keeps the safety line');
assert.match(privacy, /Effective \w+ \d+, \d{4}/, 'privacy page has an effective date');

// ---- service worker keeps the new shell files ----
const sw = read('sw.js');
for (const f of ['privacy.html', 'manifest.webmanifest', ...m.icons.filter((i) => parseInt(i.sizes, 10) <= 512).map((i) => i.src)])
  assert.ok(sw.includes(`'${f}'`), `sw.js SHELL_FILES is missing ${f}`);

// ---- Digital Asset Links template for the Android app ----
const al = JSON.parse(read('store/user-site/.well-known/assetlinks.json'));
assert.equal(al[0].relation[0], 'delegate_permission/common.handle_all_urls');
assert.equal(al[0].target.package_name, 'io.github.samhawkins29.hotspot');
assert.ok(existsSync(new URL('../store/user-site/.nojekyll', import.meta.url)), 'user site needs .nojekyll for .well-known');

console.log('store checks passed');

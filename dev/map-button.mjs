// For the checks: press Maps, Layers or Views whatever the screen size. A phone has one Map button with three tabs over
// the bar, everything else has the three buttons themselves (docs/MENUS.md). Pressing an open one closes it, on both.
const PANEL = { 'btn-layers': 'layers-panel', 'btn-views': 'views-sheet', 'btn-maps': 'maps-menu' };
export async function pressMap(page, btn) {
  if (await page.locator(`#${btn}`).isVisible()) return page.click(`#${btn}`);
  const panel = PANEL[btn], isOpen = await page.locator(`#${panel}`).isVisible();
  if (isOpen || !(await page.locator('#map-tabs').isVisible())) await page.click('#btn-map');
  if (!isOpen && !(await page.locator(`#${panel}`).isVisible())) await page.click(`#map-tabs [data-map-tab="${panel}"]`);
}

/** GPS on, on any screen: the position box shows on a phone only once GPS is on (js/phone-screen.js). */
export const startGps = (page) => page.evaluate(() => { const b = document.getElementById('btn-gps'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });

/** Open the Top spots list where a phone shows it as one line on the bottom bar. Elsewhere it is open already. */
export async function openTop(page) {
  if (await page.evaluate(() => document.documentElement.dataset.layout) !== 'phone') return;
  await page.waitForSelector('[data-dock="top-card"]', { timeout: 40000 });
  await page.evaluate(() => document.querySelector('[data-dock="top-card"][aria-expanded="false"]')?.click());
}

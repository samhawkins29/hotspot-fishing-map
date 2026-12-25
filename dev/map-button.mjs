// For the checks: press Maps, Layers or Views whatever the screen size. A phone has one Map button with three tabs over
// the bar, everything else has the three buttons themselves (docs/MENUS.md). Pressing an open one closes it, on both.
const PANEL = { 'btn-layers': 'layers-panel', 'btn-views': 'views-sheet', 'btn-maps': 'maps-menu' };
export async function pressMap(page, btn) {
  if (await page.locator(`#${btn}`).isVisible()) return page.click(`#${btn}`);
  const panel = PANEL[btn], isOpen = await page.locator(`#${panel}`).isVisible();
  if (isOpen || !(await page.locator('#map-tabs').isVisible())) await page.click('#btn-map');
  if (!isOpen && !(await page.locator(`#${panel}`).isVisible())) await page.click(`#map-tabs [data-map-tab="${panel}"]`);
}

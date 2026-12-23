// Build data/reef-survey.json (what survey crews caught, per 0.01 degree cell) from dev/reef-survey/.
// Run: node tools/food_web_2026_12/build_survey.mjs
import { writeFileSync } from 'node:fs';
import { packVisits } from '../../js/survey.js';
import { AREAS, USE, readGulf, readVisits } from './visits.mjs';

const { visits: dated, fish } = readVisits(), visits = [...dated, ...readGulf('camera').visits];
const areas = AREAS.map((a, i) => {
  if (a.years) return a;
  const years = visits.filter((v) => v.area === i).map((v) => v.year);
  return { ...a, years: [years.reduce((x, y) => Math.min(x, y)), years.reduce((x, y) => Math.max(x, y))] };
});
const out = {
  note: 'Built by tools/food_web_2026_12/build_survey.mjs. Method and sources: docs/FOOD-WEB.md.',
  sources: 'SERFS chevron traps 2016-2022 (SCDNR MARMAP, NOAA SEFIS; served by FWC). NCRMP diver counts 2014-2024 (NOAA, FWC, NPS, University of Miami). SEAMAP Gulf reef fish cameras 1995-2017 (NOAA Gulf Data Atlas).',
  fish, use: USE, areas, cells: packVisits(visits, fish),
};
writeFileSync(new URL('../../data/reef-survey.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`${visits.length} visits in ${out.cells.length} cells`);

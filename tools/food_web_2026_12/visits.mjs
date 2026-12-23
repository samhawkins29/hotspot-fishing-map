// Survey visits (traps and dives) from dev/reef-survey/, shared by the builder and the held-back check.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** Survey areas: each region's spots are compared only with catches from its own area. */
export const AREAS = [
  { id: 'atlantic', name: 'NE and east-central Florida', kind: 'trap', regions: ['NE', 'ECF'] },
  { id: 'southeast', name: 'Miami to Martin County', kind: 'dive', regions: ['SE'] },
  { id: 'keys', name: 'Florida Keys and Dry Tortugas', kind: 'dive', regions: ['KEYS'] },
];
/** Fish whose score uses the survey: only where it beat the habitat score on held-back years (docs/FOOD-WEB.md). */
export const USE = {
  NE: ['red_snapper', 'vermilion_snapper', 'black_sea_bass', 'red_porgy', 'bank_sea_bass', 'sand_perch', 'tomtate'],
  ECF: ['red_snapper', 'vermilion_snapper', 'black_sea_bass', 'lane_snapper', 'sand_perch'],
  SE: ['mutton_snapper', 'gray_snapper', 'lane_snapper', 'vermilion_snapper', 'gray_triggerfish', 'hogfish', 'graysby', 'red_hind', 'rock_hind', 'queen_triggerfish',
    'schoolmaster', 'jolthead_porgy', 'white_grunt', 'bluestriped_grunt', 'french_grunt', 'tomtate', 'atlantic_spadefish'],
  KEYS: ['mutton_snapper', 'yellowtail_snapper', 'gray_snapper', 'lane_snapper', 'red_grouper', 'black_grouper', 'scamp', 'hogfish',
    'red_hind', 'rock_hind', 'graysby', 'schoolmaster', 'jolthead_porgy', 'margate', 'white_grunt', 'bluestriped_grunt', 'french_grunt', 'tomtate'],
};
const KEYS_NORTH = 25.75; // the Keys and southeast dive surveys meet here

const load = (f) => JSON.parse(gunzipSync(readFileSync(new URL(`../../dev/reef-survey/${f}.json.gz`, import.meta.url))));
const rowsOf = ({ fish, rows }, area) => rows.map(([year, month, lat, lon, depth, caught]) => ({ area: area(lat), year, month, lat, lon, depth, fish: caught.map((i) => fish[i]) }));

/** { visits: [{ area, year, month, lat, lon, depth, fish }], fish: [ids] } */
export function readVisits() {
  const serfs = load('serfs'), rvc = load('rvc'), ncrmp = load('ncrmp');
  const inRvc = new Set(rvc.fish);
  const visits = [
    ...rowsOf(serfs, () => 0),
    // the older Keys file runs to 2018; from 2014 on the newer one has the same dives
    ...rowsOf(rvc, () => 2).filter((v) => v.year < 2014),
    ...rowsOf(ncrmp, (lat) => (lat > KEYS_NORTH ? 1 : 2)),
  ];
  // Keys: only fish both files list, or the older dives would read as "not there"
  for (const v of visits) if (v.area === 2) v.fish = v.fish.filter((f) => inRvc.has(f));
  return { visits, fish: [...new Set([...serfs.fish, ...rvc.fish, ...ncrmp.fish])].sort() };
}

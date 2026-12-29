// Survey visits (traps, dives and Gulf cameras) from dev/reef-survey/, shared by the builder and the held-back check.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** Survey areas: each region's spots are compared only with catches from its own area. */
export const AREAS = [
  { id: 'atlantic', name: 'NE and east-central Florida', kind: 'trapcam', regions: ['NE', 'ECF'] },
  { id: 'southeast', name: 'Miami to Martin County', kind: 'dive', regions: ['SE'] },
  { id: 'keys', name: 'Florida Keys and Dry Tortugas', kind: 'dive', regions: ['KEYS'] },
  // NOAA gives the Gulf stations no date, only the years of the whole survey
  { id: 'gulf', name: 'Florida Gulf side', kind: 'camera', regions: ['PAN', 'BIGBEND', 'SW'], years: [1995, 2017] },
];
/** Fish whose score uses the survey: only where it beat the habitat score on held-back years (docs/FOOD-WEB.md). */
export const USE = {
  // gray and mutton snapper and almaco: tools/catch_tests_2026_12/ (picked on 2021-22, each better again on 2023)
  NE: ['red_snapper', 'vermilion_snapper', 'black_sea_bass', 'bank_sea_bass', 'sand_perch', 'tomtate',
    'gray_snapper', 'mutton_snapper', 'almaco_jack'],
  ECF: ['red_snapper', 'vermilion_snapper', 'black_sea_bass', 'lane_snapper', 'sand_perch', 'gray_snapper', 'mutton_snapper', 'almaco_jack'],
  SE: ['gray_snapper', 'lane_snapper', 'vermilion_snapper', 'gray_triggerfish', 'hogfish', 'graysby',
    'schoolmaster', 'jolthead_porgy', 'white_grunt', 'bluestriped_grunt', 'french_grunt', 'tomtate', 'atlantic_spadefish'],
  KEYS: ['mutton_snapper', 'yellowtail_snapper', 'gray_snapper', 'lane_snapper', 'red_grouper', 'black_grouper', 'scamp', 'hogfish',
    'red_hind', 'rock_hind', 'graysby', 'schoolmaster', 'white_grunt', 'bluestriped_grunt', 'french_grunt', 'tomtate'],
  // tested by dev/gulf-stations-check.mjs
  PAN: ['red_snapper', 'vermilion_snapper', 'red_grouper', 'gag'],
  BIGBEND: ['red_snapper', 'vermilion_snapper', 'lane_snapper', 'red_grouper', 'gag'],
  SW: ['red_grouper'],
};
const KEYS_NORTH = 25.75; // the Keys and southeast dive surveys meet here

const load = (f) => JSON.parse(gunzipSync(readFileSync(new URL(`../../dev/reef-survey/${f}.json.gz`, import.meta.url))));
const rowsOf = ({ fish, rows }, area) => rows.map(([year, month, lat, lon, depth, caught]) => ({ area: area(lat), year, month, lat, lon, depth, fish: caught.map((i) => fish[i]) }));

const depthHdr = JSON.parse(readFileSync(new URL('../../data/depth.json', import.meta.url))), depthBuf = readFileSync(new URL('../../data/depth.bin', import.meta.url));
/** Water depth (ft) on the app's own grid, for surveys that don't list it. */
export function gridDepth(lat, lon) {
  const { north, south, west, east, width, height } = depthHdr;
  const r = Math.round((north - lat) / (north - south) * (height - 1)), c = Math.round((lon - west) / (east - west) * (width - 1));
  return depthBuf.readUInt16LE((r * width + c) * 2);
}
/** NOAA's Gulf stations, 'camera' (in the score) or 'longline' (for testing only): { visits, fish }. No year or month. */
export function readGulf(survey) {
  const { fish, rows } = load('gulf-stations')[survey];
  return { fish, visits: rows.map(([lat, lon, seen]) => ({ area: AREAS.findIndex((a) => a.id === 'gulf'), lat, lon, depth: gridDepth(lat, lon), fish: seen.map((i) => fish[i]) })) };
}

// Counted only when the trap itself caught them: with camera sightings added, spots ranked worse on lane snapper trap catches of 2021-23
const TRAP_ONLY = new Set(['lane_snapper']);

/** { visits: [{ area, year, month, lat, lon, depth, fish }], fish: [ids] } */
export function readVisits() {
  // SEFIS traps and the camera on each (tools/catch_tests_2026_12/build_sefis.py) took over from serfs.json.gz, which holds
  // five of the same trap years at rounded positions and no cameras
  const sefis = load('sefis'), ncrmp = load('ncrmp');
  const visits = [
    ...rowsOf(sefis, () => 0).map((v, i) => {
      const caught = new Set(sefis.rows[i][7].map((k) => sefis.fish[k]));
      return { ...v, fish: v.fish.filter((f) => caught.has(f) || !TRAP_ONLY.has(f)) };
    }),
    // the older Keys file (rvc, 1994-2018) is left out: it lists each diver's half of a dive on its own row and counts
    // different fish by size, so its rates don't compare with these
    ...rowsOf(ncrmp, (lat) => (lat > KEYS_NORTH ? 1 : 2)),
  ];
  // dated visits only: the Gulf stations have no year (readGulf)
  return { visits, fish: [...new Set([...sefis.fish, ...ncrmp.fish])].sort() };
}

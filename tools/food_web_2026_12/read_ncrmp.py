#!/usr/bin/env python3
"""Pack NOAA's Florida reef fish diver counts (NCRMP, 2014-2024) into dev/reef-survey/ncrmp.json.gz.

    python3 -I tools/food_web_2026_12/read_ncrmp.py FOLDER

FOLDER holds the unpacked NCEI accessions 0156445 (2014), 0169400 (2016), 0208321 (2018), 0253454 (2021),
0282183 (2022) and 0306184 (2024), each from
https://www.ncei.noaa.gov/archive/archive-management-system/OAS/bin/prd/jquery/download/<number>.1.1.tar.gz
(collection page: https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida).

Output rows match serfs.json.gz and rvc.json.gz: [year, month, lat, lon, depth_ft, [fish index, ...]], one per dive.
Needs pandas.
"""
import glob, gzip, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import pandas as pd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dev', 'reef-survey', 'ncrmp.json.gz')
# NOAA species code: (fish id, smallest fork length counted, cm). Same sizes as tools/reef_survey_2026_12/build_data.py.
FISH = {
    'OCY CHRY': ('yellowtail_snapper', 25), 'LUT GRIS': ('gray_snapper', 28), 'LUT ANAL': ('mutton_snapper', 40),
    'LUT SYNA': ('lane_snapper', 20), 'LAC MAXI': ('hogfish', 35), 'EPI MORI': ('red_grouper', 50),
    'MYC BONA': ('black_grouper', 60), 'BAL CAPR': ('gray_triggerfish', 28), 'EPI GUTT': ('red_hind', 0),
    'EPI ADSC': ('rock_hind', 0), 'CEP CRUE': ('graysby', 0), 'MYC PHEN': ('scamp', 0), 'MYC MICR': ('gag', 0),
    'SER DUME': ('greater_amberjack', 0), 'SER RIVO': ('almaco_jack', 0), 'HAE PLUM': ('white_grunt', 0),
    'HAE AURO': ('tomtate', 0), 'HAE FLAV': ('french_grunt', 0), 'HAE SCIU': ('bluestriped_grunt', 0),
    'LUT APOD': ('schoolmaster', 0), 'CHA FABE': ('atlantic_spadefish', 0), 'HAE ALBU': ('margate', 0),
    'CAL BAJO': ('jolthead_porgy', 0), 'BAL VETU': ('queen_triggerfish', 0), 'LUT CAMP': ('red_snapper', 0),
    'LUT CYAN': ('cubera_snapper', 0), 'EPI ITAJ': ('goliath_grouper', 0), 'RHO AURO': ('vermilion_snapper', 0),
    'PTE VOLI': ('lionfish', 0), 'PTE SPE.': ('lionfish', 0),
    # bait fish
    'DEC PUNC': ('round_scad', 0), 'DEC MACA': ('mackerel_scad', 0), 'CAR CRYS': ('blue_runner', 0),
    'SAR AURI': ('spanish_sardine', 0), 'HEM BRAS': ('ballyhoo', 0),
}
IDS = sorted({f for f, _ in FISH.values()})


def read(path):
    d = pd.read_csv(path, low_memory=False)
    d.columns = [c.strip().upper() for c in d.columns]
    d = d.rename(columns={'LAT': 'LAT_DEGREES', 'LON': 'LON_DEGREES'})
    d['SPECIES_CD'] = d.SPECIES_CD.str.strip().str.upper()
    rows = []
    for (year, _, _), g in d.groupby(['YEAR', 'PRIMARY_SAMPLE_UNIT', 'STATION_NR']):
        s = g[(g.NUM > 0) & g.SPECIES_CD.isin(FISH)]
        seen = {FISH[c][0] for c, cm in zip(s.SPECIES_CD, s.LEN) if cm >= FISH[c][1]}
        a = g.iloc[0]
        rows.append([int(year), int(a.MONTH), round(float(a.LAT_DEGREES), 3), round(float(a.LON_DEGREES), 3),
                     round(float(a.DEPTH) * 3.28084), sorted(IDS.index(f) for f in seen)])
    return rows


if __name__ == '__main__':
    files = [f for f in glob.glob(os.path.join(sys.argv[1], '**', '*.csv'), recursive=True)
             if 'nalysisReady' in f or 'AnalysisReadyDatasets' in f]
    with ProcessPoolExecutor() as ex:
        rows = sorted(r for part in ex.map(read, files) for r in part)
    blob = json.dumps({'fish': IDS, 'rows': rows}, separators=(',', ':')).encode()
    with open(OUT, 'wb') as f:
        f.write(gzip.compress(blob, 9, mtime=0))
    print(len(files), 'files,', len(rows), 'dives')

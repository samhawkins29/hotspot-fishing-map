#!/usr/bin/env python3
"""NOAA's register of public saltwater fishing sites for Alabama, Mississippi and Louisiana: piers, jetties, fishing bridges, and boat ramps with lanes and parking.

    python3 -I tools/gulf_ramps_2026_12/register.py FOLDER     FOLDER holds noaa_AL.csv, noaa_MS.csv, noaa_LA.csv

Get the files by hand or in a browser: apps-st.fisheries.noaa.gov/msd, Guest Login, pick the state, Search, Export (Export Type: Site).
Texas is not in the register (it runs its own survey). Contact names and phone numbers in the files are never written out.
Writes shore.json (places to fish from) and ramps_register.json next to this file.
"""
import csv, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
YES = {'YES': True, 'NO': False}


def rough(v):
    """A position given to two decimals (0.6 mile) or to a whole tenth of a minute or coarser is only a rough one."""
    return len(v.split('.')[-1].rstrip('0')) <= 2


def num(v):
    try: return int(v)
    except ValueError: return None


def main():
    shore, ramps, off = [], [], []
    for st in ('AL', 'MS', 'LA'):
        for r in csv.DictReader(open(os.path.join(sys.argv[1], f'noaa_{st}.csv'), encoding='utf-8-sig')):
            name, how = re.sub(r'\s+', ' ', r['SITE_NAME']).strip(), r['SHORE MODE']
            x = {'id': f"{st}-{r['SITE_EXTERNAL_ID']}", 'state': st, 'name': name, 'city': r['SITE_CITY'].strip(), 'county': r['COUNTY'].title(),
                 'lat': float(r['SITE_LAT']), 'lon': float(r['SITE_LONG'])}
            if rough(r['SITE_LAT']) and rough(r['SITE_LONG']): x['rough'] = True
            if r['PRIVATE ACCESS'] == 'YES': continue
            if r['STATUS_GROUP'] != 'ACTIVE' or r['SITE_TEMP_RETIRE_FLAG'] == 'Y':
                off.append({k: x[k] for k in ('id', 'name')})
                continue
            for k, f in (('fee', 'IS FEE CHARGED TO THE PUBLIC FOR USE OF SITE'), ('lights', 'LIGHTING AT NIGHT'), ('bait', 'RETAIL BAIT'), ('cleaning', 'FISH CLEANING STATIONS')):
                if r[f] in YES: x[k] = YES[r[f]]
            if num(r['# OF RAMPS']): ramps.append({**x, 'ramps': num(r['# OF RAMPS']), 'trailers': num(r['# OF TRAILER PARKING SPACES'])})
            if how in ('MAN-MADE', 'BOTH', 'BEACH/BANK'):
                u = name.upper()
                kind = 'jetty' if 'JETT' in u else 'bridge' if 'BRIDGE' in u and 'LAUNCH' not in u and 'MARINA' not in u else 'pier' if 'PIER' in u or 'CATWALK' in u else 'bank' if how == 'BEACH/BANK' else 'other'
                shore.append({**x, 'kind': kind, 'on': r['SHORE AREA'].lower(), 'cars': num(r['# OF CAR PARKING SPACES'])})
    top = {'built': '2026-12-29', 'source': 'NOAA Fisheries, MRIP Public Fishing Access Site Register, read Dec 29, 2026', 'not_active': off}
    json.dump({**top, 'places': shore}, open(os.path.join(HERE, 'shore.json'), 'w'), indent=0, ensure_ascii=False)
    json.dump({**top, 'places': ramps}, open(os.path.join(HERE, 'ramps_register.json'), 'w'), indent=0, ensure_ascii=False)
    for what, rows in (('shore', shore), ('ramps', ramps)):
        n = {}
        for x in rows: k = (x['state'], x.get('kind', 'ramp')); n[k] = n.get(k, 0) + 1
        print(what, n, 'rough position', sum('rough' in x for x in rows))
    print('not active or closed for now', len(off))


if __name__ == '__main__':
    main()

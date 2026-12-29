"""Download NOAA's electronic chart data (ENC) for the app's own chart.

usage: python3 -I tools/chart/fetch_enc.py OUT_DIR [--box=west,south,east,north] [--jobs 8]

Source: NOAA Office of Coast Survey, ENC Direct to GIS (public domain, no key, refreshed weekly by NOAA)
https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect
Writes OUT_DIR/<band>__<Layer_Name>.geojson for EVERY layer that has something in the box, also the ones the chart does not
draw. build_chart.py stops if it meets a layer it has no rule for, so a new kind of hazard can never be dropped unseen.
Geometry is not simplified (geometryPrecision=7, about 1 cm). Files and batches that are already there are kept, so an interrupted
run picks up where it stopped; use an empty folder to get fresh data.
"""
import argparse
import concurrent.futures as cf
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

BASE = 'https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect'
BATCH = 500
COAST = '-98.5,23.7,-78.8,31.3'  # the Texas coast to the Atlantic side of Florida
# The wide-area charts are fetched for the whole area the map can show, so zooming out never runs off the chart
BOXES = {'overview': '-104,15,-65,40', 'general': '-99.5,21.5,-75,33.5', 'coastal': COAST, 'approach': COAST,
         'harbour': COAST, 'berthing': COAST}
GIS_ONLY = re.compile(r'^(SHAPE.*|OBJECTID.*|FID.*|RCID|PRIM|GRUP|OBJL|RVER|AGEN|FIDN|FIDS|LNAM.*|FFPT.*)$', re.I)


class ServerSaysNo(RuntimeError):
    """ArcGIS answered with an error: the request is too big or the server is struggling."""


def ask(url, params, waits=(8, 15, 25, 40, 60, 90, 120)):
    """One request. Some of NOAA's servers answer in half a second while others leave it hanging for good (seen Dec 24,
    2026: one in three), so give up early, ask again and wait longer each time."""
    body, err = urllib.parse.urlencode(params).encode(), None
    for wait in waits:
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=body), timeout=wait) as r:
                d = json.load(r)
            if 'error' not in d:
                return d
            err = ServerSaysNo(d['error'])
            time.sleep(wait / 5)
        except TimeoutError as e:
            err = e
        except Exception as e:  # noqa: BLE001 - any other network trouble
            err = e
            time.sleep(wait / 5)
    raise err


def features(url, ids):
    """The features with these ids; halves the batch when the server can't answer it."""
    try:
        d = ask(url, dict(objectIds=','.join(map(str, ids)), outFields='*', outSR=4326, f='geojson', geometryPrecision=7),
                waits=(15, 30, 60, 120, 120) if len(ids) == 1 else (12, 20, 30, 45))
        if not d.get('exceededTransferLimit') and len(d['features']) == len(ids):
            return d['features']
        if len(ids) == 1:
            raise RuntimeError(f'{url} id {ids[0]}: got {len(d["features"])} features')
    except Exception:  # noqa: BLE001
        if len(ids) == 1:
            raise
    mid = len(ids) // 2
    return features(url, ids[:mid]) + features(url, ids[mid:])


def layer_ids(job):
    """The ids of everything in the box. Counted by a second question, so a list that was cut short is never taken for all of it."""
    band, lid, _, box = job
    url, what = f'{BASE}/enc_{band}/MapServer/{lid}/query', dict(
        geometry=box, geometryType='esriGeometryEnvelope', inSR=4326, spatialRel='esriSpatialRelIntersects', where='1=1', f='json')
    d, n = ask(url, what | {'returnIdsOnly': 'true'}), ask(url, what | {'returnCountOnly': 'true'})['count']
    ids = d['objectIds'] or []  # NOAA says null when there is nothing
    if len(ids) != n or d.get('exceededTransferLimit'):
        raise RuntimeError(f'the list has {len(ids)} things, NOAA counts {n}')
    return ids


def save(path, feats):
    with open(path + '.part', 'w') as fh:
        json.dump({'type': 'FeatureCollection', 'features': feats}, fh, separators=(',', ':'))
    os.replace(path + '.part', path)


def fetch_batch(job, ids, path):
    if os.path.exists(path):
        return
    out = []
    for f in features(f'{BASE}/enc_{job[0]}/MapServer/{job[1]}/query', ids):
        p = {k: v.strip() if isinstance(v, str) else v for k, v in (f.get('properties') or {}).items()
             if v not in (None, '', ' ') and not GIS_ONLY.match(k)}
        out.append({'type': 'Feature', 'geometry': f.get('geometry'), 'properties': p})
    save(path, out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--box', help='only this area (all charts), for a quick test build')
    ap.add_argument('--jobs', type=int, default=8)
    a = ap.parse_args()
    parts = os.path.join(a.out, 'parts')
    os.makedirs(parts, exist_ok=True)
    jobs, failed, total = [], [], 0
    for band, box in BOXES.items():
        for l in ask(f'{BASE}/enc_{band}/MapServer', dict(f='json'))['layers']:
            if l.get('type', 'Feature Layer') == 'Feature Layer' and not l.get('subLayerIds'):
                jobs.append((band, l['id'], l['name'].split('.', 1)[-1], a.box or box))
    path = lambda j: os.path.join(a.out, f'{j[0]}__{j[2]}.geojson')  # noqa: E731
    todo = [j for j in jobs if not os.path.exists(path(j))]
    with cf.ThreadPoolExecutor(a.jobs) as ex:
        lists = {ex.submit(layer_ids, j): j for j in todo}
        batches, left = {}, {}
        for fut in cf.as_completed(lists):
            j = lists[fut]
            try:
                ids = sorted(fut.result())
            except Exception as e:  # noqa: BLE001
                failed.append(j[:3])
                print('FAILED', j[:3], str(e)[:200], file=sys.stderr, flush=True)
                continue
            files = [os.path.join(parts, f'{j[0]}__{j[2]}.{ids[i]}.json') for i in range(0, len(ids), BATCH)]
            left[j] = [len(files), files]
            if not files:
                save(path(j), [])
            for n, f in enumerate(files):
                batches[ex.submit(fetch_batch, j, ids[n * BATCH:(n + 1) * BATCH], f)] = j
        for fut in cf.as_completed(batches):
            j = batches[fut]
            if fut.exception():
                failed.append(j[:3])
                print('FAILED', j[:3], str(fut.exception())[:200], file=sys.stderr, flush=True)
                continue
            left[j][0] -= 1
            if not left[j][0]:  # the last batch of this layer is in: one file, and the batches can go
                feats = [f for b in left[j][1] for f in json.load(open(b))['features']]
                save(path(j), feats)
                for b in left[j][1]:
                    os.remove(b)
                total += len(feats)
                print(j[0], j[2], len(feats), flush=True)
    print(f'{len(jobs)} layers, {total} new features, {len(failed)} failed')
    if failed:
        sys.exit('Some layers did not come. Run it again: finished parts are kept.')


if __name__ == '__main__':
    main()

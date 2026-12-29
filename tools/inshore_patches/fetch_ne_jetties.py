#!/usr/bin/env python3
"""Fetch inlet rock jetties from NOAA ENC Direct: Northeast Florida (ne) and the Panhandle (pan).

Why: NOAA codes the big rock jetties at the St Johns River (Mayport) and St Marys Entrance
(Fernandina) as CATSLC "pier" (S-57 uses "jetty" in the British sense, a synonym for pier), so
tools/build_inshore.py counted them as docks, not as rock. Sheepshead and flounder key on these
jetties in winter, so they belong in the hard_structure channel. Also adds St Marys Entrance,
which is missing from the FWC inlet layer.

The Panhandle has the same trouble at East Pass (Destin) and St. Andrew Pass (Panama City), found Dec 29 2026.

Output: tools/inshore_patches/ne_jetties.geojson and pan_jetties.geojson (committed). Used by apply_ne_jetties.py
(patches the existing tiles) and by tools/build_inshore.py on a full rebuild.

usage: python3 -I tools/inshore_patches/fetch_ne_jetties.py [ne|pan]
"""
import json
import math
import os
import sys
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
# inlet mouth boxes; only long CATSLC "pier" lines inside them are taken (no real dock is
# 250 m+ long at these mouths)
BOXES = {
    'St Marys Entrance (Fernandina) jetties': (-81.43, 30.69, -81.33, 30.73),
    'St Johns River (Mayport) jetties': (-81.405, 30.39, -81.34, 30.415),
}
INLETS = [
    # FWC inlet layer has no point for St Marys Entrance (it is the FL/GA line); throat between the jetties
    {'name': 'St Marys Entrance', 'lon': -81.405, 'lat': 30.711},
]
MIN_LEN_M = 250
# the boxes hold only the two jetties of each pass; the shorter east jetty at Destin is 180 m of "pier" on a rip rap base
PAN_BOXES = {
    'East Pass (Destin) jetties': (-86.517, 30.378, -86.506, 30.3856),
    'St. Andrew Pass (Panama City) jetties': (-85.736, 30.117, -85.728, 30.1255),
}
PAN_MIN_LEN_M = 150


def query(svc, lid, box):
    p = dict(geometry=','.join(map(str, box)), geometryType='esriGeometryEnvelope', inSR=4326, outSR=4326,
             spatialRel='esriSpatialRelIntersects', outFields='CATSLC,WATLEV,DSNM', f='geojson')
    u = f'https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/{svc}/MapServer/{lid}/query?' + urllib.parse.urlencode(p)
    with urllib.request.urlopen(u, timeout=60) as r:
        return json.load(r).get('features', [])


def length_m(c):
    return sum(math.hypot((a[0] - b[0]) * 96_000, (a[1] - b[1]) * 111_000) for a, b in zip(c, c[1:]))


def main():
    pan = 'pan' in sys.argv[1:]
    boxes, least, inlets = (PAN_BOXES, PAN_MIN_LEN_M, []) if pan else (BOXES, MIN_LEN_M, INLETS)
    feats = []
    for name, box in boxes.items():
        for svc, lid in (('enc_harbour', 85), ('enc_approach', 89)):
            for f in query(svc, lid, box):
                pr = f.get('properties') or {}
                if str(pr.get('CATSLC') or '').strip().lower() != 'pier':
                    continue
                g = f['geometry']
                lines = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
                if sum(length_m(l) for l in lines) < least:
                    continue
                feats.append({'type': 'Feature', 'geometry': g, 'properties': {
                    'kind': 'jetty', 'name': name, 'source': f'NOAA ENC {svc} layer {lid}', 'DSNM': pr.get('DSNM'),
                    'CATSLC': pr.get('CATSLC'), 'WATLEV': pr.get('WATLEV')}})
    for i in inlets:
        feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [i['lon'], i['lat']]},
                      'properties': {'kind': 'inlet', 'name': i['name'], 'source': 'hand-placed at the jetty throat (NOAA chart 11503)'}})
    out = os.path.join(HERE, 'pan_jetties.geojson' if pan else 'ne_jetties.geojson')
    with open(out, 'w') as f:
        json.dump({'type': 'FeatureCollection', 'features': feats}, f, separators=(',', ':'))
    print('wrote', out, len(feats), 'features')


if __name__ == '__main__':
    main()

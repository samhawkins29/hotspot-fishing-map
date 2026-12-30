"""How deep NOAA's chart says the water can be, on the app's depth squares. Used by build_contours.py and cap_depths.py.

RAW is the folder tools/chart/fetch_enc.py fills. The most detailed chart at a spot wins, for areas and for depth numbers.
"""
import json, os, sys

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely import make_valid
from shapely.geometry import shape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from area import NORTH, WEST  # noqa: E402

M_TO_FT = 3.28084
BANDS = ['general', 'coastal', 'approach', 'harbour']  # the more detailed chart wins


def layer(raw, band, name):
    try:
        with open(os.path.join(raw, f'{band}__{name}.geojson')) as f:
            return [x for x in json.load(f)['features'] if x['geometry']]
    except FileNotFoundError:
        return []  # NOAA has no such layer at this scale


def read(raw, n, size):
    """(cap, q, y, x) for a grid of `size` squares, n to a degree. cap: deep end in feet of NOAA's depth area at each square's
    middle, inf where there is none. q: the chart's depth numbers as lon, lat, ft, chart scale; y and x: the square each is in."""
    where = dict(out_shape=size, transform=from_origin(WEST, NORTH, 1 / n, 1 / n))
    cap, band, points = np.full(size, np.inf, 'f4'), np.zeros(size, 'u1'), []
    for s, name in enumerate(BANDS, 1):
        covered = rasterize([(shape(x['geometry']), 1) for x in layer(raw, name, 'Coverage_area') if x['properties'].get('CATCOV') == 'coverage available'],
                            dtype='uint8', **where).astype(bool)
        ends = []
        for x in layer(raw, name, 'Depth_Area') + layer(raw, name, 'Dredged_Area'):
            p = x['properties']
            if p.get('DRVAL1') is not None:
                ends.append((make_valid(shape(x['geometry'])), float(p['DRVAL1'] if p.get('DRVAL2') is None else p['DRVAL2']) * M_TO_FT))
        deep_end = rasterize(sorted(ends, key=lambda t: -t[1]), fill=np.inf, dtype='float32', **where)
        cap[covered] = deep_end[covered]  # takes the place of the less detailed chart under it
        band[covered] = s
        points += [(*x['geometry']['coordinates'][:2], float(x['properties']['Z']) * M_TO_FT, s) for x in layer(raw, name, 'Sounding_point')]
    q = np.array(points)
    y, x = np.floor((NORTH - q[:, 1]) * n).astype(int), np.floor((q[:, 0] - WEST) * n).astype(int)
    ok = (y > 0) & (x > 0) & (y < size[0] - 1) & (x < size[1] - 1) & (q[:, 2] > 0)
    q, y, x = q[ok], y[ok], x[ok]
    ok = band[y, x] == q[:, 3]
    return cap, q[ok], y[ok], x[ok]

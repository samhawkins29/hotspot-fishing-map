"""Grass, oyster reefs and marsh of Alabama, Mississippi, Louisiana and Texas for tools/build_inshore.py (AREA=west).
Which map covers which bay, and how good each is: README.md here."""
import glob
import json
import math
import os

import numpy as np

SUB = 4            # land cover pixels per cell side (0.0005 degree)
MARSH = (16, 17, 18)   # C-CAP: estuarine forested (mangrove), scrub/shrub and emergent wetland
MARSH_SHARE = 0.25     # of a cell


def feats(raw, name, keep=lambda p: True):
    with open(os.path.join(raw, name)) as f:
        return [x for x in json.load(f)['features'] if x.get('geometry') and keep(x['properties'])]


def ccap(raw, B):
    """Share of each cell that is marsh or mangrove, and that is open water."""
    import rasterio
    marsh, water = np.zeros((B.H, B.W), np.float32), np.zeros((B.H, B.W), np.float32)
    n = round(1 / B.STEP)
    for p in glob.glob(os.path.join(raw, 'ccap', 'c_*.tif')):
        w, top = (float(v) for v in os.path.basename(p)[2:-4].split('_'))
        x, y = round((w - B.WEST) / B.STEP), round((B.NORTH - top) / B.STEP)
        if x < 0 or x + n > B.W or y + n > B.H:
            continue
        with rasterio.open(p) as r:
            a = r.read(1)
        share = lambda m: m.reshape(n, SUB, n, SUB).mean((1, 3))
        marsh[y:y + n, x:x + n] = share(np.isin(a, MARSH))
        water[y:y + n, x:x + n] = share(a == 21)
    return marsh, water


def masks(raw, B):
    dense, patchy, oy = B.new_mask(), B.new_mask(), B.new_mask()
    full = lambda p: str(p.get('cover') or p.get('habit')) in ('CONTINUOUS', '75 - 100%')
    # Texas Parks and Wildlife's merged map says where grass was found, NOAA's says how thick. Texas grass in neither is not drawn.
    B.draw_any(patchy, feats(raw, 'tx/Seagrass_Merged_Layer__TPWD_2021.geojson') + feats(raw, 'tx/TPWD_AransasBay_Habitat_Seagrass_2023.geojson'))
    for f in [feats(raw, f'noaa/sav_{st}.geojson') for st in ('MS', 'LA', 'TX')] + [feats(raw, 'st/al_sav19.geojson')]:
        B.draw_any(patchy, [x for x in f if not full(x['properties'])])
        B.draw_polys(dense, [x for x in f if full(x['properties'])])
    for p in sorted(glob.glob(os.path.join(raw, 'tx', '*yster*.geojson'))):
        B.draw_any(oy, feats(raw, os.path.relpath(p, raw)))
    B.draw_any(oy, feats(raw, 'esi/TXB_inv.geojson', lambda p: p['name'] == 'Reef'))          # Sabine Lake, Galveston Bay
    B.draw_any(oy, feats(raw, 'esi/LAB_inv.geojson', lambda p: p['name'] == 'Oyster reef'))   # side-scan sonar, not the leases
    B.draw_any(oy, feats(raw, 'esi/MS_inv.geojson', lambda p: p['src'] == 23200023))          # state's commercial beds
    B.draw_any(oy, feats(raw, 'esi/AL_inv.geojson', lambda p: p['src'] == 23100034))          # 1996
    # Alabama's own: 1995 reefs, Portersville Bay 2001, shell and limestone put down 2007 to 2015; Louisiana's reefs and cultch
    for f in ('al_oy95', 'al_oy01', 'al_plant', 'al_plant2', 'la_ldwf', 'la_tnc'):
        B.draw_any(oy, feats(raw, f'st/{f}.geojson', lambda p: p.get('CULTCH_TYP') not in ('POSSIBLE DUPLICATE RECORD', 'FORMER ARTIFICIAL REEF')))
    d, pa, o = B.arr(dense), B.arr(patchy), B.arr(oy)
    marsh, water = ccap(raw, B)
    B.CCAP_WATER = water
    B.log('seagrass', int(d.sum()), int(pa.sum()), 'oyster', int(o.sum()), 'marsh', int((marsh >= MARSH_SHARE).sum()))
    return d, pa, o, marsh >= MARSH_SHARE


def same_chart(B):
    """Deepest and shallowest direct neighbour on the same chart. Where a detailed chart meets a coarse one the depth bands jump
    in a straight line (a 0-18 ft band next to a 6-12 ft one): that is the edge of the paper, not of a channel."""
    c, d = np.asarray(B.chart_img), B.dfill
    hi, lo = np.where(np.isnan(d), -1, d), np.where(np.isnan(d), 999, d)
    mx, mn = hi.copy(), lo.copy()
    for ax, by in ((0, 1), (0, -1), (1, 1), (1, -1)):
        same = np.roll(c, by, ax) == c
        mx = np.maximum(mx, np.where(same, np.roll(hi, by, ax), -1))
        mn = np.minimum(mn, np.where(same, np.roll(lo, by, ax), 999))
    B.NEAR_MAX, B.NEAR_MIN = mx, mn


def marsh_water(B, known):
    """Ponds and bayous inside the salt marsh that the charts draw as land (Biloxi Marsh, Barataria, Terrebonne): at least half open
    water in NOAA's 2021 land cover, marsh within 1 km, and joined to charted bay water. Depth unknown."""
    from scipy import ndimage
    near = ndimage.distance_transform_edt(~B.marsh, sampling=B.samp) <= 1000
    pond = (B.CCAP_WATER >= .5) & near & ~known
    lab, _ = ndimage.label((B.CCAP_WATER >= .25) & near | known, np.ones((3, 3)))
    size = np.bincount(lab[known], minlength=lab.max() + 1)
    size[0] = 0
    out = pond & (size[lab] >= 200)
    B.log('marsh ponds and bayous not on the charts', int(out.sum()), 'of', int(pond.sum()))
    return out


def fresh(B):
    """Water more than 8 km from any salt marsh, mangrove, oyster reef or seagrass and from the open Gulf: river and swamp, no salt
    water fish (the Mississippi at Baton Rouge, the Atchafalaya swamp, Lake Verret). Alabama's grass counts for nothing here,
    because most of what grows in the Mobile Delta is fresh water grass."""
    from scipy import ndimage
    grass = B.grass_any.copy()
    grass[:, round((-88.4 - B.WEST) / B.STEP):] = False
    salt = B.marsh | B.oyster | grass | (B.dist_land > 8000) & B.water
    # one lone reef or marsh pixel far upriver is not a bay: at least 10 in 2 km
    salt &= ndimage.uniform_filter(salt.astype(np.float32), 21) * 441 >= 10
    far = ndimage.distance_transform_edt(~salt, sampling=B.samp) > 8000
    # an open lake or bay (2 km wide or more) stays or goes in one piece: Maurepas, Salvador, the middle of Breton Sound
    k = np.ones((3, 3), bool)
    wide = ndimage.binary_dilation(ndimage.binary_erosion(B.domain, k, 5), k, 7) & B.domain
    lab, n = ndimage.label(wide, k)
    stays = np.bincount(lab[~far], minlength=n + 1) > 0
    stays[0] = False
    f = B.domain & far & ~stays[lab]
    B.log('fresh water left out', int(f.sum()))
    return f


def passes():
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'passes.json')) as f:
        return json.load(f)['passes']


def jetties(lines):
    """Rock walls at the passes that the charts code as piers: at least 250 m long and within 3.5 km of a pass marked so."""
    at = [(x, y) for _, x, y, j in passes() if j]
    out = []
    for f in lines:
        g = f.get('geometry') or {}
        if (f.get('properties') or {}).get('CATSLC') != 'pier' or g.get('type') not in ('LineString', 'MultiLineString'):
            continue
        for ln in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
            k = math.cos(math.radians(ln[0][1])) * 111.32
            km = sum(math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * 111.32) for a, b in zip(ln, ln[1:]))
            m = ln[len(ln) // 2]
            if km >= 0.25 and any(math.hypot((m[0] - x) * k, (m[1] - y) * 111.32) <= 3.5 for x, y in at):
                out.append({'type': 'Feature', 'properties': {'km': round(km, 2)}, 'geometry': {'type': 'LineString', 'coordinates': ln}})
    return out

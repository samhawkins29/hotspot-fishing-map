"""Write the bays of the four states: data/west/inshore/ west of 88.5 W, and Alabama's cells in data/inshore/."""
import json
import os
import struct
import time

import numpy as np

ORDER = ['depth', 'grass', 'seagrass', 'oyster', 'marsh_edge', 'docks', 'bridges', 'hard_structure', 'channel_edge', 'inlet']
# The Alabama and Florida line: Old River, Perdido Bay and the Perdido River. Drawn by hand, for telling cells apart, not a legal border.
LINE = [(23.5, -87.518), (30.283, -87.518), (30.31, -87.45), (30.345, -87.46), (30.40, -87.43), (30.45, -87.385), (30.50, -87.44), (30.54, -87.45), (30.62, -87.40), (30.68, -87.40), (30.80, -87.55), (31.0, -87.60), (31.5, -87.60)]
SOURCES = [
    'NOAA ENC Direct (harbour, approach, coastal): depth areas, dredged areas, land, river and canal areas, shoreline construction, bridges, pilings, named passes',
    'NOAA C-CAP regional land cover 2021: estuarine marsh and mangrove, ponds and bayous inside the marsh',
    'Alabama underwater grass 2019 (Mobile Bay National Estuary Program and Dauphin Island Sea Lab, from the Geological Survey of Alabama)',
    'Alabama oyster reefs 1995, Portersville Bay 2001, shell and limestone plantings 2007-2015 (Alabama Marine Resources Division, from the Geological Survey of Alabama)',
    'NOAA Office for Coastal Management, Seagrasses: Mississippi 2007 (University of Southern Mississippi), Louisiana 2005 (USGS), Texas 2004-2012',
    'Texas Parks and Wildlife Department: seagrass surveys 1987-2015, Aransas Bay 2023; oyster reefs 2004-2023',
    'Louisiana Department of Wildlife and Fisheries: oyster reefs by side-scan sonar (2013, from NOAA ESI), oyster reefs and cultch (Louisiana CPRA)',
    'NOAA Environmental Sensitivity Index: Mississippi commercial oyster beds from MDMR (2004), Sabine Lake and Galveston Bay reefs from TPWD (2008-2013)',
]
# What the card says about the maps of each area, first match wins. Rough boxes, never whose rules apply.
PLACES = [
    {'id': 'AL', 'bbox': [-88.4, 30.1, -87.4, 31.5], 'maps': 'grass 2019, oysters 1995 to 2015 (Alabama), marsh 2021, docks and depths (NOAA)',
     'old': 'The big oyster reefs were mapped in 1995, so part of one may be gone.'},
    {'id': 'MS', 'bbox': [-89.45, 30.17, -88.4, 30.7], 'maps': 'grass 2007 (University of Southern Mississippi), oysters 2004 (Mississippi), marsh 2021, docks and depths (NOAA)',
     'old': 'The oyster map is from 2004, before Hurricane Katrina, so a reef here may be gone.'},
    {'id': 'LA', 'bbox': [-93.82, 28.5, -88.4, 31.5], 'maps': 'grass 2005 (USGS), oysters 2013 (Louisiana), marsh and ponds 2021, docks and depths (NOAA)',
     'old': 'Oysters are only mapped on state grounds, and grass only at the Chandeleur Islands. Marsh here washes away, so a pond on the map can be open bay today.'},
    {'id': 'TX', 'bbox': [-98.5, 25.8, -93.82, 30.5], 'maps': 'grass 1987 to 2023, oysters 2004 to 2023 (Texas Parks and Wildlife, NOAA), marsh 2021, docks and depths (NOAA)'},
]


def alabama(lon, lat):
    y = [p[0] for p in LINE]
    return (lon < np.interp(lat, y, [p[1] for p in LINE])) & (lon >= -88.5)


def pack(planes, dm):
    """One tile: runs of cells, then a plane per channel. The format is described in tools/build_inshore.py."""
    runs = []
    for r in np.flatnonzero(dm.any(1)):
        p = np.concatenate([[False], dm[r], [False]])
        ch = np.flatnonzero(p[1:] != p[:-1])
        runs += [(r, a, b - a) for a, b in zip(ch[0::2], ch[1::2])]
    n = int(dm.sum())
    return struct.pack('<II', len(runs), n) + np.array(runs, '<u2').tobytes() + b''.join(planes[c][dm].tobytes() for c in ORDER), n


def unpack(buf, T):
    R, N = struct.unpack_from('<II', buf)
    runs = np.frombuffer(buf, '<u2', R * 3, 8).reshape(-1, 3)
    dm = np.zeros((T, T), bool)
    for r, c, n in runs:
        dm[r, c:c + n] = True
    planes = {}
    for i, c in enumerate(ORDER):
        planes[c] = np.zeros((T, T), np.uint8)
        planes[c][dm] = np.frombuffer(buf, np.uint8, N, 8 + R * 6 + i * N)
    return dm, planes


def tile(name, west, north, n, size, tx, ty):
    return {'f': name, 'tx': tx, 'ty': ty, 'bbox': [round(west, 3), round(north - 1, 3), round(west + 1, 3), round(north, 3)], 'n': n, 'bytes': size}


def write(repo, B):
    T = B.TILE
    out = os.path.join(repo, 'data/west/inshore')
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.bin'):
            os.remove(os.path.join(out, f))
    with open(os.path.join(repo, 'data/inshore/index.json')) as f:
        fl = json.load(f)
    tiles = []
    for ty in range(B.H // T):
        for tx in range(10):
            sl = (slice(ty * T, (ty + 1) * T), slice(tx * T, (tx + 1) * T))
            dm = B.domain[sl]
            if not dm.any():
                continue
            buf, n = pack({c: B.channels[c][sl] for c in ORDER}, dm)
            name = f't_{tx}_{ty}.bin'
            with open(os.path.join(out, name), 'wb') as f:
                f.write(buf)
            tiles.append(tile(name, B.WEST + tx, B.NORTH - ty, n, len(buf), tx, ty))
    idx = {**{k: fl[k] for k in ('version', 'channels', 'units', 'dist_unit_m')}, 'built': time.strftime('%Y-%m-%d'),
           'grid': {'north': B.NORTH, 'west': B.WEST, 'step': B.STEP, 'width': 5000, 'height': 4000, 'tile': T},
           'cells': sum(t['n'] for t in tiles), 'tiles': tiles, 'places': PLACES, 'sources': SOURCES, 'note': 'Fishing aid only. Not for navigation.'}
    with open(os.path.join(out, 'index.json'), 'w') as f:
        json.dump(idx, f, separators=(',', ':'))
    B.log('west', len(tiles), 'tiles', idx['cells'], 'cells', round(sum(t['bytes'] for t in tiles) / 1e6, 1), 'MB')
    # Alabama: its own cells in the Florida tiles
    for t in fl['tiles']:
        if t['tx'] > 1 or t['ty'] > 1:
            continue
        p = os.path.join(repo, 'data/inshore', t['f'])
        with open(p, 'rb') as f:
            old, was = unpack(f.read(), T)
        X = (t['tx'] + 10) * T
        sl = (slice(t['ty'] * T, (t['ty'] + 1) * T), slice(X, X + T))
        lat, lon = np.meshgrid(B.NORTH - (np.arange(T) + t['ty'] * T + .5) * B.STEP, B.WEST + (np.arange(T) + X + .5) * B.STEP, indexing='ij')
        al = alabama(lon, lat)
        dm = np.where(al, B.domain[sl], old)
        buf, n = pack({c: np.where(al, B.channels[c][sl], was[c]) for c in ORDER}, dm)
        B.log(t['f'], 'Alabama cells', int((dm & al).sum()), 'were', int((old & al).sum()), 'Florida cells kept', int((old & ~al).sum()))
        with open(p, 'wb') as f:
            f.write(buf)
        fl['cells'] += n - t['n']
        t.update(n=n, bytes=len(buf))
    fl['sources'] = [x for x in fl['sources'] if x not in SOURCES] + SOURCES[1:4]
    fl['places'] = PLACES[:1]
    with open(os.path.join(repo, 'data/inshore/index.json'), 'w') as f:
        json.dump(fl, f, separators=(',', ':'))

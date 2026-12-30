"""Which half of the map a build script works on. The app reads both the same way (js/west.js, docs/WEST.md).

    python3 tools/build_bathy.py ...              Florida: 88.5 W to 78.5 W, writes data/
    AREA=west python3 tools/build_bathy.py ...    Alabama to Texas: 98.5 W to 88.5 W, writes data/west/

Both are 10 degrees by 8, so every grid has the same size and the last column of the west is the first of Florida.
"""
import os

SIDE = os.environ.get('AREA', 'florida')
if SIDE not in ('florida', 'west'):
    raise SystemExit(f'AREA={SIDE}: say west, or leave it out for Florida')
IS_WEST = SIDE == 'west'
WEST, EAST = (-98.5, -88.5) if IS_WEST else (-88.5, -78.5)
SOUTH, NORTH = 23.5, 31.5
DATA = 'data/west' if IS_WEST else 'data'   # from the repository's folder

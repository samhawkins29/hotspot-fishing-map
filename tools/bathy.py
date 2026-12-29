"""Read the app's own depth data (data/bathy tiles, then data/depth.bin), for the other build scripts."""
import gzip, json, pathlib, sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # python3 -I leaves this folder out
import area  # noqa: E402

DATA = pathlib.Path(__file__).resolve().parent.parent / area.DATA


def pack(t):
    """(N+2) x (N+2) uint16 tile (one spare cell on each side) as the app reads it: differences left to right then top to bottom,
    low bytes then high bytes, gzipped."""
    d = np.diff(np.diff(t, axis=1, prepend=0), axis=0, prepend=0).astype('<u2')
    return gzip.compress(d.view('u1').reshape(-1, 2).T.tobytes(), 9, mtime=0)


class Bathy:
    def __init__(self, data=DATA):
        self.dir = pathlib.Path(data)
        self.h = json.loads((self.dir / 'depth.json').read_text())
        self.coarse = np.fromfile(self.dir / 'depth.bin', '<u2').reshape(self.h['height'], self.h['width'])
        self.i = json.loads((self.dir / 'bathy/index.json').read_text())
        self.files = {(t['r'], t['c']): t['f'] for t in self.i['tiles']}
        self.tiles = {}

    def tile(self, r, c):
        if (r, c) not in self.tiles:
            n = self.i['cells'] + 2
            f = self.files.get((r, c))
            if f:
                b = np.frombuffer(gzip.decompress((self.dir / 'bathy' / f).read_bytes()), 'u1').reshape(2, -1)
                d = (b[0].astype('u2') | b[1].astype('u2') << 8).reshape(n, n)
                f = np.cumsum(np.cumsum(d, 0, dtype='u2'), 1, dtype='u2')
            self.tiles[r, c] = f
        return self.tiles[r, c]

    def fine(self, lon, lat):
        """Depth in feet of the ~0.1 nm cell, 0 on land, None where there is no fine depth."""
        n = self.i['cells']
        x, y = (lon - self.i['west']) * n, (self.i['north'] - lat) * n
        t = self.tile(int(y // n), int(x // n))
        if t is None:
            return None
        d = int(t[int(y % n) + 1, int(x % n) + 1])
        return None if d == self.i['deep'] else d

    def depth(self, lon, lat):
        """Best depth in feet, 0 when unknown: the fine cell, or the ~0.5 nm grid where that is empty."""
        d = self.fine(lon, lat)
        if d is None:
            h = self.h
            y = round((h['north'] - lat) / (h['north'] - h['south']) * (h['height'] - 1))
            x = round((lon - h['west']) / (h['east'] - h['west']) * (h['width'] - 1))
            d = int(self.coarse[y, x]) if 0 <= y < h['height'] and 0 <= x < h['width'] else 0
        return d

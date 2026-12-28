"""The app's inshore water as a grid, and smoothing that stays in the water (a net in the lagoon says nothing about the beach across the dunes)."""
import json, os
import numpy as np
from scipy.sparse import coo_matrix

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
STEP, WEST, NORTH, W, H = 0.002, -88.5, 31.5, 5000, 4000
CELL_M = 210.0  # middle of the cell's 222 m height and about 197 m width


def cells():
    """Boolean H x W: is there an inshore cell."""
    ix = json.load(open(os.path.join(ROOT, 'data/inshore/index.json')))
    m = np.zeros((H, W), bool)
    for t in ix['tiles']:
        b = open(os.path.join(ROOT, 'data/inshore', t['f']), 'rb').read()
        r = int(np.frombuffer(b, '<u4', 1)[0])
        for row, col, n in np.frombuffer(b, '<u2', r * 3, 8).reshape(-1, 3).astype(int):
            m[t['ty'] * 500 + row, t['tx'] * 500 + col:t['tx'] * 500 + col + n] = True
    return m


class Water:
    def __init__(self):
        self.mask = cells()
        self.idx = np.full((H, W), -1)
        self.gy, self.gx = np.nonzero(self.mask)
        self.n = len(self.gy)
        self.idx[self.gy, self.gx] = np.arange(self.n)
        a, b, w = [], [], []
        # eight neighbors, corners count a quarter as much
        for dy, dx, k in ((0, 1, 1.), (1, 0, 1.), (1, 1, .25), (1, -1, .25)):
            y, x = self.gy + dy, self.gx + dx
            ok = (y < H) & (x >= 0) & (x < W)
            j = np.where(ok, self.idx[np.minimum(y, H - 1), np.clip(x, 0, W - 1)], -1)
            i = np.flatnonzero(j >= 0)
            a.append(i); b.append(j[i]); w.append(np.full(len(i), k))
        a, b, w = map(np.concatenate, (a, b, w))
        r = 0.19
        A = coo_matrix((np.r_[w, w] * r, (np.r_[a, b], np.r_[b, a])), (self.n, self.n)).tocsr().astype(np.float32)
        self.stay = (1 - np.asarray(A.sum(1)).ravel()).astype(np.float32)
        self.A = A
        self.var = 2 * r * (1 + 2 * .25) * CELL_M ** 2  # spread per step along one axis, open water

    def smooth(self, V, sigma_m):
        """V: n x k sums per cell. Weight 1 at the spot itself in open water, falling like a bell curve along the water."""
        steps = max(1, round(sigma_m ** 2 / self.var))
        U = V.astype(np.float32)
        for _ in range(steps):
            U = self.A @ U + self.stay[:, None] * U
        return U * (2 * np.pi * sigma_m ** 2 / CELL_M ** 2)

    def within(self, near, meters):
        """Cells this far or less by water from the marked ones."""
        got = near.astype(np.float32)
        for _ in range(round(meters / CELL_M)):
            got = np.maximum(got, (self.A @ got > 0).astype(np.float32))
        return got > 0

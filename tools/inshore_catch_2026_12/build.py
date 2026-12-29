"""Where FWC's survey nets caught each inshore fish -> data/inshore-survey.json. How, tests and limits: README.md here.

python3 -I build.py DATA [--until 2014] [--out FILE]     DATA = project files inshore-catch-2026-12-28
--until: only nets up to that year, for testing on later ones (dev/inshore-catch-check.mjs)."""
import argparse, base64, json, os, sys
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from water import Water, WEST, NORTH, W, H, STEP, ROOT  # noqa: E402

SIGMA_M = 2000     # how far a net speaks for the water around it; picked on 2009-14 catches from 1996-2008 maps
BIG_MM = 250       # a fish an angler would want, not a youngster; our cut, not a legal size
PRIOR = 1.0        # expected catches of "just the usual" added everywhere, so two lucky nets don't make a hot spot
FULL = 10          # long-net hauls nearby for full weight
MIN_HAULS = 3      # fewer: no survey here
REACH_M = 3000     # no net within this far by water: no survey here (nets in a lagoon don't vouch for the ocean outside the inlet)
MIN_EXPECTED = 2   # a fish the usual luck would put in fewer nets than this around here: too thin to say
MIN_CATCH = 60     # nets with the fish in an area, fewer: no map for that fish there
LEVELS = 20
GEARS = (160, 20, 23, 300, 301, 5)
# fish the map found again in later nets (100 or more) and that photographed catches don't contradict (README.md)
FISH = ['spotted_seatrout', 'red_drum', 'black_drum', 'common_snook', 'southern_flounder', 'gulf_flounder', 'permit', 'florida_pompano', 'gray_snapper', 'ladyfish']


def hauls(D, cells):
    h = pd.read_csv(D + '/fim-reports/fim_hauls.csv.gz')
    h = h[~h.noset & h.lat.notna() & h.pos_flag.isna() & h.gear.isin(GEARS)].merge(cells, left_on='Reference', right_on='id')
    h['y'], h['m'] = h.date.str[:4].astype(int), h.date.str[5:7].astype(int)
    k = pd.read_csv(D + '/fim-reports/fim_catch_target_species.csv.gz')
    k = k[k.max_mm >= BIG_MM]
    for s in FISH:
        h[s] = h.Reference.isin(set(k[k.species == s].Reference)).astype(float)
    return h.reset_index(drop=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('data'); p.add_argument('--cells', default='/tmp/inshore-cells.csv'); p.add_argument('--until', type=int, default=9999)
    p.add_argument('--out', default=os.path.join(ROOT, 'data/inshore-survey.json'))
    a = p.parse_args()
    h = hauls(a.data, pd.read_csv(a.cells)); h = h[h.y <= a.until].reset_index(drop=True)
    w = Water()
    c = w.idx[h.gy, h.gx]
    group = [h.region, h.m, h.gear]  # the usual catch for that net, that month, that area
    V = []
    for s in FISH:
        e = h[s].groupby(group).transform('mean')
        V += [np.bincount(c, h[s], w.n), np.bincount(c, e, w.n)]
    long = (h.gear == 160).to_numpy()
    V.append(np.bincount(c[long], minlength=w.n))
    U = w.smooth(np.array(V).T, SIGMA_M)
    n = np.where(w.within(np.bincount(c[long], minlength=w.n) > 0, REACH_M), U[:, -1], 0)
    # app area of each cell: the area most nets around it are in
    regs = sorted(h.region.unique())
    R = np.array([np.bincount(c[(h.region == r).to_numpy()], minlength=w.n) for r in regs]).T
    reg = np.where(n >= MIN_HAULS, w.smooth(R, SIGMA_M).argmax(1), -1)
    q = np.full((w.n, len(FISH)), np.nan); top = {}
    for k, s in enumerate(FISH):
        ratio = (U[:, 2 * k] + PRIOR) / (U[:, 2 * k + 1] + PRIOR)
        for i, r in enumerate(regs):
            got = int(h[s][(h.region == r) & long].sum())
            if got < MIN_CATCH: continue
            m = (reg == i) & (U[:, 2 * k + 1] >= MIN_EXPECTED)
            if not m.any(): continue
            t = np.quantile(ratio[m], .9)  # the area's best tenth of surveyed water = 1
            top.setdefault(s, {})[r] = dict(hauls_with_fish=got, best_tenth_vs_usual=round(float(t), 2))
            q[m, k] = np.minimum(1, ratio[m] / t)
    # two by two cells per square
    by, bx = w.gy // 2, w.gx // 2
    key = by * (W // 2) + bx
    ok = n >= MIN_HAULS
    u, inv = np.unique(key[ok], return_inverse=True); cnt = np.bincount(inv)
    weight = np.bincount(inv, np.minimum(1, n[ok] / FULL)) / cnt
    planes = {}
    for k, s in enumerate(FISH):
        v = q[ok, k]; g = ~np.isnan(v)
        num, den = np.bincount(inv, np.where(g, v, 0)), np.bincount(inv, g)
        planes[s] = np.where(den > 0, np.round(num / np.maximum(den, 1) * LEVELS), 255).astype(np.uint8)
    new = np.r_[True, np.diff(u) != 1]; st = np.flatnonzero(new); ln = np.diff(np.r_[st, len(u)])
    runs = np.array([u[st] // (W // 2), u[st] % (W // 2), ln], dtype='<u2').T
    b64 = lambda x: base64.b64encode(x.tobytes()).decode()
    out = dict(version=1, about='Where FWC survey nets caught fish of 250 mm or more, next to the usual for that net, month and area. Built by tools/inshore_catch_2026_12/build.py',
               source=dict(name='FWC-FWRI Fisheries-Independent Monitoring, inshore stratified random sampling', url='https://gis.myfwc.com/hosting/rest/services/Open_Data/Inshore_Saltwater_FIM_Stratified_Random_Sampling/MapServer/1', terms='public domain, unrestricted (layer metadata)'),
               years=[int(h.y.min()), int(h.y.max())], hauls=len(h), grid=dict(west=WEST, north=NORTH, step=STEP * 2, width=W // 2, height=H // 2),
               levels=LEVELS, areas=top, runs=b64(runs), weight=b64(np.round(weight * LEVELS).astype(np.uint8)), fish={s: b64(v) for s, v in planes.items()})
    json.dump(out, open(a.out, 'w'), separators=(',', ':')); open(a.out, 'a').write('\n')
    print(len(u), 'squares', os.path.getsize(a.out) // 1024, 'KB'); print(json.dumps(top))
    for s in FISH: v = planes[s]; v = v[v < 255]; print(s, np.quantile(v / LEVELS, [.1, .25, .5, .75, .9]) if len(v) else None)


main()

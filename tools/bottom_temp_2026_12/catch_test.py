#!/usr/bin/env python3
"""Would bottom temperature pick better reefs? Tested with the temperatures the survey crews measured, the best case.

    OMP_NUM_THREADS=4 python tools/bottom_temp_2026_12/catch_test.py

SERFS trap sets off east Florida (south of 31 N), 2016-2022. Each year is predicted from the other years, by depth, place,
day of year and the site's own catch record, with and without the measured bottom temperature. The score is the chance that a
set that caught the fish outranks one that didn't (0.5 = coin flip): over all sets, and between sets of the same day, which is
what picking today's reef is. Needs pandas and scikit-learn. About a minute.
"""
import os, sys

import numpy as np
import pandas as pd
from concurrent.futures import ThreadPoolExecutor
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "food_web_2026_12"))
from bottom_temp import FISH, YEARS, year_sets  # noqa: E402

MODEL_MISS_C = 1.4  # about 2.5 F, the model's typical error (docs/BOTTOM-TEMP.md)


def same_day(y, p, day):
    a, w = [], []
    for ix in pd.Series(range(len(y))).groupby(day).groups.values():
        n, k = len(ix), y[ix].sum()
        if 0 < k < n:
            a.append(roc_auc_score(y[ix], p[ix]))
            w.append(k * (n - k) / n)
    return np.average(a, weights=w)


def main():
    with ThreadPoolExecutor(5) as ex:
        s = pd.concat(ex.map(year_sets, YEARS), ignore_index=True)
    ms = pd.to_numeric(s.DATE, errors="coerce")  # four years give milliseconds, 2022 gives text
    s["date"] = pd.to_datetime(ms, unit="ms").fillna(pd.to_datetime(s.DATE.where(ms.isna()), errors="coerce", format="%m/%d/%Y"))
    s["lat"], s["lon"] = s.LATITUDESTART, pd.to_numeric(s.LONGITUDESTART, errors="coerce")
    s = s[s.TEMPBOTTOM.between(8, 32) & (s.lat < 31) & s.date.notna() & s.DEPTHSTART.notna()].reset_index(drop=True)
    year, day = s.date.dt.year.values, s.date.dt.strftime("%Y%m%d").values
    s["doy"], s["site"] = s.date.dt.dayofyear, s.lat.round(2).astype(str) + s.lon.round(2).astype(str)
    s["rough"] = s.TEMPBOTTOM + np.random.default_rng(0).normal(0, MODEL_MISS_C, len(s))
    print(f"{len(s)} sets; all sets / same day")
    for f in FISH.values():
        y, line = s[f].astype(int).values, f"{f:18s} caught on {s[f].mean():4.0%}"
        for name, extra in (("no temp", []), ("measured temp", ["TEMPBOTTOM"]), ("temp with model-size errors", ["rough"])):
            p = np.zeros(len(s))
            for yr in np.unique(year):
                tr = year != yr
                g, base = s[tr].groupby("site")[f].agg(["sum", "size"]), y[tr].mean()
                k, n = s.site.map(g["sum"]).fillna(0).values.astype(float), s.site.map(g["size"]).fillna(0).values.astype(float)
                k[tr] -= y[tr]  # a set's own catch isn't part of its site's record
                n[tr] -= 1
                X = np.c_[s[["DEPTHSTART", "lat", "lon", "doy", *extra]].values.astype(float), (k + 3 * base) / (n + 3)]
                for seed in range(3):
                    m = HistGradientBoostingClassifier(max_iter=120, learning_rate=0.05, max_leaf_nodes=8, min_samples_leaf=40, l2_regularization=5, random_state=seed)
                    p[~tr] += m.fit(X[tr], y[tr]).predict_proba(X[~tr])[:, 1]
            line += f"   {name}: {roc_auc_score(y, p):.3f} / {same_day(y, p, day):.3f}"
        print(line)


if __name__ == "__main__":
    main()

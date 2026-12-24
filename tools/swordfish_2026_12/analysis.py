#!/usr/bin/env python3
"""The swordfish numbers quoted in docs/SWORDFISH.md, data/fish-guide.json and the swordfish guide, worked out again.

  python3 -I tools/swordfish_2026_12/analysis.py <longline.parquet> [folder of daily MUR temperature files]

Needs pandas, numpy, pyarrow, statsmodels, and netCDF4 for the temperature part. About a minute.
Temperature files: one <YYYY-MM-DD>.nc per day from https://coastwatch.pfeg.noaa.gov/erddap/griddap/jplMURSST41
(analysed_sst, 23.5-31.5 N, 88.5-78.5 W, every 5th point).
Every model is catch per hook with year and month taken out, so "x1.4" means 1.4 times the swordfish for the same hooks.
"""
import json
import pathlib
import sys

import numpy as np
import pandas as pd
import statsmodels.api as sm
import statsmodels.formula.api as smf

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_catch_cells import ROOT, read_sets  # noqa: E402

ATLANTIC = ("GA", "NE", "ECF", "SE", "KEYS")
MAYPORT = (30.4, -81.4)


def area(lat, lon):
    """Like the app's regions, with Georgia apart and the Gulf cut at the slope."""
    if lon > -81.6 and lat >= 29.42:
        return "NE" if lat <= 30.75 else "GA"
    if lon > -81.2 and lat >= 27.2:
        return "ECF"
    if lon > -80.6 and lat >= 25.25:
        return "SE"
    if lat < 25.4 and lon > -84:
        return "KEYS"
    if lat >= 28.2 and lon < -84.6:
        return "PAN"
    return "SW" if lon < -82.5 else None


def bottom(s):
    """Median depth and the steepest tenth of the slope (ft per nm) within about 2.5 nm of each set."""
    h = json.loads((ROOT / "data/depth.json").read_text())
    d = np.fromfile(ROOT / "data/depth.bin", "<u2").reshape(h["height"], h["width"]).astype(float)
    d[d == 0] = np.nan
    step = (h["north"] - h["south"]) / (h["height"] - 1)
    gy, gx = np.gradient(d)
    steep = np.hypot(gy / (step * 60), gx / (step * 60 * np.cos(np.radians(28))))
    r, c = ((h["north"] - s.lat) / step).round().astype(int), ((s.lon - h["west"]) / step).round().astype(int)
    near = [np.s_[max(0, a - 5):a + 6, max(0, b - 5):b + 6] for a, b in zip(r, c)]
    wet = [np.isfinite(d[w]).any() for w in near]
    s["depth"] = [np.nanmedian(d[w]) if ok else np.nan for w, ok in zip(near, wet)]
    s["steep"] = [np.nanpercentile(steep[w], 90) if ok and np.isfinite(steep[w]).any() else np.nan for w, ok in zip(near, wet)]
    return s.dropna(subset=["depth", "steep"])


def model(x, terms):
    x = x.copy()
    fit = smf.glm(f"sword~{terms}+C(year)+C(month)", data=x, offset=np.log(x.hooks), family=sm.families.NegativeBinomial(alpha=0.5)).fit(cov_type="HC1")
    ci = fit.conf_int()
    return {k: f"x{np.exp(fit.params[k]):.2f} ({np.exp(ci.loc[k, 0]):.2f}-{np.exp(ci.loc[k, 1]):.2f})" for k in fit.params.index}


def rate(x):
    return round(float(1000 * x.sword.sum() / x.hooks.sum()), 1)


def fronts(s, folder):
    """Surface temperature change within about 16 nm of each set, in quarters from weakest to strongest."""
    import netCDF4
    rows = {}
    for f in sorted(pathlib.Path(folder).glob("*.nc")):
        day = s[s.date.str[:10] == f.stem]
        if day.empty or f.stat().st_size < 200_000:
            continue
        t = np.ma.filled(netCDF4.Dataset(f)["analysed_sst"][0].astype(float), np.nan)
        for i, x in day.iterrows():
            r, c = round((x.lat - 23.5) / 0.05), round((x.lon + 88.5) / 0.05)
            w = t[max(0, r - 3):r + 4, max(0, c - 3):c + 4]
            if np.isfinite(w).any():
                rows[i] = np.nanmax(w) - np.nanmin(w)
    x = s.assign(change=pd.Series(rows)).dropna(subset=["change"])
    print("\nTemperature change, strongest quarter against weakest:", len(x), "sets")
    for name, y in (("NE+GA+ECF", x[x.area.isin(["NE", "GA", "ECF"])]), ("KEYS", x[x.area == "KEYS"]), ("Gulf slope", x[x.area.isin(["PAN", "SW"]) & x.depth.lt(4000)])):
        y = y.assign(q=pd.qcut(y.change, 4, labels=False), logd=np.log(y.depth))
        print(f"  {name:<10} {len(y):>5} sets  {model(y, 'C(q)+logd' + ('+C(area)' if y.area.nunique() > 1 else ''))['C(q)[T.3]']}")


def main():
    s = bottom(read_sets(sys.argv[1]))
    s["area"] = [area(a, b) for a, b in zip(s.lat, s.lon)]
    s = s[s.area.notna() & s.month.notna()]
    print("Swordfish per 1,000 hooks:", {a: rate(g) for a, g in s.groupby("area")})

    phase = ((pd.to_datetime(s.date.str[:10]) - pd.Timestamp("2000-01-06 18:14")).dt.total_seconds() / 86400 % 29.530588) / 29.530588
    s["moon"] = pd.cut((1 - np.cos(2 * np.pi * phase)) / 2, [-0.01, 0.25, 0.5, 0.75, 1.01], labels=False)
    s["steepness"] = pd.cut(s.steep, [-1, 20, 80, 1e6], labels=False)
    s["deep"] = pd.cut(s.depth, [0, 900, 1800, 2700, 4000, 1e6], labels=False)
    print("\nBrightest quarter of the moon against darkest, and steep bottom (over 80 ft per nm) against flat (under 20):")
    for a in (*ATLANTIC, "PAN", "SW"):
        x = s[(s.area == a) & (s.depth.lt(4000) if a in ("PAN", "SW") else True)]
        x = x[x.deep.map(x.deep.value_counts()).ge(25) & x.steepness.map(x.steepness.value_counts()).ge(25)]
        m = model(x, "C(moon)+C(deep)+C(steepness)")
        print(f"  {a:<5} {len(x):>5} sets  moon {m.get('C(moon)[T.3]')}  steep {m.get('C(steepness)[T.2]', 'too few flat sets')}")

    jax = s[s.lat.between(29.4, 31) & (s.lon > -81.6)]
    nm = np.hypot((jax.lat - MAYPORT[0]) * 60, (jax.lon - MAYPORT[1]) * 60 * np.cos(np.radians(30.4)))
    print("\nOff Jacksonville, by nautical miles from Mayport:", {str(k): (rate(g), len(g)) for k, g in jax.groupby(pd.cut(nm, [60, 70, 80, 90, 100, 130, 200]), observed=True)})
    if len(sys.argv) > 2:
        fronts(s, sys.argv[2])


if __name__ == "__main__":
    main()

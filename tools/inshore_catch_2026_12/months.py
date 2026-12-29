"""Months to change: only where NOAA's dockside interviews (2005-14, 2015-20, 2021-25) and FWC's nets (1996-2009, 2010-23) all put the month on
the same side of the app's value. Interviews alone follow how many people try; nets are set at random spots all year, so the two fail differently.
python3 -I months.py DATA OUT.json     DATA = project files inshore-catch-2026-12-28"""
import json, sys
import numpy as np, pandas as pd
D, OUT = sys.argv[1:3]
c = pd.read_csv(D + '/mrip/month_candidates.csv')
h = pd.read_csv(D + '/fim-reports/fim_hauls.csv.gz')
h = h[(h.gear == 160) & ~h.noset & h.lat.notna() & h.pos_flag.isna()].copy()
h['y'] = h.date.str[:4].astype(int); h['m'] = h.date.str[5:7].astype(int)
# bays with nets every month of the year, by app region
BAYS = {'JX': 'NE', 'IR': 'ECF', 'TQ': 'SE', 'TB': 'SW', 'CH': 'SW', 'CK': 'BIGBEND', 'AP': 'BIGBEND'}
h['reg'] = h.lab.map(BAYS)
k = pd.read_csv(D + '/fim-reports/fim_catch_target_species.csv.gz'); k = k[k.max_mm >= 250]
MIN_NETS = 60  # nets with the fish in each half
out = []
SURVEY = c.columns.get_loc('survey_2005-2025') + 1
# passed the rule, dropped by the independent check
WEAK = {('spotted_seatrout', 'NE', 5): 'nets before 2010 hardly below the best months',
        ('common_snook', 'ECF', 5): 'nets near the best months; snook season closes about then, so interviews follow who goes',
        ('sheepshead', 'BIGBEND', 3): 'nets caught more in March than in January and February; 38 interview catches',
        ('florida_pompano', 'ECF', 1): 'interviews the same as February; 20 nets with the fish'}
def scale(p, peak):
    s = p / 2 + np.roll(p, 1) / 4 + np.roll(p, -1) / 4
    return np.interp(s / np.sort(s)[-3:].mean(), [0, .25, .5, .7, 1], [.1, .4, .6, .76, 1]) * peak
for (sp, reg), g in c.groupby(['species', 'region']):
    q = h[h.reg == reg]; hit = q.Reference.isin(set(k[k.species == sp].Reference))
    peak = g.app_peak.iloc[0]; S = []
    for half in (q.y <= 2009, q.y >= 2010, q.y > 0):
        # each bay counts as itself: its months against its own yearly level
        p = hit[half].groupby([q.lab[half], q.m[half]]).mean().unstack().reindex(columns=range(1, 13)).fillna(0).mean().to_numpy()
        S.append((int(hit[half].sum()), scale(p, peak) if p.sum() else np.full(12, np.nan)))
    for r in g.itertuples():
        lo = r.way == 'app too high'; nets = [s[1][r.month - 1] for s in S]
        enough = min(S[0][0], S[1][0]) >= MIN_NETS
        same = enough and all((v < r.app - .05) if lo else (v > r.app + .05) for v in nets)
        # how far: the interviews decide, all parties or those after the fish, whichever is nearer today's value. Nets only confirm the side:
        # fish that leave the shallows in winter leave the nets too, not always the bay
        said = [r[SURVEY]] + ([] if pd.isna(r.aimed) else [r.aimed])
        v = round(max(max(said), .5) if lo else min(said + [nets[2]]), 2)
        keep = same and r.support == 'strong' and abs(v - r.app) > .099 and (sp, reg, r.month) not in WEAK
        out.append(dict(species=sp, region=reg, month=r.month, app=r.app, interviews=r[SURVEY], nets=[None if np.isnan(x) else round(float(x), 2) for x in nets], net_hauls_with_fish=[s[0] for s in S[:2]], support=r.support, new=v if keep else None))
json.dump(out, open(OUT, 'w'), indent=1)
for o in out: print(*o.values())

#!/usr/bin/env python3
"""Best months in the Keys for fish whose card had no months line, from NOAA dockside interviews 2015-2025 (needs the project files).

    python3 -I tools/keys_2026_12/best_months.py [FOLDER]      needs pandas; about 20 seconds

A line is used only when 2015-19 and 2020-25 agree, and still agree with the dock that saw the fish most left out.
"""
import sys

import pandas as pd

F = sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/angler-survey-2026-12-24"
ROWS = [("RED DRUM", [8, 9]), ("SPOTTED SEATROUT", [4]), ("SPOTTED SEATROUT", [4, 9]), ("COMMON SNOOK", [9, 10]), ("BONEFISH", [10]), ("LADYFISH", [9]), ("LADYFISH", [4, 9]), ("GREAT BARRACUDA", [8, 10]), ("PERMIT", [10]),
        ("BLUEFISH", [11, 12, 1, 2, 3]), ("CREVALLE JACK", [3, 4]), ("SPANISH MACKEREL", [12, 1, 2, 3])]
t = pd.read_csv(F + "/trips.csv.gz", low_memory=False, dtype={"ID_CODE": str})
c = pd.read_csv(F + "/catches.csv.gz", dtype={"ID_CODE": str})
q = t[(t.region == "KEYS") & (t.water == "inland")] if "--inland" in sys.argv else t[(t.region == "KEYS") & (t.water != "off")]
print(len(q), "boat and shore trips inside 10 miles")
for fish, months in ROWS:
    hit = q.ID_CODE.isin(set(c.ID_CODE[c.COMMON == fish]))
    inn, out = q.month.isin(months), []
    top = q.INTSITE[hit].value_counts().idxmax()
    for name, era in (("all", q.YEAR > 0), ("2015-19", q.YEAR < 2020), ("2020-25", q.YEAR >= 2020), ("without the top dock", q.INTSITE != top)):
        a, b = hit[inn & era], hit[~inn & era]
        out.append(f"{name} {100 * a.mean():.1f}% vs {100 * b.mean():.1f}% ({int(a.sum())}/{int(b.sum())})")
    print(fish, months, " | ".join(out))

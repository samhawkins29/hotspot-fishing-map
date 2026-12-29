#!/usr/bin/env python3
"""Best months in the open Gulf (state and federal water together) for fish whose card had no months line for the area.

NOAA dockside interviews 2015-2025, needs the project files. A line is only used when both halves (2015-19 and 2020-25) agree.
"""
import pandas as pd

F = "/mnt/project-files/angler-survey-2026-12-24/"
CHECKS = [("SW", "LITTLE TUNNY", [8, 9, 10, 11, 12]), ("SW", "TRIPLETAIL", [10, 11, 12]), ("SW", "GRAY TRIGGERFISH", [12, 1, 2, 3]), ("SW", "LANE SNAPPER", [2, 6, 7, 8, 9]),
          ("SW", "HOGFISH", [11, 12, 1, 2]), ("SW", "SPANISH MACKEREL", [9, 10, 11]), ("SW", "COBIA", [9, 10, 11, 12]), ("SW", "GREAT BARRACUDA", [5, 6, 7, 8, 9, 10]), ("SW", "VERMILION SNAPPER", [2, 3, 4, 6, 7]),
          ("BIGBEND", "TRIPLETAIL", [5, 6, 7, 8, 9, 10]), ("BIGBEND", "RED SNAPPER", [6, 7, 8]), ("BIGBEND", "GAG", [11, 12]), ("BIGBEND", "LANE SNAPPER", [6, 7]),
          ("BIGBEND", "GRAY TRIGGERFISH", [5, 6, 7]), ("BIGBEND", "SHEEPSHEAD", [11, 12, 1, 2, 3]), ("BIGBEND", "HOGFISH", [11, 12]), ("BIGBEND", "KING MACKEREL", [4, 5, 6, 7]), ("BIGBEND", "COBIA", [4, 5, 6, 7, 8, 9, 10])]
INLAND = [("BIGBEND", "SHEEPSHEAD", [11, 12, 1, 2]), ("BIGBEND", "GULF FLOUNDER", [4, 5, 9, 10, 11]), ("SW", "BLACK DRUM", [11, 12, 1, 2])]
t = pd.read_csv(F + "trips.csv.gz", low_memory=False, dtype={"ID_CODE": str})
c = pd.read_csv(F + "catches.csv.gz", dtype={"ID_CODE": str})
by = {s: set(g) for s, g in c.groupby("COMMON").ID_CODE}
t["y"] = t.ID_CODE.str[5:9].astype(int)
for waters, rows in ((["near", "off"], CHECKS), (["inland"], INLAND)):
    for reg, fish, months in rows:
        q = t[(t.region == reg) & t.water.isin(waters)]
        hit = q.ID_CODE.isin(by[fish])
        inn = q.month.isin(months)
        out = []
        for name, era in (("all", q.y > 0), ("2015-19", q.y < 2020), ("2020-25", q.y >= 2020)):
            a, b = hit[inn & era], hit[~inn & era]
            out.append(f"{name} {100 * a.mean():.1f}% vs {100 * b.mean():.1f}% ({int(a.sum())}/{int(b.sum())})")
        print(reg, fish, months, waters[0], " | ".join(out))

#!/usr/bin/env python3
"""python3 -I dev/season-reader-check.py : the season reader of the rules job (tools/fishrules_season.py), any day, leap years too."""
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools'))
from fishrules_season import last_set_day, status, status_ahead  # noqa: E402

D = dt.date.fromisoformat
SNOOK = ['Closed Season: December 1 – end of February, and May 1 – August 31']
GULF_SNAPPER = ['2026 Season:', 'Dec. 1 - 31 (Daily)', 'Jan. 1 - 4, 2027 (Daily)']
CASES = [  # season text as FWC writes it, day, answer
    *[(SNOOK, d, 'closed') for d in ('2026-12-31', '2027-01-01', '2027-02-28', '2027-12-01', '2028-01-01', '2028-02-29', '2029-02-28', '2027-05-01')],
    *[(SNOOK, d, 'open') for d in ('2027-03-01', '2028-03-01', '2029-03-01', '2027-04-30', '2027-09-01')],
    (['Closed Jan. 1 - June 30'], '2026-12-31', 'open'), (['Closed Jan. 1 - June 30'], '2027-01-01', 'closed'), (['Closed Jan. 1 - June 30'], '2027-07-01', 'open'),
    (['Closed season: February', 'Open season: March 1 – Jan. 31'], '2028-02-29', 'closed'), (['Closed season: February', 'Open season: March 1 – Jan. 31'], '2027-01-31', 'open'),
    (GULF_SNAPPER, '2027-01-04', 'open'), (GULF_SNAPPER, '2027-01-05', 'closed'),
    (['Closed until September 1, 2027'], '2027-08-31', 'closed'), (['Closed until September 1, 2027'], '2027-09-01', 'unknown'),
    (['Catch-and-Release only.'], '2027-06-01', 'closed'),
]
bad = 0
for text, day, want in CASES:
    got = status(text, D(day))[0]
    if got != want:
        bad += 1
        print(f'FAIL {day} {text}: {got}, should be {want}')

ahead = lambda text, day, until, yearly=False: status_ahead(lambda x: status(text, x)[0], D(day), D(until), last_set_day(text, D(day), yearly))
LISTS = [
    (ahead(SNOOK, '2026-12-24', '2027-12-31'), [('2027-03-01', 'open'), ('2027-05-01', 'closed'), ('2027-09-01', 'open'), ('2027-12-01', 'closed')]),
    (ahead(GULF_SNAPPER, '2026-12-24', '2027-12-31'), [('2027-01-05', 'unset')]),
    (ahead(['Open December 1 - 31'], '2026-12-24', '2027-12-31', True), [('2027-01-01', 'unset')]),
    (ahead(['Open September 1 - October 13, 2026'], '2026-09-20', '2027-12-31'), [('2026-10-14', 'unset')]),
    (ahead(['Open year-round'], '2026-12-24', '2027-12-31'), []),
]
for got, want in LISTS:
    if got != want:
        bad += 1
        print(f'FAIL {got}, should be {want}')
print(f'{bad} FAILED' if bad else f'{len(CASES) + len(LISTS)} season reader checks passed')
sys.exit(1 if bad else 0)

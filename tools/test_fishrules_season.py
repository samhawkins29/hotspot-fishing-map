# Checks the open/closed reader on real FWC/NOAA wording (today = 2026-12-19). Run: python3 -I tools/test_fishrules_season.py
import datetime as dt, sys; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fishrules_season import status, split_state_federal
D=dt.date(2026,12,19)
tests=[
 (['Open year-round'],'open'),
 (['Closed until September 1, 2027'],'closed'),
 (['Closed Jan. 1 - June 30'],'open'),
 (['Open May 1-Dec. 31'],'open'),
 (['Open May 1 - August 1'],'closed'),
 (['January–March and May–December. Closed April.'],'open'),
 (['Seasonal Closure: Closed annually from Oct. 15 through Nov. 30.'],'open'),
 (['Closed Season: December 1 – end of February, and May 1 – August 31'],'closed'),
 (['Closed Season: December 15 – January 31, and June 1 – August 31'],'closed'),
 (['Closed season: November 1 – December 31','Open season: Jan. 1 – Oct. 31'],'closed'),
 (['Closed season: February','Open season: March 1 – Jan. 31'],'open'),
 (['Open September 1 - October 13, 2026'],'closed'),
 (['Open March 1-May 31 And Aug. 1 - Dec. 31.'],'open'),
 (['Open May-June'],'closed'),
 (['Open year-round','Except for area closures at Madison Swanson and Steamboat lump, closed year-round, and the "The Edges" closed from Jan. 1 - April 30.'],'open'),
 (['2026 Season:','Summer Season: May 22 - July 31 (Daily)','Fall Season:','Sep. 1 - Oct. 4 (Daily)','Oct. 9 - 22 (Daily)','Oct. 23-25 (Fri., Sat., & Sun.)','Dec. 1 - 31 (Daily)','Jan. 1 - 4, 2027'],'open'),
 (['Open December 1 - 31'],'open'),
 (['Harvest Prohibited'],'closed'),
 (['Open March 1 – May 31'],'closed'),
 (['May 1 - June 6'],'closed'),
 (['January 1 - April 30'],'closed'),  # NOAA closure table text is a closure; caller must say so
]
bad=0
for l,exp in tests:
  st=status(l,D); ok=st[0]==exp; bad+=not ok
  print('OK ' if ok else 'BAD', exp, st, l[0][:60])
print('bad',bad)
print(status(['Closed Season: December 1 – end of February, and May 1 – August 31'],dt.date(2026,3,15)))
print(status(['Closed Jan. 1 - June 30'],dt.date(2027,2,1)))
print(status(['2026 Season:','Oct. 23-25 (Fri., Sat., & Sun.)','Dec. 1 - 31 (Daily)','Jan. 1 - 4, 2027'],dt.date(2027,1,3)))
print(status(['2026 Season:','Oct. 23-25 (Fri., Sat., & Sun.)','Dec. 1 - 31 (Daily)','Jan. 1 - 4, 2027'],dt.date(2027,1,9)))
print(split_state_federal(['State: Open year-round','Federal: Closed Jan. 1 - June 30']))
assert bad == 0, f'{bad} season tests failed'

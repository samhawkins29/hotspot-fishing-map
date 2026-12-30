#!/usr/bin/env python3
"""How often reef fish boats on the Space Coast and in the Southeast caught a lane snapper, by month and decade (NOAA dock interviews).

    python3 tools/east_coast_2026_12/lane_snapper.py       needs the project files and pandas

Only ocean trips by boat that caught at least one of 14 reef fish. Trips after or with a red snapper are left out: they swamp the summer.
"""
import pandas as pd
p='/mnt/project-files/area-match-2026-12-29/dock-interviews-2005-2025/'
t=pd.read_pickle(p+'trips.pkl');c=pd.read_pickle(p+'catch.pkl')
rs=set(c[c.COMMON=='RED SNAPPER'].ID_CODE)|set(t[t.PRIM1_COMMON.eq('RED SNAPPER')|t.PRIM2_COMMON.eq('RED SNAPPER')].ID_CODE)
reefn=['LANE SNAPPER','GRAY SNAPPER','MUTTON SNAPPER','VERMILION SNAPPER','GRAY TRIGGERFISH','BLACK SEA BASS','GREATER AMBERJACK','GAG','RED GROUPER','TOMTATE','ALMACO JACK','WHITE GRUNT','RED PORGY','SCAMP']
for reg in ('ECF','SE'):
  x=t[(t.region==reg)&(t.water!='inland')&t.MODE_FX.isin(['5','7'])]
  j=x.merge(c[c.COMMON.isin(reefn)],on='ID_CODE')
  j=j[~j.ID_CODE.isin(rs)]
  al=j.drop_duplicates('ID_CODE')
  for lab,q in(('05-14',lambda d:d[d.year<2015]),('15-25',lambda d:d[d.year>=2015]),('odd',lambda d:d[d.year%2==1]),('even',lambda d:d[d.year%2==0])):
    a=q(al).groupby('month').size();h=q(j[j.COMMON=='LANE SNAPPER'].drop_duplicates('ID_CODE')).groupby('month').size()
    print(reg,lab,len(q(al)),'overall %.3f'%(h.sum()/a.sum()),[round(h.get(m,0)/a.get(m,1),2) for m in range(1,13)])
  print({n:round(j[j.COMMON==n].ID_CODE.nunique()/len(al),3) for n in reefn})
  top=j[j.COMMON=='LANE SNAPPER'].drop_duplicates('ID_CODE').INTSITE.value_counts();print('busiest docks',top.head(5).to_dict(),top.sum())

"""Every NOAA longline set and SEAMAP trawl west of 88.4 W with the app's fish it caught, as one list for spot_test.mjs.
python3 sets.py MISC_DIR OUT_DIR   (the same downloads as tools/gulf_universities_2026_12/depths.py)"""
import json,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parent.parent.parent
src=(ROOT/'tools/gulf_universities_2026_12/depths.py').read_text()
src=src[:src.index('out=[]\nfor name')]
MISC,OUT=sys.argv[1:3];sys.argv=['x',MISC,str(ROOT),OUT];exec(src)
O=[]
for name,(s,p) in(('longline',ll()),('trawl',gf())):
    k=s.lon.between(-97.6,-88.4)&s.lat.between(25.9,30.6)&(s.ft>0)&(s.ft<1300)&s.year.notna();s,p=s[k],p[k];S=st(s.lon,s.lat)
    for i in range(len(s)):
        r=p.iloc[i];O.append(dict(v=name,lon=round(float(s.lon.iloc[i]),4),lat=round(float(s.lat.iloc[i]),4),ft=round(float(s.ft.iloc[i])),m=int(s.month.iloc[i]) if s.month.iloc[i]==s.month.iloc[i] else 7,y=int(s.year.iloc[i]),st=str(S[i]),f=[c for c in p.columns if r[c] and c in SP]))
json.dump(O,open(OUT+'/sets.json','w'));print(len(O))

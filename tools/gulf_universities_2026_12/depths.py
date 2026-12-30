"""Do the app's depth bands fit catches off AL, MS, LA and TX, and does a band picked on half the years do better on the other half?
python3 depths.py MISC_DIR REPO OUT   NOAA bottom longline 1995-2013 (NCEI 0147683), SEAMAP groundfish trawl 1987-2010 (NCEI 0150631). West of 87.52 W.
Rank value: 0.5 = coin flip. Clusters: 0.25 degree squares. Score = the app's depth shape only (0 at the ends, 1 across the best band)."""
import sys,json,re,numpy as np,pandas as pd,warnings;warnings.simplefilter('ignore')
from scipy.stats import rankdata
M,R,O=sys.argv[1:4];RU=json.load(open(R+'/data/hotspot-rules.json'));SP={s['id']:s for s in RU['species']}
SCI={s['scientific_name'].upper():i for i,s in SP.items()};SCI.update({'EPINEPHELUS NIVEATUS':'snowy_grouper','EPINEPHELUS FLAVOLIMBATUS':'yellowedge_grouper','ARIUS FELIS':'hardhead_catfish','EPINEPHELUS DRUMMONDHAYI':'x','CENTROPRISTIS STRIATUS':'black_sea_bass','GALEOCERDO CUVIERI':'tiger_shark'})
def st(lo,la):return np.where(lo>-88.4,'AL',np.where((lo>-89.6)&(la>29.9),'MS',np.where(lo>-93.84,'LA','TX')))
def ll():
    s=pd.read_csv(M+'/ll_station.csv',encoding='latin-1',on_bad_lines='skip');c=pd.read_csv(M+'/ll_catch.csv',encoding='latin-1')
    for k in('STARTLAT','STARTLON','STARTDEPTH','ENDDEPTH'):s[k]=pd.to_numeric(s[k],errors='coerce')
    t=pd.to_datetime(s.START_TIME,format='%d%b%y:%H:%M',errors='coerce');s=pd.DataFrame(dict(k=s.STATIONKEY,lat=s.STARTLAT,lon=s.STARTLON,ft=(s.STARTDEPTH+s.ENDDEPTH.where(s.ENDDEPTH>0,s.STARTDEPTH))/2*3.28084,year=t.dt.year,month=t.dt.month)).drop_duplicates('k').set_index('k')
    c['f']=c.TAXON.str.strip().str.upper().map(SCI);p=pd.crosstab(c[c.f.notna()].STATIONKEY,c[c.f.notna()].f)>0;return s,p.reindex(s.index,fill_value=False)
def gf():
    d=pd.read_csv(M+'/gf.csv',low_memory=False,dtype={'depth':str});s=pd.DataFrame(dict(lat=pd.to_numeric(d.lat,errors='coerce'),lon=pd.to_numeric(d.lon,errors='coerce'),d0=(pd.to_numeric(d.depth.str[:2],errors='coerce')+pd.to_numeric(d.depth.str[2:],errors='coerce'))/2*6,year=pd.to_numeric(d.year,errors='coerce'),month=pd.to_numeric(d.date_gmt.str[:2],errors='coerce'),tod=d.TOD));s['ft']=s.d0
    P={}
    for c in d.columns:
        if c.startswith('N_'):
            i=SCI.get(c[2:].replace('_',' '))
            if i:P[i]=(pd.to_numeric(d[c],errors='coerce').fillna(0)>0)|P.get(i,False)
    return s,pd.DataFrame(P)
def tz(v,b):return np.interp(v,[b[0],max(b[1],b[0]+.01),max(b[2],b[1]+.02),max(b[3],b[2]+.03)],[0,1,1,0])
def auc(s,h):
    n=h.sum();m=len(h)-n;return np.nan if n<1 or m<1 else (rankdata(s)[h].sum()-n*(n+1)/2)/(n*m)
BIN=np.array([0,20,40,60,80,100,125,150,200,250,300,400,500,600,800,1000,1300])
def fit(ft,h):
    """best band = bins with half or more of the peak rate next to the peak; ends = where it falls under a tenth. Bins need 12 sets."""
    b=np.digitize(ft,BIN)-1;n=np.bincount(b,minlength=len(BIN));k=np.bincount(b,h,minlength=len(BIN));r=np.where(n>=12,k/np.maximum(n,1),np.nan);pk=np.nanargmax(r);ok=lambda i,q:0<=i<len(BIN)-1 and (np.isnan(r[i]) or r[i]>=q*r[pk])
    def ext(q):
        a=z=pk
        while ok(a-1,q) and not np.isnan(r[a-1]):a-=1
        while ok(z+1,q) and not np.isnan(r[z+1]):z+=1
        return a,z
    a,z=ext(.5);A,Z=ext(.1);return [int(BIN[max(A-0,0)]*.9),int(BIN[a]),int(BIN[z+1]),int(BIN[min(Z+1,len(BIN)-1)]*1.1)]
out=[]
for name,(s,p) in(('longline',ll()),('trawl',gf())):
    k=s.lon.between(-97.6,-87.52)&s.lat.between(25.9,30.6)&(s.ft>0)&(s.ft<1300)&s.year.notna();s,p=s[k],p[k];s['st']=st(s.lon,s.lat);print(name,len(s),s.st.value_counts().to_dict(),'months',s.month.value_counts().sort_index().to_dict(),'ft',s.ft.quantile([0,.1,.5,.9,1]).round().tolist())
    cl=pd.factorize((s.lat*4).round().astype(int).astype(str)+','+(s.lon*4).round().astype(int).astype(str))[0]
    for f in p:
        if f not in SP:continue
        h=p[f].values;
        if h.sum()<25:continue
        D=SP[f]['depth_ft'];D=[D[x] for x in('min','opt_min','opt_max','max')];B=(SP[f].get('depth_ft_by_region') or {}).get('PAN');B=[B[x] for x in('min','opt_min','opt_max','max')] if B else D
        ft=s.ft.values;odd=(s.year.values%2==1);res={}
        q=np.zeros(len(s))
        for tr in(odd,~odd):q[~tr]=tz(ft[~tr],fit(ft[tr],h[tr])) if h[tr].sum()>=8 else np.nan
        rng=np.random.default_rng(1);G=pd.Series(range(len(cl))).groupby(cl).apply(np.array).tolist();now=tz(ft,B);bb=[]
        for _ in range(150):
            i=np.concatenate([G[j] for j in rng.integers(0,len(G),len(G))]);bb.append((auc(now[i],h[i]),auc(q[i],h[i])))
        bb=np.array(bb);ci=lambda x:[round(float(z),2) for z in np.nanpercentile(x,[2.5,97.5])]
        b=np.digitize(ft,BIN)-1;tab={int(BIN[i]):[round(100*h[b==i].mean(),1),int((b==i).sum())] for i in range(len(BIN)-1) if (b==i).sum()>=12}
        o=dict(survey=name,fish=f,n=int(h.sum()),sets=len(s),app_band=B,app=round(auc(now,h),2),app_ci=ci(bb[:,0]),fit_all=fit(ft,h),held=round(auc(q,h),2),held_ci=ci(bb[:,1]),gain=ci(bb[:,1]-bb[:,0]),hidden=round(100*float((now[h]==0).mean())),table=tab,by_state={x:[int(h[s.st==x].sum()),int((s.st==x).sum())] for x in('AL','MS','LA','TX')})
        out.append(o);print(f"{name[:4]} {f[:20]:20} n{o['n']:5} app {B} {o['app']:.2f} {o['app_ci']} hid {o['hidden']}% | fit {o['fit_all']} held {o['held']:.2f} {o['held_ci']} gain {o['gain']} {o['by_state']}")
json.dump(out,open(O+'/depths.json','w'))

s,p=ll();k=s.lon.between(-97.6,-87.52)&s.lat.between(25.9,30.6)&(s.ft>0)&(s.ft<1300);s,p=s[k],p[k];h=p.red_snapper.values
for b in([40,60,200,450],[40,60,300,450],[40,60,400,600],[40,100,300,500],[60,130,350,550]):
    print('red snapper',b,'all',round(auc(tz(s.ft.values,b),h),2),{x:round(auc(tz(s.ft.values[q],b),h[q]),2) for x in('AL','LA','TX') for q in[(st(s.lon,s.lat)==x)]})
print({k:v for k,v in [(o['fish'],o['table']) for o in out if o['survey']=='longline' and o['fish'] in('red_snapper','spinner_shark','tiger_shark','yellowedge_grouper','bull_shark')]})

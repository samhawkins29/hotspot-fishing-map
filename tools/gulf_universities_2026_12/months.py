"""Months per fish for AL, MS, LA from NOAA dock interviews: picked on the early years, tried on later ones. python3 months.py DIR REPO
AL, MS: picked 2000-2012, tried 2013-2025. LA: picked 2000-2006, tried 2007-2013 (Louisiana left NOAA's survey after 2013).
Counted by boat party inside the same kind of boat and water. Clusters are whole year-months. Rule: docs/FISH-GUIDE.md."""
import sys,json,numpy as np,pandas as pd,warnings;warnings.simplefilter('ignore')
from multiprocessing import Pool
D,R=sys.argv[1:3];RU=json.load(open(R+'/data/hotspot-rules.json'));SP={s['id']:s for s in RU['species']}
NM={"dolphinfish":"DOLPHIN","golden_tilefish":"TILEFISH","horse_eye_jack":"HORSE-EYE JACK","tarpon":"ATLANTIC TARPON"}
ID={NM.get(i,i.replace('_',' ').upper()):i for i in SP}
CLOSED={"red_snapper","gag","black_grouper","red_grouper","scamp","yellowfin_grouper","goliath_grouper","greater_amberjack","gray_triggerfish","common_snook","southern_flounder","gulf_flounder","snowy_grouper","yellowedge_grouper","hogfish"}
t=pd.read_pickle(D+'/trips.pkl');t=t[~t.imputed&t.month.between(1,12)&t.AREA_X.isin(['1','2','5'])&t.MODE_FX.isin(['3','5','7'])];t=t[~((t.year==2010)&t.month.between(5,11))]
CN={'RED SNAPPER','GAG','RED GROUPER','SCAMP','GREATER AMBERJACK','AMBERJACK GENUS','GRAY TRIGGERFISH','TRIGGERFISH FAMILY','SNAPPER FAMILY'}
t['tc']=t.PRIM1_COMMON.isin(CN)|t.PRIM2_COMMON.isin(CN)
c=pd.read_pickle(D+'/catches.pkl').merge(t[['ID_CODE','party']],on='ID_CODE');c['fish']=c.COMMON.map(ID)
p=t.drop_duplicates('party').set_index('party')[['state','MODE_FX','AREA_X','year','month','day','PSU_ID']];p['tc']=t.groupby('party').tc.max()
p['g']=p.MODE_FX+p.AREA_X;p['ym']=p.year*100+p.month
H=(pd.crosstab(c[c.fish.notna()].party,c[c.fish.notna()].fish)>0).reindex(p.index,fill_value=False)
def rule(r,best=1.):
    r=np.nan_to_num(r);r=np.clip(r/max(np.sort(r)[-3:].mean(),1e-9),0,1);return np.interp(r,[0,.25,.5,.7,1],[0,.4,.6,.75,1])*best
def grp(p,h):
    q=h.groupby(p.g).sum();return list(q[q>=.15*q.sum()].index)
def std(p,h):
    a=np.zeros(12);w=np.zeros(12);k0=p.g.isin(grp(p,h))
    for g in grp(p,h):
        k=(p.g==g).values;x=pd.DataFrame({'m':p.month.values[k],'h':h.values[k]}).groupby('m').h.agg(['mean','size']).reindex(range(1,13));ok=(x['size']>=8).values;W=k.sum();mu=h.values[k].mean()
        a[ok]+=W*x['mean'].values[ok];w[ok]+=W*mu
    return np.where(w>0,a/np.where(w>0,w,1),np.nan)
def test(p,h,V,B=300):
    """rank value for each month list in V, and gain of the first over the others; redraws year-months"""
    G=grp(p,h);k=p.g.isin(G).values;m=p.month.values[k].astype(int)-1;g=pd.factorize(p.g[k])[0];H_=h.values[k].astype(float);c=pd.factorize(p.ym[k])[0];n=c.max()+1;ng=g.max()+1
    # counts per cluster, group, month
    P=np.zeros((n,ng,12));Q=np.zeros((n,ng,12));np.add.at(P,(c,g,m),H_);np.add.at(Q,(c,g,m),1-H_)
    L=[(v[None,:]<v[:,None])+.5*(v[None,:]==v[:,None]) for v in V]     # [hit month, miss month]
    def val(w):
        p_=np.tensordot(w,P,1);q_=np.tensordot(w,Q,1);T=p_.sum(1)+q_.sum(1)+1e-9;den=(p_.sum(1)*q_.sum(1)/T).sum()
        return [((np.einsum('gi,ij,gj->g',p_,l.astype(float),q_)/T).sum()/den) if den>0 else np.nan for l in L]
    a=val(np.ones(n));r=np.random.default_rng(1);b=np.array([val(np.bincount(r.integers(0,n,n),minlength=n).astype(float)) for _ in range(B)])
    ci=lambda x:[round(float(z),3) for z in np.nanpercentile(x,[2.5,97.5])]
    return dict(n=int(H_.sum()),parties=len(H_),days=int(p.day[k][h.values[k]].nunique()),val=[round(float(x),3) for x in a],ci=[ci(b[:,i]) for i in range(len(V))],gain=[[round(float(a[0]-a[i]),3),*ci(b[:,0]-b[:,i])] for i in range(1,len(V))])
SPLIT={'AL':(2012,2000),'MS':(2012,2000),'LA':(2006,2000)}
def one(a):
    s,f=a;k=(p.state==s).values;q=p[k];h=H[f][k];cut=SPLIT[s][0];o=dict(state=s,fish=f,closed=f in CLOSED,n=int(h.sum()))
    rec=q.year>=(2015 if s!='LA' else 2008);x=pd.DataFrame({'g':q.g,'h':h})[rec].groupby('g').h.agg(['mean','size','sum']);x=x[x['size']>=100];o['share']={g:[round(100*float(r['mean']),2),int(r['size'])] for g,r in x.iterrows() if r['sum']>0}
    o['raw']=[[int(h[q.month==m].sum()),int((q.month==m).sum())] for m in range(1,13)]
    if h.sum()<30:return o
    all_=std(q,h);o['rate']=[None if np.isnan(z) else round(float(z),2) for z in all_];o['months']=[round(float(z),2) for z in rule(all_)]
    e,l=q.year<=cut,q.year>cut
    if h[e].sum()>=20 and h[l].sum()>=20:
        pan=np.array(SP[f]['season'].get('PAN') or [0]*12,float);v=rule(std(q[e],h[e]));o['early']=[round(float(z),2) for z in v]
        o['test']=test(q[l],h[l],[v,pan]);o['pan']=pan.tolist()
        nt=~q.tc
        if h[l&nt].sum()>=20:o['test_no_snapper_trips']=test(q[l&nt],h[l&nt],[v,pan])
        r,_=(np.argsort(np.argsort(np.nan_to_num(std(q[e],h[e])))),0);b=np.argsort(np.argsort(np.nan_to_num(std(q[l],h[l]))));o['early_late_corr']=round(float(np.corrcoef(r,b)[0,1]),2)
    return o
if __name__=='__main__':
    J=[(s,f) for s in SPLIT for f in H if H[f][(p.state==s).values].sum()>0]
    with Pool(4) as pool:O=pool.map(one,J,chunksize=2)
    json.dump(O,open(D+'/months.json','w'));print('Texas interviews:',int((t.state=='TX').sum()))
    for o in O:
        if 'test' in o:
            T=o['test'];n=o.get('test_no_snapper_trips',{});print(f"{o['state']} {o['fish'][:20]:20}{'C' if o['closed'] else ' '} n{o['n']:5} late {T['n']:5} days{T['days']:4} new {T['val'][0]:.2f} {T['ci'][0]} pan {T['val'][1]:.2f} {T['ci'][1]} gain {T['gain'][0]} noRS {n.get('val')} r{o['early_late_corr']}")

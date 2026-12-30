"""NOAA dock interviews (MRIP public files) for AL, MS, LA, TX -> trips.pkl, catches.pkl.  python3 pack.py FOLDER_WITH_UNZIPPED_ps_FILES OUTDIR
Guessed (imputed) interviews are flagged by year in ID_CODE or IMP_REC. Party = PRT_CODE, else the interview itself."""
import sys,glob,os,pandas as pd,numpy as np
from multiprocessing import Pool
D,O=sys.argv[1:3];ST={1:'AL',28:'MS',22:'LA',48:'TX'}
T={'ID_CODE','PSU_ID','YEAR','ST','CNTY','INTSITE','MODE_FX','AREA_X','MONTH','PRT_CODE','LEADER','PRIM1_COMMON','PRIM2_COMMON','IMP_REC'}
C={'ID_CODE','ST','COMMON','CLAIM_UNADJ','HARVEST_UNADJ','RELEASE_UNADJ','CLAIM','HARVEST','RELEASE'}
def rd(a):
    f,cols=a;d=pd.read_csv(f,dtype=str,encoding='latin-1',usecols=lambda c:c.upper() in cols);d.columns=[c.upper() for c in d.columns]
    if 'ST' not in d:return None
    return d[pd.to_numeric(d.ST,errors='coerce').isin(ST)]
if __name__=='__main__':
    F=lambda k:sorted(glob.glob(f'{D}/*/**/{k}_*.csv',recursive=True))
    with Pool(4) as p:t=pd.concat(p.map(rd,[(f,T) for f in F('trip')]),ignore_index=True);c=pd.concat(p.map(rd,[(f,C) for f in F('catch')]),ignore_index=True)
    t['state']=pd.to_numeric(t.ST).map(ST);t['year']=pd.to_numeric(t.YEAR).astype(int);t['month']=pd.to_numeric(t.MONTH,errors='coerce')
    t['mid']=pd.to_numeric(t.ID_CODE.str[9:11],errors='coerce');t['month']=t.month.fillna(t.mid)
    t['imputed']=(t.ID_CODE.str[5:9]!=t.year.astype(str))|(pd.to_numeric(t.get('IMP_REC'),errors='coerce')==1);t['day']=t.ID_CODE.str[5:13]
    t['party']=np.where(t.PRT_CODE.fillna('').str.strip().ne(''),t.PRT_CODE,t.ID_CODE);t=t.drop_duplicates('ID_CODE')
    c=c[c.ID_CODE.isin(set(t.ID_CODE))].copy()
    for k in('CLAIM','HARVEST','RELEASE'):c[k]=pd.to_numeric(c.get(k+'_UNADJ'),errors='coerce').fillna(pd.to_numeric(c.get(k),errors='coerce')).fillna(0)
    c=c[(c.CLAIM+c.HARVEST+c.RELEASE)>0][['ID_CODE','COMMON','CLAIM','HARVEST','RELEASE']]
    t.to_pickle(O+'/trips.pkl');c.to_pickle(O+'/catches.pkl')
    q=t[~t.imputed];print(len(t),len(q),len(c));print(pd.crosstab(q.year,q.state));print(pd.crosstab([q.state,q.MODE_FX],q.AREA_X.fillna('-')))

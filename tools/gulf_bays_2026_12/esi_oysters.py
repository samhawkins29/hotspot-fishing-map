# Oysters out of NOAA's Environmental Sensitivity Index geodatabases, with who mapped each and when. Needs pyogrio, shapely
import sys,pyogrio,glob,warnings,json,collections,numpy as np,shapely;warnings.filterwarnings('ignore')
S=sys.argv[1]+'/esi/'
J=[('AL','Alabama_2007_GDB','invert_polygon','Eastern oyster'),('MS','Miss_2010_GDB','invert_polygon','Eastern oyster'),('LA','Louisiana_2014_GDB','INVERT','Eastern oyster'),('LAB','Louisiana_2014_GDB','BENTHIC_LAYER',None),('TX','TX_UpperCoast_2013_GDB','invert_polygon','Eastern oyster'),('TXB','TX_UpperCoast_2013_GDB','benthic_polygon',None)]
def tab(g,t):
    m,_,_,d=pyogrio.raw.read(g,layer=t); return {k.upper():v for k,v in zip(m['fields'],d)}
for st,z,l,want in J:
    g=[x for x in glob.glob(S+z+'/**/*.gdb',recursive=True)][0]
    T={n.lower():n for n,t in pyogrio.list_layers(g)}
    b=tab(g,T['biofile']); s=tab(g,T['sources'])
    src={int(a):(str(o)[:60],str(d),str(t)[:110],str(p)) for a,o,d,t,p in zip(s['SOURCE_ID'],s['ORIGINATOR'],s['DATE_PUB'],s['TITLE'],s['TIME_PERIOD'])}
    by=collections.defaultdict(list)
    for i,n in enumerate(b['NAME']):
        if want is None or n==want: by[str(b['RARNUM'][i])].append((n,b['CONC'][i],int(b['G_SOURCE'][i]),b.get('MAPPING_QUALIFIER',[None]*len(b['NAME']))[i]))
    m,_,geo,d=pyogrio.raw.read(g,layer=l); c={k.upper():v for k,v in zip(m['fields'],d)}
    G=shapely.from_wkb(geo); feats=[];stat=collections.Counter();ar=collections.Counter()
    for i,r in enumerate(c['RARNUM']):
        for n,co,gs,mq in by.get(str(r),[]):
            k=(str(r),n,co,mq,gs);stat[k]+=1;ar[k]+=shapely.area(G[i])*111.3*111.3*.87*247
            feats.append(dict(type='Feature',geometry=G[i].__geo_interface__,properties=dict(st=st,name=n,conc=co,src=gs,rar=str(r))))
    json.dump(dict(type='FeatureCollection',features=feats),open(f'{S}{st}_inv.geojson','w'))
    print('##',st,m['crs'])
    for k,v in sorted(stat.items(),key=lambda x:-ar[x[0]])[:16]: print(k,v,f'{ar[k]:.0f} ac')
    for q in {k[4] for k in stat}: print('   src',q,src.get(q))

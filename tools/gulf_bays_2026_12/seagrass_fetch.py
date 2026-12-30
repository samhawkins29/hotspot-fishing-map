# NOAA Office for Coastal Management, Seagrasses (MarineCadastre), one file per state
RAW=__import__('sys').argv[1]
import json,urllib.request,urllib.parse,concurrent.futures as cf
S="https://coast.noaa.gov/arcgis/rest/services/MarineCadastre/Seagrasses/MapServer/0/query"
def q(**k):
    k.setdefault('f','json')
    for t in range(5):
        try:
            d=json.loads(urllib.request.urlopen(S,data=urllib.parse.urlencode(k).encode(),timeout=90).read())
            if 'error' not in d: return d
        except Exception as e: err=e
    raise SystemExit(str(k)[:200])
for st in('AL','MS','LA','TX'):
    ids=sorted(q(where=f"stateUSPS='{st}'",returnIdsOnly='true')['objectIds'])
    ch=[ids[i:i+400] for i in range(0,len(ids),400)]
    g=lambda c:q(objectIds=','.join(map(str,c)),outFields='stateUSPS,cover,bioticSubclass,bioticGroup,species1,species2,sourceDate,acres',outSR=4326,f='geojson',geometryPrecision=6,maxAllowableOffset=0.00005)['features']
    with cf.ThreadPoolExecutor(5) as p: F=[f for x in p.map(g,ch) for f in x]
    json.dump(dict(type='FeatureCollection',features=F),open(f'{RAW}/noaa/sav_{st}.geojson','w'));print(st,len(ids),len(F),sum(1 for f in F if not f['geometry']),flush=True)

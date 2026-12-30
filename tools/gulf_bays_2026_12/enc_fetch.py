# NOAA ENC Direct layer, Alabama to Texas -> GeoJSON (layer ids: tools/inshore_fetch/enc_jobs.txt).
import json,sys,urllib.request,urllib.parse,os,time
# usage: fetch.py service layer outfile simplify(0/1) [maxoffset]
svc,layer,out,simp=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4]=='1'
off=sys.argv[5] if len(sys.argv)>5 else '0.00002'
B=f"https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/{svc}/MapServer/{layer}/query"
KEEP={'OBJL','DRVAL1','DRVAL2','QUASOU','VALDCO','OBJNAM','NOBJNM','CATSLC','CATBRG','CATMOR','CATPLE','CATPYL','CATCOA','CATFIF',
      'VERCLR','VERCCL','VERCOP','HORCLR','WATLEV','CONDTN','NATCON','TRAFIC','ORIENT','HEIGHT','SORDAT','DSNM','SCAMIN','INFORM','BOYSHP','TECSOU','CATCOV'}
def q(p,tries=6):
    for t in range(tries):
        try:
            data=urllib.parse.urlencode(p).encode()
            with urllib.request.urlopen(urllib.request.Request(B,data=data),timeout=300) as r: d=json.load(r)
            if 'error' in d: raise RuntimeError(d['error'])
            return d
        except Exception as e:
            print('retry',t,e,file=sys.stderr); time.sleep(5*(t+1))
    raise SystemExit('FAILED '+svc+' '+layer)
ids=q(dict(geometry='-98.0,25.8,-87.2,31.2',geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects',where='1=1',returnIdsOnly='true',f='json'))
oidf=ids.get('objectIdFieldName'); idl=sorted(ids.get('objectIds') or [])
feats=[];bytes_=0
for i in range(0,len(idl),500):
    p=dict(objectIds=','.join(map(str,idl[i:i+500])),outFields='*',outSR=4326,f='geojson',geometryPrecision=6)
    if simp: p['maxAllowableOffset']=off
    d=q(p)
    for f in d['features']:
        f['properties']={k:v for k,v in (f.get('properties') or {}).items() if k in KEEP and v not in (None,'')}
        f.pop('id',None)
    feats+=d['features']
json.dump({'type':'FeatureCollection','features':feats},open(out,'w'),separators=(',',':'))
print(svc,layer,oidf,len(idl),len(feats),os.path.getsize(out),flush=True)

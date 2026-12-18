# Page through an FWC ArcGIS layer into one GeoJSON FeatureCollection.
# usage: fwc_fetch.py LAYER_URL OUT.geojson FIELDS [WHERE]
import json, subprocess, sys, time, urllib.parse
url, out, fields, extra_where = sys.argv[1], sys.argv[2], sys.argv[3], (sys.argv[4] if len(sys.argv)>4 else "1=1")
def get(params, tries=5):
    q = urllib.parse.urlencode(params)
    for i in range(tries):
        r = subprocess.run(["curl","-s","-m","300","--fail","-X","POST",url+"/query","--data",q],capture_output=True)
        if r.returncode==0:
            try:
                d=json.loads(r.stdout)
                if 'error' not in d: return d
                print('err',d['error'],file=sys.stderr)
            except Exception as e: print('parse',e,file=sys.stderr)
        time.sleep(3*(i+1))
    raise SystemExit("failed "+q)
ids = get({"where":extra_where,"returnIdsOnly":"true","f":"json"})["objectIds"]; ids.sort()
print(len(ids),"ids",file=sys.stderr)
feats=[]; nullg=[]
B=1000
for i in range(0,len(ids),B):
    batch=ids[i:i+B]
    d=get({"objectIds":",".join(map(str,batch)),"outFields":fields,"outSR":"4326","f":"geojson",
           "maxAllowableOffset":"0.0002","geometryPrecision":"5","returnGeometry":"true"})
    for f in d["features"]:
        if not f.get("geometry"): nullg.append(f.get("id") or f["properties"].get("OBJECTID"))
        else: feats.append(f)
    print(i+len(batch),len(feats),len(nullg),file=sys.stderr)
# refetch generalized-away small polygons without generalization
for i in range(0,len(nullg),200):
    batch=nullg[i:i+200]
    d=get({"objectIds":",".join(map(str,batch)),"outFields":fields,"outSR":"4326","f":"geojson","geometryPrecision":"6"})
    feats+= [f for f in d["features"] if f.get("geometry")]
print("null refetched",len(nullg),"final",len(feats),file=sys.stderr)
json.dump({"type":"FeatureCollection","features":feats},open(out,"w"),separators=(",",":"))

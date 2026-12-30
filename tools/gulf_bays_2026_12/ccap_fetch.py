# C-CAP 2021 regional land cover, 0.0005 degree pixels (4x4 per app cell), nearest neighbour
import urllib.request,urllib.parse,json,concurrent.futures as cf,os,sys
RAW=sys.argv[1]
U="https://coast.noaa.gov/arcgis/rest/services/Landcover/CCAP_Regional_Landcover/ImageServer/exportImage"
def one(a):
    w,n=a; o=f'{RAW}/ccap/c_{w}_{n}.tif'
    if os.path.exists(o): return
    p=dict(bbox=f'{w},{n-1},{w+1},{n}',bboxSR=4326,imageSR=4326,size='2000,2000',format='tiff',pixelType='U8',interpolation='RSP_NearestNeighbor',mosaicRule=json.dumps(dict(mosaicMethod='esriMosaicLockRaster',lockRasterIds=[83])),renderingRule=json.dumps(dict(rasterFunction='None')),f='image')
    for t in range(4):
        try:
            b=urllib.request.urlopen(U+'?'+urllib.parse.urlencode(p),timeout=90).read()
            if b[:2] in(b'II',b'MM'): open(o,'wb').write(b); return o
            e=b[:200]
        except Exception as x: e=x
    return f'FAIL {a} {e}'
C=[(-98.5+i,n) for i in range(12) for n in(31.5,30.5,29.5,28.5,27.5,26.5) if not(n<=28.5 and i>=5) and not(n<=29.5 and i>=10) and not (n==31.5 and i<3)]
with cf.ThreadPoolExecutor(5) as p: r=list(p.map(one,C)); print(len(r),[x for x in r if x and 'FAIL' in str(x)][:3])

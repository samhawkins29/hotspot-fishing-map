"""Download NOAA ENC Direct vector layers for the modern chart preview.

usage: python3 -I tools/chart/fetch_enc.py OUT_DIR [west,south,east,north]

Source: NOAA Office of Coast Survey ENC Direct to GIS (public, no key),
https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/enc_{general,coastal,approach,harbour}/MapServer
Writes one GeoJSON per band and chart object class: OUT_DIR/<band>_<cls>.geojson.
Geometry is NOT simplified (geometryPrecision=7, about 1 cm), so the lines are the ENC's own lines,
the same data NOAA's chart display draws from. Every feature keeps its S-57 attributes (minus GIS
bookkeeping fields) plus `band` (2 general .. 5 harbour).
"""
import concurrent.futures as cf
import json, os, sys, time, urllib.parse, urllib.request

BASE = 'https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect'
BANDS = {'general': 2, 'coastal': 3, 'approach': 4, 'harbour': 5}

# ENC Direct layer name (after the "Band." prefix) -> our class name (S-57 acronym, lower case, plus geometry when needed)
CLASSES = {
    'Depth_Area': 'depare', 'Dredged_Area': 'drgare', 'Land_Area': 'lndare', 'Unsurveyed_Area': 'unsare',
    'River_area': 'rivers', 'Lake_area': 'lakare', 'Built_Up_Area': 'buaare', 'Build_Up_Area': 'buaare',
    'Depth_Contour_line': 'depcnt', 'Coastline_line': 'coalne', 'Sounding_point': 'soundg',
    'Shoreline_Construction_line': 'slcons_l', 'Shoreline_Construction_area': 'slcons_a',
    'Bridge_line': 'bridge_l', 'Bridge_area': 'bridge_a',
    'Pylon_Bridge_Support_point': 'pylons_p', 'Pylon_Bridge_Support_area': 'pylons_a',
    'Cable_Overhead_line': 'cblohd', 'Pipeline_Overhead_line': 'pipohd',
    # dangers
    'Wreck_point': 'wrecks_p', 'Wreck_area': 'wrecks_a', 'Obstruction_point': 'obstrn_p', 'Obstruction_line': 'obstrn_l',
    'Obstruction_area': 'obstrn_a', 'Underwater_Awash_Rock_point': 'uwtroc', 'Offshore_Platform_point': 'ofsplf_p',
    'Offshore_Platform_area': 'ofsplf_a', 'Pile_point': 'pilpnt', 'Fishing_Facility_point': 'fshfac_p',
    'Fishing_Facility_line': 'fshfac_l', 'Fishing_Facility_area': 'fshfac_a',
    'Water_Turbulence_point': 'wattur_p', 'Water_Turbulence_area': 'wattur_a',
    # aids to navigation
    'Buoy_Lateral_point': 'boylat', 'Buoy_Safe_Water_point': 'boysaw', 'Buoy_Special_Purpose_General_point': 'boyspp',
    'Buoy_Cardinal_point': 'boycar', 'Buoy_Isolated_Danger_point': 'boyisd', 'Beacon_Lateral_point': 'bcnlat',
    'Beacon_Safe_Water_point': 'bcnsaw', 'Beacon_Special_Purpose_General_point': 'bcnspp', 'Beacon_Isolated_Danger_point': 'bcnisd',
    'Beacon_Cardinal_point': 'bcncar', 'Light_point': 'lights', 'Light_Float_point': 'litflt',
    # zones and routes
    'Cable_Area': 'cblare', 'Pipeline_Area': 'pipare', 'Cable_Submarine_line': 'cblsub',
    'Pipeline_Submarine_on_land_line': 'pipsol', 'Restricted_Area': 'resare', 'Restricted_Area_area': 'resare',
    'Anchorage_Area': 'achare', 'Anchor_Berth_area': 'achbrt_a', 'Anchor_Berth_point': 'achbrt_p', 'Fairway_area': 'fairwy',
    'Traffic_Separation_Scheme_Lane_Part_area': 'tsslpt', 'Traffic_Separation_Zone_area': 'tsezne',
    'Traffice_Separation_Schema_Boundary_line': 'tssbnd', 'Traffice_Separation_Line': 'tselne',
    'Precautionary_Area': 'prcare', 'Inshore_Traffic_Zone_area': 'istzne', 'Two_Way_Route_Part_area': 'twrtpt',
    'Recommended_Traffic_Lane_Part_area': 'rctlpt', 'Deep_Water_Route_Part_area': 'dwrtpt',
    'Recommended_Track_line': 'rectrc', 'Navigation_Line': 'navlne', 'Military_Practice_Area': 'mipare',
    'Dumping_Ground_area': 'dmpgrd', 'Dumping_Ground_point': 'dmpgrd_p', 'Caution_Area': 'ctnare', 'Caution_Area_point': 'ctnare_p',
    'Marine_Farm_Culture_area': 'marcul', 'Marine_Farm_Culture_point': 'marcul_p', 'Fishing_Ground_area': 'fshgrd',
    'Sea_Plane_Landing_Area': 'splare', 'Pilot_Boarding_Place_area': 'pilbop', 'Ferry_Route_line': 'fryare',
    # bottom
    'Seabed_Area': 'sbdare_a', 'Seabed_Area_point': 'sbdare_p', 'Weed_Kelp_area': 'weddkl_a', 'Weed_Kelp_point': 'weddkl_p',
    'Sand_Waves_area': 'sndwav_a', 'Sand_Waves_point': 'sndwav_p', 'Spring_point': 'spring',
    # names
    'Sea_Area_Named_Water_Area': 'seaare', 'Sea_Area_Named_Water_Area_point': 'seaare_p', 'Land_Region_point': 'lndrgn_p',
    'Builtup_Area_point': 'buaare_p', 'Small_Craft_Facility_point': 'smcfac', 'Landmark_point': 'lndmrk',
}
DROP = ('SORIND', 'SHAPE', 'FID', 'OBJECTID', 'RECID', 'RCID', 'PRIM', 'GRUP', 'LNAM', 'AGEN', 'FIDN', 'FIDS', 'RVER')


def post(url, params, tries=6):
    for t in range(tries):
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode(params).encode())
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.load(r)
            if 'error' in d:
                raise RuntimeError(d['error'])
            return d
        except Exception as e:  # noqa: BLE001 - retry anything
            print('retry', t, url, e, file=sys.stderr)
            time.sleep(4 * (t + 1))
    raise SystemExit('FAILED ' + url)


def clean(props):
    out = {}
    for k, v in (props or {}).items():
        if v in (None, '', ' ') or any(d in k.upper() for d in DROP):
            continue
        out[k] = v.strip() if isinstance(v, str) else v
    return out


def fetch(band, layer_id, cls, bbox, out_dir):
    url = f'{BASE}/enc_{band}/MapServer/{layer_id}/query'
    ids = post(url, dict(geometry=bbox, geometryType='esriGeometryEnvelope', inSR=4326, spatialRel='esriSpatialRelIntersects',
                         where='1=1', returnIdsOnly='true', f='json'))
    idl = sorted(ids.get('objectIds') or [])
    feats = []
    for i in range(0, len(idl), 400):
        d = post(url, dict(objectIds=','.join(map(str, idl[i:i + 400])), outFields='*', outSR=4326, f='geojson', geometryPrecision=7))
        for f in d['features']:
            if not f.get('geometry'):
                continue
            p = clean(f.get('properties'))
            p['band'] = BANDS[band]
            feats.append({'type': 'Feature', 'geometry': f['geometry'], 'properties': p})
    return feats


def main():
    out_dir = sys.argv[1]
    bbox = sys.argv[2] if len(sys.argv) > 2 else '-82.0,29.0,-79.0,31.2'
    os.makedirs(out_dir, exist_ok=True)
    jobs = []
    for band in BANDS:
        info = json.load(urllib.request.urlopen(f'{BASE}/enc_{band}/MapServer?f=json', timeout=120))
        for l in info['layers']:
            name = l['name'].split('.', 1)[-1]
            if not l.get('subLayerIds') and name in CLASSES:
                jobs.append((band, l['id'], CLASSES[name]))
    merged = {}

    def run(job):
        band, lid, cls = job
        return job, fetch(band, lid, cls, bbox, out_dir)

    with cf.ThreadPoolExecutor(6) as ex:
        for (band, lid, cls), feats in ex.map(run, jobs):
            if feats:
                merged.setdefault((band, cls), []).extend(feats)
                print(band, cls, len(feats), flush=True)
    for (band, cls), feats in merged.items():
        with open(os.path.join(out_dir, f'{band}_{cls}.geojson'), 'w') as f:
            json.dump({'type': 'FeatureCollection', 'features': feats}, f, separators=(',', ':'))
    print('done', sum(len(v) for v in merged.values()), 'features')


if __name__ == '__main__':
    main()

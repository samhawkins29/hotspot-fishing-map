"""Turn the ENC Direct downloads (tools/chart/fetch_enc.py) into one vector tile set for the modern chart.

usage: python3 -I tools/chart/build_chart_tiles.py RAW_DIR OUT.pmtiles [TIPPECANOE]

What it does
 1. Band mosaic (same idea as an ECDIS): NOAA cuts the chart into bands (2 general, 3 coastal, 4 approach,
    5 harbour). Where a more detailed band has data, the coarser band's features are clipped away from the
    zoom where the detailed band takes over (BAND_MINZOOM), so nothing is drawn twice and the detailed
    harbour lines win close in. Clipping cuts geometry; it never moves or smooths a vertex.
 2. Adds feet values the style needs (soundings, depth areas, contours, dredged depths, hazards, bridges)
    and a per-feature minzoom from the ENC's own SCAMIN (the chart scale a feature first shows at).
 3. Runs tippecanoe. Lines are only simplified below the top zoom (--simplify-only-low-zooms), so at
    zoom 14+ every vertex is the ENC's own.
"""
import glob, json, math, os, subprocess, sys, tempfile
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
from shapely import STRtree, make_valid

BAND_NAMES = {2: 'general', 3: 'coastal', 4: 'approach', 5: 'harbour'}
BAND_MINZOOM = {2: 0, 3: 6, 4: 8, 5: 10}
COVER = ('depare', 'lndare', 'drgare', 'unsare')
ZONES = ('resare', 'cblare', 'pipare', 'achare', 'mipare', 'fairwy', 'tsslpt', 'tsezne', 'prcare', 'twrtpt', 'istzne', 'dmpgrd', 'ctnare',
         'pilbop', 'marcul', 'rctlpt', 'dwrtpt', 'splare', 'fshgrd', 'obstrn_a')
M2FT = 3.28084
MAXZOOM = 14


def ft(v):
    return None if v is None else int(round(float(v) * M2FT))


def ft_down(v):
    # soundings and hazard depths: NOAA charts truncate (round toward shallower). +0.1 ft keeps values that were
    # stored as converted feet (3 ft = 0.9 m -> 2.95 ft) on their original foot.
    return None if v is None else int(math.floor(float(v) * M2FT + 0.1))


def depth_zone(d1):
    # depth shading bands in feet (shallowest depth of the area)
    if d1 is None:
        return 3
    for i, lim in enumerate((0, 6, 12, 30, 60, 120, 300, 600)):
        if d1 < lim:
            return i
    return 8


def scamin_zoom(scamin, lat):
    if not scamin:
        return 0
    z = math.log2(295829355 * math.cos(math.radians(lat)) / float(scamin)) - 0.5
    return max(0, min(MAXZOOM, int(math.floor(z))))


LITCHR = {1: 'F', 2: 'Fl', 3: 'LFl', 4: 'Q', 5: 'VQ', 6: 'UQ', 7: 'Iso', 8: 'Oc', 9: 'IQ', 12: 'Mo', 13: 'FFl', 19: 'Al.Fl', 28: 'Al.FFl'}
COL = {1: 'W', 3: 'R', 4: 'G', 6: 'Y', 11: 'Or', 5: 'Bu'}
SBD = {'sand': 'S', 'mud': 'M', 'clay': 'Cy', 'silt': 'Si', 'stone': 'St', 'gravel': 'G', 'pebbles': 'P', 'cobbles': 'Cb', 'rock': 'Rk',
       'coral': 'Co', 'shells': 'Sh', 'boulder': 'Bo', 'lava': 'Lv'}
QUA = {'hard': 'hrd', 'soft': 'sft', 'fine': 'fne', 'medium': 'med', 'coarse': 'crs', 'broken': 'brk', 'sticky': 'sy', 'rocky': 'rky'}


def light_label(p):
    chr_ = LITCHR.get(int(p['LITCHR'])) if str(p.get('LITCHR', '')).isdigit() else ''
    grp = p.get('SIGGRP') or ''
    grp = '' if grp in ('()', '(1)') else grp
    col = ''.join(COL.get(int(c), '') for c in str(p.get('COLOUR', '')).split(',') if c.strip().isdigit())
    per = ''
    if p.get('SIGPER'):
        per = ('%g' % round(float(p['SIGPER']), 1)) + 's'
    return ' '.join(x for x in ((chr_ or '') + grp, col, per) if x)


def seabed_label(p):
    q = [QUA.get(x.strip(), '') for x in str(p.get('NATQUA', '')).split(',')]
    s_ = [SBD.get(x.strip(), x.strip()[:2]) for x in str(p.get('NATSUR', '')).split(',') if x.strip()]
    return ' '.join([x for x in q if x][:1] + s_[:3])


def enrich(cls, p):
    if cls == 'depare':
        p['d1'] = ft(p.get('DRVAL1')); p['d2'] = ft(p.get('DRVAL2')); p['dz'] = depth_zone(p['d1'])
    elif cls == 'depcnt':
        p['ft'] = ft(p.get('VALDCO'))
    elif cls == 'soundg':
        p['ft'] = ft_down(p.get('Z'))
    elif cls == 'drgare':
        p['ft'] = ft(p.get('DRVAL1')); p['dz'] = depth_zone(p['ft'])
    elif 'VALSOU' in p:
        p['ft'] = ft_down(p['VALSOU'])
    elif cls == 'lights':
        p['lab'] = light_label(p)
    elif cls == 'sbdare_p':
        p['lab'] = seabed_label(p)
    if cls in ('soundg', 'depcnt', 'coalne', 'slcons_l', 'lndare'):
        for k in ('SORDAT', 'DSNM', 'Z', 'OBJL'):
            p.pop(k, None)
    for k in ('VERCLR', 'VERCCL', 'VERCOP', 'HORCLR', 'HEIGHT'):
        if k in p:
            p[k + '_ft'] = ft(p[k])
    return p


def main():
    raw, out = sys.argv[1], sys.argv[2]
    tip = sys.argv[3] if len(sys.argv) > 3 else 'tippecanoe'
    data = {}  # cls -> list of (band, geom, props)
    for f in sorted(glob.glob(os.path.join(raw, '*.geojson'))):
        band_name, cls = os.path.basename(f)[:-8].split('_', 1)
        band = {v: k for k, v in BAND_NAMES.items()}[band_name]
        for ft_ in json.load(open(f))['features']:
            g = shape(ft_['geometry'])
            if not g.is_valid:
                g = make_valid(g)
            if g.is_empty:
                continue
            data.setdefault(cls, []).append((band, g, ft_['properties']))

    cover = {}
    for b in BAND_NAMES:
        polys = [g for c in COVER for (bb, g, _) in data.get(c, []) if bb == b and g.geom_type in ('Polygon', 'MultiPolygon')]
        cover[b] = unary_union(polys).buffer(0) if polys else None
        print('coverage', BAND_NAMES[b], 'polys', len(polys), flush=True)

    # Zones (cable areas, restricted areas ...) are cut by NOAA's cell edges and repeated in every band.
    # Merge pieces of the same zone into one shape so outlines only follow the real boundary.
    for cls in ZONES:
        if cls not in data:
            continue
        groups = {}
        for band, g, p in data[cls]:
            key = tuple(str(p.get(k, '')) for k in ('OBJNAM', 'CATREA', 'CATACH', 'CATDPG', 'CATMPA', 'CATCBL', 'CATOBS', 'ORIENT', 'TRAFIC'))
            if not p.get('OBJNAM'):  # unnamed zones: the chart note tells them apart (bands cut the note at different lengths)
                key += (str(p.get('INFORM', ''))[:60],)
            groups.setdefault(key, []).append((band, g, p))
        merged = []
        for items in groups.values():
            polys = [g.buffer(0.00001) for _, g, _ in items if g.geom_type in ('Polygon', 'MultiPolygon')]
            if not polys:
                merged += items; continue
            u = unary_union(polys).buffer(-0.00001)
            best = max(items, key=lambda it: it[0])  # attributes from the most detailed band
            for part in getattr(u, 'geoms', [u]):
                if not part.is_empty:
                    merged.append((-1, part, best[2] | {'band': best[0], '_mb': min(it[0] for it in items)}))
        data[cls] = merged
        print('merged', cls, sum(len(v) for v in groups.values()), '->', len(merged), flush=True)

    tmp = tempfile.mkdtemp()
    layer_files = []
    stats = {}
    for cls, items in sorted(data.items()):
        path = os.path.join(tmp, cls + '.geojsonl')
        n = 0
        with open(path, 'w') as fh:
            for band, g, p in items:
                if band == -1:  # merged zone: never clipped
                    band = p['band']
                    finer = []
                else:
                    finer = [b for b in BAND_NAMES if b > band and cover[b] is not None]
                pieces = []  # (geom, maxzoom or None)
                rest = g
                taken = None
                for b in finer:
                    c = cover[b] if taken is None else cover[b].difference(taken)
                    if not rest.intersects(c):
                        taken = cover[b] if taken is None else taken.union(cover[b])
                        continue
                    if g.geom_type == 'Point':
                        # soundings: keep the coarser band's numbers until the detailed band's own soundings show (z13)
                        pieces.append((g, max(BAND_MINZOOM[b] - 1, 12) if cls == 'soundg' else BAND_MINZOOM[b] - 1)); rest = None; break
                    inside = rest.intersection(c)
                    if not inside.is_empty:
                        pieces.append((inside, BAND_MINZOOM[b] - 1))
                    rest = rest.difference(c)
                    taken = cover[b] if taken is None else taken.union(cover[b])
                    if rest.is_empty:
                        rest = None; break
                if rest is not None and not rest.is_empty:
                    pieces.append((rest, None))
                props = enrich(cls, dict(p))
                props['band'] = band
                minband = props.pop('_mb', band)
                lat = g.representative_point().y
                mz = max(BAND_MINZOOM[minband], scamin_zoom(p.get('SCAMIN'), lat) if g.geom_type in ('Point', 'MultiPoint') or cls in ('depcnt',) else BAND_MINZOOM[minband])
                props.pop('SCAMIN', None)
                for geom, maxz in pieces:
                    if geom.is_empty or (maxz is not None and maxz < mz):
                        continue
                    # drop slivers left as lower-dimension bits by the clip
                    if g.geom_type in ('Polygon', 'MultiPolygon'):
                        geom = unary_union([x for x in getattr(geom, 'geoms', [geom]) if x.geom_type in ('Polygon', 'MultiPolygon')])
                    elif g.geom_type in ('LineString', 'MultiLineString'):
                        geom = unary_union([x for x in getattr(geom, 'geoms', [geom]) if x.geom_type in ('LineString', 'MultiLineString')])
                    if geom.is_empty:
                        continue
                    tc = {'minzoom': mz}
                    if maxz is not None:
                        tc['maxzoom'] = maxz
                    fh.write(json.dumps({'type': 'Feature', 'tippecanoe': tc, 'properties': props, 'geometry': mapping(geom)}, separators=(',', ':')) + '\n')
                    n += 1
        stats[cls] = n
        layer_files += ['-L', f'{cls}:{path}']
    print(json.dumps(stats), flush=True)
    cmd = [tip, '-o', out, '--force', '-Z0', f'-z{MAXZOOM}', '--simplify-only-low-zooms', '--no-tiny-polygon-reduction',
           '--detect-shared-borders', '--no-feature-limit', '--no-tile-size-limit', '--no-tile-compression' if out.endswith('/') else '--quiet',
           '-n', 'NOAA ENC chart (modern style)', '-A', 'NOAA Office of Coast Survey ENC Direct'] + layer_files
    subprocess.run([c for c in cmd if c], check=True)
    print('wrote', out, os.path.getsize(out) if os.path.isfile(out) else '')


if __name__ == '__main__':
    main()

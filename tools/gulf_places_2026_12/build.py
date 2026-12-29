#!/usr/bin/env python3
"""Build data/gulf-places.json: reefs, wrecks, rigs and natural bottom off Alabama, Mississippi, Louisiana and Texas.

    python3 -I tools/gulf_places_2026_12/fetch.py RAW_DIR
    python3 -I tools/gulf_places_2026_12/areas.py
    python3 -I tools/gulf_places_2026_12/build.py RAW_DIR          (needs numpy, scipy, openpyxl, xlrd, pyproj, pyshp; 10 seconds)

Drawn on the map and read on a tap, never scored: the app does not hand this file to the hot spot math. README.md says what is left out.
"""
import collections, datetime, glob, io, json, math, os, re, sys, zipfile

import openpyxl, pyproj, shapefile, xlrd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
OUT = os.path.join(ROOT, 'data', 'gulf-places.json')
WEST = -87.5            # Florida's own places are in data/structures.json
SAME_SPOT_M = 75        # pieces of a reef this close together are one dot
FT = 3.28084
AREA = {'BA': 'Brazos', 'BM': 'Bay Marchand', 'BS': 'Breton Sound', 'CA': 'Chandeleur', 'EB': 'East Breaks', 'EC': 'East Cameron', 'EI': 'Eugene Island', 'EW': 'Ewing Bank',
        'GA': 'Galveston', 'GB': 'Garden Banks', 'GC': 'Green Canyon', 'GI': 'Grand Isle', 'HI': 'High Island', 'KC': 'Keathley Canyon', 'LL': 'Lloyd Ridge', 'MC': 'Mississippi Canyon',
        'MI': 'Matagorda Island', 'MO': 'Mobile', 'MP': 'Main Pass', 'MU': 'Mustang Island', 'PL': 'South Pelto', 'PN': 'North Padre Island', 'PS': 'South Padre Island', 'SA': 'Sabine Pass',
        'SM': 'South Marsh Island', 'SP': 'South Pass', 'SS': 'Ship Shoal', 'ST': 'South Timbalier', 'SX': 'Sabine Pass', 'VK': 'Viosca Knoll', 'VR': 'Vermilion', 'WC': 'West Cameron',
        'WD': 'West Delta', 'WR': 'Walker Ridge', 'AC': 'Alaminos Canyon', 'AT': 'Atwater Valley', 'DC': 'DeSoto Canyon', 'EL': 'East Louisiana'}
FISH = {'Red_Snapper': 'red snapper', 'Vermilion_Snapper': 'vermilion snapper', 'Lane_Snapper': 'lane snapper', 'Gag_Grouper': 'gag', 'Red_Grouper': 'red grouper', 'Gray_Triggerfish': 'gray triggerfish'}
CHART = 'NOAA ENC (nautical chart)'
missing = collections.Counter()


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 110570)


class Near:
    """Points by square, to find what is close."""
    def __init__(self, cell=.02):
        self.c, self.d = cell, collections.defaultdict(list)

    def add(self, at, what=None):
        self.d[int(at[0] // self.c), int(at[1] // self.c)].append((at, what))

    def find(self, at, m):
        i, j = int(at[0] // self.c), int(at[1] // self.c)
        hit = [(metres(at, p), w) for a in (i - 1, i, i + 1) for b in (j - 1, j, j + 1) for p, w in self.d[a, b]]
        return sorted((h for h in hit if h[0] <= m), key=lambda h: h[0])


def dm(v, pos, neg):
    t = round(abs(v) * 60000)
    return f"{t // 60000}\u00b0 {t % 60000 / 1000:06.3f}' {pos if v >= 0 else neg}"


def state_of(lon, lat):
    """Whose water, roughly (Perdido, Petit Bois, Pearl River, Sabine). Only for the search and the counts; the card doesn't show it."""
    if lon > -88.39: return 'AL'
    if lat > 29.95 and lon > (-89.18 if lat < 30.17 else -89.53): return 'MS'
    return 'LA' if lon > -93.83 else 'TX'


def tidy(s):
    s = re.sub(r'\s+', ' ', str(s if s is not None else '')).strip()
    return re.sub(r"['\u2019]+(?=\w)", lambda m: "' " if m.start() and s[m.start() - 1].isdigit() else m[0], s)


def sentence(s):
    s = tidy(s).rstrip('.')
    return s[:1].upper() + s[1:] + '.' if s else ''


def num(v):
    try:
        return round(float(v)) if float(v) > 0 else None
    except (TypeError, ValueError):
        return None


def year(v):
    if isinstance(v, (datetime.datetime, datetime.date)): return v.year
    y = num(v)
    return y if y and 1850 < y < 2030 else None


def place(at, name, category, kind, text, source, **more):
    return dict(at=(round(at[0], 5), round(at[1], 5)), name=tidy(name), category=category, structure_type=kind, description=text, sources=[source], **more)


# ---------- state reef programs ----------
AL_KIND = {'Pyramid': 'reef_modules', 'Pyramid Cluster': 'reef_modules', 'Eco Reef': 'reef_modules', 'Tank': 'metal', 'Bridge': 'concrete', 'Concrete': 'concrete', 'Inshore': 'rock',
           'Rig': 'reefed_rig', 'Unconsolidated Structural Steel': 'metal', 'Structural Steel': 'metal', 'Boxcar': 'metal', 'Voting Machine': 'metal', 'Vessel': 'vessel', 'Barge': 'vessel',
           'Ship': 'vessel', 'Liberty Ship': 'vessel', 'Drydock': 'vessel', 'Rock': 'rock', 'Natural': 'ledge'}
AL_SOURCE = 'Alabama Marine Resources Division public reef list'


def alabama(raw):
    for part in ('offshore', 'nearshore', 'inshore'):
        s = xlrd.open_workbook(os.path.join(raw, f'al_{part}.xls')).sheet_by_index(0)
        head = [tidy(h) for h in s.row_values(0)]
        for i in range(1, s.nrows):
            r = dict(zip(head, s.row_values(i)))
            if r['Reef Type'].startswith('NAVAID'): continue
            kind, more = AL_KIND[r['Structure']], tidy(r['Secondary Material'])
            natural = kind == 'ledge'
            text = sentence(r['Material']) + (' ' + sentence(more) if more else '')
            if natural: text = 'Natural rock and live bottom.'
            yield place((float(r['Longitude (Decimal Degrees)']), float(r['Latitude (Decimal Degrees)'])), r['Reef Name'].strip().rstrip('*'), 'natural_bottom' if natural else 'artificial_reef', kind,
                        text, AL_SOURCE, depth_ft=num(r['Depth (ft)']), depth_source='Alabama Marine Resources' if num(r['Depth (ft)']) else None, year=year(r['Year']), confidence='high')


def ms_angle(s):
    m = re.search(r"(\d+)\s+([\d.]+)", str(s))
    return int(m[1]) + float(m[2]) / 60 if m else None


def ms_kind(t):
    t = t.lower()
    for words, kind in ((('pyramid', 'reef ball', 'bay ball', 'eco'), 'reef_modules'), (('boat', 'barge', 'vessel', 'dry dock', 'tug', 'hull', 'ship'), 'vessel'), (('apc', 'lark', 'missile', 'steel'), 'metal'),
                        (('culvert', 'concrete', 'manhole', 'rubble'), 'concrete'), (('limestone', 'oyster shell'), 'rock')):
        if any(w in t for w in words): return kind
    return 'other'


def mississippi(raw):
    src = 'Mississippi DMR artificial reef list, '
    for r in openpyxl.load_workbook(os.path.join(raw, 'ms_offshore.xlsx'), data_only=True)['Sheet1'].iter_rows(min_row=3, values_only=True):
        site, day, what, lat, lon, deep, clear = (*r, None, None)[:7]
        lat, lon = ms_angle(lat), ms_angle(lon)
        if not site or lat is None or lon is None or 'Corner' in str(what): continue
        what = re.sub(r'\s*\[.*?\]', '', tidy(what)).replace('APC', 'Armored personnel carrier')
        site = tidy(site)
        yield place((-lon, lat), f"{site.replace('FH-', 'Fish Haven ')}: {what}", 'artificial_reef', ms_kind(what), sentence(what) + (f' Top of it is about {num(clear)} ft down.' if num(clear) else ''),
                    src + 'July 2026', depth_ft=num(deep), depth_source='Mississippi DMR' if num(deep) else None, year=year(day), confidence='high', state='MS')
    s = xlrd.open_workbook(os.path.join(raw, 'ms_inshore.xls')).sheet_by_name('Inshore')
    for i in range(s.nrows):
        site, lat, lon, what = s.row_values(i)[:4]
        a, b = ms_angle(lat), ms_angle(lon)
        if a is None or b is None or a < 29: continue
        yield place((-b, a), site, 'artificial_reef', ms_kind(str(what)), f'Inshore reef made of {tidy(what).lower()}.', src + 'November 2023', confidence='high', state='MS')
    for r in openpyxl.load_workbook(os.path.join(raw, 'ms_rigs.xlsx'), data_only=True).worksheets[0].iter_rows(min_row=3, values_only=True):
        site, day, what, lat, lon, deep, clear = (*r, None, None)[:7]
        a, b = ms_angle(lat), ms_angle(lon)
        if a is None or b is None or a < 28: continue
        yield place((-b, a), tidy(what).replace('Legs', 'legs') if 'Legs' in str(what) else f'{tidy(what)} reefed rig', 'artificial_reef', 'reefed_rig', ('Legs of a drilling rig' if 'Legs' in str(what) else 'Old oil or gas platform') + ' left on the bottom as a reef.' + (f' Top of it is about {num(clear)} ft down.' if num(clear) else ''),
                    src.replace('artificial reef', 'rigs to reef') + '2019', depth_ft=num(deep), depth_source='Mississippi DMR' if num(deep) else None, year=year(day), confidence='high', state='MS')


def noaa_list(raw):
    """Louisiana's reefs from NOAA's national list: Louisiana's own site turns downloads away. The list also has the other states' reefs; those are joined to theirs."""
    for f in json.load(open(os.path.join(raw, 'noaa_reefs.json'))):
        p, at = f['properties'], f['geometry']['coordinates']
        if state_of(*at) != 'LA' or not p['reefname']: continue
        made = tidy(p['reefcomposition'])
        block = re.match(r'(?:' + '|'.join(AREA.values()) + r')\b', p['reefname'])
        text = f'Louisiana public reef{" made of " + made.lower() if made else ""}.' + ('' if made else " The list doesn't say what it is made of.") + (' The name is the oil lease block it is in.' if block else '')
        yield place(at, p['reefname'], 'artificial_reef', ms_kind(made) if made else 'other', text, 'Louisiana reefs in NOAA\'s national artificial reef list (2022)', depth_ft=num(p['waterdepthfeet']),
                    depth_source='NOAA artificial reef list' if num(p['waterdepthfeet']) else None, confidence='medium', state='LA')
    yield place((-(89 + 10.527 / 60), 28 + 47.646 / 60), 'MC 148 fish buoy', 'fish_buoy', 'fish_buoy', "Buoy on Louisiana's Mississippi Canyon 148 reef, about 30 nm south-southeast of Venice, put there to gather fish like tuna and wahoo. Buoys do break loose, so check it is there before you count on it. Don't tie up to it.",
                'Louisiana Department of Wildlife and Fisheries, artificial reefs page', depth_ft=451, depth_source='Louisiana Wildlife and Fisheries', confidence='medium', state='LA')


TX_KIND = {'Oil & Gas Jacket': 'reefed_rig', 'Oil & Gas Component': 'reefed_rig', 'Vessel': 'vessel', 'Vessel Component': 'vessel', 'Pre-Fabricated Material': 'reef_modules', 'Material of Opportunity': 'other'}


def texas(raw):
    sites = {s['properties']['ReefSiteID']: s for s in json.load(open(os.path.join(raw, 'tx_sites.json')))}
    src, seen = 'Texas Parks and Wildlife artificial reef list (2026)', set()
    noaa = Near()
    for f in json.load(open(os.path.join(raw, 'noaa_reefs.json'))): noaa.add(f['geometry']['coordinates'], num(f['properties']['waterdepthfeet']))

    def mixed(s):
        # In the state's table the depth and distance columns of sites 61 to 93 belong to other rows (Boatmen's, 11 nm out, says 340 ft)
        return 61 <= s['properties']['ReefSiteID'] <= 93

    def depth(s):
        if not mixed(s): return num(s['properties']['WaterDepth']), 'Texas Parks and Wildlife'
        hit = noaa.find((s['properties']['WGS_X_WebM'], s['properties']['WGS_Y_WebM']), 900)
        return (hit[0][1], 'NOAA artificial reef list') if hit else (None, None)

    def title(t):
        # "BA-336 - George Vancouver Liberty Ship" -> "George Vancouver Liberty Ship (Brazos 336)"
        m = re.match(r'([A-Z]{2})-(A-)?(\d+L?(?: [A-Z])?)(?:\s*-\s*(.+))?$', tidy(t))
        block = f"{AREA[m[1]]} {'A ' if m[2] else ''}{m[3]}"
        return f'{m[4]} ({block})' if m[4] else f'{block} reef'

    def about(s):
        p = s['properties']
        if mixed(s): return ''
        return f" {p['Dist_Offshore']:.0f} nm off {p['NearestPort']}." if p.get('Dist_Offshore') and p.get('NearestPort') else ''
    for f in json.load(open(os.path.join(raw, 'tx_structures.json'))):
        p, c, s = f['attributes'], f['centroid'], sites[f['attributes']['ReefSiteID']]
        seen.add(p['ReefSiteID'])
        what = re.sub(r'\bMoO\b', 'Material of opportunity', p['Structure'] or '').replace('Quary', 'Quarry')
        kind = TX_KIND.get(p['Structure_'], 'other')
        if kind == 'other' and re.search('concrete|culvert|block', what, re.I): kind = 'concrete'
        deep, who = depth(s)
        yield place((c['x'], c['y']), title(p['Reef_Site_']), 'artificial_reef', kind, sentence(what) + (f" Top of it is about {num(p['Structure_Clearance'])} ft down." if num(p['Structure_Clearance']) else '') + about(s),
                    src, depth_ft=deep, depth_source=who, confidence='high', state='TX')
    for i, s in sites.items():
        if i in seen: continue
        p, (deep, who) = s['properties'], depth(s)
        yield place((p['WGS_X_WebM'], p['WGS_Y_WebM']), title(p['Reef_Site']), 'artificial_reef', 'other', 'Texas public reef. This is the middle of the reef area; the state lists no single pieces.' + about(s), src,
                    depth_ft=deep, depth_source=who, confidence='medium', state='TX')


# ---------- rigs standing today ----------
def rigs(raw):
    z = zipfile.ZipFile(os.path.join(raw, 'boem_shape.zip'))
    part = lambda e: io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(e))))
    shp = shapefile.Reader(shp=part('.shp'), dbf=part('.dbf'), shx=part('.shx'))
    assert 'North_American_1927' in part('.prj').read().decode()
    to83 = pyproj.Transformer.from_crs(4267, 4269, always_xy=True)          # BOEM still gives the old datum, about 100 ft off
    pos = {(r['COMPLEX_ID'], r['STRUCTURE_']): to83.transform(*s.points[0]) for s, r in zip(shp.shapes(), shp.records())}
    zl = zipfile.ZipFile(os.path.join(raw, 'boem_list.zip'))
    info = zl.infolist()[0]
    day = datetime.date(*info.date_time[:3])
    day = f'{day:%b} {day.day}, {day.year}'
    for l in zl.read(info).decode('latin1').splitlines():
        if l[43:54].strip(): continue        # it has a removal date
        at = pos.get((int(l[8:16]), int(l[81:84])))
        if not at:
            missing['rig without a position'] += 1
            continue
        own, code, block = l[66:81].strip(), l[:2], l[2:8].strip()
        named = re.search(r'\(\s*([A-Za-z][A-Za-z .\']{3,})', own)
        name = named[1].strip().title() if named else f"{AREA.get(code, code)} {block} {re.sub(r'^0(?=[A-Z])', '', own)}".strip()
        name = re.sub(r'\s*\(.*$', '', name)
        up = re.search(r'\d\d-[A-Z]{3}-(\d{4})', l[19:30])
        floats = l[84:89].strip() in ('SEMI', 'SPAR', 'TLP', 'MTLP', 'FPSO', 'MOPU')
        yield place(at, name + ' rig', 'platform', 'oil_platform', f"{'Floating oil or gas platform in deep water' if floats else 'Oil or gas platform'}{', put in ' + up[1] if up else ''}. Still standing on the government's list of {day}. Rigs get taken out, so check that it is there before you run far.",
                    f'BOEM platform list, {day}', confidence='high')


# ---------- NOAA charts ----------
def chart(raw, kind):
    rank = {'enc_harbour': 4, 'enc_approach': 3, 'enc_coastal': 2, 'enc_general': 1}
    got = []
    for path in glob.glob(os.path.join(raw, f'enc_{kind}__*.json')):
        svc = os.path.basename(path).split('__')[1]
        for f in json.load(open(path)):
            g = f['geometry']
            if not g: continue
            ring = [g['coordinates']] if g['type'] == 'Point' else g['coordinates'][0] if g['type'] == 'Polygon' else g['coordinates'][0][0]
            at = (sum(c[0] for c in ring) / len(ring), sum(c[1] for c in ring) / len(ring))
            got.append((rank[svc], at, f['properties'], g['type'] != 'Point'))
    near, out = Near(), []
    for _, at, p, big in sorted(got, key=lambda g: (-g[0], g[1])):   # the most detailed chart wins
        if near.find(at, 80): continue
        near.add(at)
        out.append((at, p, big))
    return out


def sounding(p):
    v = p.get('VALSOU')
    return f' The chart gives {round(v * FT)} ft of water over it.' if isinstance(v, (int, float)) and v > 0 else ''


def wrecks(raw):
    for at, p, big in chart(raw, 'wreck'):
        name = tidy(p.get('OBJNAM'))
        name = '' if re.search(r'CGD|DtoN|^P/C$', name) else re.sub(r'\s[\d.]+ meters.*', '', name.replace('F/V ', '').replace('FV ', ''))
        kind = tidy(p.get('CATWRK'))
        shows = 'portion of h' in kind or 'mast' in kind
        yield place(at, name.title() if name.isupper() else name or 'Charted wreck', 'wreck', 'charted_wreck', "Wreck on NOAA's chart." + (' Part of it shows above water. Stay clear of it at night.' if shows else sounding(p)), CHART,
                    chart_source_date=p.get('SORDAT'), confidence='medium')


def havens(raw):
    for part in ('obstruction', 'obstruction_area'):
        for at, p, big in chart(raw, part):
            if 'fish haven' not in str(p.get('CATOBS')) or big and at[0] > -88.39: continue      # Alabama's are whole reef zones, miles across
            yield place(at, tidy(p.get('OBJNAM')) or 'Fish haven', 'artificial_reef', 'fish_haven', "Fish haven on NOAA's chart: reef material was put down here." + (' This is the middle of the area.' if big else '') + sounding(p), CHART,
                        chart_source_date=p.get('SORDAT'), confidence='medium')


def bottom(raw):
    for at, p, big in chart(raw, 'seabed'):
        t = str(p.get('NATSUR') or '')
        what = 'coral' if 'coral' in t else 'rock' if re.search(r'\brock', t) else None
        if what:
            yield place(at, f'{what.title()} bottom', 'natural_bottom', f'charted_{what}_bottom', f'NOAA\'s chart notes {what} here' + (f' ({t.replace(",", ", ")})' if ',' in t else '') + '. Often from an old bottom sample, so look for it on the sounder.', CHART,
                        chart_source_date=p.get('SORDAT'), confidence='low')
    big = {}
    for path in glob.glob(os.path.join(raw, 'enc_name__*.json')):
        for f in json.load(open(path)):
            n = tidy(f['properties'].get('OBJNAM'))
            if n in ('Heald Bank', 'Sabine Bank') and f['geometry']['type'] == 'Polygon':
                r = f['geometry']['coordinates'][0]
                if n not in big or len(r) > len(big[n]): big[n] = r
    for n, r in big.items():
        yield place(((min(c[0] for c in r) + max(c[0] for c in r)) / 2, (min(c[1] for c in r) + max(c[1] for c in r)) / 2), n, 'natural_bottom', 'charted_bank', "A bank named on NOAA's chart, shallower than the water around it. This is the middle of it.", CHART, confidence='medium')


# ---------- NOAA reef fish survey cameras ----------
def cameras(raw):
    got = {f: json.load(open(os.path.join(raw, f'cam_{k}.json'))) for k, f in FISH.items()}
    drops = []
    for each in zip(*got.values(), strict=True):
        a = [e['attributes'] for e in each]
        assert len({(x['LON'], x['LAT']) for x in a}) == 1, 'the layers list their stations in different orders'
        at = (round(float(a[0]['LON']), 4), round(float(a[0]['LAT']), 4))
        if at[0] < WEST: drops.append((at, [f for f, x in zip(got, a) if int(x['OCCURRENCE'])]))
    have = Near()
    for f in json.load(open(os.path.join(ROOT, 'data', 'structures.json'), encoding='utf-8'))['features']:
        if f['properties']['structure_type'] == 'survey_reef_camera': have.add(f['geometry']['coordinates'])
    near, every, spots = Near(), Near(), []
    for at, fish in drops: every.add(at, fish)
    for at, fish in sorted((d for d in drops if d[1]), key=lambda d: (-len(d[1]), d[0])):
        if near.find(at, SAME_REEF) or have.find(at, SAME_REEF): continue
        near.add(at)
        spots.append(at)
    for at in spots:
        all_ = [w for _, w in every.find(at, SAME_REEF)]
        n = collections.Counter(x for w in all_ for x in w)
        what = ', '.join(f'{f} ({k})' if len(all_) > 1 else f for f, k in sorted(n.items(), key=lambda x: (-x[1], x[0])))
        yield place(at, 'Survey-confirmed hard bottom', 'natural_bottom', 'survey_reef_camera', f"Natural reef filmed by NOAA's reef fish survey between 1995 and 2017, at the spot the camera went down. Seen here{f', out of {len(all_)} cameras' if len(all_) > 1 else ''}: {what}. "
                    'The survey counts fish of any size, and we have its records for six kinds only.', 'NOAA SEAMAP Reef Fish Survey cameras (Gulf of Mexico Data Atlas)', confidence='high', survey_years=[1995, 2017])


SAME_REEF = 0.1 * 1852


# ---------- put together ----------
class Sea:
    """Open water or not, from NOAA CoastWatch SRTM15+ (about 450 m): keeps river, bayou and canal wrecks out."""
    def __init__(self, raw):
        import numpy as np
        from scipy import ndimage
        from scipy.io import netcdf_file
        path = os.path.join(raw, 'srtm.nc')
        nc = netcdf_file(path, 'r', mmap=False)
        self.la, self.lo = nc.variables['latitude'][:].copy(), nc.variables['longitude'][:].copy()
        z = nc.variables['z'][:].astype(float)
        self.ft = -z * FT
        self.share = ndimage.uniform_filter((z < 0).astype(float), 9)    # about 2 nm across

    def cell(self, at):
        return int(round((at[1] - self.la[0]) / (self.la[1] - self.la[0]))), int(round((at[0] - self.lo[0]) / (self.lo[1] - self.lo[0])))

    def open(self, at):
        return self.share[self.cell(at)] > .6

    def wrong(self, at, ft):
        """A listed depth nothing like the water around it is a slip in the list."""
        i, j = self.cell(at)
        w = self.ft[i - 1:i + 2, j - 1:j + 2]
        return ft > 1.4 * w.max() + 15 or ft < .7 * w.min() - 15


def in_ring(at, ring):
    c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > at[1]) != (y2 > at[1]) and at[0] < (x2 - x1) * (at[1] - y1) / (y2 - y1) + x1: c = not c
    return c


def main(raw):
    areas = json.load(open(os.path.join(HERE, 'areas.json'), encoding='utf-8'))['areas']
    sea, near, kept = Sea(raw), Near(), []

    def add(items, join_m, label, only_open=False):
        """Pieces of one reef close together become one dot; a place another list already has (within join_m) is left out."""
        n = [0, 0, 0]
        for p in items:
            n[0] += 1
            at = p['at']
            if at[0] > WEST or only_open and not sea.open(at): continue
            hit = near.find(at, max(join_m, SAME_SPOT_M))
            same = next((w for d, w in hit if w['sources'][0] == p['sources'][0] and d <= SAME_SPOT_M and w['category'] == p['category']), None)
            if same:
                same.setdefault('pieces', []).append(p)
                n[1] += 1
                continue
            if any(w['sources'][0] != p['sources'][0] and d <= join_m for d, w in hit): n[2] += 1; continue
            if p.get('depth_ft') and sea.wrong(at, p['depth_ft']):
                missing['listed depth left out: nothing like the water there'] += 1
                print('   depth left out:', p['name'], p['depth_ft'], at)
                p['depth_ft'] = p['depth_source'] = None
            p['state'] = p.get('state') or state_of(*at)
            near.add(at, p)
            kept.append(p)
        print(f'{label:28s} read {n[0]:5d}  joined to a dot beside it {n[1]:4d}  already had {n[2]:4d}  in the file {len(kept):5d}')
    add(alabama(raw), 0, 'Alabama reefs')
    add(mississippi(raw), 0, 'Mississippi reefs')
    add(texas(raw), 0, 'Texas reefs')
    add(noaa_list(raw), 400, 'Louisiana reefs')
    deep = Near()
    for f in json.load(open(os.path.join(ROOT, 'data', 'structures.json'), encoding='utf-8'))['features']:
        if f['properties']['structure_type'] == 'oil_platform': deep.add(f['geometry']['coordinates'])
    add((p for p in rigs(raw) if not deep.find(p['at'], 300)), 0, 'Rigs')
    old = Near()
    for f in json.load(open(os.path.join(ROOT, 'data', 'structures.json'), encoding='utf-8'))['features']:
        if f['geometry']['coordinates'][0] < WEST + .1: old.add(f['geometry']['coordinates'])
    add((p for p in wrecks(raw) if not old.find(p['at'], 150)), 150, 'Wrecks on the chart', True)
    add((p for p in havens(raw) if not old.find(p['at'], 150)), 500, 'Fish havens on the chart', True)
    add((p for p in bottom(raw) if not old.find(p['at'], 150)), 150, 'Rock and coral on the chart', True)
    add(cameras(raw), 0, 'Reef cameras')

    count, features = collections.Counter(), []
    for p in sorted(kept, key=lambda p: (-p['at'][0], p['at'][1])):
        inside = [a for a in areas if in_ring(p['at'], a['ring'])]
        sanct = next((a for a in inside if a['kind'] == 'sanctuary'), None)
        if inside:
            a = sanct or inside[0]
            bank = re.sub('\u2014[AB]$', '', a['name']).replace('28\u2014Fathom', '28 Fathom')
            p['regulation_note'] = ('Flower Garden Banks National Marine Sanctuary: no anchoring, and hook and line only. No spearguns, not even aboard while you stop here. Boats of 100 ft or less may use a sanctuary mooring buoy.' if sanct
                                    else f'{bank} coral area: fishing boats may not anchor here. Hook and line fishing is allowed.')
            if p['structure_type'] == 'survey_reef_camera': p['name'] = f'{bank} survey spot'
        more = p.pop('pieces', None)
        if more:
            seen, what = {p['description'].split('.')[0].lower()}, []
            for q in more:
                w = q['description'].split('. ')[0].rstrip('.')
                if w.lower() not in seen and p['category'] != 'platform': seen.add(w.lower()); what.append(w)
            word = 'platform' if p['category'] == 'platform' else 'piece'
            p['description'] += f" {len(more)} more {word}{'s' if len(more) > 1 else ''} within 250 ft" + (': ' + '; '.join(what[:4]) + ('; and others' if len(what) > 4 else '') if what else '') + '.'
            years = {q.get('year') for q in more + [p]} - {None}
            if years: p['year'] = min(years) if len(years) == 1 else f'{min(years)} to {max(years)}'
        lon, lat = p.pop('at')
        count[p['state'], p['structure_type']] += 1
        n = sum(v for (s, _), v in count.items() if s == p['state'])
        p = dict(id=f"{p['state']}-{n:04d}") | p | dict(lat_dm=dm(lat, 'N', 'S'), lon_dm=dm(lon, 'E', 'W'))
        if p.get('year'): p['deploy_date'] = str(p.pop('year'))
        features.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [lon, lat]}, 'properties': {k: v for k, v in p.items() if v not in (None, '')}})
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'type': 'FeatureCollection', 'metadata': {'name': 'Reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas', 'generated': str(datetime.date.today()),
                   'note': 'Built by tools/gulf_places_2026_12/build.py. Not scored. Fishing aid only. Not for navigation.', 'count': len(features)}, 'features': features}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    for s in ('AL', 'MS', 'LA', 'TX'):
        print(s, sum(v for (a, _), v in count.items() if a == s), {k: v for (a, k), v in count.most_common() if a == s})
    print(dict(missing), os.path.getsize(OUT) // 1024, 'KB')


if __name__ == '__main__':
    main(sys.argv[1]) if len(sys.argv) == 2 else sys.exit(__doc__)

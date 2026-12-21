"""Add West Florida Shelf live bottom (pavement) to the hard bottom layer and the structure list.

usage: python3 -I tools/add_wfs_hardbottom.py WFS_GEOJSON

WFS_GEOJSON holds the "Coral Reef and Hardbottom" (pavement) polygons of FWC-FWRI / NSU
West Florida Shelf Benthic Habitats, fetched from
gis.myfwc.com/hosting/rest/services/Open_Data/West_Florida_Shelf_Benthic_Habitats/MapServer/13
(maxAllowableOffset 0.00018, about 20 m). The structure build kept them in project files
(structures/fl_hardbottom.geojson, dataset "FWC-FWRI / NSU West Florida Shelf ...") but they never
reached data/hardbottom.json. 4,958 polygons, 27.16-28.34 N, Pinellas to Sarasota nearshore.

What it does:
- data/hardbottom.json: appends every polygon (coordinates rounded to 5 decimals; a 10 m simplify barely changes the
  server copy, which FWC already generalized to about 20 m),
  with area, grid depth and distance from shore like the other polygons.
- data/structures.json: adds one "Mapped live bottom" point per 2 km square that has polygons (a point on the biggest polygon, total area), only 1 nm or more from shore, the same rule the
  build used for other mapped hardbottom. These feed hot spot scoring as mapped_hardbottom.
Refuses to run twice.
"""
import json, math, sys, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATASET_TAG = 'West Florida Shelf'
SOURCE = 'FWC-FWRI / NSU West Florida Shelf Benthic Habitats'
CLUSTER_KM = 2.0
SIMPLIFY_DEG = 0.0001   # about 10 m; the server copy was already generalized to about 20 m
DATASET_SHORT = 'WFS'   # short tag keeps the file small; the tap card spells out the source


def ring_area_km2(ring):
    lat0 = sum(p[1] for p in ring) / len(ring); k = math.cos(math.radians(lat0)); a = 0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        a += (x1 * k * 111.32) * (y2 * 110.57) - (x2 * k * 111.32) * (y1 * 110.57)
    return abs(a) / 2


def simplify(pts, tol):
    """Douglas-Peucker on an open line of [lon, lat] points (tolerance in degrees)."""
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy)
    best, idx = -1, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / L if L else math.hypot(x - x1, y - y1)
        if d > best: best, idx = d, i
    if best <= tol: return [pts[0], pts[-1]]
    return simplify(pts[:idx + 1], tol)[:-1] + simplify(pts[idx:], tol)


def round_ring(ring):
    if len(ring) > 5:   # keep the ring closed: simplify the two halves separately
        h = len(ring) // 2
        ring = simplify(ring[:h + 1], SIMPLIFY_DEG)[:-1] + simplify(ring[h:], SIMPLIFY_DEG)
    out = []
    for x, y in ring:
        q = [round(x, 5), round(y, 5)]
        if not out or out[-1] != q: out.append(q)
    if out[0] != out[-1]: out.append(out[0])
    return out if len(out) >= 4 else None


def inside(pt, poly):
    """Even-odd test: pt inside the outer ring and not in a hole."""
    x, y = pt; c = False
    for ring in poly:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c


def point_on(poly):
    """A point on the patch itself: the vertex average if it falls inside, else the inside point of a
    fine grid over the patch that is closest to that average (curved or holed patches)."""
    ring = poly[0][:-1]
    cx = sum(q[0] for q in ring) / len(ring); cy = sum(q[1] for q in ring) / len(ring)
    if inside((cx, cy), poly): return cx, cy
    xs = [q[0] for q in ring]; ys = [q[1] for q in ring]; best = None; N = 40
    for i in range(N + 1):
        for j in range(N + 1):
            q = (min(xs) + (max(xs) - min(xs)) * (i + 0.5) / (N + 1), min(ys) + (max(ys) - min(ys)) * (j + 0.5) / (N + 1))
            if inside(q, poly):
                d = (q[0] - cx) ** 2 + (q[1] - cy) ** 2
                if best is None or d < best[0]: best = (d, q)
    return best[1] if best else (ring[0][0], ring[0][1])


def dm(v, pos, neg):
    h = pos if v >= 0 else neg; v = abs(v); d = int(v); m = (v - d) * 60
    return f"{d}\u00b0 {m:06.3f}' {h}"


class DepthGrid:
    """data/depth.bin (uint16 feet, 0 = land), same grid the app reads."""
    def __init__(self):
        h = json.loads((ROOT / 'data/depth.json').read_text())
        self.h = h; raw = (ROOT / 'data/depth.bin').read_bytes()
        self.v = memoryview(raw).cast('H')
        self.dx = (h['east'] - h['west']) / (h['width'] - 1); self.dy = (h['north'] - h['south']) / (h['height'] - 1)

    def cell(self, lon, lat):
        return round((lon - self.h['west']) / self.dx), round((self.h['north'] - lat) / self.dy)

    def depth(self, lon, lat):
        x, y = self.cell(lon, lat)
        return self.v[y * self.h['width'] + x]

    def dist_shore_nm(self, lon, lat, max_cells=80):
        x0, y0 = self.cell(lon, lat); W = self.h['width']; best = None
        kx = math.cos(math.radians(lat)) * self.dx * 60; ky = self.dy * 60   # nm per cell
        for r in range(1, max_cells):
            for y in range(y0 - r, y0 + r + 1):
                for x in (range(x0 - r, x0 + r + 1) if y in (y0 - r, y0 + r) else (x0 - r, x0 + r)):
                    if 0 <= y < self.h['height'] and 0 <= x < W and self.v[y * W + x] == 0:
                        d = math.hypot((x - x0) * kx, (y - y0) * ky)
                        if best is None or d < best: best = d
            if best is not None and best <= r * min(kx, ky): break
        return round(best, 1) if best is not None else None


def main():
    if len(sys.argv) != 2: sys.exit(__doc__)
    src = json.loads(Path(sys.argv[1]).read_text())
    wfs = [f for f in src['features'] if DATASET_TAG in str(f['properties'].get('dataset'))]
    hb_path, st_path = ROOT / 'data/hardbottom.json', ROOT / 'data/structures.json'
    hb, st = json.loads(hb_path.read_text()), json.loads(st_path.read_text())
    if any(f['properties'].get('dataset') in (DATASET_SHORT,) or DATASET_TAG in str(f['properties'].get('dataset')) for f in hb['features']):
        sys.exit('data/hardbottom.json already has West Florida Shelf polygons; not adding twice.')
    if any(f['properties'].get('name') == 'Mapped live bottom' for f in st['features']):
        sys.exit('data/structures.json already has Mapped live bottom points; not adding twice.')
    g = DepthGrid()

    polys_out, centers = [], []
    for f in wfs:
        geom = f['geometry']; p = f['properties']
        polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
        polys = [[r for r in (round_ring(ring) for ring in poly) if r] for poly in polys]
        polys = [pp for pp in polys if pp]
        if not polys: continue
        A = sum(ring_area_km2(pp[0]) for pp in polys)
        big = max(polys, key=lambda pp: ring_area_km2(pp[0]))
        clon, clat = point_on(big)
        depth = g.depth(clon, clat); dist = g.dist_shore_nm(clon, clat)
        geom_out = {'type': 'Polygon', 'coordinates': polys[0]} if len(polys) == 1 else {'type': 'MultiPolygon', 'coordinates': polys}
        mapped = (p.get('mapped') or '')[-4:]   # survey date, e.g. "May 08, 2015" -> "2015"
        props = {'habitat': 'Live bottom (pavement)', 'dataset': DATASET_SHORT, 'mapped': mapped or None,
                 'high': 1 if p.get('confidence') == 'Pavement - High Cover' else None, 'area_km2': round(A, 4),
                 'depth_est_ft': depth or None, 'dist_shore_nm': dist}
        polys_out.append({'type': 'Feature', 'properties': {k: v for k, v in props.items() if v not in (None, '')}, 'geometry': geom_out})
        centers.append((clon, clat, A, p.get('confidence') == 'Pavement - High Cover', depth, dist))

    # one structure point per ~2 km grid cell (cells are not chained together, so a long reef band
    # gets a point every ~2 km instead of one point for the whole band)
    cell = CLUSTER_KM / 111.0
    by = collections.defaultdict(list)
    for i, c in enumerate(centers):
        by[(int(c[0] * math.cos(math.radians(c[1])) // cell), int(c[1] // cell))].append(i)
    clusters = list(by.values())

    next_id = max(int(f['properties']['id'].split('-')[1]) for f in st['features']) + 1
    added = 0
    for members in sorted(clusters, key=lambda m: (-max(centers[i][1] for i in m), min(centers[i][0] for i in m))):
        big = max(members, key=lambda i: centers[i][2])
        lon, lat, _, _, depth, dist = centers[big]
        if dist is None or dist < 1 or not depth: continue
        A = sum(centers[i][2] for i in members); high = sum(1 for i in members if centers[i][3])
        n = len(members)
        hi = f"{'It is' if n == 1 else ('1 of them is' if high == 1 else f'{high} of them are')} high-cover pavement. " if high else ''
        where = ('Point is on the patch. ' if n == 1 else
                 f'Point is on the biggest patch; the rest lie in the same {CLUSTER_KM:.0f} km square. ')
        desc = (f"{n} patch{'es' if n != 1 else ''} of live bottom (flat rock pavement), about {A:.2f} km2 in all, "
                f"mapped from satellite images and checked by divers (FWC-FWRI / NSU, image dates 2011-2016). "
                f"{hi}{where}Fish the edges and any relief you find on the sounder.")
        st['features'].append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 6), round(lat, 6)]},
            'properties': {'id': f'FLS-{next_id:05d}', 'name': 'Mapped live bottom', 'category': 'natural_bottom',
                'structure_type': 'mapped_hardbottom', 'description': desc,
                'depth_ft': depth, 'depth_source': 'estimated from the app depth grid (~500 m)', 'depth_est_ft': depth,
                'area_km2': round(A, 3), 'dist_shore_nm': dist, 'lat_dm': dm(lat, 'N', 'S'), 'lon_dm': dm(lon, 'E', 'W'),
                'sources': [SOURCE], 'source_ids': [f'FWCWFS:cluster{n}@{lat:.4f},{lon:.4f}'], 'confidence': 'medium'}})
        next_id += 1; added += 1

    hb['features'] += polys_out
    st['metadata']['count'] = len(st['features'])
    hb_path.write_text(json.dumps(hb, separators=(',', ':'), ensure_ascii=False))
    st_path.write_text(json.dumps(st, separators=(',', ':'), ensure_ascii=False))
    print(f'hardbottom: +{len(polys_out)} polygons ({len(hb["features"])} total)')
    print(f'structures: +{added} live bottom points from {len(clusters)} clusters ({len(st["features"])} total)')


if __name__ == '__main__':
    main()

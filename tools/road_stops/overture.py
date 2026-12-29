"""Read Overture Maps files for Florida and its edges straight from Overture's public storage (no key).

places   shops, stations and so on. Permissive licenses only (CDLA Permissive 2.0, CC0, Apache 2.0).
roads    the road lines, from OpenStreetMap and others. License: ODbL (docs/ROAD-STOPS.md, "Licenses").
Only the row groups whose box touches ours are downloaded, about 1 GB in all. needs: pyarrow.
"""
import os
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as fs
import pyarrow.parquet as pq

BUCKET = 'overturemaps-us-west-2'
BOX = (-88.6, 24.3, -79.8, 31.5)  # west, south, east, north: Florida, and the drive in from Mobile, Dothan, Valdosta and Brunswick


def latest_release():
    url = f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&delimiter=/&prefix=release/'
    with urllib.request.urlopen(url, timeout=60) as r:
        found = re.findall(r'<Prefix>release/([^/<]+)/</Prefix>', r.read().decode())
    if not found:
        raise SystemExit('no Overture release found')
    return sorted(found)[-1]


def _s3():
    ca = next((p for p in (os.environ.get('SSL_CERT_FILE'), os.environ.get('CURL_CA_BUNDLE')) if p and os.path.exists(p)), None)
    kw = {'tls_ca_file_path': ca} if ca else {}
    if os.environ.get('HTTPS_PROXY'):
        kw['proxy_options'] = os.environ['HTTPS_PROXY']
    return fs.S3FileSystem(anonymous=True, region='us-west-2', **kw)


def read(release, kind, columns, keep=None, box=BOX):
    """All rows of kind ('places/type=place' or 'transportation/type=segment') whose corner is in the box. keep(table) -> smaller table."""
    s3 = _s3()
    files = [f.path for f in s3.get_file_info(fs.FileSelector(f'{BUCKET}/release/{release}/theme={kind}')) if f.is_file]
    w, s, e, n = box

    def one(path):
        f = pq.ParquetFile(s3.open_input_file(path))
        md, out = f.metadata, []
        names = [md.schema.column(i).path for i in range(md.num_columns)]
        at = {k: names.index(f'bbox.{k}') for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        for g in range(md.num_row_groups):
            st = {k: md.row_group(g).column(i).statistics for k, i in at.items()}
            if st['xmin'].max < w or st['xmin'].min > e or st['ymin'].max < s or st['ymin'].min > n:
                continue
            t = f.read_row_group(g, columns=[*columns, 'bbox'])
            b = t['bbox'].combine_chunks()
            x, y = b.field('xmin'), b.field('ymin')
            t = t.filter(pc.and_(pc.and_(pc.greater(x, w), pc.less(x, e)), pc.and_(pc.greater(y, s), pc.less(y, n))))
            if keep and t.num_rows:
                t = keep(t)
            if t.num_rows:
                out.append(t)
        return out

    with ThreadPoolExecutor(6) as ex:
        got = [t for o in ex.map(one, files) for t in o]
    if not got:
        raise SystemExit(f'nothing read for {kind}')
    return pa.concat_tables(got)

"""Second opinion on js/mrms.js: read a NOAA MRMS .grib2.gz file with Python and compare every Florida cell.

  python3 -I dev/mrms-reference.py FILE.grib2.gz   (needs numpy, Pillow and node)
Get a file from https://noaa-mrms-pds.s3.amazonaws.com/?list-type=2&prefix=CONUS/MergedReflectivityQCComposite_00.50/YYYYMMDD/
"""
import gzip
import io
import os
import struct
import subprocess
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
path = os.path.abspath(sys.argv[1])
b = gzip.open(path).read()
p, sec = 16, {}
while b[p:p + 4] != b"7777":
    n, k = struct.unpack(">IB", b[p:p + 5])
    sec[k] = b[p:p + n]
    p += n
start = struct.unpack(">f", sec[5][11:15])[0]
if sec[5][19] == 0:  # no bits: one value everywhere, no picture (a day with no lightning)
    ref = np.full((3500, 7000), start)
else:
    a = np.array(Image.open(io.BytesIO(sec[7][5:]))).astype(int)
    if a.ndim == 3:
        a = a[..., 0] * 65536 + a[..., 1] * 256 + a[..., 2]
    ref = (start + a) / 10 ** struct.unpack(">H", sec[5][17:19])[0]
ref = ref[2250:3200, 3600:5350].astype("<f4")  # 32.5 to 23 N, 94 to 76.5 W

js = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "js", "mrms.js")
code = f"""import {{ readFile }} from 'node:fs/promises'; const {{ decodeMRMS }} = await import(process.argv[1]);
const g = await decodeMRMS(await readFile(process.argv[2])); process.stdout.write(Buffer.from(g.data.buffer));"""
out = subprocess.run(["node", "--input-type=module", "-e", code, "file://" + js, path], stdout=subprocess.PIPE, check=True).stdout
got = np.frombuffer(out, "<f4").reshape(ref.shape)
bad = int((np.abs(got - ref) > 1e-3).sum())
print(f"{ref.size:,} cells, {bad} differ; highest value {ref.max():.3f}")
sys.exit(bool(bad))

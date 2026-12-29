"""Did the whole chart arrive? Every file in its index.json, with the right size and content. Standard library only.

usage: python3 -I tools/chart/whole.py CHART_DIR      (exits 1 if anything is missing or damaged)
"""
import hashlib
import json
import os
import sys

folder = sys.argv[1]
try:
    index = json.load(open(os.path.join(folder, 'index.json')))
    names = {f'{n}.{v[0]}.bin': v for n, v in index['files'].items()} | {index['zones'][0]: (index['zones'][0].split('.')[1], None)}
    bad = 0 if index['files'] else 1
    for name, (digest, size, *_) in names.items():
        path = os.path.join(folder, name)
        b = open(path, 'rb').read() if os.path.exists(path) else b''
        bad += hashlib.sha1(b).hexdigest()[:8] != digest or size not in (None, len(b))
except Exception as e:  # noqa: BLE001 - whatever is wrong with it, it is not a chart
    sys.exit(f'NOT WHOLE: {folder}: {e!r}')
if bad:
    sys.exit(f'NOT WHOLE: {bad} of {len(names)} files missing or damaged in {folder}')
print(f'ok   {len(names)} files, made {index["made"]}')

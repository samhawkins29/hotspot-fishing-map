"""The depths that go with each week's sharp chart: pack them, check they arrived whole, put them on the site. Standard library only.

usage: python3 -I tools/chart/depths.py pack DATA_DIR DEPTHS_DIR     (after build_contours.py, cap_depths.py and build_dangers.py)
       python3 -I tools/chart/depths.py whole DEPTHS_DIR             (exits 1 if anything is missing or damaged)
       python3 -I tools/chart/depths.py put DEPTHS_DIR DATA_DIR      (exits 1 and changes nothing if it can't be used)

DEPTHS_DIR holds contours.json, charted-dangers.json, the s_ tiles of data/bathy and depths.json, which lists them with a fingerprint.
The repository keeps a copy of the same files. The site uses that one when there is no weekly set or it can't be used, also when it was
made for other b_ tiles (the averages) than the repository has now.
"""
import datetime
import hashlib
import json
import shutil
import sys
from pathlib import Path

FILES = ('contours.json', 'charted-dangers.json')


def digest(b):
    return hashlib.sha256(b).hexdigest()[:16]


def averages(index):
    """A fingerprint of the b_ tiles: the s_ tiles and the lines only fit the averages they were made from."""
    return digest(json.dumps(sorted(t['f'] for t in index['tiles'])).encode())


def pack(data, out):
    index = json.loads((data / 'bathy/index.json').read_text())
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    for p in [data / n for n in FILES] + [data / 'bathy' / t['f'] for t in index['safe']]:
        shutil.copy(p, out / p.name)
    (out / 'depths.json').write_text(json.dumps({
        'made': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d'), 'averages': averages(index), 'safe': index['safe'],
        'files': {p.name: digest(p.read_bytes()) for p in sorted(out.iterdir())}}, separators=(',', ':')))
    print(f'packed {len(index["safe"]) + len(FILES)} files')


def whole(folder):
    """The list in depths.json when every file is there and right, or stops."""
    try:
        info = json.loads((folder / 'depths.json').read_text())
        want = {*FILES, *(t['f'] for t in info['safe'])}
        if not info['safe'] or want != set(info['files']) or any('/' in n for n in want):
            sys.exit(f'NOT WHOLE: {folder}/depths.json does not list the right files')
        bad = [n for n, d in info['files'].items() if not (folder / n).is_file() or digest((folder / n).read_bytes()) != d]
    except Exception as e:  # noqa: BLE001 - whatever is wrong with it, it can't be used
        sys.exit(f'NOT WHOLE: {folder}: {e!r}')
    if bad:
        sys.exit(f'NOT WHOLE: {len(bad)} of {len(want)} files missing or damaged in {folder}')
    print(f'ok   {len(want)} depth files, made {info["made"]}')
    return info


def put(folder, data):
    info = whole(folder)
    path = data / 'bathy/index.json'
    index = json.loads(path.read_text())
    if averages(index) != info['averages']:
        sys.exit('NOT USED: made for other depth averages than the site has. The next weekly run makes new ones.')
    for old in (data / 'bathy').glob('s_*.bin'):
        old.unlink()
    for t in info['safe']:
        shutil.copy(folder / t['f'], data / 'bathy' / t['f'])
    for n in FILES:
        shutil.copy(folder / n, data / n)
    index['safe'] = info['safe']
    path.write_text(json.dumps(index, separators=(',', ':')))
    print('on the site')


if __name__ == '__main__':
    what, *dirs = sys.argv[1:]
    {'pack': pack, 'whole': whole, 'put': put}[what](*map(Path, dirs))

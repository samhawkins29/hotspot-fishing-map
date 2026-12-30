"""List a fingerprint of every data file in the site, so the app downloads only the ones that changed.

    python3 -I tools/data_files.py _site        # writes _site/data/files.json

The site is published again about every hour for new satellite data, and GitHub Pages then marks every file as new, even
the ones that are the same byte for byte. sw.js compares these fingerprints instead (docs/OFFLINE.md, "Only what
changed"). Run it last, when nothing in data/ changes any more.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

# relief pictures and depth tiles carry their own fingerprint in the name, so a changed one is a new file (NAMED in sw.js)
# the sharp chart's tiles do too, and sw.js serves those on its own
NAMED = re.compile(r'data/(west/)?(relief|bathy)/\w+_[0-9a-f]{6}\.(webp|bin)$|data/chart/.*[0-9a-f]{8}\.(bin|json)$')


def fingerprints(site: Path) -> dict:
    out = {}
    for p in sorted((site / 'data').rglob('*')):
        name = p.relative_to(site).as_posix()
        if p.is_file() and name != 'data/files.json' and not NAMED.match(name):
            # first 5 bytes of SHA-256, as fingerprint() in sw.js works out
            out[name] = hashlib.sha256(p.read_bytes()).hexdigest()[:10]
    return out


if __name__ == '__main__':
    site = Path(sys.argv[1])
    files = fingerprints(site)
    (site / 'data' / 'files.json').write_text(json.dumps(files, separators=(',', ':')))
    print(f'{len(files)} data files listed')

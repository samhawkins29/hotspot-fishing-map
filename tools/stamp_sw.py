#!/usr/bin/env python3
"""Put a code made from the app files into sw.js VERSION, so an update always reaches tablets (pages.yml runs this
on the site folder just before it is published). Standard library only.

  python3 -I tools/stamp_sw.py --site _site

The code changes when any file in SHELL_FILES or sw.js itself changes, and only then: a data-only update doesn't
make every tablet download the app again. Stops with an error when a listed file is missing, because tablets refuse
an update they can't get all of (saveShell in sw.js).
"""
import argparse, hashlib, os, re, sys


def stamp(site):
    path = os.path.join(site, "sw.js")
    src = open(path, encoding="utf8").read()
    names = re.findall(r"'([^']+)'", re.search(r"const SHELL_FILES = \[(.*?)\];", src, re.S).group(1))
    if not names:
        sys.exit("no SHELL_FILES in sw.js")
    h = hashlib.sha256(src.encode())
    missing = []
    for n in names:
        f = os.path.join(site, "index.html" if n == "./" else n)
        if not os.path.isfile(f):
            missing.append(n)
            continue
        with open(f, "rb") as fh:
            h.update(n.encode() + b"\0" + hashlib.sha256(fh.read()).digest())
    if missing:
        sys.exit(f"sw.js lists files that don't exist: {', '.join(missing)}")
    out, n = re.subn(r"^const VERSION = '([^']+)';", lambda m: f"const VERSION = '{m[1]}-{h.hexdigest()[:8]}';", src, count=1, flags=re.M)
    if n != 1:
        sys.exit("no VERSION line in sw.js")
    with open(path, "w", encoding="utf8") as fh:
        fh.write(out)
    return re.search(r"^const VERSION = '([^']+)'", out, re.M)[1]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", required=True)
    print("app version:", stamp(ap.parse_args().site))

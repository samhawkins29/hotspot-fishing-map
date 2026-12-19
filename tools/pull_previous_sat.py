#!/usr/bin/env python3
"""If today's satellite fetch failed, copy the last good data/sat from the live site
so a deploy never wipes out the data the app already had."""
import argparse, json, os, sys, urllib.request

ap = argparse.ArgumentParser()
ap.add_argument("--site", required=True)
ap.add_argument("--out", default="data/sat")
a = ap.parse_args()
base = a.site.rstrip("/") + "/data/sat/"
os.makedirs(a.out, exist_ok=True)


def get(name):
    with urllib.request.urlopen(base + name, timeout=120) as r:
        return r.read()


# stand-alone files outside the manifest (buoy wind, tide predictions): keep the last good copy
for extra in ("wind_latest.json", "tides_latest.json"):
    dest = os.path.join(a.out, extra)
    if not os.path.exists(dest):
        try:
            open(dest, "wb").write(get(extra))
            print("restored", extra)
        except Exception as e:
            print("skip", extra, e)

try:
    manifest = json.loads(get("manifest.json"))
except Exception as e:
    print("no previous manifest:", e)
    sys.exit(0)

mpath = os.path.join(a.out, "manifest.json")
fresh = json.load(open(mpath)) if os.path.exists(mpath) else None
if fresh is None:
    fresh = manifest
    wanted = list(manifest.get("products", {}))
else:
    # only bring back products the fresh run could not build
    wanted = [k for k in manifest.get("products", {}) if k not in fresh.get("products", {})]
    for k in wanted:
        fresh["products"][k] = manifest["products"][k]
files = set()
for k in wanted:
    for it in manifest["products"][k].get("items", []):
        for f in ("file", "age", "outline"):
            if it.get(f):
                files.add(it[f])
ok = 0
for f in sorted(files):
    dest = os.path.join(a.out, f)
    if os.path.exists(dest):
        continue
    try:
        open(dest, "wb").write(get(f))
        ok += 1
    except Exception as e:
        print("skip", f, e)
json.dump(fresh, open(mpath, "w"), indent=1)
print(f"restored {len(wanted)} products, {ok} files from the live site")

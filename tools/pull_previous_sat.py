#!/usr/bin/env python3
"""Keep the last good satellite data when today's download fails.

For every product (SST, chlorophyll, Gulf Stream, weedlines, ...) that this run could not build,
copy the last good copy back so a deploy never wipes out data the app already had. Sources, in order:
  1. the live site (--site), i.e. what the app is serving right now;
  2. a local cache of earlier builds (--cache, kept by actions/cache in the workflow), which still
     has products the live site lost after several failed runs in a row.
Old copies are restored as they are, with their real dates; the app labels them "out of date"
and does not use stale weedlines for scoring (js/satellite.js).
"""
import argparse, json, os, shutil, sys, urllib.request

ap = argparse.ArgumentParser()
ap.add_argument("--site", required=True)
ap.add_argument("--out", default="data/sat")
ap.add_argument("--cache", default="", help="folder with an earlier build's data/sat (optional)")
ap.add_argument("--sub", default="", help="w = the files west of Florida (data/sat/w/, docs/WEST.md)")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
base = a.site.rstrip("/") + "/data/sat/" + (a.sub.strip("/") + "/" if a.sub else "")


def live_get(name):
    with urllib.request.urlopen(base + name, timeout=120) as r:
        return r.read()


def cache_get(name):
    with open(os.path.join(a.cache, name), "rb") as f:
        return f.read()


sources = [("live site", live_get)]
if a.cache and os.path.isdir(a.cache):
    sources.append(("build cache", cache_get))


def fetch_any(name):
    """First source that has the file -> (bytes, source name); raises if none."""
    err = None
    for label, get in sources:
        try:
            return get(name), label
        except Exception as e:  # noqa: BLE001
            err = e
    raise err or FileNotFoundError(name)


# stand-alone files outside the manifest: keep the last good copy
for extra in ("wind_latest.json", "tides_latest.json", "redtide_latest.json", "forecast_latest.json", "outlook_latest.json", "bottom_latest.json"):
    dest = os.path.join(a.out, extra)
    if os.path.exists(dest):
        continue
    try:
        data, src = fetch_any(extra)
        open(dest, "wb").write(data)
        print("restored", extra, "from the", src)
    except Exception as e:  # noqa: BLE001
        print("skip", extra, e)

mpath = os.path.join(a.out, "manifest.json")
fresh = json.load(open(mpath)) if os.path.exists(mpath) else None

old = []  # (label, manifest, getter)
for label, get in sources:
    try:
        old.append((label, json.loads(get("manifest.json")), get))
    except Exception as e:  # noqa: BLE001
        print("no previous manifest from the", label, e)
if not old:
    sys.exit(0)

if fresh is None:
    fresh = {k: v for k, v in old[0][1].items() if k != "products"}
    fresh["products"] = {}
fresh.setdefault("products", {})
for k in ("grids", "encoding"):
    for _, m, _ in old:
        if k in m:
            for kk, vv in m[k].items():
                fresh.setdefault(k, {}).setdefault(kk, vv)

restored = 0
for label, m, get in old:
    for pid, prod in m.get("products", {}).items():
        if pid in fresh["products"]:
            continue
        if pid == "sargassum" and prod.get("version", 1) < 2:
            print(f"skip sargassum from the {label}: built by the old noisy method (Dec 19 2026)")
            continue
        prod = json.loads(json.dumps(prod))  # copy: optional extras may be dropped below
        try:
            for it in prod.get("items", []):
                for f in ("file", "age", "outline"):
                    name = it.get(f)
                    if not name:
                        continue
                    dest = os.path.join(a.out, name)
                    if os.path.exists(dest):
                        continue
                    try:
                        open(dest, "wb").write(get(name))
                    except Exception:  # noqa: BLE001
                        if f == "file":
                            raise
                        it.pop(f)  # age map / cloud outline are optional extras
        except Exception as e:  # noqa: BLE001
            print(f"skip {pid} from the {label}: {e}")
            continue
        fresh["products"][pid] = prod
        last = (prod.get("items") or [{}])[-1].get("date", "?")
        print(f"restored {pid} (newest {last}) from the {label}")
        restored += 1

json.dump(fresh, open(mpath, "w"), indent=1)
print(f"restored {restored} products")

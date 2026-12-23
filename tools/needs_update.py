#!/usr/bin/env python3
"""Print "true" when a scheduled build has something to publish, else "false" (used by pages.yml).

True when NOAA has a newer GOES-19 satellite hour than the live site, when the live data was built over
--max-age-min ago (forecast, buoys and tides need refreshing too), when the live site is not --commit,
or when anything can't be checked. Standard library only.
"""
import argparse, datetime as dt, json, re, sys, urllib.request

BUCKET = "https://noaa-goes19.s3.amazonaws.com"
UTC = dt.timezone.utc


def get(url):
    req = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode()


def parse(t):
    return dt.datetime.strptime(t, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def newest_goes_hour(now):
    for h in range(4):
        t = now - dt.timedelta(hours=h)
        xml = get(f"{BUCKET}/?list-type=2&prefix=ABI-L2-SSTF/{t:%Y/%j/%H}/")
        if re.search(r"<Key>[^<]+\.nc</Key>", xml):
            return t.replace(minute=0, second=0, microsecond=0)
    return None


def reason(site, commit, max_age_min, now):
    """Why to build, or None when the live site is up to date."""
    live = get(site + "build.txt").strip()
    if commit and live != commit:
        return f"live site is {live[:7]}, not {commit[:7]}"
    m = json.loads(get(site + "data/sat/manifest.json"))
    age = (now - parse(m["generated"])).total_seconds() / 60
    if age > max_age_min:
        return f"live data was built {age:.0f} min ago"
    have = parse(m["products"]["sst_latest"]["items"][0]["time"])
    newest = newest_goes_hour(now)
    if newest and newest > have:
        return f"NOAA has {newest:%H}:00 UTC, live has {have:%H:%M} UTC"
    return None


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", required=True)
    ap.add_argument("--commit", default="")
    ap.add_argument("--max-age-min", type=float, default=100)
    a = ap.parse_args()
    try:
        why = reason(a.site.rstrip("/") + "/", a.commit, a.max_age_min, dt.datetime.now(UTC))
    except Exception as e:  # noqa: BLE001
        why = f"could not check ({e})"
    print("build:" if why else "skip:", why or "live site already has the newest hour", file=sys.stderr)
    print("true" if why else "false")

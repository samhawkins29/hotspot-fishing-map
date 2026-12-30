#!/usr/bin/env python3
"""Is every live data feed still being refreshed? (.github/workflows/feed-alarm.yml, twice a day.) Standard library only.

A feed that fails is replaced by its last good copy, so the site keeps working and the build stays green. That also
means nobody notices. This looks at
the dates in the live files and keeps one GitHub issue open, listing every feed that is overdue. It closes the issue
when they are all back. GitHub emails the repository's owner about both.

  python3 -I tools/check_feeds.py --site https://samhawkins29.github.io/hotspot-fishing-map/            # just look
  ... --issue                                                                                       # and report
"""
import argparse, datetime as dt, json, os, sys, urllib.request

UTC = dt.timezone.utc
TITLE = "Data feeds that stopped updating"
# Hours before a feed counts as overdue: its normal delay plus a day or two, so one bad day at NOAA stays quiet.
PRODUCTS = {  # in data/sat/manifest.json: age of the newest item
    "sst_latest": (24, "Water temp, latest hourly"),
    "sst_blend": (120, "Water temp, cloud-free daily"),
    # not sst_pass: NOAA retired that dataset (docs/DATA-SOURCES.md), the site keeps the last one from Dec 16 2026
    "chl": (168, "Water color"),
    "breaks": (24, "Temperature breaks"),
    "gulfstream": (168, "Gulf Stream"),
    "sargassum": (168, "Weed lines"),
    "currents": (48, "Currents"),
    "height": (48, "Sea surface height"),
}
FILES = {  # own files: when they were built
    "data/sat/wind_latest.json": (12, "Buoy wind and seas"),
    "data/sat/forecast_latest.json": (12, "Marine forecast"),
    "data/sat/tides_latest.json": (72, "Tides"),
    "data/sat/redtide_latest.json": (72, "Red tide samples"),
    "data/sat/outlook_latest.json": (48, "Long-range wind and seas"),
    "data/sat/bottom_latest.json": (48, "Bottom temperature"),
    # the Gulf west of Florida (docs/WEST.md)
    "data/sat/w/manifest.json": (24, "Satellite data west of Florida"),
    "data/sat/w/wind_latest.json": (24, "Buoy wind and seas west of Florida"),
    "data/sat/w/forecast_latest.json": (12, "Marine forecast west of Florida"),
    "data/sat/w/tides_latest.json": (72, "Tides west of Florida"),
    "data/fish-rules.json": (72, "Fishing rules (FWC and NOAA)"),
    "data/chart/index.json": (240, "Sharp chart (weekly, see the last run of chart.yml)"),
}


def parse(t):
    d = dt.datetime.fromisoformat(t.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=UTC)


def overdue(get, now):
    """get(path) -> parsed JSON (raises when it can't be read). -> [(label, what is wrong)]"""
    bad = []

    def look(label, limit, when):
        age = (now - when).total_seconds() / 3600
        if age > limit:
            bad.append((label, f"newest is from {when:%b} {when.day}, {age / 24:.1f} days ago (expected within {limit / 24:g} days)"))

    try:
        products = get("data/sat/manifest.json")["products"]
    except Exception as e:  # noqa: BLE001
        products = None
        bad.append(("Satellite file list", f"could not be read: {e}"))
    if products is not None:
        for pid, (limit, label) in PRODUCTS.items():
            times = [i.get("time") or i.get("date") for i in products.get(pid, {}).get("items", [])]
            times = [parse(t) for t in times if t]
            look(label, limit, max(times)) if times else bad.append((label, "missing from the site"))
    for path, (limit, label) in FILES.items():
        try:
            d = get(path)
            look(label, limit, parse(d.get("generated") or d["made"]))
        except Exception as e:  # noqa: BLE001
            bad.append((label, f"could not be read: {e}"))
    return bad


def live(site):
    def get(path):
        req = urllib.request.Request(site.rstrip("/") + "/" + path, headers={"Cache-Control": "no-cache"})
        for i in range(3):
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    return json.load(r)
            except OSError:
                if i == 2:
                    raise
    return get


def api(method, path, body=None):
    req = urllib.request.Request(f"{os.environ['GITHUB_API_URL']}/repos/{os.environ['GITHUB_REPOSITORY']}/{path}", method=method,
                                 data=None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": f"Bearer {os.environ['GH_TOKEN']}", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or "null")


def report(bad, api):
    """One open issue at most; a comment only when the list of overdue feeds changes."""
    mine = [i for i in api("GET", "issues?state=open&creator=app/github-actions&per_page=100") if i["title"] == TITLE]
    issue = mine[0] if mine else None
    names = "<!-- feeds: " + "; ".join(sorted(n for n, _ in bad)) + " -->"
    text = "These feeds stopped getting new data. The app keeps showing the last good copy with its real date.\n\n" + \
        "\n".join(f"- **{n}**: {why}" for n, why in bad) + "\n\nWhere each one comes from: docs/DATA-SOURCES.md. " + names
    if not bad:
        if issue:
            api("POST", f"issues/{issue['number']}/comments", {"body": "Every feed is updating again."})
            api("PATCH", f"issues/{issue['number']}", {"state": "closed"})
            return "closed"
        return "nothing to report"
    if not issue:
        api("POST", "issues", {"title": TITLE, "body": text})
        return "opened"
    if names in (issue["body"] or ""):
        return "already reported"
    api("PATCH", f"issues/{issue['number']}", {"body": text})
    api("POST", f"issues/{issue['number']}/comments", {"body": "The list changed:\n\n" + "\n".join(f"- **{n}**: {why}" for n, why in bad)})
    return "updated"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", required=True)
    ap.add_argument("--issue", action="store_true", help="open, update or close the GitHub issue")
    a = ap.parse_args()
    found = overdue(live(a.site), dt.datetime.now(UTC))
    for n, why in found:
        print(f"OVERDUE {n}: {why}")
    print(f"{len(found)} of {len(PRODUCTS) + len(FILES)} feeds overdue")
    if a.issue:
        print("issue:", report(found, api))
    sys.exit(0)

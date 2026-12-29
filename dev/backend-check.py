"""Version stamp (tools/stamp_sw.py) and feed alarm (tools/check_feeds.py): python3 -I dev/backend-check.py"""
import datetime as dt, os, sys, tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
from check_feeds import FILES, PRODUCTS, overdue, report  # noqa: E402
from stamp_sw import stamp  # noqa: E402

UTC = dt.timezone.utc


def site(js, data="1", sw="const VERSION = 'v1';\nconst SHELL_FILES = [\n  './',\n  'js/a.js',\n];\n"):
    d = tempfile.mkdtemp()
    os.mkdir(d + "/js")
    for name, text in (("sw.js", sw), ("index.html", "hi"), ("js/a.js", js), ("data.json", data)):
        if text is not None:
            open(f"{d}/{name}", "w").write(text)
    return d


a = stamp(site("one"))
assert a.startswith("v1-") and len(a) == 11, a
assert stamp(site("one", data="2")) == a, "a data-only update must keep the version"
assert stamp(site("two")) != a, "changed app code must change the version"
try:
    stamp(site(None))
    raise AssertionError("a missing app file must stop the deploy")
except SystemExit as e:
    assert "js/a.js" in str(e)

now = dt.datetime(2026, 12, 24, 12, tzinfo=UTC)
iso = lambda h: (now - dt.timedelta(hours=h)).isoformat().replace("+00:00", "Z")


def feeds(ages, gone=()):
    files = {p: {"generated": iso(ages.get(p, 1))} for p in FILES if p not in gone}
    files["data/sat/manifest.json"] = {"products": {k: {"items": [{"time": iso(900)}, {"time": iso(ages.get(k, 1))}]} for k in PRODUCTS if k not in gone}}
    return lambda p: files[p]


assert overdue(feeds({}), now) == []
assert [n for n, _ in overdue(feeds({"chl": 200, "data/fish-rules.json": 100}), now)] == ["Water color", "Fishing rules (FWC and NOAA)"]
assert len(overdue(feeds({}, gone=("chl", "data/sat/tides_latest.json")), now)) == 2


class GitHub:
    def __init__(self): self.issues, self.comments = [], 0
    def __call__(self, method, path, body=None):
        if method == "GET": return [i for i in self.issues if i["state"] == "open"]
        if path == "issues": self.issues.append({"number": 1, "state": "open", **body})
        elif path.endswith("/comments"): self.comments += 1
        else: self.issues[0].update(body)


gh, one, two = GitHub(), [("Tides", "old")], [("Tides", "old"), ("Chart", "old")]
assert [report(b, gh) for b in ([], one, one, two, [], [])] == ["nothing to report", "opened", "already reported", "updated", "closed", "nothing to report"]
assert gh.comments == 2
print("backend checks passed")

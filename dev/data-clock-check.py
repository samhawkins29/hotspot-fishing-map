"""Data clock rounds against a made-up GitHub: python3 dev/data-clock-check.py"""
import datetime as dt, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
from data_clock import tick

NOW = dt.datetime(2026, 12, 24, 14, 0, tzinfo=dt.timezone.utc)
fails = 0


def case(name, want, waited=20, pages=("completed",), rounds=((5, "in_progress"),), why="NOAA has 13:00", broken=()):
    global fails
    def api(path, body=None):
        if any(b in path for b in broken):
            raise OSError("503")
        if body is not None:
            return None
        if path == "actions/runs/5":
            return {"run_started_at": (NOW - dt.timedelta(minutes=waited)).strftime("%Y-%m-%dT%H:%M:%SZ")}
        rs = [(1, s) for s in pages] if "pages.yml" in path else rounds
        return {"workflow_runs": [{"id": i, "status": s} for i, s in rs]}
    got = tick("5", api, (lambda: why) if not callable(why) else why, NOW, say=lambda *_: None)
    ok = got == want
    fails += not ok
    print("ok  " if ok else "FAIL", name, "" if ok else f"got {got}")


P, C = "pages.yml", "data-clock.yml"
def boom(): raise ValueError("site down")
case("new data: updates the site and goes on", [P, C])
case("nothing new: just goes on", [C], why=None)
case("an update is already running: no second one", [C], pages=("in_progress", "completed"))
case("no wait timer: updates once, never spins", [P], waited=0.5)
case("a newer round is waiting: leaves the clock to it", [P], rounds=((6, "waiting"), (5, "in_progress")))
case("a newer round that ended doesn't count", [P, C], rounds=((6, "completed"), (5, "in_progress")))
case("of two rounds only the newer goes on (older one here)", [P, C], rounds=((5, "in_progress"), (4, "waiting")))
case("a failed check doesn't stop the clock", [C], why=boom)
case("a failed start doesn't stop the clock", [C], broken=("pages.yml/dispatches",))
print("all passed" if not fails else f"{fails} failed")
sys.exit(bool(fails))

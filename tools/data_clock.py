#!/usr/bin/env python3
"""One round of the data clock (.github/workflows/data-clock.yml): start a site update when there is
something new to publish, then start the next round. Standard library only.

- No round is started when this one hardly waited: the wait timer is missing, and the clock would spin.
- When a newer round is already waiting (the hourly restart), this one ends and leaves the clock to it,
  so there is only ever one.
"""
import argparse, datetime as dt, json, os, sys, time, urllib.request

UTC = dt.timezone.utc
MIN_WAIT_MIN = 10
DONE = "completed"


def api(path, body=None):
    req = urllib.request.Request(f"{os.environ['GITHUB_API_URL']}/repos/{os.environ['GITHUB_REPOSITORY']}/{path}",
                                 data=None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": f"Bearer {os.environ['GH_TOKEN']}", "Accept": "application/vnd.github+json"})
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read()
            return json.loads(raw) if raw else None
        except OSError as e:
            if i == 3:
                raise
            print(f"{path}: {e}, trying again", file=sys.stderr)
            time.sleep(5 * (i + 1))


def tick(run_id, api, why, now, say=print):
    """why() -> reason to publish, or None. Returns what was started: a list of workflow files."""
    started = []
    start = lambda wf: (api(f"actions/workflows/{wf}/dispatches", {"ref": "main"}), started.append(wf))
    me = api(f"actions/runs/{run_id}")
    waited = (now - dt.datetime.fromisoformat(me["run_started_at"].replace("Z", "+00:00"))).total_seconds() / 60
    try:
        busy = any(r["status"] != DONE for r in api("actions/workflows/pages.yml/runs?per_page=10")["workflow_runs"])
        reason = None if busy else why()
        say("A site update is already running." if busy else f"Starting a site update: {reason}" if reason else "Nothing new to publish.")
        if reason:
            start("pages.yml")
    except Exception as e:  # noqa: BLE001  one bad round must not stop the clock
        say(f"::warning::Could not check or start a site update: {e}")
    if waited < MIN_WAIT_MIN:
        say(f"::warning::This round waited only {waited:.0f} min, so the clock stops here. Set a 20 minute wait timer: Settings > Environments > data-clock.")
        return started
    rounds = api("actions/workflows/data-clock.yml/runs?per_page=20")["workflow_runs"]
    if any(r["id"] > int(run_id) and r["status"] != DONE for r in rounds):
        say("A newer round is already waiting; it keeps the clock going.")
        return started
    start("data-clock.yml")
    say("Next round started.")
    return started


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from needs_update import reason
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", required=True)
    a = ap.parse_args()
    now = dt.datetime.now(UTC)
    # no commit check: this round started before its wait, so main may have moved on since
    tick(os.environ["GITHUB_RUN_ID"], api, lambda: reason(a.site.rstrip("/") + "/", "", 100, now), now)

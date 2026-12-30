#!/usr/bin/env python3
"""Ramp fees, hours and warnings for the Keys and Miami-Dade, from the pages of the city, county or park that runs each ramp.

    python3 -I tools/keys_2026_12/ramps.py      safe to run again

Writes data/ramp-extras.json (which tools/build_ramps.py reads at the next full rebuild) and the same fields in data/ramps.json,
so the distances by water don't have to be worked out again. Each fee was read twice, the second time by someone who didn't write it down.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DAY = "read 2026-12-29"
MAR = ("https://www.ci.marathon.fl.us/departments/marina/public_boat_ramps.php", {"isFeeRequired": "Yes", "FeeAmount": 60, "Rate": "round trip, plus $25 a day to park. Free for Marathon and Key Colony Beach residents"})
MDC = "https://www.miamidade.gov/parks/"
GUIDE = "https://gis.myfwc.com/boating_guides/Florida_Keys/pages/boat_ramps/"
EVER = "https://www.nps.gov/ever/learn/management/compendium.htm"
# FWC id: (name, page, fields to correct, fish cleaning, warning, note)
RAMPS = {
    "MO00019ZQ": ("City of Marathon 33rd Street Boat Ramp", *MAR, None, None, f"City of Marathon ({DAY}): $30 to launch and $30 to retrieve, trailer parking $25 a day, open 24/7, no overnight parking. FWC lists no fee."),
    "MO00008UN": ("Crawl Key (Mile Marker 54) Public Boat Ramp", *MAR, None, None, f"The city calls it The Quay, mile marker 54; matched by mile marker. Same fees as 33rd Street ({DAY})."),
    "MO00455TF": ("North Marathon Shores (Dodge Lake)", *MAR, None, None, f"The city calls it Harbor Drive, behind the airport; matched by place. Same fees as 33rd Street ({DAY})."),
    "MO00466NC": ("Plantation Yacht Harbor Marina at Founders Park", "https://www.islamorada.fl.us/286/Plantation-Yacht-Harbor-Marina", {"FeeAmount": 60, "Rate": "round trip ($30 each way). Free for Islamorada residents"}, None, None,
                  f"Village of Islamorada ({DAY}). FWC still lists $40."),
    "MO00350CA": ("Harry Harris County Park", "https://www.monroecounty-fl.gov/1366/Tavernier-Harry-Harris-Park", {"FeeAmount": 40, "Rate": "on weekends, $60 on holiday weekends and mini-season, plus $15 a vehicle. Free for county residents"}, None, None,
                  f"Monroe County ({DAY})."),
    "MI00141FL": ("Herbert Hoover Homestead Bayfront Park", MDC + "homestead-bayfront.asp", {"FeeAmount": 20, "Rate": "on weekdays, $30 Friday to Sunday and holidays"}, None, None,
                  f"Miami-Dade Parks ({DAY}). The same page also shows older $17 and $24 rates lower down."),
    "MI00034XS": ("Matheson Hammock County Park", MDC + "matheson-marina.asp", {"FeeAmount": 20, "Rate": "plus tax Monday to Thursday, $30 Friday to Sunday and holidays"}, None, None, f"Miami-Dade Parks ({DAY})."),
    "MI00090QV": ("Bill Bird Marina - Haulover", MDC + "haulover.asp", {"FeeAmount": 20, "Rate": "plus tax on weekdays, $30 Friday to Sunday and holidays", "Hours": "24 Hours"}, True,
                  "The gate can close on weekends and holidays when the lot is full. Go early.", f"Miami-Dade Parks ({DAY}): ramps open 24 hours, fish cleaning area. FWC lists $17 and 6 AM to 10 PM."),
    "MI00170NU": ("Pelican Harbor Park", MDC + "pelican-harbor.asp", None, True, None, f"Miami-Dade Parks lists a fish cleaning area ({DAY}). The page says a fee applies but not how much; the $17 is FWC's and may be old."),
    "MO00651GV": ("Everglades National Park - Flamingo Marina - Bay Side", EVER, None, None,
                  "Before you launch: everyone running a motor boat in the park must carry the free Everglades boater course certificate. Snake Bight is push pole, paddle or electric motor only, outside its marked channels.",
                  f"Everglades Superintendent's Compendium 2026 ({DAY})."),
    "MO00516SB": ("Cudjoe Key / Blimp Road", GUIDE + "blimp_road/index.html", None, None, "FWC says it can't be used at every tide. Go near high tide.", "FWC boating guide, surveyed about 2010."),
    "MO00541NE": ("Koehn Avenue", GUIDE + "koehn_ave/index.html", None, None, "FWC says it can't be used at every tide. Go near high tide.", "FWC boating guide, surveyed about 2010."),
    "MO00218IV": ("Shark Key Wayside Park", GUIDE + "shark_key_wayside/index.html", None, None, "FWC calls it a hard ramp if you are new to backing a trailer.", "FWC boating guide, surveyed about 2010."),
}


def main():
    p1, p2 = (os.path.join(ROOT, "data", n) for n in ("ramp-extras.json", "ramps.json"))
    t1, t2 = (open(p, encoding="utf-8").read() for p in (p1, p2))
    ex, ramps = json.loads(t1), json.loads(t2)
    by = {r["id"]: r for r in ramps["ramps"]}
    ex["ramps"] = [r for r in ex["ramps"] if r.get("fwc_id") not in RAMPS]
    for i, (name, url, fix, clean, warn, note) in RAMPS.items():
        r = by[i]
        ex["ramps"].append({"fwc_id": i, "name": name, "washdown": None, "fish_cleaning": clean, **({"fix": fix} if fix else {}), **({"status_note": warn} if warn else {}), "source": url, "note": note})
        for k, v in (fix or {}).items():
            r[{"isFeeRequired": "fee", "FeeAmount": "feeAmt", "Rate": "rate", "Hours": "hours"}[k]] = v
        r["fishClean"], r["note2"], r["extraSrc"] = clean, warn, url
    for p, t, d in ((p1, t1, ex), (p2, t2, ramps)):
        kw = {"indent": len(t.split("\n")[1]) - len(t.split("\n")[1].lstrip())} if t[1] == "\n" else {"separators": (",", ":")} if '": ' not in t[:60] else {}
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, ensure_ascii=False, **kw) + ("\n" if t.endswith("\n") else ""))
    print(len(RAMPS), "ramps written")


if __name__ == "__main__":
    main()

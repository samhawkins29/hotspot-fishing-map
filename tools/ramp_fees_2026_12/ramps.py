#!/usr/bin/env python3
"""Ramp fees and closures outside the Keys, from the page of the city, county or park that runs each ramp.

    python3 -I tools/ramp_fees_2026_12/ramps.py      safe to run again

Writes data/ramp-extras.json (which tools/build_ramps.py reads at the next full rebuild) and the same fields in data/ramps.json,
so the distances by water don't have to be worked out again. Fees were read twice. The Keys and Miami-Dade are in tools/keys_2026_12/ramps.py.
README.md lists what was checked and right, and what is still unknown.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DAY = "read 2026-12-30"
PIN, KNOW = "https://pinellas.gov/boat-ramp-parking", "https://pinellas.gov/county-parks-know-before-you-go/"
COL = "https://www.collierparks.com/Parks-and-Beaches/Boat-Parks/Boat-Ramp-Permits"
PBC = "https://discover.pbc.gov/parks/Amenities/Boat-trailer-parking-permit.aspx"
CAPE = "https://www.capecoral.gov/departments/parks_recreation/park_services/boat_ramps_parking.php"
CANA = "https://www.nps.gov/cana/planyourvisit/fees.htm"
CIT = "https://www.citruscounty.gov/departments/community_services/parks_recreation/boat_ramps_piers/boat_ramp_launch_fees/index.php"


def fee(amount, rate):
    return {"isFeeRequired": "Yes", "FeeAmount": amount, "Rate": rate}


P12 = fee(12, "per day")
C10 = fee(10, "per day to launch")
B15 = fee(15, "plus tax per day for the trailer")
N25 = fee(25, "per vehicle, good for 7 days")
PN = f"Pinellas County ({DAY}): $12 a day since December 1, 2026."
CN = f"Collier County ({DAY}): $10 a day to launch a motor boat, all county boat parks."
BN = f"Palm Beach County ({DAY}): $15 plus tax a day since October 1, 2025."
NN = f"Canaveral National Seashore ({DAY})."

# FWC id: (page, fields to correct, other fields for ramp-extras.json, note)
RAMPS = {
    "PI101003GF": (PIN, P12, {"status_note": f"Pinellas County says floating docks 2 and 3 are out of service ({DAY})."}, PN),
    "PI101005FD": (PIN, P12, {"status_note": f"Dock work closes about half the ramps at a time, a month each, and few docks are in use. Pinellas County expects all of it open by early 2027 ({DAY}). Allow extra time."}, PN + " Work: " + KNOW),
    "PI101011MN": (PIN, P12, {}, PN),
    "PI101000JK": (PIN, P12, {}, PN),
    "PI101021EK": (PIN, P12, {}, PN + " Closed for repairs, county expects it open in early 2027."),
    "PI30003RG": (None, P12, {}, None),  # keeps the page that lists its rinse area
    "PI00944RV": ("https://www.dunedin.gov/News-articles/2026/City-Commission-Meeting-Recap-December-17-2026", fee(60, "per launch day from January 1, 2027. Yearly pass for Dunedin residents only"), {},
                  f"City of Dunedin ({DAY}). Still closed since the 2024 hurricanes, no reopening date."),
    "PI00662HL": ("https://myclearwater.com/Parking-Transportation/Seminole-Boat-Ramp-Parking", fee(20, "per day for truck and trailer"), {}, f"City of Clearwater ({DAY})."),
    "CO00212ZA": (COL, C10, {}, CN), "CO00340ZM": (COL, C10, {}, CN), "CO00240SB": (COL, C10, {}, CN), "CO70001AB": (COL, C10, {}, CN), "CO75812RP": (COL, C10, {}, CN),
    "CO00646SJ": ("https://naplesgov.com/cdw/page/naples-landings-park-and-boat-launch", fee(5, "per hour at the meter, 8 AM to 6 PM"), {}, f"City of Naples ({DAY}). The page doesn't say if trailers pay a different rate."),
    "PB00766HK": (PBC, B15, {}, BN), "PB00685ZW": (PBC, B15, {}, BN), "PB00549VG": (PBC, B15, {}, BN), "BW57038RB": (PBC, B15, {}, BN), "PB00241QA": (PBC, B15, {}, BN), "PB64244UY": (PBC, B15, {}, BN), "PB00277MU": (PBC.replace("Amenities/Boat-trailer-parking-permit", "Locations/Phil-Foster"), B15, {"fish_cleaning": True}, BN + " Four fish cleaning stations."),
    "PB00386OM": ("https://boynton-beach.org/378/Locations-Fees", fee(3.5, "per hour for the trailer space, $35 a day at most"), {}, f"City of Boynton Beach ({DAY})."),
    "LE0041": (CAPE, fee(15, "per day for the trailer"), {}, f"City of Cape Coral ({DAY})."),
    "VO00414CL": (CANA, N25, {}, NN), "VO00099CU": (CANA, N25, {}, NN), "BV70004SD": (CANA, N25, {}, NN),
    "CI30003RG": (CIT, C10, {}, f"Citrus County ({DAY}). FWC lists the $10 but says no fee."),
    "ES00296RU": ("https://myescambia.com/our-services/natural-resources-management/marine-resources/boating-information", {},
                  {"status_note": f"Escambia County's page says this ramp is closed for repairs until further notice, FWC lists it as open ({DAY}). Check with the county before you tow."},
                  "The county page has no date. A one-week closure in March 2026 was reported, so the notice may be old."),
    "LV00039HS": ("https://www.chronicleonline.com/weeklies/levy_county_citizen/lifestyles/cedar-key-s-number-4-boat-ramp-to-temporarily-close-for-repairs/article_12145cc8-66c2-5c50-8975-1c44b9994898.html", {},
                  {"closed_from": "2027-01-04", "closed_until": "2027-03-05", "status_note": "Levy County closes this ramp and its parking on January 4, 2027 for about 60 days, reopening in early March if the work goes to plan. Call 352-486-5127 before you go."},
                  f"County announcement of December 16, 2026 in the Citrus County Chronicle ({DAY}). The end date is our count of 60 days."),
}
FIX = {"isFeeRequired": "fee", "FeeAmount": "feeAmt", "Rate": "rate"}
EXTRA = {"status_note": "note2", "closed_until": "closedUntil", "closed_from": "closedFrom", "fish_cleaning": "fishClean"}


def main():
    p1, p2 = (os.path.join(ROOT, "data", n) for n in ("ramp-extras.json", "ramps.json"))
    t1, t2 = (open(p, encoding="utf-8").read() for p in (p1, p2))
    ex, ramps = json.loads(t1), json.loads(t2)
    by, old = {r["id"]: r for r in ramps["ramps"]}, {r.get("fwc_id"): r for r in ex["ramps"]}
    for i, (url, fix, extra, note) in RAMPS.items():
        r, e = by[i], old.get(i)
        if not e:
            e = {"fwc_id": i, "name": r["name"], "washdown": None}
            ex["ramps"].append(e)
        if fix:
            e["fix"] = {**e.get("fix", {}), **fix}
        e.update(extra)
        if url:
            e["source"] = r["extraSrc"] = url
        if note:
            e["note"] = note
        for k, v in fix.items():
            r[FIX[k]] = v
        for k, v in extra.items():
            r[EXTRA[k]] = v
    for p, t, d in ((p1, t1, ex), (p2, t2, ramps)):
        kw = {"indent": 1} if t[1] == "\n" else {"separators": (",", ":")} if '": ' not in t[:60] else {}
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, ensure_ascii=False, **kw) + ("\n" if t.endswith("\n") else ""))
    print(len(RAMPS), "ramps written")


if __name__ == "__main__":
    main()

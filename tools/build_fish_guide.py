#!/usr/bin/env python3
"""Refresh the source list inside data/fish-guide.json (labels, links and A to F grades).

The `fish` part of data/fish-guide.json is hand-kept: where each fish is by month and region, the water temperature,
what it wants and what to look for. Every line names its sources. This tool never touches those lines; it rebuilds the
`sources` table beside them from data/source-reviews.json, data/source-grades.json and the graded tips, so the fish card
can show a name, a link and a grade without loading those files.

Run:   python3 -I tools/build_fish_guide.py            # after tools/grade_sources.py and tools/grade_tips.py
       python3 -I tools/build_fish_guide.py --check    # exit 1 if the table is out of date
"""
import json
import os
import re
import sys

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
OUT = os.path.join(DATA, "fish-guide.json")


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


# agencies and universities show by name; the link goes to the page itself
ORGS = [("Angler survey 2015-2025", r"NOAA angler survey"), ("Longline logbooks 1992-2005", r"NOAA longline"), ("Lagoon net hauls 1997-2017", r"FWC net hauls"),
        ("FWC", r"FWC|Florida Fish and Wildlife"), ("Florida Museum", r"Florida Museum"), ("FishBase", r"FishBase"), ("GCOOS", r"GCOOS"),
        ("ASMFC", r"ASMFC"), ("GSMFC", r"GSMFC"), ("ICCAT manual", r"ICCAT"), ("Gulf Council", r"Gulf Council"), ("GCFI 2007", r"Gulf and Caribbean"),
        ("South Atlantic Council", r"SAFMC|South Atlantic Fishery"), ("SC DNR", r"SC DNR|South Carolina DNR"), ("Diver counts 2014-2024", r"NOAA / FWC / NPS diver"),
        ("NOAA", r"NOAA"), ("National Park Service", r"National Park"), ("USGS", r"USGS"), ("Trap survey 2016-2022", r"SERFS"), ("Texas Parks and Wildlife", r"Texas Parks"),
        ("Louisiana Sea Grant", r"Louisiana Sea"), ("Louisiana Wildlife and Fisheries", r"Louisiana Dep"), ("Bonefish & Tarpon Trust", r"Bonefish &"),
        ("Dry Tortugas tagging", r"Tagged groupers"), ("Aquaculture center pinfish profile", r"Southern Regional"), ("MARMAP 2007", r"MARMAP"),
        *((m, m) for m in ("Great Days Outdoors", "Hot Spots Charters", "Outdoor Life", "Florida Sportsman", "Florida Sport Fishing TV", "Florida Insider Fishing Report", "Sport Fishing", "Salt Water Sportsman", "Marlin Magazine", "Visit Panama City Beach", "Louisiana Sportsman", "Mississippi Sportsman", "Texas Saltwater Fishing Magazine",
                          "Game & Fish", "Night Hawk Publications", "Destin Fishing Rodeo"))]


def study_label(title, kind):
    """The agency's name, or 'Farmer 2017' for a study."""
    for name, start in ORGS:
        if re.match(start, title):
            return name
    year = re.search(r"\b(19|20)\d\d\b", title)
    author = re.match(r"(Maki )?[\w'\u00c0-\u017f-]+", title).group(0)
    return f"{author} {year.group(0)}" if year else author


def tip_table():
    """Every tip's credit line and link: the captain's name, or the forum, club or store."""
    captains, community = load("expert-tips.json"), load("community-tips.json")
    people = {e["id"]: e["name"] for e in captains["experts"]}
    posters = {p["id"]: p for p in community["posters"]}
    homes = {c["id"]: c["name"] for c in community["communities"]}
    links = {s["id"]: s.get("url") for d in (captains, community) for s in d["sources"]}
    out = {}
    for t in captains["tips"]:
        out[t["id"]] = (people[t["expert_id"]], links.get(t["source_ids"][0]))
    for t in community["tips"]:
        p = posters[t["poster_id"]]
        out[t["id"]] = (f"{p.get('name') or p['handle']}, {homes[p['community_ids'][0]]}", links.get(t["source_ids"][0]))
    return out


def build(guide):
    reviews, grades = load("source-reviews.json")["sources"], load("source-grades.json")["sources"]
    tips, tip_grades = tip_table(), load("tip-grades.json")["tips"]
    used = sorted({s for f in guide["fish"].values() for lines in f.values() for e in lines for s in e["src"]})
    out = {}
    for s in used:
        if s.startswith("tip:"):
            (label, url), grade = tips[s[4:]], tip_grades[s[4:]]["grade"]
        else:
            label, url, grade = study_label(reviews[s]["title"], reviews[s]["kind"]), reviews[s].get("url"), grades[s]["grade"]
        out[s] = {"label": label, **({"url": url} if url else {}), "grade": grade}
    return out


def dump(guide):
    """One line per entry, so a change to one line of one fish is one line in the diff."""
    row = lambda v: json.dumps(v, ensure_ascii=False)
    fish = []
    for i, f in guide["fish"].items():
        parts = [f'      {row(k)}: [\n' + ",\n".join("        " + row(e) for e in v) + "\n      ]" for k, v in f.items()]
        fish.append(f"    {row(i)}: " + ("{\n" + ",\n".join(parts) + "\n    }" if parts else "{}"))
    src = [f"    {row(k)}: {row(v)}" for k, v in guide["sources"].items()]
    return ('{\n  "about": ' + row(guide["about"]) + ',\n  "fish": {\n' + ",\n".join(fish) + '\n  },\n  "sources": {\n' + ",\n".join(src) + "\n  }\n}\n")


def main():
    guide = load("fish-guide.json")
    guide["sources"] = build(guide)
    text = dump(guide)
    with open(OUT, encoding="utf-8") as f:
        same = f.read() == text
    if "--check" in sys.argv:
        print("fish guide sources are up to date" if same else "data/fish-guide.json is out of date: run tools/build_fish_guide.py")
        sys.exit(0 if same else 1)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"{len(guide['fish'])} fish, {sum(len(v) for f in guide['fish'].values() for v in f.values())} lines, {len(guide['sources'])} sources")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""What the Panhandle still lacked (December 2026): three months (changes.json), one captain tip and card lines. See README.md.

    python3 -I tools/panhandle_gaps_2026_12/apply.py             apply (safe to run again: it only adds what is missing)
    python3 -I tools/panhandle_gaps_2026_12/apply.py --check     exit 1 if a run would change anything

Stops if a month list is neither the old one nor the new one: somebody changed it since, so look first.
Then: grade_sources.py, grade_tips.py, build_fish_guide.py, build_species_docs.py --cards, check_fish_files.py.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLAN = "tools/panhandle_gaps_2026_12/changes.json"
RULES, VALUES, REVIEWS, GUIDE, TIPS = ("data/" + n for n in ("hotspot-rules.json", "value-sources.json", "source-reviews.json", "fish-guide.json", "expert-tips.json"))
SOURCES = {
    "pan_hotspots_dec17": {"title": "Hot Spots Charters, Pensacola: fishing report, December 2017", "url": "https://hotspotscharters.com/2017/12/05/hot-spots-report-pensacola-fishing-charters-december-2017/", "kind": "charter", "read": "yes", "area": "florida"},
    "pan_hotspots_dec15": {"title": "Hot Spots Charters, Pensacola: fishing report, December 2015", "url": "https://hotspotscharters.com/2015/12/03/hot-spots-report-pensacola-fishing-charters-december-2015/", "kind": "charter", "read": "yes", "area": "florida"},
    "ol_lionfish_derby": {"title": "Outdoor Life: lionfish divers at the Emerald Coast Open, Destin", "url": "https://www.outdoorlife.com/conservation/photos-lionfish-divers/", "kind": "magazine", "read": "yes", "area": "florida"},
    "fwc_lionfish_rec": {"title": "FWC: recreational lionfish harvest", "url": "https://myfwc.com/fishing/saltwater/recreational/lionfish/", "kind": "agency", "read": "yes", "area": "florida"},
    "ifas_mullet_escambia": {"title": "UF/IFAS Extension Escambia County: The Magnificent Mullet (2019)", "url": "https://blogs.ifas.ufl.edu/escambiaco/2019/06/28/the-magnificent-mullet", "kind": "university", "read": "yes", "area": "florida"},
    "fs_mullet_rod": {"title": "Florida Sportsman: mullet fishing (2015)", "url": "https://www.floridasportsman.com/editorial/mullet-fishing/401913", "kind": "magazine", "read": "yes", "area": "florida"},
}
PAN = ["PAN"]
LINES = [  # fish, part, months, regions, text, sources
    ("sand_seatrout", "look", [11, 12, 1, 2], PAN, "The Pensacola Bay Bridge and Garcon Point Bridge. Go along with the sounder until you mark a tight school. If they run small, move.", ["pan_gdo_nov13", "pan_hotspots_dec17"]),
    ("sand_seatrout", "catch", [11, 12, 1, 2], PAN, "Near the bottom, day or night: shrimp, small strips of cut bait, or a grub on a jighead.", ["pan_gdo_nov13", "pan_hotspots_dec17", "pan_hotspots_dec15"]),
    ("sand_seatrout", "year", [1, 2, 3, 4, 5, 6, 7], PAN, "Slower now: private boats in Panhandle bays got them on 2% of trips, against 7% in November and December. (2015-2025)", ["mrip"]),
    ("lionfish", "catch", [], None, "Bring a spear, not a rod. FWC says they are rarely caught on hook and line, and that a spear or hand net works best.", ["fwc_lionfish_rec"]),
    ("lionfish", "catch", [], PAN, "Look under ledges and in holes with a bright light, then spear it, as divers at the Destin derby do. It lets the spear come within a couple of inches. Put it straight in a container.", ["ol_lionfish_derby"]),
    ("lionfish", "catch", [], None, "The spines sting. FWC says to soak the wound in hot, not scalding, water for 30 to 90 minutes and see a doctor if you need one.", ["fwc_lionfish_rec"]),
    ("striped_mullet", "year", [10, 11, 12], PAN, "The main spawning months. They school up and leave the bays for the open Gulf.", ["ifas_mullet_escambia"]),
    ("striped_mullet", "look", [], PAN, "Swirls and gliding schools over grass beds, in bayous, marsh creeks and the Intracoastal around Pensacola.", ["ifas_mullet_escambia"]),
    ("striped_mullet", "catch", [], None, "On a rod: several tiny baited hooks (No. 2) under a very small cork, with pellet feed as chum. Keep the drag loose.", ["fs_mullet_rod"]),
    ("vermilion_snapper", "year", [9, 10, 11, 12, 1, 2, 3, 4, 5], PAN, "Still here: charters past 10 miles caught them on 77% of trips September to May, against 64% in summer. Fish let go count too. Few boats were asked in midwinter. (2015-2025)", ["mrip"]),
    ("gray_triggerfish", "year", [9, 10, 11, 12, 1, 2, 3, 4], PAN, "Still here: charters past 10 miles caught them on 72% of trips September to April, against 51% in summer. Fish let go count too. Few boats were asked in midwinter. (2015-2025)", ["mrip"]),
    ("pigfish", "year", [10, 11, 12], PAN, "Best now in the bays: 2% of trips caught one, about twice the rate of March to August. (2015-2025)", ["mrip"]),
]
TIP = {
    "id": "tyler_massey_pan_white_trout_bay_bridge", "expert_id": "tyler_massey", "source_ids": ["pan_gdo_nov13"], "species": ["sand_seatrout"], "regions": PAN,
    "where_note": "Pensacola Bay Bridge", "months": [11], "category": "location", "summary": "White trout at the Pensacola Bay Bridge when the Gulf is too rough",
    "claim": "Use the sounder to find a tight school around the bridge, and move if most of them are small. They take live shrimp, cut bait, a jig with a grub, or scented baits.",
    "quote": None, "timestamp": None, "gear": {"rod": None, "reel": None, "main_line": None, "leader": None, "hook": None, "weight": None, "lure_or_bait": "live shrimp, cut bait, jig and grub", "other": None},
    "depth_ft": None, "evidence": "first_hand", "review": {"status": "agrees", "note": "Dock interviews and older Pensacola charter reports have them best in late fall too.", "last_checked": "2026-12-29"},
    "verification": {"science_support": [], "supported_by": [], "contradicted_by": []},
}


def load(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        return json.load(f)


def main():
    plan = load(PLAN)
    files = {n: load(n) for n in (RULES, VALUES, REVIEWS, GUIDE, TIPS)}
    before = {n: json.dumps(v) for n, v in files.items()}
    species = {s["id"]: s for s in files[RULES]["species"]}
    for c in plan["changes"]:
        have = species[c["fish"]]["season"]["PAN"]
        if have not in (c["old"], c["new"]):
            sys.exit(f"{c['fish']} is {have}, not the old or the new list: somebody changed it since, so look first")
        species[c["fish"]]["season"]["PAN"] = c["new"]
        backed = files[VALUES]["fish"].setdefault(c["fish"], {}).setdefault("season", [])
        if "mrip" not in backed:
            backed.append("mrip")
    for fish, text in plan["card_text"].items():
        why = species[fish]
        why["why_by_region"] = why.get("why_by_region") or {}
        why["why_by_region"].setdefault("PAN", {})["season"] = text
    note = species["pigfish"]["info_only_note"]  # the months differ by area, and the card's own lines say which
    species["pigfish"]["info_only_note"] = note.replace(" channel edges, mainly spring to fall.", " channel edges.")
    for sid, s in SOURCES.items():
        files[REVIEWS]["sources"].setdefault(sid, s)
    for fish, part, months, regions, text, src in LINES:
        lines = files[GUIDE]["fish"][fish].setdefault(part, [])
        if all(e["text"] != text for e in lines):
            lines.append({**({"months": months} if months else {}), **({"regions": regions} if regions else {}), "text": text, "src": src})
    if all(t["id"] != TIP["id"] for t in files[TIPS]["tips"]):
        files[TIPS]["tips"].append(TIP)
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print(len(plan["changes"]), "month lists,", len(LINES), "card lines, 1 tip. Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        path = os.path.join(ROOT, n)
        with open(path, encoding="utf-8") as f:
            end = "\n" if f.read().endswith("\n") else ""
        with open(path, "w", encoding="utf-8") as f:
            f.write(json.dumps(files[n], ensure_ascii=False, indent=1) + end)


if __name__ == "__main__":
    main()

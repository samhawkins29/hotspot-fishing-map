#!/usr/bin/env python3
"""Florida Keys, Florida Bay and Biscayne Bay know-how: captain tips (data/expert-tips.json), fish card lines (data/fish-guide.json),
slow-bite lines (data/slow-bite.json) and "why this spot" notes (data/inshore-rules.json, data/hotspot-rules.json).

    python3 -I tools/keys_2026_12/add_tips.py      safe to run again: it only adds what is not there yet

tips.json (tips, people, sources) and lines.json (card and slow-bite lines) were read on their pages once, then checked against the page
again by a reader who did not write them (README.md). No score, season or depth is touched. No size, bag or season limits copied.
Then run tools/grade_sources.py, grade_tips.py, build_fish_guide.py, build_slow_bite.py and build_species_docs.py.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DAY = "2026-12-29"
ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
NEWS = "https://fla-keys.com/news/article/"
KWMT = "Key West Marlin Tournament"
WINS = {
    "billy_currie": [{"event": KWMT, "year": 2024, "species": "blue_marlin", "url": NEWS + "11745/team-dont-blink-releases-two-blue-marlin-to-win-key-west-marlin-tournament", "note": "Team Don't Blink: two blue marlin and a sailfish released."}],
    "jay_miller": [{"event": KWMT, "year": 2023, "species": "white_marlin", "url": None, "note": "Team Outer Limits, white marlin and sailfish released."}],
}
PORT = {"jay_cohen": "Miami, FL", "jay_miller": None, "jen_copeland": None, "bernie_perez": None, "kit_mobley": None, "greg_poland": None, "tom_rowland": None}
CITY = {"ralph_hawkins": "fort_lauderdale_miami", "jay_cohen": "fort_lauderdale_miami", "billy_currie": "tampa_bay"}
WIN, SPR = [12, 1, 2], [3, 4, 5]
RD, SN, TR, BO, TA, PE, GS, TT, BC = "red_drum", "common_snook", "spotted_seatrout", "bonefish", "tarpon", "permit", "gray_snapper", "tripletail", "great_barracuda"
KM, SF, BF, BG, HO, CO, WA, AJ, MA, MU = "king_mackerel", "sailfish", "blackfin_tuna", "black_grouper", "hogfish", "cobia", "wahoo", "greater_amberjack", "dolphinfish", "mutton_snapper"
K, M = ["KEYS"], ["MIAMI"]
COOL = [10, 11, 12, 1, 2, 3, 4, 5]
# card lines written from the captains' tips. fish, list, months, regions, text, sources (without keys_)
GUIDE = [
    (RD, "look", [], K, "Bare holes in Florida Bay's grass, and shorelines, a guide says.", ["sws_florida_bay_klein"]),
    (RD, "look", COOL, K, "From October to May the big ones are in the creeks north of Cape Sable, an Islamorada guide says.", ["sfm_cape_sable"]),
    (RD, "look", [1], K, "Creeks near Northwest Cape, 2-10 ft. After a hard north wind, the channels that drain the flats, an Islamorada guide says.", ["sfm_year"]),
    (RD, "when", [], K, "Flamingo: the falling tide at the run-outs, then the first of the rise on the edge of the flat, an Islamorada guide says.", ["kw_bellinger_backcountry"]),
    (RD, "catch", [], K, "A small jig tipped with shrimp, dropped in the holes in the grass.", ["sws_florida_bay_klein"]),
    (RD, "catch", [1], K, "Pitch a live shrimp or pilchard to the shoreline on 20 lb braid and 30 lb leader, an Islamorada guide says.", ["sfm_year"]),
    (SN, "look", [], K, "Everglades: mangrove shorelines on high water, channels and run-outs on low, a Flamingo angler says.", ["gf_everglades_snook"]),
    (SN, "look", [3], K, "On the move from the backcountry to the outside shorelines. Try both, and the moats around Florida Bay islands.", ["gf_everglades_snook"]),
    (SN, "when", [], K, "Low tide packs them into channels and run-outs, so they are easier to find.", ["gf_everglades_snook"]),
    (SN, "catch", [], K, "Surface plugs only in 2-3 ft, up to about 5. Deeper than that they may not come up.", ["gf_everglades_snook"]),
    (SN, "catch", [], K, "Creeks north of Cape Sable: cast a shrimp right up under the fallen trees, a guide says.", ["sfm_cape_sable"]),
    (TR, "look", [], K, "Florida Bay: 4-6 ft in the lakes between the banks, with tall healthy grass and good current, a guide says.", ["fs_florida_bay_garcia"]),
    (TR, "look", WIN, K, "After a cold front, the deepest water in the bay, such as the 8-9 ft moats around the islands.", ["kw_bellinger_backcountry"]),
    (TR, "when", [], K, "While the Gulf tide runs in or out and squeezes bait together.", ["fs_florida_bay_garcia"]),
    (TR, "catch", WIN, K, "A 1/8-3/8 oz jig head with shrimp, low and slow.", ["kw_bellinger_backcountry"]),
    (BO, "look", [], K, "Green grass mixed with sand and gravel. Skip flats with brown, matted algae, an Islamorada captain says.", ["sfm_bonefish_stanczyk"]),
    (BO, "look", WIN, K, "New cold sends them to deeper water at first. Once used to it, they come back to the flats, a guide says.", ["aol_valverde_bonefish"]),
    (BO, "when", [], K, "Low water coming in lets you see them; on higher water they feel safer, a guide says.", ["sfm_april"]),
    (BO, "when", [9], K, "The end of the rise and the start of the fall. Puffs of mud in about 2 ft mean a school is feeding.", ["sfm_year"]),
    (BO, "catch", [], K, "Stake out where wind and current run the same way, with a live shrimp on a grass and sand edge. Let them find you.", ["sfm_bonefish_stanczyk"]),
    (BO, "catch", [], K, "When it takes the shrimp, just reel. Missed? Stop: it often picks the bait up again.", ["sfm_bonefish_stanczyk"]),
    (TA, "when", [4, 5, 6], K, "Around the new moon, a Key West guide says.", ["sfm_year"]),
    (PE, "look", [2, 3], K, "Hard flats under 3 ft with strong current, a Key West guide says.", ["sfm_year"]),
    (PE, "when", [], K, "Gulf wrecks: stay through one full change of tide. Quiet spells are normal, a captain says.", ["sws_cudjoe"]),
    (BC, "when", WIN, K, "A hard front shuts the flats down. Go back after two warm days, a Key West guide says.", ["aj_cuda_rea"]),
    (BC, "catch", [], K, "Quiet flat: leave the loud popper in the box. Crank a plug or tube lure fast across the top.", ["aj_cuda_rea"]),
    (GS, "look", [7], K, "Out of the canals and on ocean reefs with 5-10 ft of relief, in 30-100 ft.", ["sws_cudjoe"]),
    (GS, "look", WIN, K, "Everglades river mouths. Drag a live shrimp slowly on a jig head.", ["bps_everglades_tejera"]),
    ("sheepshead", "look", WIN, K, "Near Flamingo: feeder creeks along the mangroves, on the last of the falling tide.", ["bps_everglades_tejera"]),
    ("sheepshead", "catch", WIN, K, "A live shrimp on a jig head, dragged slowly along the bottom.", ["bps_everglades_tejera"]),
    ("black_drum", "look", WIN, K, "Near Flamingo: feeder creeks along the mangroves, on the last of the falling tide.", ["bps_everglades_tejera"]),
    ("florida_pompano", "when", [], K, "Only while the tide moves, a Marathon captain says. His fish quit at slack water.", ["ca_brandenburg_pompano"]),
    ("florida_pompano", "catch", [], K, "A 1/16 oz pink feather jig with a small live shrimp, on 12 lb fluorocarbon. Most bites come as it drops.", ["ca_brandenburg_pompano"]),
    (KM, "look", [1, 2], K, "The ledge that falls from 60 to 120 ft: bait holds where the drop starts, a Key West captain says.", ["sfm_kw_kingfish"]),
    (KM, "look", [2], K, "Key West: 45-52 ft on the Gulf side, or the inside reef edge in 75-120 ft.", ["sfm_year"]),
    (HO, "look", [12, 1, 2, 3], K, "Hawk Channel, 25-35 ft: sea fans and sponges with sand between them, a Marathon captain says.", ["fs_hogfish_hook"]),
    (HO, "catch", [12, 1, 2, 3], K, "A 1/2 oz jig head covered by a fresh shrimp tail, with shrimp and shellfish in the chum.", ["fs_hogfish_hook"]),
    (BG, "look", [5], K, "Any reef in 50-120 ft full of lively yellowtail usually has one or two, a Marathon captain says.", ["kw_grouper_tips"]),
    (BG, "look", [], K, "The up-current side of a wreck. Muttons sit on the other side, a Lower Keys captain says.", ["sws_black_grouper"]),
    (CO, "look", [1, 2, 3], K, "Gulf wrecks in 25-120 ft. The harder the current, the closer they hold to the bottom.", ["sws_cobia"]),
    (WA, "when", [12, 1], K, "The five days before and after the full moon, on the outside reef edge, a Key West captain says.", ["sfm_december"]),
    (AJ, "look", SPR, K, "Deep wrecks and rock piles in 150-300 ft, an Islamorada captain says.", ["ca_andersen_wrecks"]),
    (BF, "year", [8, 9, 10, 11], K, "Steady on the Islamorada and Marathon humps, a captain says. In winter they move in to the reef edge.", ["sfm_year"]),
    (BF, "when", [], K, "Marathon Hump: first and last light, a captain says.", ["sfm_blackfin_blowout"]),
    (BF, "look", [], K, "Keep light-tackle baits above 250 ft on the humps. Below that it is amberjack.", ["sfm_blackfin_blowout"]),
    (SF, "when", [10, 11, 12, 1, 2], K, "The first hard northeast winds: they stack ballyhoo on the patches, and 4 to 5 p.m. is often best, a captain says.", ["sws_shallow_sails"]),
    (SF, "look", [11, 12, 1], K, "About 120 ft with a hard northeast current, or a color change, an Islamorada captain says.", ["sfm_year"]),
    ("swordfish", "look", [], K, "Off Islamorada, 1,400-1,900 ft: hills, holes and walls that hold bait.", ["sfm_year"]),
]
# best months, tested in best_months.py: both halves of 2015-2025 agree, also without the dock that saw the most
BEST = [
    (RD, [8, 9], "Best in Aug and Sep: anglers caught them on 17% of trips inside 10 miles, against 5% the rest of the year. Most came from one dock."),
    ("bluefish", [11, 12, 1, 2, 3], "Never many. On 2% of trips inside 10 miles from Nov to Mar, and hardly any the rest of the year."),
]
# why this spot: fish, feature, text, sources
WHY = [
    (SN, "channel_edge", "A cold north wind sends snook to the deepest water, such as the moats around the islands. On an afternoon falling tide, water warmed on the flats drains past the channel edges (Captain Matt Bellinger, Florida Bay).", ["kw_bellinger_backcountry"]),
    (SN, "seagrass", "Snook hide in the bare holes in the grass and ambush bait that swims over (Captain Robert Klein, Florida Bay).", ["sws_florida_bay_klein"]),
    (SN, "marsh_edge", "High water lets snook feed along the mangroves; low water pushes them out to the channels (Bob Stearns, Flamingo). From March to May the drying marsh forces small fish into the creeks, and snook wait there.", ["gf_everglades_snook", "rezek2023_prey"]),
    (RD, "channel_edge", "A cold front pushes redfish off the thin flats and into the channels that drain them (Captain Rick Stanczyk, Islamorada).", ["sfm_year"]),
    (RD, "seagrass", "Redfish hide in the bare holes in the grass and ambush bait that swims over (Captain Robert Klein, Florida Bay).", ["sws_florida_bay_klein"]),
    (RD, "marsh_edge", "As the water cools in fall, redfish move into the creeks north of Cape Sable for the winter (Captain Jim Wilcox, Islamorada).", ["sfm_cape_sable"]),
    (TR, "channel_edge", "Where the Gulf tide runs in or out it squeezes bait together, and trout wait for it (Captain Juan Garcia, Islamorada).", ["fs_florida_bay_garcia"]),
    (TR, "seagrass", "Tagged Florida Bay trout picked grass broken into many patches (58 fish).", ["rodemann2025"]),
    (TR, "marsh_edge", "As the water cools in fall, trout move into the creeks north of Cape Sable for the winter (Captain Jim Wilcox, Islamorada).", ["sfm_cape_sable"]),
    ("crevalle_jack", "seagrass", "Jacks use the bare holes in the grass to ambush bait (Captain Robert Klein, Florida Bay).", ["sws_florida_bay_klein"]),
    ("sheepshead", "marsh_edge", "The end of the falling tide packs fish together where small creeks meet the mangroves (Captain Steven Tejera's winter trip near Flamingo).", ["bps_everglades_tejera"]),
    ("black_drum", "marsh_edge", "The end of the falling tide packs fish together where small creeks meet the mangroves (Captain Steven Tejera's winter trip near Flamingo).", ["bps_everglades_tejera"]),
    (BO, "seagrass", "Bonefish come up to feed on shrimp. In summer, when shrimp are scarce, they dig tiny clams out of the mud (Captain Jorge Valverde).", ["aol_valverde_bonefish"]),
    (BO, "channel_edge", "The deep channel beside a flat may be their refuge when the shallow water heats or cools fast (upper Keys tag study).", ["humston2005"]),
    (PE, "hard_structure", "Tagged Keys permit stayed longest at artificial reefs, and nearby grass flats may be where they feed (four-year study).", ["permit_residency2023"]),
    (TA, "bridges", "Grown tarpon come for the spawning season and stay about 40 to 60 days, while the water is about 79-84°F (47 tagged fish).", ["griffin_tarpon"]),
    (GS, "bridges", "The tide carries shrimp and small fish through the bridges, and snapper wait in the deeper spots (Captain Bill Giliberti, Marathon).", ["kw_bridges_giliberti"]),
]
# the same for reef and offshore fish: fish, factor, text (sources are cited on the fish's card lines above)
WHY_DEEP = [
    (HO, "season", "Hogfish leave Florida Bay to get away from cold water and settle in Hawk Channel to feed (Captain Chris Johnson, Marathon).", ["fs_hogfish_hook"]),
    (BG, "structure", "Big black grouper hold on the up-current side of a wreck (Captain Jamie Connell, Lower Keys), and near reefs full of yellowtail (Captain Nick Borraccino, Marathon).", ["sws_black_grouper", "kw_grouper_tips"]),
    (KM, "structure", "Bait stacks where the reef ledge starts to fall away, and kings come up from below to eat it (Captain Casey Hunt, Key West).", ["sfm_kw_kingfish"]),
    (SF, "season", "Northeast winds stack ballyhoo on the reef and patches from fall through winter, and sailfish follow (Captain Paul Ross, Islamorada).", ["sws_shallow_sails"]),
    (BF, "structure", "Current striking a hump pushes water and bait up toward the surface, and tuna gather there.", ["sws_hump_day"]),
    (CO, "structure", "The Gulf floor north of the Keys is mostly flat and bare, so wrecks gather passing cobia.", ["fs_gulfside"]),
    (AJ, "structure", "In the Keys they hold on wrecks more than on natural bottom, Keys fishermen told the council.", ["ajfpr2018"]),
]
GEAR = ("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other")
FILES = ("expert-tips.json", "source-reviews.json", "fish-guide.json", "slow-bite.json", "inshore-rules.json", "hotspot-rules.json")


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def main():
    data = {n: load(os.path.join(ROOT, "data", n)) for n in FILES}
    lib, reviews, guide, slow, inshore, hot = (data[n] for n in FILES)
    new, lines = load(os.path.join(HERE, "tips.json")), load(os.path.join(HERE, "lines.json"))
    n = 0

    def add(items, fresh):
        have = {x["id"] for x in items}
        fresh = [x for x in fresh if x["id"] not in have]
        items.extend(fresh)
        return len(fresh)

    src, tips = new["sources"], new["tips"]
    first = {}
    for t in tips:
        first.setdefault(t["who"], src[t["src"]]["url"])
    for i in ("jay_miller",):
        WINS[i][0]["url"] = first[i]
    people = []
    for i, p in new["people"].items():
        port = PORT.get(i, p["home_port"])
        people.append({"id": i, "name": p["name"], "role": p["role"][0].lower() + p["role"][1:], "home_port": port, "known_for": p["known_for"], "region_ids": ["SE"] if i in ("ralph_hawkins", "jay_cohen") else ["KEYS"],
                       "links": [{"label": "report", "url": first[i]}], "identity_confidence": "high" if port and i != "ron_mitchell" else "medium", "identity_note": p["identity_note"] or "Named in the linked article.",
                       "city": CITY.get(i, "keys"), "permission": ASK, "owner_review": None, **({"wins": WINS[i]} if i in WINS else {})})
    n += add(lib["experts"], people)
    read = "Read by page reader, Dec 29, 2026, and each tip checked a second time. Limits stated there were not copied."
    n += add(lib["sources"], [{"id": i, "expert_ids": s["captains"], "type": "article", "title": s["title"], "url": s["url"], "publisher": s["publisher"], "date": s["date"], "read": "full", "note": read}
                              for i, s in src.items() if s["captains"]])
    kind = lambda s: s.get("kind") or ("store" if "Bass Pro" in s["publisher"] else "report" if "News Bureau" in s["publisher"] else "magazine")
    for i, s in src.items():
        if i not in reviews["sources"]:
            reviews["sources"][i] = {"title": f"{s['publisher']}: {s['title']}", "url": s["url"], "kind": kind(s), "read": "yes", "area": "florida"}
            n += 1
    n += add(lib["tips"], [{"id": t["id"], "expert_id": t["who"], "source_ids": [t["src"]], "species": t["species"], "regions": t["regions"], "where_note": t["where_note"], "months": t["months"], "category": t["category"],
                            "summary": t["summary"], "claim": t["claim"], "quote": None, "timestamp": None, "gear": {k: t["gear"].get(k) for k in GEAR} if t["gear"] else None,
                            "depth_ft": {"min": t["depth_ft"][0], "max": t["depth_ft"][1], "of": "bottom"} if t["depth_ft"] else None, "evidence": t["evidence"],
                            "review": {"status": t["status"], "note": t["note"], "last_checked": DAY}, "verification": {"science_support": [], "supported_by": t["supported_by"], "contradicted_by": []}} for t in tips])

    def line(where, e):
        if any(x["text"] == e["text"] for x in where):
            return 0
        where.append(e)
        return 1

    ids = lambda s: ["keys_" + x for x in s]
    rows = [{"fish": f, "list": k, "months": m, "regions": r, "text": t, "src": ids(s)} for f, k, m, r, t, s in GUIDE] + lines["lines"]
    rows += [{"fish": f, "list": "year", "months": m, "regions": K, "text": t, "src": ["mrip"]} for f, m, t in BEST]
    for x in rows:
        assert all(s in reviews["sources"] for s in x["src"]), x
        n += line(guide["fish"][x["fish"]].setdefault(x["list"], []), {**({"months": x["months"]} if x["months"] else {}), "regions": x["regions"], "text": x["text"], "src": x["src"]})
    for x in lines["slow"]:
        n += line(slow["slow"].setdefault(x["fish"], []), {"regions": K, "text": x["text"], "src": x["src"]})

    def why(sp, where, text, sources):
        w = sp.setdefault("why_by_region", {}).setdefault("KEYS", {})
        if w.get(where) == text:
            return 0
        assert where not in w, (where, w)
        w[where] = text
        sp["sources"] += [s for s in sources if s not in sp["sources"]]
        return 1

    for fish, feature, text, s in WHY:
        assert all(x in reviews["sources"] for x in ids(s)), s
        n += why(inshore["species"][fish], feature, text, ids(s))
        for x in ids(s):
            inshore["new_sources"].setdefault(x, src[x]["url"])
    by = {s["id"]: s for s in hot["species"]}
    for fish, factor, text, s in WHY_DEEP:
        assert all(x in reviews["sources"] for x in ids(s)), s
        n += why(by[fish], factor, text, [])
    print(f"{len(people)} people, {len(tips)} tips, {len(rows)} card lines, {len(lines['slow'])} slow-bite lines, {len(WHY) + len(WHY_DEEP)} why notes; {n} changes made this time")
    if n:
        for name, d in data.items():
            path = os.path.join(ROOT, "data", name)
            with open(path, encoding="utf-8") as f:
                old = f.read()
            step = len(old.split("\n")[1]) - len(old.split("\n")[1].lstrip())
            with open(path, "w", encoding="utf-8") as f:
                f.write(json.dumps(d, indent=step, ensure_ascii=False) + ("\n" if old.endswith("\n") else ""))


if __name__ == "__main__":
    main()

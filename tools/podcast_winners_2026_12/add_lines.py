#!/usr/bin/env python3
"""Put the winners' strongest advice first on the fish cards (data/fish-guide.json) and in the slow-bite help (data/slow-bite.json).

Applied once on 2026-12-24, after add_tips.py and tools/grade_tips.py. It refuses to run again: edit the JSON files from now on, then
run tools/build_fish_guide.py and tools/build_slow_bite.py. Lines go in FRONT of the ones already there, because the card shows
the first one that fits the area and month and folds the rest (sailfish keeps its kite line first: how to start comes before what to do when one jumps). A line rests on graded tips where they pass (C or better), else on the published show
itself, graded like a magazine article (C). Nothing the app's data disagrees with is on a card.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
YT = "https://www.youtube.com/watch?v="
SHOWS = {
    "pod_nowicki_904": ("904 Unfiltered podcast: Kris Nowicki on the winning day (video)", YT + "wutusoTgwN8"),
    "itb_ne_wahoo": ("InTheBite: Northeast Florida wahoo and its tournament winners (Capt. Paul Dozier)", "https://inthebite.com/2026/03/northeast-florida-wahoo-fishing/"),
    "pod_stuart_904": ("904 Unfiltered podcast: Capt. Nathan Stuart on tournament kingfish (video)", YT + "HXhlMbtXLPY"),
}


def tip(*ids):
    return ["tip:" + i for i in ids]


NE, SE, KEYS, SW = ["NE"], ["SE"], ["KEYS"], ["SW"]
WINTER = [11, 12, 1, 2, 3]
N, V, S = "kris_nowicki_pod_", "frank_vining_pod_", "art_sapp_pod_"
# fish, list, regions, months, text, sources
GUIDE = [
    ("wahoo", "catch", NE, WINTER, "Slow-troll live blue runners or small bonito where you mark bait. Live bait won the 2024 and 2025 Wahoo Shootouts off this coast.",
     tip(V + "wahoo_switch_to_live_bait", V + "wahoo_bait_first") + ["itb_ne_wahoo"]),
    ("wahoo", "catch", NE, WINTER, "Or high-speed troll at 17 to 19 knots and turn hard and often. The 2026 winner gets most bites coming out of a turn. Hooked up? Go straight and stay in gear.",
     ["pod_nowicki_904"] + tip(N + "wahoo_stay_in_gear")),
    ("wahoo", "look", NE, None, "In winter, bait over live bottom in 100-130 ft, well inside the ledge, where cold water jumps to 67-69\u00b0F. That is where winners of the Wahoo Shootout have done it.",
     tip(V + "wahoo_inshore_of_ledge_120_130", "rob_rowe_pod_wahoo_130_ft_live_bottom", "paul_dozier_pod_wahoo_winter_100_125_ft", N + "wahoo_run_to_the_jump")),
    ("king_mackerel", "bigger", NE, None, "Hang a mesh bag of fresh-ground pogies and slow-troll live ones around it. In deeper water use big blue runners or goggle-eyes. That's from a national kingfish champion.",
     tip("clayton_kirby_pod_kings_fresh_chum", "clayton_kirby_pod_kings_big_baits_deep")),
    ("king_mackerel", "bigger", NE, None, "Enough wind? A Jacksonville tournament captain hangs big live baits from a kite: no line in the water for the fish to see.",
     tip("nathan_stuart_pod_kings_kites_with_wind")),
    ("sailfish", "catch", SE, None, "See one jump? Run over and set baits down in front of it. There are often more with it, two tournament-winning captains say.",
     tip(S + "sail_run_to_free_jumpers", "ray_rosher_pod_sail_get_ahead_of_a_jumper")),
    ("sailfish", "look", KEYS, None, "The powder-blue side of the edge, in 80-200 ft, a Keys captain says.", tip("brandon_simmons_pod_sail_powder_edge_80_200")),
    ("permit", "catch", SW, [4, 5], "Wrecks off Naples: live crab on a 3/0-5/0 circle hook, 25 lb leader, 40-50 lb on big wrecks.", tip("weston_bedell_pod_permit_wreck_tackle")),
]
# fish, regions, text, sources
SLOW = [
    ("wahoo", NE, "Marking fish that won't hit lures, with boats all around? Switch to live bait. It took a later Wahoo Shootout winner until mid afternoon, then he caught four or five.",
     tip(V + "wahoo_switch_to_live_bait")),
    ("wahoo", NE, "Go back late to where you got bit early. The 2026 Wahoo Shootout winner caught one of 70 lb that way about 4 PM.", tip(N + "wahoo_back_through_the_bite")),
    ("king_mackerel", ["NE", "SE"], "Marking bait and know big fish are there? Stay. A tournament captain sat from 7 AM to 1 PM with nothing, then caught his big ones in the last three hours.",
     ["pod_stuart_904"]),
    ("sailfish", SE, "Watch which bait they pick. If they swim past goggle-eyes to eat herring or sardines, change the rest.", tip(S + "sail_change_to_what_they_eat")),
]


def main():
    gp, sp, rp = (os.path.join(ROOT, "data", n) for n in ("fish-guide.json", "slow-bite.json", "source-reviews.json"))
    g, s, r = (json.load(open(p, encoding="utf-8")) for p in (gp, sp, rp))
    if "pod_nowicki_904" in r["sources"]:
        sys.exit("Already applied. Edit the JSON files instead.")
    for sid, (title, url) in SHOWS.items():
        r["sources"][sid] = {"title": title, "url": url, "kind": "magazine", "read": "yes", "area": "florida",
                             "note": "Read in full Dec 24." if sid.startswith("itb") else "Podcast: captions read in full Dec 24."}
    for fish, key, regions, months, text, src in reversed(GUIDE):
        g["fish"][fish].setdefault(key, []).insert(1 if (fish, key) == ("sailfish", "catch") else 0, {**({"months": months} if months else {}), "regions": regions, "text": text, "src": src})
    for fish, regions, text, src in reversed(SLOW):
        s["slow"].setdefault(fish, []).insert(0, {"regions": regions, "text": text, "src": src})
    for p, d in ((gp, g), (sp, s), (rp, r)):
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(f"added {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines")


if __name__ == "__main__":
    main()

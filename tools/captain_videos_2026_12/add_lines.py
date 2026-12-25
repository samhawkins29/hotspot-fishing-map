#!/usr/bin/env python3
"""Put what the 18 Florida captain videos teach on the fish cards (data/fish-guide.json) and in the slow-bite help (data/slow-bite.json).

Applied once on 2026-12-24, after add_tips.py and tools/grade_tips.py. It refuses to run again: edit the JSON files from now on, then run
tools/build_fish_guide.py and tools/build_slow_bite.py. A line rests on graded tips where they pass (C or better), else on the
published show itself, which is graded like a magazine article (C). Nothing the app's data disagrees with is on a card.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SE, ECF, NE, KEYS, SW = ["SE"], ["ECF"], ["NE"], ["KEYS"], ["SW"]

SHOWS = {
    "fifr_amberjack": ("Florida Insider Fishing Report: Amberjack rigs (Capt. Jimbo Thomas, video)", "SNeA6nAX19g"),
    "fifr_tripletail": ("Florida Insider Fishing Report: Tripletail (Dave Ferrell, video)", "2CYsWeB9sYs"),
    "fifr_permit": ("Florida Insider Fishing Report: Permit (Capts. Ridge and Rick Murphy, video)", "0Mt1_5ZqzX4"),
    "fifr_flounder": ("Florida Insider Fishing Report: Flounder (Dave Ferrell, video)", "b-iSNsAAcNM"),
    "fifr_sheepshead": ("Florida Insider Fishing Report: Sheepshead rigs (Dave Ferrell, video)", "AV3jpZfd6Qk"),
    "fifr_surf": ("Florida Insider Fishing Report: Surf fishing rigs (Dave Ferrell, video)", "yHvU99wax74"),
    "fifr_tarpon": ("Florida Insider Fishing Report: Tarpon (Capt. Rick Murphy, video)", "XOiFQ1Tznm4"),
    "fifr_shark": ("Florida Insider Fishing Report: Shark school (Capt. Rick Murphy, video)", "nR3HxnsczuA"),
    "fsftv_mangrove": ("Florida Sport Fishing TV: Mangrove snapper rigging station (Capt. Mike Genoun, video)", "kTJZMtLciPw"),
}


def tip(*ids):
    return ["tip:" + i for i in ids]


AJ, MG, SH = "greater_amberjack", "gray_snapper", "sheepshead"
# fish, list, regions, months, text, sources
GUIDE = [
    (AJ, "when", SE, [3, 4, 5], "March to May, a captain says, when they gather on deep wrecks to spawn.", tip("jimbo_thomas_yt_aj_march_to_may")),
    (AJ, "look", SE, [], "Marks above the wreck, close to bait. In a strong current they may sit behind it or ahead of it.", tip("jimbo_thomas_yt_aj_above_the_wreck")),
    (AJ, "catch", SE, [], "Live blue runner, big pinfish or small bonito on 20-30 ft of leader, held at the depth where you mark them.", tip("jimbo_thomas_yt_aj_big_live_bait") + ["fifr_amberjack"]),
    ("tripletail", "bigger", ECF, [], "Offshore, ease up to big mats of sargassum. A longtime Florida angler caught many of his biggest there on the way in from trolling.", ["fifr_tripletail"]),
    ("permit", "catch", KEYS, [], "On reefs to about 40 ft, let a live crab sink and feed it line. When the line speeds up, close the bail and wind.", tip("ridge_murphy_yt_permit_reef_feed_it_back")),
    ("permit", "catch", KEYS, [], "On the flats, land the crab right in front of the fish and leave it still. Leading it by 10 ft gives it time to say no, a captain says.", ["fifr_permit"]),
    ("southern_flounder", "catch", NE, [8, 9], "A 1/4 oz painted jighead with a small finger mullet or mud minnow. Lift it straight up and down, and set the hook once.", tip("roger_bump_yt_flounder_quarter_ounce_jighead", "roger_bump_yt_flounder_one_slow_hookset")),
    ("southern_flounder", "catch", ECF, [], "In a fast inlet such as Sebastian, keep the leader to 12 inches or less so the bait stays near the bottom.", ["fifr_flounder"]),
    (SH, "bigger", NE, [12, 1, 2], "Use the biggest fiddler crabs you can get. A Jacksonville captain says bigger fiddlers catch bigger sheepshead.", tip("dave_sipler_yt_sheepshead_big_fiddlers_big_fish")),
    (SH, "look", SW, [1, 2, 3], "Tampa Bay: small rock piles and old bridge rubble in the middle of the bay, as well as the bridges.", tip("mike_genoun_yt_sheepshead_tampa_bay_rubble")),
    (SH, "catch", SW, [], "Light graphite rod, 10 lb braid, 15-20 lb leader, split shot and a number 1 hook, so you can feel the bite.", tip("mike_genoun_yt_sheepshead_light_tackle")),
    (MG, "when", KEYS, [7, 8], "A couple of days before and after the July and August full moons, a captain says.", tip("mike_genoun_yt_mangrove_july_august_moons")),
    (MG, "when", KEYS, [], "Night is best. By day the bigger ones bite from first light until 9 or 10 a.m.", tip("mike_genoun_yt_mangrove_dawn_window")),
    (MG, "look", KEYS, [], "Patch reefs with sharp ledges in 32-38 ft.", tip("mike_genoun_yt_mangrove_sharp_ledges_32_38")),
    (MG, "bigger", KEYS, [], "Let a whole small pinfish or ballyhoo sit still on the bottom at the back of the chum, behind the small ones.", ["fsftv_mangrove"]),
    ("florida_pompano", "catch", ECF, [], "From the beach: a 3-4 oz sputnik sinker, a tight line, and small circle hooks with floats that keep the bait off the bottom.", ["fifr_surf"]),
    ("tarpon", "look", KEYS, [], "With bait or lures, fish bridges, channels and passes. In clear water 5-6 ft deep the splash spooks them, a captain says.", tip("rick_murphy_yt_tarpon_fish_deeper_water_with_bait")),
    ("blacktip_shark", "catch", KEYS, [], "On the flats, hang a chum bait off the bow and drift with the wind against the tide. A captain likes 15-20 mph of wind for it.", ["fifr_shark"]),
    ("blackfin_tuna", "bigger", KEYS, [], "On the humps the bigger ones are deeper. A captain drops a slim 150-200 g jig about 300 ft.", tip("mike_genoun_yt_blackfin_bigger_ones_deeper")),
    ("blackfin_tuna", "catch", KEYS, [], "Hold just up-current of the hump, throw live pilchards and drift one back on a hook among them.", tip("mike_genoun_yt_blackfin_live_pilchards_humps")),
    ("spotted_seatrout", "bigger", None, [], "Right after first light, in inches of water along the shoreline. Stay quiet and cast far.", tip("dave_ferrell_yt_trout_big_ones_early_and_shallow")),
    ("spotted_seatrout", "catch", SW, [], "Over grass 5-10 ft deep, put 4 or 5 ft of leader under a popping cork.", tip("rick_murphy_yt_trout_cork_deep_flats")),
]
# fish, regions, move minutes, text, sources
SLOW = [
    (AJ, SE, None, "If they are there they bite right away. No bite after two or three drifts over a wreck? Go to the next one.", ["fifr_amberjack"]),
    (MG, KEYS, 30, "Give the chum 20 to 30 minutes. If the bigger ones don't show, move a few miles up or down the reef.", ["fsftv_mangrove"]),
    (SH, None, None, "Start on the bottom and work the bait up the piling. When you get a bite, keep going back to that depth.", ["fifr_sheepshead"]),
    ("tripletail", ECF, None, "It dived out of sight? Drop a jig or a whole ballyhoo down after it. They will still eat.", ["fifr_tripletail"]),
    ("tarpon", KEYS, None, "Start with 60 lb leader, then go lighter. If they still refuse, use a smaller lure or fly.", ["fifr_tarpon"]),
    ("spotted_seatrout", None, None, "Bite gone by midday? Leave the flat for the potholes and small cuts beside the grass, with a gold spoon.", tip("dave_ferrell_yt_trout_midday_potholes")),
]
HOURS = [(MG, KEYS, "sunrise", "10:00", tip("mike_genoun_yt_mangrove_dawn_window"))]


def main():
    gp, sp, rp = (os.path.join(ROOT, "data", n) for n in ("fish-guide.json", "slow-bite.json", "source-reviews.json"))
    g, s, r = (json.load(open(p, encoding="utf-8")) for p in (gp, sp, rp))
    if "fifr_amberjack" in r["sources"]:
        sys.exit("Already applied. Edit the JSON files instead.")
    for sid, (title, vid) in SHOWS.items():
        r["sources"][sid] = {"title": title, "url": f"https://www.youtube.com/watch?v={vid}", "kind": "magazine", "read": "yes", "area": "florida",
                             "note": "Video: captions read in full Dec 24."}
    for fish, key, regions, months, text, src in GUIDE:
        g["fish"][fish].setdefault(key, []).append({**({"months": months} if months else {}), **({"regions": regions} if regions else {}), "text": text, "src": src})
    for fish, regions, mins, text, src in SLOW:
        s["slow"].setdefault(fish, []).append({**({"regions": regions} if regions else {}), **({"moveMin": mins} if mins else {}), "text": text, "src": src})
    for fish, regions, a, b, src in HOURS:
        s["hours"].setdefault(fish, []).append({"regions": regions, "from": a, "to": b, "src": src})
    for p, d in ((gp, g), (sp, s), (rp, r)):
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(f"added {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines")


if __name__ == "__main__":
    main()

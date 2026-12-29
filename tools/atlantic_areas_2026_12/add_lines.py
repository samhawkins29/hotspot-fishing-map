#!/usr/bin/env python3
"""Put Southeast and Space Coast lines on the fish cards (data/fish-guide.json) and in the slow-bite help (data/slow-bite.json).

Run after add_tips.py and tools/grade_tips.py, then tools/grade_sources.py, tools/build_fish_guide.py and tools/build_slow_bite.py. Safe to run again: it first
takes out every line that rests on an atl_ source. Each line names its published source (a magazine, grade C, unless noted) and also the
graded tip when that tip passes. Lines for Miami water have the region MIAMI, which only that water gets (guideRegion in js/fishguide.js).
"""
import json
import os

import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
spec = importlib.util.spec_from_file_location("atl_tips", os.path.join(HERE, "add_tips.py"))
tips = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tips)

# Studies and one extra article, on top of the articles in add_tips.py
EXTRA = {
    "atl_reyier2011": {"title": "Reyier et al. 2011. Movement patterns of adult red drum in a Florida lagoon and the nearby ocean, by acoustic telemetry. Environmental Biology of Fishes",
                       "url": "https://link.springer.com/doi/10.1007/s10641-010-9745-3", "kind": "paper", "read": "part", "area": "florida", "note": "Abstract read Dec 29, 2026."},
    "atl_fs_pecklake": {"title": "Florida Sportsman: Chill Out! (Spanish mackerel at Peck Lake, by Eden White)", "url": tips.FS + "peck-lake-mackerel/396985", "kind": "magazine",
                        "read": "yes", "area": "florida", "note": "Read through a page reader Dec 29, 2026. Dated May 2011."},
}
EC, SE, MI = ["ECF"], ["SE"], ["MIAMI"]
# fish, list, regions, months, text, sources (atl_ ids), tips (used only when graded C or better)
G = [
    # ---- Space Coast
    ("red_drum", "catch", EC, [12, 1, 2], "Mosquito Lagoon: when the sun is high, look in 6-12 in of water. After cold nights, fish the edges of deeper water. A 3 in soft shrimp on a 1/16-1/8 oz jighead.", ["atl_sws_bales"], ["michael_bales_atl_lagoon_winter_sun", "michael_bales_atl_lagoon_shrimp_jighead"]),
    ("red_drum", "catch", EC, [1, 2], "Big ones at Sebastian Inlet: live mullet or pinfish on the outgoing tide. Stay out if the wind is north or east. It can be too dangerous on that tide.", ["atl_sws_reds"], ["andy_novak_atl_sebastian_winter_outgoing"]),
    ("red_drum", "catch", EC, None, "See fish on the flat? Cast across in front of them, side-to-side or at an angle. A captain uses a 1/4 oz soft shrimp.", ["atl_sws_lagoon"], []),
    ("red_drum", "look", EC, None, "Mosquito Lagoon: start on the edges of creeks and channels, then move onto the flats as they warm. No bait on a flat, probably no fish.", ["atl_fs_lagoon"], []),
    ("red_drum", "follows", EC, None, "Most tagged adults stayed in the northern Indian River Lagoon all year. They held to one area from winter to early summer and moved most in fall, when they spawn.", ["atl_reyier2011"], []),
    ("spotted_seatrout", "catch", EC, None, "Live shrimp or a soft plastic under a popping cork.", ["atl_fs_ec2026"], ["jon_lulay_atl_trout_popping_cork"]),
    ("spotted_seatrout", "look", EC, [12, 1, 2, 3], "The lagoon's grass flats in winter and early spring, a New Smyrna captain says.", ["atl_fs_bigtrout"], []),
    ("spotted_seatrout", "look", EC, None, "Falling tide: sharp drops in the channel by a creek mouth, best with oysters. In summer, the deeper water from Turtle Mound north to New Smyrna.", ["atl_fs_bigtrout"], ["scott_tripp_atl_summer_turtle_mound"]),
    ("black_drum", "catch", EC, [1, 2, 3, 4], "Beach schools: put a heavy yellow bucktail in front of them. For bait: blue crab, clams or sand fleas.", ["atl_fs_drum"], ["jamie_glasner_atl_drum_bucktail_ahead"]),
    ("black_drum", "look", EC, None, "Near Titusville: the flats in January and February, then Haulover Canal. Big schools can pass along the beach from January to April.", ["atl_fs_drum"], []),
    ("common_snook", "catch", EC, [5], "Live mojarra or croaker. That is what they eat most in May, a lagoon captain says.", ["atl_gf_snook", "atl_sf_sebastian"], ["eric_davis_irl_atl_may_mojarra_croaker"]),
    ("common_snook", "look", EC, None, "Creek mouths and culverts with water running out. Around spoil islands, the deeper water and sandy holes.", ["atl_gf_snook", "atl_sf_sebastian"], ["eric_davis_irl_atl_outgoing_creek_mouths"]),
    ("tarpon", "catch", EC, [5, 6, 7, 8, 9, 10], "Off the beach, lob a live mullet or pogy softly to the edge of a bait pod.", ["atl_fs_tarponbeach"], ["nathaniel_lemmon_atl_tarpon_beach_bait_pods"]),
    ("tarpon", "look", EC, None, "Beach water of 75°F or more. If cold water wells up, they leave the beach for warmer water.", ["atl_fs_tarponbeach"], []),
    ("lane_snapper", "bigger", EC, None, "Go past the 70-90 ft reefs. A Canaveral captain gets two-pounders on deeper ones.", ["atl_fs_whipper"], ["joey_spoerle_atl_canaveral_lanes_deeper_bigger"]),
    # ---- Southeast: Treasure Coast
    ("florida_pompano", "catch", SE, [11, 12, 1, 2, 3], "Stuart: a 3/8 oz jig in shallow water, 1/2 oz deeper. At anchor, sand fleas on a pompano rig.", ["atl_fs_se2026"], ["jonathan_earhart_atl_pompano_jig_weight"]),
    ("florida_pompano", "catch", SE, None, "On the flats: a 2 in soft shrimp on a 1/16 oz jighead, twitched so it puffs up sand.", ["atl_sws_pompano"], []),
    ("florida_pompano", "look", SE, None, "Shallow flats near the inlets, where the water is clean.", ["atl_sws_pompano"], []),
    ("florida_pompano", "when", SE, None, "The incoming tide, after about 10 a.m., with bright sun and little wind.", ["atl_sws_pompano"], []),
    ("spanish_mackerel", "catch", SE, [12, 1, 2], "Peck Lake: cast a 3/8 oz glass minnow jig and wind fast. Slow retrieves don't catch them.", ["atl_fs_se2026", "atl_fs_pecklake"], ["jonathan_earhart_atl_peck_lake_mackerel_fast"]),
    ("spanish_mackerel", "look", SE, [12, 1, 2], "Peck Lake, just south of St. Lucie Inlet, mostly in less than 15 ft.", ["atl_fs_pecklake"], []),
    ("spotted_seatrout", "bigger", SE, [4, 5, 6], "Mid April to early June: big topwater plugs in 1 1/2 to 3 ft, over grass with sandy potholes.", ["atl_fs_bigtrout"], ["ed_zyak_atl_trout_big_mid_april_june"]),
    ("cobia", "look", SE, [1, 2, 3], "Calm days: run the beach in 15-30 ft and look for rays with cobia behind them. In March, check nearshore reefs and wrecks too.", ["atl_sws_cobia", "atl_fs_se2026"], ["mike_holliday_atl_cobia_beach_15_30", "jonathan_earhart_atl_cobia_march_beach"]),
    ("cobia", "catch", SE, None, "Keep your eye on the ray, not the hooked fish, so you can find the rest. Live pinfish, crab, shrimp or a whole squid all work.", ["atl_sws_cobia"], []),
    ("lane_snapper", "look", SE, [6, 7, 8], "Off Stuart: reefs out to about 80 ft. Summer is best, a captain says.", ["atl_fs_whipper"], []),
    # ---- Southeast: Palm Beach to Miami
    ("yellowtail_snapper", "catch", SE, None, "Off Boca: coarse chum, 20 lb fluorocarbon and a No. 4 hook. You need current.", ["atl_fs_bocatail"], []),
    ("yellowtail_snapper", "bigger", SE, None, "They stack by size. The bigger ones are under the small ones, a Boca captain says.", ["atl_fs_bocatail"], []),
    ("yellowtail_snapper", "look", MI, [7], "Off Miami: reefs in 40-100 ft, day or night. Muttons and mangroves bite there too.", ["atl_fs_s2026"], ["alan_sherman_atl_yellowtail_40_100_day_night"]),
    ("mutton_snapper", "catch", MI, [9, 10, 11], "Miami to north Key Largo: after a cold front, chum a patch reef in 10-30 ft and put out live ballyhoo on 30 lb leader.", ["atl_sf_patchmutton"], ["abie_raymond_atl_mutton_patch_reefs_fall"]),
    ("mutton_snapper", "look", MI, [5], "Off Miami in May: hard bottom and wrecks in 100-200 ft.", ["atl_fs_s2026"], ["alan_sherman_atl_mutton_100_200_may"]),
    ("spotted_seatrout", "catch", MI, None, "Biscayne Bay: live shrimp 2 ft under a popping cork, popped every 5-10 seconds, on 15 lb fluorocarbon.", ["atl_sws_biscayne", "atl_fs_s2026"], ["abie_raymond_atl_trout_cork_shrimp"]),
    ("spotted_seatrout", "look", MI, None, "Biscayne Bay: grass in 3-6 ft, early and late in the day. As it cools, the edges and tops of the deeper flats.", ["atl_fs_s2026"], ["alan_sherman_atl_trout_3_6_ft_early_late", "alan_sherman_atl_trout_live_shrimp_fall"]),
    ("common_snook", "catch", MI, None, "Miami: live shrimp on a yellow 1/4 oz jig at Haulover Inlet while the tide moves.", ["atl_sws_biscayne"], ["abie_raymond_atl_snook_haulover_moving_tide"]),
    ("common_snook", "when", MI, [6, 7, 8, 9], "Miami: at night by dock lights and bridge shadow lines, best on the outgoing tide.", ["atl_fs_s2026"], ["alan_sherman_atl_snook_tarpon_docklights"]),
    ("tarpon", "catch", MI, [1, 2, 3, 4], "Miami bridges at night: live shrimp. Shrimp rise toward the street lights as they near a bridge.", ["atl_fs_nightbeat", "atl_sf_nighttarpon"], ["dave_kostyo_atl_tarpon_bridge_shrimp"]),
    ("tarpon", "catch", MI, None, "Off Miami's beach: drift slowly, about 1 knot, in 15-20 ft along the ledges.", ["atl_fs_nightbeat"], ["dave_kostyo_atl_tarpon_beach_drift"]),
    ("tarpon", "when", MI, None, "Miami: full dark and an outgoing tide, captains say.", ["atl_fs_nightbeat", "atl_sf_nighttarpon"], []),
    ("bonefish", "catch", MI, None, "Biscayne Bay: anchor on the edge of a flat with good flow and toss broken shrimp to one spot.", ["atl_fs_s2026", "atl_sws_bonefish"], ["alan_sherman_atl_bonefish_anchor_chum_edge"]),
    ("bonefish", "when", MI, None, "Biscayne Bay: a morning incoming tide.", ["atl_fs_s2026", "atl_sws_bonefish"], ["alan_sherman_atl_bonefish_morning_incoming", "bob_branham_atl_bonefish_morning_incoming"]),
    ("bonefish", "look", MI, [6, 7, 8], "Biscayne Bay in summer: small flats and strip banks where the tide moves well and the water is cooler.", ["atl_sws_bonefish"], []),
    ("permit", "catch", MI, None, "Biscayne Bay flats: a live crab about the size of a silver dollar.", ["atl_fs_s2026"], ["alan_sherman_atl_bonefish_shrimp_permit_crab"]),
    ("crevalle_jack", "look", MI, [10, 11, 12, 1, 2], "Biscayne Bay channels in fall and winter, for jacks of 15-30 lb.", ["atl_sws_biscayne"], ["abie_raymond_atl_big_jacks_fall_winter"]),
    ("blackfin_tuna", "catch", MI, [5], "Off Miami in May: vertical jigs over the deeper wrecks.", ["atl_fs_s2026"], ["alan_sherman_atl_blackfin_wreck_vertical_jig"]),
]
# fish, regions, text, sources, minutes or None
S = [
    ("red_drum", EC, "Nothing on the flat? If you see no bait there, move to the edge of the nearest creek or channel.", ["atl_fs_lagoon"], None),
    ("spotted_seatrout", EC, "Leave the flat for a sharp drop by a creek mouth, best with oysters, on the falling tide.", ["atl_fs_bigtrout"], None),
    ("common_snook", EC, "No current, no snook. Go to a creek mouth or culvert where water is running out.", ["atl_gf_snook"], None),
    ("yellowtail_snapper", SE, "Give the chum 10 to 15 minutes to bring them up. If there is no current, fish for something else.", ["atl_fs_bocatail"], None),
    ("tarpon", MI, "Miami inlets: nothing in 15 to 20 minutes? Move, a tarpon captain says. In clear water, wait for full dark.", ["atl_fs_nightbeat"], 20),
]


def main():
    data = {n: json.load(open(os.path.join(ROOT, "data", n + ".json"), encoding="utf-8")) for n in ("fish-guide", "slow-bite", "source-reviews")}
    guide, slow, reviews = data["fish-guide"], data["slow-bite"], data["source-reviews"]["sources"]
    grades = json.load(open(os.path.join(ROOT, "data", "tip-grades.json"), encoding="utf-8"))["tips"]
    old = lambda line: any(s.startswith("atl_") for s in line.get("src", []))
    for fish in guide["fish"].values():
        for key in [k for k, v in fish.items() if isinstance(v, list)]:
            keep = [e for e in fish[key] if not (isinstance(e, dict) and old(e))]
            if keep or not fish[key]:
                fish[key] = keep
            else:
                del fish[key]
    slow["slow"] = {k: v for k, v in ((k, [e for e in v if not old(e)]) for k, v in slow["slow"].items()) if v}
    for sid in [s for s in reviews if s.startswith("atl_")]:
        del reviews[sid]
    for sid, (title, url, pub, date, who, note) in tips.SOURCES.items():
        reviews[sid] = {"title": f"{pub}: {title}", "url": url, "kind": "magazine", "read": "yes", "area": "florida",
                        "note": f"{tips.READ}{'Dated ' + date + '. ' if date else ''}{note}"}
    reviews.update(EXTRA)
    front = {}
    for fish, key, regions, months, text, src, ids in G:
        line = {**({"months": months} if months else {}), "regions": regions, "text": text, "src": ["tip:" + i for i in ids if grades[i]["use"]] + src}
        to = guide["fish"][fish].setdefault(key, [])
        at = front.get((fish, key), 0)
        to.insert(at, line)
        front[(fish, key)] = at + 1
    for fish, regions, text, src, minutes in S:
        slow["slow"].setdefault(fish, []).append({"regions": regions, "text": text, "src": src, **({"moveMin": minutes} if minutes else {})})
    for n, d in data.items():
        with open(os.path.join(ROOT, "data", n + ".json"), "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(f"{len(G)} card lines, {len(S)} slow-bite lines")


if __name__ == "__main__":
    main()

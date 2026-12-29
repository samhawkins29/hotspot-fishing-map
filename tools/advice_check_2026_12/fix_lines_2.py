#!/usr/bin/env python3
"""Second round of corrections to data/fish-guide.json (same day, the pages left over from fix_lines.py). Applied once.

Run: python3 -I tools/advice_check_2026_12/fix_lines_2.py     then the same builders as fix_lines.py
"""
import importlib.util
import os

HERE = os.path.dirname(os.path.abspath(__file__))
FIXES = [
    ("golden_tilefish", "year", "A captain fishes flat, soft mud at about 700", {"text": "A captain fishes flat, soft mud from 700 ft to well over 1,000 ft, and names no season."}),
    ("permit", "catch", "Live crab on a 2/0 circle or 3/0 hook", {"text": "Live crab on a 2/0 circle or 3/0 hook, on wrecks and rubble in 30-40 ft."}),
    ("tarpon", "when", "Smaller fish feed at night and until about 10", {"text": "Smaller fish (7-30 lb) feed until about 10 a.m. in July, a captain says. In August heat, 11 a.m. to 4 p.m. was the hardest time for most fish."}),
    ("swordfish", "wants", "Squid first: 72% of the food", {"text": "Squid and their relatives first: 73% of the food by weight in 131 stomachs from the Florida Straits. In spring, fish made up more than half."}),
    ("bonefish", "temp", "Cold snaps kill them in shallow Florida Bay", {"text": "Cold snaps kill them in shallow Florida Bay. In the 2010 freeze, water under 60°F was stressful, and four days at 52°F killed many warm-water fish."}),
    ("little_tunny", "catch", "Topwater plugs took them off the beach", {"text": "Topwater plugs are fun for them off the beach, a forum post from July says."}),
    ("blue_marlin", "when", "Around the full moon in May and June", {"text": "Just before and after the full moon in May and June, one writer says."}),
    ("blue_marlin", "year", "The best window for a light-tackle try", {"text": "The best window for a light-tackle try, one writer says, in 200-800 ft."}),
    ("common_snook", "year", "A captain says they move deep into", {"text": "A captain says they move farther back into the backcountry."}),
    # second batch: journal papers, agency tables and club newsletters
    ("queen_snapper", "wants", "Lanternfish and other small deep-water", {"text": "Squid, shrimp and deep-water fish such as lanternfish (Puerto Rico study)."}),
    ("wahoo", "wants", "Fish first: small tunas", {"text": "Fish first: blue runners, small mahi, small tunas and flyingfish, then squid, by studies off North Carolina and in the northern Gulf."}),
    ("sailfish", "wants", "Small tunas and mackerels first", {"text": "Small tunas and mackerels first, then squid, ballyhoo and other halfbeaks, jacks, needlefish and herrings (778 southeast Florida stomachs)."}),
    ("sailfish", "year", "The winter run along the edge", {"text": "The winter run along the edge. About 9 in 10 tagged fish that were caught again turned up off the same coast."}),
    ("swordfish", "bigger", "The giants are females", {"text": "The giants are females. Past about 90 inches (lower jaw to fork) they are all females, and half of females are mature at about 170 lb."}),
    ("mutton_snapper", "temp", "A Virgin Islands spawning site was", {"text": "Water near a Virgin Islands spawning site was 83-84°F in summer. No cold limit is known."}),
    ("cubera_snapper", "year", "Spawning season. Groups form", {"text": "Spawning season. Spawning is usually 4 to 8 days after the full moon."}),
    ("black_drum", "year", "A club column finds big ones in deep water", {"text": "A club column finds big drum in deep water at the rocks. It doesn't say if they are black or red."}),
    ("black_drum", "bigger", "Deep water at the rocks", {"text": "Deep water at the rocks, with a quarter of a crab on the bottom, for big drum (the column doesn't say black or red)."}),
    ("bonefish", "temp", "In the Bahamas they still used creeks", {"text": "In the Bahamas tagged fish still used creeks at 93°F, and others were caught there above 95°F."}),
    ("atlantic_sharpnose_shark", "look", "Northern Gulf surveys caught the most past", {"text": "Northern Gulf surveys caught more in 33-98 ft than past 98 ft. Inside 33 ft males led 2 to 1. Past 98 ft it was nearly 3 females to each male."}),
    ("bluefin_tuna", "year", "Spawning far offshore in the deep Gulf", {"text": "Spawning far offshore in the deep Gulf. Longline boats met the most in April and May.", "src+": ["teo_block2010"]}),
]

if __name__ == "__main__":
    spec = importlib.util.spec_from_file_location("fix_lines", os.path.join(HERE, "fix_lines.py"))
    first = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(first)
    first.FIXES = FIXES
    first.main()

#!/usr/bin/env python3
"""Local card lines for fish that had none on how to catch them: Southeast, Southwest, Big Bend, then the Space Coast and Panhandle (Dec 30, 2026).

    python3 -I tools/last_howto_2026_12/changes.py            apply (safe to run again)
    python3 -I tools/last_howto_2026_12/changes.py --check    exit 1 if a run would change anything

Afterwards: tools/grade_sources.py, build_fish_guide.py, share_howto/build.py, build_species_docs.py. README.md has the method and the gaps.
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
GUIDE, REVIEWS = "data/fish-guide.json", "data/source-reviews.json"
READ = "Read twice through a page reader, Dec 30, 2026."


def src(title, url, kind, note=""):
    return {"title": title, "url": url, "kind": kind, "read": "yes", "area": "florida", "note": (READ + " " + note).strip()}


NOOK = "https://snooknookfl.com/fishing-reports/"
SOURCES = {
    "lh_fs_se2026": src("Florida Sportsman: Southeast Fishing Forecast (Capt. Jonathan Earhart, Stuart)", "https://www.floridasportsman.com/editorial/southeast-weekend-fishing-forecast/402042", "magazine", "Weekly reports; the page changes. Report used: Sept 4-7, 2026."),
    "lh_fs_s2026": src("Florida Sportsman: South Florida Fishing Forecast (Capt. Alan Sherman, Miami)", "https://www.floridasportsman.com/editorial/south-florida-weekend-fishing-forecast/402035", "magazine", "Weekly reports; the page changes. Report used: South Bay, Sept 17-21, 2026."),
    "lh_nook_2605": src("Snook Nook Bait & Tackle, Stuart: May 2026 report", NOOK + "may-2026-fishing-report-stuart-fl/", "store", "Size limits there were not copied."),
    "lh_nook_2607": src("Snook Nook Bait & Tackle, Stuart: July 2026 report", NOOK + "july-2026-fishing-report-stuart-fl/", "store"),
    "lh_nook_2512": src("Snook Nook Bait & Tackle, Stuart: December 2025 report", NOOK + "december-2025-fishing-report-stuart-fl/", "store"),
    "lh_nook_2503": src("Snook Nook Bait & Tackle, Stuart: March 2025 report", NOOK + "march-2025-fishing-report-stuart-fl/", "store"),
    "lh_cfp_lionfish": src("Central Florida Public Media: lionfish divers off Pompano Beach, September 2024", "https://www.cfpublic.org/environment/2024-09-10/hunt-kill-elusive-invasive-lionfish-floridas-reef", "magazine"),
    "lh_franks_mullet": src("Fishin' Franks, Port Charlotte: mullet", "https://www.fishinfranks.com/fish_mullet.htm", "store", "Frank Hommema ran the shop for 35 years, says WINK News. It has closed. Undated page."),
    "lh_gcf_jacks": src("Gulf Coast Fisherman, winter 2007: Jack Attack (Capt. Fred Everson, Ruskin)", "http://gulffishing.com/jackattack071.html", "magazine", "He guides from Ruskin and wrote two books on Tampa Bay fishing. Old: 2007."),
    "lh_espn_goliath": src("ESPN Outdoors, 2009: Goliath! (guide Ryan Rowan, North Port)", "https://www.espn.com/outdoors/general/columns/story?columnist=sutton_keith&id=4616655", "magazine", "Old: 2009."),
    "lh_sm_goliath": src("Sportsman Magazine, 2016: goliath grouper in southwest Florida (Capt. Chris O'Neill)", "https://www.sportsman-mag.com/p/goliath-grouper-fishing-southwest-florida", "magazine"),
    "lh_fs_pinfish": src("Florida Sportsman, 2018: pinfish trap basics (Capt. Billy Miller, Tampa Bay)", "https://www.floridasportsman.com/editorial/pinfish-trap-basics/401079", "magazine", "He won the King of the Beach kingfish tournament, says OutdoorHub."),
    "lh_markham_2301": src("West Central Florida reports, January 2023 (Capt. Ray Markham)", "https://www.captainraymarkham.com/about1-c1yfe", "charter", "Report used: Jan 20-22, 2023. It says silver trout."),
    "lh_nc_toney_2406": src("NatureCoaster: Capt. William Toney, Homosassa, June 4, 2024", "https://naturecoaster.com/homosassa-inshore-fishing-report-with-captain-toney-6-4-24/", "magazine", "The red snapper trip was Capt. Chris Wilkens's, as Capt. Toney tells it."),
    "lh_fs_bb2026": src("Florida Sportsman: Big Bend forecast (Capt. William Toney, Homosassa)", "https://www.floridasportsman.com/editorial/big-bend-weekend-fishing-forecast/402038", "magazine", "Weekly reports; the page changes. Report used: June 25."),
    "lh_toney_months": src("Homosassa month by month (Capt. William Toney), June 2026", "https://homosassainshorefishing.com/what-fish-are-in-season-in-homosassa/", "charter"),
    "lh_hoffman_pompano": src("Nature Coast Lady Anglers, 2014: pompano talk by Capt. Zack Hoffman, Crystal River", "https://www.naturecoastladyanglers.com/blog/capt-zach-hoffman-pompano", "magazine", "Limits there were not copied."),
    "lh_hag_1411": src("Sea Hag Marina, Steinhatchee: November 2014 report and December forecast (Capt. Rick Davidson)", "https://seahag.com/november-2014-fishing-report-forecast/", "charter"),
    "lh_ed_ec2026": src("Florida Sportsman: East Central Fishing Forecast (Capt. Rich Marchetti, June 2026)", "https://www.floridasportsman.com/editorial/forecasts-east-central/402092", "magazine", "Weekly reports; the page changes. Report used: June 19-21, 2026."),
    "lh_cam_ross_2005": src("Coastal Angler Magazine: Port Canaveral, May 2020 (Capt. Jim Ross)", "https://coastalanglermag.com/port-canaveral-banana-and-indian-river-lagoon-may-2020/", "magazine"),
    "lh_sf_sebastian": src("Sport Fishing: Sebastian Inlet (Capt. Glyn Austin)", "https://www.sportfishingmag.com/sebastian-inlet-inshore-fishing-variety/", "magazine"),
    "lh_ft_killer_2112": src("Florida Today: Space Coast catch report, December 2021 (Ed Killer)", "https://www.aol.com/news/pompano-beach-redfish-lagoons-lead-214027443.html", "magazine", "No date on the page; it names a December 4, 2021 trip."),
    "lh_halfhitch_nov": src("Half Hitch Tackle, Panama City to Navarre: November forecast", "https://halfhitch.com/blog/november-fishing-forecast", "store", "No year on the page. It also snags them on treble hooks; that was left out."),
}
SE, SW, BB, EC, PAN = ["SE"], ["SW"], ["BIGBEND"], ["ECF"], ["PAN"]
# fish, list, area, months, text, sources
LINES = [
    ("tarpon", "catch", SE, [9], "Treasure Coast: a big mullet, live or dead, on the bottom in deeper water along the channel edges.", ["lh_fs_se2026"]),
    ("tarpon", "catch", SE, [5, 7], "Stuart and Jensen Beach causeways: a live crab under a small float between the bridges on the outgoing tide.", ["lh_nook_2605", "lh_nook_2607"]),
    ("bonefish", "catch", SE, [12], "Stuart: anglers working pompano jigs on the Sailfish Flats pick up a few.", ["lh_nook_2512"]),
    ("great_barracuda", "catch", ["MIAMI"], [9], "South Biscayne Bay: flashy lures on the flats take big ones.", ["lh_fs_s2026"]),
    ("spotted_seatrout", "catch", SE, [4, 5, 6], "For a big one: a large topwater plug over grass with sandy potholes, 1½ to 3 ft deep.", ["tip:ed_zyak_atl_trout_big_mid_april_june"]),
    ("swordfish", "catch", SE, None, "Day rig off Miami: a 10-12 lb lead on 5 ft of 60 lb mono, and two strobe lights 15-25 ft above the bait.", ["tip:panos_sword_day_rig"]),
    ("red_drum", "catch", SE, [5], "Fort Pierce: a soft shrimp or small paddle tail along the mangrove edges of the spoil islands.", ["lh_nook_2605"]),
    ("red_drum", "catch", SE, [9], "Treasure Coast: live mullet at points, bends and structure where the current runs.", ["lh_fs_se2026"]),
    ("lane_snapper", "catch", SE, [12, 3], "Off Stuart: a chicken rig with bits of sardine on the reefs in 50-70 ft.", ["lh_nook_2512", "lh_nook_2503"]),
    ("lionfish", "look", SE, None, "Off Pompano Beach, divers search rocky and coral outcrops as deep as 100 ft.", ["lh_cfp_lionfish"]),
    ("striped_mullet", "catch", SW, None, "Charlotte Harbor: 4 to 6 No. 6 gold hooks under a bobber, tipped with bits of white plastic worm or peeled shrimp. Toss balls of oats and chicken mash close by.", ["lh_franks_mullet"]),
    ("crevalle_jack", "catch", SW, [1, 2, 3], "Tampa Bay's best months. Cast to the school, point the rod at the lure and reel as fast as you can.", ["lh_gcf_jacks"]),
    ("goliath_grouper", "catch", SW, None, "Old pilings near Boca Grande: a foot-long jack, or a live 15-18 in mullet. On the bite, hold on while the boat backs away. Let it go in the water.", ["lh_espn_goliath", "lh_sm_goliath"]),
    ("pinfish", "catch", SW, None, "Set a trap in a sand hole on deep grass inside a pass. A Tampa Bay captain baits it with 2 Spanish sardines for 4 hours.", ["lh_fs_pinfish"]),
    ("black_sea_bass", "catch", SW, [1], "Lower Tampa Bay: a curly tail jig tipped with shrimp over hard bottom.", ["lh_markham_2301"]),
    ("sand_seatrout", "catch", SW, [1], "Tampa Bay in 10-20 ft: two curly tail jigs in tandem for \"silver trout\", which is this fish or its smaller cousin, the silver seatrout.", ["lh_markham_2301"]),
    ("red_snapper", "catch", BB, [6], "A June trip 70 miles out for snapper and grouper used live pinfish, frozen threadfin and Spanish sardines, a Homosassa captain says.", ["lh_nc_toney_2406"]),
    ("white_grunt", "catch", BB, [6], "Off Homosassa: pinch the tail off a live shrimp, thread it on a 1/8 oz jighead, and fish the shallow rocks while the tide moves.", ["lh_fs_bb2026"]),
    ("striped_mullet", "catch", BB, None, "Crystal River: up to five tiny white flies under a small float, with a split shot at the bottom.", ["fs_mullet_rod"]),
    ("florida_pompano", "catch", BB, [3, 4], "Off Homosassa: small jigs or sand fleas along the nearshore areas.", ["lh_toney_months"]),
    ("florida_pompano", "catch", BB, [12, 1], "A Crystal River captain finds them by the spoil banks at the mouth of the Barge Canal. He likes a bit of shrimp on a 1/16 oz jighead, brought back fast.", ["lh_hoffman_pompano"]),
    ("sand_seatrout", "catch", BB, [12], "Off Steinhatchee: drift the humps by Little Bank and 9 Mile Bank in 4-9 ft, with a jig and soft bait or live shrimp close to the bottom.", ["lh_hag_1411"]),
    ("atlantic_croaker", "catch", EC, None, "Sebastian Inlet: a two-hook rig with chunks of Fishbites. A captain and two anglers caught live bait that way.", ["lh_sf_sebastian"]),
    ("atlantic_croaker", "catch", EC, [12], "Sebastian Inlet: pieces of shrimp, for croaker and sheepshead alike.", ["lh_ft_killer_2112"]),
    ("crevalle_jack", "catch", EC, [5], "Off Port Canaveral: anchor, drift or slow troll a live or cut bait near bait pods in 10-30 ft.", ["lh_cam_ross_2005"]),
    ("crevalle_jack", "catch", EC, [6], "Off the Sebastian area: topwater plugs for big jacks closer to shore, a captain says.", ["lh_ed_ec2026"]),
    ("striped_mullet", "catch", PAN, [11], "Throw a cast net off a dock. Roe mullet move through the bayous and passes and along the beach.", ["lh_halfhitch_nov"]),
]


def main():
    files = {}
    for n in (GUIDE, REVIEWS):
        with open(os.path.join(ROOT, n), encoding="utf-8") as h:
            files[n] = json.load(h)
    before = {n: json.dumps(v) for n, v in files.items()}
    files[REVIEWS]["sources"].update(SOURCES)
    for f, part, where, months, text, ids in LINES:
        rows = files[GUIDE]["fish"][f].setdefault(part, [])
        if not any(e["text"] == text for e in rows):
            rows.append({**({"months": months} if months else {}), "regions": where, "text": text, "src": ids})
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print("Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        path = os.path.join(ROOT, n)
        with open(path, encoding="utf-8") as h:
            end = "\n" if h.read().endswith("\n") else ""
        with open(path, "w", encoding="utf-8") as h:
            h.write(json.dumps(files[n], indent=1, ensure_ascii=False) + end)


main()

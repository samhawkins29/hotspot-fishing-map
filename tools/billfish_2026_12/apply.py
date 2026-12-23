#!/usr/bin/env python3
"""Sets the sailfish, blue marlin and white marlin values changed on 2026-12-23, and adds the sources behind them.

    python3 -I tools/billfish_2026_12/apply.py           apply (safe to run again)
    python3 -I tools/billfish_2026_12/apply.py --check   exit 1 if a run would change anything

Touches data/hotspot-rules.json, data/source-reviews.json, data/value-sources.json, data/source-match.json and
tools/regional_lists_2026_12_21/regional_tiers.json. Why each value: README.md in this folder.
Run tools/grade_sources.py and tools/build_fish_guide.py afterwards.
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CHECK = "--check" in sys.argv
FS = "https://www.floridasportsman.com/editorial/"
MM = "https://www.marlinmag.com/"

SOURCES = {
    "noaa_observer_log": ("NOAA SEFSC Pelagic Observer Program, 1992-2005: 1,173 longline sets off Florida watched by trained observers (OBIS). Areas and months worked out in tools/billfish_2026_12",
                          "https://obis.org/dataset/7aee17f1-d6e8-4204-a4b2-eafdf89563cf", "survey", "florida"),
    "jolley1977": ("Jolley JW. 1977. The biology and fishery of Atlantic sailfish from southeast Florida. Florida Marine Research Publications 28 (about 1,300 fish, 778 stomachs)",
                   "https://core.ac.uk/download/11016907.pdf", "report", "florida"),
    "mather1972": ("Mather FJ, Jones AC, Beardsley GL. 1972. Migration and distribution of white marlin and blue marlin in the Atlantic Ocean. Fishery Bulletin 70(2)",
                   "https://spo.nmfs.noaa.gov/sites/default/files/pdf-content/1972/702/mather.pdf", "paper", "southeast"),
    "andrzejaczek2023": ("Andrzejaczek S et al. 2023. Blue marlin tracked across the North Atlantic (66 satellite tags)",
                         "https://repository.library.noaa.gov/view/noaa/58935/noaa_58935_DS1.pdf", "paper", "atlantic"),
    "iccatbum": ("ICCAT Manual, chapter 2.1.6: description of blue marlin", "https://iccat.int/Documents/SCRS/Manual/CH2/2_1_6_BUM_ENG.pdf", "report", "range"),
    "andrzejaczek2024": ("Andrzejaczek S et al. 2024. Lunar cycle effects on pelagic predators and fisheries: tuna, billfish, sharks and rays (review)",
                         "https://billfish.org/wp-content/uploads/2025/01/Andrzejaczek-2024-Lunar-cycle-effects-on-pelagic-predators-and-fisheries-insights-into-tuna-billfish-sharks-and-rays.pdf", "paper", "range"),
    "ncsg_moon_tourn": ("NC Sea Grant: does the moon affect offshore tournament catch rates? (145 tournaments, New South Wales)",
                        "https://ncseagrant.ncsu.edu/hooklinescience/does-the-moon-affect-offshore-tournament-catch-rates", "university", "elsewhere"),
    "marrari2023": ("Marrari M et al. 2023. Sailfish and water temperature off Pacific Costa Rica. Frontiers in Marine Science",
                    "https://www.frontiersin.org/articles/10.3389/fmars.2023.1088006/full", "paper", "elsewhere"),
    "orbesen2017": ("Orbesen ES et al. 2017. Day and night catch of open-water fish in the Gulf, from longline observer records",
                    "https://www.bmis-bycatch.org/system/files/zotero_attachments/library_1/JTTI6DFM%20-%20Orbesen%20et%20al.%20-%202017%20-%20Diurnal%20patterns%20in%20Gulf%20of%20Mexico%20epipelagic%20pred.pdf", "paper", "southeast"),
    "fishbase_black": ("FishBase: Istiompax indica, black marlin", "https://fishbase.se/summary/217", "university", "range"),
    "scdnr_billfish": ("South Carolina DNR: Billfish (Sea Science)", "https://www.dnr.sc.gov/marine/pub/seascience/billfish.html", "agency", "southeast"),
    "noaa_hms_release": ("NOAA Fisheries: Careful catch and release brochure for tunas, sharks and billfish",
                         "https://www.fisheries.noaa.gov/s3//2021-04/cc_brochure_web_042021.pdf", "agency", "range"),
    "mm_david_sails": ("Marlin Magazine: South Florida sailfish tactics (Capt. Jimmy David)", MM + "south-florida-sailfish-tactics-jimmy-david/", "magazine", "florida"),
    "sws_spring_sails": ("Salt Water Sportsman: Spring sailfish off Miami (George Poveromo)", "https://www.saltwatersportsman.com/?p=54631", "magazine", "florida"),
    "sf_keys_sails": ("Sport Fishing: Keys sailfish (Capt. Ross Early)", "https://www.sportfishingmag.com/?p=46607", "magazine", "florida"),
    "fs_fathom_sails": ("Florida Sportsman: 100-Fathom Sails", FS + "regions_so_sr_9702_fathom/401982", "magazine", "florida"),
    "fs_sail_north": ("Florida Sportsman: Sailfish North (St. Augustine to Ponce)", FS + "sailfish-north/399804", "magazine", "florida"),
    "mm_staug": ("Marlin Magazine: St. Augustine's offshore fishing", MM + "exploring-st-augustines-offshore-fishing-paradise/", "magazine", "florida"),
    "ol_sail_coast": ("Outdoor Life: Sailfish coast, new hot spots (northeast Florida)", "https://outdoorlife.com/sailfish-coast-new-hot-spots", "magazine", "florida"),
    "fs_right_blues": ("Florida Sportsman: The Right Kind of Blues (Panhandle blue marlin)", FS + "the-right-kind-of-blues/396520", "magazine", "florida"),
    "fs_destin_slam": ("Florida Sportsman: Destin Billfish Slam", FS + "destin-billfish-slam/399941", "magazine", "florida"),
    "fs_out_panhandle": ("Florida Sportsman: Out of the Panhandle, Into the Fire (Dave Lear)", FS + "regions_ph_rs_9805_out/400121", "magazine", "florida"),
    "sws_gulf_marlin": ("Salt Water Sportsman: Gulf marlin at the Spur and DeSoto Canyon", "https://www.saltwatersportsman.com/?p=55545", "magazine", "southeast"),
    "mm_west_coast": ("Marlin Magazine: Marlin fishing off Florida's west coast", MM + "florida-west-coast-marlin-fishing/", "magazine", "florida"),
    "fs_blue_marlin": ("Florida Sportsman: Blue Marlin", FS + "bluemarlin/395345", "magazine", "florida"),
    "fs_canaveral_offshore": ("Florida Sportsman: Port Canaveral Offshore", FS + "east-central-offshore-action/397166", "magazine", "florida"),
}
PART = {"andrzejaczek2024", "marrari2023"}
# Read in full this round, or a wrong title or link put right.
UPDATES = {
    "kerstetter2011": {"read": "yes"},
    "lead_destin": {"title": "Marlin Magazine. Destin offshore fishing", "read": "yes"},
    "orbesen2008": {"title": "Orbesen ES, Hoolihan JP, Serafy JE, Snodgrass D, Peel EM, Prince ED. 2008. Transboundary movement of Atlantic istiophorid billfishes among international and U.S. waters inferred from mark-recapture studies. Marine Fisheries Review 70(1)",
                    "url": "https://spo.nmfs.noaa.gov/sites/default/files/pdf-content/MFR/mfr701/mfr7012.pdf", "read": "yes"},
    "luo2015": {"title": "Luo et al. 2015. Ocean heat content reveals secrets of fish migrations. PLoS ONE (tagged billfish and tuna, and how much time each spent along water edges)"},
    "satoh2004": {"title": "Satoh K et al. 2004. Stomachs of billfish from the open Atlantic (17 blue marlin, 32 white marlin, 42 sailfish)",
                  "url": "https://www.iccat.int/Documents/CVSP/CV056_2004/n_3/CV056031096.pdf"},
}
VALUES = {
    "sailfish": {
        "sst": ["lam2016", "kerstetter2011"],
        "depth": ["noaa_observer_log", "sf_winter_sails", "mm_david_sails", "fs_fathom_sails", "fs_sail_north"],
        "slope": ["sf_winter_sails", "fs_sail_north", "sws_spring_sails"],
        "front": ["richardson2009", "luo2015", "rooker2012"],
        "season": ["orbesen2008", "noaa_observer_log", "lam2016", "richardson2009", "jolley1977", "fs_sail_north", "fs_out_panhandle"],
        "spawning": ["richardson2009", "jolley1977"],
        "forage": ["jolley1977"],
    },
    "blue_marlin": {
        "sst": ["andrzejaczek2023", "iccatbum", "rooker2012", "kraus2011"],
        "depth": ["noaa_observer_log", "fs_right_blues", "fs_se_marlin", "fs_gulf_marlin"],
        "season": ["noaa_observer_log", "orbesen2008", "richardson2009", "fs_se_marlin", "fs_out_panhandle", "mm_west_coast"],
        "front": ["luo2015", "rooker2012"],
        "slope": ["kraus2011"],
        "spawning": ["richardson2009", "rooker2012"],
        "forage": ["iccatbum"],
    },
    "white_marlin": {
        "sst": ["iccatwhm2013"],
        "depth": ["iccatwhm2013", "noaa_observer_log"],
        "season": ["noaa_observer_log", "mather1972", "iccatwhm2013", "lead_destin", "fs_out_panhandle"],
        "front": ["luo2015", "iccatwhm2013", "rooker2012"],
        "slope": ["iccatwhm2013"],
        "spawning": ["iccatwhm2013", "rooker2012"],
        "forage": ["iccatwhm2013"],
    },
}
MATCHES = [
    {"source": "andrzejaczek2023", "fish": "blue_marlin", "florida": ["NE", "ECF", "SE", "KEYS"], "stock": "Same Atlantic fish, tagged across the western North Atlantic",
     "conditions": {
         "surface_temp_f": {"there": [77.5, 83.3], "how": "Surface where the tagged fish swam averaged 26.9 C, give or take 1.6."},
         "season": {"there": "North in summer, south in winter", "here": "Longline observers off northeast Florida had them most June to August", "match": "yes",
                    "how": "The same summer push north.", "here_src": "noaa_observer_log"}}},
]
SETS = {  # species -> path -> value
    "sailfish": {
        ("depth_ft",): {"min": 60, "opt_min": 90, "opt_max": 600, "max": 4000, "gate_max": False},
        ("depth_confidence",): "medium",
        ("season", "NE"): [0.3, 0.3, 0.4, 0.5, 0.6, 0.7, 0.7, 0.7, 0.7, 0.7, 0.6, 0.5],
        ("season", "ECF"): [0.9, 0.9, 0.9, 0.9, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.9, 0.9],
        ("season", "SE"): [1.0, 1.0, 1.0, 1.0, 0.8, 0.6, 0.6, 0.6, 0.5, 0.5, 1.0, 1.0],
        ("season", "SW"): [0.15, 0.15, 0.15, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.15, 0.15, 0.15],
        ("season", "PAN"): [0.1, 0.1, 0.1, 0.7, 0.7, 0.7, 0.6, 0.6, 0.6, 0.6, 0.1, 0.1],
        ("structure", "notes"): "Estimate, no study found. Southeast Florida fish often bite along the outer reef edge.",
        ("front", "notes"): "Tagged billfish spent much time near fronts and eddy edges (Luo 2015: all 8 sailfish over 60% of the time). Observer sets off Florida show only a weak link (tools/billfish_2026_12).",
        ("why", "depth"): "Best along the edge in about 90-600 ft. Captains fish 90-250 ft; past 300 ft, observed longline sets had them more often in the shallower water.",
        ("why", "season"): "Best along the reef edge off southeast and east-central Florida and the Keys in winter and early spring. Off northeast Florida, June to December. In the Panhandle, spring to fall.",
        ("caveats",): "The winter run is what captains and tags show. Summer comes from longline boats, which set farther out than most anglers fish. No study says what water color sailfish like.",
        ("spawning", "where"): "Straits of Florida along the Florida Current and Keys eddies, peak mid-July (larval surveys), and close to shore off southeast Florida from late May to early September (ripe fish).",
        ("forage",): [{"months": list(range(1, 13)), "items": ["small tunas and mackerels", "flyingfish", "jacks", "needlefish and ballyhoo", "herrings", "squid"]}],
    },
    "blue_marlin": {
        ("depth_confidence",): "medium",
        ("season", "NE"): [0.05, 0.05, 0.05, 0.05, 0.2, 0.5, 0.5, 0.5, 0.5, 0.2, 0.05, 0.05],
        ("season", "ECF"): [0.5] * 12,
        ("season", "SE"): [0.2, 0.2, 0.2, 0.2, 0.5, 0.5, 0.5, 0.5, 0.5, 0.2, 0.2, 0.2],
        ("season", "SW"): [0.1, 0.1, 0.1, 0.1, 0.1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.1, 0.1],
        ("why", "depth"): "Needs open water: best over about 400-4,000 ft. In the Gulf, observed longline sets had them more often in deeper water.",
        ("why", "season"): "Best off the Panhandle in summer. Off east-central Florida longline boats had them all year; off northeast and southwest Florida mostly in summer.",
        ("caveats",): "The Atlantic months come from longline boats far offshore, so they show when the fish are out there, not how often anglers catch one. No study says what water color they like.",
        ("forage",): [{"months": list(range(1, 13)), "items": ["small tunas and mackerels", "dolphinfish", "squid"]}],
    },
    "white_marlin": {
        ("season", "ECF"): [0.17, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        ("season", "SW"): [0.05, 0.05, 0.05, 0.05, 0.05, 0.5, 0.5, 0.5, 0.5, 0.5, 0.05, 0.05],
        ("season", "PAN"): [0.05, 0.05, 0.05, 0.05, 0.05, 0.6, 0.6, 0.6, 0.6, 0.5, 0.05, 0.05],
        ("season_basis",): "mixed",
        ("sst_source_ids",): ["iccatwhm2013"],
        ("why", "depth"): "Needs open water: best past about 330 ft, over canyons and drop-offs.",
        ("why", "season"): "Best off the Panhandle June to October. Off east-central Florida longline boats had them most in spring and fall. Southeast and Keys: spring.",
        ("caveats",): "Florida months now rest on longline boats far offshore and a few captains' reports. No study says what water color they like. Mostly in warm surface water, with dives to about 500-700 ft.",
    },
}
TECHNIQUES = {
    ("sailfish", 1): {"text": "Troll ballyhoo behind a dredge along the ledge in 100-300 ft, or slow-troll live baits around reefs and wrecks. Look for cigar minnow schools and flyingfish."},
    ("sailfish", 2): {"months": [4, 5, 6, 7, 8, 9, 10]},
    ("blue_marlin", 0): {"text": "Troll big lures at about 7 knots, or live-bait small tuna, along the 100-fathom curve, the Nipple, the Elbow and the DeSoto Canyon walls."},
    ("blue_marlin", 1): {"text": "Troll large lures or rigged baits along the Gulf Stream edge and drop-offs. Off southeast Florida, 200-800 ft in May and June."},
    ("white_marlin", 0): {"months": [5, 6, 7, 8, 9, 10], "regions": ["PAN", "NE", "ECF"]},
}
NEW_IDS = {"sailfish": ["noaa_observer_log", "jolley1977", "orbesen2008", "sf_winter_sails", "fs_sail_north", "mm_david_sails"],
           "blue_marlin": ["noaa_observer_log", "orbesen2008", "andrzejaczek2023", "iccatbum", "fs_right_blues", "fs_se_marlin"],
           "white_marlin": ["noaa_observer_log", "mather1972", "orbesen2008", "fs_out_panhandle"]}

BLACK = {"id": "black_marlin", "common_name": "Black marlin", "scientific_name": "Istiompax indica",
         "reason": "No confirmed Florida record found. It lives in the Pacific and Indian Oceans; the few in the Atlantic are strays from around South Africa, and a 1972 study could not tell whether old Atlantic reports were really this fish.",
         "sources": ["fishbase_black", "mather1972"]}


def load(p):
    return json.loads((ROOT / p).read_text(encoding="utf-8"))


changed = []


def save(p, data, end="\n"):
    text = json.dumps(data, ensure_ascii=False, indent=1) + end
    f = ROOT / p
    if f.read_text(encoding="utf-8") != text:
        changed.append(p)
        if not CHECK:
            f.write_text(text, encoding="utf-8")


def main():
    reviews = load("data/source-reviews.json")
    for sid, (title, url, kind, area) in SOURCES.items():
        reviews["sources"][sid] = {"title": title, "url": url, "kind": kind, "read": "part" if sid in PART else "yes", "area": area}
    for sid, new in UPDATES.items():
        reviews["sources"][sid].update(new)
    save("data/source-reviews.json", reviews)

    values = load("data/value-sources.json")
    values["fish"].update(VALUES)
    save("data/value-sources.json", values, "")

    match = load("data/source-match.json")
    for m in MATCHES:
        same = [i for i, x in enumerate(match["matches"]) if (x["source"], x["fish"]) == (m["source"], m["fish"])]
        if same:
            match["matches"][same[0]] = m
        else:
            match["matches"].append(m)
    save("data/source-match.json", match)

    rules = load("data/hotspot-rules.json")
    species = {s["id"]: s for s in rules["species"]}
    known = {s["id"] for s in rules["sources"]}
    for fid, sets in SETS.items():
        for path, value in sets.items():
            at = species[fid]
            for key in path[:-1]:
                at = at[key]
            at[path[-1]] = value
        for sid in NEW_IDS[fid]:
            if sid not in species[fid]["sources"]:
                species[fid]["sources"].append(sid)
            if sid not in known:
                known.add(sid)
                r = reviews["sources"][sid]
                rules["sources"].append({"id": sid, "citation": r["title"], "url": r["url"],
                                         "type": {"magazine": "magazine", "paper": "peer_reviewed", "report": "agency_report"}.get(r["kind"], "agency")})
    for (fid, i), new in TECHNIQUES.items():
        species[fid]["techniques"][i].update(new)

    if not any(x["id"] == BLACK["id"] for x in rules["excluded_species"]):
        rules["excluded_species"].append(BLACK)
    for sid in BLACK["sources"]:
        if sid not in known:
            rules["sources"].append({"id": sid, "citation": reviews["sources"][sid]["title"], "url": reviews["sources"][sid]["url"], "type": "academic_other"})

    tiers = load("tools/regional_lists_2026_12_21/regional_tiers.json")
    for fid in SETS:
        tiers["tiers"]["SW"][fid] = "occasional"
        block = rules["regional_species"]
        sw = block.get("regions", block).get("SW")
        if fid in sw.get("rare", []):
            sw["rare"].remove(fid)
        if fid not in sw["occasional"]:
            sw["occasional"].append(fid)
    save("tools/regional_lists_2026_12_21/regional_tiers.json", tiers)
    save("data/hotspot-rules.json", rules)
    print(("Would change " if CHECK else "Changed ") + ", ".join(changed) if changed else "Nothing to change")
    sys.exit(bool(CHECK and changed))


main()

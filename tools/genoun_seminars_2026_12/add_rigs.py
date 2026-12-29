#!/usr/bin/env python3
"""Add five rigs Capt. Mike Genoun ties in his seminar videos to data/tackle.json and data/rig-premium.json.

Applied once on 2026-12-24. It refuses to run again: edit the JSON files from now on. Lengths and strengths are what he
says in the videos; swivel and sleeve sizes he does not give are matched from the Rig Book's charts (sizeFrom: chart).
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VIDEO = {
    "fsftv_wahoo": ("Florida Sport Fishing TV: Hot new wahoo tactics seminar (Capt. Mike Genoun, video)", "3CJIeIJvSdc"),
    "fsftv_mutton": ("Florida Sport Fishing TV: Mutton snapper seminar (Capt. Mike Genoun, video)", "XS-MXCPw2Xs"),
    "fsftv_snook": ("Florida Sport Fishing TV: South Florida snook seminar (Capt. Mike Genoun, video)", "BnYmA-E5VIA"),
    "fsftv_deep": ("Florida Sport Fishing TV: Fishing deep seminar, planers and downriggers (Capt. Mike Genoun, video)", "YIyyIRVAmGc"),
    "fsftv_jig": ("Florida Sport Fishing TV: Slow pitch jigging seminar (Capt. Mike Genoun, video)", "qDA-94qRBGA"),
    "fsftv_grouper": ("Florida Sport Fishing TV: Grouper seminar (Capt. Mike Genoun, video)", "zvlh2xQXmPg"),
}


def load(name):
    return json.load(open(os.path.join(ROOT, "data", name), encoding="utf-8"))


def save(name, d):
    with open(os.path.join(ROOT, "data", name), "w", encoding="utf-8") as f:
        f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")


def part(type_, label, size=None, length=None, chart=False, branch=None):
    p = {"type": type_, "label": label}
    if size:
        p["size"] = size
    if length:
        p["length"] = length
    if chart:
        p["sizeFrom"] = "chart"
    if branch:
        p["branch"] = {"parts": branch[0], "connections": branch[1]}
    return p


def join(type_, name=None, size=None, chart=False):
    c = {"type": type_, "name": name}
    if size:
        c["size"] = size
    if chart:
        c["sizeFrom"] = "chart"
    return c


KNOT = join("knot")
CRIMP150 = join("crimp", "Crimp", "Jinkai size I / LI aluminum sleeve for 150 lb mono/fluoro", True)
CRIMP220 = join("crimp", "Crimp", "Jinkai size G / H aluminum sleeve for 220 lb mono/fluoro", True)


def jig_size(id_, label, for_, fish, main, leader, jig, extra):
    return {
        "id": id_, "label": label, "for": for_, "fish": fish,
        "parts": [f"{main} braid main line", f"10 ft of {leader} fluorocarbon", "75-100 lb solid ring, tied to the leader, then a split ring",
                  "Two assist hooks on the head and two on the tail, short enough that they can't reach each other", f"{jig} slow-pitch jig {extra}"],
        "basis": "sourced", "sources": ["fsftv_jig"],
        "art": {
            "parts": [part("braid", "Main line", main), part("fluoro", "Leader", leader, "10 ft"), part("assist-hook", "Assist hooks on the head"),
                      part("jig", "Slow-pitch jig", jig), part("assist-hook", "Assist hooks on the tail")],
            "connections": [join("knot", "Alberto knot"), join("clip", "Clinch knot to a solid ring, then a split ring"), join("clip", "Split ring"), join("clip", "Split ring")],
        },
    }


def snowy_branch():
    return ([part("mono", "Branch leader", "150 lb", "3-4 ft"), part("hook", "Inline circle hook", "9/0")], [CRIMP150, CRIMP150])


BRANCH = "Rated at least 150 lb (no three-way chart: match the heaviest line on it)"
RIGS = {
    "wahoo_plug": {
        "name": "Deep-diving plug rig for wahoo (Capt. Mike Genoun)", "kind": "troll",
        "parts": ["65 lb braid main line that changes color every 50 ft", "25-26 ft of 100 lb mono top shot (80 lb broke on him)",
                  "Black ball-bearing barrel swivel, no snap (he uses a 200 lb one)", "30 in of 220 lb extra-hard mono, with a small crimped loop at the plug",
                  "Deep-diving plug, 165, 180, 200 or 220 mm (he uses the Nomad DTX, a sponsor of his)",
                  "9/0 inline single hooks (VMC 8700) in place of the trebles, two 300 lb split rings on each"],
        "steps": ["Crimp the 220 lb mono between the swivel and the plug. Keep the loop at the plug small. No wire and no snap: the plug swims better.",
                  "Swap the hooks. Two split rings make each one hang right, with the rear hook's point up.",
                  "Set the farthest plug first: the 180 at 330 ft, the 165 at 280 ft, the 200 at 230 ft, the 220 at 180 ft. The closest one runs deepest and gets most of the bites.",
                  "Pull at about 10 mph. Go by the pull on the lure, not the GPS.",
                  "Feel the mono after every fish. If it is nicked, put on a fresh one. Change the split rings after 3-5 hours of trolling.",
                  "One strand of grass on a plug stops the bites. Clear it."],
        "when": "Wahoo along the edge in clean blue water, off Broward, Palm Beach and the Keys. Best before 9 or 10 a.m. Not for the Bahamas, where barracuda eat the plugs.",
        "basis": "sourced", "sources": ["fsftv_wahoo"],
        "art": {
            "parts": [part("braid", "Main line", "65 lb"), part("mono", "Top shot", "100 lb", "25-26 ft"),
                      part("swivel", "Ball-bearing barrel swivel", "Rated above 220 lb, e.g. SPRO #6 ball-bearing (300 lb)", chart=True),
                      part("mono", "Extra-hard mono leader", "220 lb", "30 in"), part("lure", "Deep-diving plug", "165-220 mm"), part("hook", "Inline single hook", "9/0")],
            "connections": [join("knot", "Alberto knot"), join("knot", "Improved clinch knot"), CRIMP220,
                            join("crimp", "Small loop, crimped", "Jinkai size G / H aluminum sleeve for 220 lb mono/fluoro", True), join("clip", "Two split rings")],
        },
    },
    "mutton_unclip": {
        "name": "Long-leader mutton rig with a lead you unclip (Capt. Mike Genoun)", "kind": "bottom",
        "parts": ["40 lb braid main line", "Small loop tied in the braid about 12 in above the leader knot", "50-60 ft of 40 lb fluorocarbon",
                  "7/0 inline circle hook", "8-16 oz bank sinker (usually 10-12 oz) on a short piece of 100 lb mono, with a ball-bearing snap at the top"],
        "steps": ["Tie the small loop in the braid, then join the fluorocarbon below it with a slim Albright knot (he takes 13 wraps).",
                  "Drop the bait first and let the long leader stream out. Clip the lead to the loop and throw it the other way from the bait.",
                  "When the lead touches, crank it up several turns so it doesn't thump the bottom. Put the rod in a holder.",
                  "Let a big one make its first run. Don't try to stop it.",
                  "When the lead reaches the rod, unclip it and keep reeling. Nobody has to hand-line the leader."],
        "when": "Big muttons on the sand well down-current of a wreck. Drift, don't anchor.",
        "basis": "sourced", "sources": ["fsftv_mutton"],
        "art": {
            "parts": [part("braid", "Main line", "40 lb"),
                      part("dropper-loop", "Small loop in the braid", branch=([
                          part("snap-swivel", "Ball-bearing snap swivel", "Rated above 100 lb, e.g. SPRO #5 snap swivel (165 lb)", chart=True),
                          part("mono", "Short sinker arm", "100 lb"), part("sinker", "Bank sinker", "8-16 oz")],
                          [join("clip", "Snapped on, comes off in the fight"), KNOT, KNOT])),
                      part("braid", "Braid below the loop", "40 lb", "about 12 in"), part("fluoro", "Leader", "40 lb", "50-60 ft"),
                      part("hook", "Inline circle hook", "7/0"), part("bait", "Fresh or live bait")],
            "connections": [join("loop", "Small loop"), join("loop", "Small loop"), join("knot", "Slim Albright knot"), KNOT, join("loop", "Hook point left showing")],
        },
    },
    "slow_pitch": {
        "name": "Slow-pitch jig rig (Capt. Mike Genoun)", "kind": "lure",
        "parts": ["20-30 lb braid: thinner as you go deeper", "10 ft of fluorocarbon: 30-40 lb, or 80 lb around kingfish", "75-100 lb solid ring and a split ring",
                  "Two assist hooks on the head and two on the tail", "150-450 g slow-pitch jig"],
        "steps": ["Join the braid and fluorocarbon with an Alberto knot small enough to pass the guides. No swivel, no wire.",
                  "Tie the leader to a solid ring. Hang the jig and the head hooks from it on a split ring, so you can change jigs in seconds.",
                  "Drop to the bottom every time and lock up. Keep the line as straight up and down as you can: reel up and drop again once it swings out.",
                  "Turn the reel a quarter, half or full turn and stop. The rod springs back and flips the jig on its side. Slow for bottom fish, a bit faster for tuna.",
                  "Watch the line on the drop. If it goes slack early, a fish has it.", "Don't pump the rod. Point it at the line and wind steadily.",
                  "Keep it off wrecks: four hooks snag."],
        "when": "Deep water in the middle of the day: his best bites come from 10 a.m. to 3 p.m.",
        "basis": "sourced", "sources": ["fsftv_jig", "fsftv_grouper"],
        "sizes": [
            jig_size("tilefish", "Tilefish", "Gray (blueline) and golden tilefish on mud", ["blueline_tilefish", "golden_tilefish"], "20 lb", "30-40 lb", "150-450 g", "with glow, heavier as you go deeper"),
            {**jig_size("grouper", "Red grouper", "Red grouper and scamp far west of the Keys, about 220 ft", ["red_grouper", "scamp"], "30 lb", "50 lb", "250 g", "leaf shape, with glow"), "sources": ["fsftv_grouper", "fsftv_jig"]},
            jig_size("kings", "Kingfish around", "Blackfin and reef fish where kingfish might bite you off", ["blackfin_tuna", "king_mackerel"], "30 lb", "80 lb", "150-450 g", "with flash and glow"),
        ],
        "default_size": "tilefish",
    },
    "grouper_weak_link": {
        "name": "Drift rig with a weak link to the lead (Capt. Mike Genoun)", "kind": "bottom",
        "parts": ["30 lb braid main line", "20-25 ft of 50 lb fluorocarbon top shot", "A barrel swivel that slides on the fluorocarbon",
                  "12-18 in of 20-30 lb mono from that swivel to a 10-16 oz bank sinker: the weak link", "50 lb ball-bearing barrel swivel",
                  "About 12 ft of 50 lb fluorocarbon", "9/0 inline circle hook"],
        "steps": ["Slide the first swivel onto the top shot before you tie on the second one.", "Hang the lead from the sliding swivel on the light mono. If it snags, only the lead is lost.",
                  "Bait with a whole 8-12 in squid or a slim fresh strip. It must not spin on the way down.",
                  "Use just enough lead to stay near bottom. Thin braid needs far less."],
        "when": "Drifting for red grouper, scamp and muttons in 200 ft or so, where you can't or shouldn't anchor.",
        "basis": "sourced", "sources": ["fsftv_grouper"],
        "art": {
            "parts": [part("braid", "Main line", "30 lb"), part("fluoro", "Top shot", "50 lb", "20-25 ft"),
                      part("swivel", "Sliding barrel swivel", "Rated at least 50 lb", chart=True, branch=([
                          part("mono", "Weak link", "20-30 lb", "12-18 in"), part("sinker", "Bank sinker", "10-16 oz")], [KNOT, KNOT])),
                      part("swivel", "Ball-bearing barrel swivel", "50 lb"), part("fluoro", "Leader", "50 lb", "about 12 ft"),
                      part("hook", "Inline circle hook", "9/0"), part("bait", "Whole squid or slim strip")],
            "connections": [KNOT, join("loop", "Threaded (swivel slides on the line)"), KNOT, KNOT, KNOT, join("loop", "Hooked once so it doesn't spin")],
        },
    },
    "snowy_two_hook": {
        "name": "Two-hook deep-drop rig for big snowies (Capt. Mike Genoun)", "kind": "bottom",
        "parts": ["Ball-bearing snap swivel on the braid", "150 lb extra-hard mono for the whole rig", "Two sleeve swivels crimped on: one about 12 in above the lead, one about 10 ft higher",
                  "3-4 ft of 150 lb mono from each to a 9/0 inline circle hook", "Ball-bearing snap swivel at the bottom, never a plain loop",
                  "2-3 lb of lead in light current (Gulf), 10-12 lb in the Gulf Stream"],
        "steps": ["Crimp the sleeve swivels on the trunk and the two long branches to them.", "Leave off the glow tubes. In the Keys he leaves the light off too: it brings sharks.",
                  "The low hook catches mostly tilefish. The high one catches most of the grouper.", "Wind the last stretch with care: two big fish can be on."],
        "when": "Snowy and yellowedge grouper in about 500-800 ft over low, rough bottom.",
        "basis": "sourced", "sources": ["fsftv_grouper"],
        "art": {
            "parts": [part("braid", "Main line"), part("snap-swivel", "Ball-bearing snap swivel", "Rated above 150 lb, e.g. SPRO #5 snap swivel (165 lb)", chart=True), part("mono", "Trunk line", "150 lb"),
                      part("three-way-swivel", "Sleeve swivel with a long branch", BRANCH, chart=True, branch=snowy_branch()), part("mono", "Trunk line", "150 lb", "about 10 ft"),
                      part("three-way-swivel", "Sleeve swivel with a long branch", BRANCH, chart=True, branch=snowy_branch()), part("mono", "Trunk line", "150 lb", "about 12 in"),
                      part("snap-swivel", "Ball-bearing snap swivel", "Rated above 150 lb, e.g. SPRO #5 snap swivel (165 lb)", chart=True), part("sinker", "Lead", "2-3 lb (10-12 lb in the Gulf Stream)")],
            "connections": [KNOT, join("clip", "Crimped loop on the snap"), CRIMP150, CRIMP150, CRIMP150, CRIMP150, CRIMP150, join("clip", "Snap")],
        },
    },
}

PREMIUM = {
    "tackle:wahoo_plug": {"swap": [{"at": ["3"], "use": "hardmono"}]},
    "tackle:mutton_unclip": {"swap": [{"at": ["3"], "use": "fluoro"}, {"at": ["4"], "use": "circle"}]},
    "tackle:slow_pitch": {"swap": [{"at": ["2", "4"], "use": "assist"}], "joints": [
        {"at": ["1"], "use": "rings", "type": "loop", "name": "Solid ring and split ring", "size": "Both rated above 80 lb: solid ring 5 (150 lb), split ring 8 (120 lb)"}]},
    "tackle:grouper_weak_link": {"swap": [{"at": ["1", "4"], "use": "fluoro"}, {"at": ["5"], "use": "circle"}]},
    "tackle:snowy_two_hook": {"swap": [{"at": ["2", "4", "6"], "use": "hardmono"}, {"at": ["3b1", "5b1"], "use": "circle"}]},
}

COMPARE = {
    "tackle:wahoo_plug": {"for": ["wahoo"], "tag": "Wahoo rig", "note": "Big plugs on heavy mono with no wire. Kings eat them too and can cut the leader."},
}


def main():
    t, prem, rev = load("tackle.json"), load("rig-premium.json"), load("source-reviews.json")
    if "wahoo_plug" in t["rigs"]:
        sys.exit("Already applied. Edit the JSON files instead.")
    for sid, (title, vid) in VIDEO.items():
        url = f"https://www.youtube.com/watch?v={vid}"
        t["sources"].append({"id": sid, "type": "magazine", "title": title, "url": url})
        rev["sources"][sid] = {"title": title, "url": url, "kind": "magazine", "read": "yes", "area": "florida",
                               "note": "Video: captions read in full Dec 24. He is sponsored by some of the makers he names."}
    t["rigs"].update(RIGS)
    prem["rigs"].update(PREMIUM)
    t["compare"][0]["rigs"].update(COMPARE)
    t["compare"][0]["sources"].append("fsftv_wahoo")

    sp = t["species"]

    def add(fish, key, *vals):
        s = sp[fish]
        if key not in s:
            s[key] = list(t["profiles"].get(s.get("profile"), {}).get(key, []))
        s[key] += [v for v in vals if v not in s[key]]

    add("wahoo", "rigs", "wahoo_plug")
    w = sp["wahoo"]
    w["focus"] = ["Wire or cable on high-speed lures and live baits: wahoo cut mono. On big deep-diving plugs Capt. Genoun uses 220 lb mono instead."
                  if x.startswith("Wire or cable everywhere") else x for x in w["focus"]]
    w["lures"] = ["Deep-diving plugs, 165-220 mm (Southeast and Keys)" if x == "Deep-diving plugs (Keys)" else x for x in w["lures"]]
    add("wahoo", "variations", "Four deep-diving plugs at about 10 mph (Capt. Genoun, Southeast and Keys).")
    add("wahoo", "sources", "fsftv_wahoo")
    add("mutton_snapper", "rigs", "mutton_unclip")
    add("mutton_snapper", "baits", "Fresh goggle-eye cut on a slant, or a kingfish strip folded skin to skin")
    add("mutton_snapper", "variations", "A 250 g slow-pitch jig in the bottom 20 ft while the bait rod soaks (Capt. Genoun).")
    add("mutton_snapper", "sources", "fsftv_mutton")
    add("red_grouper", "rigs", "grouper_weak_link", "slow_pitch")
    add("red_grouper", "sources", "fsftv_grouper")
    add("scamp", "rigs", "grouper_weak_link", "slow_pitch")
    add("scamp", "sources", "fsftv_grouper")
    add("snowy_grouper", "rigs", "snowy_two_hook")
    add("snowy_grouper", "sources", "fsftv_grouper")
    add("yellowedge_grouper", "rigs", "snowy_two_hook")
    add("yellowedge_grouper", "sources", "fsftv_grouper")
    for fish in ("golden_tilefish", "blueline_tilefish", "blackfin_tuna"):
        add(fish, "rigs", "slow_pitch")
        add(fish, "sources", "fsftv_jig")
    add("black_grouper", "variations", "Two 220 mm deep-diving plugs at 5 knots around the edges of Keys patch reefs in 26-35 ft (Capt. Genoun).")
    add("black_grouper", "sources", "fsftv_grouper")
    add("king_mackerel", "variations", "Summer heat: two planers at different depths with ballyhoo on 100 ft of 50 lb fluorocarbon, or live baits on two downriggers (Capt. Genoun, Southeast).")
    add("king_mackerel", "sources", "fsftv_deep")
    add("common_snook", "lures", "1-2 oz Flarehawk bucktail at bridges at night: white in clear water, chartreuse or red in dark")
    add("common_snook", "variations", "No bites in clear water: step the fluorocarbon down from 60 lb to 50, 40, then 30 (Capt. Genoun, Southeast).",
        "Spillways after rain, only while the gates are open: live cichlid, bluegill or shiner on 80 lb leader (Capt. Genoun, Southeast).")
    add("common_snook", "sources", "fsftv_snook")
    save("tackle.json", t)
    save("rig-premium.json", prem)
    save("source-reviews.json", rev)
    print(f"added {len(RIGS)} rigs, {len(VIDEO)} sources")


if __name__ == "__main__":
    main()

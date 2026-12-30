#!/usr/bin/env python3
"""Share a how-to between areas where the water, depth, season and bait match. Writes data/shared-howto.json. Rules: docs/SHARED-HOWTO.md.

    python3 -I tools/share_howto/build.py            # after tools/build_fish_guide.py
    python3 -I tools/share_howto/build.py --check    # exit 1 if the file is out of date
    python3 -I tools/share_howto/build.py --list     # every line that passes, and why the others don't

Every test must be SHOWN by a file. No figure on file means no sharing, so a new state gets nothing until its data is in:
  season  both areas show the fish that month, and dock interviews found it there (caught.json, 5 boats or more in that month)
  depth   a depth named in the line fits the fish's depths there; else the two areas' best depths overlap by half or more
  bait    a bait named in the line is around there that month (food-web.json; one marked "estimate" also needs a port in that area in the
          live bait guide); with no bait named, one of the fish's main foods is around in both areas
  water   a habitat named in the line is mapped there or used by this fish there; a line for certain months needs similar surface water
Never shared: a line in skip.json (names a place, a local hazard or a local rule), a tip marked place_bound, and where-to-go or when tips.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
OUT = os.path.join(DATA, "shared-howto.json")
MIN_BOATS, GATE, HALF = 5, 0.4, 0.5
ALL = list(range(1, 13))
# words in a line -> bait in food-web.json. None: not on file by area, so a line that needs it stays home
BAITS = [("round_scad", r"cigar minnow"), ("spanish_sardine", r"sardine"), ("thread_herring", r"threadfin|greenie|\bherring"), ("scaled_sardine", r"pilchard|whitebait"),
         ("menhaden", r"pog(y|ies)|menhaden"), ("ballyhoo", r"ballyhoo"), ("mullet", r"mullet"), ("blue_runner", r"blue runner|hardtail"), ("squid", r"\bsquid"),
         ("tomtate", r"tomtate|\bgrunts?\b"), ("pinfish", r"pinfish"), ("shrimp", r"\bshrimp"), ("crabs", r"\bcrabs?\b(?! trap)"),
         (None, r"fiddler|ghost shrimp|sand flea|\beels?\b|goggle.?eye|minnow(?!.*cigar)|croaker|\bclams?\b|oysters? or|, oyster|ladyfish|mojarra|bonito|bonita|skipjack|small tuna|small blackfin|mackerel (chunk|fillet|strip)|kingfish where")]
LURE_NOT_BAIT = re.compile(r"(soft|plastic|artificial|glass)[ -](plastic )?(shrimp|crab|minnow|bait)s?|shrimp boat|squid baits|minnow jig", re.I)
# words in a line -> what must be there: a mapped habitat the fish uses (inshore-rules.json), or None: not on file by area
HABITAT = [("seagrass", r"\bgrass\b"), ("oyster", r"oysters\b"), ("docks", r"\bdocks?\b|piling"), ("bridges", r"bridge"), ("hard_structure", r"jett(y|ies)"), ("inlet", r"\binlets?\b|\bpass\b"),
           (None, r"mangrove|\bflats?\b(?! (line|mud))|oil|\brigs\b|\bFADs?\b|crab trap|hump|canal|patch reef|lagoon|\bbay\b|\bring\b|\bpier\b|river|creek|\brays?\b|canyon|Gulf (side|wreck)|weeds?\b|sea fans")]
SEASONS = [(r"\bspring\b", [3, 4, 5]), (r"\bsummer\b", [6, 7, 8]), (r"(?<!the )(?<!and )(?<!it )\bfall\b", [9, 10, 11]), (r"\bwinter\b", [12, 1, 2])]
NOT_HOWTO = {"location", "timing", "depth", "safety", "release"}
PORT_AREA = {}


def load(name, folder=DATA):
    with open(os.path.join(folder, name), encoding="utf-8") as f:
        return json.load(f)


class Match:
    def __init__(self):
        self.rules = {s["id"]: s for s in load("hotspot-rules.json")["species"]}
        self.rare = {r: set(v["rare"]) for r, v in load("hotspot-rules.json")["regional_species"]["regions"].items()}
        self.inshore = load("inshore-rules.json")["species"]
        self.web = load("food-web.json")
        self.temp = load("florida-waters.json")["surface_temp_f"]["regions"]
        self.mapped = load("habitat.json", HERE)["areas"]
        self.caught = load("caught.json", HERE)["fish"]
        ports = load("ports.json", HERE)
        guide = next(s for s in load("guides/live-bait.json")["sections"] if s["id"] == "ports")
        self.port_text = {}
        for o in next(b for b in guide["blocks"] if "pick" in b)["pick"]["options"]:
            for r in ports.get(o["id"], []):
                self.port_text[r] = self.port_text.get(r, "") + json.dumps(o["blocks"], ensure_ascii=False)
        self.names = {r["id"]: r["name"].split(" (")[0] for r in load("hotspot-rules.json")["regions"]}
        self.areas = [r for r in next(iter(self.rules.values()))["season"]]

    def season(self, fish, area, month):
        s = self.rules[fish]["season"].get(area)
        return max(s[month - 1], (self.inshore.get(fish, {}).get("season_by_region", {}).get(area) or [0] * 12)[month - 1]) if s else 0

    def shows(self, fish, area, month):
        return fish not in self.rare.get(area, ()) and self.season(fish, area, month) >= GATE and self.caught.get(fish, {}).get(area, [0] * 12)[month - 1] >= MIN_BOATS

    def depth(self, fish, area):
        s = self.rules[fish]
        return (s.get("depth_ft_by_region") or {}).get(area) or s["depth_ft"]

    def bait_there(self, bait, area, month):
        p = self.web["prey"][bait]
        around = (p.get("around") or {}).get(area)
        if not around or int(around[month - 1]) < 2:
            return False
        word = next(w for b, w in BAITS if b == bait)
        return p["basis"] != "estimate" or bool(re.search(word, self.port_text.get(area, ""), re.I))

    def main_food(self, fish, area, month):
        """Main foods around in this area this month (a food with no figure by area says nothing)."""
        eats = [e["prey"] for e in (self.web["fish"].get(fish) or {}).get("eats", []) if e["amount"] == "main"]
        return {p for p in eats if int(((self.web["prey"][p].get("around") or {}).get(area) or "0" * 12)[month - 1]) >= 2}

    def water(self, a, b, month):
        """Surface water of the two areas that month: ranges overlap by half of the narrower one, or more."""
        if a not in self.temp or b not in self.temp:
            return False
        (l1, h1), (l2, h2) = self.temp[a][month - 1], self.temp[b][month - 1]
        return min(h1, h2) - max(l1, l2) >= HALF * min(h1 - l1, h2 - l2)

    def habitat(self, fish, area, word):
        """Mapped in this area (grass and oysters: near 1% or more of the water), and this fish uses it."""
        s, m = self.inshore.get(fish), self.mapped.get(area)
        if not s or not m or (word in ("seagrass", "oyster") and m[word] < 1):
            return False
        return max([s["affinity"].get(word, 0)] + [w["affinity_override"].get(word, 0) for w in s.get("seasonal", []) if area in w.get("regions", [area])]) >= 0.3

    def months(self, fish, text, homes, to, months, depth=None, needs=None):
        """The months a line from `homes` may show in `to`: (list, '') or ([], why not)."""
        text = LURE_NOT_BAIT.sub(" ", text)
        baits = [b for b, w in BAITS if re.search(w, text, re.I)] if not (needs or {}).get("bait") else needs["bait"]
        if self.rules[fish]["group"] == "reef_bottom" and re.search(r"\bjig|treble|\bJ.?hook|stinger", text, re.I) and (baits or re.search(r"\bbait", text, re.I)):
            return [], "hook rules differ"
        habitats = [h for h, w in HABITAT if re.search(w, text, re.I)]
        if None in baits:
            return [], "bait not on file by area"
        if None in habitats:
            return [], "habitat not on file by area"
        for h in habitats:
            if not self.habitat(fish, to, h):
                return [], f"{h} not shown there"
        home = next((h for h in homes if h in self.areas), None)
        if home is None or to not in self.areas:
            return [], "no season on file"
        named = [(float(a.replace(",", "")), float((b or a).replace(",", ""))) for a, b in re.findall(r"(?:\bin|over|to|near|about|across|depths? of|,)\s+(?:about |less than )?([\d,]*\d)(?:(?:-| to )([\d,]*\d))?\s*ft(?!\s*(?:of|back|up|above|branch|leader|off|out|down|high|farther))", text)]
        if depth and depth.get("max"):
            named = [(depth.get("min") or depth["max"], depth["max"])]
        d, h = self.depth(fish, to), self.depth(fish, home)
        if named:
            if any(lo < d["min"] or hi > d["max"] or lo > d["opt_max"] or hi < d["opt_min"] for lo, hi in named):
                return [], "depth"
        elif min(d["opt_max"], h["opt_max"]) - max(d["opt_min"], h["opt_min"]) < HALF * max(d["opt_max"] - d["opt_min"], h["opt_max"] - h["opt_min"]):
            return [], "depth"
        said = [ms for w, ms in SEASONS if re.search(w, text, re.I)]
        months = months or ALL
        dated = len(months) < 12 or bool(said)
        if said:
            months = [m for m in months if any(m in ms for ms in said)]
        why, ok = {}, []
        for m in months:
            if not (self.shows(fish, home, m) and self.shows(fish, to, m)):
                r = "season"
            elif baits and not all(self.bait_there(b, to, m) for b in baits):
                r = "bait"
            elif not baits and not self.main_food(fish, home, m) & self.main_food(fish, to, m):
                r = "food"
            elif dated and not self.water(home, to, m):
                r = "water temperature"
            else:
                ok.append(m)
                continue
            why[r] = why.get(r, 0) + 1
        return ok, "" if ok else max(why, key=why.get, default="season")


def port(p):
    """'Marathon (Florida Keys), FL' -> 'Marathon'."""
    return re.sub(r"^Fishes |,? (FL|AL|MS|LA|TX)\b| ?\([^)]*\)|;.*", "", p).strip()


def person(guide, experts, tips, src):
    """Who said it and from where: 'Capt. Kevin Lanier, Pensacola', or nothing when no captain is named with a home port."""
    for s in src:
        t = tips.get(s[4:]) if s.startswith("tip:") else None
        if t:
            e = experts[t["expert_id"]]
            if port(e.get("home_port") or "") not in ("", "Florida"):
                return {"who": e["name"], "port": port(e["home_port"])}
    return None


SMALL = {"MIAMI": "SE", "MIDGROUNDS": "BIGBEND"}  # small card areas inside the map's own. The Middle Grounds is one far-off place, so its lines stay there


def build(listing=False):
    m = Match()
    guide, lib, grades, skip = load("fish-guide.json"), load("expert-tips.json"), load("tip-grades.json")["tips"], load("skip.json", HERE)
    experts, tips = {e["id"]: e for e in lib["experts"]}, {t["id"]: t for t in lib["tips"]}
    only, no_tip = skip["lines"], set(skip["tips"])
    cards, shared_tips, log = {}, {}, []
    for fish, f in guide["fish"].items():
        for e in f.get("catch", []):
            if not e.get("regions"):
                continue
            by = person(guide, experts, tips, e["src"])
            homes = sorted({SMALL.get(r, r) for r in e["regions"]})
            why = "no captain and port named" if not by else "place, hazard or rule" if "MIDGROUNDS" in e["regions"] or any((tips.get(s[4:]) or {}).get("place_bound") for s in e["src"]) else ""
            for to in [a for a in m.areas if a not in homes and not (a == "KEYS" and "MIAMI" in e["regions"])]:
                ok, r = ([], why) if why else ([], "read by hand: stays home") if to not in only.get(e["text"], {"in": [to]})["in"] else m.months(fish, e["text"], homes, to, e.get("months"))
                if ok:
                    row = next((x for x in cards.setdefault(fish, []) if x["text"] == e["text"] and x["months"] == ok), None)
                    if row:
                        row["to"].append(to)
                    else:
                        cards[fish].append({"to": [to], "months": ok, "text": e["text"], **by, "from": homes, "area": " and ".join(m.names[h] for h in homes), "src": e["src"]})
                log.append((fish, "/".join(homes), to, ok, r, e["text"]))
    for t in lib["tips"]:
        e = experts[t["expert_id"]]
        homes = [r for r in t["regions"] if r in m.areas]
        if not homes or t["category"] in NOT_HOWTO or t.get("place_bound") or t["id"] in no_tip or not grades.get(t["id"], {}).get("use") or port(e.get("home_port") or "") in ("", "Florida") or t["review"]["status"] in ("conflicts", "retired"):
            continue
        for fish in t["species"]:
            if fish not in m.rules:
                continue
            for to in [a for a in m.areas if a not in homes]:
                ok, r = m.months(fish, t["claim"] + " " + t["summary"] + " " + (t["where_note"] or ""), homes, to, t["months"], t["depth_ft"], t.get("depends_on"))
                if ok:
                    shared_tips.setdefault(t["id"], {}).setdefault(fish, {})[to] = ok
                log.append((fish, "/".join(homes), to, ok, r, "TIP " + t["id"] + " | " + t["claim"]))
    out = {"about": "How-to lines and captain tips that also hold in another area: same fish at the dock, depth, bait and water. Built by tools/share_howto/build.py, never by hand. Rules: docs/SHARED-HOWTO.md.",
           "fish": {k: v for k, v in cards.items() if v}, "tips": shared_tips}
    return (out, log) if listing else out


def dump(o):
    row = lambda v: json.dumps(v, ensure_ascii=False)
    fish = ",\n".join(f"    {row(k)}: [\n" + ",\n".join("      " + row(e) for e in v) + "\n    ]" for k, v in o["fish"].items())
    return '{\n  "about": ' + row(o["about"]) + ',\n  "fish": {\n' + fish + '\n  },\n  "tips": {\n' + ",\n".join(f"    {row(k)}: {row(v)}" for k, v in o["tips"].items()) + "\n  }\n}\n"


def main():
    if "--list" in sys.argv:
        _, log = build(True)
        for r in log:
            print(*r[:3], ",".join(map(str, r[3])) or "NO: " + r[4], "|", r[5])
        return
    text = dump(build())
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    if "--check" in sys.argv:
        print("shared how-to is up to date" if old == text else "data/shared-howto.json is out of date: run tools/share_howto/build.py")
        sys.exit(old != text)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    o = json.loads(text)
    print(sum(len(v) for v in o["fish"].values()), "card lines for", len(o["fish"]), "fish;", len(o["tips"]), "captain tips")


if __name__ == "__main__":
    main()

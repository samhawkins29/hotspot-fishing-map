"""The shared sections of every fish file (docs/species/<fish>.md), filled from the data files.

One list of sections (SECTIONS), the same for all fish, so nothing can be on file for one fish and quietly missing for
another. Every line comes from a data file and carries its sources with their grades. A section with no source graded
C or better says so; nothing is filled with a guess. Method: docs/FISH-FILES.md.

Used by tools/build_species_docs.py (writes the files) and tools/check_fish_files.py (checks them). Needs only data/.
"""
import importlib.util
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), "data")
CARD_START, CARD_END = "<!-- card:start -->", "<!-- card:end -->"
MONTH_NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()

# (id, the question it answers, section title). The order here is the order in every file.
WHY, WANTS, LOOK, CATCH, CHECK = ("Why it's there", "What it's looking for", "What to look for", "How to catch it", "Checks")
SECTIONS = [
    ("bottom", WHY, "Bottom and structure"),
    ("depth", WHY, "Depth"),
    ("temp", WHY, "Water temperature"),
    ("water", WHY, "Breaks, color and drop-offs"),
    ("where", WHY, "Where it is by month and area"),
    ("spawning", WHY, "Spawning"),
    ("food", WANTS, "Food"),
    ("moves", WANTS, "Stays put or follows"),
    ("look", LOOK, "Signs to look for"),
    ("tackle", CATCH, "Rigs and tackle"),
    ("bait", CATCH, "Bait and lures"),
    ("method", CATCH, "How to fish it"),
    ("when", CATCH, "Best light, tide and moon"),
    ("bigger", CATCH, "Bigger fish"),
    ("release", CATCH, "Letting it go"),
    ("match", CHECK, "Studies from elsewhere"),
    ("rules", CHECK, "Size, bag and season rules"),
]
SHORT = {"bottom": "Bottom", "depth": "Depth", "temp": "Temp", "water": "Breaks", "where": "Where", "spawning": "Spawn", "food": "Food", "moves": "Moves",
         "look": "Signs", "tackle": "Rigs", "bait": "Bait", "method": "How", "when": "Tide, light", "bigger": "Bigger", "release": "Release",
         "match": "Elsewhere", "rules": "Rules"}
OK, PART, UNRATED, GAP, NA = "ok", "part", "unrated", "gap", "na"
MARK = {OK: "✓", PART: "part", UNRATED: "not rated", GAP: "**gap**", NA: "n/a"}
GAP_TEXT = "**Gap:** no source graded C or better yet."
USE_AT = 40       # the same cut-off as tools/grade_sources.py
MAX_TIPS = 6      # tips shown per section, best graded first
DAILY = re.compile(r"\b(dawn|dusk|daylight|sunrise|sunset|first light|morning|evening|afternoon|midday|night|a\.?m\.?|p\.?m\.?|tide|tides|moon|moons)\b", re.I)
GUESS = re.compile(r"\bestimate|not verified|not tested|little data|\bunknown\b", re.I)  # our own words for "no source": never shown as sourced
# what anglers call a fish, for telling whether a tip about several fish says anything about this one
NICKNAMES = {
    "atlantic_spadefish": ["spade"], "banded_rudderfish": ["rudder"], "blackfin_tuna": ["blackfin", "tuna"], "bluefin_tuna": ["bluefin"],
    "yellowfin_tuna": ["yellowfin", "tuna"], "bigeye_tuna": ["bigeye"], "skipjack_tuna": ["skipjack"], "little_tunny": ["bonito", "bonita", "false albacore"],
    "common_snook": ["snook"], "crevalle_jack": ["jack crevalle", "jacks"], "dolphinfish": ["mahi", "dolphin"], "florida_pompano": ["pompano"],
    "golden_tilefish": ["golden", "tilefish"], "blueline_tilefish": ["blueline", "tilefish"], "gray_snapper": ["mangrove", "mango"], "gray_triggerfish": ["trigger"],
    "great_barracuda": ["barracuda", "cuda"], "greater_amberjack": ["amberjack", "AJ"], "almaco_jack": ["almaco"], "king_mackerel": ["king"],
    "southern_flounder": ["flounder"], "gulf_flounder": ["flounder"], "southern_kingfish": ["whiting"], "gulf_kingfish": ["whiting"], "northern_kingfish": ["whiting"],
    "red_drum": ["red"], "black_drum": ["drum"], "spotted_seatrout": ["trout"], "red_grouper": ["grouper"], "gag": ["grouper"], "black_grouper": ["grouper"],
    "scamp": ["grouper"], "snowy_grouper": ["snowy", "snowies"], "yellowedge_grouper": ["yellowedge"], "red_snapper": ["snapper"], "vermilion_snapper": ["vermilion", "beeliner", "b-liner"],
    "mutton_snapper": ["mutton"], "yellowtail_snapper": ["yellowtail"], "lane_snapper": ["lane"], "queen_snapper": ["queen"], "cubera_snapper": ["cubera"],
    "sailfish": ["sail"], "blue_marlin": ["marlin", "billfish"], "white_marlin": ["marlin", "billfish"], "swordfish": ["sword"], "spanish_mackerel": ["spanish"],
    "black_sea_bass": ["sea bass"], "white_grunt": ["grunt"],
}
OUTSIDE = {"atlantic": "elsewhere in the US Atlantic", "elsewhere": "outside the region"}


def load(name, default=None):
    path = os.path.join(DATA, name)
    if default is not None and not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def months_str(ms):
    """[11, 12, 1, 4] -> "Nov-Jan, Apr"."""
    have = set(ms)
    if len(have) == 12:
        return "all year"
    runs = []
    for first in (m for m in range(1, 13) if m in have and (m - 2) % 12 + 1 not in have):
        last = first
        while last % 12 + 1 in have:
            last = last % 12 + 1
        runs.append(MONTH_NAMES[first - 1] + (f"-{MONTH_NAMES[last - 1]}" if last != first else ""))
    return ", ".join(runs)


def sentence(s):
    s = s.strip()
    return s if s[-1:] in ".!?" else s + "."


class Cards:
    def __init__(self):
        spec = importlib.util.spec_from_file_location("build_fish_guide", os.path.join(HERE, "build_fish_guide.py"))
        labels = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(labels)
        self.study_label, self.tip_credit = labels.study_label, labels.tip_table()
        rules = load("hotspot-rules.json")
        self.species = {s["id"]: s for s in rules["species"]}
        self.region_lists = rules["regional_species"]["regions"]
        self.reviews, built = load("source-reviews.json")["sources"], load("source-grades.json")
        self.grades, self.matches = built["sources"], built.get("matches", {})
        self.values = load("value-sources.json")["fish"]
        self.slow = load("slow-bite.json")["slow"]
        self.guide, self.food, self.tackle = load("fish-guide.json")["fish"], load("food-web.json"), load("tackle.json")
        self.tackle_src = {s["id"]: s for s in self.tackle["sources"]}
        spec = importlib.util.spec_from_file_location("grade_sources", os.path.join(HERE, "grade_sources.py"))
        grader = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(grader)
        self.grader = grader
        self.scored = {s["id"]: grader.scored(s, rules["scoring"]["group_default_weights"]) for s in rules["species"]}
        self.fish_rules = load("fish-rules.json")["species"]
        self.match_notes = {(m["source"], m["fish"]): m for m in load("source-match.json", {"matches": []})["matches"]}
        self.by_url = {self.url_key(r["url"]): i for i, r in self.reviews.items() if r.get("url")}
        self.tip_grades = load("tip-grades.json")["tips"]
        self.tips = {}
        for t in load("expert-tips.json")["tips"] + load("community-tips.json")["tips"]:
            if self.tip_grades[t["id"]]["use"]:
                for sid in (s for s in t["species"] if t["category"] == "release" or self.about(t, s)):
                    self.tips.setdefault(sid, []).append(t)
        for lst in self.tips.values():
            lst.sort(key=lambda t: (-self.tip_grades[t["id"]]["score"], t["id"]))

    def about(self, tip, sid):
        """A tip listed for several fish does not count for one it leaves out while naming the others."""
        if sid not in self.species:
            return False
        return self.speaks_of(tip, sid, tip["summary"] + " " + tip["claim"])

    def speaks_of(self, tip, sid, text):
        """The text names this fish, or names none of the tip's fish and so holds for them all."""
        named = lambda s: any(re.search(r"\b" + re.escape(n), text, re.I) for n in
                              [re.sub(r"\s*\(.*", "", self.species[s]["common_name"]), s.replace("_", " ")] + NICKNAMES.get(s, []))
        return named(sid) or not any(named(s) for s in tip["species"] if s in self.species)

    # sources

    @staticmethod
    def url_key(url):
        return re.sub(r"^https?://(www\.)?|/$", "", url)

    def usable(self, ids):
        return [i for i in ids or [] if self.grades.get(i, {}).get("score", 0) >= USE_AT]

    def backing(self, sid, key):
        """Sources that back a value here. As in grade_sources.py, a study from elsewhere has to match our water first."""
        def applies(i):
            if self.reviews[i]["area"] not in self.grader.AWAY or key not in self.grader.ABOUT:
                return True
            return self.grader.match_points(self.matches.get(f"{i} / {sid}", {}), key) is not None
        return [i for i in self.usable(self.values.get(sid, {}).get(key)) if applies(i)]

    def cite_one(self, sid):
        if sid.startswith("tip:"):
            (label, url), grade = self.tip_credit[sid[4:]], self.tip_grades[sid[4:]]["grade"]
        else:
            r = self.reviews[sid]
            label, url, grade = self.study_label(r["title"], r["kind"]), r.get("url"), self.grades[sid]["grade"]
        return f"[{label}]({url}) {grade}" if url else f"{label} {grade}"

    def cite(self, ids):
        return " (" + "; ".join(dict.fromkeys(self.cite_one(i) for i in ids)) + ")"

    # lines from each data file

    def guide_lines(self, sid, part):
        out = []
        for e in (self.slow.get(sid) if part == "slow" else self.guide.get(sid, {}).get(part)) or []:
            pre = ". ".join(x for x in [months_str(e["months"]) if e.get("months") else "", ", ".join(e.get("regions") or [])] if x)
            out.append((f"{pre}: " if pre else "") + sentence(e["text"]) + self.cite(e["src"]))
        return out

    def tip_lines(self, sid, categories, keep=lambda t: True, skip=(), says=None):
        """Usable captain, club and forum tips, always worded as a tip. The short version is shown, unless it leaves out
        this fish or what the section is about (`says`): then the full claim is."""
        out = []
        for t in self.tips.get(sid, []):
            if t["category"] in categories and t["id"] not in skip and keep(t):
                pre = ". ".join(x for x in [months_str(t["months"]) if t.get("months") else "", ", ".join(t.get("regions") or [])] if x)
                short = self.speaks_of(t, sid, t["summary"]) and (says is None or says.search(t["summary"]))
                text = t["summary"] if short else t["claim"]
                out.append(f"Tip{', ' + pre if pre else ''}: " + sentence(text) + self.cite(["tip:" + t["id"]]))
        return out[:MAX_TIPS]

    def in_guide(self, sid):
        """Tips the guide already uses for this fish."""
        return {s[4:] for lines in self.guide.get(sid, {}).values() for e in lines for s in e["src"] if s.startswith("tip:")}

    def value_line(self, sid, key, text):
        src = self.backing(sid, key)
        return [f"The app: {sentence(text)}" + self.cite(src)] if src and text and not GUESS.search(text) else []

    def unsourced(self, sid, keys):
        """Values the score uses that no usable source backs."""
        names = {"sst": "surface temperature", "front": "temperature break", "chlorophyll": "water color", "slope": "drop-off"}
        miss = [names.get(k, k) for k in keys if k in self.scored[sid] and not self.backing(sid, k)]
        return [f"**Still missing:** a source for the {' and '.join(miss)} value the score uses."] if miss else []

    def food_line(self, sid, key, text=None):
        f = self.food["fish"].get(sid)
        if not f or not f.get(key) or GUESS.search(f[key]):
            return []
        src = self.usable((f.get("src_for") or {}).get(key) or f["src"])
        return [sentence(text or f[key]) + self.cite(src)] if src else []

    def range_text(self, d):
        return f"best in {d['opt_min']:g}-{d['opt_max']:g} ft, found in {d['min']:g}-{d['max']:g} ft"

    def tackle_lines(self, sid, text, own, profile_id):
        """Trip prep's entry with its outside sources: (lines, state). Our own notes are not a source."""
        if not text:
            return [], GAP
        prof = self.tackle["profiles"].get(profile_id) or {}
        ids = (own or []) + (prof.get("sources") or [] if profile_id else [])
        outside = [self.tackle_src[i] for i in dict.fromkeys(ids) if i in self.tackle_src and self.tackle_src[i]["type"] != "project"]
        rated = self.usable(s["id"] if s["id"] in self.grades else self.by_url.get(self.url_key(s.get("url") or "")) for s in outside)
        if rated:
            return [sentence(text) + self.cite(rated)], OK
        if outside:
            links = "; ".join(f"[{s['title']}]({s['url']})" if s.get("url") else s["title"] for s in outside)
            return [f"**Source not rated yet:** {sentence(text)} ({links})"], UNRATED
        return [], GAP

    # the card

    def missing_regions(self, sid):
        """Areas where the fish is on the list but nothing says where it is, and the months nothing covers."""
        here = [r for r, l in self.region_lists.items() if sid not in l.get("rare", [])]
        year = self.guide.get(sid, {}).get("year") or []
        out = []
        for r in here:
            have = {m for e in year if not e.get("regions") or r in e["regions"] for m in e["months"]}
            if len(have) < 12:
                out.append((r, [m for m in range(1, 13) if m not in have]))
        return out

    def not_a_target(self, sid):
        return bool(re.match(r"(Protected|Prohibited)", self.species[sid].get("info_only_note") or ""))

    def section(self, sid, part):
        """(state, lines) for one section of one fish."""
        sp, why, tk = self.species[sid], self.species[sid].get("why") or {}, self.tackle["species"].get(sid) or {}
        prof_id = tk.get("profile")
        prof = self.tackle["profiles"].get(prof_id) or {}
        used, lines, state = self.in_guide(sid), [], None
        if self.not_a_target(sid) and part in ("tackle", "bait", "method", "when", "bigger"):
            return NA, ["Not a target: see it and let it be. " + sp["info_only_note"].split(". ")[0] + "."]
        if part == "bottom":
            lines = self.guide_lines(sid, "why") + self.food_line(sid, "finds_its_rock") + self.value_line(sid, "structure", why.get("structure"))
        elif part == "depth":
            by = [f"{r} {self.range_text(b)}" for r, b in (sp.get("depth_ft_by_region") or {}).items() if isinstance(b, dict)]
            lines = self.value_line(sid, "depth", "; ".join([self.range_text(sp["depth_ft"])] + by)) + self.tip_lines(sid, ["depth"], skip=used)
        elif part == "temp":
            t = sp["sst_f"]
            lines = self.guide_lines(sid, "temp")
            if sp.get("uses_sst_for_scoring") is not False and t.get("opt_min") is not None:
                lines += self.value_line(sid, "sst", f"surface water best at {t['opt_min']:g}-{t['opt_max']:g} °F, found at {t['min']:g}-{t['max']:g} °F"
                                         + "".join(f"; {r} best at {b['opt_min']:g}-{b['opt_max']:g} °F" for r, b in (sp.get("offshore_sst_f_by_region") or {}).items()))
        elif part == "water":
            for key in ("front", "chlorophyll", "slope"):
                lines += self.value_line(sid, key, why.get(key))
        elif part == "where":
            lines = self.guide_lines(sid, "year")
            state = OK if lines else GAP
            lines += self.tip_lines(sid, ["location"], skip=used) + self.tip_lines(sid, ["timing"], lambda t: not DAILY.search(t["claim"]), used)
            if state == OK and self.missing_regions(sid):
                state = PART
                lines.append("**Still missing:** " + "; ".join(f"{r} {months_str(ms)}" for r, ms in self.missing_regions(sid)) + ".")
        elif part == "spawning":
            s = sp.get("spawning") or {}
            when = months_str(sorted(s.get("months") or []))
            lines = self.value_line(sid, "spawning", ". ".join(x for x in [when, s.get("where")] if x and not GUESS.search(x)))
        elif part == "food":
            lines = self.food_line(sid, "diet") + self.guide_lines(sid, "wants")
            if not lines:
                lines = self.value_line(sid, "forage", "; ".join(", ".join(f["items"]) for f in sp.get("forage") or []))
        elif part == "moves":
            lines = self.food_line(sid, "follows_food") + self.guide_lines(sid, "follows")
        elif part == "look":
            lines = self.guide_lines(sid, "look")
        elif part == "tackle":
            rigs = [self.tackle["rigs"][r]["name"] for r in tk.get("rigs", prof.get("rigs", [])) if r in self.tackle["rigs"]]
            setups = [self.tackle["setups"][s]["name"] for s in tk.get("setups", prof.get("setups", [])) if s in self.tackle["setups"]]
            text = ". ".join(x for x in ["Rigs: " + ", ".join(rigs) if rigs else "", "Rods: " + ", ".join(setups) if setups else ""] if x)
            lines, state = self.tackle_lines(sid, text, tk.get("sources"), prof_id if not (tk.get("rigs") and tk.get("setups")) else None)
            tips = self.tip_lines(sid, ["rig", "tackle"], skip=used)
            lines, state = lines + tips, OK if tips else state
        elif part == "bait":
            baits, lures = tk.get("baits", prof.get("baits", [])), tk.get("lures", prof.get("lures", []))
            text = ". ".join(x for x in ["Bait: " + ", ".join(baits) if baits else "", "Lures: " + ", ".join(lures) if lures else ""] if x)
            lines, state = self.tackle_lines(sid, text, tk.get("sources"), prof_id if not tk.get("baits") or (lures and not tk.get("lures")) else None)
            tips = self.tip_lines(sid, ["bait"], skip=used)
            lines, state = lines + tips, OK if tips else state
        elif part == "method":
            focus = tk.get("focus", prof.get("focus", []))
            lines, state = self.tackle_lines(sid, " ".join(sentence(x) for x in focus), tk.get("sources"), None if tk.get("focus") else prof_id)
            own = self.guide_lines(sid, "catch") + ["If it's slow: " + x for x in self.guide_lines(sid, "slow")] + self.tip_lines(sid, ["technique", "fight", "boat_handling"], skip=used)
            lines, state = own + lines, OK if own else state
        elif part == "when":
            lines = self.guide_lines(sid, "when") + self.tip_lines(sid, ["timing", "technique"], lambda t: DAILY.search(t["claim"]), used, DAILY)
        elif part == "bigger":
            lines = self.guide_lines(sid, "bigger")
        elif part == "release":
            lines = self.guide_lines(sid, "release") + self.tip_lines(sid, ["release"], skip=used)
        elif part == "match":
            return self.match_section(sid)
        elif part == "rules":
            r = self.fish_rules.get(sid)
            if r:
                return OK, [f"On file from [{r['source']}]({r['url']}), checked daily (`data/fish-rules.json`). Confirm in the FWC Fish Rules app or with FWC/NOAA."]
        if state is None:
            state = OK if lines else GAP
        if state == OK:
            miss = self.unsourced(sid, {"bottom": ["structure"], "depth": ["depth"], "temp": ["sst"], "water": ["front", "chlorophyll", "slope"]}.get(part, []))
            state, lines = PART if miss else OK, lines + miss
        return state, ([GAP_TEXT] if state == GAP else []) + lines

    def match_section(self, sid):
        """Sources from outside the southeast that back a value here, and how their water compares with ours."""
        backs = {}
        for key, ids in self.values.get(sid, {}).items():
            for i in self.usable(ids):
                if self.reviews[i]["area"] in OUTSIDE:
                    backs.setdefault(i, []).append(key)
        for part, entries in self.guide.get(sid, {}).items():
            for i in (s for e in entries for s in e["src"] if not s.startswith("tip:")):
                if self.reviews[i]["area"] in OUTSIDE:
                    backs.setdefault(i, []).append("guide " + part)
        if not backs:
            return OK, ["None used. Everything above comes from Florida, the southeast, or reviews of the fish across its whole range."]
        lines, open_ = [], 0
        for i, keys in sorted(backs.items()):
            m, verdict = self.match_notes.get((i, sid)), self.matches.get(f"{i} / {sid}") or {}
            says = f"{self.cite([i])[2:-1]}, from {OUTSIDE[self.reviews[i]['area']]}, used for {', '.join(dict.fromkeys(keys))}: "
            if m and verdict:
                notes = [f"{c.replace('_', ' ')} {verdict[c]}" + (f" ({v['how']})" if v.get("how") else "") for c, v in m["conditions"].items() if c in verdict]
                lines.append(says + "matches ours on " + "; ".join(notes) + "." + (f" Stock: {sentence(m['stock'])}" if m.get("stock") else ""))
            else:
                open_ += 1
                lines.append(says + "**not compared with our water yet.**")
        return (GAP if open_ else OK), lines

    def card(self, sid):
        """The generated card, as markdown."""
        L, head = [], None
        L.append("Same sections in every fish file, filled from `data/` by `tools/build_species_docs.py`. Do not edit here. "
                 "Letters are source grades, A best ([SOURCE-RATINGS.md](../SOURCE-RATINGS.md)). \"The app\" means the value the score uses. "
                 "Gaps are left open on purpose ([all gaps](GAPS.md)).")
        for part, question, title in SECTIONS:
            if question != head:
                L += ["", f"## {question}"]
                head = question
            _, lines = self.section(sid, part)
            L += ["", f"### {title}", ""] + ["- " + x for x in lines]
        return "\n".join(L) + "\n"

    def states(self):
        return {sid: {part: self.section(sid, part)[0] for part, _, _ in SECTIONS} for sid in self.species}

    def gaps_page(self, uncited):
        """docs/species/GAPS.md. `uncited`: research-note lines with no source, per fish."""
        st = self.states()
        count = lambda part, k: sum(v[part] == k for v in st.values())
        L = ["# What is missing, fish by fish", "",
             "Built by `tools/build_species_docs.py` from the same sections as every fish file ([how it works](../FISH-FILES.md)). Do not edit by hand. "
             "A gap means no source graded C or better was found yet. It is never filled with a guess.", "",
             "- **✓** sourced. **part** some of it is sourced; the fish file says what is missing. **not rated** there is a source, but nobody has graded it. "
             "**gap** nothing usable. **n/a** a protected fish, so no advice on catching it.", "",
             f"## By section ({len(st)} fish)", "", "| Question | Section | ✓ | part | not rated | gap | n/a |", "|---|---|---|---|---|---|---|"]
        for part, question, title in SECTIONS:
            L.append(f"| {question} | {title} | " + " | ".join(str(count(part, k)) for k in (OK, PART, UNRATED, GAP, NA)) + " |")
        L += ["", "## By fish", "", "Most gaps first. The last column counts lines in the hand-kept research notes that cite nothing.", "",
              "| Fish | Gaps | " + " | ".join(SHORT[p] for p, _, _ in SECTIONS) + " | Notes with no source |", "|---|---|" + "---|" * (len(SECTIONS) + 1)]
        gaps = lambda sid: sum(v == GAP for v in st[sid].values())
        for sid in sorted(st, key=lambda s: (-gaps(s), self.species[s]["common_name"])):
            L.append(f"| [{self.species[sid]['common_name']}]({sid}.md) | {gaps(sid)} | " + " | ".join(MARK[st[sid][p]] for p, _, _ in SECTIONS) + f" | {uncited.get(sid, 0)} |")
        return "\n".join(L) + "\n"

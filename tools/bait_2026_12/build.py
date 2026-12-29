#!/usr/bin/env python3
"""Put the checked diets and the measured bait months into data/food-web.json and data/source-reviews.json.

Reads   diets/*.json         what the first readers found, with the sentence or table row behind each line
        diets/check_*.json   what a second reader corrected (these win)
        bait-months.json     share of angler interviews that caught each bait, by area and month (months.py)
No scoring file is touched. Safe to run twice. Run: python3 -I tools/bait_2026_12/build.py
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
FIELDS = ("diet_basis", "diet", "moves", "follows_food", "finds_its_rock", "feeds")
# one food, two names in the readers' files
SAME = {"coquina": "small_clams", "mysids": "tiny_crustaceans", "amphipods": "tiny_crustaceans", "blue_crab": "crabs",
        "croaker_spot": "small_drums", "small_fish": "other_fish", "sea_snails": "snails"}
# foods a study named only as a family: they are around when any of these is
FAMILY = {"sardine_herring_mix": ["spanish_sardine", "thread_herring", "scaled_sardine", "menhaden"], "small_jacks": ["round_scad", "blue_runner"]}
RENAME_PREY = {"small_clams": "small clams and coquinas", "tiny_crustaceans": "tiny shrimp-like animals (amphipods, mysids)",
               "small_drums": "small croaker, spot, whiting and silver perch", "other_fish": "other fish (kinds not named)",
               "sardine_herring_mix": "sardines and herrings", "small_jacks": "small jacks and scads", "snails": "snails and whelks"}
# the same id means a different paper or page in our list
RENAME_SRC = {"hansen2015": "hansen2015_thesis", "fwc_permit": "fwcp_permit", "crabtree1998_abs": "crabtree1998_bonefish",
              # an abstract and its paper, or a page we already rate under another id
              "blewett2006_abs": "blewett2006", "armitage1980_abs": "armitage1980", "gutierrez2023_abs": "gutierrez2023", "moran2025abs": "moran2025",
              "hansen2015abs": "hansen2015_thesis", "fwc_blackdrum": "fwcp_black_drum", "fwc_pompano": "fwcp_florida_pompano",
              "fwc_southern_kingfish": "fwcp_southern_kingfish", "fwc_gulf_kingfish": "fwcp_gulf_kingfish", "fwc_northern_kingfish": "fwc_nkingfish",
              "fwc_croaker": "fwcp_atlantic_croaker", "fwc_blue_runner": "fwcp_blue_runner", "sedar4dw7": "cummings2003"}
# where a study was done, when its description would be read wrongly below
AREA_FIX = {"rehage2022": "florida", "galbraith2022": "atlantic", "freeman1977": "atlantic", "fao_cuba": "atlantic", "saloman1983spm": "southeast",
            "saloman1984blue": "southeast", "saloman1984crev": "southeast", "manooch1984": "southeast",
            "vaudo2017": "atlantic", "forget2020": "elsewhere", "branham2022": "southeast", "mendoza2003": "atlantic"}
WHERE = {"small_drums": "Grass beds, bays and the bottom near shore.", "dwarf_herring": "Not known.", "other_fish": "Not known. The studies did not say which fish."}
# plain words: "opened" is about papers, not stomachs
WORDS = [("No Florida stomachs opened", "None from Florida"), ("No Florida adult stomachs opened", "No grown fish from Florida"),
         ("No Florida stomach counts opened", "No counts from Florida"), ("No Florida or Caribbean adult stomachs opened", "None from Florida"),
         ("The only counted stomachs opened are", "The only counted stomachs are"), ("No study of adult fish opened", "No grown fish"),
         ("No study of grown ones could be opened", "No grown fish"), ("No adult stomach study opened", "No stomach study found"), ("No stomach study opened", "No stomach study found"),
         ("is known only through the Mississippi paper", "is quoted in the Mississippi paper"), ("are known only through reviews", "are quoted in reviews"),
         ("Fish sizes not told in what was read. ", ""), (" 86 from far off the southeast US also held mostly fish.", ""), (" Abstract only.", "")]
# never confirmed by the second reader
DROP = {("atlantic_spadefish", "seagrass_algae"), ("atlantic_croaker", "hard_growth")}
DROP_TEXT = {("margate", "feeds")}
# where the second reader's new sentence comes from
ALSO = {"red_drum": ("follows_food", "bacheler2008"), "spotted_seatrout": ("finds_its_rock", "boucek2017"), "skipjack_tuna": ("finds_its_rock", "schaefer2004"),
        "queen_snapper": ("finds_its_rock", "overly2024"), "crevalle_jack": ("moves", "gervasi2025"), "sheepshead": ("finds_its_rock", "fwc_sheepshead")}
# named in the text of the page, missed in the food list
MORE = {"tarpon": [("sea_catfish", "some"), ("sardine_herring_mix", "some")]}
# foods whose usual bait would be the wrong thing to put on a hook for this fish (None = suggest no bait at all)
NO_BAIT = {"red_drum": ["anchovies"], "spotted_seatrout": ["anchovies", "crabs"], "southern_flounder": ["anchovies"], "sand_seatrout": ["anchovies"],
           "weakfish": ["anchovies"], "ladyfish": ["anchovies"], "black_drum": ["hard_growth"], "lionfish": None, "striped_mullet": None}
AREA = [("florida", r"florida|jacksonville|indian river|tampa|charlotte|keys|biscayne|miami|palm beach|anclote|apalach|brevard|broward"),
        ("southeast", r"carolina|georgia|mississippi|louisiana|texas|alabama|gulf|southeast|south atlantic|barataria|venice"),
        ("range", r"not stated|summary|review|whole atlantic|range"),
        ("atlantic", r"chesapeake|new jersey|hatteras|middle atlantic|northeast us|northwest atlantic|north atlantic|east coast|western|hudson|virginia|massachusetts|bahamas|caribbean|puerto rico|belize|cuba|virgin|bimini|batabano|havana|croix")]
KIND = {"thesis": "university", "club": "charter"}


def load(*p):
    with open(os.path.join(*p), encoding="utf-8") as f:
        return json.load(f)


def flat(o):
    return json.dumps(o, ensure_ascii=False)


def dump_web(w):
    """The file's own layout: one source, one food line and one text per row."""
    out = ["{"] + [f' "{k}": {flat(w[k])},' for k in ("version", "updated", "about")]
    out.append(' "levels": { ' + ", ".join(f'"{k}": {flat(v)}' for k, v in w["levels"].items()) + " },")
    out += [' "sources": {', ",\n".join(f'  "{k}": {flat(s)}' for k, s in w["sources"].items()), " },"]
    prey = []
    for k, p in w["prey"].items():
        rows = []
        for f, v in p.items():
            if f == "around":
                rows.append('   "around": { ' + ", ".join(f'"{r}": "{x}"' for r, x in v.items()) + " }")
            else:
                rows.append(f'   "{f}": {flat(v)}')
        prey.append(f'  "{k}": {{\n' + ",\n".join(rows) + "\n  }")
    fish = []
    for k, e in w["fish"].items():
        rows = ['   "eats": [\n' + ",\n".join("    { " + ", ".join(f'"{a}": {flat(b)}' for a, b in x.items()) + " }" for x in e["eats"]) + "\n   ]"]
        rows += [f'   "{f}": {flat(v)}' for f, v in e.items() if f != "eats"]
        fish.append(f'  "{k}": {{\n' + ",\n".join(rows) + "\n  }")
    return "\n".join(out + [' "prey": {', ",\n".join(prey), " },", ' "fish": {', ",\n".join(fish), " }", "}"]) + "\n"


def corrected(entry, chk):
    """First reader's entry with the second reader's corrections."""
    e = dict(entry)
    for field in ("eats",) + FIELDS:
        c = chk.get(field)
        if not isinstance(c, dict) or c.get("verdict") not in ("fix", "unsupported"):
            continue
        assert c["verdict"] == "unsupported" or c.get("corrected_value") is not None, field
        e[field] = c.get("corrected_value")
    return e


def main():
    web, reviews = load(DATA, "food-web.json"), load(DATA, "source-reviews.json")
    R = reviews["sources"]
    files = {n: load(HERE, "diets", n + ".json") for n in ("inshore_a", "inshore_b", "coastal", "offshore", "check_inshore", "check_offshore")}
    order = list(load(DATA, "fish-guide.json")["fish"])

    new, prey_new, sources = {}, {}, {}
    for n, d in files.items():
        chk = files["check_inshore" if "inshore" in n else "check_offshore"]
        for k, s in (d.get("sources") or d.get("new_sources") or {}).items():
            sources.setdefault(RENAME_SRC.get(k, k), s)
        for k, p in (d.get("prey_new") or d.get("new_prey") or {}).items():
            k = SAME.get(k, k)
            have = prey_new.setdefault(k, dict(p))
            for f in ("bait", "where"):
                have[f] = have.get(f) or p.get(f)
            have["src"] = list(dict.fromkeys((have.get("src") or []) + (p.get("src") or [])))
        for k, e in (d.get("fish") or {}).items():
            new[k] = corrected(e, chk.get(k, {}))
        for k, e in {**(d.get("new_fish") or {}), **(d.get("new_fish_agency_only") or {})}.items():
            new[k] = e

    for k, e in new.items():
        eats, src = {}, []
        for x in e["eats"]:
            p = SAME.get(x["prey"], x["prey"])
            if (k, x["prey"]) in DROP or p == k:
                continue
            rank = ("main", "some", "little")
            if p not in eats or rank.index(x["amount"]) < rank.index(eats[p]["amount"]):
                eats[p] = {"prey": p, "amount": x["amount"], **({"ft": x["ft"]} if x.get("ft") else {})}
            src += x.get("src") or []
            if NO_BAIT.get(k, ()) is None or p in NO_BAIT.get(k, ()):
                eats[p]["bait"] = None
        for p, amount in MORE.get(k, []):
            eats[p] = {"prey": p, "amount": amount}
        src = list(dict.fromkeys(RENAME_SRC.get(s, s) for s in src + (e.get("src") or []) + list(ALSO.get(k, ())[1:])))
        out = {"eats": sorted(eats.values(), key=lambda x: ("main", "some", "little").index(x["amount"]))}
        out.update({f: (e.get(f) or "").replace(" \u2014 ", ", ") or None for f in FIELDS})
        for f in [f for f in FIELDS if (k, f) in DROP_TEXT]:
            out[f] = None
        for a, b in WORDS:
            out["diet_basis"] = out["diet_basis"].replace(a, b)
        if not out["feeds"]:
            del out["feeds"]
        old = web["fish"].get(k, {})
        if old.get("bottom_temp"):
            out["bottom_temp"] = old["bottom_temp"]
        # which source backs which text, for the fish files
        proof, by = e.get("evidence") or {}, {"diet": [RENAME_SRC.get(s, s) for x in e["eats"] for s in x.get("src") or []]}
        for f in ("follows_food", "finds_its_rock"):
            rows = proof.get(f) or []
            by[f] = [RENAME_SRC.get(r["src"], r["src"]) for r in (rows if isinstance(rows, list) else [rows]) if isinstance(r, dict) and isinstance(r.get("src"), str)]
        if k in ALSO:
            by.setdefault(ALSO[k][0], []).append(ALSO[k][1])
        if k == "red_drum":  # the 1978 paper only suggested it; the two tagging studies measured it
            by["follows_food"] = ["bacheler2008", "reyier2010"]
        by = {f: [s for s in dict.fromkeys(v) if s in src] for f, v in by.items() if out.get(f)}
        web["fish"][k] = {**out, "src": src, "src_for": {f: v for f, v in by.items() if v}}
    web["fish"] = {k: web["fish"][k] for k in list(dict.fromkeys(list(web["fish"]) + order)) if k in web["fish"]}

    used = {x["prey"] for e in web["fish"].values() for x in e["eats"]}
    for k, p in prey_new.items():
        if k in used and (k not in web["prey"] or web["prey"][k].get("around") is None) and k not in ("crabs",):
            web["prey"][k] = {"name": RENAME_PREY.get(k, p["name"]), "group": "other food" if p.get("group") in (None, "bait schools", "other") else p["group"],
                              "bait": p.get("bait"), "where": WHERE.get(k) or p.get("where") or "Not known.",
                              **({"of": FAMILY[k]} if k in FAMILY else {}),
                              "basis": "paper", "src": list(dict.fromkeys(RENAME_SRC.get(s, s) for s in p.get("src") or [])),
                              "note": "Worked out from the named kinds." if k in FAMILY else "In stomachs. Nobody we found has counted it by month here, so its months are left blank."}
    for k in [k for k in web["prey"] if k not in used]:
        print("nothing eats", k)

    # measured months
    for prey, regs in load(HERE, "bait-months.json")["use"].items():
        p = web["prey"][prey]
        for r, m in regs.items():
            was = p["around"][r]
            p["around"][r] = "".join("0" if o == "0" and pct < 0.05 * max(m["share_pct"]) else n for o, n, pct in zip(was, m["levels"], m["share_pct"]))
        p["measured_in"] = list(regs)
        p["src"] = list(dict.fromkeys(p["src"] + ["mrip"] + (["fwc_fim"] if prey == "mullet" else [])))
        said = " Months in " + ", ".join(regs) + " are measured: share of NOAA angler interviews that caught it, 2004-2025." + (" FWC nets find them in the bays all year." if prey == "mullet" else "")
        p["note"] = (p.get("note", "").replace(said, "").replace(said.strip(), "") + said).strip()

    for k in FAMILY:
        web["prey"][k]["src"] = sorted({s for m in FAMILY[k] for s in web["prey"][m]["src"]})
    # squid live over the deep water too: they lead the stomachs of swordfish (Straits of Florida) and yellowfin
    web["prey"]["squid"]["depth_ft"] = [{"ft": [15, 6000]}]
    web["prey"]["squid"]["src"] = list(dict.fromkeys(web["prey"]["squid"]["src"] + ["heemsoth2009", "lovell2024"]))
    R.setdefault("fwc_fim", {"title": "FWC Fisheries-Independent Monitoring: 212,341 net sets in Florida bays and rivers, 1996-2023",
                             "url": "https://gis.myfwc.com/hosting/rest/services/Open_Data/Inshore_Saltwater_FIM_Stratified_Random_Sampling/MapServer/1",
                             "kind": "survey", "read": "yes", "area": "florida"})
    need = {s for x in list(web["prey"].values()) + list(web["fish"].values()) for s in x["src"]}
    for s in sorted(need):
        if s in web["sources"]:
            continue
        if s not in R:
            n = sources[s]
            where = n.get("where") or ""
            area = AREA_FIX.get(s) or next((a for a, rx in AREA if re.search(rx, where, re.I)), "elsewhere")
            # "Food of the red drum (Overstreet & Heard 1978)" -> author and year first, as in the rest of the list
            t = re.match(r"^(.*?)\s*\(([A-Z][^()]*\d{4})(?: thesis[^()]*)?\)$", n["title"])
            R[s] = {"title": f"{t[2]}. {t[1]}" if t else n["title"], **({"url": n["url"]} if n.get("url") else {}), "kind": KIND.get(n.get("kind"), n.get("kind")),
                    "read": "yes" if n.get("read") == "full" else "part", "area": area}
        web["sources"][s] = {"title": R[s]["title"], **({"url": R[s]["url"]} if R[s].get("url") else {})}
    web["sources"] = {k: v for k, v in web["sources"].items() if k in need}
    web["updated"] = "2026-12-28"

    with open(os.path.join(DATA, "food-web.json"), "w", encoding="utf-8") as f:
        f.write(dump_web(web))
    with open(os.path.join(DATA, "source-reviews.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(reviews, ensure_ascii=False, indent=1) + "\n")
    print(len(web["fish"]), "fish,", len(web["prey"]), "foods. No diet:", ", ".join(k for k in order if k not in web["fish"]))


if __name__ == "__main__":
    main()

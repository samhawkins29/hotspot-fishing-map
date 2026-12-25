#!/usr/bin/env python3
"""Put the checked facts in facts.json into the data files. Safe to run twice: a line already there is left alone.

Touches  data/source-reviews.json  (new papers), data/fish-guide.json (card lines), data/value-sources.json and
data/hotspot-rules.json (spawning only, which no score reads), data/food-web.json (notes on bait).
No source is added behind a temperature, depth, structure or season value, so no score moves. See README.md.

Run:  python3 -I tools/consensus_2026_12/apply.py   then the rebuild list in README.md
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(name, data, end="\n"):
    with open(os.path.join(DATA, name), "w", encoding="utf-8") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=1) + end)


def main():
    facts = load(os.path.join(HERE, "facts.json"))
    path = lambda n: os.path.join(DATA, n)

    reviews = load(path("source-reviews.json"))
    used = {f["src"] for f in facts["facts"]} | {s for v in facts["prey"].values() for s in v[0]} | {s for v in facts["spawning"].values() for s in v.get("also", [])}
    for sid, s in facts["sources"].items():
        if sid in used:
            reviews["sources"].setdefault(sid, s)
    missing = used - set(reviews["sources"])
    assert not missing, missing

    guide = load(path("fish-guide.json"))
    for r in facts["rewrite"]:
        lines = guide["fish"][r["fish"]][r["part"]]
        for e in [e for e in lines if e["text"] == r["old"]]:
            if r.get("drop"):
                lines.remove(e)
            else:
                e["text"] = r["new"]
    for f in facts["facts"]:
        if f["part"] == "spawning":
            continue
        lines = guide["fish"][f["fish"]].setdefault(f["part"], [])
        if all(e["text"] != f["text"] for e in lines):
            lines.append({**({"months": sorted(f["months"])} if f.get("months") else {}), **({"regions": f["regions"]} if f.get("regions") else {}), "text": f["text"], "src": [f["src"]]})

    values = load(path("value-sources.json"))
    book = load(path("hotspot-rules.json"))
    rules = {s["id"]: s for s in book["species"]}
    src = {}
    for f in facts["facts"]:
        if f["part"] == "spawning":
            src.setdefault(f["fish"], []).append(f["src"])
    for fish, ids in src.items():
        back = values["fish"].setdefault(fish, {}).setdefault("spawning", [])
        change = facts["spawning"].get(fish)
        if change is None:
            continue
        back += [i for i in dict.fromkeys(ids + change.get("also", [])) if i not in back]
        rules[fish]["spawning"].update({k: change[k] for k in ("months", "where") if k in change})
    for fish in [k for k, v in values["fish"].items() if v.get("spawning") == []]:
        del values["fish"][fish]["spawning"]

    save("source-reviews.json", reviews)
    save("value-sources.json", values, "")
    save("hotspot-rules.json", book)
    save("fish-guide.json", guide)  # build_fish_guide.py lays it out again

    # food-web.json is laid out by hand, so change only the pieces that change
    with open(path("food-web.json"), encoding="utf-8") as f:
        text = f.read()
    web = json.loads(text)
    row = lambda v: json.dumps(v, ensure_ascii=False)
    for prey, (ids, note) in facts["prey"].items():
        p = web["prey"][prey]
        start = text.index(f'"{prey}": {{', text.index('"prey": {'))
        for new in [i for i in ids if i not in p["src"]]:
            at = text.index("]", text.index('"src":', start))
            text = text[:at] + f", {row(new)}" + text[at:]
        if note not in p.get("note", ""):
            if p.get("note"):
                at = text.index(row(p["note"]), start) + len(row(p["note"])) - 1
                text = text[:at] + " " + row(note)[1:-1] + text[at:]
            else:
                at = text.index("]", text.index('"src":', start)) + 1
                text = text[:at] + f', "note": {row(note)}' + text[at:]
        for i in ids:
            if i not in web["sources"]:
                r = reviews["sources"][i]
                web["sources"][i] = {}
                at = text.index('"sources": {\n') + len('"sources": {\n')
                text = text[:at] + f'  {row(i)}: {row({"title": r["title"], "url": r["url"]})},\n' + text[at:]
    json.loads(text)
    with open(path("food-web.json"), "w", encoding="utf-8") as f:
        f.write(text)


if __name__ == "__main__":
    main()

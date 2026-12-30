#!/usr/bin/env python3
"""Puts the facts of facts.json on the fish cards (data/fish-guide.json) and their sources in data/source-reviews.json. See README.md.

    python3 -I tools/gulf_universities_2026_12/apply.py            apply (safe to run again: it only adds what is missing)
    python3 -I tools/gulf_universities_2026_12/apply.py --check    exit 1 if a run would change anything
    python3 -I tools/gulf_universities_2026_12/apply.py --undo     take the lines off again (sources stay)

No source is put behind a scored value, so no score moves. Then: grade_sources.py, build_fish_guide.py, build_species_docs.py --cards, check_fish_files.py.
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE.parent.parent / "data"


def main():
    book = json.loads((HERE / "facts.json").read_text(encoding="utf-8"))
    texts = {n: (DATA / n).read_text(encoding="utf-8") for n in ("fish-guide.json", "source-reviews.json")}
    guide, reviews = (json.loads(t) for t in texts.values())
    for sid, s in book["sources"].items():
        have = reviews["sources"].setdefault(sid, s)
        if have != s:
            sys.exit(f"source {sid} is already on file as something else")
    for f in book["facts"]:
        lines = guide["fish"][f["fish"]].setdefault(f["part"], [])
        line = {**({"months": f["months"]} if f["months"] else {}), "regions": f["regions"], "text": f["text"], "src": f["src"]}
        if "--undo" in sys.argv:
            lines[:] = [e for e in lines if e["text"] != f["text"]]
        elif all(e["text"] != f["text"] for e in lines):
            lines.append(line)
        if not lines:
            del guide["fish"][f["fish"]][f["part"]]
    changed = []
    for (name, old), new in zip(texts.items(), (guide, reviews)):
        if json.loads(old) != new:
            changed.append(name)
            if "--check" not in sys.argv:
                (DATA / name).write_text(json.dumps(new, ensure_ascii=False, indent=1) + ("\n" if old.endswith("\n") else ""), encoding="utf-8")
    print(len(book["facts"]), "lines,", len(book["sources"]), "sources. Files changed:", ", ".join(changed) or "none")
    sys.exit(bool(changed) and "--check" in sys.argv)


if __name__ == "__main__":
    main()

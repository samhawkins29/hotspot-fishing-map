#!/usr/bin/env python3
"""Are all fish files alike, and do they say what the data says? See docs/FISH-FILES.md.

Run: python3 -I tools/check_fish_files.py           # needs only the repo
     python3 -I tools/check_fish_files.py --gaps    # also list every gap, by section
"""
import importlib.util
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
DOCS = os.path.join(REPO, "docs", "species")
FIX = "run python3 -I tools/build_species_docs.py (or --cards)"
H2 = ["What we've learned", "Notes", "Live values in the app", "Changes made to this fish", "Where the data lives"]
NOT_FISH = {"INDEX.md", "GAPS.md"}


def builder():
    spec = importlib.util.spec_from_file_location("build_species_docs", os.path.join(HERE, "build_species_docs.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def between(text, start, end):
    return text.split(start, 1)[1].split(end, 1)[0] if start in text and end in text else ""


def live_values(block):
    """The part of the live block that comes from data/ alone."""
    return re.split(r"\n### Trolling library|\n## Changes made", block, maxsplit=1)[0].strip()


def main():
    b = builder()
    fc = b.fish_card()
    cards = fc.Cards()
    rules, inshore = fc.load("hotspot-rules.json"), fc.load("inshore-rules.json")["species"]
    ctx = b.make_ctx(REPO, rules, inshore)
    bad = 0

    def check(name, problems):
        nonlocal bad
        bad += bool(problems)
        print("FAIL" if problems else "PASS", "", name, " | ".join(problems[:8]) + (f" | and {len(problems) - 8} more" if len(problems) > 8 else ""))

    on_disk = {f[:-3] for f in os.listdir(DOCS) if f.endswith(".md") and f not in NOT_FISH}
    check("every fish in the rules has a file, and no extras", sorted(on_disk ^ set(cards.species)))
    text = {}
    for sid in sorted(on_disk & set(cards.species)):
        with open(os.path.join(DOCS, sid + ".md"), encoding="utf-8") as f:
            text[sid] = f.read()

    questions = list(dict.fromkeys(q for _, q, _ in fc.SECTIONS))
    titles = [t for _, _, t in fc.SECTIONS]
    check("same main headings, same order", [s for s, t in text.items() if re.findall(r"^## (.+)$", t, re.M) != questions + H2])
    card = {s: between(t, fc.CARD_START, fc.CARD_END) for s, t in text.items()}
    check("same sections, same order", [s for s, c in card.items() if re.findall(r"^### (.+)$", c, re.M) != titles])
    notes = {s: re.findall(r"^### (.+)$", between(t, "## What we've learned", "\n## Notes"), re.M) for s, t in text.items()}
    check("research notes: same headings, same order", [s for s, h in notes.items() if [x for x in h if x in b.NOTE_HEADINGS] != b.NOTE_HEADINGS or h[-1] != "Sources"])
    check("no empty section", [f"{s}: {m}" for s, t in text.items() for m in re.findall(r"^### (.+)\n+(?=#|<!--|\Z)", t, re.M)])
    check(f"sections match data/ ({FIX})", [s for s, c in card.items() if c.strip() != cards.card(s).strip()])
    check(f"live values match data/ ({FIX})", [s for s, t in text.items() if live_values(between(t, b.LIVE_START, b.LIVE_END)) != live_values(b.live_block(cards.species[s], ctx))])
    with open(os.path.join(DOCS, "GAPS.md"), encoding="utf-8") as f:
        check(f"GAPS.md is up to date ({FIX})", [] if f.read() == cards.gaps_page({s: b.uncited_notes(t) for s, t in text.items()}) else ["out of date"])

    # every line of the shared sections has a graded source, or says that it has none
    graded, honest = re.compile(r"(\]\(\S+\)|\w) [ABC][);,]"), ("**Gap:**", "**Still missing:**", "**Source not rated yet:**", "Not a target:", "None used.", "On file from ")
    lines = [(s, l[2:]) for s, c in card.items() for l in c.split("\n") if l.startswith("- ")]
    check("every line has a graded source or says it has none", [f"{s}: {l[:70]}" for s, l in lines if not l.startswith(honest) and not graded.search(l)])
    check("no guess shown as sourced", [f"{s}: {l[:70]}" for s, l in lines if fc.GUESS.search(l)])
    check("nothing graded D or F is used", [f"{s}: {l[:70]}" for s, l in lines if re.search(r"\]\(\S+\) [DF][);]", l)])

    states = cards.states()
    total = {k: sum(v == k for st in states.values() for v in st.values()) for k in (fc.OK, fc.PART, fc.UNRATED, fc.GAP, fc.NA)}
    print(f"\n{len(text)} fish x {len(titles)} sections: {total[fc.OK]} sourced, {total[fc.PART]} partly, {total[fc.UNRATED]} waiting for a grade, {total[fc.GAP]} gaps, {total[fc.NA]} not applicable")
    if "--gaps" in sys.argv:
        for part, _, title in fc.SECTIONS:
            print(f"\n{title}: " + (", ".join(s for s in states if states[s][part] == fc.GAP) or "none"))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

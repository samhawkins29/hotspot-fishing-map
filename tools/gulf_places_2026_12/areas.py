#!/usr/bin/env python3
"""areas.json: the coral areas off Alabama to Texas where a boat may not anchor, from the federal rules. Fishing with hook and line is allowed.

    python3 -I tools/gulf_places_2026_12/areas.py          (reads www.ecfr.gov)

15 CFR 922 subpart L (Flower Garden Banks National Marine Sanctuary, Appendix A) and 50 CFR 622.74 (Gulf coral areas, bottom anchoring ban).
"""
import gzip, html, json, os, re, sys
from urllib.request import Request, urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
WEST = -87.5        # Florida's own areas are in data/closed-areas.json
API = 'https://www.ecfr.gov/api/versioner/v1/'


def read(url):
    r = urlopen(Request(url, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'Mozilla/5.0'}), timeout=120)
    b = r.read()
    return (gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b).decode()


def text(x):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x)))


def main():
    day = {t['number']: t['up_to_date_as_of'] for t in json.loads(read(API + 'titles.json'))['titles']}
    out = []
    x = read(f'{API}full/{day[15]}/title-15.xml?part=922')
    x = x[x.index('Appendix A to Subpart L of Part 922&#x2014;Flower'):]
    x = x[:x.index('</DIV9>')]
    rings = {}
    for row in re.findall(r'(?s)<TR>(.*?)</TR>', x):
        c = [text(d).strip().replace('\u2212', '-') for d in re.findall(r'(?s)<TD[^>]*>(.*?)</TD>', row)]
        if len(c) == 5 and re.fullmatch(r'-?[\d.]+', c[3]):
            rings.setdefault(c[1], (c[2], []))[1].append([float(c[4]), float(c[3])])
    for name, ring in rings.values():
        out.append(dict(name=name, kind='sanctuary', ring=ring, source=f'15 CFR 922 subpart L, read {day[15]}'))
    t = text(read(f'{API}full/{day[50]}/title-50.xml?part=622&section=622.74'))
    for m in re.finditer(r'\(\w+\) ([A-Z0-9][^.()]{2,60}?) HAPC\. (Deployment.*?)(?=\(\w{1,2}\) [A-Z0-9][^.()]{2,60}? HAPC\. |$)', t):
        ring = [[-(int(d) + float(e) / 60), int(a) + float(b) / 60] for a, b, d, e in re.findall(r"(\d+)°([\d.]+)′ (\d+)°([\d.]+)′", m[2])]
        if ring and min(p[0] for p in ring) < WEST and 'bottom anchoring' in m[2]:
            out.append(dict(name=m[1], kind='coral', ring=[[round(a, 6), round(b, 6)] for a, b in ring], source=f'50 CFR 622.74, read {day[50]}'))
    with open(os.path.join(HERE, 'areas.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': 'Built by areas.py. No anchoring; hook and line fishing is allowed.', 'areas': out}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    for a in out:
        print(a['kind'], a['name'], len(a['ring']), a['ring'][0], a['source'])


if __name__ == '__main__':
    main() if len(sys.argv) == 1 else sys.exit(__doc__)

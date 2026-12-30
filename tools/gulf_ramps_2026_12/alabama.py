#!/usr/bin/env python3
"""Alabama's public saltwater boat ramps, from the state's own list.

    python3 -I tools/gulf_ramps_2026_12/alabama.py KML_FILE      writes tools/gulf_ramps_2026_12/alabama.json

KML: "download the KML/KMZ file here" on https://www.outdooralabama.com/fishing/coastal-alabama-boating-access (dated Feb 2023).
Not in the app yet: data/ramps.json gets these with the Alabama passes, once Alabama's own fishing rules are in the app.
What the list doesn't say stays null. Lanes are kept in the list's words too, because "2 (double ramps)" can be read two ways.
"""
import html, json, os, re, sys

SOURCE = 'Alabama Department of Conservation and Natural Resources, Coastal Alabama Boating Access'
PAGE = 'https://www.outdooralabama.com/fishing/coastal-alabama-boating-access'


def text(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<!\[CDATA\[|\]\]>', '', s))).strip()


def yes(s):
    s = (s or '').lower()
    return True if s.startswith('yes') else False if s.startswith('no') else None


def first(s):
    m = re.search(r'\d+', s or '')
    return int(m[0]) if m else None


def degrees(s):
    """The list writes degrees and minutes, or plain degrees."""
    n = [float(v) for v in re.findall(r'\d+(?:\.\d+)?', s or '')]
    return n[0] + (n[1] / 60 if len(n) > 1 else 0) if n else None


def main():
    out, odd = [], []
    for block in re.findall(r'<Placemark.*?</Placemark>', open(sys.argv[1], encoding='utf8').read(), re.S):
        d = {text(k): text(v) for k, v in re.findall(r'<Data name="([^"]*)">\s*<value>(.*?)</value>', block, re.S)}
        name = text(re.search(r'<name>(.*?)</name>', block, re.S)[1])
        lon, lat = (float(v) for v in re.search(r'<coordinates>\s*([-\d.]+),([-\d.]+)', block).groups())
        a, o = degrees(d.get('LATITUDE')), degrees(d.get('LONGITUDE'))
        if a and o and max(abs(a - lat), abs(o + lon)) > .003: odd.append((name, lat, lon, a, -o))
        ramps, note = d.get('Number of Ramps'), d.get('Note', '')
        fee = re.search(r'\$(\d+(?:\.\d+)?)', note)
        out.append({'name': name, 'lat': round(lat, 5), 'lon': round(lon, 5), 'state': 'AL', 'county': d.get('COUNTY', '').title() or None, 'where': d.get('LOCATION') or None,
                    'ramps': first(ramps), 'ramps_words': ramps, 'parking': first(d.get('PARKING LOT SIZE')), 'parking_words': d.get('PARKING LOT SIZE'),
                    'dock': yes(d.get('COURTESY DOCK')) if first(d.get('COURTESY DOCK')) is None else first(d['COURTESY DOCK']) > 0,
                    'lights': yes(d.get('LIGHTS')), 'restroom': yes(d.get('RESTROOMS')), 'fee_usd': float(fee[1]) if fee else None,
                    'kayak_only': 'kayak' in (ramps or '').lower(), 'closed': bool(re.search(r'temporarily closed', note, re.I)) or None})
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'alabama.json')
    json.dump({'source': SOURCE, 'page': PAGE, 'list_date': '2023-02', 'read': '2026-12-29', 'ramps': out}, open(path, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    print(len(out), 'ramps;', 'position and words disagree:', odd or 'none')


if __name__ == '__main__':
    main()

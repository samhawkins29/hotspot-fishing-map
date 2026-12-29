#!/usr/bin/env python3
"""Daily fishing-rules check: FWC (state) + NOAA Fisheries (federal) -> data/fish-rules.json

Run by .github/workflows/fish-rules.yml once a day. What it does:

1. Fetches the FWC saltwater species pages listed in tools/fishrules_map.py (myfwc.com robots.txt allows
   this; we fetch politely, one page every few seconds, with an honest User-Agent) and pulls out each fish's
   size limit, bag/vessel limit and season, in FWC's own words.
2. Fetches NOAA Fisheries' South Atlantic and Gulf seasonal-closure tables for federal waters.
3. Lists recent FWC executive orders (emergency rule changes) and NOAA Fishery Bulletins for Florida, so
   the app can warn when a rule changed after the species page was last updated.
4. Watches a few things it cannot parse (eCFR change dates for 50 CFR 622/635, new Federal Register rules,
   the NOAA HMS compliance guide link) and reports when they change, so a person re-checks.
5. Works out "open / closed / unknown today" only when the season text is simple enough to read safely.
6. Compares with the previous file and writes a Markdown report of changes and anything it could not parse.
   The workflow turns that report into a GitHub issue.

If a page fails to download or parse, the fish keeps its previous values, marked with the date they were
last confirmed, and the problem is reported. Nothing here is legal advice; the app tells people to confirm
in the FWC Fish Rules app or with FWC/NOAA.

Usage:
  python tools/fetch_fish_rules.py --out data/fish-rules.json --report fish-rules-report.md \
      [--cache DIR] [--offline] [--today YYYY-MM-DD]
"""
import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import urllib.request
import urllib.error
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bs4 import BeautifulSoup  # noqa: E402
from fishrules_fwc import parse_page, clean  # noqa: E402
from fishrules_map import SPECIES, FWC_BASE, HMS_CURATED, HMS_GUIDE_PAGE, FEDERAL_BAG, STATE_BAG, REEF_ANGLER, REGION_COAST, GULF_REGIONS, ATL_REGIONS  # noqa: E402
from fishrules_season import status, ranges_in, split_state_federal, last_set_day, status_ahead, NO_HARVEST  # noqa: E402

UA = 'HotspotFishingMap/1.0 (free non-commercial fishing map; daily regulations check; +https://github.com/samhawkins29/hotspot-fishing-map)'
NOAA = 'https://www.fisheries.noaa.gov'
NOAA_SA_CLOSURES = NOAA + '/southeast/rules-regulations/south-atlantic-fishing-seasonal-closures'
NOAA_GULF = NOAA + '/southeast/rules-regulations/fishing-regulations-and-seasonal-closures-gulf-america'
NOAA_BULLETINS = (NOAA + '/news-and-announcements/bulletins?field_management_area_value%5B3%5D=3'
                  '&field_management_area_value%5B4%5D=4&field_management_area_value%5B8%5D=8&sort_by=created')
FWC_EO = 'https://myfwc.com/about/inside-fwc/executive-orders/'
ECFR_VERSIONS = 'https://www.ecfr.gov/api/versioner/v1/versions/title-50.json?part={part}&issue_date%5Bgte%5D={since}'
FEDREG = ('https://www.federalregister.gov/api/v1/documents.json?conditions%5Bagencies%5D%5B%5D=national-oceanic-and-atmospheric-administration'
          '&conditions%5Bcfr%5D%5Btitle%5D=50&conditions%5Bcfr%5D%5Bpart%5D={part}&order=newest&per_page=10'
          '&fields%5B%5D=title&fields%5B%5D=publication_date&fields%5B%5D=html_url&fields%5B%5D=type&fields%5B%5D=document_number')
SALT_WORDS = re.compile(r'snapper|grouper|amberjack|triggerfish|hogfish|porgy|tilefish|scamp|cobia|mackerel|dolphin|wahoo|tuna|'
                        r'billfish|swordfish|shark|snook|redfish|red drum|seatrout|trout|flounder|pompano|permit|tarpon|bonefish|'
                        r'sheepshead|drum|mullet|scallop|lobster|gulf of america|atlantic ocean|saltwater|reef fish|marine', re.I)
FRESH_WORDS = re.compile(r'\bWMA\b|hunt|quail|deer|alligator|turkey|bass in|lake |river within|freshwater|wildlife management', re.I)
DISCLAIMER = ('Rules shown here are copied automatically from FWC and NOAA websites once a day and can be wrong, '
              'out of date or missing an emergency change. Always confirm in the FWC Fish Rules app, at MyFWC.com, '
              'or with NOAA Fisheries before you keep a fish. Fishing aid only; not legal advice.')
FISH_RULES_APP = {
    'label': 'Fish Rules app (FWC recommends it)',
    'android': 'https://play.google.com/store/apps/details?id=com.fishrulesapp.fishrules2013',
    'ios': 'https://apps.apple.com/us/app/id597875361',
}


# ---------------------------------------------------------------- fetching
class Fetcher:
    def __init__(self, cache=None, offline=False, delay=3.0):
        self.cache, self.offline, self.delay = cache, offline, delay
        self.last = 0.0
        self.errors = []

    def _cache_path(self, url):
        return os.path.join(self.cache, hashlib.sha1(url.encode()).hexdigest()[:16] + '.cache') if self.cache else None

    def get(self, url, accept='text/html', polite=True):
        cp = self._cache_path(url)
        if self.offline:
            if cp and os.path.exists(cp):
                return open(cp, encoding='utf8').read()
            raise IOError(f'offline and not cached: {url}')
        if polite:
            wait = self.delay - (time.time() - self.last)
            if wait > 0:
                time.sleep(wait)
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': accept, 'Accept-Language': 'en-US'})
        err = None
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    body = r.read().decode('utf8', 'replace')
                self.last = time.time()
                if cp:
                    os.makedirs(self.cache, exist_ok=True)
                    open(cp, 'w', encoding='utf8').write(body)
                return body
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                err = e
                time.sleep(5 * (attempt + 1))
        self.last = time.time()
        raise IOError(f'{url}: {err}')


def sha(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


# ---------------------------------------------------------------- FWC species
def coast_of(text):
    t = text.lower()
    g, a = 'gulf' in t, 'atlantic' in t
    if g and not a:
        return ['gulf']
    if a and not g:
        return ['atlantic']
    return ['atlantic', 'gulf']


def place_label(e):
    parts = [p for p in (e['item'], e['sub']) if p]
    return ' / '.join(parts) if parts else ''


def block_text(e):
    return f"{e['section']} | {e['item']} | {e['sub']}"


def shark_rules(entries, name):
    """FWC shark page lists species by size group and a prohibited list."""
    harvest = next((e for e in entries if 'harvestable' in e['item'].lower()), None)
    prohibited = next((e for e in entries if 'prohibited sharks' in e['item'].lower()), None)
    out = {'size': [], 'bag': [], 'season': [], 'notes': []}
    n = name.lower()
    if prohibited and any(re.match(rf'^{re.escape(n)}\b', ln.lower()) for ln in prohibited['other']):
        out['bag'] = ['Harvest prohibited in Florida state waters: release it in the water.']
        out['season'] = ['State: Harvest prohibited']
        return out
    if not harvest:
        return None
    lines = harvest['other']
    group = None
    for i, ln in enumerate(lines):
        if re.match(r'^group \d', ln, re.I):
            group = ln
            continue
        if group and re.match(rf'^{re.escape(n)}\b', ln.lower()):
            m = re.search(r'have (.*?) and include', group, re.I)
            out['size'] = [clean(m.group(1)).capitalize() if m else group]
            break
    for i, ln in enumerate(lines):
        if ln.lower() == 'bag limit' and i + 1 < len(lines):
            out['bag'].append(lines[i + 1])
        if ln.lower() == 'vessel limit' and i + 1 < len(lines):
            out['bag'].append('Vessel limit: ' + lines[i + 1].split(' – ')[0])
    out['season'] = ['Open year-round'] if out['size'] else []
    return out if out['size'] else None


def unregulated_rules(entries):
    e = next((e for e in entries if 'default bag limit' in e['item'].lower()), None)
    if not e or not e['other']:
        return None
    return {'size': ['None'], 'bag': [e['other'][0]], 'season': ['Open year-round'],
            'notes': ['FWC lists this as an "unregulated species": the default Florida bag limit applies.']}


def release_only_rules(entries):
    for e in entries:
        for ln in e['other'] + e['bag']:
            if re.search(r'catch[- ]and[- ]release', ln, re.I):
                return {'size': [], 'bag': [ln], 'season': ['Harvest prohibited'], 'notes': []}
    return None


COAST_PREFIX = re.compile(r'^(gulf|atlantic)\s*(?:[:\-–]|state waters:|federal waters:)\s*', re.I)


def split_by_coast(p):
    """A both-coast block whose lines start "Gulf: ..." / "Atlantic - ..." becomes one place per coast."""
    if p['coasts'] != ['atlantic', 'gulf']:
        return [p]
    if not any(COAST_PREFIX.match(x) for k in ('size', 'bag', 'season') for x in p[k]):
        return [p]
    out = []
    for coast in ('atlantic', 'gulf'):
        q = {**p, 'coasts': [coast], 'notes': list(p['notes'])}
        for k in ('size', 'bag', 'season'):
            vals = []
            for x in p[k]:
                m = COAST_PREFIX.match(x)
                if not m:
                    vals.append(x)
                elif m.group(1).lower() == coast:
                    vals.append(x[m.end():])
            q[k] = vals
        out.append(q)
    return out


def horizon(today):
    """How far ahead open/closed is worked out: the end of next year, so the list doesn't change every day."""
    return dt.date(today.year + 1, 12, 31)


def place_ahead(sf, today, yearly):
    """Dates when a place opens or closes: [{'from': '2027-01-01', 'state': 'closed', 'federal': 'closed'}, ...].
    The app applies them on the day itself, so a season that ends at midnight is right offshore and before the
    morning job has run, and a trip planned for next month gets that month's answer."""
    by_day = {}
    for side in ('state', 'federal'):
        for d, st in status_ahead(lambda x, ls=sf[side]: status(ls, x)[0], today, horizon(today), last_set_day(sf[side], today, yearly)):
            by_day.setdefault(d, {'from': d})[side] = st
    return [by_day[d] for d in sorted(by_day)]


def build_species(sid, cfg, page, today):
    """Return (record, problems)."""
    probs = []
    entries = page['entries']
    kind = cfg.get('kind')
    url = FWC_BASE + cfg['page'] + '/'
    places = []  # each: {coast:[...], label, size, bag, season, notes}
    if kind == 'shark':
        r = shark_rules(entries, cfg['shark'])
        if r:
            places.append({'coasts': ['atlantic', 'gulf'], 'label': '', **r})
    elif kind == 'unregulated':
        r = unregulated_rules(entries)
        if r:
            places.append({'coasts': ['atlantic', 'gulf'], 'label': '', **r})
    elif kind == 'release_only':
        r = release_only_rules(entries)
        if r:
            places.append({'coasts': ['atlantic', 'gulf'], 'label': '', **r})
    else:
        pat = re.compile(cfg['match'], re.I) if cfg.get('match') else None
        merged = {}
        for e in entries:
            if pat and not pat.search(block_text(e)):
                continue
            if not (e['size'] or e['bag'] or e['season']):
                if kind == 'hms_only' and pat:
                    notes = [ln for ln in e['other'] if re.search(r'federal|permit|report', ln, re.I)]
                    places.append({'coasts': ['atlantic', 'gulf'], 'label': '', 'size': [], 'bag': [], 'season': [],
                                   'notes': notes[:3]})
                    continue
                # a management region where the page only says "Catch-and-Release only." (redfish, Indian River Lagoon)
                shut = [ln for ln in e['other'] if NO_HARVEST.search(ln) and len(ln) < 60]
                # or a fish it lists with nothing but "Harvest Prohibited" (Nassau grouper)
                if not ((cfg.get('regional') or cfg.get('prohibited')) and shut):
                    continue
                e = {**e, 'season': shut[:1]}
            coasts = coast_of(block_text(e))
            label = place_label(e)
            if cfg.get('regional') and coasts == ['atlantic', 'gulf']:
                coasts = ['gulf'] if GULF_REGIONS.search(label) else ['atlantic'] if ATL_REGIONS.search(label) else coasts
            keep_label = bool(cfg.get('regional') or not pat)
            label = label if keep_label else e['sub']
            key = (tuple(coasts), label)
            p = merged.get(key)
            if not p:
                p = merged[key] = {'coasts': coasts, 'label': label, 'size': [], 'bag': [], 'season': [], 'notes': []}
                places.append(p)
            for k in ('size', 'bag', 'season'):
                p[k] += [x for x in e[k] if x not in p[k]]
            p['notes'] += [x for x in e['other'] if re.search(r'federal|permit|vessel|aggregate|special regulations|note', x, re.I)
                           and len(x) < 300 and x not in p['notes']][:3]
    places = [q for p in places for q in split_by_coast(p)]
    if cfg.get('note'):
        for p in places:
            p['notes'].append(cfg['note'])
    if not places:
        probs.append(f'{sid}: nothing found on {url} (block "{cfg.get("match", "")}")')
    for p in places:
        if kind != 'hms_only' and not p['bag'] and not p['size'] and not any(NO_HARVEST.search(x) for x in p['season']):
            probs.append(f'{sid}: no size or bag limit found for "{p["label"] or "all"}" on {url}')
        sf = split_state_federal(p['season'])
        if not p['season'] and any(NO_HARVEST.search(x) for x in p['bag']):
            sf = {'state': ['Harvest prohibited'], 'federal': ['Harvest prohibited']}
        if cfg.get('federal_closed'):
            sf['federal'] = ['Harvest prohibited']
        p['status_state'], p['status_state_why'] = status(sf['state'], today)
        p['status_federal'], p['status_federal_why'] = status(sf['federal'], today)
        p['ahead'] = place_ahead(sf, today, cfg.get('yearly', False))
        terms = next((t for c, t in (cfg.get('terms') or {}).items() if c in p['coasts']), None)
        if terms:
            p['terms'] = {'text': terms[0], 'url': terms[1]}
            if len(terms) > 2:
                p['terms'].update(short=terms[2], links=[{'label': a, 'url': b} for a, b in terms[3]])
        if p['season'] and p['status_state'] == 'unknown':
            probs.append(f'{sid}: could not read season "{" | ".join(p["season"])[:140]}" ({p["status_state_why"]})')
        for k in ('size', 'bag', 'season', 'notes'):
            p[k] = [x[:400] for x in p[k]][:12]
    rec = {'id': sid, 'source': 'FWC', 'url': url, 'kind': kind or 'species', 'regional': bool(cfg.get('regional')),
           'places': places}
    if cfg.get('extra_links'):
        rec['links'] = [{'label': a, 'url': b} for a, b in cfg['extra_links']]
    return rec, probs


# ---------------------------------------------------------------- NOAA closure tables
def parse_closure_table(html):
    """NOAA tables: [illustration |] species | commercial closure | recreational closure."""
    soup = BeautifulSoup(html, 'html.parser')
    rows = []
    for t in soup.select('table'):
        for tr in t.select('tr'):
            cells = [clean(c.get_text(' ')) for c in tr.select('td,th')]
            if len(cells) >= 4:
                img_text, species, _comm, rec = cells[-4:]
            elif len(cells) == 3:
                img_text, (species, _comm, rec) = '', cells
            elif len(cells) == 2:
                img_text, (species, rec) = '', cells
            else:
                continue
            if re.match(r'^(species|fishing regulations|fish species)', species, re.I) or not species:
                continue
            species = re.sub(r'^image\s+', '', species, flags=re.I)
            rows.append({'species': species, 'also': img_text if img_text.lower() != 'image' else '', 'recreational': rec})
    return rows


def noaa_status(text, today):
    t = (text or '').strip()
    # "Georgia & Florida: January 1 - April 30 North Carolina & South Carolina: January 1 - May 31": only Florida's part
    m = re.search(r'\bFlorida:\s*(.*?)(?=\s*(?:(?:North|South) Carolina|Georgia)\b|$)', t, re.S)
    if m:
        t = m.group(1).strip()
    if not t:
        return 'unknown', 'blank on the NOAA table'
    if re.fullmatch(r'none\.?', t, re.I):
        return 'open', 'no federal seasonal closure listed'
    if re.search(r'under state management', t, re.I):
        return 'unknown', 'private anglers follow the state-managed season; see FWC'
    if re.search(r'harvest prohibited', t, re.I):
        return 'closed', 'harvest prohibited'
    m = re.search(r'currently (closed|open)', t, re.I)
    if m:
        return m.group(1).lower(), 'NOAA says currently ' + m.group(1).lower()
    # "Effective Jan 1, 2027, harvest ... will be prohibited between Jan 1 and June 30."
    m = re.search(r'effective (\w+\.? \d+, \d{4}),? .*?prohibited between (\w+\.? \d+) and (\w+\.? \d+)', t, re.I)
    if m:
        since = ranges_in(f'{m.group(1)} - {m.group(1)}', today.year)
        if since and today < since[0][0]:
            return 'open', f'closure starts {m.group(1)}'
        return status([f'Closed {m.group(2)} - {m.group(3)}'], today)
    if re.search(r'see \(|under state management|effective', t, re.I):
        return 'unknown', 'see notes'
    # the table lists closure periods
    st, why = status(['Closed ' + t], today)
    return st, why


def noaa_lookup(rows, names):
    out = []
    for n in names or []:
        for r in rows:
            if r['species'].lower().startswith(n.lower()) or (r['also'] and n.lower() in r['also'].lower()):
                out.append(r)
                break
    return out


# ---------------------------------------------------------------- notices
def parse_eos(html, since):
    soup = BeautifulSoup(html, 'html.parser')
    out = []
    for li in soup.select('li'):
        strong = li.find('strong')
        a = li.find('a')
        if not strong or not a or not re.search(r'EO\s*\d\d-\d+', strong.get_text()):
            continue
        num = clean(strong.get_text(' ')).rstrip(' -–')
        title = clean(li.get_text(' ')).replace(num, '', 1).strip(' -–')
        title = re.sub(r'\bof(?=the\b|[A-Z])', 'of ', re.sub(r'(?<=[a-z])(?=[A-Z][a-z])', ' ', title))
        if FRESH_WORDS.search(title) or not SALT_WORDS.search(title):
            continue
        href = a.get('href', '')
        if href.startswith('/'):
            href = 'https://myfwc.com' + href
        yr = re.search(r'EO\s*(\d\d)-', num)
        if yr and 2000 + int(yr.group(1)) < since.year:
            continue
        out.append({'id': num, 'title': title, 'url': href})
    return out[:15]


def parse_bulletins(html):
    soup = BeautifulSoup(html, 'html.parser')
    out, seen = [], set()
    for a in soup.select('a[href^="/bulletin/"]'):
        href = a.get('href')
        title = clean(a.get_text(' '))
        if not title or href in seen:
            continue
        seen.add(href)
        date = ''
        holder = a.find_parent(['div', 'li', 'article'])
        for _ in range(4):
            if holder is None:
                break
            d = holder.select_one('.teaser__meta-date, time')
            if d:
                date = clean(d.get_text(' '))
                break
            holder = holder.find_parent(['div', 'li', 'article'])
        out.append({'title': title, 'date': date, 'url': NOAA + href})
    return out[:20]


def words_for(sid, cfg):
    base = re.sub(r'_', ' ', sid)
    words = {base}
    for w in cfg.get('words', []):
        words.add(w)
    if cfg.get('kind') == 'shark':
        words.add('shark')
    simple = base.replace(' snapper', ' snapper').replace('common ', '').replace('greater ', '')
    words.add(simple)
    return sorted(words)


def notices_for(sid, cfg, eos, bulletins):
    ws = words_for(sid, cfg)
    pat = re.compile(r'\b(' + '|'.join(re.escape(w) for w in ws) + r')\b', re.I)
    hits = [dict(src='FWC executive order', **e) for e in eos if pat.search(e['title'])]
    hits += [dict(src='NOAA Fishery Bulletin', **b) for b in bulletins if pat.search(b['title'])]
    return hits[:4]


# ---------------------------------------------------------------- monitors
def monitors(f, since):
    mon = {}
    for part in ('622', '635'):
        try:
            j = json.loads(f.get(ECFR_VERSIONS.format(part=part, since=since), accept='application/json', polite=False))
            vs = j.get('content_versions', [])
            latest = max((v.get('date', '') for v in vs), default='')
            secs = sorted({v.get('identifier', '') for v in vs if v.get('date') == latest})
            mon[f'ecfr_{part}'] = {'latest_change': latest, 'sections': secs[:30],
                                   'url': f'https://www.ecfr.gov/current/title-50/part-{part}'}
        except Exception as e:  # noqa: BLE001
            mon[f'ecfr_{part}'] = {'error': str(e)[:200]}
        try:
            j = json.loads(f.get(FEDREG.format(part=part), accept='application/json', polite=False))
            mon[f'fedreg_{part}'] = [{k: d.get(k) for k in ('document_number', 'title', 'publication_date', 'type', 'html_url')}
                                     for d in j.get('results', [])[:10]]
        except Exception as e:  # noqa: BLE001
            mon[f'fedreg_{part}'] = {'error': str(e)[:200]}
    try:
        html = f.get(HMS_GUIDE_PAGE)
        links = sorted(set(re.findall(r'href="([^"]*Recreational[^"]*Compliance[^"]*\.pdf)"', html, re.I)))
        mon['hms_guide_links'] = links
    except Exception as e:  # noqa: BLE001
        mon['hms_guide_links'] = {'error': str(e)[:200]}
    return mon


def noaa_ahead(text, today):
    # "The 2026 Season is currently CLOSED": says nothing about next year
    last = dt.date(today.year, 12, 31) if noaa_status(text, today)[1].startswith('NOAA says currently') else None
    return [{'from': d, 'status': st} for d, st in status_ahead(lambda x: noaa_status(text, x)[0], today, horizon(today), last)]


# ---------------------------------------------------------------- closed seasons (for js/hotspots.js)
def closed_seasons(species, today):
    """Small list the hot-spot cards read: which fish are closed today and where."""
    out = []
    for sid, rec in species.items():
        for p in rec.get('places', []):
            st, fe = p.get('status_state') == 'closed', p.get('status_federal') == 'closed'
            same = split_state_federal(p.get('season', []))
            same = same['state'] == same['federal']
            scopes = ['state and federal'] if st and fe and same else [s for s, c in (('state', st), ('federal', fe)) if c]
            for scope in scopes:
                out.append({'species': sid, 'coasts': p['coasts'], 'place': p.get('label', ''), 'waters': scope,
                            'season_text': ' | '.join(p.get('season') or p.get('bag', []))[:300], 'source': rec['url']})
        for coast, fed in (rec.get('federal') or {}).items():
            for row in fed:
                if row.get('status') == 'closed':
                    out.append({'species': sid, 'coasts': [coast], 'place': row['species'], 'waters': 'federal',
                                'season_text': row['recreational'][:300], 'source': row['url']})
    return {'closed': out}


# ---------------------------------------------------------------- hand-kept closed-season notes
def _hand_closed(closures, sid, region, today):
    md = today.strftime('%m-%d')
    for c in closures:
        if sid not in c.get('species', []) or region not in c.get('regions', []):
            continue
        if c.get('year') not in (None, today.year):
            continue
        f, t = c.get('from', ''), c.get('to', '')
        if (f <= md <= t) if f <= t else (md >= f or md <= t):
            return True
    return False


def check_closed_seasons(path, species, today):
    """data/closed-seasons.json is kept by hand (js/closed-seasons.js shows it on the hot spot card).
    Compare it with what FWC says today and report disagreements so a person fixes the hand file."""
    try:
        hand = json.load(open(path, encoding='utf8'))
    except Exception:  # noqa: BLE001
        return []
    closures = hand.get('closures', [])
    ids = sorted({sid for c in closures for sid in c.get('species', [])})
    out = []
    for sid in ids:
        rec = species.get(sid)
        if not rec:
            continue
        for region, (coast, fwc_regions) in REGION_COAST.items():
            places = [p for p in rec.get('places', []) if coast in p['coasts'] and not re.match(r'(?i)federal', p.get('label', ''))]
            if rec.get('regional'):
                places = [p for p in places if p.get('label') in fwc_regions][:1] or places
            stat = places[0].get('status_state') if places else 'unknown'
            if stat == 'unknown':
                continue
            hand_closed = _hand_closed(closures, sid, region, today)
            if hand_closed != (stat == 'closed'):
                out.append(f'- data/closed-seasons.json says {sid} is {"closed" if hand_closed else "open"} in {region} today, '
                           f'but FWC says {stat} ("{" | ".join(places[0].get("season", []))[:120]}"). Fix the hand file.')
    return out


# ---------------------------------------------------------------- report
def without_dates(x):
    """Rules without the worked-out open/closed dates: those move with the calendar, the rule did not change."""
    if isinstance(x, list):
        return [without_dates(v) for v in x]
    if isinstance(x, dict):
        return {k: without_dates(v) for k, v in x.items() if k != 'ahead'}
    return x


def diff_species(old, new):
    changes = []
    for sid, rec in new.items():
        o = old.get(sid)
        if not o:
            changes.append(f'- **{sid}**: new')
            continue
        for p in rec.get('places', []):
            op = next((q for q in o.get('places', []) if q.get('coasts') == p['coasts'] and q.get('label') == p['label']), None)
            for k in ('size', 'bag', 'season'):
                if not op or op.get(k) != p.get(k):
                    where = f"{'/'.join(p['coasts'])}{' ' + p['label'] if p['label'] else ''}"
                    changes.append(f"- **{sid}** ({where}) {k}: `{' | '.join(op.get(k, [])) if op else '-'}` → `{' | '.join(p.get(k, []))}`")
        if json.dumps(without_dates(o.get('federal')), sort_keys=True) != json.dumps(without_dates(rec.get('federal')), sort_keys=True):
            changes.append(f'- **{sid}** federal closure text changed')
    return changes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='data/fish-rules.json')
    ap.add_argument('--report', default='fish-rules-report.md')
    ap.add_argument('--cache')
    ap.add_argument('--offline', action='store_true')
    ap.add_argument('--today')
    ap.add_argument('--delay', type=float, default=3.0)
    a = ap.parse_args()

    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(ZoneInfo('America/New_York')).date()
    f = Fetcher(a.cache, a.offline, a.delay)
    try:
        old = json.load(open(a.out, encoding='utf8'))
    except Exception:  # noqa: BLE001
        old = {}
    old_species = old.get('species', {})
    problems, fetch_fail = [], []

    # FWC pages
    pages = {}
    for slug in sorted({c['page'] for c in SPECIES.values()}):
        url = FWC_BASE + slug + '/'
        try:
            pages[slug] = parse_page(f.get(url))
            pages[slug]['hash'] = sha(pages[slug]['entries'])
        except Exception as e:  # noqa: BLE001
            fetch_fail.append(slug)
            problems.append(f'FWC page failed: {url} ({str(e)[:160]})')

    # NOAA tables
    noaa_rows = {}
    for coast, url in (('atlantic', NOAA_SA_CLOSURES), ('gulf', NOAA_GULF)):
        try:
            rows = parse_closure_table(f.get(url))
            if len(rows) < 5:
                raise ValueError(f'only {len(rows)} rows: page layout may have changed')
            for r in rows:
                r['url'] = url
                r['status'], r['status_why'] = noaa_status(r['recreational'], today)
                r['ahead'] = noaa_ahead(r['recreational'], today)
            noaa_rows[coast] = rows
        except Exception as e:  # noqa: BLE001
            problems.append(f'NOAA closure table failed: {url} ({str(e)[:160]})')

    # notices
    try:
        eos = parse_eos(f.get(FWC_EO), today - dt.timedelta(days=400))
    except Exception as e:  # noqa: BLE001
        eos = old.get('notices', {}).get('fwc_executive_orders', [])
        problems.append(f'FWC executive orders page failed ({str(e)[:120]})')
    try:
        bulletins = parse_bulletins(f.get(NOAA_BULLETINS))
        if not bulletins:
            raise ValueError('no bulletins found: page layout may have changed')
    except Exception as e:  # noqa: BLE001
        bulletins = old.get('notices', {}).get('noaa_bulletins', [])
        problems.append(f'NOAA bulletins page failed ({str(e)[:120]})')

    # species
    species = {}
    for sid, cfg in SPECIES.items():
        page = pages.get(cfg['page'])
        if page is None:
            if sid in old_species:
                rec = dict(old_species[sid])
                rec['stale'] = True
                species[sid] = rec
            continue
        rec, probs = build_species(sid, cfg, page, today)
        problems += probs
        prev = old_species.get(sid, {})
        rec['checked'] = today.isoformat()
        same = prev and json.dumps(without_dates(prev.get('places')), sort_keys=True) == json.dumps(without_dates(rec['places']), sort_keys=True)
        rec['changed'] = prev.get('changed', today.isoformat()) if same else today.isoformat()
        if page.get('alerts'):
            rec['fwc_alerts'] = page['alerts'][:3]
        fed = {}
        for coast, names in (cfg.get('noaa') or {}).items():
            rows = noaa_lookup(noaa_rows.get(coast, []), names)
            if rows:
                fed[coast] = rows
            elif coast in noaa_rows:
                problems.append(f'{sid}: "{names}" not found in NOAA {coast} closure table')
        if fed:
            rec['federal'] = fed
        if cfg.get('hms'):
            rec['hms'] = HMS_CURATED[cfg['hms']]
        n = notices_for(sid, cfg, eos, bulletins)
        if n:
            rec['notices'] = n
        species[sid] = rec

    mon = monitors(f, (today - dt.timedelta(days=120)).isoformat())
    old_mon = old.get('monitors', {})
    watch = []
    for k, v in mon.items():
        if isinstance(v, dict) and v.get('error'):
            problems.append(f'monitor {k} failed ({v["error"][:120]})')
        elif k in old_mon and json.dumps(old_mon[k], sort_keys=True) != json.dumps(v, sort_keys=True):
            watch.append(f'- {k} changed: re-check the rules it covers. Now: `{json.dumps(v)[:300]}`')
    if isinstance(mon.get('hms_guide_links'), list) and HMS_CURATED['_guide_pdf'] not in [
            (u if u.startswith('http') else NOAA + u) for u in mon['hms_guide_links']]:
        watch.append('- NOAA HMS compliance guide link changed: re-check HMS_CURATED in tools/fishrules_map.py')

    watch += check_closed_seasons(os.path.join(os.path.dirname(a.out) or '.', 'closed-seasons.json'), species, today)

    old_eo = {e['id'] for e in old.get('notices', {}).get('fwc_executive_orders', [])}
    old_fb = {b['url'] for b in old.get('notices', {}).get('noaa_bulletins', [])}
    new_notices = [f'- FWC {e["id"]}: {e["title"]} ({e["url"]})' for e in eos if old and e['id'] not in old_eo]
    new_notices += [f'- NOAA bulletin {b["date"]}: {b["title"]} ({b["url"]})' for b in bulletins if old and b['url'] not in old_fb]

    out = {
        'generated': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'checked_date': today.isoformat(),
        'disclaimer': DISCLAIMER,
        'fish_rules_app': FISH_RULES_APP,
        'sources': [
            {'label': 'FWC recreational saltwater regulations', 'url': FWC_BASE},
            {'label': 'NOAA Fisheries South Atlantic seasonal closures', 'url': NOAA_SA_CLOSURES},
            {'label': 'NOAA Fisheries Gulf regulations and closures', 'url': NOAA_GULF},
            {'label': 'NOAA Atlantic HMS compliance guide', 'url': HMS_GUIDE_PAGE},
            {'label': 'FWC executive orders', 'url': FWC_EO},
            {'label': 'NOAA Fishery Bulletins', 'url': NOAA_BULLETINS},
        ],
        'region_coast': {k: {'coast': v[0], 'fwc_regions': v[1]} for k, v in REGION_COAST.items()},
        'species': species,
        'notices': {'fwc_executive_orders': eos, 'noaa_bulletins': bulletins},
        'monitors': mon,
        'hms_checked': HMS_CURATED['_checked'],
        'federal_bag': FEDERAL_BAG,
        'state_bag': STATE_BAG,
        'reef_angler': REEF_ANGLER,
        'closed_now': closed_seasons(species, today)['closed'],
        'problems': sorted(set(problems)),
    }
    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    with open(a.out, 'w', encoding='utf8') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)

    changes = diff_species(old_species, species) if old_species else []
    lines = [f'# Fishing rules check {today.isoformat()}', '']
    if changes:
        lines += ['## Rule text changed on FWC/NOAA', 'The app now shows the new text. Please glance at it.', ''] + changes[:80] + ['']
    if new_notices:
        lines += ['## New emergency orders / bulletins', 'These can change rules before the species pages do.', ''] + new_notices + ['']
    if watch:
        lines += ['## Things to re-check by hand', ''] + watch + ['']
    if problems:
        lines += ['## Could not parse (app shows a link instead, or the last good values)', ''] + [f'- {p}' for p in sorted(set(problems))] + ['']
    open(a.report, 'w', encoding='utf8').write('\n'.join(lines))
    print('\n'.join(lines))
    problems_changed = sorted(set(problems)) != old.get('problems', [])
    has_news = bool(changes or new_notices or watch or (problems and problems_changed))
    gh_out = os.environ.get('GITHUB_OUTPUT')
    if gh_out:
        with open(gh_out, 'a') as fh:
            fh.write(f'news={"true" if has_news else "false"}\n')
            fh.write(f'problems={len(set(problems))}\n')
    # Fail only if nothing at all could be fetched (keeps the last good file in place)
    if len(fetch_fail) == len({c["page"] for c in SPECIES.values()}):
        sys.exit(2)


if __name__ == '__main__':
    main()

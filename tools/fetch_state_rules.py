#!/usr/bin/env python3
"""Alabama, Mississippi, Louisiana and Texas fishing rules -> data/state-rules.json. Runs every day after tools/fetch_fish_rules.py.

  python3 tools/fetch_state_rules.py [--out data/state-rules.json] [--report FILE] [--cache DIR] [--offline]

Each state's page was read once with care and its limits written in tools/staterules_map.py, with the exact words that say so. Every day this looks
for those words again:
  found            the limit is current, checked today
  gone or changed  our copy is not shown any more: the app shows the page's new words and says to read them. An issue comment goes out
  page won't open  yesterday's file keeps its date, and after 3 days the app stops saying "open"
Louisiana's site turns our reader away. We don't get around that: it is not re-checked by this job, and the app says when it was last read.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bs4 import BeautifulSoup
from fetch_fish_rules import Fetcher
from staterules_map import STATES, READ, FEDERAL, FEDERAL_SRC, FEDERAL_SRC_MACK, REEF, GEAR

NEWS = re.compile(r'snapper|grouper|\bgag\b|amberjack|trigger|cobia|tripletail|flounder|trout|red ?fish|(red|black) drum|mackerel|sheepshead|mullet|tarpon|shark|creel|bag limit|size limit|size, possession', re.I)
NEWS_NOT = re.compile(r'record|photo|recipe|shrimp|crab|oyster|commercial', re.I)


def words(html):
    s = BeautifulSoup(html, 'html.parser')
    for x in s(['script', 'style', 'nav', 'header', 'footer']):
        x.decompose()
    for c in s.select('td, th, p, li, div, h1, h2, h3, h4, br, dt, dd'):
        c.insert_before(' ')
        c.append(' ') if c.name != 'br' else None
    return squeeze((s.select_one('main') or s).get_text(''))


def squeeze(t):
    for a, b in (('\u2019', "'"), ('\u2018', "'"), ('\u201c', '"'), ('\u201d', '"'), ('\u2032', "'"), ('\u2033', '"'), ('\u2013', '-'), ('\u2014', '-')):
        t = t.replace(a, b)
    return re.sub(r'\s*:\s*', ': ', re.sub(r'\s+', ' ', t)).strip()


def loose(t):
    return re.sub(r'\s+', '', t).lower()


def now_says(page, find):
    """What the page has today where our words used to be, starting at the fish's name."""
    name = re.split(r' SIZE LIMIT | Daily Bag| Min Length|\*| \d| \(', find.replace('SPECIES ', ''))[0].strip()
    i = page.lower().find(name.lower()) if len(name) > 3 else -1
    if i < 0:
        return ''
    t = page[i:i + 220]
    return re.split(r' SPECIES ', t)[0].rsplit(' ', 1)[0].strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='data/state-rules.json'); ap.add_argument('--report'); ap.add_argument('--cache'); ap.add_argument('--offline', action='store_true')
    a = ap.parse_args()
    today = dt.date.today().isoformat()
    old = json.load(open(a.out)) if os.path.exists(a.out) else {}
    f = Fetcher(cache=a.cache, offline=a.offline)
    out = {'about': 'Fishing limits for Alabama, Mississippi, Louisiana and Texas. Written by tools/fetch_state_rules.py every day. Do not edit: change tools/staterules_map.py.',
           'read': READ, 'gear': GEAR, 'reef': REEF, 'federal': {}, 'states': {}}
    for sid, (size, bag) in FEDERAL.items():
        src = FEDERAL_SRC_MACK if sid in ('king_mackerel', 'spanish_mackerel', 'cobia') else FEDERAL_SRC
        out['federal'][sid] = {'size': size, 'bag': bag, 'url': 'https://www.law.cornell.edu/cfr/text/50/622.92' if sid == 'red_drum' else src['size'], 'bag_url': src['bag']}
    news, problems = [], []
    for st, c in STATES.items():
        was = old.get('states', {}).get(st, {})
        pages, failed = {}, []
        for k, url in c['pages'].items():
            if not url:
                continue
            try:
                pages[k] = words(f.get(url))
            except IOError as e:
                failed.append(k); problems.append(f"{c['name']}: could not open {url} ({e})")
        rec = {k: c[k] for k in ('name', 'agency', 'phone', 'by_hand', 'link', 'lines', 'todo', 'carry')}
        if c.get('unlisted'):
            rec['unlisted'] = c['unlisted']
        rec['species'] = {}
        for sid, r in c['fish'].items():
            key = r.get('page', 'limits')
            o = {k: r[k] for k in ('size', 'bag', 'closed', 'season', 'follows', 'sure', 'note', 'fed') if k in r}
            o['url'] = c['pages'].get(key) or c['link']
            if c['by_hand']:
                o['checked'] = READ
            else:
                want = [(key, x) for x in r['find']] + r.get('also_find', [])
                before = was.get('species', {}).get(sid, {})
                if any(k in failed for k, _ in want):
                    o['checked'] = before.get('checked', READ)
                    if before.get('changed'):
                        o.update(changed=before['changed'], now=before.get('now', ''))
                else:
                    o['checked'] = today
                    gone = [(k, x) for k, x in want if loose(squeeze(x)) not in loose(pages[k])]
                    if gone:
                        o['changed'] = before.get('changed') or today
                        o['now'] = now_says(pages[gone[0][0]], gone[0][1])
                        if not before.get('changed') or before.get('now') != o['now']:
                            news.append(f"**{c['name']}, {sid.replace('_', ' ')}**: our words are gone from {o['url']}. Looked for \"{gone[0][1]}\". The page now reads: \"{o['now'] or 'nothing we could match'}\". The app shows that instead of our copy. Read the page, then update tools/staterules_map.py.")
            rec['species'][sid] = o
        rec['checked'] = READ if c['by_hand'] else min([v['checked'] for v in rec['species'].values()])
        rec['news'] = was.get('news', [])
        if c['news']:
            try:
                s = BeautifulSoup(f.get(c['news']), 'html.parser')
                seen = {n['url'] for n in rec['news']}
                for x in s.select('main a[href], h1 a[href], h2 a[href], h3 a[href], h4 a[href], article a[href]'):
                    t, u = squeeze(x.get_text(' ')), re.sub(r'^/', re.match(r'https://[^/]+', c['news']).group(0) + '/', x['href'])
                    if len(t) > 15 and NEWS.search(t) and not NEWS_NOT.search(t) and u not in seen and not re.search(r'/archive/|/category/|#', u):
                        seen.add(u); rec['news'].insert(0, {'t': t[:160], 'url': u, 'first': today})
                        if was:
                            news.append(f"**{c['name']}** posted: [{t[:160]}]({u}). If it changes a season or a limit, update tools/staterules_map.py.")
            except IOError as e:
                problems.append(f"{c['name']}: could not open its news page ({e})")
            rec['news'] = rec['news'][:6]
        out['states'][st] = rec
    json.dump(out, open(a.out, 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=False)
    open(a.out, 'a').write('\n')
    text = ''
    if news or problems:
        text = '\n### Alabama, Mississippi, Louisiana, Texas\n\n' + ''.join(f'- {x}\n' for x in news + problems)
        text += f"\nLouisiana is read by hand; last read {READ}.\n"
    days = (dt.date.today() - dt.date.fromisoformat(READ)).days
    if days and days % 30 == 0:
        text += f"\n- Louisiana was last read by hand {days} days ago. Open {STATES['LA']['link']} and check it.\n"
    if a.report and text:
        open(a.report, 'a').write(text)
    if os.environ.get('GITHUB_OUTPUT'):
        open(os.environ['GITHUB_OUTPUT'], 'a').write(f"news={'true' if text else 'false'}\n")
    print({k: (len(v['species']), sum('changed' in x for x in v['species'].values()), v['checked']) for k, v in out['states'].items()}, os.path.getsize(a.out))
    print(text)


if __name__ == '__main__':
    main()

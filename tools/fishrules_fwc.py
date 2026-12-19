"""Parse FWC saltwater recreational regulation pages (myfwc.com) into plain entries.

Each FWC species page is an Umbraco page built from a few block types: accordions
(one item per species or per management region), tab panes (billfish, tunas) and
rich-text columns whose heading is a field label ("Min. Size Limit", "Daily Bag
Limit", "Season"). We walk the page in document order and group text into entries:

    {"section": "Gulf Regulations (...)", "item": "Gag", "sub": "",
     "size": [...], "bag": [...], "season": [...], "other": [...]}

Values are kept as FWC's own words (lightly cleaned). Nothing here invents a number.
"""
import re
from bs4 import BeautifulSoup, NavigableString, Tag

FIELD_PATTERNS = [
    ('size', re.compile(r'\b(size|slot)\b', re.I)),
    ('bag', re.compile(r'\b(bag|vessel limit|possession)\b', re.I)),
    ('season', re.compile(r'\b(season|closure|closed|open)\b', re.I)),
]
LABEL_LINE = re.compile(r'^([A-Za-z][A-Za-z .,()/&\'-]{2,60}?):\s*(.*)$')
GENERIC_LABEL = re.compile(r'^(min(\.|imum)? size( limit)?|size limit|(daily )?bag limit|season)$', re.I)
FOOTNOTE = re.compile(r'^(\*|note\b|special regulations|for more information|see )', re.I)
NOISE = re.compile(r'^(Expand All|Collapse All|\||Learn More|More Information|Full Text Rule|Image Credit.*|.*Species Profile|Back to top)$', re.I)


def field_of(label):
    for key, pat in FIELD_PATTERNS:
        if pat.search(label):
            return key
    return None


def clean(t):
    t = re.sub(r'[\u00ad\u200b\u200c\u200d\ufeff]', '', t or '').replace('\xa0', ' ').replace('\u201d', '"').replace('\u201c', '"').replace('\u2019', "'")
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'"$', '', t) if t.count('"') % 2 == 1 and t.endswith('"') and not re.search(r'\d"$', t) else t
    return t


def _classes(el):
    return el.get('class') or [] if isinstance(el, Tag) else []


class _Walker:
    BLOCKS = {'p', 'li', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'dt', 'dd'}

    def __init__(self):
        self.tokens = []
        self.tab_labels = {}

    def walk(self, el, ctx):
        if isinstance(el, NavigableString):
            return
        name = el.name
        cls = _classes(el)
        if name in ('script', 'style', 'img', 'picture', 'nav', 'noscript', 'svg', 'button'):
            return
        if 'sr-only' in cls or 'accordion-icons' in cls or 'expand-links' in cls:
            return
        if 'nav-tabs' in cls or el.get('role') == 'tablist':
            for a in el.select('a[role=tab]'):
                href = a.get('href', '')
                self.tab_labels[href.lstrip('#')] = clean(a.get_text(' '))
            return
        if 'fwc-accordion-header' in cls:
            a = el.select_one('.accordion-header-text') or el
            self.tokens.append(('item', clean(a.get_text(' '))))
            return
        if 'tab-pane' in cls:
            self.tokens.append(('item', self.tab_labels.get(el.get('id', ''), '')))
            for c in el.children:
                self.walk(c, ctx | {'in_item'})
            self.tokens.append(('end_item', None))
            return
        if 'accordion' in cls and name == 'div' and 'fwc-accordion' not in cls:
            for c in el.children:
                self.walk(c, ctx | {'in_item'})
            self.tokens.append(('end_item', None))
            return
        if name == 'h2' or (name in ('h1',)):
            text = clean(el.get_text(' '))
            if not text:
                return
            if 'in_col' in ctx or 'in_item' in ctx:
                if field_of(text) and len(text) < 40:
                    self.tokens.append(('label', text))
                else:
                    self.tokens.append(('sub', text))
            else:
                self.tokens.append(('section', text))
            return
        if 'col-md' in cls:
            self.tokens.append(('end_col', None))
            for c in el.children:
                self.walk(c, ctx | {'in_col'})
            self.tokens.append(('end_col', None))
            return
        if name in self.BLOCKS:
            for br in el.find_all('br'):
                br.replace_with('\n')
            for line in el.get_text('').split('\n'):
                line = clean(line)
                if line and not NOISE.match(line):
                    self.tokens.append(('text', line))
            return
        # plain div with direct text (rare)
        for c in el.children:
            if isinstance(c, NavigableString):
                t = clean(str(c))
                if t and not NOISE.match(t):
                    self.tokens.append(('text', t))
            else:
                self.walk(c, ctx)


def parse_page(html):
    soup = BeautifulSoup(html, 'html.parser')
    body = soup.select_one('#main-content') or soup.body
    for bad in body.select('.breadcrumb, .breadcrumbs, footer, .alert-banner'):
        bad.decompose()
    alerts = [clean(a.get_text(' ')) for a in soup.select('.alert-banner')]
    w = _Walker()
    w.walk(body, frozenset())
    entries = []
    section, item, sub, label = '', '', '', None
    cur = None

    def entry():
        nonlocal cur
        key = (section, item, sub)
        if cur is None or cur['_key'] != key:
            cur = {'_key': key, 'section': section, 'item': item, 'sub': sub,
                   'size': [], 'bag': [], 'season': [], 'other': []}
            entries.append(cur)
        return cur

    for kind, val in w.tokens:
        if kind == 'section':
            section, item, sub, label = val, '', '', None
        elif kind == 'item':
            item, sub, label = val, '', None
        elif kind == 'end_item':
            item, sub, label = '', '', None
        elif kind == 'sub':
            sub, label = val, None
        elif kind == 'label':
            label = val
        elif kind == 'end_col':
            label = None
            if sub and item == '':
                pass
        elif kind == 'text':
            e = entry()
            m = LABEL_LINE.match(val)
            f = field_of(m.group(1)) if m else None
            if m and f and not m.group(2):
                if label and field_of(label) == f:
                    e[f].append(val)  # keep sub-headings like "Fall Season:" inside the same field
                else:
                    label = m.group(1)  # "Season:" alone: the value is on the next lines
                continue
            if label and not FOOTNOTE.match(val):
                e[field_of(label)].append(val)
                continue
            if m and f and m.group(2) and not FOOTNOTE.match(val):
                e[f].append(m.group(2) if GENERIC_LABEL.match(m.group(1)) else f'{m.group(1)}: {m.group(2)}')
            else:
                e['other'].append(val)
    out = []
    for e in entries:
        e.pop('_key')
        if any(e[k] for k in ('size', 'bag', 'season', 'other')):
            out.append(e)
    # first heading on the page is the page title
    title = ''
    h1 = soup.select_one('h1')
    if h1:
        title = clean(h1.get_text(' '))
    return {'title': title, 'alerts': alerts, 'entries': out}


if __name__ == '__main__':
    import json, sys
    for p in sys.argv[1:]:
        r = parse_page(open(p, encoding='utf8').read())
        print('#####', p, r['title'])
        for a in r['alerts']:
            print('  ALERT', a[:160])
        for e in r['entries']:
            if not (e['size'] or e['bag'] or e['season']):
                continue
            print(f"  [{e['section'][:40]}] <{e['item']}> {{{e['sub']}}}")
            for k in ('size', 'bag', 'season'):
                if e[k]:
                    print(f'     {k}: ' + ' | '.join(e[k])[:220])

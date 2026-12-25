"""Turn FWC/NOAA season text into "open", "closed" or "unknown" for a given day.

This is deliberately cautious. It only answers open/closed when every date-bearing line
is understood; anything odd gives "unknown" and the app just shows FWC's words.
"""
import calendar
import datetime as dt
import re

MONTHS = {m.lower(): i for i, m in enumerate(calendar.month_name) if m}
MONTHS.update({m.lower(): i for i, m in enumerate(calendar.month_abbr) if m})
MONTHS['sept'] = 9
MON_RE = r'(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?'
MON_NC = MON_RE.replace('(jan', '(?:jan', 1)
DASH = r'\s*(?:-|–|—|through|thru|to)\s*'
POINT = rf'(?:end of\s+{MON_RE}|{MON_RE}(?:\s+(\d{{1,2}})(?:st|nd|rd|th)?)?(?:,?\s*(\d{{4}}))?)'
RANGE_RE = re.compile(rf'{POINT}{DASH}(?:(\d{{1,2}})(?!\d)(?:,?\s*(\d{{4}}))?(?!\s*{MON_NC})|{POINT})', re.I)
UNTIL_RE = re.compile(rf'closed (?:until|through)\s+{MON_RE}\s+(\d{{1,2}}),?\s*(\d{{4}})', re.I)
OPEN_YR = re.compile(r'\bopen (?:year[- ]round|all year)\b', re.I)
NO_HARVEST = re.compile(r'harvest prohibited|catch[- ]and[- ]release only|retention prohibited|must be released|is a catch-and-release', re.I)
AREA_NOTE = re.compile(r'area closure|closed areas?|\barea\b|madison|steamboat|edges|biscayne|special management', re.I)
CLOSED_WORD = re.compile(r'\bclosed?\b|\bclosure\b|prohibited', re.I)
OPEN_WORD = re.compile(r'\bopen(s|ed)?\b', re.I)
YEAR_HDR = re.compile(r'\b(20\d\d)\s+season\b', re.I)
WEEKDAYS = re.compile(r'\((?:fri|sat|sun|mon|tue|wed|thu)[^)]*\)', re.I)


def _mon(tok):
    return MONTHS[tok.lower().rstrip('.')[:4] if tok.lower().startswith('sept') else tok.lower().rstrip('.')[:3]] if tok else None


def _last(y, m):
    return calendar.monthrange(y, m)[1]


def _point(g, year, is_end):
    """g = (end_of_month, month, day, year) groups of POINT."""
    end_of, mon, day, yr = g
    y = int(yr) if yr else year
    if end_of:
        m = _mon(end_of)
        return dt.date(y, m, _last(y, m)), bool(yr)
    m = _mon(mon)
    if day:
        d = min(int(day), _last(y, m))
    else:
        d = _last(y, m) if is_end else 1
    return dt.date(y, m, d), bool(yr)


LIST_RE = re.compile(rf'({MON_NC})(\s+\d{{1,2}}\s*(?:-|–)\s*\d{{1,2}}(?:\s*,\s*{MON_NC}\s+\d{{1,2}}\s*(?:-|–)\s*\d{{1,2}})*)\s*,\s*(\d{{1,2}}\s*(?:-|–)\s*\d{{1,2}})\b', re.I)


def expand_lists(text):
    """'Nov. 7 - 8, 14 - 15' -> 'Nov. 7 - 8, Nov 14 - 15'."""
    for _ in range(6):
        new = LIST_RE.sub(lambda m: f'{m.group(1)}{m.group(2)}, {m.group(1).rstrip(".")} {m.group(3)}', text)
        if new == text:
            break
        text = new
    return text


def leftover_digits(text):
    """True if digits remain after removing every date range and year: something we did not read."""
    t = RANGE_RE.sub(' ', expand_lists(text))
    t = re.sub(r'\b(19|20)\d\d\b', ' ', t)
    return bool(re.search(r'\d', t))


def ranges_in(text, year):
    """Return list of (start, end) dates found in text. Annual ranges wrap the year end."""
    out = []
    text = expand_lists(text)
    for m in RANGE_RE.finditer(text):
        g = m.groups()
        a = g[0:4]
        start, a_has_year = _point(a, year, False)
        if g[4]:  # "Oct. 23-25" style: day only after the dash
            y = int(g[5]) if g[5] else start.year
            end = dt.date(y, start.month, min(int(g[4]), _last(y, start.month)))
            b_has_year = bool(g[5])
        else:
            b = g[6:10]
            end, b_has_year = _point(b, int(b[3]) if b[3] else (start.year if a_has_year else year), True)
        if end < start:
            if b_has_year and not a_has_year:
                start = start.replace(year=end.year - 1) if start.replace(year=end.year) > end else start.replace(year=end.year)
            else:
                end = _shift(end, 1)
        out.append((start, end, a_has_year or b_has_year))
    return out


def _shift(d, years):
    """The same day in another year. The end of February stays the end of February in and out of leap years."""
    y = d.year + years
    return dt.date(y, d.month, _last(y, d.month) if d.month == 2 and d.day >= 28 else d.day)


def _in_any(day, ranges):
    for s, e, has_year in ranges:
        if has_year:
            if s <= day <= e:
                return True
        else:  # annual: try this year and last year's wrap
            for shift in (0, -1):
                s2, e2 = _shift(s, shift), _shift(e, shift)
                if s2 <= day <= e2:
                    return True
    return False


def status(lines, day):
    """lines: season text lines for one place (already split State/Federal by caller).
    Returns (status, reason) with status in {'open', 'closed', 'unknown'}."""
    if not lines:
        return 'unknown', 'no season text'
    text = ' | '.join(lines)
    year = day.year
    hdr = YEAR_HDR.search(text)
    if hdr:
        year = int(hdr.group(1))
    if NO_HARVEST.search(text):
        return 'closed', 'harvest not allowed'
    m = UNTIL_RE.search(text)
    if m:
        until = dt.date(int(m.group(3)), _mon(m.group(1)), int(m.group(2)))
        return ('closed', f'closed until {until.isoformat()}') if day < until else ('unknown', 'reopen date has passed')
    opens, closes = [], []
    mode = None
    understood = True
    for ln in lines:
        if AREA_NOTE.search(ln):
            continue  # area closures are shown as text, not used for the badge
        l2 = WEEKDAYS.sub('', ln)
        if OPEN_YR.search(l2) and not RANGE_RE.search(l2):
            opens.append((dt.date(year, 1, 1), dt.date(year, 12, 31), False))
            continue
        rs = ranges_in(l2, year)
        has_closed, has_open = bool(CLOSED_WORD.search(l2)), bool(OPEN_WORD.search(l2))
        # "Closed April." (month only, no range)
        if not rs and has_closed:
            ms = re.findall(MON_RE, l2, re.I)
            if ms and not re.search(r'\d', l2):
                for mm in ms:
                    mo = _mon(mm)
                    rs.append((dt.date(year, mo, 1), dt.date(year, mo, _last(year, mo)), False))
        if not rs:
            if re.match(r'^(closed season|closed)\s*:?\s*$', l2, re.I):
                mode = 'closed'
            elif re.match(r'^(open season|open|[\w ]*season)\s*:?\s*$', l2, re.I):
                mode = 'open'
            elif re.search(r'\d', l2) or (re.search(MON_RE, l2, re.I) and (has_open or has_closed)):
                understood = False
            continue
        if leftover_digits(l2):
            understood = False
        cw = CLOSED_WORD.search(l2)
        if cw and mode != 'closed':
            pre, post = l2[:cw.start()], l2[cw.start():]
            opens += ranges_in(pre, year)
            closes += ranges_in(post, year)
        elif cw or mode == 'closed':
            closes += rs
        else:
            opens += rs  # bare ranges in a Season field are open dates
        # month-only part after the ranges ("... Closed April.")
        tail = re.split(r'(?i)\bclosed\b', l2)
        if len(tail) > 1 and not ranges_in(tail[-1], year):
            for mm in re.findall(MON_RE, tail[-1], re.I):
                mo = _mon(mm)
                closes.append((dt.date(year, mo, 1), dt.date(year, mo, _last(year, mo)), False))
    if not understood:
        return 'unknown', 'season text not fully understood'
    if not opens and not closes:
        return 'unknown', 'no dates found'
    in_open = _in_any(day, opens) if opens else None
    in_closed = _in_any(day, closes) if closes else None
    if opens and closes:
        if in_open and not in_closed:
            return 'open', 'inside open dates'
        if in_closed and not in_open:
            return 'closed', 'inside closed dates'
        if not in_open and not in_closed:
            return 'closed', 'outside open dates'
        return 'unknown', 'open and closed dates overlap'
    if opens:
        return ('open', 'inside open dates') if in_open else ('closed', 'outside open dates')
    return ('closed', 'inside closed dates') if in_closed else ('open', 'outside closed dates')


def split_state_federal(lines):
    """FWC often writes 'State: ...' / 'Federal: ...' / 'State and Federal: ...' in one field."""
    state, fed, both = [], [], []
    cur = both
    for ln in lines:
        m = re.match(r'^(state and federal|state & federal|federal and state|state|federal)( only| waters)?\s*:\s*(.*)$', ln, re.I)
        if m:
            k = m.group(1).lower()
            cur = both if ('and' in k or '&' in k) else (state if k == 'state' else fed)
            if m.group(3):
                cur.append(m.group(3))
        else:
            cur.append(ln)
    return {'state': state + both if (state or fed) else both, 'federal': fed + both if (state or fed) else both}


def last_set_day(lines, day, yearly=False):
    """Last day the season text speaks for, or None when it repeats every year.
    "2026 Season: ... Jan. 1 - 4, 2027" and "September 1 - October 13, 2026" say nothing about the season after that.
    yearly=True: the page gives plain dates, but the agency sets them again every year (fishrules_map.py)."""
    text = ' | '.join(lines)
    hdr = YEAR_HDR.search(text)
    if NO_HARVEST.search(text) or UNTIL_RE.search(text):
        return None
    rs = [r for ln in lines for r in ranges_in(WEEKDAYS.sub('', ln), int(hdr.group(1)) if hdr else day.year)]
    dated = [e for _, e, has_year in rs if has_year]
    if yearly or hdr:
        return max([dt.date(int(hdr.group(1)) if hdr else day.year, 12, 31)] + dated)
    if rs and len(dated) == len(rs) and not CLOSED_WORD.search(text):
        return max(dated)
    return None


def status_ahead(read, day, until, last=None):
    """Days after `day` when the answer changes, up to `until`: [(date, status), ...]. read(date) -> status.
    After `last` (last_set_day) the season has not been announced: 'unset'."""
    out, prev = [], read(day)
    d = day + dt.timedelta(days=1)
    while d <= until:
        now = 'unset' if last and d > last else read(d)
        if now != prev:
            out.append((d.isoformat(), now))
            prev = now
        d += dt.timedelta(days=1)
    return out

#!/usr/bin/env python3
"""Merge catch-log exports from the app into one shared catch log, and check the hot spots against them.

Each angler taps "Send to our catch log" in the app (My catches), which makes a JSON file
(schema "hotspot-catch/1", see docs/CATCH-LOG.md). Put those files in one folder, then run:

    python3 -I tools/merge_catches.py <folder-or-files...> --out <output-folder>

Writes to the output folder:
    catches.json   every catch, one copy each (merged by id; the newest edit wins; deleted catches dropped)
    catches.csv    the same, one row per catch, for a spreadsheet
    report.md      hot spot check: for each fish, how many catches and what the map scored those spots

Exports are cumulative (each one holds every catch on that device), so re-sending is safe.
Only standard library; no network.
"""
import argparse
import csv
import json
import statistics
import sys
from pathlib import Path

SCHEMA = 'hotspot-catch/1'
# Same columns, same order as CSV_COLUMNS in js/catchlog.js
CSV_COLUMNS = [
    'id', 'angler', 'time_local', 'time_utc', 'species_id', 'species_name', 'count', 'kept', 'length_in',
    'lat', 'lon', 'lat_dm', 'lon_dm', 'position_source', 'mark_name', 'gps_accuracy_m',
    'depth_ft', 'depth_source', 'sst_f', 'sst_source', 'sst_age_h', 'chl_mg_m3',
    'moon_phase', 'moon_lit_pct', 'tide_stage', 'tide', 'wind',
    'structure_name', 'structure_type', 'structure_dist_nm',
    'hotspot_score', 'hotspot_region', 'hotspot_month', 'hotspot_fish_on_map', 'notes', 'device', 'updated_utc',
]
# Hot spot classes from data/hotspot-rules.json scoring.display (min 40 shows on the map)
SHOW_MIN, GOOD_MIN, VERY_GOOD_MIN = 40, 60, 75


def flatten(r):
    c, s, h = r.get('conditions') or {}, r.get('structure') or {}, r.get('hotspot') or {}
    kept = r.get('kept')
    return {
        'id': r.get('id'), 'angler': r.get('angler'), 'time_local': r.get('time_local'), 'time_utc': r.get('time_utc'),
        'species_id': r.get('species_id'), 'species_name': r.get('species_name'), 'count': r.get('count'),
        'kept': 'kept' if kept is True else 'released' if kept is False else '', 'length_in': r.get('length_in'),
        'lat': r.get('lat'), 'lon': r.get('lon'), 'lat_dm': r.get('lat_dm'), 'lon_dm': r.get('lon_dm'),
        'position_source': r.get('position_source'), 'mark_name': r.get('mark_name'), 'gps_accuracy_m': r.get('gps_accuracy_m'),
        'depth_ft': c.get('depth_ft'), 'depth_source': c.get('depth_source'), 'sst_f': c.get('sst_f'), 'sst_source': c.get('sst_source'),
        'sst_age_h': c.get('sst_age_h'), 'chl_mg_m3': c.get('chl_mg_m3'), 'moon_phase': c.get('moon_phase'),
        'moon_lit_pct': c.get('moon_lit_pct'), 'tide_stage': c.get('tide_stage'), 'tide': c.get('tide'), 'wind': c.get('wind'),
        'structure_name': s.get('name'), 'structure_type': s.get('type'), 'structure_dist_nm': s.get('dist_nm'),
        'hotspot_score': h.get('score'), 'hotspot_region': h.get('region'), 'hotspot_month': h.get('month'),
        'hotspot_fish_on_map': ' '.join(h.get('fish_on_map') or []), 'notes': r.get('notes'), 'device': r.get('device'),
        'updated_utc': r.get('updated_utc'),
    }


def read_file(path):
    """Catch records from one export (JSON from the app; a CSV from the app is read too, without deletions)."""
    if path.suffix.lower() == '.csv':
        with path.open(newline='', encoding='utf-8') as f:
            rows = list(csv.DictReader(f))
        out = []
        for row in rows:
            num = lambda k: float(row[k]) if row.get(k) not in (None, '') else None
            out.append({
                'schema': SCHEMA, 'id': row['id'], 'angler': row.get('angler') or None, 'device': row.get('device'),
                'time_utc': row.get('time_utc'), 'time_local': row.get('time_local'), 'lat': num('lat'), 'lon': num('lon'),
                'lat_dm': row.get('lat_dm'), 'lon_dm': row.get('lon_dm'), 'position_source': row.get('position_source'),
                'mark_name': row.get('mark_name') or None, 'gps_accuracy_m': num('gps_accuracy_m'),
                'species_id': row.get('species_id'), 'species_name': row.get('species_name'),
                'count': int(num('count') or 1), 'kept': True if row.get('kept') == 'kept' else False if row.get('kept') == 'released' else None,
                'length_in': num('length_in'), 'notes': row.get('notes') or '',
                'conditions': {k: (num(k) if k in ('depth_ft', 'sst_f', 'sst_age_h', 'chl_mg_m3', 'moon_lit_pct') else row.get(k) or None)
                               for k in ('depth_ft', 'depth_source', 'sst_f', 'sst_source', 'sst_age_h', 'chl_mg_m3', 'moon_phase', 'moon_lit_pct', 'tide_stage', 'tide', 'wind')},
                'structure': {'name': row.get('structure_name'), 'type': row.get('structure_type'), 'dist_nm': num('structure_dist_nm')} if row.get('structure_name') else None,
                'hotspot': {'score': num('hotspot_score'), 'region': row.get('hotspot_region') or None,
                            'month': int(num('hotspot_month')) if num('hotspot_month') else None,
                            'fish_on_map': (row.get('hotspot_fish_on_map') or '').split()} if row.get('hotspot_region') or row.get('hotspot_score') else None,
                'updated_utc': row.get('updated_utc') or row.get('time_utc'),
            })
        return out
    data = json.loads(path.read_text(encoding='utf-8'))
    if isinstance(data, dict):
        if data.get('schema') != SCHEMA:
            raise ValueError(f'{path.name}: not a catch log export (schema {data.get("schema")!r})')
        return data.get('catches') or []
    if isinstance(data, list):
        return data
    raise ValueError(f'{path.name}: unexpected JSON')


def merge(records):
    """One record per id: the newest updated_utc wins; deleted markers remove the catch."""
    best = {}
    for r in records:
        rid = r.get('id')
        if not rid:
            continue
        old = best.get(rid)
        if old is None or (r.get('updated_utc') or '') >= (old.get('updated_utc') or ''):
            best[rid] = r
    live = [r for r in best.values() if not r.get('deleted')]
    live.sort(key=lambda r: r.get('time_utc') or '')
    return live


def report(rows):
    lines = ['# Catch log: hot spot check', '',
             f'{len(rows)} catches. The score is what the hot spot map gave that fish at that spot when it was caught '
             f'(shows on the map from {SHOW_MIN}; good {GOOD_MIN}+, very good {VERY_GOOD_MIN}+).', '',
             'If good hot spots work, most catches should land in cells scoring 60+. A fish often caught where the map '
             'scores under 40 points to a rule worth a back-check (depth, temperature, season or structure).', '',
             '| Fish | Catches | Scored | Median score | On map (40+) | Good (60+) | Very good (75+) |',
             '|---|---|---|---|---|---|---|']
    by = {}
    for r in rows:
        by.setdefault(r.get('species_name') or r.get('species_id'), []).append(r)
    for name, rs in sorted(by.items(), key=lambda kv: (-len(kv[1]), str(kv[0]))):
        n = sum(int(r.get('count') or 1) for r in rs)
        sc = [float(r['hotspot']['score']) for r in rs if (r.get('hotspot') or {}).get('score') is not None]
        pct = lambda lo: f'{round(100 * sum(1 for s in sc if s >= lo) / len(sc))}%' if sc else '-'
        lines.append(f'| {name} | {n} | {len(sc)} | {round(statistics.median(sc)) if sc else "-"} | {pct(SHOW_MIN)} | {pct(GOOD_MIN)} | {pct(VERY_GOOD_MIN)} |')
    low = [r for r in rows if (r.get('hotspot') or {}).get('score') is not None and r['hotspot']['score'] < SHOW_MIN]
    if low:
        lines += ['', '## Catches where the map scored under 40', '',
                  '| When | Fish | Spot | Depth ft | Water °F | Score | Notes |', '|---|---|---|---|---|---|---|']
        for r in low:
            c = r.get('conditions') or {}
            spot = r.get('mark_name') or f"{r.get('lat_dm', '')} {r.get('lon_dm', '')}".strip()
            note = str(r.get('notes') or '').replace('|', '/').replace('\n', ' ')[:80]
            lines.append(f"| {r.get('time_local')} | {r.get('species_name')} | {spot} | {c.get('depth_ft') or '-'} | {c.get('sst_f') or '-'} | {r['hotspot']['score']} | {note} |")
    unscored = [r for r in rows if (r.get('hotspot') or {}).get('score') is None]
    if unscored:
        lines += ['', f'{len(unscored)} catches have no score (fish the map does not score there, typed-in fish, or logged before hot spots loaded).']
    return '\n'.join(lines) + '\n'


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('inputs', nargs='+', help='export files (.json or .csv) or folders holding them')
    ap.add_argument('--out', required=True, help='output folder for catches.json, catches.csv and report.md')
    a = ap.parse_args(argv)
    files = []
    for p in map(Path, a.inputs):
        files += sorted(x for x in p.rglob('*') if x.suffix.lower() in ('.json', '.csv') and x.name not in ('catches.json', 'catches.csv')) if p.is_dir() else [p]
    records = []
    for f in files:
        try:
            records += read_file(f)
        except (ValueError, KeyError, json.JSONDecodeError) as e:
            print(f'skipped {f}: {e}', file=sys.stderr)
    rows = merge(records)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / 'catches.json').write_text(json.dumps({'schema': SCHEMA, 'catches': rows}, indent=1), encoding='utf-8')
    with (out / 'catches.csv').open('w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=CSV_COLUMNS)
        w.writeheader()
        for r in rows:
            w.writerow({k: ('' if v is None else v) for k, v in flatten(r).items()})
    (out / 'report.md').write_text(report(rows), encoding='utf-8')
    print(f'{len(files)} files, {len(records)} records -> {len(rows)} catches in {out}')


if __name__ == '__main__':
    main()

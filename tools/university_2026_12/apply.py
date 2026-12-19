#!/usr/bin/env python3
"""University research round (2026-12-19): cited rule changes.

Applies the changes in CHANGES below to data/hotspot-rules.json and data/inshore-rules.json.
Every change SETS a value (it never adds to the old one), so the script is safe to re-run,
for example after other open pull requests that rewrite the rules files have merged:

    python3 tools/university_2026_12/apply.py          # apply
    python3 tools/university_2026_12/apply.py --check  # only report what would change

Inshore changes are applied only when the key they patch exists (gulf flounder's NE
inlet_pull comes from PR 32); missing keys are reported as SKIPPED.
Evidence: /mnt/project-files/hotspots/university-2026-12-19/findings/*.md (project files).
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HOT = os.path.join(ROOT, 'data', 'hotspot-rules.json')
INS = os.path.join(ROOT, 'data', 'inshore-rules.json')
SRC = os.path.join(os.path.dirname(__file__), 'sources.json')
CHECK = '--check' in sys.argv
log = []


def f2c(f):
    return round((f - 32) * 5 / 9, 1)


def note(sp_id, field, old, new, src):
    if old != new:
        log.append(f'{sp_id}.{field}: {json.dumps(old)} -> {json.dumps(new)}  [{src}]')


def setp(sp, path, value, src):
    obj = sp
    keys = path.split('.')
    for k in keys[:-1]:
        obj = obj.setdefault(k, {})
    old = obj.get(keys[-1])
    note(sp['id'], path, old, value, src)
    obj[keys[-1]] = value


def season_months(sp, region, months_vals, src):
    arr = list(sp['season'][region])
    old = list(arr)
    for m, v in months_vals.items():
        arr[m - 1] = v
    note(sp['id'], f'season.{region}', old, arr, src)
    sp['season'][region] = arr


def add_text(sp, path, sentence, src):
    """Append a sentence once (re-runs leave it alone)."""
    obj = sp
    keys = path.split('.')
    for k in keys[:-1]:
        obj = obj.setdefault(k, {})
    old = obj.get(keys[-1]) or ''
    if sentence in old:
        return
    new = (old.rstrip() + ' ' + sentence).strip()
    note(sp['id'], path, old, new, src)
    obj[keys[-1]] = new


def cite(sp, *ids):
    for i in ids:
        if i not in sp['sources']:
            sp['sources'].append(i)


def offshore(S):
    # --- NE Florida reef fish (NOAA SERFS / SC DNR / FWRI) ---
    aj = S['greater_amberjack']
    for r in ('NE', 'ECF'):
        if r in aj.get('depth_ft_by_region', {}):
            setp(aj, f'depth_ft_by_region.{r}.opt_min', 100, 'duffin2018_s59wp08; marmap2007_gaj')
            # min 50 brings the shallow (<80 ft) share of bright heat off Jax from 53% to ~30% (dev/jax-offshore.mjs)
            setp(aj, f'depth_ft_by_region.{r}.min', 50, 'duffin2018_s59wp08; marmap2007_gaj')
    setp(aj, 'spawning.months', [1, 2, 3, 4, 5, 6], 'marmap2007_gaj')
    add_text(aj, 'spawning.where', 'Atlantic: January to June, peak April-May, mainly off south Florida and the Keys (MARMAP tagging report).', 'marmap2007_gaj')
    add_text(aj, 'caveats', 'Off east Florida, headboat catches average about 90-110 ft and charter catches 115-225 ft (FWC observers, 2004-2017), so the best depth starts at 100 ft there even though amberjack also sit on shallower reefs. Some stay put and some roam: in a 2,277-fish tagging study a third moved less than 1.5 miles and a third moved more than 115 miles.', 'duffin2018_s59wp08; marmap2007_gaj')
    cite(aj, 'duffin2018_s59wp08', 'marmap2007_gaj', 'cheshire2018_s59wp01')

    rs = S['red_snapper']
    season_months(rs, 'NE', {m: 1.0 for m in range(1, 13)}, 'bacheler2019_biodiv')
    setp(rs, 'spawning.where', 'Atlantic: spawning-ready fish are most likely at 80-100 ft (24-30 m) off Northeast Florida in June and July, in 76-84°F bottom water, on ridges and ledges (Farmer 2017); SAFMC also lists 50-70 m. NE Gulf: shelf edge 50-120 m.', 'farmer2017')
    add_text(rs, 'caveats', 'Florida has the most red snapper of any South Atlantic state: they were seen on 53% of NOAA reef-survey videos off Florida, against 15-35% from Georgia to North Carolina.', 'bacheler2019_biodiv')
    cite(rs, 'bacheler2019_biodiv', 'farmer2017', 'mitchell2014')

    sc = S['scamp']
    season_months(sc, 'NE', {m: 0.5 for m in range(1, 13)}, 'bacheler2019_biodiv')
    season_months(sc, 'ECF', {m: 0.5 for m in range(1, 13)}, 'bacheler2019_biodiv')
    add_text(sc, 'caveats', 'Scamp are scarcer off Florida than farther north: seen on 5% of NOAA reef-survey videos off Florida against 15-19% from Georgia to North Carolina.', 'bacheler2019_biodiv')
    add_text(sc, 'spawning.where', 'Atlantic peak in May on high-relief shelf-edge ridges at 48-51 m (Farmer 2017).', 'farmer2017')
    cite(sc, 'bacheler2019_biodiv', 'farmer2017')

    sh = S['sheepshead']
    sh.setdefault('depth_ft_by_region', {})
    for r in ('NE', 'ECF'):
        setp(sh, f'depth_ft_by_region.{r}', {'min': 0, 'opt_min': 2, 'opt_max': 30, 'max': 120}, 'bacheler2019_biodiv')
    add_text(sh, 'caveats', 'Off Northeast and east-central Florida sheepshead also live on offshore reefs out to about 120 ft: they were on 18% of NOAA reef-survey videos off Florida (2% or less in other states).', 'bacheler2019_biodiv')
    cite(sh, 'bacheler2019_biodiv')

    gt = S['gray_triggerfish']
    add_text(gt, 'spawning.where', 'Atlantic peak June-July, mostly on flat bottom along and just inside the shelf edge at 160-255 ft, around the new moon (Farmer 2017).', 'farmer2017')
    cite(gt, 'farmer2017', 'bacheler2019_biodiv')
    vs = S['vermilion_snapper']
    setp(vs, 'spawning.where', 'Mostly June-August; most likely on high-relief ridges at 170-205 ft (Atlantic, Farmer 2017).', 'farmer2017')
    cite(vs, 'farmer2017', 'bacheler2019_biodiv')
    wg = S['white_grunt']
    setp(wg, 'spawning.where', 'Gulf: natural reefs off Tampa Bay at 33-82 ft, peak Apr-May with a full-moon peak (stallings2016). Atlantic: peak May-June at 100-120 ft just inside the shelf edge, waxing moon (Farmer 2017).', 'farmer2017')
    cite(wg, 'farmer2017')

    gag = S['gag']
    setp(gag, 'spawning.months', [1, 2, 3, 4], 'lowerrebarbieri2020; scdnr_gag2015')
    add_text(gag, 'spawning.where', 'FWRI saw active spawning from Feb 1 to Apr 18 at 230-330 ft (males were never caught shallower than 160 ft); in the Atlantic, SC DNR gives January-April, peak March-April, at 135-300 ft.', 'lowerrebarbieri2020; scdnr_gag2015')
    cite(gag, 'lowerrebarbieri2020', 'scdnr_gag2015')

    # --- pelagics ---
    tt = S['tripletail']
    season_months(tt, 'NE', {3: 0.25, 10: 0.7, 11: 0.3}, 'streich2013')
    add_text(tt, 'caveats', 'Tagged tripletail next door in Georgia left the estuary in early October when water fell to about 75°F, were gone by about 70°F, and came back from late March.', 'streich2013')
    cite(tt, 'streich2013')

    sm = S['spanish_mackerel']
    setp(sm, 'sst_f.min', 64.4, 'asmfc_spm2018')
    setp(sm, 'sst_c.min', 18.0, 'asmfc_spm2018')
    add_text(sm, 'spawning.where', 'Atlantic: inner shelf off Florida July-September (starts in April off the Carolinas).', 'asmfc_spm2018')
    cite(sm, 'asmfc_spm2018')

    # --- South Florida / Gulf reef fish and sharks (FWRI, FIU, NOAA, NSU) ---
    mu = S['mutton_snapper']
    setp(mu, 'spawning.months', [4, 5, 6, 7, 8], 'feeley2018')
    setp(mu, 'spawning.where', "Shelf-edge reef promontories (Riley's Hump, Dry Tortugas; Western Dry Rocks off Key West). Tagged fish travel up to 20 miles, arrive on the full moon, stay about a week and spawn 1-5 days after the full moon in late afternoon, April-August as water warms from 77 to 86°F (Feeley 2018).", 'feeley2018')
    cite(mu, 'feeley2018')

    cu = S['cubera_snapper']
    setp(cu, 'spawning.months', [6, 7, 8, 9, 10], 'binder2021; munoz2026')
    setp(cu, 'spawning.where', "Deep shelf-edge reef: about 200 ft off Homestead in August-October (confirmed by survey, Binder 2021) and Riley's Hump in the Tortugas South no-take reserve (Munoz 2026); spawning 4-8 days after the full moon.", 'binder2021; munoz2026')
    cite(cu, 'binder2021', 'munoz2026')

    bg = S['black_grouper']
    setp(bg, 'spawning.months', [12, 1, 2, 3, 4, 5], 'sanchez2017; sanchez2016_gcfi')
    setp(bg, 'spawning.where', "Shelf-edge promontories next to a deep drop, such as Riley's Hump at about 115 ft. Courtship sounds peak in April, 7-11 days after the full moon, mostly 3-7 PM (Sanchez 2017). Gulf sites: Madison-Swanson, Steamboat Lumps, the Edges.", 'sanchez2017')
    cite(bg, 'sanchez2017', 'sanchez2016_gcfi')

    pm = S['permit']
    setp(pm, 'spawning.months', [3, 4, 5, 6, 7, 8, 9, 10], 'brownscombe2023')
    add_text(pm, 'caveats', 'Keys tagging found permit already gathering at a spawning site in March, and spending the most time on wrecks and artificial reefs (Brownscombe 2023).', 'brownscombe2023')
    cite(pm, 'brownscombe2023')

    ls = S['lemon_shark']
    season_months(ls, 'SE', {4: 0.9, 5: 0.7, 6: 0.15, 7: 0.15, 8: 0.15, 9: 0.15, 10: 0.2, 11: 0.5}, 'reuder2022; kessel2014')
    setp(ls, 'spawning.months', [5, 6], 'kessel2014')
    setp(ls, 'spawning.where', 'Adults winter off Southeast Florida (Jupiter, December-May) and spread up the East Coast in summer; mating and pupping likely May-June between north Florida and the Carolinas (Kessel 2014). Juvenile nursery off Cape Canaveral.', 'kessel2014')
    cite(ls, 'kessel2014', 'reuder2022')

    gh = S['great_hammerhead']
    setp(gh, 'spawning.months', [6, 7], 'guttridge2025')
    setp(gh, 'spawning.where', 'A tagged female spent about four weeks off Crystal River in June-July, presumably to pup, and newborns have been caught there (Guttridge 2025).', 'guttridge2025')
    cite(gh, 'guttridge2025')

    rd = S['red_drum']
    setp(rd, 'sst_f.lethal_min', 37.4, 'procarione1993')
    setp(rd, 'sst_c.lethal_min', 3.0, 'procarione1993')
    cite(rd, 'procarione1993')

    so = S['common_snook']
    cite(so, 'massie2022')


def inshore(I):
    sp = I['species']
    so = sp.get('common_snook')
    if so:
        spring = next((e for e in so['seasonal'] if 4 in e['months'] and e.get('affinity_override', {}).get('marsh_edge') == 1.0), None)
        summer = next((e for e in so['seasonal'] if 5 in e['months'] and e.get('affinity_override', {}).get('inlet') == 1.0), None)
        already = any(4 in e['months'] and e.get('affinity_override', {}).get('inlet') == 1.0 and 5 in e['months'] for e in so['seasonal'])
        if already:
            pass
        elif spring and summer:
            old_sp, old_su = list(spring['months']), list(summer['months'])
            spring['months'] = [m for m in spring['months'] if m != 4]
            summer['months'] = sorted(set(summer['months']) | {4})
            if old_su != summer['months']:
                log.append(f'inshore common_snook: April moved from spring flats {old_sp} to inlet/pass spawning entry {summer["months"]}  [massie2022]')
            if 'massie2022' not in so['sources']:
                so['sources'].append('massie2022')
        else:
            log.append('SKIPPED inshore common_snook April move (entries not found)')
    gf = sp.get('gulf_flounder')
    e = next((e for e in (gf or {}).get('seasonal', []) if 'inlet_pull' in e and 'NE' in e.get('regions', [])), None)
    if e:
        if e['inlet_pull'].get('far_m') != 18000:
            log.append(f'inshore gulf_flounder NE inlet_pull.far_m: {e["inlet_pull"].get("far_m")} -> 18000  [usgs_ofr2026_1012]')
            e['inlet_pull']['far_m'] = 18000
        if 'usgs_ofr2026_1012' not in gf['sources']:
            gf['sources'].append('usgs_ofr2026_1012')
    else:
        log.append('SKIPPED inshore gulf_flounder NE inlet_pull far_m (needs PR 32)')
    ns = I.setdefault('new_sources', {})
    srcs = {s['id']: s for s in json.load(open(SRC))}
    for k in ('massie2022', 'usgs_ofr2026_1012'):
        ns.setdefault(k, srcs[k]['url'])


def main():
    hot_raw, ins_raw = open(HOT).read(), open(INS).read()
    hot, ins = json.loads(hot_raw), json.loads(ins_raw)
    S = {s['id']: s for s in hot['species']}
    offshore(S)
    inshore(ins)
    have = {s['id'] for s in hot['sources']}
    new = json.load(open(SRC))
    for s in new:
        if s['id'] not in have:
            hot['sources'].append(s)
            log.append(f'source added: {s["id"]}')
    for s in hot['sources']:
        if s['id'] == 'rooker2016_sailfish' and not s['citation'].startswith('Lam CH'):
            log.append('source rooker2016_sailfish: citation corrected to Lam et al. 2016')
            s['citation'] = 'Lam CH, Galuardi B, Mendillo A, Chandler E, Lutcavage ME. 2016. Sailfish migrations connect productive coastal areas in the West Atlantic Ocean. Scientific Reports 6:38163 (UMass Dartmouth). Key kept as rooker2016_sailfish for compatibility.'
    hot['university_round'] = {
        'date': '2026-12-19',
        'what': 'Cited changes from university and agency research (NOAA SERFS, FWC-FWRI, SC DNR, FIU, NSU, UGA). Applied by tools/university_2026_12/apply.py.',
        'sources_added': [s['id'] for s in new],
    }
    print('\n'.join(log) if log else 'Nothing to change (already applied).')
    if not CHECK:
        with open(HOT, 'w') as fh:
            json.dump(hot, fh, indent=1, ensure_ascii='\\u' in hot_raw)  # keep the file's existing escaping
            fh.write('\n')
        with open(INS, 'w') as fh:
            json.dump(ins, fh, indent=1, ensure_ascii='\\u' in ins_raw)
            fh.write('\n')


if __name__ == '__main__':
    main()

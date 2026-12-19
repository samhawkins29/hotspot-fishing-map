#!/usr/bin/env python3
"""Northeast Florida (Jacksonville) winter tune-up for sheepshead, southern and Gulf flounder and
spotted seatrout, 2026-12-19. Edits data/hotspot-rules.json and data/inshore-rules.json in place.

Evidence: project files hotspots/jax-inshore-2026-12-19/ (sheepshead_ne.md, flounder_ne.md,
seatrout_ne.md, backcheck.md). Refuses to run twice (checks a marker in the rules files).

usage: python3 -I tools/jax_inshore_2026_12/apply.py [REPO_DIR]
"""
import json
import os
import sys

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HR = os.path.join(REPO, 'data/hotspot-rules.json')
IR = os.path.join(REPO, 'data/inshore-rules.json')
MARK = 'jax_inshore_2026_12'

hr = json.load(open(HR))
ir = json.load(open(IR))
if MARK in json.dumps(hr.get('tuneups', [])) or MARK in json.dumps(ir.get('scoring_notes', {})):
    sys.exit('already applied')
sp = {s['id']: s for s in hr['species']}
NE = ['NE']

# ---------------------------------------------------------------------------
# sources
# ---------------------------------------------------------------------------
NEW_SOURCES = [
    ('scdnr_sheepshead', 'SC DNR species page: Sheepshead', 'https://dnr.sc.gov/marine/species/sheepshead.html', 'agency'),
    ('gadnr_sheepshead_fmp2017', 'Georgia DNR Coastal Resources Division. Sheepshead Fishery Management Plan, June 2017', 'https://gastateparks.org/sites/default/files/crd/RecFish/State_FMPs/Sheepshead%20FMP%202017.pdf', 'agency'),
    ('gadnr_winter2024', 'Georgia DNR CRD Coastlines. Ask a CRD Pro: Tips for Winter Fishing, Dec 2024', 'https://gadnrle.org/Coastlines/December2024/WinterFishing', 'agency'),
    ('ncsg_sheepshead_spawn', 'NC Sea Grant Hook, Line & Science: Where do sheepshead spawn along the North Carolina coast (Morley et al. 2026)', 'https://ncseagrant.ncsu.edu/hooklinescience/where-do-sheepshead-spawn-along-the-north-carolina-coast/', 'academic_other'),
    ('fwc_duval_reefs', 'FWC Nassau/Duval boating and angling guide, artificial reefs list', 'https://gis.myfwc.com/boating_guides/duval/pages/art_reefs.html', 'agency'),
    ('fs_sheepshead_elcheapo', 'Florida Sportsman. Sheepshead Fishing El Cheapo Style (Mayport, NE Florida)', 'https://www.floridasportsman.com/editorial/northeast-sheepshead-fishing-jacksonville_el_cheapo/397123', 'magazine'),
    ('fs_big_sheepshead', 'Florida Sportsman. Catch More Big Sheepshead (F. Sargeant)', 'https://www.floridasportsman.com/editorial/catch-more-big-sheepshead/515302', 'magazine'),
    ('fishjax_2024', 'Fish Jax Charters, Jacksonville fishing reports, Feb 2024', 'https://www.fishjaxcharters.com/post/jacksonville-fishing-report-2-28-24', 'charter_report'),
    ('gon_sheepshead_reefs', 'Georgia Outdoor News. Sheepshead On Nearshore Reefs (R. Brooks)', 'https://gon.com/fishing/sheepshead-on-nearshore-reefs', 'magazine'),
    ('ncdmf_flounder_tags2024', 'White, Loeffler, Markwith, Collins, Scharf. Migration and spawning habitats of southern flounder in the South Atlantic (satellite tags 2020-22), NCDMF Southern Flounder Symposium 2024', 'https://www.deq.nc.gov/marine-fisheries/fisheries-management/southern-flounder/flounder-symposium-assessing-migration-and-spawning-habitats-southern-flounder-south-atlantic-using/open', 'agency'),
    ('ncsg_flounder_winter', 'NC Sea Grant Hook, Line & Science: Where do southern flounder go in the winter? Dec 2021', 'https://ncseagrant.ncsu.edu/hooklinescience/where-do-southern-flounder-go-in-the-winter/', 'academic_other'),
    ('scdnr_flounder', 'SC DNR species page: Southern flounder', 'https://www.dnr.sc.gov/marine/species/southernflounder.html', 'agency'),
    ('gilbert1986', 'Gilbert CR 1986. Species profiles: southern, gulf and summer flounders. USFWS Biol Rep 82(11.54)', 'https://apps.dtic.mil/sti/pdfs/ADA181588.pdf', 'agency'),
    ('steffen2023', 'Steffen et al. 2023. Southern flounder egress telemetry, Galveston Bay. Estuarine, Coastal and Shelf Science', 'https://www.tamug.edu/grihms/pdf/Steffen%20et%20al.%202023%20ECSS.pdf', 'peer_reviewed'),
    ('fwc_gulf_flounder', 'FWC species profile: Gulf flounder', 'https://myfwc.com/wildlifehabitats/profiles/saltwater/flounder/gulf-flounder', 'agency'),
    ('gadnr_flounder2024', 'Georgia DNR CRD Coastlines. Ask a Biologist: Finding Flounder, Apr 2024', 'https://gadnrle.org/Coastlines/April2024/Flounder', 'agency'),
    ('fs_flounder_jax', 'Florida Sportsman. Best flounder fishing in Jacksonville', 'https://www.floridasportsman.com/editorial/best-flounder-fishing-in-jacksonville-florida/472537', 'magazine'),
    ('fs_flounder_5tactics', 'Florida Sportsman. 5 Proven Ways to Catch Flounder in Florida (T. Lacoss), May 2025', 'https://www.floridasportsman.com/editorial/flounder-fishing-five-tactics/524030', 'magazine'),
    ('cam_staug_dec2018', 'Coastal Angler Magazine NE Florida. St. Augustine inshore December report, 2018', 'https://coastalanglermag.com/?p=140251', 'charter_report'),
    ('asmfc_trout_habitat2025', 'ASMFC 2025. Atlantic Sciaenid Habitat: Spotted Seatrout', 'https://asmfc.org/wp-content/uploads/2025/02/AtlanticSciaenidHabitat_SpottedSeatrout.pdf', 'agency'),
    ('ellis2017_winterkill', 'Ellis, Buckel, Hightower 2017. Winter severity and spotted seatrout winterkill. MEPS 564:145-161', 'https://int-res.com/abstracts/meps/v564/p145-161', 'peer_reviewed'),
    ('fwc_simm1', 'FWC-FWRI Seagrass Integrated Mapping and Monitoring (SIMM) Report 1 (NE Florida not mapped; no seagrass reported north of the northern Indian River Lagoon)', 'https://archive.myfwc.com/Archive/Research/Habitat/Seagrass/simm/simm-report-1.pdf', 'agency'),
    ('fldep_ne_seacar', 'FL DEP Northeast SEACAR synopsis (NE aquatic preserves: salt marsh, oyster, mud flats; seagrass metrics only for the Indian River Lagoon)', 'https://floridadep.gov/sites/default/files/Northeast-SEACAR-synopsis.pdf', 'agency'),
    ('swsm_ne_trout', 'Salt Water Sportsman. Northeast Florida Seatrout Fishing Tactics (B. McNally)', 'https://www.saltwatersportsman.com/?p=52820', 'magazine'),
    ('fs_winter_trout_bump', 'Florida Sportsman. Wintertime Trout Fishing (NE guide Capt. Roger Bump)', 'https://floridasportsman.com/editorial/wintertime-trout-fishing/398520', 'magazine'),
    ('fs_florida_creeks', 'Florida Sportsman. Fishing Florida Creeks', 'https://www.floridasportsman.com/editorial/fishing-florida-creeks/398653', 'magazine'),
]
have = {s['id'] for s in hr['sources']}
for sid, cit, url, typ in NEW_SOURCES:
    if sid not in have:
        hr['sources'].append({'id': sid, 'citation': cit, 'url': url, 'type': typ, 'added': '2026-12-19 jax_inshore'})


def add_sources(s, ids):
    for i in ids:
        if i not in s['sources']:
            s['sources'].append(i)


# ---------------------------------------------------------------------------
# hotspot-rules.json (season, nearshore depth, techniques shown on both cards)
# ---------------------------------------------------------------------------
# --- sheepshead ---
s = sp['sheepshead']
s['season']['NE'][10] = 0.7   # Nov: arriving on the jetties as water cools
s['season']['NE'][11] = 0.9   # Dec: Jax jetty and bridge bite is under way (guides, FS NE)
s['depth_ft_by_region'] = {**s.get('depth_ft_by_region', {}), 'NE': {'min': 0, 'opt_min': 2, 'opt_max': 30, 'max': 90}}
s['seasonal_depth'] = (s.get('seasonal_depth') or []) + [{
    'months': [2, 3], 'regions': NE, 'opt_min': 15, 'opt_max': 55,
    'note': 'NE Florida: pre-spawn and spawning fish use the jetty tips and nearshore reefs and wrecks in roughly 15-55 ft; SC DNR puts the fall offshore move in water under ~90 ft; a Georgia angler-writer (GON) finds reefs at 50 ft or less best.'}]
s['spawning'] = {'months': [2, 3, 4], 'where': 'Atlantic: nearshore reefs, wrecks, live bottom and jetties in late winter-spring (GA Jan-May, peak April; SC DNR). NE Florida not studied directly; neighbors point to Feb-Apr, peak about March. FWC profile says "inshore waters" Mar-Apr. Gulf peak about March (Render & Wilson 1992).', 'protected_sites_note': 'None.'}
s['why']['season'] = 'Gathers on jetties, bridge pilings, channel markers and nearshore reefs in winter and spawns about February to April, then spreads back into the bays and creeks.'
s['techniques'] = [
    {'months': [11, 12, 1, 2, 3, 4], 'regions': NE, 'confidence': 'medium',
     'text': 'Northeast Florida: the Mayport and Fernandina jetties, bridge pilings and channel markers. Fiddler crabs (or shrimp, sand fleas) on a short 10-18 in leader and a strong 1/0 hook, with just enough sliding sinker to hold, dropped straight down within inches of the rocks or pilings. Scrape barnacles to chum, keep the line tight and set the hook on any tap or extra weight. Moving water usually beats dead slack.'},
    {'months': [2, 3], 'regions': NE, 'confidence': 'low',
     'text': 'On calm days some anglers fish the nearshore reefs and wrecks inside about 60 ft: anchor up-current so the boat swings over the structure and use a 2-6 oz sinker with fiddlers or shrimp.'},
] + s['techniques']
s['caveats'] = 'Season comes from FWC and SC/GA agency work; no NE Florida spawning study exists. Temperatures are a rough guide (one NC study: spawning at 62-70°F bottom water). Naval Station Mayport and the Coast Guard Station Mayport waterfront are federal restricted areas (33 CFR 334.500 and 334.505): no entering, anchoring or fishing there.'
add_sources(s, ['scdnr_sheepshead', 'gadnr_sheepshead_fmp2017', 'gadnr_winter2024', 'ncsg_sheepshead_spawn', 'fwc_duval_guide', 'fs_sheepshead_elcheapo', 'fs_big_sheepshead', 'fishjax_2024', 'gon_sheepshead_reefs', 'fwc_duval_reefs'])

# --- southern flounder ---
s = sp['southern_flounder']
#            J    F    M    A    M    J    J    A    S    O    N    D
s['season']['NE'] = [0.6, 0.6, 0.6, 0.8, 0.7, 0.7, 0.7, 0.7, 0.7, 1.0, 1.0, 0.7]
s['seasonal_depth'] = [{
    'months': [1, 2], 'regions': NE, 'opt_min': 50, 'opt_max': 120,
    'note': 'NE Florida/South Atlantic: 2020-22 satellite tags (NCDMF, SC DNR, GA DNR) put spawning fish on the mid-shelf at about 50-100 ft, moving straight offshore, not south.'}] + (s.get('seasonal_depth') or [])
s['spawning']['where'] += ' South Atlantic tags (2020-22): offshore Nov-Jan, mid-shelf 15-30 m (50-100 ft), no long southward run.'
s['why']['season'] = 'In the bays spring through fall; runs out through the inlets in fall and early winter (Atlantic: mostly October to December, later farther south) to spawn offshore, and comes back in March-April.'
s['techniques'] = [
    {'months': [10, 11, 12], 'regions': NE, 'confidence': 'medium',
     'text': 'Northeast Florida fall run: the Mayport and Fernandina jetties, the Little Jetties, Sisters Creek and Fort George docks, and Nassau Sound as fish head for the ocean. Mud minnows or finger mullet on a Carolina rig with a short fluorocarbon leader, or a 1/4-3/8 oz jig head (heavier in hard current) with a 3-5 in white or chartreuse soft plastic. Work it slowly where the rocks or pilings meet sand, pause often, and give a bite a few seconds before setting the hook. The end of the falling tide into the first of the incoming is a favorite.'},
    {'months': [1, 2], 'regions': NE, 'confidence': 'low',
     'text': 'Most adults are offshore spawning in about 50-100 ft now. A few stay in deep creek holes, channel edges and along the jetties: fish mud minnows or a jig very slowly on the low tide. Little is published about catching them on the Jacksonville reefs in winter.'},
    {'months': [3, 4, 5], 'regions': NE, 'confidence': 'low',
     'text': 'Flounder come back in through the inlets in March and April. Try the ocean side of the jetties and creek mouths near the inlets with mud minnows or a slow-dragged jig.'},
] + s['techniques']
s['caveats'] = 'Atlantic run timing comes from NC/SC/GA tagging; no NE Florida tagging study was found. Temperatures are a rough guide.'
add_sources(s, ['ncdmf_flounder_tags2024', 'ncsg_flounder_winter', 'scdnr_flounder', 'gilbert1986', 'steffen2023', 'gadnr_flounder2024', 'gadnr_winter2024', 'fs_flounder_jax', 'fs_flounder_5tactics', 'cam_staug_dec2018', 'fwc_duval_reefs'])

# --- Gulf flounder ---
s = sp['gulf_flounder']
s['season']['NE'] = [0.5] * 12
s['seasonal_depth'] = [{
    'months': [11, 12, 1, 2], 'regions': NE, 'opt_min': 60, 'opt_max': 130,
    'note': 'Spawns offshore mid-fall to mid-winter; ripe fish at 20-40 m (Gilbert 1986, eastern Gulf).'}] + (s.get('seasonal_depth') or [])
s['why']['season'] = 'Found year-round in salty water: inlets, passes, beaches, nearshore reefs and high-salinity bays; rarely in brackish rivers. Spawns offshore in late fall and winter.'
s['techniques'] = [
    {'regions': NE, 'confidence': 'low',
     'text': 'Northeast Florida: same rigs as southern flounder, but look in salty, clearer water: jetty tips, inlet mouths, the beach just outside the inlets and nearshore reefs. They rarely go up the rivers.'},
] + s['techniques']
add_sources(s, ['fwc_gulf_flounder', 'gilbert1986'])

# --- spotted seatrout ---
s = sp['spotted_seatrout']
s['techniques'] = [
    {'months': [12, 1, 2], 'regions': NE, 'confidence': 'medium',
     'text': 'Northeast Florida winter: deep creek bends and creek mouths off the St Johns and ICW (Clapboard, Sisters, Mill Cove area), ICW drop-offs and docks in about 4-12 ft. Fish slowly: a jig and soft plastic bounced on the bottom, live shrimp (often under a float), or a suspending twitchbait worked twitch-twitch-long pause. On cold low tides they slide into the deeper creek-mouth holes.'},
    {'months': [3, 4, 5], 'regions': NE, 'confidence': 'medium',
     'text': 'Northeast Florida spring: big trout move onto spartina edges, oyster bars and creek mouths in 2-5 ft. Live shrimp under a popping cork or a jig along marsh points; topwater on calm mornings.'},
    {'months': [6, 7, 8, 9], 'regions': NE, 'confidence': 'low',
     'text': 'Northeast Florida summer: dawn and dusk around docks, bridges and ICW drop-offs 8-15 ft, and lighted docks at night. Live shrimp or topwater at first light.'},
    {'months': [10, 11], 'regions': NE, 'confidence': 'medium',
     'text': 'Northeast Florida fall: shrimp and mullet runs. Fish creek mouths, marsh points and oyster bars on the falling tide with live shrimp under a cork or a jig.'},
] + s['techniques']
s['structure']['notes'] = 'Inshore habitat comes from the inshore grid (data/inshore-rules.json). Northeast Florida has almost no seagrass (FWC SIMM, FL DEP), so trout there use spartina edges, oyster bars, creek mouths, docks and drop-offs.'
s['caveats'] = 'Cold-stun limits come from Carolina studies and may differ in Florida. Northeast Florida has almost no seagrass, so marsh, oyster and creek habitat drive the map there. The best-temperature range is a rough guide.'
add_sources(s, ['asmfc_trout_habitat2025', 'ellis2017_winterkill', 'fwc_simm1', 'fldep_ne_seacar', 'swsm_ne_trout', 'fs_winter_trout_bump', 'fs_florida_creeks'])

hr.setdefault('tuneups', []).append({
    'id': MARK,
    'date': '2026-12-19',
    'summary': 'NE Florida winter tune-up: sheepshead (jetties, nearshore reef depth Feb-Mar, Dec season), southern flounder (Atlantic run timing, Jan-Feb 50-120 ft), Gulf flounder (NE visible near inlets), spotted seatrout (NE marsh/oyster habitat, local techniques).',
    'evidence': 'project files hotspots/jax-inshore-2026-12-19/',
})

# ---------------------------------------------------------------------------
# inshore-rules.json (where in the estuary)
# ---------------------------------------------------------------------------
R = ir['species']

# --- sheepshead: winter on the jetties and inlet structure ---
r = R['sheepshead']
r['seasonal'].append({
    'months': [12, 1, 2, 3], 'regions': NE,
    'affinity_override': {'hard_structure': 1.0, 'bridges': 0.9, 'inlet': 0.8, 'docks': 0.7, 'oyster': 0.6, 'channel_edge': 0.6, 'marsh_edge': 0.25, 'seagrass': 0.1},
    'depth_ft_override': {'min': 2, 'opt_min': 6, 'opt_max': 30, 'max': 50},
    'inlet_pull': {'near_m': 4000, 'far_m': 12700, 'floor': 0.65,
                   'why': 'farther from the inlet than most winter sheepshead, which crowd toward the jetties and inlet to spawn'},
    'replace_why': True,
    'why': 'In Northeast Florida sheepshead pile onto the Mayport and Fernandina jetties, bridge pilings, channel markers and rock piles near the inlets from December, then many move out to the jetty tips and nearshore reefs to spawn about February to April (peak around March).',
})
r['sst_f_by_region'] = {'NE': {'min': 46, 'opt_min': 55, 'opt_max': 78.8, 'max': 89.6,
                              'note': 'Jax jetty fish are reported biting in 56-60°F January water; the bite slows in the low 50s (Florida Sportsman, one source).'}}
r['why_by_region'] = {'NE': {
    'hard_structure': 'The Mayport and Fernandina jetties and other rock piles are the top winter sheepshead spots in Northeast Florida.',
    'bridges': 'Barnacle-covered bridge pilings (Nassau Sound, Fort George, the ICW and the lower St Johns) hold sheepshead, best in winter.',
    'inlet': 'Winter sheepshead crowd toward the inlets before moving out to the nearshore reefs to spawn.',
}}
r['sources'] = r['sources'] + ['scdnr_sheepshead', 'gadnr_sheepshead_fmp2017', 'fs_sheepshead_elcheapo', 'fishjax_2024']

# --- southern flounder: Atlantic run timing ---
r = R['southern_flounder']
#                          J    F    M    A    M    J    J    A    S    O    N    D
r['season_by_region'] = {'NE': [0.5, 0.5, 0.6, 0.8, 0.7, 0.7, 0.7, 0.7, 0.7, 1.0, 1.0, 0.7]}
r['seasonal'] += [
    {'months': [11, 12], 'regions': NE,
     'affinity_override': {'inlet': 1.0, 'hard_structure': 0.9, 'bridges': 0.8, 'channel_edge': 0.9, 'docks': 0.6, 'marsh_edge': 0.5, 'oyster': 0.5, 'seagrass': 0.2},
     'depth_ft_override': {'min': 1, 'opt_min': 4, 'opt_max': 25, 'max': 45},
     'inlet_pull': {'near_m': 3000, 'far_m': 12700, 'floor': 0.6,
                    'why': 'well up the river while most flounder are heading out through the inlets'},
     'replace_why': True,
     'why': 'In Northeast Florida flounder leave the creeks with the first strong cold fronts and stage at the jetties, inlets and lower-river docks on the way offshore to spawn (mostly November to mid-December).'},
    {'months': [1, 2], 'regions': NE,
     'affinity_override': {'channel_edge': 1.0, 'hard_structure': 0.8, 'inlet': 0.7, 'docks': 0.6, 'bridges': 0.6, 'marsh_edge': 0.4, 'oyster': 0.4, 'seagrass': 0.2},
     'depth_ft_override': {'min': 2, 'opt_min': 6, 'opt_max': 25, 'max': 45},
     'replace_why': True,
     'why': 'Most adult flounder are offshore spawning now. The few that stay inshore hold in deep creek holes, channel edges and along the jetties.'},
    {'months': [3, 4], 'regions': NE,
     'affinity_override': {'inlet': 1.0, 'hard_structure': 0.9, 'channel_edge': 0.8, 'marsh_edge': 0.7, 'docks': 0.6, 'oyster': 0.6, 'seagrass': 0.2},
     'inlet_pull': {'near_m': 4000, 'far_m': 12700, 'floor': 0.7,
                    'why': 'far from the inlets this early; returning flounder show up near the inlets first'},
     'why': 'Flounder come back in through the inlets in March and April; the ocean side of the jetties and creek mouths near the inlets fill first.'},
]
r['why_by_region'] = {'NE': {
    'hard_structure': 'Flounder lie on the sand right where jetty rocks or pilings end, waiting for bait to wash past.',
    'inlet': 'Flounder funnel out through the inlets to spawn offshore in late fall and come back in during March and April.',
}}
r['sources'] = r['sources'] + ['ncdmf_flounder_tags2024', 'ncsg_flounder_winter', 'steffen2023', 'gadnr_winter2024', 'fs_flounder_jax', 'cam_staug_dec2018']

# --- Gulf flounder: salty water only ---
r = R['gulf_flounder']
r['seasonal'].append({
    'months': list(range(1, 13)), 'regions': NE,
    'affinity_override': {'marsh_edge': 0.2, 'oyster': 0.3, 'docks': 0.4, 'seagrass': 0.2},
    'inlet_pull': {'near_m': 2500, 'far_m': 10000, 'floor': 0.5,
                   'why': 'too far up the river for Gulf flounder, which stay in salty water near the inlets'},
    'why': 'Gulf flounder need salty water (above about 20 ppt), so in Northeast Florida they stay near the inlets, jetties and beaches, not up the rivers.',
})
r['sources'] = r['sources'] + ['gilbert1986', 'fwc_gulf_flounder']

# --- spotted seatrout: no seagrass in NE Florida ---
r = R['spotted_seatrout']
r['seasonal'] += [
    {'months': list(range(1, 13)), 'regions': NE,
     'affinity_override': {'seagrass': 0.2, 'oyster': 0.9, 'marsh_edge': 0.9, 'channel_edge': 0.8, 'docks': 0.5, 'bridges': 0.4},
     'replace_why': True,
     'why': 'Northeast Florida has almost no seagrass, so trout here live along spartina marsh edges, oyster bars, creek mouths, docks and drop-offs.'},
    {'months': [12, 1, 2], 'regions': NE,
     'affinity_override': {'channel_edge': 1.0, 'marsh_edge': 0.7, 'oyster': 0.7, 'docks': 0.5, 'bridges': 0.4, 'hard_structure': 0.4, 'inlet': 0.2},
     'depth_ft_override': {'min': 2, 'opt_min': 4, 'opt_max': 12, 'max': 20},
     'replace_why': True,
     'why': 'Northeast Florida has almost no seagrass, so winter trout here hold in deep creek bends, creek mouths off the St Johns and the ICW, and drop-offs by docks in about 4-12 ft, sliding into the deeper holes on cold low tides.'},
    {'months': [3, 4, 5], 'regions': NE,
     'affinity_override': {'marsh_edge': 1.0, 'oyster': 0.9, 'channel_edge': 0.7, 'docks': 0.5, 'inlet': 0.4},
     'depth_ft_override': {'min': 0, 'opt_min': 2, 'opt_max': 5, 'max': 12},
     'why': 'Spring is big-trout time in Northeast Florida: they move up onto spartina edges, oyster bars and creek mouths in 2-5 ft.'},
    {'months': [6, 7, 8, 9], 'regions': NE,
     'affinity_override': {'docks': 0.9, 'channel_edge': 0.9, 'bridges': 0.8, 'marsh_edge': 0.6, 'oyster': 0.6, 'inlet': 0.6, 'hard_structure': 0.6},
     'depth_ft_override': {'min': 1, 'opt_min': 4, 'opt_max': 15, 'max': 25},
     'why': 'Summer trout spawn near the inlets and sounds and hold deeper around docks, bridges and drop-offs; best at dawn, dusk and under dock lights at night.'},
    {'months': [10, 11], 'regions': NE,
     'affinity_override': {'marsh_edge': 1.0, 'oyster': 0.9, 'channel_edge': 0.8, 'docks': 0.6, 'inlet': 0.4},
     'depth_ft_override': {'min': 0, 'opt_min': 2, 'opt_max': 6, 'max': 15},
     'why': 'Fall shrimp and mullet runs pull trout to creek mouths, marsh points and oyster bars, best on a falling tide.'},
]
r['sst_f_by_region'] = {'NE': {'min': 45, 'opt_min': 55, 'opt_max': 82.4, 'max': 91.4,
                              'note': 'Winter trout on their deep creek holes keep feeding in mid-50s water; below 50°F they go deep and slow, below about 45°F cold-stun risk (ASMFC 2025, Ellis et al. 2017, SC DNR).'}}
r['why_by_region'] = {'NE': {
    'oyster': 'Oyster bars along the marsh are prime trout cover in Northeast Florida, where there is almost no seagrass.',
    'marsh_edge': 'Spartina edges and creek mouths funnel shrimp and mullet to trout, best on a falling tide.',
    'channel_edge': 'Creek bends and drop-offs give trout deeper, steadier water to drop back into on cold days.',
    'docks': 'Docks along the creeks and ICW hold trout year round, and lighted docks draw them at night in summer.',
}}
r['sources'] = r['sources'] + ['fwc_simm1', 'fldep_ne_seacar', 'asmfc_trout_habitat2025', 'swsm_ne_trout', 'fs_winter_trout_bump']

# federal restricted areas at Mayport (no entering, anchoring or fishing): never shown as hot spots
ir['restricted_areas'] = json.load(open(os.path.join(REPO, 'tools/inshore_patches/ne_restricted.geojson')))['features']

new = ir.setdefault('new_sources', {})
for sid, cit, url, typ in NEW_SOURCES:
    new.setdefault(sid, url)
ir['scoring_notes'][MARK] = ('2026-12-19 NE Florida tune-up. New keys: species season_by_region (inshore-only season, '
                             'overrides hotspot-rules season), why_by_region (card text per feature), seasonal inlet_pull '
                             '{near_m, far_m, floor, why} (habitat x 1 within near_m of an inlet, fading to floor at far_m), '
                             'seasonal replace_why (drop the statewide wording for that month), species sst_f_by_region '
                             '{min, opt_min, opt_max, max} in °F (inshore temperature band for that region).')
ir['generated'] = '2026-12-19'

with open(HR, 'w') as f:
    json.dump(hr, f, indent=1, ensure_ascii=False)
    f.write('\n')
with open(IR, 'w') as f:
    json.dump(ir, f, indent=1)
print('applied')

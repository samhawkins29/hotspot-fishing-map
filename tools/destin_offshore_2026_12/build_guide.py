"""Writes data/guides/destin-offshore.json and its line in the guide list.
Safe to run again. python3 -I tools/destin_offshore_2026_12/build_guide.py"""
import json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../')
def save(p, o):
    with open(ROOT + p, 'w', encoding='utf-8') as f:
        json.dump(o, f, ensure_ascii=False, indent=1); f.write('\n')
def rep(state, slug, date):
    return {'title': f'Great Days Outdoors, {date}', 'url': f'https://greatdaysoutdoors.com/{state}-fishing-report-{slug}/', 'type': 'magazine'}
FL, AL = 'northwest-florida', 'alabama-saltwater'
CFR = 'https://www.law.cornell.edu/cfr/text/33/147.'
S = {
    'nw_jan9': rep(FL, 'for-january-9-15-2026', 'January 9, 2026'),
    'nw_jan16': rep(FL, 'for-january-16-22-2026', 'January 16, 2026'), 'nw_jan23': rep(FL, 'for-january-23-29-2026', 'January 23, 2026'),
    'nw_mar20': rep(FL, 'for-march-20-26-2026', 'March 20, 2026'), 'nw_sep18': rep(FL, 'for-september-18-24-2026', 'September 18, 2026'),
    'nw_oct9': rep(FL, 'for-october-9-15-2026', 'October 9, 2026'), 'nw_oct30': rep(FL, 'for-october-30-november-5-2026', 'October 30, 2026'),
    'nw_nov13': rep(FL, 'for-november-13-19-2026', 'November 13, 2026'), 'nw_nov27': rep(FL, 'for-november-27-december-3-2026', 'November 27, 2026'),
    'al_nov13': rep(AL, 'for-november-13-19-2026', 'Alabama, November 13, 2026'), 'al_nov20': rep(AL, 'for-november-20-26-2026', 'Alabama, November 20, 2026'),
    'al_dec11': rep(AL, 'for-december-11-17-2026', 'Alabama, December 11, 2026'),
    'gdo_wahoo': {'title': 'Great Days Outdoors: Wahoo tips (Capt. Adam Peeples)', 'url': 'https://greatdaysoutdoors.com/wahoo-fishing-tips-and-tricks/', 'type': 'magazine'},
    'gdo_slow': {'title': 'Great Days Outdoors: Slow trolling wahoo (Chris Vecsey)', 'url': 'https://greatdaysoutdoors.com/northwest-florida-fishing-report-special-slow-trolling-wahoo-for-any-boat/', 'type': 'magazine'},
    'fs_nw': {'title': 'Florida Sportsman: Northwest fishing forecast (Capt. Kevin Lanier)', 'url': 'https://www.floridasportsman.com/editorial/northwest-weekend-fishing-4cast/402039', 'type': 'magazine'},
    'sf_wahoo_la': {'title': "Sport Fishing: Louisiana's wahoo wonderland (Capt. Damon McKnight, Venice)", 'url': 'https://www.sportfishingmag.com/venice-louisiana-fishing-wahoo/', 'type': 'magazine'},
    'las_cold': {'title': 'Louisiana Sportsman: Cold water, tuna and wahoo (January 2026)', 'url': 'https://www.louisianasportsman.com/fishing/offshore-fishing/cold-water-means-hot-action-for-tuna-and-wahoo-out-of-venice/', 'type': 'magazine'},
    'sws_live': {'title': "Salt Water Sportsman: Live-line a 'hoo", 'url': 'https://www.saltwatersportsman.com/techniques/live-line-hoo/', 'type': 'magazine'},
    'sws_rig_tuna': {'title': 'Salt Water Sportsman: Oil rig tuna fishing (Venice, 2011)', 'url': 'https://www.saltwatersportsman.com/?p=54521', 'type': 'magazine'},
    'sf_dos': {'title': "Sport Fishing: Seven dos and don'ts for Gulf rigs (2026)", 'url': 'https://www.sportfishingmag.com/?p=62089', 'type': 'magazine'},
    'stanley': {'title': 'Stanley and Wilson 2000: Fish at Gulf oil platforms', 'url': 'https://espis.boem.gov/final%20reports/3156.pdf', 'type': 'academic'},
    'logbook': {'title': 'NOAA longline logbooks 1992-2005', 'url': 'https://obis.org/dataset/0ca901d4-bdc3-4136-8a66-6028f4c3ba40', 'type': 'agency'},
    'mrip': {'title': 'NOAA angler survey 2015-2025', 'url': 'https://www.fisheries.noaa.gov/recreational-fishing-data/recreational-fishing-data-downloads', 'type': 'agency'},
    'enc': {'title': "NOAA chart (rig and buoy positions; miles measured by us)", 'url': 'https://nauticalcharts.noaa.gov/', 'type': 'agency'},
    'cfr_pet': {'title': '33 CFR 147.853 Petronius', 'url': CFR + '853', 'type': 'agency'}, 'cfr_mar': {'title': '33 CFR 147.827 Marlin', 'url': CFR + '827', 'type': 'agency'},
    'cfr_ram': {'title': '33 CFR 147.811 Ram Powell', 'url': CFR + '811', 'type': 'agency'}, 'cfr_horn': {'title': '33 CFR 147.875 Horn Mountain', 'url': CFR + '875', 'type': 'agency'},
    'hms': {'title': 'NOAA Fisheries: HMS permit questions', 'url': 'https://www.fisheries.noaa.gov/atlantic-highly-migratory-species/frequently-asked-questions-atlantic-highly-migratory-species', 'type': 'agency'},
}
G = {'id': 'destin-offshore', 'title': 'Destin offshore: wahoo, tuna and the oil rigs', 'icon': '🛢️',
     'summary': 'How captains catch wahoo, blackfin and yellowfin off Destin, what lives around the oil rigs and how deep, and how to fish a rig safely. Late December and January first.',
     'updated': '2026-12-29', 'basis': 'Facts from the sources listed, in our own words. Where a captain fishes out of another port, the line says so.', 'sources': S, 'sections': [
    {'id': 'now', 'title': 'Late December and January: your real odds', 'short': 'Winter', 'blocks': [
        {'verdict': {'title': 'Bottom line', 'text': 'Troll a mixed spread along the edge in 200 to 450 ft, near structure and a temperature break. 6 to 8 knots works for wahoo, and some captains go much faster. Wahoo is a chance, not a sure thing. Blackfin are hit and miss. Yellowfin are most reliable past 2,000 ft, a long run, though one December 2026 school was in about 1,200 to 1,300 ft.'}, 'src': ['gdo_wahoo', 'gdo_slow', 'nw_jan16', 'nw_jan23', 'nw_jan9', 'al_dec11', 'logbook']},
        {'list': [
            '**Wahoo:** Capt. Tyler Massey calls winter wahoo at the fish buoys a chance, not a guarantee, best if you are first there.',
            '**Blackfin:** hit and miss after the late fall run. A Pensacola guide expects them to pick up closer to March.',
            '**Yellowfin:** longline boats had one on about 9 of 10 sets past 2,000 ft in January and February. A set has hundreds of hooks, so your odds are lower.',
            '**No warm water?** A Destin captain changes the plan, for example to swordfish, instead of forcing a troll.'],
         'src': ['nw_jan16', 'nw_jan9', 'logbook', 'nw_jan23']}]},
    {'id': 'wahoo', 'title': 'Wahoo', 'short': 'Wahoo', 'blocks': [
        {'h': 'Where', 'list': [
            'The shelf edge in 200 to 450 ft, the Knuckle and the Nipple. Look for a reef, rig or buoy that gathers bait.',
            'Water of 70 °F or warmer. In February and March, just outside the 70-degree break. Even half a degree of change can hold them.',
            'At a rig, the up-current side (Venice, Louisiana).'],
         'src': ['gdo_wahoo', 'sf_wahoo_la']},
        {'h': 'Captains disagree on speed', 'table': {'head': ['Speed', 'Who', 'What they pull'], 'rows': [
            ['6 to 8 knots', 'Chris Vecsey, northwest Florida', 'Four lines: diving plug, weighted skirted ballyhoo'],
            ['7 to 9 knots', 'Hunter Caballero, Venice, January', 'Nomad plugs or Rapala X-Rap 40s around rigs in 175 to 500 ft'],
            ['7 knots or less', 'Damon McKnight, Venice', 'X-Rap 30s far back. He says high speed has not worked as well in the Gulf'],
            ['About 13 knots', 'Panama City reports, October 2026', 'Chrome jet head. Fish came in 85 and 125 ft'],
            ['12 to 16 knots (14 to 18 mph)', 'Kevin Lanier, Mexico Beach, May', 'Large, heavy baits'],
            ['Up to 18 knots', 'Article with Adam Peeples, Fort Walton Beach', 'High-speed trolling heads']]},
         'tip': 'After blackfin too? The blackfin speeds we found are 4 to 6 knots, so the slow wahoo spreads are the closest match.', 'src': ['al_nov13', 'gdo_wahoo', 'gdo_slow', 'las_cold', 'sf_wahoo_la', 'nw_oct9', 'fs_nw']},
        {'h': 'How', 'list': [
            'Leader: Vecsey uses 175 to 275 lb wire or cable on slow-trolled plugs, and heavy mono on skirted ballyhoo. Peeples wants 400 to 500 lb steel cable and does not trust mono.',
            'At rigs, a Venice captain gets his bites on the up-current side. He passes very close, but he does this for a living. Stay well off: if you stall there, the current puts you on the steel, and the legs spread out under water.',
            'When one hits, keep the boat moving. There may be three or four together. No second bite in 30 minutes? Move.',
            'Marks at 60 to 80 ft near a buoy: cast a 3 to 5 oz spoon up-current, let it sink, and reel as fast as you can.',
            'Live bait: Peeples sometimes bump-trolls live bait such as bullet bonito. At rigs off Texas and Louisiana they do it with hardtails: in gear for about a minute, then out. We found no Destin captain who relies on it.'],
         'src': ['gdo_slow', 'sf_wahoo_la', 'sf_dos', 'nw_mar20', 'gdo_wahoo', 'sws_live']}]},
    {'id': 'blackfin', 'title': 'Blackfin tuna', 'short': 'Blackfin', 'blocks': [
        {'list': [
            '**When:** best August to November in NOAA dock interviews. Close to the beach in November, sometimes into December.',
            '**Time of day:** around sunrise.',
            '**Troll near the beach:** three or four plugs at about 4 to 6 knots, at different depths and distances. X-Rap, Yo-Zuri deep divers or DTX 125 to 140. About 50 lb leader.',
            '**Live bait:** move slowly through the marks with two flat lines at different distances and one deeper bait (Capt. Adam Schroeder, Destin). Keep a popper or swimbait ready.',
            '**At night offshore:** in November 2026 they came to one boat\'s lights and hit topwater lures. Another night they were marked and would not bite.'],
         'src': ['mrip', 'nw_nov13', 'al_nov13', 'nw_oct30']},
        {'p': '**Will they hit at 14 to 17 knots?** We found no source that says so either way.'}]},
    {'id': 'yellowfin', 'title': 'Yellowfin tuna', 'short': 'Yellowfin', 'blocks': [
        {'h': 'What worked in the last two months', 'list': [
            '**December 2026, open water in about 1,200 to 1,300 ft, not at a rig:** 24 fish in about 45 minutes one afternoon, on live bait. That morning several rigs gave marks and no bites. On another trip trolling did it. Capt. King Marchand pulls small dusters with ballyhoo at 4 to 5 knots.',
            '**November 2026, at the rigs, Destin boat:** four of 60 to 100 lb, on a live hardtail, poppers and soft plastics. They were chasing flying fish on top.',
            '**November 2026, at the rigs, Orange Beach boat:** 14 fish, mostly 20 to 30 lb, on small live cigar minnows with live chum and small circle hooks.'],
         'src': ['al_dec11', 'nw_nov27', 'al_nov20']},
        {'h': 'How', 'list': [
            'Find them on the sounder first. At 180 ft or shallower they come up for live chum. At 250 to 300 ft they hardly move.',
            'Start with 80 lb fluorocarbon. Drop to 60 or 40 if they are picky.',
            'The last hour before dark was best on a September trip. Plan for the run home in the dark.',
            'Marchand thinks fish at the popular rigs see too many boats, and that open-water fish are easier.'],
         'src': ['nw_sep18', 'al_dec11']},
        {'tip': 'Fishing for yellowfin needs a federal HMS permit for the boat. To fish for or keep sharks it also needs the shark endorsement.', 'src': ['hms']}]},
    {'id': 'rigs', 'title': 'At the oil rigs: what bites, and how deep', 'short': 'Oil rigs', 'blocks': [
        {'h': 'Drop a line beside a rig: what lives there', 'table': {'head': ['How deep', 'What you may hook'], 'rows': [
            ['Top 130 ft', 'Barracuda, more in the cool months. Blue runners near the surface'],
            ['65 to 200 ft', 'Blackfin tuna'],
            ['130 to 330 ft', 'Almaco jack and greater amberjack. Most jacks are here'],
            ['Below 330 ft', 'Almost nothing'],]},
         'p': 'From one rig in 719 ft off Louisiana, 1994 to 1997: a camera named the fish and sonar counted them. The rigs nearest Destin stand in deeper water, so treat it as a guide. What we read of it did not mention yellowfin, wahoo or sharks.', 'src': ['stanley']},
        {'h': 'A flat line and chum, step by step', 'steps': [
            'Watch the sounder. Fish usually sit up-current. A Venice captain found tuna there from 100 yards to a mile off the rig, about 100 ft down.',
            'Drift well clear of the rig. Our advice: engine running and someone at the helm the whole time.',
            'Cut menhaden or other bait into chunks and keep a thin, steady stream going over.',
            'Hide a circle hook in one chunk. Let it sink at the same speed as the rest, with no pull on the line.',
            'When the line speeds up, put the reel in gear and wind tight.',
            'No bites after 15 to 20 minutes? Try the next rig if it is close.'],
         'src': ['sws_rig_tuna', 'sf_dos']},
        {'h': 'What to expect', 'list': [
            '**With tuna gear near the top:** blackfin, bonito, yellowfin if they are there, barracuda.',
            '**Let it sink past 130 ft:** almaco and amberjack. They run for the legs, so use heavy gear.',
            '**Sharks and jack crevalle** come to chum. Our advice: if they take over, stop chumming and move.'],
         'src': ['stanley', 'sf_dos', 'sws_rig_tuna']},
        {'fwc': 'Check what is open before you drop.'}, {'rules': ['greater_amberjack', 'almaco_jack', 'blackfin_tuna', 'yellowfin_tuna', 'wahoo'], 'region': 'PAN'}]},
    {'id': 'safe', 'title': 'Working a rig safely and legally', 'short': 'Rig safety', 'blocks': [
        {'h': 'How far it is', 'table': {'head': ['Rig', 'From East Pass', 'From Pensacola Pass'], 'rows': [
            ['Petronius', '96 nm', '70 nm'], ['Marlin', '107 nm', '80 nm'], ['Ram Powell', '114 nm', '86 nm'], ['Horn Mountain', '121 nm', '96 nm']]},
         'p': 'One way, in a straight line. Rigs get taken out, so check that it is still there before you run.', 'src': ['enc']},
        {'warn': 'Our advice: this is 190 nm or more round trip from East Pass before you troll a mile. Go only with a proven boat, plenty of fuel in reserve, a settled forecast for the whole run and back, a life raft and an EPIRB or PLB. There is no phone signal. Leave a float plan, and go with a second boat if you can.'},
        {'h': 'The Coast Guard zone', 'p': 'Petronius, Marlin, Ram Powell and Horn Mountain each have a safety zone of 500 meters (about 1,640 ft). The zone rule does not keep out a boat under 100 ft that is not towing. But if the rig or a work boat tells you to stay away, go. One Louisiana crew was told to keep a mile off while divers worked. Listen on VHF 16, and give crew boats the right of way.', 'src': ['cfr_pet', 'cfr_mar', 'cfr_ram', 'cfr_horn', 'sws_rig_tuna', 'sf_dos']},
        {'h': 'Tying up', 'list': [
            'Do not count on a rig hook. A Venice captain has seen them pop loose and fly back at the boat. He holds with a trolling motor instead.',
            'The up-current side is worst: the current pushes you into the steel.',
            'We found no rule that says you may or may not tie to these rigs. Our advice: do not, and stay off the structure.',
            'Our advice: do not tie up to a fish buoy either. They break loose.'],
         'src': ['sf_dos']},
        {'p': 'We found no set distance that captains agree on. Being close to the steel can also upset GPS.', 'src': ['sf_dos']}]},
]}
save('data/guides/destin-offshore.json', G)
idx = json.load(open(ROOT + 'data/guides/index.json', encoding='utf-8'))
idx['guides'] = [x for x in idx['guides'] if x['id'] != G['id']]
at = next(i for i, x in enumerate(idx['guides']) if x['id'] == 'live-bait') + 1
idx['guides'].insert(at, {'id': G['id'], 'title': G['title'], 'icon': G['icon'], 'kind': 'area', 'summary': 'Wahoo, blackfin and yellowfin off Destin, what lives at the oil rigs and how deep, and how to fish a rig safely'})
save('data/guides/index.json', idx)
print('ok', len(S), 'sources')

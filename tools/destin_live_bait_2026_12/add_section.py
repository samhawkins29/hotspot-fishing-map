"""Add "Live bait out of Destin" to the live bait guide. Safe to run again. python3 -I tools/destin_live_bait_2026_12/add_section.py"""
import json, os
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/guides/live-bait.json')
g = json.load(open(P, encoding='utf-8'))
def nwf(d): return 'https://greatdaysoutdoors.com/northwest-florida-fishing-report-' + d + '/'
GDO = {
    'gdo_jan23': ('for-january-23-29-2026', 'January 23, 2026'), 'gdo_may1': ('for-may-1-7-2026', 'May 1, 2026'),
    'gdo_may15': ('for-may-15-21-2026', 'May 15, 2026'), 'gdo_jun5': ('for-june-5-11-2026', 'June 5, 2026'),
    'gdo_jun19': ('for-june-19-25-2026', 'June 19, 2026'), 'gdo_jun26': ('for-june-26-july-2-2026', 'June 26, 2026'),
    'gdo_jul24': ('for-july-24-30-2026', 'July 24, 2026'), 'gdo_aug14': ('for-august-14-20-2026', 'August 14, 2026'),
    'gdo_sep18': ('for-september-18-24-2026', 'September 18, 2026'), 'gdo_oct2': ('for-october-2-8-2026', 'October 2, 2026'),
    'gdo_oct9': ('for-october-9-15-2026', 'October 9, 2026'), 'gdo_nov27': ('for-november-27-december-3-2026', 'November 27, 2026'),
    'gdo_dec11': ('for-december-11-17-2026', 'December 11, 2026'),
}
SRC = {k: {'title': f'Great Days Outdoors, {d}', 'url': nwf(u), 'type': 'magazine'} for k, (u, d) in GDO.items()}
SRC |= {
    'destin_find': {'title': 'Destin fishing guide: finding bait', 'url': 'https://fishingdestinguide.com/BAIT-aaMainFINDING.html', 'type': 'guide'},
    'noaa_scad': {'title': 'NOAA: Species profile of round scad (cigar minnow)', 'url': 'https://repository.library.noaa.gov/view/noaa/5717', 'type': 'agency'},
    'ol_baker': {'title': 'Outdoor Life: The Cigar Aficionado (Paul Baker, Pensacola bait catcher, 2015)', 'url': 'https://www.outdoorlife.com/articles/fishing/2015/04/bait-bosses-cigar-aficionado', 'type': 'magazine'},
    'harborwalk': {'title': 'HarborWalk Marina, Destin', 'url': 'https://emeraldgrande.com/harborwalk-village/harborwalk-marina-destin-fl', 'type': 'guide'},
    'fs_traps': {'title': 'Florida Sportsman: Pinfish trap basics', 'url': 'https://www.floridasportsman.com/editorial/pinfish-trap-basics/401079', 'type': 'magazine'},
    'fs_nwf': {'title': 'Florida Sportsman: Northwest fishing forecast (Capt. Kevin Lanier)', 'url': 'https://www.floridasportsman.com/editorial/northwest-weekend-fishing-4cast/402039', 'type': 'magazine'},
    'fs_cobia_dst': {'title': 'Florida Sportsman: The jig and switch for cobia', 'url': 'https://www.floridasportsman.com/editorial/the-jig-and-switch-for-cobia/400296', 'type': 'magazine'},
    'coast_pilot5': {'title': "NOAA Coast Pilot 5 (East Pass)", 'url': 'https://nauticalcharts.noaa.gov/publications/coast-pilot/files/cp5/CPB5_C06_WEB.pdf', 'type': 'agency'},
}

def fish(i, label, live, src, other=None):
    b = [{'h': 'Live bait', 'list': live}]
    if other: b.append({'h': 'Other ways, and when they are better', 'list': other})
    b[-1]['src'] = src
    return {'id': i, 'label': label, 'blocks': b}
SEC = {'id': 'destin', 'title': 'Live bait out of Destin', 'short': 'Destin', 'blocks': [
    {'h': 'What bait, month by month', 'table': {'head': ['When', 'In the bay and harbor', 'Outside East Pass'], 'rows': [
        ['Jan to Mar', 'Pinfish: a trap in the deeper pockets of the bay. Live shrimp from a shop.', 'Few cigar minnows near the beach. Try a sabiki on structure in about 60 to 80 ft, later in the morning. Ruby red lips stay on the wrecks.'],
        ['Apr to May', 'Threadfins (greenies) first, then pogies. In May 2026 pogies were the easier ones to find.', 'Cigar minnows arrive. In early May 2026 a sabiki around East Pass caught cigar minnows, tinker mackerel and squid.'],
        ['Jun to Aug', 'Greenies and pogies at the edges of the flats and the bayou mouths. Pinfish around docks and grass.', 'Cigar minnows and sardines near the pass, the channel buoys and the beach.'],
        ['Sep to Oct', 'Croakers, spot, pinfish and small herring.', 'Cigar minnows stay until about October. Hardtails for amberjack.'],
        ['Nov to Dec', 'Small herring by the Destin Bridge. Pinfish on deeper structure, 15 to 60 ft.', 'Most summer bait has left by November. Off Panama City, cigar minnows, sardines and pilchards move to reefs in about 70 to 90 ft.']]},
     'p': 'Captains reported these in 2026, on top of a local guide page with no date. Bait moves from week to week.',
     'src': ['destin_bait', 'noaa_scad', 'gdo_jan23', 'gdo_may1', 'gdo_may15', 'gdo_jun26', 'gdo_sep18', 'gdo_dec11']},
    {'h': 'Where to catch it', 'list': [
        '**Cigar minnows:** right after sunup, near East Pass: the outer bar, the channel buoys, and along the beach out to about a mile. They sit near the bottom by day. Size 6 or 8 sabiki, or a cast net.',
        '**Hardtails:** they grab the same sabikis and can wreck one fast. Reel up after the first bite.',
        '**Ruby red lips:** most offshore wrecks, all year. Size 8 or bigger sabiki tipped with squid.',
        '**Pinfish:** a baited trap or small sabiki around docks, Destin Harbor and the grass flats on both sides of the bay, May to October.',
        '**Greenies and pogies in the bay:** early, at flat edges and bayou mouths. Greenies make a hard flick on top. Pogies swirl.',
        '**No bait where you looked?** High-diving pelicans mean bigger bait such as menhaden. Terns and pelicans making short hops mean tiny bait.'],
     'src': ['destin_bait', 'destin_find', 'gdo_oct2', 'gdo_jun26', 'gdo_jun5']},
    {'warn': "NOAA's Coast Pilot says not to run East Pass in rough weather. The channel shifts and buoys get moved. No bait is worth a breaking bar.", 'src': ['coast_pilot5']},
    {'h': 'Buying it', 'p': 'HarborWalk Marina lists live shrimp, bull minnows, fiddler crabs and, in season, eels. We found no current page for a boat selling live cigar minnows off Destin. Call ahead.', 'src': ['harborwalk', 'destin_bait']},
    {'h': 'Keeping it alive here', 'list': [
        '**Summer bay water is hot and salty.** Pilchards last much better in it than pogies. Carry fewer pogies in a small well.',
        '**Cigar minnows are tough. Sardines are not:** they need strong flow, most of all in summer.',
        '**How many:** a Panama City guide likes about 200 small baits for half a day of live chumming. A kayak guide takes one to two dozen.',
        '**Pinfish traps:** past four or five days in the trap the bait is too bruised. Check it before then.'],
     'src': ['gdo_aug14', 'gdo_oct2', 'destin_bait', 'fs_traps']},
    {'h': 'How to fish it', 'p': 'From captains in Destin, Panama City, Pensacola and Mexico Beach. Most of it was said in 2026.', 'pick': {'key': 'destin_fish', 'label': "I'm fishing for", 'options': [
        fish('red_snapper', 'Red snapper', ['Small bay herring or greenies (Destin). Live cigar minnows and pogies (Panama City).', 'On reefs everyone fishes: small hook, 1 oz egg sinker, 10 ft or more of fluorocarbon leader.'], ['gdo_sep18', 'gdo_jun26', 'gdo_dec11', 'gdo_jun5'],
             ['For the biggest ones: a whole Boston mackerel, or a chunk of bonito sinking slowly.', 'Live bait is not always needed. It helps when triggerfish pick dead bait apart.']),
        fish('gag', 'Gag grouper', ['A medium pinfish on the bottom, on a Carolina rig. Gags eat it more often than the biggest one in the well.'], ['gdo_sep18'],
             ['Amberjack in the way? Drop a butterflied ruby red lip.', 'In 250 to 290 ft off Pensacola, a butterflied Boston mackerel.']),
        fish('greater_amberjack', 'Amberjack', ['A big hardtail. Small baits bring undersized fish.', 'Fish it above them, higher in the water, and let it swim away.'], ['gdo_sep18'],
             ['Jigs work too, but on the closer reefs they often bring smaller fish.']),
        fish('king_mackerel', 'King mackerel', ['Flat-line a cigar minnow or pinfish on a short wire leader.', 'Off northwest Florida, cigar minnows were in about 1 in 4 king stomachs.'], ['fs_nwf', 'noaa_scad'],
             ['A Mexico Beach captain trolls cigar minnows around structure at about 4 mph. Take three or four fish, then move before the sharks come.']),
        fish('spanish_mackerel', 'Spanish mackerel', ['Set up in 4 to 8 ft where grass meets sand and toss small live baits. Give it 10 to 15 minutes.'], ['gdo_oct9'],
             ['Trolling around bait schools in mid-bay catches plenty, mostly 12 to 16 in. Bigger ones are often on the flats.']),
        fish('dolphinfish', 'Mahi', ['Pitch a live bait to every side of a big grass patch, and give fish time to come out.', 'Picky fish: a lively sardine or cigar minnow, 6 ft of 20 lb fluorocarbon, small circle hook.'], ['gdo_jun5', 'gdo_oct2']),
        fish('cobia', 'Cobia', ['A live eel on a circle hook is the favorite for the spring run.'], ['fs_cobia_dst'],
             ['Bucktail jigs of 2 to 4 oz are the standard lure to cast.']),
        fish('yellowfin_tuna', 'Yellowfin at the rigs', ['Toss live hornbellies (crazy fish) behind the boat when tuna mark at 180 ft or shallower. Small tuna take after 4 or 5, big ones after 20 to 25.', 'A live hardtail caught one in November 2026.'], ['gdo_sep18', 'gdo_nov27']),
        fish('spotted_seatrout', 'Speckled trout', ['Free-line a greenie or pogy over grass in 4 to 6 ft in summer.', 'Winter (Panama City): live shrimp on a light drop shot. In 8 ft of water the fish were only 3 to 4 ft down.', 'Bigger trout (Pensacola): a croaker, hooked near the top of the tail.'], ['gdo_jun26', 'gdo_dec11', 'gdo_sep18', 'gdo_jul24'],
             ['Once you find the school, artificial shrimp are quicker.']),
        fish('red_drum', 'Redfish', ['Summer: pogies, free-lined on the flats. Redfish also hold by bridges and deeper docks in 6 to 12 ft.', 'Late fall: live shrimp on a Carolina rig at docks in 7 to 10 ft.', 'Bull reds: a croaker or spot by the bridges on the outgoing tide.'], ['gdo_jun26', 'gdo_jul24', 'gdo_nov27', 'gdo_sep18'],
             ['From the beach, cut mullet, ladyfish or blue crab.']),
        fish('gray_snapper', 'Mangrove snapper', ['A small pinfish tight to a dock, or live shrimp or pilchards at bridges and jetties (Pensacola).', 'They take live bait better than lures.'], ['gdo_jul24', 'gdo_sep18', 'gdo_aug14']),
        fish('flounder', 'Flounder', ['Small live herring, caught by the Destin Bridge and fished at the jetties. By mid-December the fish were moving out to the wrecks.', 'On wrecks in 50 to 70 ft: live herring or cigar minnows of 4 to 5 in.'], ['gdo_dec11', 'gdo_nov27']),
        fish('red_grouper', 'Red grouper', ['Not needed most days.'], ['gdo_jan23', 'gdo_jul24'],
             ['Dead bait on the bottom is often better than a frisky live one. After a July 2026 storm, dead bait beat live cigar minnows off Panama City.']),
        fish('sailfish', 'Sailfish', ['Live baits under kites or on flat lines, drifting at about 1 mph. Around 3 mph is too fast.'], ['gdo_oct9', 'gdo_oct2']),
    ]}},
    {'h': 'Skip the bait hunt when', 'list': [
        '**You are after vermilion snapper or red grouper.** Vermilion take cut mackerel, squid and half cigar minnows. Red grouper readily eat dead bait too.',
        '**The water is dirty after a storm.** Dead bait did better in July 2026, maybe because it smells more.'
    ],
     'src': ['gdo_jan23', 'gdo_may15', 'gdo_jul24']},
    {'guide': {'id': 'destin-offshore', 'label': 'Guide: Destin offshore, tuna and the oil rigs'}},
]}
g['sources'].update({k: v for k, v in SRC.items() if k in json.dumps(SEC)})
g['sections'] = [s for s in g['sections'] if s['id'] != 'destin']
at = next(i for i, s in enumerate(g['sections']) if s['id'] == 'where') + 1
g['sections'].insert(at, SEC)
json.dump(g, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
open(P, 'a').write('\n')
print('Destin section written,', len(SRC), 'sources')

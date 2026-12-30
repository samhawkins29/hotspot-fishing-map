"""Live bait port by port for Alabama, Mississippi, Louisiana and Texas. Safe to run again. python3 -I tools/gulf_states_2026_12/add_bait_ports.py
Adds to the `ports` list that tools/port_bait_2026_12/add_section.py writes in data/guides/live-bait.json: run that one first, then this.
Each port names the inlet ids it will follow. The app leaves a port out of the list until one of its inlets is in js/inlets.js."""
import json, os
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/guides/live-bait.json')
g = json.load(open(P, encoding='utf-8'))
def m(title, url, type='magazine'): return {'title': title, 'url': url, 'type': type}
GDO, TSF = 'https://greatdaysoutdoors.com/', 'https://www.texassaltwaterfishingmagazine.com/fishing/features/joe-richard/'
SRC = {
    'gdo_al_jun19': m('Great Days Outdoors: Alabama report, David Thornton at Gulf State Park Pier (June 2026)', GDO + 'alabama-saltwater-fishing-report-for-june-19-25-2026/'),
    'gdo_al_oct9': m('Great Days Outdoors: Alabama report, Capt. Richard Rutland (October 2026)', GDO + 'alabama-saltwater-fishing-report-for-october-9-15-2026/'),
    'gdo_al_oct16': m('Great Days Outdoors: Alabama report, Capts. Patric Garmeson and Chris Vecsey (October 2026)', GDO + 'alabama-saltwater-fishing-report-for-october-16-22-2026/'),
    'gdo_croaker': m('Great Days Outdoors: Bobby Abruscato on live croakers (2019)', GDO + 'summer-speckled-trout-fishing-with-live-croaker/'),
    'gs_bait': m('Gulf Shores and Orange Beach Tourism: Where to get live bait (2023)', 'https://www.gulfshores.com/blog/things-to-do/fishing/live-bait/', 'guide'),
    'ms_chummy': m('Mississippi Sportsman: Capt. Robert Earl McDaniel, cobia (2017)', 'https://www.ms-sportsman.com/content/getting-chummy-with-giant-cobia/'),
    'msu_dealers': m('Mississippi State University: licensed live bait shrimp dealers, 2009-2010', 'https://coastal.msstate.edu/sites/coastal.msstate.edu/files/files/baitdealersmap.pdf', 'agency'),
    'ls_cold26': m('Louisiana Sportsman: Hunter Caballero, Venice (January 2026)', 'https://www.louisianasportsman.com/fishing/offshore-fishing/cold-water-means-hot-action-for-tuna-and-wahoo-out-of-venice/'),
    'sfm_wells16': m('Sport Fishing: Capt. Wade Wells, Venice (2016)', 'https://www.sportfishingmag.com/?p=45826'),
    'ls_howard': m('Louisiana Sportsman: Capt. Josh Howard, Venice (2020)', 'https://www.louisianasportsman.com/?p=87738'),
    'ls_pogie': m('Louisiana Sportsman: Tommy Vidrine, Grand Isle pogies (2016)', 'https://www.louisianasportsman.com/fishing/inshore-fishing/top-5-live-pogie-tips-to-catch-grand-isle-trout/'),
    'ls_croaker': m('Louisiana Sportsman: Grand Isle croakers (2015)', 'https://www.louisianasportsman.com/fishing/inshore-fishing/slamming-speckled-trout-with-live-croakers/'),
    'ls_fourchon25': m('Louisiana Sportsman: Fourchon Marina (2025)', 'https://www.louisianasportsman.com/fishing/offshore-fishing/anglers-can-find-exciting-action-out-of-fourchon-marina/'),
    'tsf_natural': m('Texas Saltwater Fishing Magazine: Joe Richard, natural baits (2016)', TSF + 'natural-bait-options-inshore'),
    'tsf_catch': m('Texas Saltwater Fishing Magazine: Joe Richard, catch your own bait (2019)', TSF + 'catch-your-own-bait'),
    'tsf_kingfish': m('Texas Saltwater Fishing Magazine: state water kingfish (July 2013)', TSF + 'state-water-kingfish'),
    'tsf_wtuna': m('Texas Saltwater Fishing Magazine: Capt. Ken Doxie, Freeport (2014)', TSF + 'texas-tuna-winter'),
    'sws_gulfbait': m('Salt Water Sportsman: Live bait in the Gulf (2021)', 'https://www.saltwatersportsman.com/story/howto/choosing-and-fishing-live-bait-in-the-gulf-of-mexico/'),
    'sws_txtarpon': m('Salt Water Sportsman: Capt. Brian Barrera, South Padre Island (2022)', 'https://www.saltwatersportsman.com/travel/texas-tarpon-hotspots/'),
}
def port(id, state, label, near, *blocks): return {'id': id, 'state': state, 'label': label, 'near': near, 'blocks': list(blocks)}
def how(items, *src): return {'h': 'How and where they catch it', 'list': items, 'src': list(src)}
def when(text, *src): return {'h': 'When', 'p': text, 'src': list(src)}
def none(text): return {'h': 'What we could not find', 'p': text}
def buy(text, *src): return {'h': 'Buying it', 'p': text, 'src': list(src)}
RIGS = '**Hardtails (blue runners), sabiki or small jigs:** oil and gas platforms, wrecks and reefs on the way out.'

PORTS = [
    port('orangebeach', 'AL', 'Orange Beach and Gulf Shores', ['perdido'],
        how(['**Scaled sardines (LYs), sabiki or ribbon rig:** from Gulf State Park Pier. A pier regular uses a sabiki in wind and a ribbon rig when it allows.',
             '**Small LYs and pinfish:** the beaches and the water around Perdido Pass were loaded with them in October 2026.',
             '**Shrimp, pogies and croakers:** a small shrimp net dragged about 10 minutes gets all three.'], 'gdo_al_jun19', 'gdo_al_oct16', 'gs_bait'),
        buy('Beach Bum Outdoors and Hooked Up Bait & Tackle on Highway 59 (live shrimp, bull minnows), and J&M Tackle on Canal Road. The pier shop sells frozen only. Call first: the list is from 2023.', 'gs_bait'),
        none('Where the offshore boats catch their hardtails and cigar minnows on the way out.')),
    port('dauphin', 'AL', 'Dauphin Island, Fort Morgan and Mobile Bay', ['mobilebay'],
        how(['**Pogies, cast net:** small ones, 2 to 4 inches, were thick along the Mobile Bay Causeway and in the tidal rivers in October 2026. In summer they crowd the mouths of the passes.',
             '**Croakers and shrimp, bait trawl:** a Mobile captain pulls a 12 ft trawl on the day of the trip. One good drag gets plenty of both.',
             '**Offshore baits, sabiki:** a crew hunting cobia netted pogies earlier in 2026, then went to sabikis for hardtails, cigar minnows, Spanish sardines and threadfins.'], 'gdo_al_oct16', 'gdo_croaker', 'gdo_al_oct9'),
        when('Mid-summer is when Mobile Bay and Mississippi Sound hold the most bait.', 'gdo_croaker'),
        buy('Fort Morgan Marina, on the east side of the bay mouth. Call ahead. With croakers, look at the fins and belly: red ones will die soon.', 'gs_bait', 'gdo_croaker')),
    port('mscoast', 'MS', 'Mississippi coast (Bay St. Louis to Pascagoula)', ['gulfport', 'biloxi', 'pascagoula'],
        how(['**White trout, ground mullet and small catfish, hook and line:** a cobia captain starts the day on a shallow shoal just north of Deer Island, with light tackle and bait shrimp, and keeps them in an aerated tank.'], 'ms_chummy'),
        buy('Bait shops and fish houses along the coast sell trash fish in frozen blocks. In 2009-2010 the state had 17 licensed live shrimp dealers from Bay St. Louis to Moss Point. That list is old, so call before you count on one.', 'ms_chummy', 'msu_dealers'),
        none('Where Biloxi and Gulfport boats net pogies, or find croakers.')),
    port('venice_la', 'LA', 'Venice', ['venice_la', 'swpass', 'collette'],
        how(['**Hardtails (blue runners), sabiki:** beside a platform on the way out. If they are there they bite fast. One tuna captain wants 50 before running to the deep rigs.',
             '**Pogies and mullet:** in winter, schools of both are on the east side of the river.'], 'sfm_wells16', 'ls_cold26'),
        {'tip': 'Pogies don\'t hold up well in blue water. One Venice crew brought pogies, then switched to trolling once they ran out.', 'src': ['ls_howard']},
        none('Where people buy live bait in Venice, and which platforms hold hardtails.')),
    port('grandisle', 'LA', 'Grand Isle and Fourchon', ['grandisle', 'fourchon'],
        how(['**Pogies, cast net:** some days on the beach, other days behind the island. Look for diving pelicans, then a flip on top.',
             '**Get close quietly:** shut everything off and coast in. Use a clear or white net. They see a blue one coming and scatter.',
             '**In the well:** keep it on fill with the aerator off. With it on, pogies spit up and foul the water.'], 'ls_pogie'),
        buy('Bridge Side Marina in Grand Isle sold live croakers in 2015, best mid-May into July. Fourchon Marina sells live bait and says it is the only place in south Louisiana with live eels (2025).', 'ls_croaker', 'ls_fourchon25')),
    port('la_other', 'LA', 'Rest of Louisiana (Delacroix, Cocodrie, Calcasieu)', ['cocodrie', 'freshwater', 'mermentau', 'delacroix', 'calcasieu'],
        none('Any report on where people here catch or buy live bait.')),
    port('galveston', 'TX', 'Sabine Pass and Galveston', ['sabine', 'galveston'],
        how(['**Shad (menhaden), cast net:** big ones school off the beach in summer, mostly around High Island. Small ones are in the upper bays.',
             '**Live shrimp, cast net:** around the jetties and bay bulkheads. Let the net sink about 15 ft. In summer, the rock groins along the Galveston seawall, about 8 ft deep.',
             '**Fresh cull from a shrimp boat:** in July boats off Galveston trade it to anglers. Fresh beats frozen for kings.', RIGS], 'tsf_natural', 'tsf_catch', 'tsf_kingfish', 'sws_gulfbait'),
        when('The September mullet run is the best time to stock up.', 'tsf_catch'),
        buy('Galveston bait shops sell fresh shad. Marinas sell shrimp and croakers.', 'tsf_catch')),
    port('freeport', 'TX', 'Freeport and Matagorda', ['freeport', 'matagorda'],
        how(['**Flyingfish, long dip net:** they swim up to the boat\'s lights at night by the deep rigs. A Freeport captain calls them the best tuna bait.',
             '**Blue runners:** the same captain catches them on the way offshore.', RIGS], 'tsf_wtuna', 'sws_gulfbait'),
        none('A named bait spot near the Freeport or Matagorda jetties.')),
    port('midtexas', 'TX', 'Port O\'Connor to Port Aransas', ['portoconnor', 'portaransas'],
        how(['**Pinfish, cast net:** around bulkheads at Port O\'Connor, on an October trip.',
             '**Pinfish, tiny hook or trap:** over bottom grass, or by a marina\'s fish-cleaning table.',
             '**Pogies, cast net or sabiki:** near passes, bayous and points.', RIGS], 'tsf_natural', 'tsf_catch', 'sws_gulfbait'),
        none('Anything on Port Aransas by name.')),
    port('southtexas', 'TX', 'Port Mansfield and South Padre Island', ['mansfield', 'brazos'],
        how(['**Mullet, cast net:** along the jetties. A South Padre guide watches for even one jumping.',
             '**Pinfish, trap:** set around boat docks.', RIGS], 'sws_txtarpon', 'sws_gulfbait')),
]
pick = next(b for s in g['sections'] if s['id'] == 'ports' for b in s['blocks'] if b.get('pick', {}).get('key') == 'port')['pick']
mine = {p['id'] for p in PORTS}
pick['options'] = [o for o in pick['options'] if o['id'] not in mine] + PORTS
used = json.dumps(PORTS)
unused = [k for k in SRC if f'"{k}"' not in used]
assert not unused, unused
g['sources'].update(SRC)
json.dump(g, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
open(P, 'a').write('\n')
print(len(PORTS), 'ports written')

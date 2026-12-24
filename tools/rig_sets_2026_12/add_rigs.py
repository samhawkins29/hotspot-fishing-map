#!/usr/bin/env python3
"""Rigs for swordfish, sailfish, marlin, black sea bass and other fish that had none of their own (2026-12-23).

Applied once to data/tackle.json, data/rig-parts.json and data/rig-premium.json. Edit those files directly from now on;
this script stays as the record of what was added and refuses to run twice. Every number comes from the source listed on
that rig or size, read on 2026-12-23. A size a source does not give is left out, never guessed.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
T, P, M = (ROOT / 'data' / n for n in ('tackle.json', 'rig-parts.json', 'rig-premium.json'))
tackle, parts, prem = (json.loads(p.read_text()) for p in (T, P, M))
if 'marlin_lure' in tackle['rigs']:
    sys.exit('already applied: edit data/tackle.json directly')

FS = 'https://www.floridasportsman.com/editorial/'
# id: (type, title, url)
SRC = {
    'fs_sword_winter': ('magazine', 'Florida Sportsman: Warming up to winter swordfish (day rig, Michael Grant)', FS + 'warming-winter-swordfish/399922'),
    'fs_sword_easier': ('magazine', 'Florida Sportsman: Slightly easier sword rigs (night rigs, Capt. Pat Price, Stuart)', FS + 'slightly-easier-sword-rigs/400224'),
    'sf_sword_panos': ('magazine', 'Sport Fishing: South Florida swordfishing techniques (Capt. Dean Panos)', 'https://www.sportfishingmag.com/?p=45971'),
    'mm_stanczyk': ('magazine', 'Marlin Magazine: Popular daytime swordfish baits (Capt. Nick Stanczyk, Islamorada)', 'https://www.marlinmag.com/daytime-swordfish-fishing-popular-baits/'),
    'otw_sword_night': ('magazine', 'On The Water: How to rig for swordfish at night', 'https://onthewater.com/video/rig-swordfish-night'),
    'fs_sail_circle': ('magazine', 'Florida Sportsman: Trolling circle hooks for sailfish (Fritz Grell)', FS + 'features_0811_trolling_circle_hooks_for_sailfish/401793'),
    'sws_biscuit': ('magazine', 'Salt Water Sportsman: The biscuit ballyhoo rig for white marlin (Matthew Spivey)', 'https://www.saltwatersportsman.com/?p=54124'),
    'fishtalk_ballyhoo': ('magazine', 'FishTalk: Circle hook ballyhoo rigging', 'https://fishtalkmag.com/blog/circle-hook-ballyhoo-rigging'),
    'sf_pitch': ('magazine', 'Sport Fishing: The perfect pitch (Capts. Casey Hunt, Key West, and Matt Carter)', 'https://www.sportfishingmag.com/story/howto/proper-use-of-pitch-baits/'),
    'fs_sail_sight': ('magazine', 'Florida Sportsman: Rig up to sight-fish sailfish', FS + 'rig-sight-fish-sailfish/400342'),
    'sf_winter_sails': ('magazine', 'Sport Fishing: Winter sailfish tips from top captains (Dudas, Doll, Dana, Hunt)', 'https://sportfishingmag.com/story/howto/winter-sailfish-tips-from-top-captains/'),
    'mm_dredge': ('magazine', 'Marlin Magazine: Tournament dredge rigging tips (Capts. Fawcett, Pagano, Yates)', 'https://www.marlinmag.com/howto/tournament-dredge-rigging-tips/'),
    'tackleroom_dredge': ('store', 'The Tackle Room: How to rig a dredge (setup, hardware and retrieval)', 'https://thetackleroom.com/blogs/news/how-to-rig-a-dredge-setup-hardware-retrieval-systems'),
    'tackleroom_dredge2': ('store', 'The Tackle Room: How to rig a dredge for trolling (arms and where the weight goes)', 'https://thetackleroom.com/blogs/news/how-to-rig-a-dredge-for-trolling-setup-arms-and-what-fish-it-pulls'),
    'fs_gulf_marlin': ('magazine', 'Florida Sportsman: Gulf blue marlin out of Longboat Key', FS + 'regions_we_fr_0203_fishing/396033'),
    'fs_se_marlin': ('magazine', 'Florida Sportsman: Southeast Florida blue marlin how-to', 'https://floridasportsman.com/editorial/southeast-florida-blue-marlin-how-to/499798'),
    'sf_leaders_whitaker': ('magazine', 'Sport Fishing: How to rig popular offshore leaders (Capt. Rom Whitaker, Hatteras)', 'https://www.sportfishingmag.com/?p=48567'),
    'mm_mackerel_pitch': ('magazine', 'Marlin Magazine: Blue marlin pitch bait, rigging a mackerel', 'https://www.marlinmag.com/blue-marlin-pitch-bait-mackerel-rigging-tips'),
    'mm_live_rig': ('magazine', 'Marlin Magazine: Rigging live bait for marlin (Charles Perry)', 'https://www.marlinmag.com/Rigging-Live-Bait-for-Marlin/'),
    'mm_live_gulf': ('magazine', 'Marlin Magazine: Live-baiting blue marlin in the Gulf (Destin and Orange Beach captains)', 'https://www.marlinmag.com/live-bait-blue-marlin'),
    'fs_dropper_ryals': ('magazine', 'Florida Sportsman: Quick-tie dropper rig for triggerfish and sea bass (Rick Ryals)', FS + 'quick-tie-dropper-rig/397757'),
    'fs_seabass': ('magazine', 'Florida Sportsman: Black sea bass fishing off Northeast Florida (Rick Ryals)', FS + 'black-sea-bass-fishing/538977'),
    'fs_chicken': ('magazine', 'Florida Sportsman: Chicken rig for bottom fishing', FS + 'chicken-rig-bottom-fishing/521381'),
    'tackleroom_seabass': ('store', 'The Tackle Room: How to catch black sea bass (rigs, bait, structure)', 'https://thetackleroom.com/blogs/news/how-to-catch-black-sea-bass-rigs-bait-and-finding-structure'),
    'sws_cubera': ('magazine', 'Salt Water Sportsman: How to catch cubera snapper (Capts. Jeffries and Bouncer Smith, Key Largo)', 'https://www.saltwatersportsman.com/how-to-catch-cuber-snapper'),
    'fs_spadefish': ('magazine', 'Florida Sportsman: Fishing for spadefish (off Mayport)', FS + 'fishing-for-spadefish/400143'),
    'fs_permit_zone': ('magazine', 'Florida Sportsman: The permit zone (lower Keys)', FS + 'the-permit-zone/399533'),
    'fs_permit_wrecks': ('magazine', 'Florida Sportsman: Permit on the wrecks (Southwest Florida)', FS + 'permit-on-the-wrecks/397225'),
    'fs_permit_spring': ('magazine', 'Florida Sportsman: Spring permit fishing tactics', FS + 'spring-permit-fishing-tactics/523542'),
    'fs_flats_wading': ('magazine', 'Florida Sportsman: Wading the flats for bonefish and permit', FS + 'wading-flats-bonefsh-permit/401672'),
    'sws_venice_tuna': ('magazine', 'Salt Water Sportsman: Oil rig tuna fishing (Venice, Louisiana)', 'https://www.saltwatersportsman.com/?p=54521'),
    'sws_light_leader': ('magazine', 'Salt Water Sportsman: Going lighter on leaders and hooks (South Florida, Keys, Bahamas)', 'https://www.saltwatersportsman.com/?p=57030'),
    'fsf_african': ('magazine', 'Florida Sport Fishing: Gulf coast African pompano (Capt. Ryan Farner, Tampa Bay)', 'https://www.floridasportfishing.com/offshore/gulf-coast-african-pompano/article_29d933aa-f8db-11ee-b6a6-cbfb67cc9f0c.html'),
    'cam_african': ('magazine', 'Coastal Angler: Islamorada African pompano', 'https://coastalanglermag.com/islamorada-african-pompano/'),
    'fs_goliath': ('magazine', 'Florida Sportsman: Goliath grouper on spinning gear at inlets and bridges', FS + 'catch-and-keep-a-slot-goliath/496782'),
    'fs_jax_jacks': ('magazine', 'Florida Sportsman: Jack crevalle in Jacksonville', FS + 'jack-crevalle/396467'),
    'sf_jacks': ('magazine', 'Sport Fishing: Unsung heroes, jack crevalle', 'https://sportfishingmag.com/?p=52282'),
    'bps_bonito': ('store', 'Bass Pro 1Source: Casting artificials for bonito (Jupiter)', 'https://1source.basspro.com/news-tips/saltwater/6687/casting-artificials-bonito'),
}
for i, (typ, title, url) in SRC.items():
    tackle['sources'].append({'id': i, 'type': typ, 'title': title, 'url': url})


# ---- helpers ----
def pt(typ, label, size=None, length=None, **kw):
    o = {'type': typ, 'label': label}
    if size: o['size'] = size
    if length: o['length'] = length
    o.update(kw)
    return o


def cn(typ, name=None, **kw): return {'type': typ, 'name': name, **kw}


SLEEVE = [(100, 'J'), (150, 'I / LI'), (250, 'G / H'), (300, 'F / SF (short)'), (400, 'E')]


def crimp(lb, name='Crimp'):
    s = next((n for hi, n in SLEEVE if lb <= hi), None)
    return cn('crimp', name, size=f'Jinkai size {s} aluminum sleeve for {lb} lb mono/fluoro', sizeFrom='chart') if s else cn('crimp', name)


def rated(lb, eg): return {'size': f'Rated at least {lb} lb, e.g. {eg}', 'sizeFrom': 'chart'}


def art(*items):
    """part, joint, part, joint, ... part"""
    return {'parts': list(items[0::2]), 'connections': list(items[1::2])}


def branch(p, *items):
    """joint, part, joint, part: what hangs off a loop or three-way"""
    p['branch'] = {'parts': list(items[1::2]), 'connections': list(items[0::2])}
    return p


def size(i, label, for_, fish, text, src, a):
    return {'id': i, 'label': label, 'for': for_, 'fish': fish, 'parts': text, 'basis': 'sourced', 'sources': src, 'art': a}


def rig(i, name, kind, text, steps, when, src, a=None, sizes=None, default=None):
    r = {'name': name, 'kind': kind, 'parts': text, 'steps': steps, 'when': when, 'basis': 'sourced', 'sources': src}
    if sizes: r['sizes'] = sizes; r['default_size'] = default
    else: r['art'] = a
    tackle['rigs'][i] = r


KNOT, CLIP = cn('knot'), cn('clip')
IN_BAIT = cn('loop', 'Rigged in the bait')
SAME = cn('loop', 'Same leader')

# ---- swordfish ----
old = tackle['rigs']['sword_rig']
rig('sword_rig', 'Daytime swordfish rig', 'bottom',
    ['65-80 lb braid main line', '100-150 ft wind-on leader of heavy mono', 'Weight on a floss loop near the top of the wind-on', 'Lights on the wind-on above the bait',
     'About 5-6 ft of 300 lb mono to a 9/0-11/0 J hook', 'Bonito or dolphin belly strip, squid, or a whole small mackerel'],
    ['Pull the rigged bait beside the boat first: it must swim straight and not spin.', 'Drop to the bottom, then reel up 50-100 ft.', 'Watch the rod tip the whole time: the bite can be a small peck.'],
    'Swordfish by day near the bottom in about 1,200-1,800 ft off South Florida and the Keys.',
    ['fs_sword_winter', 'sf_sword_panos', 'mm_stanczyk', 'fs_sword_day'],
    sizes=[
        size('standard', 'Standard', 'The setup Florida Sportsman lays out for winter day drops', ['swordfish'],
             ['65-80 lb braid main line (65 lb for strong current, 80 lb for light)', '100-150 ft wind-on leader of 200-300 lb mono', '6-15 lb of lead, concrete or brick near the top of the wind-on',
              'Two strobe lights: one just above the swivel, one about 12 ft up the wind-on', 'Heavy ball-bearing swivel, rated above 300 lb', 'About 6 ft of bait leader', '9/0-11/0 J hook (Mustad 7691 or 7698 style)', 'Tinker mackerel, horse ballyhoo, squid or strip bait that does not spin'],
             ['fs_sword_winter'],
             art(pt('braid', 'Main line', '65-80 lb'), cn('loop', 'Bimini twist, looped to the wind-on'),
                 branch(pt('dropper-loop', 'Weight tied near the top of the wind-on'), KNOT, pt('sinker', 'Drop weight (lead, concrete or brick)', '6-15 lb')), SAME,
                 pt('mono', 'Wind-on leader', '200-300 lb', '100-150 ft'), CLIP,
                 pt('light', 'Strobe light', None, '12 ft up the wind-on'), CLIP, pt('light', 'Strobe light, just above the swivel'), KNOT,
                 pt('swivel', 'Heavy ball-bearing swivel', **rated(300, 'Rosco 4/0 crane (350 lb)')), KNOT,
                 pt('mono', 'Bait leader', None, '6 ft'), cn('crimp', 'Crimp'), pt('hook', 'J hook', '9/0-11/0'), IN_BAIT, pt('bait', 'Tinker mackerel'))),
        size('electric', 'Electric reel (Capt. Dean Panos)', 'Miami: weight stays on the leader, hung from a snap', [],
             ['80 lb braid main line', '150 ft wind-on leader of 250 lb', '10-12 lb lead on 5 ft of 60 lb mono, snapped to a floss loop', 'Two flashing strobes, one green and one blue, about 15 to 25 ft from the bait',
              '5 ft of 300 lb leader', '10/0-11/0 hook', 'Bonito or dolphin strip, squid or eel'],
             ['sf_sword_panos'],
             art(pt('braid', 'Main line', '80 lb'), cn('loop', 'Spliced wind-on'),
                 branch(pt('dropper-loop', 'Floss loop on the wind-on'), CLIP, pt('snap-swivel', 'Snap', **rated(60, 'Mustad DLT08 #3 (75 lb)')), KNOT, pt('mono', 'Weight line', '60 lb', '5 ft'), KNOT, pt('sinker', 'Drop weight', '10-12 lb')), SAME,
                 pt('mono', 'Wind-on leader', '250 lb', '150 ft'), CLIP,
                 pt('light', 'Two strobes (one green, one blue)', None, '15 to 25 ft from the bait'), crimp(250, 'Crimp'),
                 pt('mono', 'Bait leader', '300 lb', '5 ft'), crimp(300), pt('hook', 'J hook', '10/0-11/0'), IN_BAIT, pt('bait', 'Bonito or dolphin belly strip'))),
        size('hand', 'Hand crank, breakaway (Capt. Nick Stanczyk)', 'Islamorada: the weight breaks off on the strike', [],
             ['65 lb braid main line', '150 ft wind-on leader of 130 lb', 'Breakaway weight of concrete or rebar on 15-20 lb mono, tied between two waxed floss loops', 'Two LED deep-drop lights, 20 and 40 ft above the bait',
              '6 ft of 300 lb mono', '10/0 J hook (9/0 for smaller baits)', 'Bonito belly, mahi belly or a folded bonito fillet', 'In light current: a 4-6 lb lead that stays on instead of the breakaway'],
             ['mm_stanczyk'],
             art(pt('braid', 'Main line', '65 lb'), cn('loop', 'Spliced wind-on'),
                 branch(pt('dropper-loop', 'Two waxed floss loops on the wind-on'), cn('knot', 'Tied between the two loops'), pt('mono', 'Light breakaway line', '15-20 lb'), KNOT, pt('sinker', 'Breakaway weight (concrete or rebar)')), SAME,
                 pt('mono', 'Wind-on leader', '130 lb', '150 ft'), CLIP,
                 pt('light', 'LED deep-drop light', None, '40 ft above the bait'), CLIP, pt('light', 'LED deep-drop light', None, '20 ft above the bait'), crimp(150, 'Crimp') | {'size': 'Jinkai size I / LI aluminum sleeve for 130 lb mono/fluoro'},
                 pt('mono', 'Bait leader', '300 lb', '6 ft'), crimp(300), pt('hook', 'J hook', '10/0'), IN_BAIT, pt('bait', 'Bonito or mahi belly strip'))),
        size('circle', 'Early Keys rig (big circle hook)', 'The first Florida daytime rig: one big circle hook and a breakaway sinker', [],
             old['parts'], old['sources'], old['art']),
    ], default='standard')

rig('sword_night', 'Night swordfish balloon rig', 'live',
    ['80-100 lb main line', 'Lighted balloon on a wax loop at the depth you want', '2 lb weight on a breakaway (3 lb or more in a fast drift)', 'Green light, about 30 ft up from the bait',
     '20 ft wind-on leader', '12 ft of 300 lb mono', '3/4 oz egg sinker with two beads above and three beads below', '9/0-11/0 J hook', 'Whole squid; or a rigged mullet or tinker mackerel'],
    ['Set baits at different depths: On The Water runs four rods at 75, 100, 150 and 200 ft. Capt. Dean Panos goes 100-400 ft.', 'Put the deepest bait out first and farthest from the boat.',
     'Keep the light 20-30 ft from the bait on a bright moon, and up to 60 ft away on a dark night.', 'If the balloon goes slack or lies over, a fish may be rising with the bait: reel tight.'],
    'Swordfish after dark, drifting over about 1,200-1,800 ft.', ['fs_sword_easier', 'otw_sword_night', 'sf_sword_panos'],
    art(pt('mono', 'Main line', '80-100 lb'), cn('loop', 'Wax loop or rubber band'), pt('float', 'Balloon with a glow stick'), CLIP,
        pt('sinker', 'Breakaway weight', '2 lb', None), CLIP, pt('light', 'Green light', None, '30 ft from the bait'), cn('loop', 'Spliced wind-on'),
        pt('mono', 'Wind-on leader', None, '20 ft'), KNOT, pt('mono', 'Bait leader', '300 lb', '12 ft'), cn('loop', 'Threaded on'),
        pt('bead', 'Two beads', count=2), cn('loop', 'Threaded on'), pt('sinker', 'Egg sinker', '3/4 oz'), cn('loop', 'Threaded on'), pt('bead', 'Three chartreuse beads', count=3),
        crimp(300), pt('hook', 'J hook', '9/0-11/0'), IN_BAIT, pt('bait', 'Whole squid')))

# ---- sailfish and white marlin ----
rig('ballyhoo_circle', 'Circle-hook ballyhoo (sailfish, white marlin)', 'troll',
    ['40-80 lb leader snelled to a 6/0-8/0 circle hook', 'Small egg sinker under the chin', 'Copper wire or waxed floss to hold the bait and the hook', 'Ballyhoo, eyes and guts removed'],
    ['Take out the eyes, squeeze out the guts and clip the fins so the bait does not spin.', 'The hook sits outside, on top of the head, held by a small swivel, an O-ring or the floss. That leaves the point free to find the corner of the mouth.',
     'Troll about 5 knots. On a bite drop back with very light drag for a count of five, then ease the drag up. Do not jerk.'],
    'Trolling for sailfish and white marlin along the reef edge, rips and color changes.', ['fs_sail_circle', 'sws_biscuit', 'fishtalk_ballyhoo'],
    sizes=[
        size('sail', 'Sailfish', "Fritz Grell's Florida sailfish rig", ['sailfish'],
             ['20 lb class outfit', '40-50 lb leader, snelled', '1/8-1/4 oz egg sinker under the head', '6/0 circle hook', 'Naked ballyhoo; a small skirt is optional'], ['fs_sail_circle'],
             art(pt('mono', 'Main line', '20 lb'), KNOT, pt('mono', 'Leader', '40-50 lb'), cn('loop', 'Wired under the chin'), pt('sinker', 'Egg sinker under the chin', '1/8-1/4 oz'), cn('knot', 'Snell'),
                 pt('hook', 'Circle hook, on top of the head', '6/0'), cn('loop', 'Held by a small swivel or floss'), pt('bait', 'Naked ballyhoo'))),
        size('white', 'White marlin', "Matthew Spivey's O-ring (biscuit) rig, North Carolina", ['white_marlin'],
             ['60 lb fluorocarbon leader, snelled', 'Loop on the other end to a snap swivel, rated above 60 lb', '1/4-1/2 oz chin weight', '7/0 circle hook', '14 in of copper wire and a small rubber O-ring', 'Ballyhoo'], ['sws_biscuit'],
             art(pt('mono', 'Main line'), KNOT, pt('snap-swivel', 'Snap swivel', **rated(60, 'Mustad DLT08 #3 (75 lb)')), cn('loop', 'Perfection loop'), pt('fluoro', 'Leader', '60 lb'), cn('loop', 'Wired under the chin'),
                 pt('sinker', 'Egg sinker under the chin', '1/4-1/2 oz'), cn('knot', 'Snell'), pt('hook', 'Circle hook, point through an O-ring', '7/0'), cn('loop', 'Held by the O-ring'), pt('bait', 'Ballyhoo'))),
        size('heavy', 'Heavier, with a wind-on', "FishTalk's white marlin rig; stands up to a bigger fish", [],
             ['23 ft wind-on leader', 'Small barrel swivel, rated above 80 lb', '6 ft of 80 lb mono or fluorocarbon', '1/4 oz egg sinker for small ballyhoo, up to 1 oz for horse ballyhoo', '8/0 circle hook, snelled', '2 ft of waxed floss', 'Ballyhoo'], ['fishtalk_ballyhoo'],
             art(pt('mono', 'Main line'), cn('loop', 'Spliced wind-on'), pt('mono', 'Wind-on leader', None, '23 ft'), cn('crimp', 'Crimp'), pt('swivel', 'Small barrel swivel', **rated(80, 'SPRO Power Swivel #5 (120 lb)')), KNOT,
                 pt('mono', 'Leader', '80 lb', '6 ft'), cn('loop', 'Tied under the chin with floss'), pt('sinker', 'Egg sinker under the chin', '1/4-1 oz'), cn('knot', 'Snell'),
                 pt('hook', 'Circle hook, under the floss X', '8/0'), cn('loop', 'Held by the floss'), pt('bait', 'Ballyhoo'))),
    ], default='sail')

rig('pitch_spin', 'Pitch bait on spinning gear (sailfish, white marlin)', 'live',
    ['20 lb main line with a Bimini twist', '15 ft of 30 lb fluorocarbon', '5/0-6/0 non-offset circle hook', 'Live goggle-eye, sardine, threadfin herring or ballyhoo'],
    ['Keep this rod rigged and a lively bait ready.', 'Cast ahead of a fish you can see, or drop back to one that comes up on a teaser.', 'Let it eat and turn away, then reel tight. Do not jerk.'],
    'Sailfish tailing or free-jumping on the reef edge, and fish raised on teasers.', ['sf_pitch', 'fs_sail_sight'],
    art(pt('mono', 'Main line', '20 lb'), cn('knot', 'Bimini twist'), pt('fluoro', 'Leader', '30 lb', '15 ft'), KNOT, pt('hook', 'Non-offset circle hook', '5/0-6/0'), cn('loop', 'Hooked through both lips'), pt('bait', 'Live goggle-eye, sardine or herring')))

k = tackle['rigs']['kite_bait']
k['sizes'] = [
    size('standard', 'Standard', 'Leader heavy enough for a stray king or tuna', ['king_mackerel', 'blackfin_tuna'], k['parts'], k['sources'], k.pop('art')),
    size('light', 'Light leader', 'What Southeast Florida captains use when sailfish are picky', ['sailfish'],
         ['20 lb main line', 'Release clip on the kite line', '15 ft of 30 lb fluorocarbon', '5/0-6/0 circle hook bridled with a rubber band (Capt. David Doll drops to 3/0-4/0)', 'Live herring, sardine or goggle-eye'], ['sf_winter_sails'],
         art(pt('mono', 'Main line', '20 lb'), CLIP, pt('release-clip', 'Kite release clip'), KNOT, pt('fluoro', 'Leader', '30 lb', '15 ft'), KNOT, pt('hook', 'Circle hook, bridled with a rubber band', '5/0-6/0'), cn('loop', 'Bridled'), pt('bait', 'Live herring, sardine or goggle-eye'))),
]
k['default_size'] = 'standard'

rig('dredge', 'Dredge teaser (no hooks)', 'troll',
    ['400 lb mono main dredge line', 'Ball-bearing snap swivel made for dredges', '8-10 lb lead ahead of the bar', 'Dredge bar with six arms', '12 baits on one tier: mullet with 3-4 oz chin weights, ballyhoo, or rubber fish'],
    ['Pull it deep enough to stay all the way under, about 10-15 ft down.', 'Fish your hooked baits just above and behind it.', 'It has no hooks. It looks like a bait school and brings the fish up to your baits.', 'Check the baits often: one spinning bait twists the whole thing.'],
    'Trolling for sailfish and white marlin; also raises blue marlin.', ['mm_dredge', 'tackleroom_dredge', 'tackleroom_dredge2'],
    art(pt('mono', 'Main dredge line', '400 lb'), cn('crimp', 'Crimp', size='Jinkai size E aluminum sleeve for 400 lb mono/fluoro', sizeFrom='chart'), pt('snap-swivel', 'Dredge snap swivel (ball bearing)'), CLIP,
        pt('trolling-lead', 'Dredge lead', '8-10 lb'), CLIP, pt('dredge', 'Six-arm dredge with 12 baits (no hooks)')))
# the swivel tied to 400 lb line needs a rating at or above it (same rule as every other rig)
tackle['rigs']['dredge']['art']['parts'][1].update({'size': 'Rated at least 400 lb', 'sizeFrom': 'chart'})

# ---- blue marlin ----
del tackle['rigs']['big_game_troll']
WHIT = pt('swivel', 'Snapless ball-bearing swivel', **rated(550, 'Rosco 6/0 large roller (600 lb)'))
rig('marlin_lure', 'Marlin lure, single hook', 'troll',
    ['Large skirted lure', 'Heavy mono leader, no longer than 30 ft (IGFA rule for line classes over 20 lb)', 'One big strong J hook, just inside or barely out of the skirt'],
    ['Slide the leader through the lure and crimp on the hook-set.', 'Set the hook so it sits barely out of the end of the skirt.', 'Pull it at 8-10 knots. It should smoke, dive and come up for air.'],
    'Blue marlin on drop-offs, rips and canyon edges.', ['fs_gulf_marlin', 'sf_leaders_whitaker', 'marlinmag_leaders'],
    sizes=[
        size('gulf', 'Florida Gulf', 'Boats running 80 to 200 miles out of Longboat Key', [],
             ['80 lb class tackle at least', '130-200 lb mono leader', 'Trolling head a foot long or larger', 'Jumbo forged hook (size not given)'], ['fs_gulf_marlin'],
             art(pt('mono', 'Main line', '80 lb'), KNOT, pt('mono', 'Leader', '130-200 lb'), cn('loop', 'Threaded through the lure'), pt('lure', 'Large skirted lure', 'a foot long or larger'), crimp(200), pt('hook', 'Big forged J hook'))),
        size('cable', 'Cable hook-set (Capt. Rom Whitaker)', 'Hatteras tournament rig; heavier for big blues', ['blue_marlin'],
             ['Swivel rated above the leader', '28 ft of 300-550 lb hard mono, by lure size', 'Skirted marlin lure', '650 lb stainless cable hook-set', '8/0-11/0 J hook'], ['sf_leaders_whitaker'],
             art(pt('mono', 'Main line'), KNOT, WHIT, cn('crimp', 'Crimp'), pt('mono', 'Hard mono leader', '300-550 lb', '28 ft'), cn('loop', 'Threaded through the lure'), pt('lure', 'Skirted marlin lure'),
                 cn('crimp', 'Crimp'), pt('wire', 'Stainless cable hook-set', '650 lb'), cn('crimp', 'Crimp'), pt('hook', 'J hook', '8/0-11/0'))),
    ], default='cable')

rig('marlin_pitch', 'Pitch bait for blue marlin', 'troll',
    ['Whole Spanish mackerel or horse ballyhoo', 'Circle hook held just ahead of the bait', 'Soft heavy leader'],
    ['Run lures or teasers without hooks to raise a fish.', 'When one comes up, drop this bait back close to the boat and pull the teaser away.', 'Let it eat and turn, then come tight slowly.'],
    'A blue marlin behind the teasers.', ['mm_mackerel_pitch', 'sf_pitch'],
    sizes=[
        size('mackerel', 'Spanish mackerel', 'The bigger bait a blue marlin wants', ['blue_marlin'],
             ['150-200 lb soft leader', 'Circle hook, held just forward of the bait about a swivel length (size not given)', 'Whole Spanish mackerel, stitched with waxed floss to a swivel'], ['mm_mackerel_pitch'],
             art(pt('mono', 'Main line'), KNOT, pt('mono', 'Soft leader', '150-200 lb'), crimp(200), pt('hook', 'Circle hook, just ahead of the bait'), cn('loop', 'On a swivel stitched to the bait'), pt('bait', 'Whole Spanish mackerel'))),
        size('ballyhoo', 'Horse ballyhoo (Capt. Matt Carter)', 'Lighter tackle, Oregon Inlet', [],
             ['30 lb main line with an 80 lb top shot', '60-80 lb fluorocarbon wind-on leader', 'Chugger head in front of the bait', '10/0-12/0 circle hook', 'Horse ballyhoo'], ['sf_pitch'],
             art(pt('mono', 'Main line', '30 lb'), KNOT, pt('mono', 'Top shot', '80 lb'), cn('loop', 'Spliced wind-on'), pt('fluoro', 'Wind-on leader', '60-80 lb'), cn('loop', 'Threaded on'), pt('lure', 'Chugger head'), KNOT,
                 pt('hook', 'Circle hook', '10/0-12/0'), IN_BAIT, pt('bait', 'Horse ballyhoo'))),
    ], default='mackerel')

rig('marlin_live', 'Live tuna for blue marlin', 'live',
    ['300-400 lb leader, 29 ft long', 'Snap swivel on the main line, rated above the leader', 'Circle hook (size not given; it must stand clear of the bait)', 'Bridle: 22 in of 130 lb Dacron tied in a loop', 'Live blackfin tuna, bonito or skipjack'],
    ['Put the Dacron loop on the hook before you catch bait.', 'Pull the loop through the front of the eye socket with a rigging needle, twist, and pass the hook back through the loop.', 'Do it fast and get the bait back in the water.', 'Slow-troll it around a rig, a rip or a bait school.'],
    'Blue marlin in the Gulf around deep rigs, and anywhere small tuna school.', ['mm_live_rig', 'mm_live_gulf'],
    art(pt('mono', 'Main line'), KNOT, pt('snap-swivel', 'Snap swivel', 'Rated at least 400 lb'), cn('crimp', 'Crimp', size='Jinkai size E aluminum sleeve for 400 lb mono/fluoro', sizeFrom='chart'), pt('mono', 'Leader', '300-400 lb', '29 ft'),
        cn('crimp', 'Crimp', size='Jinkai size E aluminum sleeve for 400 lb mono/fluoro', sizeFrom='chart'), pt('hook', 'Circle hook, bridled with Dacron'), cn('loop', 'Bridled'), pt('bait', 'Live blackfin tuna, bonito or skipjack')))

# ---- black sea bass ----
def drop_hook(s, ln=None): return pt('hook', 'Circle hook', s, ln)
rig('seabass_dropper', 'Sea bass dropper rig (Rick Ryals)', 'bottom',
    ['60 lb mono, two or three dropper loops spaced evenly', '6/0 circle hooks', 'At least 16 in of mono below the last loop', 'Bank sinker on an overhand loop (weight not given: enough to hold bottom)', 'Squid strips'],
    ['Pass each loop through the hook eye and over the hook.', 'Drop to the bottom and keep the line tight: sea bass hit fast.', 'If you only catch small ones, move.'],
    'Black sea bass on rocks, wrecks and live bottom. Off Northeast Florida the good season runs December to mid April, mostly in 65-90 ft.', ['fs_dropper_ryals', 'fs_seabass'],
    art(pt('mono', 'Main line'), KNOT, pt('mono', 'Leader', '60 lb'), cn('knot', 'Dropper loop'), branch(pt('dropper-loop', 'Dropper loop'), cn('loop', 'Loop through the eye'), drop_hook('6/0')), SAME,
        pt('mono', 'Leader between loops'), cn('knot', 'Dropper loop'), branch(pt('dropper-loop', 'Dropper loop'), cn('loop', 'Loop through the eye'), drop_hook('6/0')), SAME,
        pt('mono', 'Leader to the sinker', None, 'at least 16 in'), cn('loop', 'Overhand loop'), pt('sinker', 'Bank sinker')))

rig('seabass_jig', 'Sea bass jig and strip', 'lure',
    ['60 lb braid', '3 ft of 50 lb mono (weaker than the braid, so a snag breaks there)', '3-4 oz arrow-shaped jig head', 'Strip of scented Fishbites or Gulp!'],
    ['Drop to the bottom and hop it a foot or two.', 'The tough strip stays on when grunts peck at it.', 'A jig with a swivel between the lead and the hook holds fish better: they cannot use the lead to throw the hook.'],
    'Black sea bass off Northeast Florida, December to mid April, mostly in 65-90 ft.', ['fs_seabass'],
    art(pt('braid', 'Main line', '60 lb'), KNOT, pt('mono', 'Leader', '50 lb', '3 ft'), KNOT, pt('jig', 'Arrow jig head', '3-4 oz'), cn('loop', 'Threaded on'), pt('bait', 'Strip of scented Fishbites or Gulp!')))

# ---- other fish ----
rig('cubera_lobster', 'Cubera snapper lobster rig', 'bottom',
    ['80-100 lb braid', 'Three-way swivel, rated above 150 lb', '3-6 ft of 40 lb mono to a 24 oz bank sinker', '15-30 ft of 130-150 lb mono', '10/0 extra-strong lead hook', '10/0 stinger hook on a short piece of the same mono', 'Live lobster you may legally have on board, or a blue crab'],
    ['Lead hook goes in under the head and out the top of the shell. The stinger goes in under the tail and out its base.', 'Let the sinker find bottom and hold. The light sinker line breaks if it snags.', 'Lock down: a hooked cubera runs for the wreck.'],
    'Cubera snapper at night around the full moons of July to September, about 180-250 ft off the upper Keys.', ['sws_cubera'],
    art(pt('braid', 'Main line', '80-100 lb'), KNOT, branch(pt('three-way-swivel', 'Three-way swivel', 'Rated at least 150 lb'), KNOT, pt('mono', 'Sinker line', '40 lb', '3-6 ft'), KNOT, pt('sinker', 'Bank sinker', '24 oz')), KNOT,
        pt('mono', 'Leader', '130-150 lb', '15-30 ft'), crimp(150), pt('hook', 'Extra-strong lead hook', '10/0'), cn('crimp', "Crimped to the lead hook's eye"), pt('mono', 'Short stinger leader', '130-150 lb'), crimp(150),
        pt('hook', 'Stinger hook', '10/0'), cn('loop', 'Hooks set in the head and tail'), pt('bait', 'Live lobster')))

rig('spadefish_jelly', 'Spadefish jellyfish rig', 'bottom',
    ['12-20 lb spinning outfit', '6 ft of 20 lb fluorocarbon', '1/8 oz weight pegged 18 in above the hook with a toothpick', '3/0 live-bait hook', 'Strip cut from a cannonball jellyfish (jelly ball)'],
    ['String three or four jelly balls on a line with an 8-12 oz bank sinker and lower them to the bottom.', 'When the spadefish find them, raise the string slowly so the school follows it up.', 'Drift the baited hook back to them.'],
    'Spadefish over wrecks and reefs, and around pilings.', ['fs_spadefish'],
    art(pt('mono', 'Main line', '12-20 lb'), KNOT, pt('fluoro', 'Leader', '20 lb', '6 ft'), cn('loop', 'Pegged with a toothpick'), pt('sinker', 'Small egg sinker', '1/8 oz', '18 in above the hook'), KNOT, pt('hook', 'Live-bait hook', '3/0'), cn('loop', 'Threaded on'), pt('bait', 'Strip of jellyfish')))

rig('crab_freeline', 'Free-lined crab (permit)', 'live',
    ['Small live crab, about silver-dollar size', '2/0-3/0 circle hook', 'Fluorocarbon leader', 'A split shot only if the bait must get down'],
    ['Hook the crab through a corner of the shell, bottom to top.', 'Cast ahead of the fish and let it sink naturally.', 'Reel tight when the line moves off.'],
    'Permit on wrecks and flats.', ['fs_permit_wrecks', 'fs_permit_zone', 'fs_permit_spring'],
    sizes=[
        size('flats', 'Flats', 'Lower Keys backcountry; 10-12 lb spinning gear', [],
             ['10-12 lb main line', '6 ft of 20 lb fluorocarbon', 'Split shot right by the hook in deeper water; none for a tailing fish', '3/0 circle hook', 'Live crab'], ['fs_permit_zone', 'fs_permit_spring'],
             art(pt('mono', 'Main line', '10-12 lb'), KNOT, pt('fluoro', 'Leader', '20 lb', '6 ft'), cn('loop', 'Pinched on'), pt('sinker', 'Split shot (deeper water only)'), KNOT, pt('hook', 'Circle hook', '3/0'), cn('loop', 'Hooked through the corner of the shell'), pt('bait', 'Small live crab'))),
        size('wreck', 'Wrecks', 'Southwest Florida and Gulf wrecks', ['permit'],
             ['20-30 lb braid', '10-20 ft of 40-80 lb fluorocarbon, tied with an Albright', 'A small pinch of lead if needed', '2/0-3/0 circle hook', 'Live crab'], ['fs_permit_wrecks', 'fs_permit_spring'],
             art(pt('braid', 'Main line', '20-30 lb'), cn('knot', 'Albright'), pt('fluoro', 'Leader', '40-80 lb', '10-20 ft'), cn('loop', 'Pinched on'), pt('sinker', 'Split shot (only if needed)'), KNOT, pt('hook', 'Circle hook', '2/0-3/0'), cn('loop', 'Hooked through the corner of the shell'), pt('bait', 'Small live crab'))),
    ], default='wreck')

rig('flats_jig', 'Flats jig (bonefish, permit)', 'lure',
    ['1/8-3/8 oz jig head', '15-20 lb fluorocarbon leader', '10-15 lb main line'],
    ['Cast past and ahead of the fish so the splash does not spook it.', 'Let it drop, then move it in small hops so it puffs up sand.'],
    'Bonefish and permit on shallow flats.', ['fs_flats_wading', 'fs_permit_spring'],
    sizes=[
        size('bonefish', 'Bonefish', 'Wading the flats', ['bonefish'],
             ['15 lb main line', '20 lb fluorocarbon leader', '1/8 oz jig head, red or white', 'Clear soft grub with gold flake'], ['fs_flats_wading'],
             art(pt('mono', 'Main line', '15 lb'), KNOT, pt('fluoro', 'Leader', '20 lb'), KNOT, pt('jig', 'Jig head (red or white)', '1/8 oz'), cn('loop', 'Threaded on'), pt('lure', 'Soft plastic grub, clear with gold flake'))),
        size('permit', 'Permit', 'A heavier skimmer jig, cast sidearm', ['permit'],
             ['10-12 lb main line', '15-20 lb fluorocarbon or mono leader', '1/4-3/8 oz skimmer jig'], ['fs_permit_spring'],
             art(pt('mono', 'Main line', '10-12 lb'), KNOT, pt('fluoro', 'Leader', '15-20 lb'), KNOT, pt('jig', 'Skimmer jig head', '1/4-3/8 oz'))),
    ], default='bonefish')

rig('tube_lure', 'Tube lure on wire (barracuda)', 'lure',
    ['Tube lure in white, chartreuse or silver', '20-30 lb braid for casting', '60-90 lb single-strand wire (No. 6-9): 12-18 in for casting, 18-24 in for trolling', '4/0-7/0 treble hooks'],
    ['Cast past the fish and reel as fast as you can. A barracuda chases speed.'],
    'Barracuda on flats, reef edges and wrecks.', ['tackleroom_cuda'],
    art(pt('braid', 'Main line', '20-30 lb'), KNOT, pt('swivel', 'Swivel', **rated(90, 'SPRO Power Swivel #5 (120 lb)')), cn('knot', 'Haywire twist'), pt('wire', 'Single-strand wire leader', '60-90 lb', '12-18 in'), cn('knot', 'Haywire twist'), pt('lure', 'Tube lure', '4/0-7/0 trebles')))

rig('tuna_live', 'Live bait or chunk for yellowfin', 'live',
    ['Fluorocarbon leader', 'Circle hook', 'Live blue runner, mackerel or sardine, or a chunk'],
    ['Hide the hook in a chunk and let it drift at the same speed as the free chunks.', 'Nose-hook a live bait and let it swim away from the boat.', 'If they look but will not eat, go lighter.'],
    'Yellowfin around deep Gulf rigs and offshore of Canaveral.', ['sws_venice_tuna', 'sws_light_leader'],
    sizes=[
        size('rigs', 'Gulf rigs', 'Big yellowfin; from boats out of Venice, Louisiana, the same rig water Pensacola boats run to', ['yellowfin_tuna'],
             ['30-50 lb outfit', '80 lb fluorocarbon leader', '7/0 circle hook', 'Live blue runner, mackerel or sardine, or a menhaden chunk'], ['sws_venice_tuna'],
             art(pt('mono', 'Main line', '30-50 lb'), KNOT, pt('fluoro', 'Leader', '80 lb'), KNOT, pt('hook', 'Circle hook', '7/0'), cn('loop', 'Hooked through the nose'), pt('bait', 'Live blue runner, mackerel or sardine'))),
        size('light', 'Light', 'Picky fish; has landed yellowfin to 63 lb', ['blackfin_tuna'],
             ['30 lb fluorocarbon leader', '3/0 circle hook', 'Small live bait or a chunk'], ['sws_light_leader'],
             art(pt('mono', 'Main line'), KNOT, pt('fluoro', 'Leader', '30 lb'), KNOT, pt('hook', 'Circle hook', '3/0'), cn('loop', 'Hooked through the nose'), pt('bait', 'Small live bait'))),
    ], default='rigs')

rig('african_chunk', 'African pompano cut-bait jig', 'chum',
    ['20-30 lb braid', '20-40 lb fluorocarbon leader', 'Lead-head circle hook, 1/8 oz and up', 'Threadfin or pilchard cut in 2-4 in chunks'],
    ['Anchor or hold upcurrent of the structure and start a chum slick.', 'Let the bait drift back with the chum. Keep feeding line until something eats it.', 'Go up in weight only when the current lifts the bait too high.'],
    'African pompano on wrecks and springs off the Gulf coast. The captain rates March best.', ['fsf_african'],
    art(pt('braid', 'Main line', '20-30 lb'), KNOT, pt('fluoro', 'Leader', '20-40 lb'), KNOT, pt('jig', 'Lead-head circle hook (jig head)', '1/8 oz and up'), cn('loop', 'Threaded on'), pt('bait', 'Cut threadfin or pilchard', '2-4 in')))

rig('goliath_spin', 'Goliath grouper rig (release)', 'bottom',
    ['80 lb braid on a big spinning reel', '9-10 ft of 200-400 lb leader, no swivel', '2-3 oz egg sinker that slides to the bait', '8/0-11/0 circle hook, bronze or black', 'Live pinfish or mullet'],
    ['Fish the edge of the channel just inside an inlet, or a bridge, in about 15 ft on the incoming tide.', 'Use heavy gear so the fight is short.', 'Keep a big fish in the water and let it go there.'],
    'Goliath grouper at inlets and bridges. Check the FWC goliath rules first.', ['fs_goliath'],
    art(pt('braid', 'Main line', '80 lb'), KNOT, pt('mono', 'Leader', '200-400 lb', '9-10 ft'), cn('loop', 'Slides to the bait'), pt('sinker', 'Egg sinker (sliding)', '2-3 oz'), crimp(400), pt('hook', 'Circle hook', '8/0-11/0'), cn('loop', 'Hooked through the nose or back'), pt('bait', 'Live pinfish or mullet')))

rig('jack_live', 'Live mullet for big jacks', 'live',
    ['15-20 lb line', '30 lb leader', '5/0-6/0 wide-gap hook', 'Live mullet 7-10 in long, or a hand-size pogy'],
    ['Lip-hook the bait on the bottom rig. Tail-hook it under the float so it swims away.', 'Use a reel that holds a lot of line.'],
    'Big jacks around Jacksonville river bridges, creeks and seawalls.', ['fs_jax_jacks'],
    sizes=[
        size('bottom', 'On the bottom', 'Deeper than about 10 ft', ['crevalle_jack'],
             ['15-20 lb main line', 'Egg sinker (weight not given) and a bead', 'Swivel, rated above 30 lb', '2 ft of 30 lb leader', '5/0-6/0 wide-gap hook', 'Live mullet or pogy, hooked in the lips'], ['fs_jax_jacks'],
             art(pt('mono', 'Main line', '15-20 lb'), cn('loop', 'Threaded on'), pt('sinker', 'Egg sinker (sliding)'), cn('loop', 'Threaded on'), pt('bead', 'Bead'), KNOT, pt('swivel', 'Swivel', **rated(30, 'SPRO Power Swivel #8 (50 lb)')), KNOT,
                 pt('mono', 'Leader', '30 lb', '2 ft'), KNOT, pt('hook', 'Wide-gap bait hook', '5/0-6/0'), cn('loop', 'Hooked through the lips'), pt('bait', 'Live mullet or pogy'))),
        size('float', 'Under a float', 'Shallow flats', [],
             ['15-20 lb main line', 'Bead and float', '36 in of 30 lb leader', '5/0-6/0 wide-gap hook', 'Live mullet or pogy, hooked near the tail'], ['fs_jax_jacks'],
             art(pt('mono', 'Main line', '15-20 lb'), cn('loop', 'Threaded on'), pt('bead', 'Bead'), cn('loop', 'Threaded on'), pt('float', 'Float'), KNOT, pt('mono', 'Leader', '30 lb', '36 in'), KNOT, pt('hook', 'Wide-gap bait hook', '5/0-6/0'), cn('loop', 'Hooked near the tail'), pt('bait', 'Live mullet or pogy'))),
    ], default='bottom')

# ---- outfits ----
tackle['setups']['sword'].update({'rod': '50-80 lb class rod', 'reel': '50 class hand crank, or an 80 class electric', 'line': '65-80 lb braid (65 lb cuts strong current better)',
    'leader': '100-150 ft wind-on of 130-300 lb mono, then about 5-6 ft of 300 lb to the hook', 'use': 'Baits near the bottom in about 1,200-1,800 ft.', 'sources': ['fs_sword_winter', 'sf_sword_panos', 'mm_stanczyk']})
tackle['setups']['big_game'].update({'leader': '130-200 lb mono in the Gulf; 300-550 lb for big lures', 'use': 'Blue marlin on big lures and rigged baits. Gulf yellowfin crews use 50-wide reels with 80-100 lb braid.', 'basis': 'sourced', 'sources': ['fs_gulf_marlin', 'sf_leaders_whitaker']})
tackle['sources'].append({'id': 'fs_yellowfin', 'type': 'magazine', 'title': 'Florida Sportsman: Yellowfin tuna tales (Canaveral and Pensacola captains)', 'url': FS + 'yellowfin-tuna-tales/398666'})
tackle['setups']['big_game']['sources'].append('fs_yellowfin')

# ---- fish ----
S = tackle['species']


def fish(i, src=(), basis='sourced', **kw):
    f = S[i]
    f.update(kw)
    f['basis'] = basis
    f['sources'] = [*src, *[x for x in f.get('sources', []) if x not in src]]


fish('swordfish', ['fs_sword_winter', 'sf_sword_panos', 'mm_stanczyk', 'fs_sword_easier'], rigs=['sword_rig', 'sword_night'],
     baits=['Bonito or dolphin belly strips', 'Large rigged squid', 'Tinker mackerel, mullet or horse ballyhoo', 'At night: live blue runner, goggle-eye or tinker mackerel'],
     focus=['Daytime: baits near the bottom in about 1,200-1,800 ft. Night: drift baits at mid-depth with lights.', 'By day most crews use a 9/0-11/0 J hook, not a circle.', 'About 90% of bites come within a quarter mile of the bottom structure you picked.'],
     variations=['Second daytime line: a bait under a buoy, held well off the bottom.', 'Electric reels make the deep drop easier.'])
fish('sailfish', ['fs_sail_circle', 'sf_winter_sails', 'sf_pitch', 'fs_sail_sight', 'mm_dredge'], rigs=['kite_bait', 'ballyhoo_circle', 'pitch_spin', 'dredge', 'sabiki'], variations=['Slow-troll live baits while king fishing.', 'Shallow, slow days in Key West: 2/0 hooks and 30 lb leader (Capt. Casey Hunt).'])
fish('white_marlin', ['sws_biscuit', 'fishtalk_ballyhoo', 'sf_pitch', 'mm_dredge'], rigs=['ballyhoo_circle', 'pitch_spin', 'dredge'], variations=['Teasers and a dredge bring them up; pitch a live goggle-eye to one that will not take the trolled bait.'])
fish('blue_marlin', ['fs_gulf_marlin', 'fs_se_marlin', 'sf_leaders_whitaker', 'mm_mackerel_pitch', 'mm_live_rig', 'mm_live_gulf'], rigs=['marlin_lure', 'marlin_pitch', 'marlin_live', 'dredge'],
     baits=['Rigged Spanish mackerel', 'Horse ballyhoo', 'Live blackfin tuna, bonito or skipjack'])
S['blue_marlin']['variations'].append('Southeast Florida light tackle: horse or medium ballyhoo on non-offset circle hooks, 30 lb mono over braid, in about 200-800 ft.')
fish('black_sea_bass', ['fs_dropper_ryals', 'fs_seabass', 'fs_chicken', 'tackleroom_seabass'], rigs=['seabass_dropper', 'seabass_jig', 'chicken'], baits=['Squid strips', 'Scented Fishbites or Gulp! strips'],
     focus=['Off Northeast Florida: December to mid April, mostly in 65-90 ft, when the water is about 60°F.', 'Two-hook rig with cut squid over rock piles, reefs and hard bottom.', 'Small fish crowd the bait: move if you only catch shorts.'])
fish('bank_sea_bass', ['fs_chicken'], basis='estimate')
fish('cubera_snapper', ['sws_cubera'], rigs=['cubera_lobster', 'grouper_slider'])
fish('atlantic_spadefish', ['fs_spadefish'], rigs=['spadefish_jelly', 'knocker_light'], baits=['Cannonball jellyfish strips', 'Small pieces of shrimp or cuttlefish'])
fish('permit', ['fs_permit_wrecks', 'fs_permit_zone', 'fs_permit_spring'], rigs=['crab_freeline', 'flats_jig'])
fish('bonefish', ['fs_flats_wading', 'fs_leaders'], rigs=['flats_jig'])
fish('yellowfin_tuna', ['sws_venice_tuna', 'sws_light_leader', 'fs_yellowfin'], rigs=['tuna_live', 'troll_lures', 'chunk', 'vertical_jig'], variations=['Chunking at night around rigs and eddy edges.', 'Canaveral: a naked ballyhoo way back, or live baits under a kite.'])
fish('african_pompano', ['fsf_african', 'cam_african'], rigs=['african_chunk', 'live_flatline', 'vertical_jig'], variations=['Islamorada: live pinfish on the bottom, 5/0 circle hook, 30 lb fluorocarbon, 40 lb braid and a 20 oz weight.'])
fish('goliath_grouper', ['fs_goliath'], rigs=['goliath_spin', 'grouper_slider'])
fish('crevalle_jack', ['fs_jax_jacks', 'sf_jacks'], rigs=['jack_live', 'topwater', 'jig_soft'], variations=['Big jacks on top: 8-12 in walking plugs on 60 lb leader and 40-60 lb braid.'])
fish('great_barracuda', ['tackleroom_cuda'])
fish('little_tunny', ['bps_bonito'], variations=['Jupiter in summer: small silver or white lures on 15 lb line and 40 lb fluorocarbon, with single hooks.'])
for g in ('bluestriped_grunt', 'french_grunt', 'tomtate', 'margate'): fish(g, ['fs_chicken'])
fish('blackfin_tuna', ['sws_light_leader'])

# ---- part text ----
parts['sources'].update({i: {'title': SRC[i][1], 'url': SRC[i][2]} for i in ('fs_sword_easier', 'mm_dredge', 'tackleroom_dredge', 'sws_cubera', 'mm_stanczyk', 'fs_spadefish', 'fs_seabass')})
parts['types']['dredge'] = {'name': 'Dredge', 'what': 'A bar with arms like an umbrella frame. Each arm pulls fish or rubber baits. It has no hooks.',
    'why': 'Under water it looks like a tight school of bait. Billfish come up to it, then see your hooked baits right behind.', 'tip': 'Keep it all the way under water. Heavier lead takes it deeper.', 'src': ['mm_dredge', 'tackleroom_dredge']}
parts['types']['dropper-loop'].setdefault('variants', []).append({'match': 'floss|top of the wind-on', 'name': 'Weight station on the leader', 'what': 'Loops of waxed rigging floss tied tightly around the wind-on leader.',
    'why': 'It gives the weight a fixed spot on the leader without cutting or knotting it.', 'tip': 'With light mono between two loops, the weight snaps off when a fish bites.', 'src': ['mm_stanczyk']})
bv = parts['types']['bait']['variants']
bv.insert(0, {'match': 'lobster', 'name': 'Live lobster', 'what': 'A whole live lobster with one hook in the head and one in the tail.', 'why': 'It is the bait captains name first for big cubera snapper. A second hook catches fish that only grab the tail.', 'tip': 'Use only lobster that is legal to have on board. Blue crab works before the season.', 'src': ['sws_cubera']})
bv.insert(1, {'match': 'jellyfish', 'name': 'Jellyfish strip', 'what': 'A strip cut from a cannonball jellyfish (jelly ball).', 'why': 'Spadefish eat jellyfish, and a strip is the easiest bait to fool them with.', 'src': ['fs_spadefish']})
bv.insert(2, {'match': 'fishbites|gulp', 'name': 'Scented strip', 'what': 'A tough man-made strip soaked in scent.', 'why': 'It stays on the hook when grunts and small fish peck at it.', 'src': ['fs_seabass']})
bv.insert(3, {'match': 'belly strip', 'name': 'Belly strip', 'what': 'A long strip of tough belly skin and meat, trimmed to a point.', 'why': 'It flutters like a live fish, and the tough skin holds up when a swordfish slashes it.', 'src': ['mm_stanczyk']})

# ---- premium versions (parts swapped by position) ----
R = prem['rigs']
del R['tackle:big_game_troll']


def sw(at, use, **kw): return {'at': [at] if isinstance(at, str) else at, 'use': use, **kw}


CH = {'use': 'chafecrimp', 'type': 'crimp', 'name': 'Crimp with chafe tubing'}
BIGJ = {'use': 'biggame'}
early = {'swap': [sw('3', 'hardmono')], 'joints': [{'at': ['3'], **CH}]}
R['tackle:sword_rig'] = {'swap': [sw('2', 'hardmono'), sw('7', 'biggame')], 'joints': [{'at': ['6'], **CH}], 'src': ['its_sword'], 'sizes': {
    'electric': {'swap': [sw('4', 'hardmono'), sw('5', 'biggame')], 'joints': [{'at': ['4'], **CH}]}, 'hand': {'swap': [sw('5', 'hardmono'), sw('6', 'biggame')], 'joints': [{'at': ['5'], **CH}]}, 'circle': early}}
R['tackle:sword_night'] = {'swap': [sw('5', 'hardmono'), sw('9', 'biggame')], 'joints': [{'at': ['8'], **CH}]}
R['tackle:ballyhoo_circle'] = {'swap': [sw('3', 'circle')], 'sizes': {'white': {'swap': [sw('2', 'fluoro'), sw('4', 'circle')]}, 'heavy': {'swap': [sw('2', 'swivelbb', size='Rated above 80 lb, e.g. SPRO #3 ball-bearing (100 lb)', label='Ball-bearing swivel'), sw('5', 'circle')]}}}
R['tackle:pitch_spin'] = {'swap': [sw('1', 'fluoro'), sw('2', 'circle')]}
kb = dict(R['tackle:kite_bait'])
R['tackle:kite_bait'] = {**kb, 'sizes': {'light': {'swap': [sw('1', 'kitering', label='Kite release clip, with a ring for the line'), sw('2', 'fluoro'), sw('3', 'circle')]}}}
R['tackle:dredge'] = {'same': 'We found no sourced upgrade for this one. The dredge swivel is already the ball-bearing kind the makers tell you not to skimp on.'}
R['tackle:marlin_lure'] = {'swap': [sw('2', 'hardmono'), sw('5', 'biggame')], 'joints': [{'at': ['1'], **CH}], 'sizes': {'gulf': {'swap': [sw('1', 'hardmono')], 'joints': [{'at': ['2'], **CH}]}}}
R['tackle:marlin_pitch'] = {'swap': [sw('1', 'hardmono')], 'joints': [{'at': ['1'], **CH}], 'sizes': {'ballyhoo': {'swap': [sw('2', 'fluoro'), sw('4', 'circle')]}}}
R['tackle:marlin_live'] = {'swap': [sw('2', 'hardmono')], 'joints': [{'at': ['1', '2'], **CH}]}
R['tackle:seabass_dropper'] = {'swap': [sw(['2b0', '4b0'], 'circle')]}
R['tackle:seabass_jig'] = {'same': 'We found no sourced upgrade for this one.'}
R['tackle:cubera_lobster'] = {'swap': [sw('1', 'threeway', size='230 lb'), sw('2', 'hardmono')], 'joints': [{'at': ['2'], **CH}]}
R['tackle:spadefish_jelly'] = {'swap': [sw('1', 'fluoro'), sw('3', 'livebait')]}
R['tackle:crab_freeline'] = {'swap': [sw('1', 'fluoro'), sw('3', 'circle')]}
R['tackle:flats_jig'] = {'swap': [sw('1', 'fluoro')]}
R['tackle:tube_lure']['swap'][0].update({'size': 'Rated above 90 lb, e.g. SPRO #3 ball-bearing (100 lb)'})
R['tackle:tuna_live'] = {'swap': [sw('1', 'fluoro'), sw('2', 'circle')]}
R['tackle:african_chunk'] = {'swap': [sw('1', 'fluoro')]}
R['tackle:goliath_spin'] = {'swap': [sw('1', 'hardmono'), sw('3', 'circle')], 'joints': [{'at': ['2'], **CH}]}
R['tackle:jack_live'] = {'swap': [sw('3', 'swivelbb', size='Rated above 30 lb, e.g. SPRO #2 ball-bearing (65 lb)', label='Ball-bearing swivel'), sw('5', 'livebait')], 'sizes': {'float': {'swap': [sw('4', 'livebait')]}}}

for p, j in ((T, tackle), (P, parts), (M, prem)):
    s = json.dumps(j, indent=1, ensure_ascii=False)
    if p is P:  # this file keeps small lists and source entries on one line
        s = re.sub(r'\{\n\s+("title": .*?),\n\s+("url": .*?)\n\s+\}', r'{ \1, \2 }', s)
        s = re.sub(r'"src": \[\n\s+([^\]]*?)\n\s+\]', lambda m: '"src": [' + re.sub(r',\n\s+', ', ', m[1]) + ']', s)
    p.write_text(s + '\n')
print(len(tackle['rigs']), 'rigs,', len(tackle['sources']), 'sources')

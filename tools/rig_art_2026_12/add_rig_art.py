#!/usr/bin/env python3
"""Add drawable, tappable rig diagrams ("art") to every rig in data/tackle.json.

    python3 -I tools/rig_art_2026_12/add_rig_art.py

Applied once on 2026-12-21; safe to re-run (it rewrites the "art" fields only). After this, edit data/tackle.json
directly and run node dev/rig-art-check.mjs.

What it writes:
  rigs.<id>.art                  { parts: [...], connections: [...] } for rigs without size options
  rigs.<id>.sizes[n].art         the same, one whole matched set per size option
Parts run top (rod end) to bottom in the order they sit on the line, in the Rig Book's format
(type, label, size, length, count, branch), so js/rig-art.js draws both kinds of rigs the same way.
connections[i] joins parts[i] to parts[i+1].

Rules (checked by dev/rig-art-check.mjs):
  - Every number in an art part's size or length must appear in that rig's (or size option's) "parts" text, so the
    drawing never says something the sourced text doesn't. The only exception is hardware matched from the
    Rig Book's sourced charts (data/rig-sizing.json), marked sizeFrom: "chart".
  - Swivels with no rating in the text get the smallest charted swivel rated at or above the heaviest line tied to
    them. Crimps get the smallest charted sleeve for the leader. Three-way swivels have no chart: they get
    "rated at least <heaviest line>".
  - Knot names are only given where the source names the knot; otherwise the joint is just "knot".
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TACKLE = ROOT / 'data/tackle.json'
SIZING = json.loads((ROOT / 'data/rig-sizing.json').read_text())


def P(type_, label, size=None, length=None, count=None, branch=None):
    p = {'type': type_, 'label': label}
    if size:
        p['size'] = size
    if length:
        p['length'] = length
    if count:
        p['count'] = count
    if branch:
        p['branch'] = {'parts': branch, 'connections': [K() for _ in branch]}
    return p


def K(name=None, type_='knot'):
    return {'type': type_, 'name': name}


def THREAD(what='sinker'):
    return K(f'Threaded ({what} slides on the line)', 'loop')


MAIN = lambda size=None, kind='mono', label='Main line': P(kind, label, size)


BAD = []


def rig(parts, joins):
    if len(joins) != len(parts) - 1:
        BAD.append(f'{[x["label"] for x in parts]}: {len(parts)} parts, {len(joins)} joints')
    return {'parts': parts, 'connections': joins}


# --- Rigs with size options: one whole set per size ------------------------------------------------------------
SIZED = {
    'fishfinder': {
        'inshore': rig([MAIN('15-20 lb', 'braid'), P('sinker', 'Egg sinker (sliding)', '1/2-1 oz'), P('swivel', 'Barrel swivel', 'about 35 lb'),
                        P('fluoro', 'Leader', '15-25 lb', '12-18 in'), P('hook', 'Short-shank hook (circle for reef fish)', '1/0-2/0')],
                       [THREAD(), K(), K(), K()]),
        'mid': rig([MAIN('30-50 lb', 'braid'), P('sinker', 'Egg sinker (sliding)', '2-4 oz'), P('swivel', 'Barrel swivel', 'about 50 lb'),
                    P('fluoro', 'Leader', '30-40 lb', '3-4 ft'), P('hook', 'Circle hook', '3/0-7/0')],
                   [THREAD(), K(), K(), K()]),
        'deep': rig([MAIN('30 lb'), P('sinker', 'Egg sinker (sliding)', '4-8 oz'), P('swivel', 'Barrel swivel', '150 lb class'),
                     P('fluoro', 'Leader', '40-50 lb', '30 ft'), P('hook', 'Octopus or circle hook', '2/0 (4/0-6/0 for bigger baits)')],
                    [THREAD(), K(), K(), K()]),
    },
    'knocker_heavy': {
        'finesse': rig([MAIN(), P('swivel', 'Swivel'), P('fluoro', 'Leader', '20-30 lb', '4-15 ft'),
                        P('sinker', 'Egg sinker (sliding on the leader)', '1/2-2 oz'), P('hook', 'Circle hook', '4/0-5/0')],
                       [K(), K(), THREAD(), K('Knot (the sinker rests on the hook eye)')]),
        'heavy': rig([MAIN(), P('swivel', 'Swivel'), P('mono', 'Leader', '60-80 lb', '20-30 ft'),
                      P('sinker', 'Egg sinker (sliding on the leader)', '4-8 oz'), P('hook', 'Circle hook', '6/0-9/0')],
                     [K(), K(), THREAD(), K('Knot (the sinker rests on the hook eye)')]),
    },
    'chicken': {
        'light': rig([P('mono', 'Main line and backbone', '30-40 lb'),
                      P('dropper-loop', 'Dropper loop', length='4-6 in', branch=[P('hook', 'Circle hook', '1/0-2/0')]),
                      P('mono', 'Backbone between droppers', length='16-18 in'),
                      P('dropper-loop', 'Dropper loop', length='4-6 in', branch=[P('hook', 'Circle hook', '1/0-2/0')]),
                      P('mono', 'Backbone'),
                      P('sinker', 'Bank sinker', '2-4 oz (up to about 8 oz on deeper reefs)')],
                     [K('Dropper loop'), K(), K('Dropper loop'), K(), K('Loop')]),
        'standard': rig([P('mono', 'Main line and backbone', '60 lb'),
                         P('three-way-swivel', 'Three-way swivel', '100 lb+', branch=[P('mono', 'Dropper', length='18 in'), P('hook', 'Circle hook', '4/0-5/0')]),
                         P('mono', 'Backbone between swivels', length='36 in'),
                         P('three-way-swivel', 'Three-way swivel', '100 lb+', branch=[P('mono', 'Dropper', length='18 in'), P('hook', 'Circle hook', '4/0-5/0')]),
                         P('sinker', 'Bank or teardrop sinker', '6-12 oz')],
                        [K(), K(), K(), K('Loop', 'loop')]),
        'heavy': rig([P('mono', 'Main line and backbone', '80 lb'),
                      P('three-way-swivel', 'Three-way swivel', '100 lb+', branch=[P('mono', 'Dropper', length='18 in'), P('hook', 'Circle hook', '6/0-8/0')]),
                      P('mono', 'Backbone between swivels', length='36 in'),
                      P('three-way-swivel', 'Three-way swivel', '100 lb+', branch=[P('mono', 'Dropper', length='18 in'), P('hook', 'Circle hook', '6/0-8/0')]),
                      P('sinker', 'Sinker (enough to hold bottom)', '12-24 oz')],
                     [K(), K(), K(), K('Loop', 'loop')]),
    },
    'grouper_slider': {
        'small_bait': rig([MAIN('100 lb'), P('sinker', 'Egg sinker (sliding)', '8 oz'), P('swivel', 'Swivel', '400 lb'),
                           P('mono', 'Leader', '100 lb', '5-6 ft'), P('hook', 'Circle hook', '5/0'),
                           P('bait', 'Live pilchard, threadfin or herring')],
                          [THREAD(), K(), K(), K(type_='crimp'), K('Hooked through the nose or back', 'loop')]),
        'big_bait': rig([MAIN('100 lb'), P('sinker', 'Egg sinker (sliding)', '10-12 oz'), P('swivel', 'Swivel', '400 lb'),
                         P('mono', 'Leader', '100 lb', '5-6 ft'), P('hook', 'Circle hook', '9/0'),
                         P('bait', 'Live pinfish, goggle-eye or blue runner (bridled)')],
                        [THREAD(), K(), K(), K(type_='crimp'), K('Bridled with Dacron or a tie-wrap', 'loop')]),
        'amberjack': rig([MAIN('150-200 lb'), P('sinker', 'Egg sinker (sliding)', '8 oz (heavier in current)'),
                          P('swivel', 'Ball-bearing swivel', '200 lb+'), P('mono', 'Leader', '200 lb', '4-12 ft'),
                          P('hook', 'Circle hook', '7/0-9/0 (12/0-14/0 for big baits)'), P('bait', 'Big live bait')],
                         [THREAD(), K(), K(), K(type_='crimp'), K('Bridled or hooked through the back', 'loop')]),
    },
    'surf_dropper': {
        'calm': rig([P('mono', 'Rig body', '20 lb', '34-40 in'),
                     P('dropper-loop', 'Snood', length='4-6 in', branch=[P('hook', 'Circle hook', '1/0-2/0')]),
                     P('mono', 'Rig body between snoods', length='18-20 in'),
                     P('dropper-loop', 'Snood', length='4-6 in', branch=[P('hook', 'Circle hook', '1/0-2/0')]),
                     P('mono', 'Rig body'), P('sinker', 'Pyramid sinker', '3 oz')],
                    [K('Dropper loop'), K(), K('Dropper loop'), K(), K(type_='clip')]),
        'rough': rig([P('mono', 'Rig body', '20 lb', '34-40 in'),
                      P('dropper-loop', 'Snood', length='4-6 in', branch=[P('hook', 'Circle hook', '3/0-5/0')]),
                      P('mono', 'Rig body between snoods', length='18-20 in'),
                      P('dropper-loop', 'Snood', length='4-6 in', branch=[P('hook', 'Circle hook', '3/0-5/0')]),
                      P('mono', 'Rig body'), P('sinker', 'Sputnik sinker', '5-6 oz')],
                     [K('Dropper loop'), K(), K('Dropper loop'), K(), K(type_='clip')]),
    },
    'live_flatline': {
        'small': rig([MAIN(), P('fluoro', 'Leader', '30 lb', '3-6 ft'), P('hook', 'Short-shank J or small circle hook', '2/0-4/0'),
                      P('bait', 'Live pilchard or sardine')], [K(), K(), K('Hooked through the nose', 'loop')]),
        'big': rig([MAIN(), P('fluoro', 'Leader', '50 lb', '3-6 ft'), P('hook', 'Live-bait or circle hook', '5/0'),
                    P('bait', 'Live goggle-eye, runner or big sardine')], [K(), K(), K('Hooked through the nose or back', 'loop')]),
    },
    'deep_drop_tandem': {
        'hand': rig([MAIN('50-80 lb', 'braid'), P('mono', 'Leader with two dropper loops', '80-100 lb', '10-12 ft'),
                     P('dropper-loop', 'Dropper loop', branch=[P('hook', 'Circle hook with a glow squid skirt', '8/0')]),
                     P('mono', 'Leader'),
                     P('dropper-loop', 'Dropper loop', branch=[P('hook', 'Circle hook with a glow squid skirt', '8/0')]),
                     P('mono', 'Leader'), P('sinker', 'Ball or bank sinker', '16-36 oz')],
                    [K(), K('Dropper loop'), K(), K('Dropper loop'), K(), K("Surgeon's loop", 'loop')]),
        'electric': rig([MAIN('80-130 lb', 'braid'), P('light', 'Deep-drop light'), P('mono', 'Backbone', '130-200 lb'),
                         P('dropper-loop', 'Dropper loop', branch=[P('hook', 'Circle hook', '8/0-9/0')]),
                         P('mono', 'Backbone between droppers', length='18-24 in'),
                         P('dropper-loop', 'Dropper loop', branch=[P('hook', 'Circle hook', '8/0-9/0')]),
                         P('mono', 'Backbone between droppers', length='18-24 in'),
                         P('dropper-loop', 'Dropper loop', branch=[P('hook', 'Circle hook', '8/0-9/0')]),
                         P('mono', 'Backbone'), P('sinker', 'Drop weight', '2-6 lb')],
                        [K(type_='clip'), K(type_='clip'), K('Dropper loop'), K(), K('Dropper loop'), K(), K('Dropper loop'), K(), K(type_='loop')]),
        'heavy': rig([MAIN('80 lb', 'braid', 'Hollow-core braid main line'), P('mono', 'Wind-on leader', '150 lb'),
                      P('light', 'Flashing light'), P('mono', 'Backbone', '300 lb'),
                      P('three-way-swivel', 'Three-way swivel', branch=[P('hook', 'Circle hook', '9/0')]),
                      P('mono', 'Backbone between swivels', length='20 in'),
                      P('three-way-swivel', 'Three-way swivel', branch=[P('hook', 'Circle hook', '9/0')]),
                      P('mono', 'Backbone between swivels', length='20 in'),
                      P('three-way-swivel', 'Three-way swivel', branch=[P('hook', 'Circle hook', '9/0')]),
                      P('mono', 'Backbone between swivels', length='20 in'),
                      P('three-way-swivel', 'Three-way swivel', branch=[P('hook', 'Circle hook', '9/0')]),
                      P('sinker', 'Drop weight', '3-8 lb')],
                     [K('Spliced wind-on', 'loop'), K(type_='clip'), K(type_='clip'), K(), K(), K(), K(), K(), K(), K(), K(type_='loop')]),
    },
}

# --- Rigs without size options ---------------------------------------------------------------------------------
PLAIN = {
    'sabiki': rig([MAIN(), P('swivel', 'Swivel at the top of the sabiki'), P('sabiki', 'Sabiki bait rig (sized to the bait)'),
                   P('sinker', 'Bank or bell sinker', '1-3 oz')], [K(type_='clip'), K(type_='clip'), K('Bottom loop', 'loop')]),
    'knocker_light': rig([MAIN(), P('fluoro', 'Leader', '20-30 lb', '10-18 in'), P('sinker', 'Small egg sinker (sliding on the leader)', '1/2-2 oz'),
                          P('hook', 'Short strong hook (circle for reef fish)', '1/0-2/0')],
                         [K(), THREAD(), K('Knot (the sinker rests on the hook eye)')]),
    'long_leader_3way': rig([MAIN(), P('three-way-swivel', 'Three-way swivel (or a big snap swivel)',
                                       branch=[P('fluoro', 'Leader', '40 lb', '10-30 ft'), P('hook', 'Short-shank J or circle hook (circle where required)', '6/0')]),
                             P('mono', 'Short sinker arm'), P('sinker', 'Bank or teardrop sinker')],
                            [K(), K(), K(type_='loop')]),
    'chum_freeline': rig([MAIN(), P('fluoro', 'Leader (or none for finicky fish)', '15-20 lb', 'up to 10 ft'),
                          P('hook', 'Live-bait hook (or a small jig head)', 'No. 1-2 (or a 1/16-1/4 oz jig head)')], [K(), K()]),
    'popping_cork': rig([MAIN(), P('float', 'Popping cork'), P('fluoro', 'Leader', '20 lb', '2-4 ft'),
                         P('sinker', 'Split shot, about 8 in above the hook', '1/16-1/4 oz'), P('hook', 'Live-bait hook (or a jig head and soft plastic)', '3/0'),
                         P('bait', 'Live shrimp')],
                        [K(type_='clip'), K(type_='clip'), K('Pinched on', 'loop'), K(), K('Hooked under the horn', 'loop')]),
    'jig_soft': rig([MAIN(), P('fluoro', 'Leader', '20-25 lb'), P('jig', 'Jig head', '1/8-3/8 oz (up to 1 oz in current)'),
                     P('lure', 'Soft plastic (paddle tail, shrimp or curly tail)', '3-5 in')], [K(), K('Loop knot'), K('Threaded on', 'loop')]),
    'weedless_spoon': rig([MAIN(), P('fluoro', 'Leader', '20 lb'), P('snap-swivel', 'Quality snap swivel'), P('jig', 'Weedless spoon', '1/8-1/4 oz')],
                          [K(), K(), K(type_='clip')]),
    'jupiter': rig([MAIN(), P('swivel', 'Upper swivel'), P('mono', 'Short piece of line'), P('sinker', 'Egg sinker (held between two swivels)'),
                    P('swivel', 'Lower swivel'), P('fluoro', 'Leader', length='18 in'), P('hook', 'Circle hook'), P('bait', 'Live bait, nose-hooked')],
                   [K(), K(), THREAD(), K(), K(), K(), K('Nose-hooked', 'loop')]),
    'float_live': rig([MAIN(), P('float', 'Small streamlined float'), P('fluoro', 'Leader', length='about 3 ft'), P('hook', 'Circle hook'),
                       P('bait', 'Live bait')], [K(type_='clip'), K(), K(), K('Hooked through the nose or back', 'loop')]),
    'pompano_jig': rig([MAIN('8-10 lb'), P('fluoro', 'Leader', 'no heavier than 20 lb'), P('jig', 'Pompano jig', '1/4 oz')], [K(), K('Loop knot')]),
    'kingfish_stinger': rig([MAIN(), P('swivel', 'Small black barrel swivel'),
                             P('wire', 'Single-strand wire leader (coffee or brown)', 'No. 3-4', 'about 3 ft'),
                             P('hook', 'Live-bait nose hook', '2/0 (or a 3/0 single)'), P('wire', 'Stinger wire', length='4-5 in'),
                             P('hook', 'Treble stinger', 'No. 4 4X'), P('bait', 'Live bait (stinger just behind the dorsal fin)')],
                            [K(), K('Haywire twist'), K('Haywire twist'), K('Haywire twist'), K('Haywire twist'), K('Stinger in the back', 'loop')]),
    'drift_wire': rig([MAIN(), P('sinker', 'Egg sinker if you need depth (none for kings)', '1/4-1/2 oz'),
                       P('swivel', 'Swivel (stops the sinker)'), P('wire', 'Short light wire trace', 'about 40 lb'),
                       P('hook', 'Live-bait hook', '2/0-5/0'), P('bait', 'Live bait')],
                      [THREAD(), K(), K('Haywire twist'), K('Haywire twist'), K('Nose-hooked', 'loop')]),
    'ballyhoo_troll': rig([MAIN(), P('swivel', 'Swivel'), P('mono', 'Leader', '60-100 lb', '6 ft'), P('lure', 'Sea witch or skirt (optional)'),
                           P('sinker', 'Egg sinker under the chin', '1/2 oz'),
                           P('hook', 'J-hook with a copper-wire pin (or a circle hook on 60 lb for sailfish)', '6/0-8/0'),
                           P('bait', 'Medium ballyhoo')],
                          [K(), K(), K('Threaded on', 'loop'), K('Threaded on', 'loop'), K(type_='crimp'), K('Rigged in the bait', 'loop')]),
    'troll_lures': rig([MAIN(), P('lure', 'Bird teaser ahead of the lure'), P('mono', 'Leader', '60-100 lb'),
                        P('lure', 'Feather, small chugger or skirt'), P('hook', 'Hook')],
                       [K(), K(), K('Threaded on', 'loop'), K(type_='crimp')]),
    'hst_wahoo': rig([MAIN(), P('snap-swivel', 'Ball-bearing snap swivel', '300 lb'), P('mono', 'Shock leader', '300 lb', '24 ft'),
                      P('trolling-lead', 'In-line weight', '32-64 oz'), P('wire', 'Cable leader', '275 lb', '6 ft'),
                      P('lure', 'Chrome-head skirted lure'), P('hook', 'Two hooks on 900 lb cable, taped in line', '10/0', count=2)],
                     [K(), K(type_='clip'), K(type_='crimp'), K(type_='crimp'), K('Threaded through the lure', 'loop'), K(type_='crimp')]),
    'kite_bait': rig([MAIN(), P('release-clip', 'Kite release clip'), P('sinker', 'Weight above the leader (by bait position)', '1/2-1 oz'),
                      P('swivel', 'Swivel'), P('fluoro', 'Leader', '40 lb', '15 ft'), P('hook', 'Circle hook, bridled with a small rubber band', '6/0'),
                      P('bait', 'Live bait')],
                     [K(type_='clip'), K(type_='clip'), K(), K(), K(), K('Bridled', 'loop')]),
    'chunk': rig([MAIN(), P('mono', 'Leader (or lighter fluorocarbon for blackfin)', '80-130 lb', '3-4 ft'),
                  P('hook', 'Hook (long shank for toothy fish)', '4/0-6/0'), P('bait', 'Chunk of bonito, sardine or ballyhoo', '2-3 in')],
                 [K(), K(), K('Hooked through the chunk', 'loop')]),
    'vertical_jig': rig([MAIN(), P('fluoro', 'Leader', '40-80 lb'), P('assist-hook', 'Assist hooks on the top'),
                         P('jig', 'Metal jig (butterfly or slow-pitch jig for amberjack)', '2-6 oz')],
                        [K(), K('Split ring', 'clip'), K('Split ring', 'clip')]),
    'bucktail': rig([MAIN(), P('fluoro', 'Leader', '50-80 lb'), P('jig', 'Bucktail jig', '2-4 oz'), P('lure', 'Soft tail (adds action)')],
                    [K(), K('Loop knot'), K('Threaded on', 'loop')]),
    'live_eel': rig([MAIN(), P('fluoro', 'Leader', '50-80 lb'), P('hook', 'Circle hook'), P('bait', 'Live eel')],
                    [K(), K(), K('Hooked through the lips', 'loop')]),
    'spoon_spanish': rig([MAIN('10 lb'), P('mono', 'Leader', '30-40 lb', '14-20 in'), P('wire', 'Lightest single-strand wire', length='short piece'),
                          P('jig', 'Spoon (Kastmaster, Krocodile or Clarkspoon)', '5/8 oz, or a size 0-1 Clarkspoon')],
                         [K('Knot (no swivels)'), K(), K('Haywire twist')]),
    'deep_drop_unused': None,
    'sword_rig': rig([MAIN(), P('sinker', 'Breakaway sinker (sled or lead tied on with 12 lb mono)'),
                      P('light', 'Strobe light', length='5 ft above the hook'), P('mono', 'Leader', '250 lb', '15 ft'),
                      P('hook', 'Circle hook', '18/0'), P('bait', 'Big rigged squid (or a belly strip)')],
                     [K('Breaks off on the bite', 'clip'), K(type_='clip'), K(type_='crimp'), K(type_='crimp'), K('Rigged in the bait', 'loop')]),
    'shark_circle': rig([MAIN(), P('swivel', 'Swivel'), P('wire', 'Cable or wire leader'), P('hook', 'Non-offset, non-stainless circle hook'),
                         P('bait', 'Fresh cut bait (mullet, ladyfish, bonito)')],
                        [K(), K(type_='crimp'), K(type_='crimp'), K('Hooked through the chunk', 'loop')]),
    'tarpon_live': rig([MAIN(kind='braid', label='Braided or Dacron main line'), P('swivel', 'Swivel'),
                        P('mono', 'Leader', '100-130 lb', 'about 11 ft'), P('hook', 'Strong forged hook (circle hooks hurt fish less)'),
                        P('bait', 'Live bait')],
                       [K(), K(), K(), K('Hooked through the nose or back', 'loop')]),
    'crab_freeline': rig([MAIN(), P('sinker', 'Split shot (only if needed to get down)'), P('hook', 'Strong short-shank hook or circle hook', '1/0-3/0'),
                          P('bait', 'Small live crab')],
                         [K('Pinched on', 'loop'), K(), K('Hooked through the corner of the shell', 'loop')]),
    'jighead_shrimp': rig([MAIN('12 lb', label='Main line (spinning gear)'), P('fluoro', 'Leader', '20 lb', '18 in'), P('jig', 'Jig head', '1/2 oz'),
                           P('bait', 'Fresh shrimp tail or live shrimp')], [K(), K(), K('Threaded on', 'loop')]),
    'shrimp_float': rig([MAIN('12 lb mono or 20 lb braid'), P('float', 'Float'), P('fluoro', 'Leader', length='at least 3 ft'),
                         P('hook', 'Circle hook, slightly bent out', '2/0'), P('bait', 'Live shrimp')],
                        [K(type_='clip'), K(), K(), K('Hooked under the horn', 'loop')]),
    'topwater': rig([MAIN(), P('fluoro', 'Leader (heavier for jacks and big fish)', '30-40 lb'), P('lure', 'Walk-the-dog plug or popper')],
                    [K(), K('Loop knot')]),
    'tube_lure': rig([MAIN(), P('swivel', 'Swivel'), P('wire', 'Single-strand wire leader'), P('lure', 'Surgical tube lure (or a big spoon)')],
                     [K(), K('Haywire twist'), K('Haywire twist')]),
    'cut_bait_bottom': rig([MAIN(), P('sinker', 'Egg sinker (sliding)'), P('swivel', 'Swivel'), P('fluoro', 'Leader'), P('hook', 'Circle hook'),
                            P('bait', 'Halved or quartered blue crab, clipped shrimp or clams')],
                           [THREAD(), K(), K(), K(), K('Hooked through the bait', 'loop')]),
    'big_game_troll': rig([MAIN(), P('mono', 'Wind-on leader', '200-400 lb'), P('lure', 'Large skirted lure (or a rigged ballyhoo)'),
                           P('hook', 'Hook (circle hooks on natural baits)')],
                          [K('Spliced wind-on', 'loop'), K('Threaded through the lure', 'loop'), K(type_='crimp')]),
}
PLAIN.pop('deep_drop_unused')

# --- Matching hardware from the Rig Book's sourced charts ----------------------------------------------------
LB = re.compile(r'(\d[\d,]*)\s*(?:-\s*(\d[\d,]*))?\s*lb')
LINES = {'braid', 'mono', 'fluoro', 'wire', 'lead-core'}


def max_lb(p):
    """Heaviest lb in a line part's size ('30-40 lb' -> 40)."""
    if not p or p.get('type') not in LINES or not p.get('size'):
        return None
    m = [int((b or a).replace(',', '')) for a, b in LB.findall(p['size'])]
    return max(m) if m else None


def lb_of(s):
    m = re.match(r'\s*(\d+)', s or '')
    return int(m.group(1)) if m else None


def swivel_for(kind, need):
    """Smallest charted swivel of a kind rated at or above `need` lb."""
    want = {'swivel': ('barrel (power swivel)', 'SPRO Power Swivel'),
            'ball': ('ball-bearing (welded rings)', 'SPRO'),
            'snap-swivel': ('snap (ball-bearing w/ coastlock snap)', 'Mustad DLT08')}[kind]
    rows = [s for s in SIZING['swivels'] if (s['type'], s['brand']) == want and lb_of(s['lbTest']) and lb_of(s['lbTest']) >= need]
    if not rows:  # past the brand's chart: use any charted swivel strong enough
        rows = [s for s in SIZING['swivels'] if lb_of(s['lbTest']) and lb_of(s['lbTest']) >= need and 'split' not in s['type']]
    s = min(rows, key=lambda s: lb_of(s['lbTest']))
    return f"Rated at least {need} lb, e.g. {s['brand']} {s['swivelSize']} ({s['lbTest']})"


def crimp_for(leader):
    """Smallest charted sleeve for this leader (Jinkai for mono and fluoro, AFW for cable)."""
    need = max_lb(leader)
    if need is None:
        return None
    cable = leader['type'] == 'wire'
    brand = 'AFW' if cable else 'Jinkai'
    line = 'cable' if cable else 'mono'
    best = None
    for c in SIZING['crimps']:
        if c['line'] != line or c['brand'] != brand:
            continue
        nums = [int(x) for x in re.findall(r'\d+', c['lbRange'].split('(')[0])]
        lo, hi = (0, nums[0]) if c['lbRange'].startswith('up to') else (nums[0], nums[-1])
        if hi >= need and (best is None or hi < best[0]):
            best = (hi, c)
    if not best:
        return None
    c = best[1]
    return f"{c['sleeve']} {c['sleeveType']} sleeve for {need} lb {'cable' if cable else 'mono/fluoro'}"


def neighbours(parts, i):
    out = [parts[j] for j in (i - 1, i + 1) if 0 <= j < len(parts)]
    br = parts[i].get('branch')
    if br and br['parts']:
        out.append(br['parts'][0])
    return out


def match(art):
    """Fill swivel ratings and crimp sleeves from the charts (marked sizeFrom: chart)."""
    parts = art['parts']
    for i, p in enumerate(parts):
        t = p['type']
        if t in ('swivel', 'snap-swivel', 'three-way-swivel') and not p.get('size'):
            need = max([x for x in (max_lb(n) for n in neighbours(parts, i)) if x] or [0])
            if need:
                if t == 'three-way-swivel':
                    p['size'] = f'Rated at least {need} lb (no three-way chart: match the heaviest line on it)'
                else:
                    kind = 'ball' if re.search(r'ball', p['label'], re.I) else t
                    p['size'] = swivel_for(kind, need)
                p['sizeFrom'] = 'chart'
    for i, c in enumerate(art['connections']):
        if c['type'] == 'crimp' and not c.get('size'):
            # the line being crimped: the part just above or below, else the nearest line above (a crimp under a
            # lure or sinker that slides on the leader is still on that leader); hooks "on 900 lb cable" say so
            below = parts[i + 1]
            m = re.search(r'(\d+) lb cable', below.get('label', ''))
            if m:
                leader = {'type': 'wire', 'size': f'{m.group(1)} lb'}
            else:
                leader = next((x for x in [parts[i], below] + parts[i - 1::-1] if x['type'] in LINES and max_lb(x)), None) if i else None
                if leader is None and parts[i]['type'] in LINES and max_lb(parts[i]):
                    leader = parts[i]
            sleeve = crimp_for(leader) if leader else None
            if sleeve:
                c['size'] = sleeve
                c['sizeFrom'] = 'chart'
            if not c.get('name'):
                c['name'] = 'Crimp'


def main():
    if BAD:
        raise SystemExit('connections must be one fewer than parts:\n  ' + '\n  '.join(BAD))
    kb = json.loads(TACKLE.read_text())
    done = 0
    for rid, r in kb['rigs'].items():
        if r.get('sizes'):
            sets = SIZED.get(rid)
            if not sets:
                raise SystemExit(f'{rid}: has sizes but no art in SIZED')
            for s in r['sizes']:
                if s['id'] not in sets:
                    raise SystemExit(f'{rid}: no art for size {s["id"]}')
                s['art'] = json.loads(json.dumps(sets[s['id']]))
                match(s['art'])
            r.pop('art', None)
        else:
            if rid not in PLAIN:
                raise SystemExit(f'{rid}: no art in PLAIN')
            r['art'] = json.loads(json.dumps(PLAIN[rid]))
            match(r['art'])
        done += 1
    extra = (set(SIZED) | set(PLAIN)) - set(kb['rigs'])
    if extra:
        raise SystemExit(f'art for unknown rigs: {sorted(extra)}')
    TACKLE.write_text(json.dumps(kb, indent=1, ensure_ascii=False) + '\n')
    print(f'art written for {done} rigs')


if __name__ == '__main__':
    main()

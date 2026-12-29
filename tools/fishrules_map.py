"""Which FWC page (and which block on it) holds the rules for each fish in the app.

Edit this file when FWC renames a block or the app adds a fish. Keys are the species ids
in data/hotspot-rules.json.

  page      FWC slug under https://myfwc.com/fishing/saltwater/recreational/<page>/
  match     regex tested against "section | item | sub" of each parsed block (case-insensitive);
            every matching block is used. Leave out to use every block with a size, bag or season.
  regional  True when FWC splits the rules by management region (redfish, snook, trout)
  kind      'unregulated' (default FWC bag limit), 'shark' (shark groups), 'hms_only'
            (FWC defers to federal HMS rules)
  noaa      names to look up in the NOAA seasonal-closure tables ({'atlantic': [...], 'gulf': [...]})
  hms       key into HMS_CURATED below (federal Atlantic HMS limits)
  yearly    True when the agency sets the season again every year though the page gives plain dates: after
            this year's dates the app says "not announced" instead of repeating them
  terms     {coast: [text, url, short, links]} what you must have before you may keep one while it is open (our words, from
            that page). short and links are optional: one line, and [label, url] of what to do, the first one first
  federal_closed  True when the page says all federal waters are closed in words the season reader can't see
  words     extra words that identify this fish in FWC executive orders and NOAA bulletins
"""
import re

FWC_BASE = 'https://myfwc.com/fishing/saltwater/recreational/'

SPECIES = {
    # ---- offshore pelagics ----
    'dolphinfish': {'page': 'dolphinfish', 'words': ['dolphin', 'mahi']},
    'wahoo': {'page': 'wahoo'},
    'sailfish': {'page': 'billfish-tuna', 'match': r'\|\s*sailfish', 'hms': 'sailfish'},
    'blue_marlin': {'page': 'billfish-tuna', 'match': r'\|\s*blue marlin', 'hms': 'blue_marlin', 'words': ['marlin', 'billfish']},
    'white_marlin': {'page': 'billfish-tuna', 'match': r'\|\s*white marlin', 'hms': 'white_marlin', 'words': ['marlin', 'billfish']},
    'swordfish': {'page': 'billfish-tuna', 'match': r'\|\s*swordfish', 'hms': 'swordfish'},
    'yellowfin_tuna': {'page': 'billfish-tuna', 'match': r'yellowfin', 'kind': 'hms_only', 'hms': 'yellowfin_tuna', 'words': ['tuna']},
    'bigeye_tuna': {'page': 'billfish-tuna', 'match': r'bigeye', 'kind': 'hms_only', 'hms': 'bigeye_tuna', 'words': ['tuna']},
    'skipjack_tuna': {'page': 'billfish-tuna', 'match': r'bluefin\*?, bigeye', 'kind': 'hms_only', 'hms': 'skipjack_tuna', 'words': ['tuna']},
    'bluefin_tuna': {'page': 'billfish-tuna', 'match': r'bluefin', 'kind': 'hms_only', 'hms': 'bluefin_tuna', 'words': ['tuna']},
    'blackfin_tuna': {'page': 'billfish-tuna', 'match': r'\|\s*blackfin tuna'},
    'little_tunny': {'page': 'billfish-tuna', 'match': r'little tunny', 'words': ['bonito']},
    'king_mackerel': {'page': 'king-mackerel', 'noaa': {'gulf': ['King Mackerel']}, 'words': ['kingfish']},
    'spanish_mackerel': {'page': 'spanish-mackerel', 'noaa': {'gulf': ['Spanish Mackerel']}},
    'cero': {'page': 'unregulated', 'kind': 'unregulated'},
    'cobia': {'page': 'cobia', 'noaa': {'gulf': ['Cobia']}},
    'bluefish': {'page': 'bluefish'},
    'crevalle_jack': {'page': 'unregulated', 'kind': 'unregulated'},
    'tripletail': {'page': 'tripletail'},
    'great_barracuda': {'page': 'barracuda'},
    'rainbow_runner': {'page': 'unregulated', 'kind': 'unregulated'},
    'blue_runner': {'page': 'unregulated', 'kind': 'unregulated'},
    # ---- sharks ----
    'blacktip_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'blacktip', 'hms': 'shark_other'},
    'spinner_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'spinner', 'hms': 'shark_other'},
    'bull_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'bull', 'hms': 'shark_other'},
    'atlantic_sharpnose_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'atlantic sharpnose', 'hms': 'shark_sharpnose'},
    'bonnethead': {'page': 'sharks', 'kind': 'shark', 'shark': 'bonnethead', 'hms': 'shark_bonnethead'},
    'tiger_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'tiger shark', 'hms': 'shark_other'},
    'shortfin_mako': {'page': 'sharks', 'kind': 'shark', 'shark': 'shortfin mako', 'hms': 'shark_mako'},
    'great_hammerhead': {'page': 'sharks', 'kind': 'shark', 'shark': 'great hammerhead', 'hms': 'shark_hammerhead'},
    'lemon_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'lemon', 'hms': 'shark_other'},
    # ---- snappers ----
    'red_snapper': {'page': 'snappers', 'match': r'\|\s*red\s*\|', 'noaa': {'atlantic': ['Red Snapper'], 'gulf': ['Red Snapper']},
                    'yearly': True, 'terms': {'atlantic': [
                        # read on FWC's page 2026-12-24; read it again when FWC announces the next season
                        'Atlantic side: only on a trip you declared in FWC\'s Atlantic Red Snapper Reporting System before leaving the dock. '
                        'Everyone 16 and older declares, except paying customers on a charter. Private anglers also need a saltwater license '
                        'and the free State Reef Fish Angler sign-up, unless exempt. Carry a copy of the Exempted Fishing Permit. Reporting your '
                        'catch afterward is asked for, not required. If you did not declare the trip, you may not keep red snapper.',
                        FWC_BASE + 'atlantic-red-snapper/', 'Only if you declare the trip with FWC before you leave the dock.',
                        [['Declare your trip', 'https://app.myfwc.com/crossdoi/EFP/'],
                         ['Permit copy to carry', 'https://www.fisheries.noaa.gov/s3/2026-09/fwc-efp_09212026.pdf'],
                         ['State Reef Fish Angler sign-up', FWC_BASE + 'state-reef-fish-survey/']]]},
                    'extra_links': [['FWC Atlantic red snapper season', FWC_BASE + 'atlantic-red-snapper/']]},
    'vermilion_snapper': {'page': 'snappers', 'match': r'\|\s*vermilion', 'noaa': {'gulf': ['Vermilion Snapper']}, 'words': ['beeliner']},
    'gray_snapper': {'page': 'snappers', 'match': r'\|\s*gray', 'noaa': {'gulf': ['Gray Snapper']}, 'words': ['mangrove snapper']},
    'mutton_snapper': {'page': 'snappers', 'match': r'\|\s*mutton', 'noaa': {'gulf': ['Mutton Snapper']}},
    'yellowtail_snapper': {'page': 'snappers', 'match': r'\|\s*yellowtail', 'noaa': {'gulf': ['Yellowtail Snapper']}},
    'lane_snapper': {'page': 'snappers', 'match': r'\|\s*lane', 'noaa': {'gulf': ['Lane Snapper']}},
    'cubera_snapper': {'page': 'snappers', 'match': r'\|\s*cubera', 'noaa': {'gulf': ['Cubera Snapper']}},
    'silk_snapper': {'page': 'snappers', 'match': r'\|[^|]*\bsilk\b', 'noaa': {'gulf': ['Mid-water snapper']}},
    'queen_snapper': {'page': 'snappers', 'match': r'\|[^|]*\bqueen\b', 'noaa': {'gulf': ['Mid-water snapper']}},
    'blackfin_snapper': {'page': 'snappers', 'match': r'\|[^|]*\bblackfin\b', 'noaa': {'gulf': ['Mid-water snapper']}},
    # ---- groupers and other reef fish ----
    'gag': {'yearly': True, 'page': 'groupers', 'match': r'\|\s*gag\s*\|', 'noaa': {'atlantic': ['Gag'], 'gulf': ['Gag']}},
    'red_grouper': {'page': 'groupers', 'match': r'\|\s*red\s*\|', 'noaa': {'atlantic': ['Red Grouper'], 'gulf': ['Red Grouper']}},
    'black_grouper': {'page': 'groupers', 'match': r'\|\s*black\s*\|', 'noaa': {'atlantic': ['Black Grouper'], 'gulf': ['Shallow-water grouper']}},
    'scamp': {'page': 'groupers', 'match': r'\|\s*scamp\s*\|', 'noaa': {'atlantic': ['Scamp'], 'gulf': ['Shallow-water grouper']}},
    'yellowfin_grouper': {'page': 'groupers', 'match': r'\|\s*yellowfin\s*\|', 'noaa': {'atlantic': ['Shallow Water Grouper'], 'gulf': ['Shallow-water grouper']}},
    'red_hind': {'page': 'groupers', 'match': r'red hind', 'noaa': {'atlantic': ['Shallow Water Grouper']}},
    'rock_hind': {'page': 'groupers', 'match': r'rock hind', 'noaa': {'atlantic': ['Shallow Water Grouper']}},
    'snowy_grouper': {'page': 'groupers', 'match': r'\|\s*snowy\s*\|', 'noaa': {'atlantic': ['Snowy Grouper'], 'gulf': ['Deep water grouper']}},
    'yellowedge_grouper': {'page': 'groupers', 'match': r'yellowedge', 'noaa': {'gulf': ['Deep water grouper']}},
    # groupers with rules but no hot spots of their own: the grouper guide shows them (data/guides/grouper.json)
    'warsaw_grouper': {'page': 'groupers', 'match': r'warsaw', 'noaa': {'gulf': ['Deep water grouper']}},
    'speckled_hind': {'page': 'groupers', 'match': r'speckled hind', 'noaa': {'gulf': ['Deep water grouper']}, 'words': ['kitty mitchell']},
    'misty_grouper': {'page': 'groupers', 'match': r'misty'},
    'yellowmouth_grouper': {'page': 'groupers', 'match': r'yellowmouth', 'noaa': {'atlantic': ['Shallow Water Grouper'], 'gulf': ['Shallow-water grouper']}},
    'coney': {'page': 'groupers', 'match': r'coney', 'noaa': {'atlantic': ['Shallow Water Grouper']}},
    'nassau_grouper': {'page': 'groupers', 'match': r'nassau', 'prohibited': True},
    'goliath_grouper': {'page': 'goliath', 'match': r'goliath harvest program', 'noaa': {'gulf': ['Goliath Grouper']}, 'federal_closed': True,
                        'terms': {'atlantic': ['Only with an FWC goliath permit and tag, won in a yearly lottery. Everyone else must release goliath right away.', FWC_BASE + 'goliath/'],
                                  'gulf': ['Only with an FWC goliath permit and tag, won in a yearly lottery. Everyone else must release goliath right away.', FWC_BASE + 'goliath/']},
                        'note': 'Harvest only with an FWC goliath permit and tag (a yearly lottery). Everyone else must release goliath right away.'},
    'greater_amberjack': {'page': 'amberjack', 'match': r'greater amberjack', 'noaa': {'atlantic': ['Greater Amberjack'], 'gulf': ['Greater Amberjack']}},
    'banded_rudderfish': {'page': 'amberjack', 'match': r'banded rudderfish', 'noaa': {'gulf': ['Jacks Complex']}},
    'almaco_jack': {'page': 'unregulated', 'kind': 'unregulated', 'noaa': {'gulf': ['Jacks Complex']},
                    'note': 'FWC lists almaco jack as an "unregulated species" in state waters. Federal reef fish limits can apply offshore.'},
    'gray_triggerfish': {'page': 'triggerfish', 'noaa': {'gulf': ['Gray Triggerfish']}},
    'queen_triggerfish': {'page': 'unregulated', 'kind': 'unregulated',
                          'note': 'Queen triggerfish has no FWC page of its own. Federal snapper-grouper limits can apply offshore.'},
    'hogfish': {'page': 'hogfish', 'noaa': {'atlantic': ['Hogfish'], 'gulf': ['Hogfish']}},
    'black_sea_bass': {'page': 'black-sea-bass'},
    'red_porgy': {'page': 'red-porgy', 'noaa': {'atlantic': ['Red Porgy']}},
    'golden_tilefish': {'page': 'tilefish', 'match': r'golden', 'noaa': {'atlantic': ['Golden Tilefish'], 'gulf': ['Tilefish']}},
    'blueline_tilefish': {'page': 'tilefish', 'match': r'blueline', 'noaa': {'atlantic': ['Blueline Tilefish'], 'gulf': ['Tilefish']}},
    'white_grunt': {'page': 'unregulated', 'kind': 'unregulated',
                    'note': 'Federal snapper-grouper aggregate limits can apply to grunts offshore in the Atlantic.'},
    'atlantic_spadefish': {'page': 'unregulated', 'kind': 'unregulated'},
    'lionfish': {'page': 'lionfish'},
    'african_pompano': {'page': 'permit', 'match': r'african pompano'},
    # ---- inshore and surf ----
    'common_snook': {'page': 'snook', 'regional': True},
    'red_drum': {'page': 'red-drum', 'regional': True, 'words': ['redfish']},
    'spotted_seatrout': {'page': 'spotted-seatrout', 'regional': True, 'words': ['trout']},
    'tarpon': {'page': 'tarpon'},
    'bonefish': {'page': 'bonefish', 'kind': 'release_only'},
    'permit': {'page': 'permit', 'match': r'\|\s*permit', 'regional': True},
    'florida_pompano': {'page': 'permit', 'match': r'florida pompano'},
    'sheepshead': {'page': 'sheepshead'},
    'black_drum': {'page': 'black-drum'},
    'southern_flounder': {'page': 'flounder'},
    'gulf_flounder': {'page': 'flounder'},
    'weakfish': {'page': 'weakfish'},
    'sand_seatrout': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['white trout'],
                      'note': 'Sand seatrout has no FWC page of its own. Weakfish rules apply to weakfish only, so check ID.'},
    'southern_kingfish': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['whiting']},
    'gulf_kingfish': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['whiting']},
    'northern_kingfish': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['whiting']},
    'ladyfish': {'page': 'unregulated', 'kind': 'unregulated'},
    'striped_mullet': {'page': 'mullet', 'words': ['mullet']},
    'atlantic_croaker': {'page': 'spot-croaker', 'words': ['croaker']},
    'spot': {'page': 'spot-croaker'},
    # ---- added with the region fish lists (PR #29 port, Dec 21). FWC has no page of its own for most of these,
    # so the "unregulated species" default applies; the daily job reports any that it can't read. ----
    'pinfish': {'page': 'unregulated', 'kind': 'unregulated'},
    'pigfish': {'page': 'unregulated', 'kind': 'unregulated'},
    'spottail_pinfish': {'page': 'unregulated', 'kind': 'unregulated'},
    'silver_perch': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['yellowtail']},
    'hardhead_catfish': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['catfish']},
    'gafftopsail_catfish': {'page': 'unregulated', 'kind': 'unregulated', 'words': ['catfish']},
    'sand_perch': {'page': 'unregulated', 'kind': 'unregulated'},
    'tomtate': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper aggregate limits can apply to grunts offshore in the Atlantic.'},
    'bluestriped_grunt': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper aggregate limits can apply to grunts offshore in the Atlantic.'},
    'french_grunt': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper aggregate limits can apply to grunts offshore in the Atlantic.'},
    'margate': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper aggregate limits can apply to grunts offshore in the Atlantic.'},
    'whitebone_porgy': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper limits can apply to porgies offshore in the Atlantic.'},
    'knobbed_porgy': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper limits can apply to porgies offshore in the Atlantic.'},
    'jolthead_porgy': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper limits can apply to porgies offshore in the Atlantic.'},
    'bank_sea_bass': {'page': 'unregulated', 'kind': 'unregulated',
                      'note': 'Federal snapper-grouper limits can apply offshore in the Atlantic. Black sea bass rules apply to black sea bass only, so check ID.'},
    'bar_jack': {'page': 'unregulated', 'kind': 'unregulated', 'note': 'Federal snapper-grouper jack limits can apply offshore in the Atlantic.'},
    'horse_eye_jack': {'page': 'unregulated', 'kind': 'unregulated'},
    'schoolmaster': {'page': 'snappers', 'match': r'schoolmaster'},
    'graysby': {'page': 'groupers', 'match': r'graysby', 'noaa': {'atlantic': ['Shallow Water Grouper']}},
    'nurse_shark': {'page': 'sharks', 'kind': 'shark', 'shark': 'nurse'},
}

# Federal Atlantic HMS recreational limits. NOAA publishes these only as a PDF guide, so they are typed in
# by hand from that guide and re-checked when the job sees the guide change (it watches the guide's link).
HMS_GUIDE_PAGE = 'https://www.fisheries.noaa.gov/atlantic-highly-migratory-species/atlantic-highly-migratory-species-fishery-compliance-guides'
HMS_CURATED = {
    '_source': 'NOAA Fisheries Atlantic HMS Recreational Compliance Guide (published April 2025, file HMS-Recreational-Compliance-Guide-2026-020325-Final.pdf)',
    '_guide_pdf': 'https://www.fisheries.noaa.gov/s3/2026-02/HMS-Recreational-Compliance-Guide-2026-020325-Final.pdf',
    '_checked': '2026-12-19',
    'yellowfin_tuna': {'size': '27" curved fork length', 'bag': '3 per person per day (no more than 3 per person on board, however long the trip)'},
    'bigeye_tuna': {'size': '27" curved fork length', 'bag': 'No federal bag limit'},
    'skipjack_tuna': {'size': 'None', 'bag': 'No federal bag limit'},
    'bluefin_tuna': {'size': 'School 27" to under 47", large school/small medium 47" to under 73", trophy 73" or more',
                     'bag': 'Limits change during the season and the fishery closes when the quota is met. Check hmspermits.noaa.gov. No targeting bluefin in the Gulf.'},
    'sailfish': {'size': '63" lower jaw fork length', 'bag': 'No federal bag limit (FWC: 1 billfish per person in state waters). Federal landings cap can close the fishery.'},
    'blue_marlin': {'size': '99" lower jaw fork length', 'bag': 'No federal bag limit (FWC: 1 billfish per person in state waters). Federal landings cap can close the fishery.'},
    'white_marlin': {'size': '66" lower jaw fork length', 'bag': 'No federal bag limit (FWC: 1 billfish per person in state waters). Federal landings cap can close the fishery.'},
    'swordfish': {'size': '47" lower jaw fork length', 'bag': '1 per person, up to 4 per vessel (private boat with HMS Angling permit)'},
    'shark_other': {'size': '54" fork length', 'bag': '1 shark per vessel per trip (federal)'},
    'shark_sharpnose': {'size': 'None', 'bag': '1 per person per trip (federal)'},
    'shark_bonnethead': {'size': 'None', 'bag': '1 per person per trip (federal)'},
    'shark_hammerhead': {'size': '78" fork length', 'bag': '1 per vessel per trip, and then no tunas, billfish or swordfish may be kept (federal). Florida state waters: harvest prohibited.'},
    'shark_mako': {'size': '', 'bag': 'Retention prohibited: shortfin mako must be released (federal)'},
}

# Shared federal bag limits that FWC's fish pages leave out or have not caught up with. They only matter for adding up what a crew
# may keep ("Your box" in Plan my trip, js/box-limits.js), and only ever make a total smaller. Typed in by hand from the pages below,
# like the HMS limits. The job already reports every change to 50 CFR part 622: read these again when it does.
#   per: fish per person per day, all of `fish` together. each: the most of any one of them.
FEDERAL_BAG = {
    '_checked': '2026-12-29',
    'atlantic': [
        {'id': 'scamp', 'name': 'scamp and yellowmouth grouper', 'per': 1, 'fish': ['scamp'],
         'label': 'NOAA bulletin FB26-031', 'url': 'https://www.fisheries.noaa.gov/bulletin/noaa-fisheries-announces-changes-management-scamp-and-yellowmouth-grouper-south'},
        {'id': 'sg20', 'name': 'triggerfish, grunts, porgies, spadefish and jacks', 'per': 20, 'each': 10,
         'fish': ['whitebone_porgy', 'jolthead_porgy', 'knobbed_porgy', 'gray_triggerfish', 'bar_jack', 'almaco_jack', 'banded_rudderfish', 'white_grunt', 'margate', 'atlantic_spadefish'],
         'label': 'NOAA bulletin FB20-015', 'url': 'https://www.fisheries.noaa.gov/bulletin/noaa-fisheries-announces-changes-recreational-regulations-snapper-grouper-species'},
    ],
    'gulf': [
        {'id': 'reef', 'name': 'other reef fish', 'per': 20, 'fish': ['vermilion_snapper', 'lane_snapper', 'gray_triggerfish', 'almaco_jack', 'golden_tilefish', 'blueline_tilefish'],
         'label': '50 CFR 622.38(b)(5)', 'url': 'https://www.law.cornell.edu/cfr/text/50/622.38'},
    ],
}

# One FWC limit shared by several fish; the number is the fish's own on FWC's page (read 2026-12-29)
STATE_BAG = [
    {'id': 'flounder', 'name': 'flounder', 'fish': ['southern_flounder', 'gulf_flounder'], 'label': 'Rule 68B-48.004', 'url': 'https://www.law.cornell.edu/regulations/florida/Fla-Admin-Code-Ann-R-68B-48-004'},
    {'id': 'shark', 'name': 'sharks', 'fish': ['blacktip_shark', 'spinner_shark', 'bull_shark', 'atlantic_sharpnose_shark', 'bonnethead', 'nurse_shark'], 'label': 'FWC sharks page', 'url': FWC_BASE + 'sharks/'},
]

# Fish that need the free State Reef Fish Angler sign-up on a private boat (FWC's page, read 2026-12-29)
REEF_ANGLER = {
    'fish': ['mutton_snapper', 'yellowtail_snapper', 'hogfish', 'red_snapper', 'vermilion_snapper', 'gag', 'red_grouper', 'black_grouper', 'greater_amberjack',
             'banded_rudderfish', 'almaco_jack', 'gray_triggerfish'],
    'text': 'Each angler 16 or older on a private boat needs the free State Reef Fish Angler sign-up for these reef fish, with a few exceptions.',
    'url': FWC_BASE + 'state-reef-fish-survey/', 'checked': '2026-12-29',
}

# App region -> FWC coast and the FWC management region names to try first (redfish, snook, trout pages)
GULF_REGIONS = re.compile(r'panhandle|big bend|tampa bay|sarasota|charlotte harbor|southwest', re.I)
ATL_REGIONS = re.compile(r'northeast|indian river|southeast', re.I)

# Every FWC region an app region touches. With a point, js/fishrules.js picks the one region the point is in
# (fwcRegion, same lines as FWC's pages); without one it shows them all and only says "open" when they agree.
REGION_COAST = {
    'NE': ('atlantic', ['Northeast Region']),
    'ECF': ('atlantic', ['Indian River Lagoon Region', 'Northeast Region']),
    'SE': ('atlantic', ['Southeast Region', 'Indian River Lagoon Region']),
    'KEYS': ('atlantic', ['Southwest Region']),
    'SW': ('gulf', ['Tampa Bay Region', 'Sarasota Bay Region', 'Charlotte Harbor Region', 'Southwest Region']),
    'BIGBEND': ('gulf', ['Big Bend Region', 'Panhandle Region']),
    'PAN': ('gulf', ['Panhandle Region']),
}

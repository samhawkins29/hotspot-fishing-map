"""Alabama, Mississippi, Louisiana and Texas: what each state's own page says about each fish in the app.
Read page by page on the date in READ, not by the daily job. tools/fetch_state_rules.py goes back every day and looks for the same words ("find").
When the words are gone or different, the app stops showing our copy and shows the page's new words instead, until someone
reads the page again and updates this file.

fish(size, bag, find, ...):
  find      the exact words on the page, spaces squeezed. A list when the rule sits in more than one place
  page      key into the state's pages (default 'limits')
  closed    [(from, to)]: 'MM-DD' repeats every year, 'YYYY-MM-DD' is that date only, to=None means until the state says otherwise
  season    the season in plain words
  follows   True when the state says its season follows federal waters for this fish: the app reads NOAA's row
  sure      False when the page doesn't settle whether it is open: the app says to check, never "open"
  fed       {size, bag, closed, season} when the state sets its own rule for federal water too (red snapper)
  note      one more line that matters
"""
READ = '2026-12-29'
FL, TL, CFL, LJFL = 'fork length', 'total length', 'curved fork length', 'lower jaw fork length'


def fish(size, bag, find=None, **k):
    return {'size': size, 'bag': bag, 'find': [find] if isinstance(find, str) else (find or []), **k}


def mn(n, how):
    return f'At least {n}" {how}'


def al(name, size, bag):
    return f'SPECIES {name} SIZE LIMIT {size} DAILY CREEL LIMIT {bag}'


AL_G = '4 per person, all grouper together (no more than 2 red and 2 gag)'
AL_GX = '*** Mixed species grouper aggregate creel limit: 4 per person (No more than 2 red and 2 gag grouper may be included in grouper aggregate.)'
AL_R = '20 per person, all reef fish with no limit of their own together'
AL_RX = 'twenty (20) fish aggregate creel limit for reef fish species'
AL_F = '(#) Alabama state waters open and close along with federal regulations.'
AL_NO = 'Prohibited Species: Goliath Grouper'
al_shark = lambda n: fish(mn(54, FL), '1 per person per day, all these sharks together', al('All Other Shark Species', '54" min. FL', '1 per person per day'))

AL = {
    'sheepshead': fish(mn(12, FL), '8 per person', al('Sheepshead', '12" min. FL', '8 per person')),
    'spotted_seatrout': fish('15" to 22" total length', '6 per person; one of them may be over 22"', al('Spotted Seatrout', '15" min. TL - 22" max TL', '6 per person - one fish is allowed to be over')),
    'red_drum': fish('16" to 26" total length', '3 per person', al('Red Drum (Redfish)', '16" min. - 26" max TL', '3 per person')),
    'cobia': fish(mn(36, FL), '1 per person, no more than 2 per boat', al('Cobia (Ling)', '36" min. FL', '1 per person, not to exceed 2 per vessel')),
    'king_mackerel': fish(mn(24, FL), '3 per person', al('King Mackerel', '24" min. FL', '3 per person')),
    'spanish_mackerel': fish('None', '15 per person', al('Spanish Mackerel', 'none', '15 per person')),
    'florida_pompano': fish(mn(12, TL), '3 per person', al('Florida Pompano', '12" min. TL', '3 per person')),
    'gag': fish(mn(24, TL), '2 per person, counted in ' + AL_G, [al('Gag Grouper*** (#)', '24" min TL', '2 per person ***'), AL_GX, AL_F], follows=True),
    'red_grouper': fish(mn(20, TL), '2 per person, counted in ' + AL_G, [al('Red Grouper*** (#)', '20" min TL', '2 per person ***'), AL_GX, AL_F], follows=True),
    'black_grouper': fish(mn(24, TL), AL_G, [al('Black Grouper*** (#)', '24" min TL', '4 per person ***'), AL_GX, AL_F], follows=True),
    'yellowfin_grouper': fish(mn(20, TL), AL_G, [al('Yellowfin Grouper*** (#)', '20" min TL', '4 per person ***'), AL_GX, AL_F], follows=True),
    'scamp': fish(mn(16, TL), AL_G, [al('Scamp*** (#)', '16" min TL', '4 per person ***'), AL_GX, AL_F], follows=True),
    'greater_amberjack': fish(mn(34, FL), '1 per person', [al('Greater Amberjack (#)', '34" min FL', '1 per person'), AL_F], follows=True),
    'gray_triggerfish': fish(mn(15, FL), '1 per person', [al('Gray Triggerfish (#)', '15" min FL', '1 per person*****'), AL_F], follows=True),
    'southern_flounder': fish(mn(14, TL), '5 per person', al('Flounder', '14" min TL', '5 per person (Closed Season for the month of November)'), closed=[('11-01', '11-30')], season='Closed all of November'),
    'tripletail': fish(mn(18, TL), '3 per person', al('Tripletail (Blackfish)', '18" min TL', '3 per person')),
    'banded_rudderfish': fish('14" to 22" fork length', AL_R, [al('Banded Rudderfish', '14" - 22" FL', 'Reef Fish Aggregate*****'), AL_RX]),
    'yellowfin_tuna': fish(mn(27, CFL), '3 per person', al('Yellowfin Tuna', '27" min CFL', '3 per person')),
    'bigeye_tuna': fish(mn(27, CFL), 'No limit', al('Bigeye Tuna', '27" min CFL', 'No Creel Limit')),
    'common_snook': fish(mn(28, TL), '1 per person', al('Snook', '28" min TL', '1 per person')),
    'red_snapper': fish(mn(16, TL), '2 per person', [al('Red Snapper (#)', '16" min. TL', '2 per person in state and federal waters')], closed=[('2026-11-16', None)],
                        season='Closed since November 16, 2026 for private boats. Alabama says it will announce the 2027 dates in the spring.', also_find=[('redsnapper', 'at 12:01 a.m. on Monday, November 16'), ('redsnapper', 'will announce the dates for the 2027 fishing season in the spring'),
                                                                                                                                                       ('dates', "Alabama's 2026 Private Angler Red Snapper Season OPENS May 22")]),
    'vermilion_snapper': fish(mn(10, TL), '10 per person', [al('Vermilion Snapper (beeliner) (#)', '10" min. TL', '10 per person'), AL_F], follows=True),
    'lane_snapper': fish(mn(10, TL), AL_R, [al('Lane Snapper (#)', '10" min. TL', 'Reef Fish aggregate*****'), AL_RX, AL_F], follows=True),
    'gray_snapper': fish(mn(12, TL), '10 per person', [al('Gray Snapper (mangrove, black) (#)', '12" min. TL', '10 per person'), AL_F], follows=True),
    'tarpon': fish(mn(60, TL), 'Only with a $67 tag for each tarpon you possess, kill or harvest', al('Tarpon', '60" min. TL', '$67.00 tag required to possess, kill or harvest each tarpon.')),
    'atlantic_sharpnose_shark': fish('None', '1 per person per day', al('Atlantic Sharpnose', 'none', '1 per person per day')),
    'bonnethead': fish('None', '1 per person per day', al('Bonnethead', 'none', '1 per person per day')),
    'great_hammerhead': fish(mn(78, FL), '1 per person per day', al('Great Hammerhead', '78" min. FL', '1 per person per day')),
    **{k: al_shark(k) for k in ('blacktip_shark', 'spinner_shark', 'bull_shark', 'tiger_shark', 'lemon_shark', 'nurse_shark')},
    'shortfin_mako': fish('', 'None may be kept', 'Shortfin Mako Shark', closed=[('01-01', '12-31')], season='Prohibited all year'),
    'goliath_grouper': fish('', 'None may be kept', AL_NO, closed=[('01-01', '12-31')], season='Prohibited all year'),
    'striped_mullet': fish('', 'October 24 to December 31: 25 per person from shore, or 25 per boat', '****** Oct. 24-Dec. 31, 25 mullet per person from the shoreline or 25 per boat.',
                           note='No mullet by cast net or snagging in Theodore Industrial Canal, Dog River, Fowl River and their tributaries.'),
}
AL['gulf_flounder'] = AL['southern_flounder']
for _k in ('white_grunt', 'tomtate', 'red_porgy', 'whitebone_porgy', 'jolthead_porgy', 'knobbed_porgy'):
    AL[_k] = fish('', AL_R, 'for example, grunts, porgies, gray triggerfish, lane snapper, etc.')

MS_F = 'For openings and closings of federally regulated fish and updated size limits, visit gulfcouncil.org'
MS_R = 'counted in 20 reef fish together'
MS_S = 'counted in 10 snapper together'
MS_G = 'counted in 4 grouper together'
MS_FED = dict(follows=True)
ms_big = lambda: fish(mn(37, TL), '1 per person, up to 3 per boat', ['Large Coastals and Pelagics', '37 TL 1 per person up to 3 per vessel'])
ms_small = lambda: fish(mn(25, TL), '4 per person', 'Small Coastals - Atlantic Sharpnose, Finetooth, Blacknose, Bonnethead 25 TL 4')
MS = {
    'spotted_seatrout': fish(mn(15, TL), '15 per person', 'Spotted Seatrout 15 TL 15'),
    'red_drum': fish('18" to 30" total length', '3 per person; one of them may be over 30"', ['Red Drum* 18 TL to 30 TL 3', '*Recreational fishermen may retain only one red drum over 30 inches']),
    'southern_flounder': fish(mn(12, TL), '10 per person', 'Flounder 12 TL 10'),
    'gulf_flounder': fish(mn(12, TL), '10 per person', 'Flounder 12 TL 10'),
    'sheepshead': fish(mn(14, TL), '15 per person', 'Sheepshead 14 TL 15'),
    'gray_snapper': fish(mn(12, TL), '10 per person, ' + MS_S, ['Gray Snapper** 12 TL 10', '10 Snapper Aggregate', MS_F], follows=True),
    'tarpon': fish(mn(75, FL), '1 per boat', 'Tarpon*** 75 FL 1 per vessel', note='A tarpon over 40" may not be taken out of the water unless you are keeping it within the limit.'),
    'tripletail': fish(mn(18, TL), '3 per person', 'Tripletail 18 TL 3'),
    'cobia': fish(mn(36, FL), '2 per person', 'Cobia 36 FL 2'),
    'spanish_mackerel': fish(mn(12, FL), '15 per person', ['Spanish Mackerel**** 12 FL 15', MS_F], follows=True),
    'king_mackerel': fish(mn(24, FL), '3 per person', ['King Mackerel**** 24 FL 3', MS_F], follows=True),
    'black_drum': fish('None', 'No limit', 'Black Drum No Limit No Limit'),
    'sand_seatrout': fish('None', 'No limit', 'Sand Seatrout (White Trout) No Limit No Limit'),
    'southern_kingfish': fish('None', 'No limit', 'Kingfish (Ground Mullet) No Limit No Limit'),
    'florida_pompano': fish('None', 'No limit', 'Florida Pompano No Limit No Limit'),
    'striped_mullet': fish('None', 'No limit', 'Striped Mullet No Limit No Limit'),
    'red_snapper': fish(mn(16, TL), '2 per person', 'Red Snapper* 16 TL 2', closed=[('2026-09-27', None)], also_find=[('redsnapper', 'September 27, 2026, and shall remain closed for the remainder of the year'), ('dates', 'on Friday, May 22, 2026')],
                        season='Closed since September 27, 2026 for the rest of the year. No 2027 dates were on the state\'s site when we read it.'),
    'greater_amberjack': fish(mn(34, FL), '1 per person', ['Greater Amberjack 34 FL 1', MS_F], **MS_FED),
    'gray_triggerfish': fish(mn(15, FL), '1 per person, ' + MS_R, ['Gray Triggerfish 15 FL 1 20 Reef Fish Aggregate', MS_F], **MS_FED),
    'vermilion_snapper': fish(mn(10, TL), '10 per person, ' + MS_R, ['Vermilion Snapper 10 TL 10', MS_F], **MS_FED),
    'lane_snapper': fish(mn(8, TL), '20 per person, ' + MS_R, ['Lane Snapper 8 TL 20', MS_F], **MS_FED),
    'almaco_jack': fish('None', '20 per person, ' + MS_R, ['Almaco Jack No Limit', MS_F], **MS_FED),
    'golden_tilefish': fish('None', '20 per person, ' + MS_R, ['Anchor Tilefish No Limit Tilefish No Limit', MS_F], **MS_FED),
    'blueline_tilefish': fish('None', '20 per person, ' + MS_R, ['Blueline Tilefish No Limit', MS_F], **MS_FED),
    'mutton_snapper': fish(mn(18, TL), '5 per person, ' + MS_S, ['Mutton Snapper 18 TL 5 10 Snapper Aggregate', MS_F], **MS_FED),
    **{k: fish(mn(12, TL), '10 per person, ' + MS_S, ['Gray, Schoolmaster, Cubera, Dog, Mahogany, and Yellowtail Snappers 12 TL 10', MS_F], **MS_FED) for k in ('cubera_snapper', 'yellowtail_snapper')},
    'schoolmaster': fish(mn(12, TL), '10 per person, ' + MS_S, 'Gray, Schoolmaster, Cubera, Dog, Mahogany, and Yellowtail Snappers 12 TL 10'),
    **{k: fish('None', '10 per person, ' + MS_S, ['Queen, Blackfin, Silk, and Wenchman Snappers No Limit', MS_F], **MS_FED) for k in ('queen_snapper', 'blackfin_snapper', 'silk_snapper')},
    **{k: fish(mn(20, TL), '4 per person, ' + MS_G, ['Red and Yellowfin Groupers 20 TL 4', '4 Grouper Aggregate', MS_F], **MS_FED) for k in ('red_grouper', 'yellowfin_grouper')},
    'black_grouper': fish(mn(24, TL), '4 per person, ' + MS_G, ['Black Grouper 24 TL', '4 Grouper Aggregate', MS_F], **MS_FED),
    'scamp': fish(mn(16, TL), '4 per person, ' + MS_G, ['Scamp 16 TL', '4 Grouper Aggregate', MS_F], **MS_FED),
    **{k: fish('None', '4 per person, ' + MS_G, ['Yellowmouth, Yellowedge, Misty, and Snowy Groupers No Limit', '4 Grouper Aggregate', MS_F], **MS_FED) for k in ('snowy_grouper', 'yellowedge_grouper')},
    **{k: fish('None', '4 per person, ' + MS_G, ['Rock and Red Hind Groupers No Limit', '4 Grouper Aggregate']) for k in ('rock_hind', 'red_hind')},
    'gag': fish(mn(24, TL), '2 per person, ' + MS_G, ['Gag Grouper 24 TL 2', '4 Grouper Aggregate', MS_F], **MS_FED),
    'banded_rudderfish': fish('14" to 22" fork length', '5 per person, together with lesser amberjack', ['Lesser Amberjack and Banded Rudderfish 14 FL to 22 FL 5 5 Fish Aggregate', MS_F], **MS_FED),
    'hogfish': fish(mn(14, FL), '5 per person', ['Hogfish 14 FL 5', MS_F], **MS_FED),
    'goliath_grouper': fish('', 'None may be kept', 'Goliath Grouper No Take No Take', closed=[('01-01', '12-31')], season='Prohibited all year'),
    'yellowfin_tuna': fish(mn(27, CFL), '3 per person', 'Yellowfin Tuna 27 CFL 3'),
    'bigeye_tuna': fish(mn(27, CFL), 'No limit', 'Bigeye Tuna 27 CFL No Limit'),
    'swordfish': fish(mn(47, LJFL), 'No state limit', 'Swordfish 47 Lower Jaw FL No Limit'),
    'blue_marlin': fish(mn(99, LJFL), 'No state limit', 'Blue Marlin 99 Lower Jaw FL No Limit'),
    'white_marlin': fish(mn(66, LJFL), 'No state limit', 'White Marlin 66 Lower Jaw FL No Limit'),
    'sailfish': fish(mn(63, LJFL), 'No state limit', 'Sailfish 63 Lower Jaw FL No Limit'),
    'dolphinfish': fish('None', 'No limit', 'Dolphin (Mahi Mahi) No Limit No Limit'),
    **{k: ms_big() for k in ('blacktip_shark', 'spinner_shark', 'bull_shark', 'tiger_shark', 'lemon_shark', 'nurse_shark')},
    'great_hammerhead': {**ms_big(), 'sure': False, 'note': 'The federal limit below is much stricter than Mississippi\'s. Go by the federal one.'},
    'shortfin_mako': {**ms_big(), 'sure': False, 'note': 'Mississippi lists it, but the federal rule says to let every one go.'},
    'atlantic_sharpnose_shark': ms_small(), 'bonnethead': ms_small(),
}
for _k in ('gulf_kingfish', 'northern_kingfish'):
    MS[_k] = MS['southern_kingfish']

# Louisiana's site turns our daily reader away, so it is not re-checked every day. The app gives the date it was read and never says "open".
LA_S = 'counted in 10 snapper together'
LA_R = 'counted in 20 reef fish together'
LA_G = 'counted in 4 grouper together'
LA_SG = 'Also closed February 1 to March 31 beyond the 20-fathom line'
la_shark = lambda: fish(mn(54, FL), '1 shark per boat per trip')
LA = {
    'spotted_seatrout': fish('13" to 20" total length', '15 per person; two of them may be over 20"'),
    'red_drum': fish('18" to 27" total length', '4 per person'),
    'black_drum': fish('16" to 27" total length', '5 per person; one of them may be over 27"'),
    'southern_flounder': fish('None', '10 per person', closed=[('10-15', '11-30')], season='Closed October 15 to November 30'),
    'sheepshead': fish('None', 'No limit'),
    'cobia': fish(mn(36, FL), '1 per person, no more than 2 per boat'),
    'king_mackerel': fish(mn(24, FL), '3 per person'),
    'spanish_mackerel': fish(mn(12, FL), '15 per person'),
    'striped_mullet': fish('None', '100 pounds per person'),
    'tripletail': fish(mn(18, TL), '5 per person'),
    'red_snapper': fish(mn(16, TL), '4 per person', closed=[('2026-11-17', None)], season='Closed since the end of November 16, 2026, in state and federal water off Louisiana. No 2027 dates were on the state\'s site when we read it.'),
    **{k: fish(mn(12, TL), '10 per person, ' + LA_S) for k in ('gray_snapper', 'cubera_snapper', 'yellowtail_snapper')},
    'mutton_snapper': fish(mn(18, TL), '5 per person, ' + LA_S),
    **{k: fish('None', '10 per person, ' + LA_S) for k in ('queen_snapper', 'blackfin_snapper', 'silk_snapper')},
    'lane_snapper': fish(mn(8, TL), '20 per person, ' + LA_R),
    'vermilion_snapper': fish(mn(10, TL), '10 per person, ' + LA_R),
    'almaco_jack': fish('None', '20 per person, ' + LA_R),
    **{k: fish('None', '20 per person, ' + LA_R) for k in ('golden_tilefish', 'blueline_tilefish')},
    'gray_triggerfish': fish(mn(15, FL), '1 per person, ' + LA_R, closed=[('01-01', '02-29'), ('06-01', '07-31')], season='Closed January 1 to the end of February, and June 1 to July 31'),
    'greater_amberjack': fish(mn(34, FL), '1 per person', closed=[('11-01', '08-31')], season='Open September 1 to October 31. In 2026 NOAA closed federal water early.'),
    'banded_rudderfish': fish('14" to 22" fork length', '5 per person, together with lesser amberjack'),
    'hogfish': fish(mn(14, FL), '5 per person'),
    'gag': fish(mn(24, TL), '2 per person, ' + LA_G, closed=[('01-01', '08-31')], season='Closed January 1 to August 31'),
    'red_grouper': fish(mn(20, TL), '2 per person, ' + LA_G),
    'black_grouper': fish(mn(24, TL), '4 per person, ' + LA_G, season=LA_SG),
    'scamp': fish(mn(16, TL), '4 per person, ' + LA_G, season=LA_SG),
    'yellowfin_grouper': fish(mn(20, TL), '4 per person, ' + LA_G, season=LA_SG),
    'goliath_grouper': fish('', 'None may be kept', closed=[('01-01', '12-31')], season='Prohibited all year'),
    **{k: fish('None', 'No limit in Louisiana state water. Federal water has its own limit.') for k in ('blacktip_shark', 'bull_shark')},
    'yellowfin_tuna': fish(mn(27, CFL), '3 per person'),
    'bigeye_tuna': fish(mn(27, CFL), 'No limit'),
    'bluefin_tuna': fish(mn(73, CFL), 'NOAA sets the limit and it changes during the year. Bluefin may not be targeted in the Gulf.'),
    'swordfish': fish(mn(47, LJFL), '1 per person, no more than 4 per boat'),
    'blue_marlin': fish(mn(99, LJFL), 'No state limit'),
    'white_marlin': fish(mn(66, LJFL), 'No state limit'),
    'sailfish': fish(mn(63, LJFL), 'No state limit'),
    'wahoo': fish('None', '5 per person'),
    'atlantic_sharpnose_shark': fish('None', '1 per person per day'), 'bonnethead': fish('None', '1 per person per day'),
    **{k: la_shark() for k in ('spinner_shark', 'tiger_shark', 'lemon_shark', 'nurse_shark', 'great_hammerhead')},
}
LA['gulf_flounder'] = LA['southern_flounder']


def tx(name, bag, lo, hi='No limit'):
    return f'{name}Daily Bag: {bag} Min Length: {lo} Max Length: {hi}'


TX_NOTSURE = 'Texas gives no closed season for this fish in its own water. Federal water has one.'
tx_sh = lambda n, name: fish(mn(n, 'long'), '1 shark per person per day, all kinds together', ['The daily bag limit is one fish for all allowable shark species including Atlantic sharpnose, blacktip and bonnethead.', f'{name} Min Length: {n} inches'], page='shark',
                             note='Circle hooks that are not offset and not stainless steel are required for sharks in Texas state water.')
TX_MAX0 = '0 (catch and release only)'
TX = {
    'greater_amberjack': fish(mn(38, 'long'), '1 per person', 'Amberjack, greater Daily Bag: 1 Min length: 38 inches', page='amberjack', sure=False, note=TX_NOTSURE),
    'gafftopsail_catfish': fish(mn(14, 'long'), 'No limit', tx('Gafftopsail ', 'No limit', '14 inches'), page='catfish'),
    'cobia': fish(mn(40, 'long'), '1 per person', tx('', '1', '40 inches'), page='cobia'),
    'black_drum': fish('14" to 30" long', '5 per person; one of them may be over 52"', [tx('Black drum ', '5', '14 inches', '30 inches'), 'No more than one black drum over 52 inches may be retained per person per day'], page='drum'),
    'red_drum': fish('20" to 28" long', '3 per person. One over 28" a year with the Red Drum Tag, and one more with the Bonus tag', [tx('Red drum ', '3', '20 inches', '28 inches'), 'when affixed with a properly completed Red Drum Tag'], page='drum'),
    'southern_flounder': fish(mn(15, 'long'), '5 per person', [tx('', '5', '15 inches'), 'Daily bag is 5 fish except Nov 1 - Dec 14 (fishery closed; bag limit = 0)', 'Possession limit = the daily bag'], page='flounder', note='You may possess no more than one day\'s bag.', closed=[('11-01', '12-14')], season='Closed November 1 to December 14'),
    'black_grouper': fish(mn(24, 'long'), '4 per person', tx('Black grouper ', '4', '24 inches'), page='grouper', sure=False, note=TX_NOTSURE),
    'gag': fish(mn(24, 'long'), '2 per person', tx('Gag grouper ', '2', '24 inches'), page='grouper', sure=False, note=TX_NOTSURE),
    'goliath_grouper': fish('', 'None may be kept', 'Goliath grouper (formerly called Jewfish) Daily Bag: ' + TX_MAX0, page='grouper', closed=[('01-01', '12-31')], season='Catch and release only, all year'),
    'king_mackerel': fish(mn(27, 'long'), '3 per person', tx('King ', '3', '27 inches'), page='mackerel'),
    'spanish_mackerel': fish(mn(14, 'long'), '15 per person', tx('Spanish ', '15', '14 inches'), page='mackerel'),
    'blue_marlin': fish(mn(131, 'long'), 'No state limit', tx('Blue marlin ', 'No limit', '131 inches'), page='marlin'),
    'white_marlin': fish(mn(86, 'long'), 'No state limit', tx('White marlin ', 'No limit', '86 inches'), page='marlin'),
    'sailfish': fish(mn(84, 'long'), 'No state limit', tx('', 'No limit', '84 inches'), page='sailfish'),
    'striped_mullet': fish('No longer than 12" from October through January', 'No limit', 'May not take from public waters, or possess on board a boat, mullet over 12 inches during October, November, December, and January.', page='mullet'),
    'spotted_seatrout': fish('15" to 20" long', '3 per person. One over 28" a year with the Spotted Seatrout Tag, and one more with the Bonus tag', [tx('Spotted ', '3', '15 inches', '20 inches'), 'one spotted seatrout over 28" may be retained when affixed with a properly completed Spotted Seatrout Tag'], page='seatrout'),
    'sheepshead': fish(mn(15, 'long'), '5 per person', tx('', '5', '15 inches'), page='sheepshead'),
    'lane_snapper': fish(mn(8, 'long'), 'No limit', tx('Lane ', 'No limit', '8 inches'), page='snapper'),
    'vermilion_snapper': fish(mn(10, 'long'), 'No limit', tx('Vermilion ', 'No limit', '10 inches'), page='snapper'),
    'red_snapper': fish(mn(15, 'long'), '4 per person', 'Red Snapper Season in State Waters Open: Year-round', page='redsnapper', season='Open all year in Texas state water, for private boats',
                        note='No more than 4 red snapper on you while you fish in state water, wherever you caught them. Only circle hooks with natural bait.',
                        fed={'size': mn(16, 'long'), 'bag': '2 per person', 'closed': [('2026-11-20', None)], 'season': 'Federal water off Texas closed November 20, 2026 for private boats.'},
                        also_find=[('redsnapper', 'Red Snapper Season in Federal Waters Will Close Nov. 20'), ('redsnapper', 'Bag limit: 4 fish per person daily'), ('redsnapper', '15-in minimum')]),
    'common_snook': fish('24" to 28" long', '1 per person', tx('', '1', '24 inches', '28 inches'), page='snook'),
    'tarpon': fish(mn(85, 'long'), '1 per person', '85 inches', page='tarpon'),
    'gray_triggerfish': fish(mn(16, 'long'), '20 per person', '16 inches', page='triggerfish', sure=False, note=TX_NOTSURE),
    'tripletail': fish(mn(17, 'long'), '3 per person', tx('', '3', '17 inches'), page='tripletail'),
    'atlantic_sharpnose_shark': tx_sh(24, 'Atlantic sharpnose'), 'blacktip_shark': tx_sh(24, 'Blacktip'), 'bonnethead': tx_sh(24, 'Bonnethead'),
    'great_hammerhead': tx_sh(99, 'Hammerhead (smooth, great, scalloped)'),
    **{k: tx_sh(64, 'Other allowable shark species') for k in ('spinner_shark', 'bull_shark', 'tiger_shark', 'lemon_shark', 'nurse_shark')},
    'shortfin_mako': fish('', 'None may be kept', ['Prohibited shark species', 'Shortfin mako'], page='shark', closed=[('01-01', '12-31')], season='Catch and release only, all year'),
}
TX['gulf_flounder'] = TX['southern_flounder']

ALB, MSB, LAB = 'https://www.outdooralabama.com/', 'https://dmr.ms.gov/', 'https://www.wlf.louisiana.gov/'
TXB = 'https://tpwd.texas.gov/regulations/outdoor-annual/fishing/saltwater-fishing/bag-length-limits/'
TXL = 'https://tpwd.texas.gov/regulations/outdoor-annual/licenses/fishing-licenses-stamps-tags-packages/'

REEF = ['red_snapper', 'vermilion_snapper', 'gray_snapper', 'mutton_snapper', 'yellowtail_snapper', 'lane_snapper', 'cubera_snapper', 'silk_snapper', 'queen_snapper',
        'blackfin_snapper', 'gag', 'red_grouper', 'black_grouper', 'scamp', 'yellowfin_grouper', 'snowy_grouper', 'yellowedge_grouper', 'goliath_grouper', 'greater_amberjack',
        'banded_rudderfish', 'almaco_jack', 'gray_triggerfish', 'hogfish', 'golden_tilefish', 'blueline_tilefish']   # 50 CFR 622, Appendix A, Gulf reef fish that are in the app
HINDS = ['red_hind', 'rock_hind']
TUNA_BILL = ['yellowfin_tuna', 'bigeye_tuna', 'bluefin_tuna', 'blackfin_tuna', 'skipjack_tuna', 'swordfish', 'blue_marlin', 'white_marlin', 'sailfish', 'wahoo', 'dolphinfish', 'cobia']
RULE_622 = 'https://www.law.cornell.edu/cfr/text/50/622.'

# lines: what you need, for any fish. todo: for these fish, stays in view on the fish's card
STATES = {
    'AL': {
        'name': 'Alabama', 'agency': 'Alabama Marine Resources', 'phone': '251-861-2882', 'by_hand': False, 'fish': AL,
        'pages': {'limits': ALB + 'fishing/saltwater-recreational-size-creel-limits', 'redsnapper': ALB + 'articles/alabamas-red-snapper-season-closes-november-16', 'dates': ALB + 'mrd-fisheries-section/red-snapper-faqs'},
        'link': ALB + 'fishing/saltwater-recreational-size-creel-limits',
        'news': ALB + 'news',
        'lines': [
            {'k': 'License', 't': 'Everyone 16 and older who fishes in Alabama salt water, or has fish on board there, needs an Alabama saltwater license. For a Florida resident it is $48.20 a year or $30.20 for a trip. Alabama residents 65 and older register free instead.', 'u': ALB + 'fishing/saltwater-recreational-size-creel-limits'},
            {'k': 'Reef fish', 't': 'Everyone 16 and older also needs the $10 Reef Fish Endorsement to catch or possess reef fish: snapper, grouper, amberjack, triggerfish and others.', 'u': ALB + 'saltwater-fishing/saltwater-reef-fish-endorsement'},
        ],
        'todo': [
            {'fish': ['red_snapper', 'gray_triggerfish', 'greater_amberjack'], 't': 'Landing it in Alabama? Report it in Snapper Check before the fish leave the boat, one report per boat trip.', 'u': ALB + 'mrd-fisheries-section/red-snapper-faqs'},
        ],
        'carry': [
            {'fish': ['red_snapper'], 't': 'Alabama\'s red snapper season is closed, so you may not have one on board in its state water, not even passing through. That water reaches 9 nautical miles out. Stay outside it on the way home.', 'u': ALB + 'mrd-fisheries-section/red-snapper-faqs'},
            {'fish': ['greater_amberjack', 'gray_triggerfish'], 't': 'You may not have one on board in Alabama state water while Alabama\'s season for it is closed. That water reaches 9 nautical miles out.', 'u': ALB + 'mrd-fisheries-section/red-snapper-faqs'},
        ],
    },
    'MS': {
        'name': 'Mississippi', 'agency': 'Mississippi Marine Resources', 'phone': '228-325-1585', 'by_hand': False, 'fish': MS,
        'pages': {'limits': MSB + 'recreational-catch-limits/', 'redsnapper': MSB + 'mississippi-recreational-red-snapper-season-closing/', 'dates': MSB + 'snapper/'},
        'link': MSB + 'recreational-catch-limits/', 'news': MSB + 'category/news-and-updates/',
        'lines': [
            {'k': 'License', 't': 'Everyone 16 and older needs a saltwater license to fish south of Highway 90.', 'u': MSB + 'licensing/'},
            {'k': 'Offshore permit', 't': 'You also need the free Mississippi offshore landing permit (ROLP) to have any snapper, amberjack, grouper, hind, triggerfish or cobia on board in Mississippi water. It ends every December 31.', 'u': MSB + 'rolp/'},
            {'k': 'Filleting', 't': 'Keep fish whole, heads and tails on, until it reaches its final destination (Title 22, Part 3, Rule 5.1).', 'u': MSB + 'wp-content/uploads/2026/06/Title-22-Part-03-20260605.pdf'},
        ],
        'todo': [
            {'fish': ['red_snapper'], 't': 'Landing it in Mississippi? Every red snapper trip must be reported in Tails n\' Scales, and you need the free offshore landing permit.', 'u': MSB + 'snapper/'},
            {'fish': [f for f in REEF if f not in ('red_snapper', 'hogfish', 'golden_tilefish', 'blueline_tilefish')] + HINDS + ['cobia'], 't': 'You need Mississippi\'s free offshore landing permit to have one on board in Mississippi water.', 'u': MSB + 'rolp/'},
        ],
        'carry': [{'fish': ['red_snapper'], 't': 'Red snapper may not be on a boat in Mississippi state water, or landed there, while Mississippi\'s season is closed. That water reaches 9 nautical miles out for reef fish.', 'u': MSB + 'mississippi-recreational-red-snapper-season-closing/'}],
    },
    'LA': {
        'name': 'Louisiana', 'agency': 'Louisiana Wildlife and Fisheries', 'phone': '', 'by_hand': True, 'fish': LA,
        'pages': {}, 'link': LAB + 'page/recreational-saltwater-finfish', 'news': None,
        'lines': [
            {'k': 'License', 't': 'You need a basic fishing license and a saltwater license: $17 and $15 a year for residents, $68 and $60 for everyone else.', 'u': LAB + 'page/recreational-fishing-licenses-and-permits'},
            {'k': 'Offshore permit', 't': 'You also need the free Recreational Offshore Landing Permit to have tuna, billfish, swordfish, amberjack, grouper, snapper, hind, triggerfish, cobia, wahoo or mahi on board. Anglers under 18 and paying charter customers don\'t.', 'u': LAB + 'page/recreational-saltwater-finfish'},
            {'k': 'Filleting', 't': 'Keep fish whole until you land, with few exceptions.', 'u': LAB + 'page/recreational-saltwater-finfish'},
        ],
        'todo': [
            {'fish': [f for f in REEF if f not in ('hogfish', 'golden_tilefish', 'blueline_tilefish', 'goliath_grouper')] + HINDS + TUNA_BILL, 't': 'You need Louisiana\'s free offshore landing permit to have one on board.', 'u': LAB + 'page/recreational-saltwater-finfish'},
        ],
        'carry': [{'fish': ['red_snapper'], 't': 'Louisiana\'s pages don\'t say if you may carry red snapper through its water, or land it there, when it was caught legally under another state\'s season. Ask Louisiana Wildlife and Fisheries before you do.', 'u': LAB + 'page/recreational-saltwater-finfish'}],
    },
    'TX': {
        'name': 'Texas', 'agency': 'Texas Parks and Wildlife', 'phone': '800-792-1112', 'by_hand': False, 'fish': TX,
        'pages': {'catfish': TXB + 'catfish-bag-length-limits-saltwater', **{k: TXB + f'{k}-bag-length-limits' for k in ('amberjack', 'cobia', 'drum', 'flounder', 'grouper', 'mackerel', 'marlin', 'mullet', 'sailfish', 'seatrout', 'sheepshead', 'shark', 'snapper', 'snook', 'tarpon', 'triggerfish', 'tripletail')},
                  'redsnapper': 'https://tpwd.texas.gov/regulations/outdoor-annual/fishing/saltwater-fishing/red-snapper'},
        'link': TXB, 'news': None,
        'lines': [
            {'k': 'License', 't': 'Anglers 17 and older need a Texas license with a saltwater endorsement, also to bring fish from federal water into Texas water. The saltwater package is $35 for residents and $63 for everyone else, good to August 31.', 'u': TXL + 'fishing-licenses-and-packages'},
            {'k': 'Landing', 't': 'Every fish landed in Texas must meet Texas limits, wherever it was caught. In Texas water you may possess twice the daily bag unless a fish says otherwise. Federal limits are per day.', 'u': TXL + 'requirements-for-federal-state-border-waters'},
            {'k': 'Release gear', 't': 'Reef fish that come up bloated must be vented or sent down with a rigged descending device, in state and federal water.', 'u': TXB + 'snapper-bag-length-limits'},
        ],
        'todo': [], 'carry': [{'fish': ['red_snapper'], 't': 'You may not have more than 4 red snapper while you fish in Texas state water.', 'u': 'https://tpwd.texas.gov/regulations/outdoor-annual/fishing/saltwater-fishing/red-snapper'}],
        'unlisted': 'Texas says there is no bag, possession or length limit on a fish its guide doesn\'t list.',
    },
}

# Federal limits in Gulf federal water, by hand from the Code of Federal Regulations (read READ). The daily FWC and NOAA job already
# reports every change to 50 CFR part 622: read these again when it does. Seasons come from NOAA's table in data/fish-rules.json.
_g4 = '4 grouper per person together'
_s10 = '10 snapper per person together'
_r20 = '20 reef fish per person together'
FEDERAL = {
    'red_snapper': (mn(16, TL), '2 per person'), 'lane_snapper': (mn(8, TL), 'Counted in ' + _r20), 'vermilion_snapper': (mn(10, TL), '10 per person, counted in ' + _r20),
    'gray_snapper': (mn(12, TL), _s10), 'cubera_snapper': (mn(12, TL), _s10), 'yellowtail_snapper': (mn(12, TL), _s10), 'mutton_snapper': (mn(18, TL), '5 per person, counted in ' + _s10),
    'queen_snapper': ('None', _s10), 'blackfin_snapper': ('None', _s10), 'silk_snapper': ('None', _s10),
    'gag': (mn(24, TL), '2 per person, counted in ' + _g4), 'red_grouper': (mn(20, TL), '2 per person, counted in ' + _g4), 'scamp': (mn(16, TL), _g4), 'yellowfin_grouper': (mn(20, TL), _g4),
    'black_grouper': (mn(24, TL), _g4), 'snowy_grouper': ('None', _g4), 'yellowedge_grouper': ('None', _g4), 'goliath_grouper': ('', 'None may be kept'),
    'gray_triggerfish': (mn(15, FL), '1 per person, counted in ' + _r20), 'hogfish': (mn(14, FL), '5 per person'), 'banded_rudderfish': ('14" to 22" fork length', '5 per person, together with lesser amberjack'),
    'greater_amberjack': (mn(34, FL), '1 per person'), 'almaco_jack': ('None', 'Counted in ' + _r20), 'golden_tilefish': ('None', 'Counted in ' + _r20), 'blueline_tilefish': ('None', 'Counted in ' + _r20),
    'king_mackerel': (mn(24, FL), '3 per person'), 'spanish_mackerel': (mn(12, FL), '15 per person'), 'cobia': (mn(36, FL), '1 per person, no more than 2 per boat per trip'),
    'red_drum': ('', 'None may be kept from federal water'),
}
GEAR = {'t': 'For reef fish in federal water: use circle hooks that are not stainless steel with natural bait, and have a venting tool or descending device rigged and ready. The Gulf states\' pages still list that device as required.', 'u': MSB + 'snapper/'}
FEDERAL_SRC = {'size': RULE_622 + '37', 'bag': RULE_622 + '38'}
FEDERAL_SRC_MACK = {'size': RULE_622 + '380', 'bag': RULE_622 + '382'}

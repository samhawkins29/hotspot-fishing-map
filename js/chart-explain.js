// Plain-language meanings of NOAA chart features, for anglers.
// Used by the sharp chart's tap card (js/chart-sharp.js). Class names are the ones in tools/chart/enc_layers.py.
//
// Sources for the rules quoted here (checked 2026-12-18):
//  - NOAA/NOS U.S. Chart No. 1 (symbols, abbreviations and terms used on NOAA charts)
//  - S-57 object catalogue (the codes in NOAA ENC data: CATREA, CATOBS, WATLEV, NATSUR ...)
//  - Submarine cables: 47 U.S.C. 21-22 (damaging a submarine cable, even through negligence, is a federal offense)
//  - Right whale vessel speed rule: 50 CFR 224.105 (2008 rule still in force for the 2026-27 season:
//    vessels 65 ft and longer, 10 knots or less, Southeast area Nov 15 - Apr 15); 500 yard approach limit 50 CFR 224.103(c)
//  - Danger zones and restricted areas: 33 CFR 334; anchorages: 33 CFR 110; safety/security zones: 33 CFR 165
// Fishing aid only. Not for navigation. Rules change: the official chart, Coast Pilot and Local Notice to Mariners win.

const M2FT = 3.28084;
const ft = (m) => (m == null || m === '' ? null : Math.round(Number(m) * M2FT));
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// What the water level codes mean (WATLEV)
const WATLEV = {
  1: 'partly above water at high tide', 2: 'always above water', 3: 'always underwater',
  4: 'covers and uncovers with the tide', 5: 'awash (at the surface) at chart datum', 6: 'can flood', 7: 'floating',
};
// Quality of the depth (QUASOU)
const QUASOU = { 1: 'depth known', 2: 'depth unknown', 3: 'doubtful sounding', 4: 'unreliable sounding', 5: 'no bottom found at the value shown',
  6: 'least depth known', 7: 'least depth unknown, safe clearance at the depth shown', 8: 'value reported (not surveyed)', 9: 'value reported (not confirmed)',
  10: 'maintained depth', 11: 'not regularly maintained' };
const COLOURS = { 1: 'white', 2: 'black', 3: 'red', 4: 'green', 5: 'blue', 6: 'yellow', 7: 'gray', 8: 'brown', 9: 'amber', 10: 'violet', 11: 'orange', 12: 'magenta', 13: 'pink' };
const LITCHR = { 1: 'F', 2: 'Fl', 3: 'LFl', 4: 'Q', 5: 'VQ', 6: 'UQ', 7: 'Iso', 8: 'Oc', 9: 'IQ', 10: 'IVQ', 11: 'IUQ', 12: 'Mo', 13: 'FFl', 14: 'Fl+LFl', 15: 'Oc+Fl', 16: 'FLFl', 17: 'Al.Oc', 18: 'Al.LFl', 19: 'Al.Fl', 20: 'Al', 25: 'Q+LFl', 26: 'VQ+LFl', 28: 'Al.FFl' };
const LITCHR_WORDS = { F: 'steady (fixed)', Fl: 'flashing', LFl: 'long flash', Q: 'quick flashing (about once a second)', VQ: 'very quick flashing', Iso: 'equal on and off',
  Oc: 'mostly on, briefly off (occulting)', Mo: 'Morse code', 'Al.Fl': 'alternating colors, flashing', FFl: 'steady with brighter flashes' };
const COL_ABBR = { 1: 'W', 3: 'R', 4: 'G', 6: 'Y', 11: 'Or', 5: 'Bu' };

const firstCode = (v) => (v == null ? null : Number(String(v).split(',')[0]));
const colourWords = (v) => (v == null ? '' : String(v).split(',').map((c) => COLOURS[Number(c)] || '').filter(Boolean).join(' and '));

/** "Fl G 4s" style light label from ENC light attributes. */
export function lightLabel(p) {
  if (!p) return '';
  const chr = LITCHR[Number(p.LITCHR)] || '';
  const grp = p.SIGGRP && p.SIGGRP !== '()' && p.SIGGRP !== '(1)' ? p.SIGGRP : '';
  if (p.lab) return p.lab;
  const col = String(p.COLOUR || '').split(',').map((c) => COL_ABBR[Number(c)] || '').join('');
  const per = p.SIGPER ? `${+Number(p.SIGPER).toFixed(1)}s` : '';
  return [chr + grp, col, per].filter(Boolean).join(' ');
}

// Restricted area kinds (CATREA) in plain words, with what they usually mean for a fishing boat
const CATREA = {
  'offshore safety zone': ['Safety zone', 'A Coast Guard safety zone around an operation (here, often spacecraft recovery or construction). When it is active, boats must stay out unless the Coast Guard says otherwise. Listen to VHF 16 and check Local Notice to Mariners.'],
  'navigational aid safety zone': ['Safety zone around a navigation aid', 'Keep clear of the aid. Do not tie up to buoys or lights; it is illegal and blocks the mark.'],
  'military area': ['Military area', 'A military security or restricted zone. Some are closed at all times, others only when in use. Look up the rule number on this card before you fish or anchor here.'],
  'degaussing range': ['Degaussing range', 'Navy test range with gear on the bottom. Do not anchor, trawl or drag anything here.'],
  'nature reserve': ['Protected area (nature reserve)', 'A protected area. There may be special fishing, anchoring or speed rules. Check FWC and NOAA rules before you fish.'],
  'ecological reserve': ['Protected habitat', 'An area protected for wildlife. Off northeast Florida this is mostly North Atlantic right whale calving habitat (see the whale note below).'],
  'fish sanctuary': ['Fish sanctuary', 'Fishing is usually banned or limited here. Check the rule before you drop a line.'],
  'bird sanctuary': ['Bird sanctuary', 'Stay off the shore and keep wake and noise down, especially in nesting season.'],
  'historic wreck area': ['Historic wreck area', 'Protected shipwreck. Diving, anchoring and taking anything may be banned.'],
  'swimming area': ['Swimming area', 'Keep boats out and slow down.'],
  'no wake area': ['No wake zone', 'Idle speed, no wake.'],
  'research area': ['Research area', 'Scientific gear may be in the water. Keep clear of buoys and lines.'],
  'dredging area': ['Dredging area', 'Dredges and pipelines may be working. Keep clear of equipment.'],
  'minefield': ['Old minefield', 'Historic minefield area. Do not anchor or trawl.'],
};

// Military and Coast Guard waters, read in 33 CFR parts 334 and 165 (around Destin on Dec 29, 2026): what the rule lets a private boat do.
const OPEN_BUT = 'Boats may enter. Air Force patrol boats can check who you are, and during a high security threat you need permission to enter, pass, anchor or drift.';
const ZONE_RULES = {
  '334.700': 'Air Force gunnery ranges in Choctawhatchee Bay. Open to boats except while firing is on; then stay out. Eglin announces it ahead of time.',
  '334.710': 'Air Force test area in The Narrows and the Gulf. Nobody may enter while it is in use, which is now and then in daylight. The Eglin water patrol and local news announce it.',
  '334.720': 'Air Force missile test area, most of the Gulf water off Destin. Open to boats except during firing, in daylight. If a patrol boat warns you off, leave the area.',
  '334.730': 'Air Force waters around Santa Rosa Island. The danger zone, 1 nm around the test site, is closed to everyone during a test (usually under an hour, at most twice a week). In the wider restricted areas boats may enter, but patrol boats can check who you are, and a high security threat can close them.',
  '334.740': OPEN_BUT, '334.742': OPEN_BUT, '334.744': OPEN_BUT,
  '334.746': 'Coast Guard Station Destin. Closed to everyone at all times without permission from the station.',
  // Key West, read Dec 30, 2026
  '334.610': 'Navy waters at Key West and Boca Chica. No boat may enter or cross Truman Annex south shore (area 1), Fleming Key (area 4) or the Boca Chica airfield danger zone, day or night. At Truman Annex harbor (2), Trumbo Point (3) and Boca Chica (5) registered boats may pass through the channels at minimum wake, but not stop, anchor, fish or land. Fleming Key Cut is one of those channels.',
  '165.764': 'Coast Guard waters at Trumbo Point, Key West. No entry without permission. Boats may pass through Fleming Key Cut and the Key West Bight channel at safe speed, but not anchor, loiter or fish.',
};
const WHALE_NOTE = 'Right whales: it is illegal to come within 500 yards of a North Atlantic right whale anywhere (50 CFR 224.103). From Nov 15 to Apr 15, boats 65 ft and longer must keep to 10 knots or less in the Southeast slow zone (about Brunswick, GA to just south of St. Augustine). Smaller boats are asked to slow down too. Calving mothers rest near the surface and are hard to see.';

/**
 * Explanation for one chart class. Each entry:
 *  name: card title, what: what it is, angler: what it means for you, group: section in Learn the chart
 */
export const CLASSES = {
  depare: { group: 'Water and depth', name: 'Depth area', what: 'The water depth band at low tide. The chart shades water by depth: the darker the blue, the shallower.', angler: 'Depths are at Mean Lower Low Water (average lowest daily tide). Most of the time you will have a little more water than the chart shows, but a very low (spring or new/full moon) tide or days of strong west or northwest wind can give you less.' },
  depcnt: { group: 'Water and depth', name: 'Depth contour', what: 'A line joining points of the same depth, like the lines on a hiking map.', angler: 'Where contours bunch together the bottom drops off fast. Ledges, breaks and drop-offs hold bait and fish.' },
  soundg: { group: 'Water and depth', name: 'Sounding', what: 'A measured depth at that exact spot, in feet at low tide.', angler: 'A small number among bigger ones can be a hump or rock worth checking on your sounder.' },
  drgare: { group: 'Water and depth', name: 'Dredged channel', what: 'A channel dug to a set depth, usually kept up by the Army Corps of Engineers.', angler: 'Big ships use these. Do not anchor or drift in the channel. The edges (channel ledges) often hold fish.' },
  unsare: { group: 'Water and depth', name: 'Unsurveyed area', what: 'No depth survey here. The chart does not know how deep it is.', angler: 'Go slow and watch your sounder.' },
  lndare: { group: 'Land and shore', name: 'Land', what: 'Dry land at high tide.', angler: '' },
  coalne: { group: 'Land and shore', name: 'Shoreline', what: 'The high-water shoreline.', angler: '' },
  slcons_l: { group: 'Land and shore', name: 'Shoreline structure', what: 'Seawall, pier, jetty, rip rap, ramp or wharf.', angler: 'Rock and pilings hold sheepshead, redfish, snook and flounder. Ruins are coded as ruined and can still be under water.' },
  slcons_a: { group: 'Land and shore', name: 'Shoreline structure', what: 'Pier, rip rap or similar built along the shore.', angler: 'Good structure for inshore fish.' },
  bridge_l: { group: 'Land and shore', name: 'Bridge', what: 'A bridge. The tap card shows its clearance when NOAA has it.', angler: 'Bridge pilings and shadow lines are classic snook, sheepshead and redfish spots. Check clearance before you pass under.' },
  bridge_a: { group: 'Land and shore', name: 'Bridge', what: 'A bridge. The tap card shows its clearance when NOAA has it.', angler: 'Bridge pilings and shadow lines are classic snook, sheepshead and redfish spots. Check clearance before you pass under.' },
  cblohd: { group: 'Land and shore', name: 'Overhead power or phone line', what: 'A cable strung across the water. Clearance is in feet above high water.', angler: 'Mind tall outriggers and antennas.' },
  pipohd: { group: 'Land and shore', name: 'Overhead pipeline', what: 'A pipe carried across the water.', angler: 'Check clearance.' },
  pylons_p: { group: 'Land and shore', name: 'Pylon or pole', what: 'A power pole or tower.', angler: '' },
  pylons_a: { group: 'Land and shore', name: 'Bridge pier', what: 'The base of a bridge in the water.', angler: 'Fish stack up on the down-current side.' },
  buaare: { group: 'Land and shore', name: 'Town', what: 'Built-up area.', angler: '' },
  rivers: { group: 'Land and shore', name: 'River', what: '', angler: '' },
  lakare: { group: 'Land and shore', name: 'Lake', what: '', angler: '' },

  wrecks_p: { group: 'Bottom, wrecks and hazards', name: 'Wreck', what: 'A sunken vessel.', angler: 'Wrecks are some of the best bottom fishing spots, but they snag anchors and gear. A number is the least depth over it.' },
  wrecks_a: { group: 'Bottom, wrecks and hazards', name: 'Wreck', what: 'A sunken vessel or wreckage area.', angler: 'Fish it, but anchor up-current so you do not hang the wreck.' },
  obstrn_p: { group: 'Bottom, wrecks and hazards', name: 'Obstruction', what: 'Something on the bottom that can be a danger: snag, piling, old structure, debris.', angler: 'Often holds fish. Also snags anchors and gear.' },
  obstrn_l: { group: 'Bottom, wrecks and hazards', name: 'Obstruction', what: 'A barrier or line of obstructions.', angler: '' },
  obstrn_a: { group: 'Bottom, wrecks and hazards', name: 'Obstruction area', what: 'An area with obstructions on the bottom.', angler: '' },
  uwtroc: { group: 'Bottom, wrecks and hazards', name: 'Rock', what: 'A rock underwater or at the surface.', angler: 'Hazard to props and hulls. Also structure.' },
  ofsplf_p: { group: 'Bottom, wrecks and hazards', name: 'Platform', what: 'A fixed platform or structure in the water.', angler: '' },
  pilpnt: { group: 'Bottom, wrecks and hazards', name: 'Pile or stake', what: 'A post or stake in the water.', angler: 'Can hold sheepshead and snapper. Easy to hit at night.' },
  fshfac_l: { group: 'Bottom, wrecks and hazards', name: 'Fish trap or weir', what: 'Fixed fishing gear.', angler: 'Keep clear of the gear.' },
  fshfac_a: { group: 'Bottom, wrecks and hazards', name: 'Fish weir area', what: 'Fixed fishing gear area.', angler: 'Keep clear of the gear.' },
  wattur_p: { group: 'Bottom, wrecks and hazards', name: 'Breakers', what: 'Waves break here, usually over a shoal or bar.', angler: 'Danger in a swell. Inlet bars can break without warning on an outgoing tide.' },
  wattur_a: { group: 'Bottom, wrecks and hazards', name: 'Breakers', what: 'Waves break here, usually over a shoal or bar.', angler: 'Danger in a swell.' },
  sbdare_p: { group: 'Bottom, wrecks and hazards', name: 'Bottom type', what: 'What the bottom is made of, from samples (S = sand, M = mud, Sh = shells, Co = coral, Rk = rock, G = gravel; hrd = hard, sft = soft).', angler: 'Hard, rock, coral or shell bottom offshore is where reef fish live. Sand and mud flats hold flounder and drum.' },
  sbdare_a: { group: 'Bottom, wrecks and hazards', name: 'Bottom type area', what: 'An area of rock or coral bottom.', angler: 'Live bottom: grouper, snapper and sea bass country.' },
  weddkl_a: { group: 'Bottom, wrecks and hazards', name: 'Sea grass', what: 'Sea grass beds.', angler: 'Trout, redfish and bait live here. Do not run your prop through grass: idle or pole across.' },
  weddkl_p: { group: 'Bottom, wrecks and hazards', name: 'Sea grass', what: 'Sea grass.', angler: 'Do not prop-scar grass.' },
  sndwav_a: { group: 'Bottom, wrecks and hazards', name: 'Sand waves', what: 'Moving underwater sand ridges. Depths here change over time.', angler: 'Bait and fish hold on the down-current side of the ridges.' },
  sndwav_p: { group: 'Bottom, wrecks and hazards', name: 'Sand waves', what: 'Moving underwater sand ridges.', angler: '' },
  spring: { group: 'Bottom, wrecks and hazards', name: 'Spring', what: 'A freshwater spring.', angler: 'In winter, springs are warmer than the river and can hold fish.' },
  marcul_p: { group: 'Bottom, wrecks and hazards', name: 'Shellfish farm or oyster bar', what: 'Oyster or clam bed.', angler: 'Oyster bars hold redfish and trout. Hard on hulls at low tide.' },

  boylat: { group: 'Buoys, beacons and lights', name: 'Channel buoy', what: 'Marks the side of a channel.', angler: 'Red, Right, Returning: coming in from sea, keep red on your right (starboard) and green on your left. Red buoys are even numbers, green are odd. It is illegal to tie up to a buoy.' },
  boysaw: { group: 'Buoys, beacons and lights', name: 'Safe water buoy (sea buoy)', what: 'Red and white striped. Marks the start of a channel or safe water all around.', angler: 'The sea buoy is the usual start and end point for running offshore.' },
  boyspp: { group: 'Buoys, beacons and lights', name: 'Special buoy', what: 'Yellow or white buoy marking something special: a spoil area, a cable, a research or wave buoy, a zone edge.', angler: 'Not a channel mark. Read the name on the card.' },
  boycar: { group: 'Buoys, beacons and lights', name: 'Cardinal buoy', what: 'Shows which side of a danger the safe water is on.', angler: '' },
  boyisd: { group: 'Buoys, beacons and lights', name: 'Isolated danger buoy', what: 'Black and red. Sits on top of a small danger with safe water around it.', angler: 'Do not pass close.' },
  bcnlat: { group: 'Buoys, beacons and lights', name: 'Daybeacon', what: 'A fixed sign on a pole marking the side of a channel: red triangles (even numbers) and green squares (odd numbers).', angler: 'Same rule as buoys: red on your right coming in from sea. On the Intracoastal Waterway, heading south, red marks are on your right (the mainland side). A small yellow triangle on a mark means treat it like a red mark for the ICW; a yellow square means treat it like green.' },
  bcnspp: { group: 'Buoys, beacons and lights', name: 'Special daybeacon', what: 'A fixed sign or light marking something special (shoal, aquaculture, jetty end, no wake).', angler: '' },
  bcnsaw: { group: 'Buoys, beacons and lights', name: 'Safe water beacon', what: 'Red and white fixed mark with safe water all around.', angler: '' },
  bcnisd: { group: 'Buoys, beacons and lights', name: 'Isolated danger beacon', what: 'Marks a small danger.', angler: '' },
  bcncar: { group: 'Buoys, beacons and lights', name: 'Cardinal beacon', what: 'Shows which side of a danger the safe water is on.', angler: '' },
  lights: { group: 'Buoys, beacons and lights', name: 'Light', what: 'A navigation light. The label next to it is its pattern.', angler: 'At night, match the pattern you see to the label to know which mark it is.' },
  litflt: { group: 'Buoys, beacons and lights', name: 'Light float', what: 'A floating light.', angler: '' },
  lndmrk: { group: 'Land and shore', name: 'Landmark', what: 'A tower, tank, stack or other object you can see from the water.', angler: 'Handy for lining up your spot by eye.' },
  smcfac: { group: 'Land and shore', name: 'Boat facility', what: 'Ramp, marina, pump-out or hoist.', angler: '' },

  cblare: { group: 'Zones on the water', name: 'Cable area', what: 'Power or phone cables run along the bottom inside this area.', angler: 'Fishing with rod and reel is fine, but do NOT anchor, drag, or trawl here. An anchor can hook a cable: damaging one is a federal offense (47 U.S.C. 21-22) and a power cable can be deadly. Drift or use spot-lock instead.' },
  cblsub: { group: 'Zones on the water', name: 'Submarine cable', what: 'A single cable on the bottom.', angler: 'Do not anchor on or near it.' },
  pipare: { group: 'Zones on the water', name: 'Pipeline area', what: 'Pipelines (water, sewer, fuel, gas) run along or under the bottom here.', angler: 'Do not anchor or drag gear here. Fishing is fine.' },
  pipsol: { group: 'Zones on the water', name: 'Submarine pipeline', what: 'A pipe on or under the bottom.', angler: 'Do not anchor on it.' },
  resare: { group: 'Zones on the water', name: 'Restricted area', what: 'An area with special rules. The kind and rule number are on this card.', angler: 'Read the rule before you anchor, fish or enter.' },
  achare: { group: 'Zones on the water', name: 'Anchorage', what: 'An area set aside for ships or boats to anchor (33 CFR 110).', angler: 'Ships may anchor here or swing on long chains. Do not anchor right next to a ship, and watch for anchor chains when fishing near one.' },
  achbrt_p: { group: 'Zones on the water', name: 'Anchor berth', what: 'A numbered spot for one ship to anchor; the circle is its swing room.', angler: 'Keep out of the circle if a ship is using it.' },
  fairwy: { group: 'Zones on the water', name: 'Shipping channel (fairway)', what: 'The main traffic lane for ships into port or along the Intracoastal Waterway.', angler: 'Big ships cannot stop or turn for you. Do not anchor or drift in the channel. Fish the edges and keep a lookout.' },
  tsslpt: { group: 'Zones on the water', name: 'Traffic lane', what: 'A one-way lane for ships, like a highway.', angler: 'Do not fish or drift in the lane. Cross it at a right angle and quickly.' },
  tsezne: { group: 'Zones on the water', name: 'Traffic separation zone', what: 'The median between two ship lanes.', angler: 'Fishing is allowed but ships pass close on both sides. Keep a lookout.' },
  tssbnd: { group: 'Zones on the water', name: 'Traffic scheme edge', what: 'Edge of a ship traffic scheme.', angler: '' },
  tselne: { group: 'Zones on the water', name: 'Traffic separation line', what: 'Divides ship lanes.', angler: '' },
  prcare: { group: 'Zones on the water', name: 'Precautionary area', what: 'Ships come together here from several directions. Off northeast Florida these are also whale-avoidance routing areas.', angler: 'Keep a sharp lookout for ships and for whales in winter.' },
  istzne: { group: 'Zones on the water', name: 'Inshore traffic zone', what: 'Water between a ship lane and the coast, for local boats.', angler: '' },
  twrtpt: { group: 'Zones on the water', name: 'Recommended ship route', what: 'A route ships are asked to use. Off northeast Florida these are right whale avoidance routes.', angler: 'Ships follow these into Jacksonville and Fernandina. Keep a lookout.' },
  rctlpt: { group: 'Zones on the water', name: 'Recommended traffic lane', what: 'A lane ships are asked to use.', angler: '' },
  dwrtpt: { group: 'Zones on the water', name: 'Deep water route', what: 'A route for deep-draft ships.', angler: '' },
  rectrc: { group: 'Zones on the water', name: 'Recommended track', what: 'A suggested line to steer through a channel or waterway.', angler: '' },
  navlne: { group: 'Zones on the water', name: 'Range line', what: 'Line two range lights or marks up and you are in the middle of the channel.', angler: '' },
  mipare: { group: 'Zones on the water', name: 'Military danger zone', what: 'A firing, bombing or exercise area (33 CFR 334).', angler: 'Many are open to boats and fishing except when in use; some are closed at all times. Check the rule number on this card and listen to VHF 16 for range warnings.' },
  dmpgrd: { group: 'Zones on the water', name: 'Spoil or dumping area', what: 'Where dredged sand and mud (spoil) is dumped. Depths can be shallower than charted.', angler: 'Spoil piles can make humps that hold fish, but the bottom changes. "Explosives dumping ground" means old munitions may be on the bottom: do not anchor or trawl, and never touch anything you bring up.' },
  dmpgrd_p: { group: 'Zones on the water', name: 'Dumping ground', what: 'Spoil or old dumping site.', angler: 'Do not anchor or trawl at explosives dumping sites.' },
  ctnare: { group: 'Zones on the water', name: 'Caution area', what: 'Something here needs extra care. The note on this card says what.', angler: 'Read the note.' },
  ctnare_p: { group: 'Zones on the water', name: 'Caution', what: 'A note from NOAA about something to watch for here.', angler: '' },
  marcul: { group: 'Zones on the water', name: 'Aquaculture', what: 'A shellfish or fish farm lease.', angler: 'Gear in the water. Stay off the lease.' },
  fshgrd: { group: 'Zones on the water', name: 'Fishing ground', what: 'A named fishing area.', angler: '' },
  splare: { group: 'Zones on the water', name: 'Seaplane landing area', what: 'Seaplanes land and take off here.', angler: '' },
  pilbop: { group: 'Zones on the water', name: 'Pilot boarding area', what: 'Where harbor pilots climb aboard ships.', angler: 'Ships slow down and pilot boats run fast here. Stay clear.' },
  fryare: { group: 'Zones on the water', name: 'Ferry route', what: 'A ferry crosses here often.', angler: 'Keep clear of the ferry.' },
  hulkes_p: { group: 'Bottom, wrecks and hazards', name: 'Old hull', what: 'A hull that is aground or permanently moored.', angler: 'Good structure. Keep clear of loose metal.' },
  hulkes_a: { group: 'Bottom, wrecks and hazards', name: 'Old hull', what: 'A hull that is aground or permanently moored.', angler: 'Good structure. Keep clear of loose metal.' },
  ofsplf_a: { group: 'Bottom, wrecks and hazards', name: 'Platform', what: 'A fixed platform or structure in the water.', angler: '' },
  fshfac_p: { group: 'Bottom, wrecks and hazards', name: 'Fish trap, stake or weir', what: 'Fixed fishing gear.', angler: 'Keep clear of the gear.' },
  lndare_p: { group: 'Land and shore', name: 'Small island or rock above water', what: 'Too small to draw to scale.', angler: '' },
  damcon_p: { group: 'Land and shore', name: 'Dam', what: '', angler: 'Keep back from the current above and below it.' },
  gatcon_p: { group: 'Land and shore', name: 'Gate or lock', what: '', angler: '' },
  slcons_p: { group: 'Land and shore', name: 'Shoreline structure', what: 'Pier, dolphin, ramp or similar, too small to draw to scale.', angler: '' },
  logpon_p: { group: 'Bottom, wrecks and hazards', name: 'Log pond', what: 'Floating or sunken logs.', angler: 'Logs can be just under the surface.' },
  logpon: { group: 'Bottom, wrecks and hazards', name: 'Log pond', what: 'Floating or sunken logs.', angler: 'Logs can be just under the surface.' },
  watfal_p: { group: 'Bottom, wrecks and hazards', name: 'Rapids or falls', what: '', angler: 'Not safe for boats.' },
  watfal_a: { group: 'Bottom, wrecks and hazards', name: 'Rapids', what: '', angler: 'Not safe for boats.' },
  wattur_l: { group: 'Bottom, wrecks and hazards', name: 'Breakers', what: 'Waves break here, usually over a shoal or bar.', angler: 'Danger in a swell.' },
  sndwav_l: { group: 'Bottom, wrecks and hazards', name: 'Sand waves', what: 'Moving underwater sand ridges. Depths here change over time.', angler: '' },
  marcul_l: { group: 'Zones on the water', name: 'Aquaculture', what: 'A shellfish or fish farm.', angler: 'Gear in the water. Keep off.' },
  locmag: { group: 'Bottom, wrecks and hazards', name: 'Compass trouble', what: 'Something here pulls a magnetic compass off.', angler: 'Trust the GPS course here, not the compass.' },
  locmag_p: { group: 'Bottom, wrecks and hazards', name: 'Compass trouble', what: 'Something here pulls a magnetic compass off.', angler: 'Trust the GPS course here, not the compass.' },
  convyr: { group: 'Land and shore', name: 'Overhead conveyor', what: 'A conveyor carried across the water.', angler: 'Check clearance.' },
  convyr_a: { group: 'Land and shore', name: 'Overhead conveyor', what: 'A conveyor carried across the water.', angler: 'Check clearance.' },
  daymar: { group: 'Buoys, beacons and lights', name: 'Day marker', what: 'A painted board that marks a spot by day.', angler: '' },
  fogsig: { group: 'Buoys, beacons and lights', name: 'Sound signal', what: 'A horn, bell or whistle.', angler: '' },
  rtpbcn: { group: 'Buoys, beacons and lights', name: 'Radar beacon', what: 'Shows up as a code on radar.', angler: '' },
  sistat: { group: 'Buoys, beacons and lights', name: 'Signal station', what: 'Shows traffic or weather signals.', angler: '' },
  morfac_p: { group: 'Buoys, beacons and lights', name: 'Mooring post or buoy', what: 'For ships or boats to tie to.', angler: 'Dolphins and posts hold sheepshead.' },
  achbrt_a: { group: 'Zones on the water', name: 'Anchor berth', what: 'A spot for one ship to anchor.', angler: 'Keep out if a ship is using it.' },
  ctsare: { group: 'Zones on the water', name: 'Cargo transfer area', what: 'Ships move cargo or fuel to each other here.', angler: 'Keep well clear of ships tied together.' },
  ospare: { group: 'Zones on the water', name: 'Offshore works', what: 'Oil, gas or wind works.', angler: '' },
  swpare: { group: 'Water and depth', name: 'Swept area', what: 'Checked with a wire or sonar: nothing sticks up above the depth shown.', angler: '' },
  fryare_a: { group: 'Zones on the water', name: 'Ferry route', what: 'A ferry crosses here often.', angler: 'Keep clear of the ferry.' },
  sparse: { group: 'Water and depth', name: 'Few details on this chart', what: 'NOAA left most depths and hazards off the chart here.', angler: 'Zoom in: a more detailed chart may take over. If the gray stays, there is none, so go slow and watch your sounder.' },
  seaare: { group: 'Land and shore', name: 'Named water', what: '', angler: '' },
};

/** Fish havens and the other obstruction kinds that matter to an angler */
const CATOBS = {
  'fish haven': ['Fish haven (artificial reef)', 'A permitted artificial reef: rubble, concrete, ships or reef modules placed to make fish habitat. The number is the least depth over it when known.', 'Prime bottom fishing. Gear snags easily: fish it on a drift or anchor up-current.'],
  'foul area': ['Foul area', 'Bottom with debris or wreckage that can snag anchors and nets.', 'Often holds fish, but expect hang-ups.'],
  'foul ground': ['Foul ground', 'Bottom that fouls anchors and nets but is not a danger to boats above it.', 'Often holds fish, but expect hang-ups.'],
  'snag/stump': ['Snag or stump', 'A snag, stump or debris on the bottom.', ''],
  crib: ['Crib', 'An old submerged wooden frame or box.', 'Structure that can hold fish.'],
  boom: ['Boom', 'A floating barrier.', 'Keep clear.'],
  diffuser: ['Outfall diffuser', 'The end of a sewer or water outfall pipe.', 'Do not anchor here.'],
};

const NATSUR = { sand: 'sand', mud: 'mud', clay: 'clay', silt: 'silt', stone: 'stones', gravel: 'gravel', pebbles: 'pebbles', cobbles: 'cobbles', rock: 'rock', coral: 'coral', shells: 'shells', boulder: 'boulders', lava: 'lava' };

/** Explanation card for one rendered feature: { cls, title, what, angler, facts[], warn } */
export function describe(cls, p = {}) {
  const base = CLASSES[cls] || { name: cls, what: '', angler: '' };
  let title = base.name, what = base.what, angler = base.angler, warn = '';
  const facts = [];
  let name = p.OBJNAM && !/^[A-Z]{1,3}\d?$/.test(p.OBJNAM) ? p.OBJNAM : '';

  if (cls === 'depare') {
    if (p.d1 != null && p.d1 < 0) facts.push(`Dries: up to ${-p.d1} ft above the water at low tide`);
    else if (p.d1 != null) facts.push(`Depth at low tide: ${p.d1}${p.d2 != null ? ` to ${p.d2}` : '+'} ft`);
    if (p.d1 != null && p.d1 < 0) what = 'Uncovers at low tide (mud flat, sand bar or oyster bar). Shown green.';
  }
  if (cls === 'depcnt' && p.ft != null) facts.push(`${p.ft} ft line`);
  if (cls === 'soundg' && p.ft != null) facts.push(`${p.ft} ft at low tide`);
  if (cls === 'drgare' && p.ft != null) facts.push(`Dredged to ${p.ft} ft${p.QUASOU == 10 ? ' (maintained)' : ''}`);
  if (cls === 'obstrn_p' || cls === 'obstrn_a') {
    const k = CATOBS[p.CATOBS];
    if (k) { title = k[0]; what = k[1]; angler = k[2] || angler; }
    if (name && p.CATOBS === 'fish haven') facts.push(`Name or code: ${p.OBJNAM}`);
    else if (p.OBJNAM) facts.push(`Name: ${p.OBJNAM}`);
  }
  if (cls.startsWith('wrecks') && p.CATWRK) facts.push(String(p.CATWRK).startsWith('wreck showing any') ? 'Part of the wreck shows above water' : cap(String(p.CATWRK).replace(' (test)', ''))) // NOAA's data cuts the longer wording off;
  if (p.ft != null && ['obstrn_p', 'obstrn_a', 'wrecks_p', 'wrecks_a', 'uwtroc'].includes(cls)) facts.push(`Least depth over it: ${p.ft} ft`);
  if (p.WATLEV && ['obstrn_p', 'obstrn_a', 'obstrn_l', 'wrecks_p', 'wrecks_a', 'uwtroc', 'slcons_l', 'slcons_a', 'marcul_p'].includes(cls)) facts.push(cap(WATLEV[p.WATLEV] || ''));
  if (p.QUASOU && ['obstrn_p', 'obstrn_a', 'wrecks_p', 'uwtroc'].includes(cls) && QUASOU[p.QUASOU]) facts.push(cap(QUASOU[p.QUASOU]));
  if (p.CONDTN == 2) facts.push('Ruins');
  if (cls === 'sbdare_p' || cls === 'sbdare_a') {
    const sur = String(p.NATSUR || '').split(',').map((s) => NATSUR[s.trim()] || s.trim()).filter(Boolean).join(' and ');
    const qua = String(p.NATQUA || '').split(',').map((s) => s.trim()).filter(Boolean).join(', ');
    if (sur) facts.push(`Bottom: ${[qua, sur].filter(Boolean).join(' ')}`);
  }
  if (cls === 'slcons_l' || cls === 'slcons_a') { if (p.CATSLC) title = cap(p.CATSLC); }
  if (cls.startsWith('bridge')) {
    if (p.CATBRG) title = cap(p.CATBRG);
    if (p.VERCLR_ft != null) facts.push(`Clearance: ${p.VERCLR_ft} ft above high water`);
    if (p.VERCCL_ft != null) facts.push(`Clearance closed: ${p.VERCCL_ft} ft`);
    if (p.VERCOP_ft != null) facts.push(`Clearance open: ${p.VERCOP_ft} ft`);
    if (p.HORCLR_ft != null) facts.push(`Width between fenders: ${p.HORCLR_ft} ft`);
  }
  if (cls === 'cblohd' || cls === 'pipohd') {
    if (p.VERCSA_ft != null) facts.push(`Safe clearance: ${p.VERCSA_ft} ft`); // NOAA gives this for some power lines, with room for the current to jump
    if (p.VERCLR_ft != null) facts.push(`Clearance: ${p.VERCLR_ft} ft`);
    if (p.VERCSA_ft == null && p.VERCLR_ft == null) facts.push('Height not on the chart');
  }
  if (cls === 'cblare' || cls === 'cblsub') { if (p.CATCBL) facts.push(cap(p.CATCBL)); }
  if (cls === 'resare') {
    const k = CATREA[p.CATREA];
    if (k) { title = k[0]; what = k[1]; }
    if (/right whale/i.test(p.OBJNAM || '') || /224\.10[35]|226\.203/.test(p.INFORM || '')) warn = WHALE_NOTE;
    if (/Southeast SMA/i.test(p.OBJNAM || '')) { title = 'Right whale slow zone (Southeast SMA)'; what = 'Seasonal Management Area for North Atlantic right whales, the winter calving grounds.'; angler = 'Fishing is allowed. Slow down and watch for whales in winter, and stay 500 yards away from any right whale.'; warn = WHALE_NOTE; }
    if (/critical habitat/i.test(p.OBJNAM || '')) { title = 'Right whale critical habitat'; name = ''; what = 'Winter calving grounds of the North Atlantic right whale.'; angler = 'No limits on fishing or anchoring for recreational boats here. In winter (about Nov 15 to Apr 15), watch for whales, slow down, and stay 500 yards away.'; }
    if (/Ship Reporting/i.test(p.OBJNAM || '')) { title = 'Ship reporting area (right whales)'; name = ''; what = 'Ships 300 gross tons and up must report in by radio when entering, Nov 15 to Apr 15, so they can be told where whales are.'; angler = 'Does not apply to recreational boats.'; }
  }
  if (cls === 'resare' || cls === 'mipare' || cls === 'ctnare') {
    const zone = ZONE_RULES[String(p.INFORM || '').match(/33 ?CFR ?((?:Part )?(?:334|165)\.\d+)/)?.[1].replace('Part ', '')];
    if (zone) { what = zone; angler = 'Read the full rule before you go.'; }
  }
  if (cls === 'prcare' || cls === 'twrtpt') { if (/whale/i.test(p.INFORM || '')) warn = WHALE_NOTE; }
  if (cls === 'dmpgrd' || cls === 'dmpgrd_p') { if (/explosive/i.test(p.CATDPG || '')) { title = 'Explosives dumping ground'; warn = 'Old munitions may be on the bottom. Do not anchor or trawl. If you bring something up that looks like ordnance, do not touch it: note the position and call the Coast Guard (VHF 16).'; } else if (p.CATDPG) title = 'Spoil area'; }
  if (cls === 'achare' && p.CATACH) facts.push(cap(p.CATACH));
  if (cls === 'achbrt_p' && p.RADIUS) facts.push(`Swing circle ${Math.round(p.RADIUS * M2FT)} ft`);
  if (cls.startsWith('boy') || cls.startsWith('bcn')) {
    const col = colourWords(p.COLOUR);
    const shp = p.BOYSHP || p.BCNSHP;
    if (cls === 'boylat' || cls === 'bcnlat') {
      const side = { 1: 'Keep it on your LEFT (port) coming in from sea', 2: 'Keep it on your RIGHT (starboard) coming in from sea', 3: 'Main channel is to the right (preferred channel mark)', 4: 'Main channel is to the left (preferred channel mark)' }[p.CATLAM];
      if (side) facts.push(side);
    }
    if (col || shp) facts.push(cap([col, shp].filter(Boolean).join(' ')));
    if (cls === 'boyspp' || cls === 'bcnspp') { if (/wave/i.test(name + (p.INFORM || ''))) what = 'A scientific wave or weather buoy.'; }
  }
  if (cls === 'lights') {
    const lab = lightLabel(p);
    if (lab) {
      const chr = LITCHR[Number(p.LITCHR)];
      const n = String(p.SIGGRP || '').match(/^\((\d+)\)$/);
      const kind = n && Number(n[1]) > 1 ? `${n[1]} ${chr === 'Q' ? 'quick flashes' : chr === 'Oc' ? 'eclipses' : 'flashes'} in a group` : (LITCHR_WORDS[chr] || chr);
      facts.push(`${lab}: ${[colourWords(p.COLOUR), kind].filter(Boolean).join(', ')}${p.SIGPER ? `, repeats every ${+Number(p.SIGPER).toFixed(1)} seconds` : ''}`);
    }
    if (p.VALNMR) facts.push(`Seen about ${p.VALNMR} nautical miles away`);
    if (p.HEIGHT_ft != null) facts.push(`${p.HEIGHT_ft} ft above high water`);
  }
  if (cls === 'lndmrk' && p.CATLMK) title = cap(p.CATLMK);
  if (cls === 'fairwy' && p.TRAFIC == 4) facts.push('Two-way traffic');
  if (name && !title.toLowerCase().includes(name.toLowerCase()) && !facts.some((f) => f.includes(name)) && cls !== 'obstrn_p' && cls !== 'obstrn_a') title = `${title}: ${name}`;
  if (p.INFORM) facts.push(`Chart note: ${p.INFORM}${String(p.INFORM).length >= 250 ? '...' : ''}`);
  const rule = String(p.INFORM || '').match(/\d{2} CFR [\d.]+[a-z]?/);
  if (rule) facts.push(`Rule: ${rule[0]} (search it on ecfr.gov)`);
  if (p.DSNM) facts.push(`Source: NOAA chart cell ${String(p.DSNM).replace('.000', '')}${p.SORDAT ? `, data from ${String(p.SORDAT).slice(0, 4)}` : ''}`);
  return { cls, title, what, angler, facts: facts.filter(Boolean), warn };
}


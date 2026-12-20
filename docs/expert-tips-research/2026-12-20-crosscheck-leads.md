# Captain tips cross-check, 2026-12-20: leads for the rules back-check

Fishing aid only. Not for navigation. These are leads, not changes: each rests on one to three reports. A rules change
goes through the normal back-check in [SCORING.md](../SCORING.md) and Samuel's typed "Ok".

## What was done

- Four parallel checkers read every captain tip in `data/expert-tips.json` (grouped: offshore pelagics, kings/cobia/
  tarpon/sharks, reef and bottom, inshore and general) against `data/hotspot-rules.json`, `data/tackle.json`, the
  trolling library and `docs/species/`, and against each other and the forum/club tips in `data/community-tips.json`.
- They added `verification.supported_by` links (a different person in a different source making the same point),
  `verification.science_support` (FWC/FWRI, NOAA, Sea Grant, UF/IFAS and peer-reviewed pages actually opened that
  day) and hand `review` statuses with notes naming the entry checked.
- A second, stricter pass by two separate auditors re-read all 356 links and removed 159 that only shared a topic,
  backed one detail of a multi-part tip, or had numbers that didn't match. 197 links remain.
- Captains quoted in the same article, and captains from the same charter company, were never linked to each other.
- Overrides: `price_sword_moon` moved from conflicts to differs (mixed moon evidence); Jorgensen's tiger-shark leader
  tip set to conflicts (its 14/0 J hook is not allowed for sharks with natural bait; FWC requires circle hooks).
- Fixes: two Carlos Rodriguez king tips had guessed regions (the article names no port), now statewide; Altman's
  December wreck-jig cobia tip had February added by mistake, now December only.

Result: usable captain tips went from 77 to 211 of 465 (A 34, B 52, C 125); NE Florida in December from 14 to 35.

## Leads

- Swordfish and the moon: price_sword_moon was marked 'conflicts', but the NC Sea Grant summary of Andrzejaczek et al. 2024 says swordfish catch rates rise with moon illumination (fish just sit deeper, Lerner 2013; Boyle fishes night baits to 900 ft under a full moon). Review set to differs (one study each way), no longer blocked. The app has no moon factor; worth a look if one is ever added.
- SE Florida summer sailfish: Capt. Scott Fawcett reports a good July-August bite about 6 mi off Martin County, and Rooker et al. 2016 put peak sailfish spawning in the Straits of Florida in July-August. The app scores SE sailfish 0.4 in Jul-Aug. One captain plus spawning data (spawning alone was not enough to change wahoo seasons before), so a lead only.
- Wahoo high-speed numbers: Tim Altman says NE tournament crews troll about 20 kn and Kevin Lanier (Panhandle) 14-18 mph (~12-16 kn); with Poveromo's 10-15 kn and Brandenburg's 11-14 kn (Keys), the app's '14-18 kn' wording could read 'about 12-20 kn'. Same lead as the earlier gp_wahoo_speed note.
- Swordfish daytime gear: Stanczyk, Panos and Boyle all use 9/0-11/0 J hooks on about 5-6 ft of 300 lb with 150 ft wind-ons and lights 15-40 ft above the bait, while tackle.json sword_rig shows only the Taute rig (18/0 circle, 15 ft 250 lb, strobe 5 ft up). Worth adding a J-hook variation to tackle.json.
- NE winter cobia: Altman (85-120 ft on bottom structure, deeper wrecks jig well by early Dec), Eden (Dec-Jan wrecks/reefs at 68-72 F) and Bump (Nov wreck spoons) vs app NE season Dec 0.3 / Jan 0.25 / Feb 0.2. Perkinson 2019 puts winter cobia on shelf waters off north Florida (data limited). Worth a back-check of NE Dec-Jan on deeper offshore structure.
- tackle.json tiger_shark has no 'prohibited in state waters, keep in the water' note (great_hammerhead has one); FWC shark page (opened 2026-12-20) lists tiger and lemon sharks as prohibited.
- Josh Jorgensen tiger tip (2017) includes a 14/0 Mustad 7754 J hook: not legal now for sharks with natural bait; if shown in Trip prep it needs that caveat.
- Kings on jigs: Kosiba (butterfly jigs over wrecks, wire tippet) and Rodriguez (slow-pitch, 20 lb braid, #3-4 wire) plus Jorgensen's incidental king on a vertical jig. tackle.json has no king jigging variation; candidate addition.
- Space Coast tripletail Dec-Feb on the Canaveral buoys at 68-70 F (Tanner/Lum/Gorichky, one article) vs app ECF Dec-Feb 0.3 and best band from 75 F; FWC says spring-fall, UF/IFAS Apr-Oct (Gulf). Single-source lead only.
- NE beach tarpon float rig (Eggers: <=3 ft of 80 lb) vs tackle.json tarpon_live (11 ft of 100-130 lb, Boca Grande pass data): tackle may need a beach/pogy-pod variation.
- Black sea bass, Gulf coast: two independent captains (william_toney_sea_bass_shallow, Big Bend May, 6-10 ft with fish over 15 in; ray_markham_sea_bass_shallow_shad, West Central Oct, 10-20 ft) put sea bass shallower than the app's 15 ft minimum / 45 ft core start. FWC profile says adults generally 20-80 ft with juveniles shallower; UF Florida Museum says common over shallow rocky bottom and treats the Gulf stock separately. Worth a Gulf-only depth back-check (SEAMAP/FWRI fisheries-independent data) for BIGBEND/SW black_sea_bass.
- Gag, Big Bend: william_toney_gag_shallow_september reports gags as shallow as 8 ft in early September (app min 10 ft, core from 60 ft). FWRI Gulf gag page says immature females move to nearshore hard bottom (no depths given) and adults go offshore to spawn; tackle.json already lists trolled plugs over Big Bend rocks May-Nov. The 8 ft is the tip's real bottom depth, not a data error. Back-check BIGBEND gag minimum depth / nearshore score with FWRI or Big Bend survey data.
- mike_genoun_smoker_where (group2, checked as asked): the NE Mar/Dec 'scarce' flag comes from tagging a statewide migration claim ('both coasts, early spring and late fall', mid-high 70s water) with all six months in NE/ECF/SE. The claim's own 70s-water condition rules out NE in March/December, so this is a tagging overreach, not a rules disagreement. Suggested fix for the group2 owner: drop months 3 and 12 for NE (or split regions per month); the where_note says both coasts but no Gulf regions are tagged. Not patched here to avoid clashing with patch2.
- Independence note for the grader: genoun_mango_where/genoun_mango_summer (src_fsf_mad_for_mango) and bob_stone_close_spots_depth/john_ellis_big_mangroves (src_fsf_ponce_mango) are the same floridasportfishing.com 'Mad for Mango' Ponce Inlet article. The script's automatic 'independent poster gives matching numbers' points between them should probably not count. Likewise jimmy_laidler and brian_middleton work for the same charter (The Legend Fishing Adventures) in two spotlight pieces on the same site; I did not hand-link them.
- Black sea bass depth off South Florida: george_labonte_bsb_deep_south (300+ ft off Jupiter) is deeper than the app core (45-160) but inside the app max (350); UF Florida Museum reports sea bass to 425 ft. Kept as 'differs'; a one-person lead only.
- Blackfin tuna PAN season: the app scores Oct 0.2 (scarce), but Mark Hotza (FS Panhandle forecast) reports Oct blackfin over 25 lb off 30A/Destin. The app only has PAN Jun-Sep at 0.5. Back-check PAN fall blackfin (Sep-Nov) against SEAMAP/NOAA landings.
- Bonefish tide: tackle.json bonefish focus says 'rising tide', but Jamie Connell (FS Keys forecast) says Gulf-side flats fished best on the lower outgoing tides. tackle.json bonefish is basis 'estimate'; worth a look.
- Red drum spawning timing: FWC Gulf aerial surveys give nearshore aggregations Aug to mid-Nov (Sep-Nov season). Starling says NE bull reds spawn Sep-Dec, and the app keeps NE Dec at 0.8. That is consistent, but the ASMFC Atlantic peak is Aug-Sep: the app's NE Aug-Nov 1.0 fits.
- Snook cold: the app's snook sst min is 60.1 F and lethal 53.6 F. Purtlebaugh et al. 2020 uses 12.5 C (54.5 F) as lethal, so the app's lethal value is about 1 F low, which is minor.

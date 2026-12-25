"""What the app's chart does with every kind of thing in NOAA's chart data.

DRAWN: NOAA layer name -> (chart layer in our tiles, short class name). NOT_DRAWN: NOAA layer name -> why we leave it out.
Every NOAA layer must be in one of the two: build_chart.py stops when it meets one that isn't, so nothing goes missing unseen.
"""

DRAWN = {}


def _add(out, **names):
    for cls, layers in names.items():
        for n in layers.split():
            DRAWN[n] = (out, cls)


# depth shading and land
_add('water', depare='Depth_Area', drgare='Dredged_Area', unsare='Unsurveyed_Area', lakare='Lake_area', rivers='River_area Canal_area')
_add('land', lndare='Land_Area', buaare='Built_Up_Area Build_Up_Area')
_add('line', depcnt='Depth_Contour_line')
_add('snd', soundg='Sounding_point')
# shoreline and what is built along it
_add('shore', coalne='Coastline_line', slcons_l='Shoreline_Construction_line', lndare_l='Land_Area_line', rivers_l='River_line Canal_line',
     causwy_l='Causeway_line', dykcon_l='Dyke_line', damcon_l='Dam_line', gatcon_l='Gate_line', ponton_l='Pontoon_line Floating_Dock_line',
     bridge_l='Bridge_line', morfac_l='Mooring_Warping_Facility_line', oilbar='Oil_Barrier_line', watfal_l='Waterfall_line Rapids_line',
     berths_l='Berth_line')
_add('built', slcons_a='Shoreline_Construction_area', causwy_a='Causeway_area', dykcon_a='Dyke_area', damcon_a='Dam_area', gatcon_a='Gate_area',
     bridge_a='Bridge_area', pylons_a='Pylon_Bridge_Support_area', ponton_a='Floating_Dock_area', hulkes_a='Hulk_area', drydoc='Dry_Dock_area',
     docare='Dock_Area', lokbsn='Lock_Basin_area', morfac_a='Mooring_Warping_Facility_area', gridrn='Gridiron_area', forstc='Fortified_Structure_area',
     ofsplf_a='Offshore_Platform_area', watfal_a='Rapids_area')
# dangers
_add('haz', wrecks_p='Wreck_point', obstrn_p='Obstruction_point', uwtroc='Underwater_Awash_Rock_point', ofsplf_p='Offshore_Platform_point',
     pilpnt='Pile_point', fshfac_p='Fishing_Facility_point', wattur_p='Water_Turbulence_point', marcul_p='Marine_Farm_Culture_point',
     hulkes_p='Hulk_point', pylons_p='Pylon_Bridge_Support_point', lndare_p='Land_Area_point', damcon_p='Dam_point', gatcon_p='Gate_point',
     slcons_p='Shoreline_Construction_point', logpon_p='Log_Pond_point', watfal_p='Waterfall_point Rapids_point', dmpgrd_p='Dumping_Ground_point',
     ctnare_p='Caution_Area_point', locmag_p='Local_Magnetic_Anomaly_point', sndwav_p='Sand_Waves_point')
_add('hazl', obstrn_l='Obstruction_line', fshfac_l='Fishing_Facility_line', wattur_l='Water_Turbulence_line', marcul_l='Marine_Farm_Culture_line',
     cblohd='Cable_Overhead_line', pipohd='Pipeline_Overhead_line', convyr='Conveyor_line', sndwav_l='Sand_Waves_line')
_add('haza', wrecks_a='Wreck_area', obstrn_a='Obstruction_area', fshfac_a='Fishing_Facility_area', wattur_a='Water_Turbulence_area',
     logpon='Log_Pond_area', sndwav_a='Sand_Waves_area', locmag='Local_Magnetic_Anomaly_area', convyr_a='Conveyor_area')
# buoys, beacons, lights
_add('aid', boylat='Buoy_Lateral_point', boysaw='Buoy_Safe_Water_point', boyspp='Buoy_Special_Purpose_General_point', boycar='Buoy_Cardinal_point',
     boyisd='Buoy_Isolated_Danger_point', bcnlat='Beacon_Lateral_point', bcnsaw='Beacon_Safe_Water_point',
     bcnspp='Beacon_Special_Purpose_General_point', bcnisd='Beacon_Isolated_Danger_point', bcncar='Beacon_Cardinal_point',
     litflt='Light_Float_point', lights='Light_point', fogsig='Fog_Signal_point', rtpbcn='Radar_Transponder_Beacon_point',
     daymar='Daymark_point', morfac_p='Mooring_Warping_Facility_point', sistat='Signal_Station_Traffic_point Signal_Station_Warning_point')
# zones with rules, traffic
_add('zone', resare='Restricted_Area Restricted_Area_area', cblare='Cable_Area', pipare='Pipeline_Area', achare='Anchorage_Area',
     achbrt_a='Anchor_Berth_area', mipare='Military_Practice_Area', fairwy='Fairway_area', tsslpt='Traffic_Separation_Scheme_Lane_Part_area',
     tsezne='Traffic_Separation_Zone_area', prcare='Precautionary_Area', twrtpt='Two_Way_Route_Part_area', istzne='Inshore_Traffic_Zone_area',
     rctlpt='Recommended_Traffic_Lane_Part_area', dwrtpt='Deep_Water_Route_Part_area', dmpgrd='Dumping_Ground_area', ctnare='Caution_Area',
     pilbop='Pilot_Boarding_Place_area', marcul='Marine_Farm_Culture_area', splare='Sea_Plane_Landing_Area', fshgrd='Fishing_Ground_area',
     ctsare='Cargo_Transhipment_Area', ospare='Offshore_Production_Area', swpare='Swept_Area', fryare_a='Ferry_Route_area', rectrk_a='Recommended_Track_area')
_add('zline', cblsub='Cable_Submarine_line', pipsol='Pipeline_Submarine_on_land_line', navlne='Navigation_Line', rectrc='Recommended_Track_line',
     tssbnd='Traffice_Separation_Schema_Boundary_line', tselne='Traffice_Separation_Line', rcrtcl='Recommended_Route_Centerline_line',
     fryare='Ferry_Route_line')
_add('zpt', achare_p='Anchorage_Area_point', achbrt_p='Anchor_Berth_point', pilbop_p='Pilot_Boarding_Place_point', splare_p='Sea_Plane_Landing_Area_point',
     pipsol_p='Pipeline_Submarine_On_Land_point')
# what the bottom is made of
_add('bot', sbdare_p='Seabed_Area_point', weddkl_p='Weed_Kelp_point', spring='Spring_point')
_add('bota', sbdare_a='Seabed_Area', weddkl_a='Weed_Kelp_area')
_add('botl', sbdare_l='Seabed_Area_line')
# names, landmarks
_add('name', seaare='Sea_Area_Named_Water_Area Sea_Area_Named_Water_Area_point', lndrgn='Land_Region_point Land_Region_area')
_add('mark', lndmrk='Landmark_point', smcfac='Small_Craft_Facility_point', siltnk='Silo_Tank_point', dismar='Distance_Mark_point',
     cgusta='Coastguard_Station_point Rescue_Station_point', forstc_p='Fortified_Structure_point')

ADMIN, LAND, INFO = 'boundary or paperwork, nothing on the water', 'on land, no use from a boat', 'about the chart data itself'
SHIP = 'for ships or port workers'
NOT_DRAWN = {
    **dict.fromkeys(['Administration_Area_Named_area', 'Contiguous_Zone_area', 'Exclusive_Economic_Zone_area', 'Fishery_Zone_area',
                     'Harbour_Area_Administrative_area', 'Straight_Territorial_Sea_Baseline_line', 'Territorial_Sea_Area'], ADMIN),
    **dict.fromkeys(['Airport_Airfield_area', 'Airport_Airfield_point', 'Building_Single_area', 'Building_Single_point', 'Control_Point',
                     'Control_Point_point', 'Fence_Wall_line', 'Land_Elevation_line', 'Land_Elevation_point', 'Production_Storage_Area',
                     'Production_Storage_Area_point', 'Railway_line', 'Road_line', 'Runway_area', 'Runway_line', 'Silo_Tank_area',
                     'Slope_Topline_line', 'Sloping_Ground_area', 'Sloping_Ground_point', 'Vegetation_area', 'Vegetation_line', 'Vegetation_point',
                     'Landmark_area', 'Ice_Area'], LAND),
    **dict.fromkeys(['Accuracy_of_Data_area', 'Compilation_Scale_of_Data_area', 'Magnetic_Variation_point', 'Nautical_Publication_Information_area',
                     'Navigational_System_of_Marks_area', 'Quality_of_Data_area', 'Sounding_Datum_area', 'Vertical_Datum_of_Data_area',
                     'Coverage_area'], INFO),
    **dict.fromkeys(['Berth_area', 'Berth_point', 'Crane_area', 'Crane_point', 'Harbour_Facility_area', 'Harbour_Facility_point',
                     'Radio_Calling_In_Point', 'Radio_Calling_In_Point_line', 'Radio_Station_point', 'Small_Craft_Facility_area',
                     'Tunnel_area', 'Tunnel_line', 'Tunnel_point'], SHIP),
    'Depth_Area_line': 'edge of a depth area that is drawn already', 'Topmark_point': 'part of a buoy or beacon that is drawn',
    'Retro_Reflector_point': 'part of a buoy or beacon that is drawn',
    'CURENT_Non_Gravitational_point': 'the app has live currents', 'Current_Non_Gravitational_point': 'the app has live currents',
    'Tidal_Stream_Flood_Ebb_point': 'the app has tide times', 'Tidal_Stream_Time_Series_point': 'the app has tide times',
    'Tideway_area': 'a named creek bed, drawn as depth', 'Tideway_line': 'a named creek bed, drawn as depth',
    'Builtup_Area_point': 'the app has its own town names',
    'DangersL': "a NOAA service grouping, its things come in their own layers", 'SeabedL': "a NOAA service grouping, its things come in their own layers",
}

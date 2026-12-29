"""Pick the stops for "The drive" out of Overture's places: fuel, ice, washing, trailer help, boat parts, tires, bait and tackle.

A place gets in on what it is, never on a guess: a truck stop chain or a place that calls itself a truck stop, an ice machine or a store
whose chain sells bagged ice, a car wash that calls itself self serve. Rules and reasons: docs/ROAD-STOPS.md.
"""
import math
import re

import pyarrow.compute as pc
import pyarrow.parquet as pq

import overture

COLS = ['id', 'confidence', 'names', 'brand', 'addresses', 'phones', 'websites', 'sources', 'operating_status', 'taxonomy']
SURE = 0.75          # Overture's own confidence that a place is there; below this it is left out
SURER = 0.9          # for the big lists (tires, boat shops), where a wrong one is easy to do without
SAME_M = 250         # two records this close with the same kind and first word are one place
GAS = {'gas_station', 'fueling_station', 'truck_gas_station', 'truck_stop', 'convenience_store', 'travel_service', 'rest_stop', 'gas_station_and_convenience_store'}
FOOD = {'grocery_store', 'supermarket', 'superstore', 'department_store', 'discount_store', 'warehouse_club'}
rx = lambda s: re.compile(s, re.I)

TRUCK_CHAIN = [(rx(r"^love.?s (travel|- |\d)|^loves (travel|truck)"), "Love's"), (rx(r'^flying j\b'), 'Flying J'), (rx(r'^pilot travel|^pilot$'), 'Pilot'),
               (rx(r'^ta( express| travel| \w+.* #\d+|$)|^petro (travel|stopping)|^t a truck'), 'TA Petro')]
TRUCK_NAME = rx(r'truck ?stop|travel (center|centre|plaza)')
PLAZA = rx(r'service plaza')     # the Turnpike's own plazas come from notes.json: their names and places are mixed up in the list
BIG = [(rx(r'^buc-?ee.?s'), "Buc-ee's"), (rx(r'^wawa\b'), 'Wawa'), (rx(r'^racetrac\b'), 'RaceTrac'), (rx(r'^gate( gas| store| station| petroleum|$)'), 'Gate'), (rx(r'^busy bee\b'), 'Busy Bee'), (rx(r'^thorntons\b'), 'Thorntons')]
ICE = rx(r'twice the ice|kooler ice|ice house america|jax ice house|^ice house$|(^|\W)ice (vending|kiosk|(&|and) water)|24/7 ice|24 hour ice machine')
ICE_STORE = [(rx(r'^publix( super market.*)?$|^publix (at|on|super)'), 'Publix'), (rx(r'^walmart supercenter$|^walmart$|^walmart neighborhood market$'), 'Walmart')]
WASH_SELF = rx(r'self[- ]?(serve|service|wash)|coin.?op|do it yourself')
WASH_TRUCK = rx(r'truck wash|boat wash|rv wash')
NOT_WASH = rx(r'dog|pet|laund|dry clean|mobile|washout|bikini|bitcoin|boat washing')
TRAILER = rx(r'trailer')
TRAILER_HELP = rx(r'repair|service|parts|hitch|boat|marine|suppl|welding|brake')  # a shop that can help, not only a lot that sells cargo trailers
NOT_TRAILER = rx(r'refrig|leas|body|great dane|horse|cargo|rental|rent\b|4 rent|2 go|storage|semi|hauling|food|tractor.?trailer|school|tank|beverage|mobile home|park\b|rv\b|insurance|express|transport|logistic|truck (&|and|&amp;)? ?trailer|truck,? trailer|truck trailer|trucks? and trailer')
MARINE_OUT = rx(r'club|charter|rental|rent\b|cover|canvas|detail|upholster|boat ramp|insurance|academy|tour|storage|wrap|lift|dock|realty|yacht (sales|manage|maint)|marina|transport|survey|mooring|clean|wax|paint|fiberglass|interior|refrig|carpet|teak|charters')
TIRE_OUT = rx(r'mobile|used|recycl|road ?side|wholesale|distribut|retread|24 ?(hr|hour)')
TACKLE = rx(r'bait|tackle|outfitter|fishing|angler|bass pro|marine')
SPECIAL = {'Tractor Supply': (rx(r'^tractor supply'), 'trailer'), 'West Marine': (rx(r'^west marine'), 'marine')}


def kind_of(name, tax, conf):
    """-> (kind, chain or '') or None. Kinds: truck, big, ice, icestore, wash, trailer, marine, tire, tackle"""
    gas = tax in GAS
    for r, chain in TRUCK_CHAIN:
        if r.search(name) and gas:
            return ('truck', chain)
    if PLAZA.search(name) or re.search(r'\batm\b', name, re.I):
        return None
    if gas and TRUCK_NAME.search(name) and tax != 'travel_service' and conf >= 0.85:
        return ('truck', '')
    for r, chain in BIG:
        if r.search(name) and gas:
            return ('truck' if chain == "Buc-ee's" else 'big', chain)
    if ICE.search(name) and tax not in ('hvac_service', 'b2b_service', 'real_estate_service', 'pub', 'bar'):
        return ('ice', '')
    for r, chain in ICE_STORE:
        if r.search(name) and tax in FOOD:
            return ('icestore', chain)
    if not NOT_WASH.search(name) and ((tax in ('car_wash', 'auto_detailing', 'automotive_service', 'truck_stop', 'home_cleaning') and WASH_TRUCK.search(name)) or (tax == 'car_wash' and WASH_SELF.search(name))):
        return ('wash', 'truck' if WASH_TRUCK.search(name) else 'self')
    for chain, (r, k) in SPECIAL.items():
        if r.search(name):
            return (k, chain)
    if TRAILER.search(name) and not NOT_TRAILER.search(name) and (TRAILER_HELP.search(name) or tax == 'trailer_repair') and (tax in ('trailer_repair', 'trailer_dealer', 'boat_dealer', 'boat_service', 'boat_parts_store', 'automotive_repair', 'automotive_service', 'auto_parts_store', 'machine_shop', 'metal_fabricator')):
        return ('trailer', '')
    if tax in ('boat_parts_store', 'boat_service') and conf >= SURER and not MARINE_OUT.search(name):
        return ('marine', '')
    if tax in ('tire_dealer_and_repair', 'tire_shop') and conf >= SURER and not TIRE_OUT.search(name):
        return ('tire', '')
    if tax in ('hunting_and_fishing_store', 'fishing_store', 'bait_and_tackle_shop') and conf >= SURER and TACKLE.search(name) and not rx(r'charter|guide').search(name):
        return ('tackle', '')
    return None


def tidy(name):
    n = re.sub(r'\s+', ' ', name.replace('’', "'")).strip()
    n = re.sub(r',? (llc|inc|corp|co)\.?$', '', n, flags=re.I).strip(' ,.')
    return n if not n.isupper() or len(n) < 5 else n.title().replace("'S", "'s")


def phone(v):
    d = re.sub(r'\D', '', (v or [''])[0] or '')
    d = d[1:] if len(d) == 11 and d[0] == '1' else d
    return f'{d[:3]}-{d[3:6]}-{d[6:]}' if len(d) == 10 else ''


def pick(table, notes):
    """-> (stops, counts by reason left out). A stop: dict kind, chain, name, lat, lon, addr, city, tel, own (the chain's own list), conf"""
    no = notes['leave_out']
    got = []
    for r in table.to_pylist():
        name = (r['names'] or {}).get('primary') or ''
        a = (r['addresses'] or [{}])[0] or {}
        conf = r['confidence'] or 0
        if r['operating_status'] in ('permanently_closed', 'temporarily_closed') or r['id'] in no or not a.get('freeform') and not rx("^love's - ").search(name):
            continue
        k = kind_of(name, (r['taxonomy'] or {}).get('primary'), conf)
        if not k or conf < SURE and not (k[0] == 'ice' and conf >= 0.55):
            continue
        b = r['bbox']
        own = any(s['dataset'] == 'AllThePlaces' for s in r['sources'] or [])
        got.append({'id': r['id'], 'kind': k[0], 'chain': k[1], 'name': tidy(name), 'lat': round((b['ymin'] + b['ymax']) / 2, 5), 'lon': round((b['xmin'] + b['xmax']) / 2, 5),
                    'addr': (a.get('freeform') or '').split(',')[0].strip(), 'city': a.get('locality') or '', 'tel': phone(r['phones']), 'own': own, 'conf': round(conf, 2)})
    # one place, one record: the chain's own list first, then the surest
    got.sort(key=lambda s: (not s['own'], not s['tel'], -s['conf'], s['id']))
    grid, out = {}, []
    for s in got:
        cx, cy = round(s['lon'] / 0.005), round(s['lat'] / 0.005)
        first = s['chain'] if s['chain'] not in ('', 'self', 'truck') else re.sub(r'\W', '', s['name'].split()[0].lower())
        near = [t for t in out if t['kind'] == 'truck'] if s['kind'] == 'truck' else [t for dx in (-1, 0, 1) for dy in (-1, 0, 1) for t in grid.get((cx + dx, cy + dy), [])]
        def same(t):
            d = math.hypot((s['lat'] - t['lat']) * 111000, (s['lon'] - t['lon']) * 97500)
            num = lambda v: (re.match(r'\d+', v['addr']) or [''])[0]
            f2 = t['chain'] if t['chain'] not in ('', 'self', 'truck') else re.sub(r'\W', '', t['name'].split()[0].lower())
            fuel = {'truck', 'big'}
            if s['kind'] != t['kind'] and not {s['kind'], t['kind']} <= fuel:
                return False
            return d < 40 or d < SAME_M and (first == f2 or num(s) and num(s) == num(t)) or s['kind'] == 'truck' and s['chain'] and first == f2 and d < (3200 if min(s['conf'], t['conf']) < 0.96 or s['chain'] == "Buc-ee's" else 450)
        if any(same(t) for t in near):
            continue
        grid.setdefault((cx, cy), []).append(s)
        out.append(s)
    return out


def read(release, notes):
    def keep(t):
        return t.filter(pc.is_valid(t['names']))
    return pick(overture.read(release, 'places/type=place', COLS, keep), notes)

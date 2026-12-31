"""Extract contactable, explicitly African-themed storefronts from local OSM snapshots."""
import argparse
import json
import re
import sys
import time
from pathlib import Path

import osmium

SHOPS = {
    'beauty': {'hairdresser', 'beauty', 'cosmetics', 'hairdresser_supply'},
    'fashion': {'clothes', 'fabric', 'tailor', 'fashion_accessories', 'shoes'},
    'crafts': {'art', 'craft', 'gift', 'interior_decoration'},
    'music': {'music', 'musical_instrument', 'records'},
    'herbs': {'herbalist', 'herbs', 'health_food'},
    'services': {'travel_agency', 'copyshop', 'laundry', 'dry_cleaning'},
}
THEME = re.compile(r'\b(africa|african|africain[e]?|ethiopian|nigerian|ghanaian|kenyan|somali|senegalese|eritrean|moroccan|kente|dashiki)\b', re.I)
STATES = set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split())


def listing(node):
    t = dict(node.tags)
    name = t.get('name', '').strip()
    if not THEME.search(name) or len(name) > 100 or re.search(r'\b(closed|former|disused)\b', name, re.I):
        return
    if any(t.get(k) for k in ('disused', 'abandoned', 'end_date', 'fixme')) or t.get('opening_hours') == 'off':
        return
    category = next((key for key, values in SHOPS.items() if t.get('shop') in values), None)
    if not category and t.get('craft') in ('tailor', 'dressmaker'):
        category = 'fashion'
    if not category:
        return
    city, state, street, number = (t.get('addr:'+key, '').strip() for key in ('city', 'state', 'street', 'housenumber'))
    digits = re.sub(r'\D', '', (t.get('contact:phone') or t.get('phone', '')).split(';')[0])
    if not re.fullmatch(r'1?[2-9]\d{2}[2-9]\d{6}', digits) or state not in STATES:
        return
    if not city or not street or not number or ';' in street or not node.location.valid():
        return
    address = f'{number} {street}' + (' #'+t['addr:unit'] if t.get('addr:unit') else '')
    website = t.get('contact:website') or t.get('website', '')
    zipcode = t.get('addr:postcode', '')[:5]
    return dict(name=name, category=category, address=address, street=address, city=city, state=state,
                phone='+1'+digits[-10:], zip=zipcode if zipcode.isdigit() and len(zipcode)==5 else None,
                website=website if re.fullmatch(r'https?://[^\s]+', website) else None,
                lat=node.location.lat, lng=node.location.lon, osm_source_id=f'node/{node.id}')


def extract(path):
    cache = path.with_suffix('.shops.json')
    if cache.exists() and cache.stat().st_mtime_ns > max(path.stat().st_mtime_ns, Path(__file__).stat().st_mtime_ns):
        return json.loads(cache.read_text())
    rows = []
    for node in osmium.FileProcessor(str(path), osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('shop', 'craft')):
        if THEME.search(node.tags.get('name', '')):
            row = listing(node)
            if row:
                rows.append(row)
    temp = cache.with_suffix('.tmp')
    temp.write_text(json.dumps(rows))
    temp.replace(cache)
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('category', choices=['all', *SHOPS])
    args = parser.parse_args()
    unique = {}
    files = 0
    for path in sorted(args.directory.glob('*.osm.pbf')):
        if time.time() - path.stat().st_mtime > 30*86400:
            print('Skipping stale extract:', path.name, file=sys.stderr)
            continue
        files += 1
        for row in extract(path):
            if args.category in ('all', row['category']):
                unique[row['osm_source_id']] = row
    if not files:
        sys.exit('No recent OSM extracts. Run the scheduled map refresh first.')
    print(json.dumps(list(unique.values())))

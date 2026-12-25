"""Return contactable food businesses inside a municipal boundary as JSON."""
import json
import sys
from pathlib import Path

import osmium
from shapely import Polygon, make_valid, wkb
from shapely.geometry import shape


def find_elements(filename, city_relation, address_cities):
    counts = dict(unnamed=0, missing_contact=0, invalid_geometry=0, outside=0)
    factory = osmium.geom.WKBFactory()
    boundary = None
    boundary_tags = None
    boundary_file = Path(filename).with_name(f'{city_relation}.geojson')
    if boundary_file.is_file():
        feature = json.loads(boundary_file.read_text())
        properties = feature['properties']
        if properties.get('osm_id') != city_relation or properties.get('osm_type') != 'relation':
            raise ValueError(f'Boundary file doesn’t match relation {city_relation}')
        boundary = make_valid(shape(feature['geometry']))
        if boundary.geom_type not in {'Polygon', 'MultiPolygon'}:
            raise ValueError('Boundary file must contain a polygon')
        boundary_tags = {'name': properties['name']}
    candidates = []
    contact_keys = ('phone', 'email', 'contact:phone', 'contact:email')
    cafes = {'restaurant', 'fast_food', 'cafe'}
    markets = {'supermarket', 'convenience', 'greengrocer', 'food'}

    class RelevantRelations:
        def relation(self, relation):
            tags = relation.tags
            return relation.id != city_relation and tags.get('amenity') not in cafes and tags.get('shop') not in markets

    elements = (osmium.FileProcessor(filename)
                .with_areas(RelevantRelations())
                .with_filter(osmium.filter.KeyFilter('amenity', 'shop', 'boundary')))

    for element in elements:
        tags = element.tags
        if element.is_area() and not element.from_way() and element.orig_id() == city_relation:
            if boundary is None and tags.get('boundary') == 'administrative':
                boundary = make_valid(wkb.loads(factory.create_multipolygon(element), hex=True))
                boundary_tags = dict(tags)
            continue

        if tags.get('amenity') not in cafes and tags.get('shop') not in markets:
            continue

        if not tags.get('name'):
            counts['unnamed'] += 1
            continue
        if not any(tags.get(key) for key in contact_keys):
            counts['missing_contact'] += 1
            continue
        try:
            if element.is_node():
                kind, source_id = 'node', element.id
                point = wkb.loads(factory.create_point(element.location), hex=True)
            elif element.is_way():
                kind, source_id = 'way', element.id
                geometry = wkb.loads(factory.create_linestring(element), hex=True)
                if element.is_closed() and len(geometry.coords) >= 4:
                    geometry = Polygon(geometry.coords)
                point = geometry.representative_point()
            elif element.is_area() and not element.from_way():
                kind, source_id = 'relation', element.orig_id()
                point = wkb.loads(factory.create_multipolygon(element), hex=True).representative_point()
            else:
                continue
        except RuntimeError as error:
            if not isinstance(error, osmium.InvalidLocationError) and not str(error).startswith('invalid area ('):
                raise
            counts['invalid_geometry'] += 1
            continue
        except osmium.InvalidLocationError:
            counts['invalid_geometry'] += 1
            continue

        if not point.is_empty:
            candidates.append((kind, source_id, point, dict(tags)))

    if boundary is None or boundary.is_empty:
        raise ValueError(f'Extract doesn’t contain complete municipal boundary relation {city_relation}')

    results = [{'type': 'relation', 'id': city_relation, 'tags': boundary_tags}]
    for kind, source_id, point, tags in candidates:
        address_city = None
        if not boundary.covers(point):
            key = (tags.get('addr:city', '').strip().lower(), tags.get('addr:state', '').strip().upper())
            if key not in address_cities:
                counts['outside'] += 1
                continue
            address_city = address_cities[key]
        results.append(dict(addressCity=address_city, type=kind, id=source_id, lat=point.y, lon=point.x, tags=tags))
    return dict(elements=results, counts=counts)


if __name__ == '__main__':
    try:
        print(json.dumps(find_elements(sys.argv[1], int(sys.argv[2]), {(name.lower(), state): name for name, state in json.loads(sys.argv[3])})))
    except (RuntimeError, ValueError) as error:
        sys.exit(str(error))

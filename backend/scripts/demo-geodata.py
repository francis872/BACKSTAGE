"""Bounded conversion/validation for public demo datasets; never contacts a server."""
import argparse
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone


def normalize(input_path, output_path, source_crs=None, layer=None, bbox=None):
    import shapely
    from shapely.geometry import shape, mapping, box
    from shapely.ops import transform
    from pyproj import CRS, Transformer
    source = Path(input_path)
    if source.stat().st_size > 15000000:
        raise ValueError('Input exceeds 15 MB')
    native = source.suffix.lower() in ('.json', '.geojson')
    if native:
        value = json.loads(source.read_text(encoding='utf-8-sig'))
        if value.get('type') != 'FeatureCollection':
            raise ValueError('Expected FeatureCollection')
        declared = (value.get('crs') or {}).get('properties', {}).get('name')
        if declared and not source_crs and declared not in ('EPSG:4326', 'urn:ogc:def:crs:OGC:1.3:CRS84'):
            raise ValueError('A non-WGS84 GeoJSON requires an explicit source CRS')
        crs = CRS.from_user_input(source_crs or 'EPSG:4326')
        features = value.get('features', [])
    else:
        if source.suffix.lower() not in ('.shp', '.gpkg'):
            raise ValueError('Supported inputs: GeoJSON, Shapefile or GeoPackage')
        import pyogrio.raw
        meta, fids, geometries, columns = pyogrio.raw.read(str(source), layer=layer, max_features=6501)
        crs = CRS.from_user_input(source_crs or meta.get('crs'))
        features = []
        for i, wkb in enumerate(geometries):
            properties = {}
            for name, column in zip(meta['fields'], columns):
                val = column[i]
                if hasattr(val, 'item'):
                    val = val.item()
                properties[str(name)] = val if val is None or isinstance(val, (str, int, float, bool)) else str(val)
            features.append({'type': 'Feature', 'id': str(fids[i]) if fids is not None else str(i), 'geometry': mapping(shapely.from_wkb(wkb)), 'properties': properties})
    if len(features) > 6500:
        raise ValueError('At most 6500 features per bounded dataset')
    transformer = Transformer.from_crs(crs, 'EPSG:4326', always_xy=True) if crs != CRS.from_epsg(4326) else None
    clip = box(*bbox) if bbox else None
    rows, seen, repairs, removed, duplicates, repaired_artifacts = [], set(), 0, 0, 0, 0
    for index, feature in enumerate(features):
        geometry = shape(feature.get('geometry'))
        if transformer:
            geometry = transform(transformer.transform, geometry)
        original_family = 'polygon' if 'Polygon' in geometry.geom_type else 'line' if 'LineString' in geometry.geom_type else 'point'
        if not geometry.is_valid:
            geometry = shapely.make_valid(geometry)
            repairs += 1
        if clip:
            geometry = geometry.intersection(clip)
        if geometry.geom_type == 'GeometryCollection':
            types = {'polygon': ('Polygon', 'MultiPolygon'), 'line': ('LineString', 'MultiLineString'), 'point': ('Point', 'MultiPoint')}[original_family]
            parts = [g for g in geometry.geoms if g.geom_type in types and not g.is_empty]
            repaired_artifacts += len(geometry.geoms) - len(parts)
            geometry = shapely.union_all(parts) if parts else geometry
        if geometry.is_empty or geometry.geom_type not in ('Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'):
            removed += 1
            continue
        if not geometry.is_valid or any(abs(x) > 180 or abs(y) > 90 for x, y in shapely.get_coordinates(geometry)):
            raise ValueError('Invalid WGS84 geometry after conversion')
        output = {'type': 'Feature', 'id': feature.get('id', str(index)), 'geometry': mapping(geometry), 'properties': feature.get('properties') or {}}
        signature = str(output['id'])
        if signature in seen:
            duplicates += 1
            continue
        seen.add(signature)
        rows.append(output)
    if not rows:
        raise ValueError('No valid geometries remain')
    result = {'type': 'FeatureCollection', 'features': rows}
    payload = json.dumps(result, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')
    if len(payload) > 12000000:
        raise ValueError('Output exceeds 12 MB')
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    Path(output_path).write_bytes(payload)
    return {'input_format': source.suffix.lower(), 'source_crs': crs.to_string(), 'output_crs': 'EPSG:4326', 'axis_order': 'longitude_latitude', 'transform': 'pyproj always_xy' if transformer else 'source already WGS84', 'transform_description': transformer.description if transformer else None, 'clip_bbox': bbox, 'input_features': len(features), 'output_features': len(rows), 'repaired_geometries': repairs, 'repaired_nonmatching_dimensional_artifacts_removed': repaired_artifacts, 'removed_empty_or_unsupported': removed, 'duplicate_ids_removed': duplicates, 'topology': 'all_output_geometries_valid_shapely', 'sha256': hashlib.sha256(payload).hexdigest(), 'bytes': len(payload), 'shapely_version': shapely.__version__}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--source-crs')
    parser.add_argument('--layer')
    parser.add_argument('--bbox', nargs=4, type=float)
    args = parser.parse_args()
    try:
        print(json.dumps(normalize(args.input, args.output, args.source_crs, args.layer, args.bbox), ensure_ascii=False))
    except Exception as error:
        print(json.dumps({'error': type(error).__name__, 'message': str(error)}, ensure_ascii=False))
        raise SystemExit(1)

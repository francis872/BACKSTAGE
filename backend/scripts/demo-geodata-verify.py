"""Explicit integration check of installed public geodata converters and acquired files."""
import hashlib
import json
import math
from pathlib import Path
import runpy
import tempfile
from datetime import datetime, timezone


def execute():
    import numpy as np
    import shapely
    import pyogrio.raw
    from shapely.geometry import Point, mapping, shape
    root = Path(__file__).resolve().parents[2]
    normalizer = runpy.run_path(str(Path(__file__).with_name('demo-geodata.py')))['normalize']
    work = Path(tempfile.mkdtemp(prefix='demo-formats-', dir=root / '.vercel'))
    checks = []
    expected = (-75.57, 6.24)
    x = 6378137 * math.radians(expected[0])
    y = 6378137 * math.log(math.tan(math.pi / 4 + math.radians(expected[1]) / 2))
    for extension, driver in (('gpkg', 'GPKG'), ('shp', 'ESRI Shapefile')):
        original = work / ('controlled.' + extension)
        pyogrio.raw.write(str(original), np.array([shapely.to_wkb(Point(x, y))], dtype=object), [np.array(['controlled fixture'])], ['name'], driver=driver, geometry_type='Point', crs='EPSG:3857', **({'layer': 'controlled'} if extension == 'gpkg' else {}))
        output = work / (extension + '.geojson')
        result = normalizer(original, output, layer='controlled' if extension == 'gpkg' else None)
        coordinates = json.loads(output.read_text())['features'][0]['geometry']['coordinates']
        assert abs(coordinates[0] - expected[0]) < 1e-7 and abs(coordinates[1] - expected[1]) < 1e-7
        assert result['source_crs'] == 'EPSG:3857' and result['output_crs'] == 'EPSG:4326'
        checks.append({'name': extension + '_actual_GDAL_read_CRS_transform', 'passed': True, 'input': 'controlled fixture, not public source'})
    original = work / 'controlled.geojson'
    original.write_text(json.dumps({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'id': 1, 'properties': {'name': 'controlled fixture'}, 'geometry': mapping(Point(*expected))}]}))
    result = normalizer(original, work / 'geojson.geojson', bbox=[-75.58, 6.23, -75.56, 6.25])
    assert result['output_features'] == 1 and result['clip_bbox'] is not None
    checks.append({'name': 'GeoJSON_read_and_territorial_clip', 'passed': True, 'input': 'controlled fixture'})
    catalog = json.loads((root / 'backend/data/demo-medellin/manifest.json').read_text(encoding='utf-8'))
    datasets = []
    for entry in catalog['datasets']:
        data = (root / 'backend/data/demo-medellin' / entry['file']).read_bytes()
        assert hashlib.sha256(data).hexdigest() == entry['sha256']
        value = json.loads(data)
        if entry['format'] == 'table':
            assert value['records'][0]['MPIO_CCDGO'] == '05001' and value['records'][0]['CL0_TT_PERSN'] == 2372330
            datasets.append({'id': entry['id'], 'records': len(value['records']), 'geometry': 'not published by provider; table only', 'sha256_verified': True})
        else:
            geometries = [shape(feature['geometry']) for feature in value['features']]
            assert geometries and all(geometry.is_valid and not geometry.is_empty for geometry in geometries)
            assert all(-180 <= x <= 180 and -90 <= y <= 90 for geometry in geometries for x, y in shapely.get_coordinates(geometry))
            datasets.append({'id': entry['id'], 'features': len(geometries), 'valid_WGS84_geometries': True, 'sha256_verified': True})
    checks.append({'name': 'all_real_acquired_datasets_sha256_and_geometry_validation', 'passed': True, 'datasets': datasets})
    result = {'checked_at': datetime.now(timezone.utc).isoformat(), 'status': 'passed', 'checks': checks, 'heavy_installations': False, 'atlas_used': False, 'fixture_outputs': str(work.relative_to(root))}
    destination = root / 'docs/demo-1.0/2026-11-09/evidence/geodata-formats.json'
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'status': 'passed', 'checks': len(checks), 'datasets': len(datasets), 'evidence': str(destination.relative_to(root))}))


if __name__ == '__main__':
    execute()

"""Scarica strade ed edifici di una zona: python3 scarica.py [quartiere...]

Dati © OpenStreetMap contributors (ODbL 1.0), presi dalla distribuzione Overture Maps. Serve `pip install -r requirements.txt`.
Si tengono solo geometria, classe e nome: basta e avanza per la pianta. Metri locali, x verso est e y verso nord.
"""
import json
import math
import os
import sys
from pathlib import Path

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely

HERE = Path(__file__).parent
RELEASE = '2026-12-16.0'
ROADS = {'residential', 'secondary', 'tertiary', 'primary', 'unclassified', 'living_street', 'service', 'pedestrian'}
LANDS = {'cemetery', 'park', 'plaza'}


def main():
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
    zones = json.loads((HERE / 'quartieri.json').read_text())
    for name in sys.argv[1:] or zones:
        lat, lon = zones[name]['centro']
        x0, y0, x1, y1 = zones[name]['area']
        mx, my = 111320 * math.cos(math.radians(lat)), 111132
        w, e, s, n = lon + x0 / mx, lon + x1 / mx, lat + y0 / my, lat + y1 / my
        box = (pc.field('bbox', 'xmin') < e) & (pc.field('bbox', 'xmax') > w) & (pc.field('bbox', 'ymin') < n) & (pc.field('bbox', 'ymax') > s)

        def read(theme, kind, cols):
            d = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/', filesystem=s3, format='parquet')
            for r in d.to_table(filter=box, columns=['geometry', 'sources', *cols]).to_pylist():
                # solo OpenStreetMap: una fonte, una licenza
                if all(q['dataset'] == 'OpenStreetMap' for q in r['sources']):
                    yield r, shapely.from_wkb(r['geometry'])
        local = lambda pts: [[round((p[0] - lon) * mx, 1), round((p[1] - lat) * my, 1)] for p in pts]
        roads, rails, houses = [], [], []
        for r, g in read('transportation', 'segment', ['subtype', 'class', 'names']):
            if r['subtype'] == 'rail' and r['class'] == 'standard_gauge':
                rails.append(local(g.coords))
            elif r['class'] in ROADS:
                roads.append({'nome': (r['names'] or {}).get('primary') or '', 'punti': local(g.coords)})
        for r, g in read('buildings', 'building', []):
            for p in getattr(g, 'geoms', [g]):
                houses.append(local(p.exterior.coords))
        water, grounds = [], []
        for r, g in read('base', 'water', ['subtype', 'names']):
            for p in getattr(g, 'geoms', [g]):
                if p.geom_type in ('Polygon', 'LineString'):
                    water.append({'nome': (r['names'] or {}).get('primary') or '', 'punti': local(p.exterior.coords if p.geom_type == 'Polygon' else p.coords), 'area': p.geom_type == 'Polygon'})
        for r, g in read('base', 'land_use', ['class', 'names']):
            for p in getattr(g, 'geoms', [g]):
                if p.geom_type == 'Polygon' and r['class'] in LANDS:
                    grounds.append({'tipo': r['class'], 'nome': (r['names'] or {}).get('primary') or '', 'punti': local(p.exterior.coords)})
        out = {'fonte': 'OpenStreetMap contributors, ODbL 1.0', 'distribuzione': f'Overture Maps {RELEASE}', 'strade': roads, 'binari': rails, 'edifici': houses, 'acque': water, 'terreni': grounds}
        (HERE / 'dati' / f'{name}.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False) + '\n')
        print(f'{name}: {len(roads)} strade, {len(rails)} binari, {len(houses)} edifici, {len(water)} acque, {len(grounds)} terreni')


if __name__ == '__main__':
    main()

"""Prepare review-only district GeoJSON from the official NLSC SHP archive.

python -m pip install --target .test-artifacts/gis pyshp==2.3.1
python tools/prepare-geography-review.py
Original EPSG:3824 is retained explicitly, as in existing boundary.geojson.
"""
from pathlib import Path
import hashlib
import io
import json
import sys
import urllib.parse
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.test-artifacts/gis'))
import shapefile

URL = 'https://maps.nlsc.gov.tw/download/鄉鎮市區界線(TWD97經緯度).zip'
ARCHIVE_SHA256 = 'e028e5a750eee48cf7913330655e5e5c5bb1f176868fbd0afdfc661fca60557c'

def main():
    cache = ROOT / '.test-artifacts/geography-research/districts.zip'
    cache.parent.mkdir(parents=True, exist_ok=True)
    if not cache.exists():
        cache.write_bytes(urllib.request.urlopen(urllib.parse.quote(URL, safe=':/()'), timeout=90).read())
    assert hashlib.sha256(cache.read_bytes()).hexdigest() == ARCHIVE_SHA256, 'Official archive changed: recheck version, CRS, license and review date before conversion'
    with zipfile.ZipFile(cache) as z:
        shp = next(n for n in z.namelist() if Path(n).name.upper().startswith('TOWN_MOI_') and n.lower().endswith('.shp'))
        stem = shp[:-4]
        prj = z.read(stem + '.prj').decode()
        assert 'GRS_1980' in prj and 'Transverse_Mercator' not in prj, prj
        reader = shapefile.Reader(shp=io.BytesIO(z.read(shp)), dbf=io.BytesIO(z.read(stem + '.dbf')), shx=io.BytesIO(z.read(stem + '.shx')), encoding='utf-8')
        features = []
        for item in reader.iterShapeRecords():
            props = item.record.as_dict()
            if props['COUNTYNAME'] == '臺南市':
                geom = item.shape.__geo_interface__
                features.append({'type':'Feature', 'id':props['TOWNCODE'], 'properties':props, 'geometry':geom})
    assert len(features) == 37
    geo = {'type':'FeatureCollection', 'crs':{'type':'name','properties':{'name':'EPSG:3824'}}, 'features':features}
    folder = ROOT / 'src/world/geo'
    output = folder / 'tainan-districts.geojson'
    output.write_text(json.dumps(geo, ensure_ascii=False, separators=(',',':')) + '\n', encoding='utf-8')
    source = {'provider':'內政部國土測繪中心', 'datasetUrl':'https://data.gov.tw/dataset/7441', 'downloadUrl':URL,
        'checkedAt':'2026-12-07', 'version':shp, 'sourceCRS':'EPSG:3824', 'crsWKT':prj,
        'license':'政府資料開放授權條款－第1版', 'licenseUrl':'https://data.gov.tw/license',
        'attribution':'內政部國土測繪中心 鄉鎮市區界線(TWD97經緯度)，依政府資料開放授權條款第1版提供；本專案篩選臺南市37區轉為GeoJSON，未簡化。',
        'archiveSHA256':hashlib.sha256(cache.read_bytes()).hexdigest(), 'geojsonSHA256':hashlib.sha256(output.read_bytes()).hexdigest(),
        'featureCount':len(features), 'simplificationMetres':0,
        'limitations':['行政界不等於海岸或陸海遮罩', '保留EPSG:3824 CRS，不宣稱為RFC7946 WGS84', '與現有縣市外界版本不同，須分層檢視']}
    (folder / 'district-sources.json').write_text(json.dumps(source, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({'features':len(features), 'file':str(output), 'bytes':output.stat().st_size, 'source':source}, ensure_ascii=False))

if __name__ == '__main__':
    main()

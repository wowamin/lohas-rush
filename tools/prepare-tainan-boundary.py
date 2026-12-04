"""Convert the official NLSC GML archive, without third-party GIS packages.

Usage: python tools/prepare-tainan-boundary.py path/to/COUNTY_MOI_1140318_.zip
Source coordinates remain EPSG:3824; the game derivative is EPSG:3826 metres.
"""
import hashlib
import json
import math
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://www.tgos.tw/tgos/VirtualDir/Product/85bc9c19-a076-4d83-8955-eeecf2ebdae8/COUNTY_MOI_1140318_.zip'
ARCHIVE_SHA256 = 'f4589a7c65bbb905e40b1eaee332df71f4000a366f2a6f2221a64f64ef314d61'

def project(lon, lat):
    # GRS80 transverse Mercator, central meridian 121 E, k0=.9999, FE=250000.
    # Snyder series (A through sixth order), restricted to the Taiwan 121 zone.
    a, invf, k = 6378137., 298.257222101, .9999
    f = 1 / invf
    e2 = f * (2 - f)
    ep = e2 / (1 - e2)
    p, l = math.radians(lat), math.radians(lon - 121)
    s, c, t = math.sin(p), math.cos(p), math.tan(p)
    n = a / math.sqrt(1 - e2 * s * s)
    T, C, A = t * t, ep * c * c, l * c
    m = a * ((1-e2/4-3*e2**2/64-5*e2**3/256)*p
        -(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*p)
        +(15*e2**2/256+45*e2**3/1024)*math.sin(4*p)
        -(35*e2**3/3072)*math.sin(6*p))
    x = 250000 + k*n*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)
    y = k*(m+n*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))
    return [x, y]

def simplify(points, epsilon=10):
    # Split a closed ring at the farthest vertex, preserving both arcs/closure.
    def arc(seq):
        if len(seq) < 3:
            return seq
        ax, ay = seq[0]
        bx, by = seq[-1]
        dx, dy = bx-ax, by-ay
        length2 = dx*dx+dy*dy
        def distance(p):
            t = max(0, min(1, ((p[0]-ax)*dx+(p[1]-ay)*dy)/length2)) if length2 else 0
            return math.hypot(p[0]-ax-t*dx, p[1]-ay-t*dy)
        index = max(range(1, len(seq)-1), key=lambda i: distance(seq[i]))
        if distance(seq[index]) <= epsilon:
            return [seq[0], seq[-1]]
        return arc(seq[:index+1])[:-1]+arc(seq[index:])
    index = max(range(1, len(points)-1), key=lambda i: math.dist(points[0], points[i]))
    result = arc(points[:index+1])[:-1]+arc(points[index:])
    return result if len(result) >= 4 else points

def main():
    archive = Path(sys.argv[1])
    assert hashlib.sha256(archive.read_bytes()).hexdigest() == ARCHIVE_SHA256, 'Unverified archive: recheck official version, source URL and metadata before conversion'
    with zipfile.ZipFile(archive) as z:
        gml = next(n for n in z.namelist() if n.lower().endswith('.gml'))
        root = ET.fromstring(z.read(gml))
    ns = {'g':'http://www.opengis.net/gml', 'p':'http://standards.moi.gov.tw/schema/pub'}
    assert any(e.text == 'EPSG:3824' for e in root.iter()), 'Unexpected source CRS'
    time = root.find('.//g:timePosition', ns)
    member = next(m for m in root.findall('g:featureMember', ns) if m.find('.//p:名稱', ns).text == '臺南市')
    polygons = []
    for polygon in member.findall('.//g:Polygon', ns):
        rings = []
        for boundary in list(polygon):
            coordinates = boundary.find('.//g:coordinates', ns)
            if coordinates is not None:
                ring = [list(map(float, pair.split(','))) for pair in coordinates.text.split()]
                assert len(ring) >= 4 and ring[0] == ring[-1]
                rings.append(ring)
        assert rings
        polygons.append(rings)
    projected = [[simplify([project(*p) for p in ring]) for ring in poly] for poly in polygons]
    projected = [[[[round(x, 3), round(y, 3)] for x, y in ring] for ring in poly] for poly in projected]
    source = {'provider':'內政部國土測繪中心', 'datasetUrl':'https://data.gov.tw/dataset/7442',
        'downloadUrl':SOURCE, 'version':gml, 'sourceTimestamp':time.text if time is not None else None,
        'sourceTimestampQualifier':time.get('indeterminatePosition','exact') if time is not None else 'pending', 'checkedAt':'2026-12-04',
        'license':'政府資料開放授權條款－第1版', 'licenseUrl':'https://data.gov.tw/license',
        'archiveSHA256':hashlib.sha256(archive.read_bytes()).hexdigest(),
        'sourceCRS':'EPSG:3824', 'gameProjection':'EPSG:3826', 'simplificationMetres':10,
        'sourcePolygons':len(polygons), 'sourceRings':sum(map(len, polygons)),
        'sourceVertices':sum(len(r) for p in polygons for r in p),
        'gameVertices':sum(len(r) for p in projected for r in p),
        'confirmationStatus':'official-boundary-verified',
        'coastlineStatus':'administrative-boundary-not-a-land-water-mask',
        'islandDetailStatus':'pending-separate-coastline-data',
        'elevationStatus':'stylized-no-DEM',
        'attribution':'內政部國土測繪中心 2025 直轄市、縣市界線(TWD97經緯度)，COUNTY_MOI_1140318；依政府資料開放授權條款第1版提供。'}
    folder = ROOT/'public/data/tainan'
    folder.mkdir(parents=True, exist_ok=True)
    geo = {'type':'FeatureCollection', 'crs':{'type':'name','properties':{'name':'EPSG:3824'}},
        'features':[{'type':'Feature','properties':{'name':'臺南市','countyCode':'67000',
            'sourceUrl':source['datasetUrl'],'version':source['version'],'checkedAt':source['checkedAt'],
            'confirmationStatus':source['confirmationStatus'],'licenseUrl':source['licenseUrl'],
            'attribution':source['attribution']},
            'geometry':{'type':'MultiPolygon','coordinates':polygons}}]}
    (folder/'boundary.geojson').write_text(json.dumps(geo, ensure_ascii=False, separators=(',',':'))+'\n', encoding='utf-8')
    (folder/'sources.json').write_text(json.dumps(source, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    target = ROOT/'src/data/geography/tainanBoundary.ts'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text('// Generated by tools/prepare-tainan-boundary.py. EPSG:3826 metres.\n'
        +'export const boundaryMetres: number[][][][] = '+json.dumps(projected, separators=(',',':'))+';\n'
        +'export const boundarySource = '+json.dumps(source, ensure_ascii=False, separators=(',',':'))+' as const;\n', encoding='utf-8')
    print(json.dumps(source, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()

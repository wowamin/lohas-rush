import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import fixtures from './geography-projection-fixtures.json' with { type: 'json' };
import coordinateSource from '../src/world/data/facility-coordinate-source.json' with { type: 'json' };
import { geographicToTM2, geographicToWorld, tm2ToWorld, worldToTM2, worldMapPoint } from '../src/world/geo/geoProjection.ts';
import { projectGeometry } from '../src/world/geo/worldBounds.ts';
import { polygonContains, requireUniqueIds } from '../src/world/systems/coordinateValidation.ts';
import { facilities, sharedBuildings } from '../src/world/data/facilities.ts';
import { reviewBuildings } from '../src/world/data/buildings.ts';
import { compareFacilities } from '../src/world/systems/facilityPlacement.ts';
import { candidateCenterDistance, candidateEnvelopes, candidatePlacements, previewOverlaps, tainanPreviewRows } from '../src/world/systems/facilityPreview.ts';
import { toWorld } from '../src/data/geography/tainanWorld.ts';
import { locations } from '../src/data/locations.ts';
import { reviewEntrances, reviewTriggers } from '../src/world/data/buildings.ts';
import { centeredView, mapScreenPoint, mapWorldPoint, zoomMapView } from '../src/world/geo/mapViewport.ts';

test('unified viewport uses one inverse transform and keeps the cursor anchor fixed during zoom', () => {
  assert.deepEqual(mapScreenPoint([150,-50],{x:100,z:-100,size:100}),[.5,.5]);
  const center=[-849.2775616688991,330.7722596732341];
  for(const size of [8063,1600,220]) {
    const view=centeredView(center,size),anchor=[center[0]+size*.2,center[1]-size*.1];
    const screen=mapScreenPoint(anchor,view),zoomed=zoomMapView(view,.8,anchor);
    assert(Math.hypot(...mapScreenPoint(anchor,zoomed).map((v,i)=>v-screen[i]))<1e-12);
    assert(Math.hypot(...mapWorldPoint(screen,view).map((v,i)=>v-anchor[i]))<1e-9);
  }
});

test('six sourced anchors preserve geographic ordering and match official districts', () => {
  const rows = compareFacilities(districts), placements = candidatePlacements(rows);
  const point = id => placements.find(p => p.facilityId === id).worldPosition;
  assert.equal(placements.length, 6);
  for (const p of placements) {
    assert.equal(rows.find(r => r.facilityId === p.facilityId).districtMatch, true);
    if (p.facilityId !== 'xinying') assert(point('xinying')[2] < p.worldPosition[2]);
  }
  assert(point('longshan')[0] < point('yihe')[0] && point('longshan')[2] < point('yihe')[2]);
  assert(point('annan')[0] < point('daihe')[0] && point('annan')[2] < point('daihe')[2]);
  assert(point('lohas-island')[0] < point('daihe')[0] && point('lohas-island')[2] > point('daihe')[2]);
});

test('candidate building colliders and attached access/trigger offsets move together; roads stay unverified', () => {
  const placements = candidatePlacements(compareFacilities(districts));
  for (const p of placements) {
    const b = reviewBuildings.find(b => b.buildingId === p.buildingId);
    assert.deepEqual([p.collider.x, p.collider.z], [p.worldPosition[0], p.worldPosition[2]]);
    assert.equal(p.collider.halfX, b.halfX); assert.equal(p.collider.halfZ, b.halfZ);
    const entrance = reviewEntrances.find(e => e.id === p.facilityId);
    if (entrance) assert(Math.hypot(p.entrance[0]-p.collider.x-(entrance.position[0]-b.x), p.entrance[1]-p.collider.z-(entrance.position[1]-b.z)) < 1e-9);
    assert.equal(p.triggers.length, p.facilityId === 'lohas-island' ? 2 : 3);
    for (const t of p.triggers) {
      const old = reviewTriggers.find(old => old.id === t.id);
      assert(Math.hypot(t.position[0]-p.collider.x-(old.position[0]-b.x), t.position[1]-p.collider.z-(old.position[1]-b.z)) < 1e-9);
      assert(Math.hypot(t.position[0]-p.collider.x,t.position[1]-p.collider.z) < 100);
    }
    assert(p.parking.length >= 4); assert.equal(p.roadStatus,'unverified-not-open');
    assert(p.nearestRoad.distanceWorld > p.nearestRoad.width/2, 'none of the six proposed arrivals is on an existing road');
  }
});

test('candidate world anchors and SVG projections stay coincident through uniform zoom and pan', () => {
  for (const p of candidatePlacements(compareFacilities(districts))) {
    const projected = worldMapPoint([p.worldPosition[0],p.worldPosition[2]]);
    assert.deepEqual(projected,p.envelope.center);
    for (const [x,z,size] of [[-2400,-5800,9000],[-2000,-1500,1500],[projected[0]-110,projected[1]-110,220]]) {
      const screen = projected.map((v,i)=>(v-[x,z][i])/size*900);
      assert(Math.abs(screen[0]/900*size+x-p.worldPosition[0]) < 1e-9);
      assert(Math.abs(screen[1]/900*size+z-p.worldPosition[2]) < 1e-9);
    }
  }
});

const raw = readFileSync('src/world/geo/tainan-districts.geojson');
const geo = JSON.parse(raw), source = JSON.parse(readFileSync('src/world/geo/district-sources.json'));
const districts = geo.features.map(f => ({ name: f.properties.TOWNNAME, polygons: projectGeometry(f.geometry, 'EPSG:3824'), path: '' }));

test('TM2 agrees with independent proj4js oracle at three government landmarks', () => {
  for (const { name, lonLat, tm2 } of fixtures.points) {
    const actual = geographicToTM2(lonLat);
    assert(Math.hypot(actual[0]-tm2[0],actual[1]-tm2[1]) < fixtures.toleranceMetres, name);
    assert.deepEqual(geographicToWorld(lonLat), tm2ToWorld(actual));
  }
});
test('one origin, equal XZ scale, north up, exact legacy transform compatibility', () => {
  assert.equal(toWorld, tm2ToWorld);
  assert.deepEqual(tm2ToWorld([174100,2549100]), [12,-12]);
  assert.deepEqual(worldToTM2([12,-12]), [174100,2549100]);
  const p = geographicToWorld([120.2,23]), north = geographicToWorld([120.2,23.01]), east = geographicToWorld([120.21,23]);
  assert(north[1]<p[1]); assert(east[0]>p[0]); assert.deepEqual(worldMapPoint(p),p);
  assert.deepEqual(locations.map(l=>l.position),[[-308,0,-228],[308,0,-228],[-308,0,196],[308,0,196],[0,0,356]]);
});
test('swapped, nonfinite, missing, out of zone, and unsupported CRS inputs fail closed', () => {
  for (const p of [[23,120],[NaN,23],[120,Infinity],[0,0],[180,23],[120]]) assert.throws(()=>geographicToWorld(p),RangeError);
  assert.throws(()=>geographicToTM2([120,23],'EPSG:3857'),RangeError);
  assert.throws(()=>tm2ToWorld([NaN,0]),RangeError);
});
test('official district dataset is intact, complete, closed and correctly attributed', () => {
  assert.equal(geo.crs.properties.name,'EPSG:3824'); assert.equal(geo.features.length,37);
  assert.equal(new Set(districts.map(d=>d.name)).size,37);
  assert.equal(createHash('sha256').update(raw).digest('hex'),source.geojsonSHA256);
  assert.equal(source.licenseUrl,'https://data.gov.tw/license');
  for (const f of geo.features) {
    const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
    for(const p of polys)for(const ring of p){assert(ring.length>=4);assert.deepEqual(ring[0],ring.at(-1));}
  }
  const square=[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[3,3],[7,3],[7,7],[3,7],[3,3]]];
  assert(polygonContains([1,1],[square]));assert(!polygonContains([5,5],[square]));assert(!polygonContains([20,20],[square]));
});
test('all facilities and actual buildings have unique IDs; pending never becomes located', () => {
  assert.equal(facilities.length,36);requireUniqueIds(facilities);
  assert.throws(()=>requireUniqueIds([{facilityId:'x'},{facilityId:'x'}]));
  assert.equal(new Set(reviewBuildings.map(b=>b.buildingId)).size,reviewBuildings.length);
  assert(!facilities.some(f=>f.name.includes('太陽花')));
  const rows=compareFacilities(districts);
  assert(rows.every(r=>r.status==='pending'&&!r.humanApproved));
  assert(rows.filter(r=>!r.coordinate).every(r=>r.candidate===null));
  const island=rows.find(r=>r.facilityId==='lohas-island');
  assert.equal(island.assetId,'building-lohas-island');assert.deepEqual(island.candidateDistricts,['安平區']);assert.equal(island.districtMatch,true);
  assert.equal(rows.find(r=>r.facilityId==='xinying-residential').buildingId,'xinying');
  assert.deepEqual(sharedBuildings[0].facilityIds,['xinying','xinying-residential']);
  for(const [a,b] of [['kangjian','kangtai'],['yukangmei','meiliyuan'],['clinic','cixiang']])assert.notEqual(rows.find(r=>r.facilityId===a).buildingId,rows.find(r=>r.facilityId===b).buildingId);
  // Independently observed wrong districts, not name-based guesses.
  assert.deepEqual(rows.filter(r=>r.missionOrder).map(r=>r.currentDistricts[0]),['安南區','新市區','永康區','新化區','永康區']);
});

test('Sheet import retains all 30 raw numeric pairs and row provenance without using address-query links as coordinates', () => {
  assert.equal(coordinateSource.rows.length,30);
  assert.deepEqual(coordinateSource.coordinateColumns,{latitude:'F',longitude:'G'});
  const imported=facilities.filter(f=>f.sourceSheetRow!==null);
  assert.equal(imported.length,30);assert.equal(new Set(imported.map(f=>f.sourceSheetRow)).size,30);
  for(const raw of coordinateSource.rows){
    const f=imported.find(f=>f.sourceSheetRow===raw.sheetRow);
    assert(f);assert.equal(f.providedCoordinate.longitude,raw.longitude);assert.equal(f.providedCoordinate.latitude,raw.latitude);
    assert.equal(f.providedAddress,raw.rawAddress);assert.match(f.providedCoordinate.sourceUrl,new RegExp(`range=F${raw.sheetRow}:G${raw.sheetRow}$`));
    assert.equal(f.providedCoordinate.kind,'user-provided-spreadsheet');assert.equal(f.humanApproved,false);
  }
  const rows=compareFacilities(districts),tainan=rows.filter(r=>r.candidate&&r.scope==='tainan');
  assert.equal(tainan.length,27);assert(tainan.every(r=>r.districtMatch===true));
  assert.equal(rows.filter(r=>r.candidate).length,28);
  const main=rows.filter(r=>r.missionOrder);
  assert(main.every(r=>r.coordinate&&r.districtMatch===true));
  assert(main.find(r=>r.facilityId==='xinying').candidate[1]<main.find(r=>r.facilityId==='longshan').candidate[1],'Xinying is north of Qigu');
  assert.deepEqual(rows.find(r=>r.facilityId==='xinying').candidate,rows.find(r=>r.facilityId==='xinying-residential').candidate);
  assert.equal(rows.find(r=>r.facilityId==='lohas-island').coordinateHistory[0].kind,'government-building-reference');
});

test('confirmed official address rejects the mismatching Sheet coordinate; outside-city rows are not moved into Tainan', () => {
  const rows=compareFacilities(districts),home=rows.find(r=>r.facilityId==='yongchun-home-care');
  assert.equal(home.address,'臺南市南區永春街9號');assert.equal(home.coordinate,null);assert.equal(home.candidate,null);
  assert.equal(home.coordinateStatus,'pending-coordinate-address-mismatch');assert.equal(home.addressDecision.providedCoordinateDisposition,'rejected-address-mismatch');
  assert.equal(home.providedCoordinate.longitude,120.1899761);assert.equal(home.providedCoordinate.latitude,22.9632418);
  const outside=rows.find(r=>r.facilityId==='kaohsiung-show-chwan-care-center');
  assert.equal(outside.expectedCity,'高雄市');assert.equal(outside.scopeStatus,'outside-tainan-scope');assert.equal(outside.districtMatch,null);assert.deepEqual(outside.candidateDistricts,[]);
  assert.equal(outside.coordinate.latitude,22.8349713);
  const office=rows.find(r=>r.facilityId==='foundation-sheet-office'),south=rows.find(r=>r.facilityId==='foundation-south');
  assert.notEqual(office.buildingId,south.buildingId);assert.equal(south.coordinate,null);
  assert.notEqual(office.buildingId,rows.find(r=>r.facilityId==='yongchun-nursing').buildingId);
});

test('confirmed foundation south office retains contacts and excludes the old address from current candidates', () => {
  const rows=compareFacilities(districts),office=rows.find(r=>r.facilityId==='foundation-south'),old=rows.find(r=>r.facilityId==='foundation-sheet-office');
  assert.equal(office.name,'財團法人樂活基金會溪南辦公室');assert.equal(office.address,'臺南市安南區海佃路四段17號');
  assert.equal(office.phone,'06-2651319');assert.equal(office.fax,'06-2651310');
  assert.equal(office.coordinate,null);assert.equal(office.humanApproved,false);
  assert.equal(old.recordStatus,'source-record-only');assert.equal(old.coordinate,null);assert.equal(old.candidate,null);
  assert.equal(old.supersededByFacilityId,'foundation-south');
  assert.equal(old.providedCoordinate.longitude,120.1914062);assert.equal(old.providedCoordinate.latitude,22.9647421);
  assert.notEqual(office.buildingId,rows.find(r=>r.facilityId==='annan').buildingId,'same postal address does not confirm physical building/entrance sharing');
});

test('Phase D-1 preview excludes out-of-scope candidates and audits only known building envelopes', () => {
  const rows=compareFacilities(districts),preview=tainanPreviewRows(rows),envelopes=candidateEnvelopes(preview);
  assert.equal(preview.length,27);
  assert(!preview.some(row=>row.facilityId==='kaohsiung-show-chwan-care-center'));
  assert.equal(new Set(envelopes.map(envelope=>envelope.buildingId)).size,8);
  assert.equal(envelopes.filter(envelope=>envelope.buildingId==='xinying').length,1);
  assert.deepEqual(previewOverlaps(preview),[]);
  const distance=(a,b)=>candidateCenterDistance(rows.find(row=>row.facilityId===a),rows.find(row=>row.facilityId===b));
  assert(Math.abs(distance('clinic','cixiang')-1.2413565651)<1e-8);
  assert(Math.abs(distance('kangjian','kangtai')-4.0699284345)<1e-8);
  assert(Math.abs(distance('meiliyuan','yukangmei')-3.4254481878)<1e-8);
  assert(rows.every(row=>row.status==='pending'&&!row.humanApproved));
});

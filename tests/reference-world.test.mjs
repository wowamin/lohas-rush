import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { mapToWorld, worldToMap } from '../src/world/geo/referenceMapProjection.ts';
import { referenceWorldLayout as layout, referencePixelToWorld, referenceWorldToPixel } from '../src/world/data/referenceWorldLayout.ts';
import { findDraftRoute, reviewReferenceWorld } from '../src/world/systems/referenceWorldReview.ts';
import { locations } from '../src/data/locations.ts';
import { reviewTriggers } from '../src/world/data/buildings.ts';
import { lohasIslandFacility } from '../src/data/lohasIsland.ts';
import { CENTER_INTERIORS } from '../src/features/dahe/centers.ts';
import { campusPoint } from '../src/data/centerCampuses.ts';

test('full reference canvas preserves ratio, orientation, source hash and inverse projection', () => {
  assert.equal(createHash('sha256').update(readFileSync(layout.referenceSource.path)).digest('hex'),layout.referenceSource.sha256);
  const b = layout.worldBounds;
  assert.equal((b.maxX-b.minX)/1536,(b.maxZ-b.minZ)/1024);
  assert.deepEqual(referencePixelToWorld([0,0]),[-1536,-1024]);
  assert.deepEqual(referencePixelToWorld([1536,1024]),[1536,1024]);
  for (const f of layout.facilityAnchors) {
    assert.deepEqual(referenceWorldToPixel(f.center),f.referencePixel);
    const {u,v} = worldToMap(...f.center,b);
    assert(Math.hypot(...mapToWorld(u,v,b).map((n,i)=>n-f.center[i]))<1e-9);
  }
  for (const bad of [NaN,Infinity]) assert.throws(()=>mapToWorld(bad,0,b),RangeError);
  assert.throws(()=>worldToMap(0,0,{minX:0,maxX:0,minZ:0,maxZ:1}),RangeError);
  assert.deepEqual(mapToWorld(-.1,1.1,b),[-1843.2,1228.8000000000002], 'do not silently clamp live world coordinates');
});

test('six anchors keep production identities and mission order, independent of legacy placements', () => {
  assert.equal(layout.enabled,true);assert.equal(layout.status,'phase-2-awaiting-review');
  assert.equal(layout.facilityAnchors.length,6);
  assert.deepEqual(layout.facilityAnchors.filter(f=>f.missionOrder).map(f=>f.facilityId),locations.map(l=>l.id));
  assert.deepEqual(layout.facilityAnchors.filter(f=>f.missionOrder).map(f=>f.missionId),locations.map(l=>l.id));
  const island = layout.facilityAnchors.find(f=>f.facilityId===lohasIslandFacility.facilityId);
  assert.equal(island.buildingId,lohasIslandFacility.buildingId);
  assert.equal(island.missionId,lohasIslandFacility.missionId);
  assert.equal(island.explorationId,'day-work');
  assert.equal(island.missionOrder,null);
  assert.deepEqual(layout.facilityAnchors.map(f=>f.originalCenter),[[308,196],[308,-228],[-308,196],[-308,-228],[0,-684],[-1080,900]]);
  assert.deepEqual(layout.facilityAnchors.map(f=>f.center),[[568,404],[702,-96],[-542,400],[-602,-116],[18,-482],[-834,740]]);
});

test('entrance, parking and all 17 triggers rotate together from existing local offsets', () => {
  assert.equal(layout.missionTriggers.length,17);
  for (const f of layout.facilityAnchors) {
    assert.deepEqual(f.arrival,campusPoint(f.site,0,40));
    assert.deepEqual(f.parking,f.site.parkingXs.map(x=>campusPoint(f.site,x,58)));
    const entrance = CENTER_INTERIORS.find(c=>c.id===f.facilityId);
    if (entrance) assert.deepEqual(f.entrance,campusPoint(f.site,entrance.entrance[0],entrance.entrance[2]));
    for (const t of f.triggers) {
      const old = reviewTriggers.find(old=>old.id===t.id);
      assert(old); assert.equal(t.radius,old.radius);
      assert(Math.hypot(t.position[0]-f.arrival[0],t.position[1]-f.arrival[1])<1e-6);
    }
  }
});

test('traced topology closes the roundabout and joins all visible streets; access needs explicit proposals', () => {
  const review = reviewReferenceWorld();
  assert.deepEqual(review.errors,[]);
  assert.deepEqual(review.roadCenterlineOffLand,[]);
  assert.deepEqual(review.configuredFootprintCorridorConflicts,[]);
  for (const node of layout.roadNodes.filter(n=>!n.id.startsWith('campus-'))) assert(findDraftRoute(layout.playerSpawn.roadNode,node.id,false),node.id);
  for (const f of layout.facilityAnchors) {
    assert.equal(findDraftRoute(layout.playerSpawn.roadNode,f.arrivalNode),null);
    const route = findDraftRoute(layout.playerSpawn.roadNode,f.arrivalNode,true);
    assert(route?.includesProposals); assert(route.distance>0);
  }
  const ring = layout.roadEdges.filter(e=>e.kind==='roundabout');
  assert.equal(ring.length,4);
  const c = layout.roundabouts[0].center;
  for (const edge of ring) for (const p of edge.samples) assert(Math.hypot(p[0]-c[0],p[1]-c[1])>=100-1e-8);
  assert.equal(findDraftRoute('does-not-exist','ring-n',true),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BoxGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three';
import { lohasIslandCampus, lohasIslandDimensions, lohasIslandFacility as facility, lohasIslandPlacement, lohasIslandPoint, lohasIslandTrees } from '../src/data/lohasIsland.ts';
import { campusPoint, campusBoulevardOffset } from '../src/data/centerCampuses.ts';
import { buildings, obstacles, locations } from '../src/data/city.ts';
import { explorationLocations } from '../src/data/explorationLocations.ts';
import { servicePoints } from '../src/data/services.ts';
import { createLohasIslandModel, attachLohasIslandReplacement } from '../src/game/buildings/lohasIslandModel.ts';
import { collides } from '../src/game/collision/collisionSystem.ts';
import { findRoadRoute, nearestRoadNode, nodeById } from '../src/data/roadNetwork.ts';
import { createExplorationStore } from '../src/stores/exploration.ts';
import { useGame } from '../src/stores/game.ts';
import { disposeModels } from '../src/game/assets/GameAssets.ts';

const point = explorationLocations.find(p => p.facilityId === facility.facilityId);
const release = model => { model.traverse(child => { if (child instanceof InstancedMesh) child.dispose(); }); disposeModels([model]); };

test('one existing day-work facility maps to one building and mission, with sourced public contacts and no invented coordinates', () => {
  assert.equal(facility.facilityId, 'lohas-island'); assert.equal(facility.buildingId, 'yuguang-community-center');
  assert.equal(facility.assetId, 'building-lohas-island'); assert.equal(facility.missionId, 'explore-lohas-island');
  assert.equal(buildings.filter(b => b.id === facility.buildingId).length, 1);
  assert.equal(buildings.filter(b => b.name === facility.name).length, 1);
  assert.equal(servicePoints.filter(s => s.facilityId === facility.facilityId).length, 1);
  assert.equal(explorationLocations.filter(p => p.facilityId === facility.facilityId).length, 1);
  assert.equal(point.id, 'day-work', 'existing journal/save identity is preserved');
  assert.equal(explorationLocations.length, 12); assert.equal(point.category, 'service');
  assert.equal(locations.length, 5); assert(!locations.some(l => l.id === point.id));
  assert.deepEqual(facility.coordinates, { latitude: null, longitude: null, status: 'pending' });
  assert.equal(point.officialContact.sourceUrl, 'https://happy-life-group.com/facility-6/');
  assert.equal(point.officialContact.checkedAt, '2026-12-03');
  assert.equal(point.officialContact.phone, '06-3911908'); assert.equal(point.officialContact.fax, '06-3911928');
});

test('the existing street reaches a clear interaction/parking area, while walls, stairs and reused tree trunks block vehicles', () => {
  assert.deepEqual([lohasIslandPlacement.x,lohasIslandPlacement.z],[-834,740], 'southwest coastal game site');
  assert.deepEqual(point.position,lohasIslandPlacement.arrival); assert.deepEqual(lohasIslandPlacement.arrival, point.position);
  for(const side of [-1,1]){
    const entrance=campusPoint(lohasIslandCampus,side*32,campusBoulevardOffset(lohasIslandCampus));
    assert(nodeById.has(nearestRoadNode(...entrance)));
    assert.deepEqual(nodeById.get(nearestRoadNode(...entrance)).point,entrance,'both campus entrances join the original outer boulevard');
  }
  const route = findRoadRoute('south-east', nearestRoadNode(...point.position)); assert(route.length > 1);
  assert.deepEqual(nodeById.get(nearestRoadNode(...point.position)).point, point.position);
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], length = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let j = 0; j <= length; j++) assert(!collides(a[0] + (b[0] - a[0]) * j / length, a[1] + (b[1] - a[1]) * j / length));
  }
  for (const x of [-8, -3, 2]) assert(!collides(...lohasIslandPoint(x, 14.5)), 'parking bays are usable');
  assert(collides(lohasIslandPlacement.x, lohasIslandPlacement.z));
  assert(collides(...lohasIslandPoint(7, 8.6)));
  for (const tree of lohasIslandTrees) assert(obstacles.some(o => o.kind === 'tree' && o.x === tree.x && o.z === tree.z));
  const island = buildings.find(b => b.id === facility.buildingId);
  for (const b of buildings.filter(b => b !== island)) assert(Math.abs(b.x - island.x) > b.halfX + island.halfX || Math.abs(b.z - island.z) > b.halfZ + island.halfZ, 'new facade does not overlap ' + b.id);
});

test('the local adjustable exterior shares instanced geometry and materials, owns one sign atlas and releases it', () => {
  const texture = new Texture(), model = createLohasIslandModel(texture); let released = false;
  texture.addEventListener('dispose', () => { released = true; });
  try {
    const instances = []; model.traverse(child => { if (child instanceof InstancedMesh) instances.push(child); });
    assert(instances.length <= 10); assert(instances.reduce((count, m) => count + m.count, 0) > 600);
    assert.equal(new Set(instances.map(mesh => mesh.geometry)).size, 1);
    assert(new Set(instances.map(mesh => mesh.material)).size < instances.length);
    assert(model.getObjectByName('lohas-island-ocean-mural')); assert(model.getObjectByName('lohas-island-signage'));
    assert.equal(model.userData.rearStatus, 'estimated'); assert.equal(model.userData.interior, false);
    assert.deepEqual(model.position.toArray(), [0, 0, 0]);
    const bounds = new Box3().setFromObject(model.getObjectByName('lohas-island-exterior'));
    assert(bounds.min.x >= -11.36 && bounds.max.x <= 11.36);
    assert(bounds.min.z >= -7.36 && bounds.max.z <= 10.21); assert(bounds.max.y <= 12.01);
    for (const mesh of instances) for (const value of mesh.instanceMatrix.array) assert(Number.isFinite(value));
  } finally { release(model); }
  assert(released);
  const larger = createLohasIslandModel(undefined, { width: 44, depth: 28, height: 24 });
  try { assert.deepEqual(larger.scale.toArray(), [2, 2, 2]); } finally { release(larger); }
  assert.throws(() => createLohasIslandModel(undefined, { ...lohasIslandDimensions, width: 0 }));
});

test('a future GLB replaces the facade within its configured footprint while preserving the forecourt', () => {
  const model = createLohasIslandModel(), glb = new Group(); glb.add(new Mesh(new BoxGeometry(100, 80, 50), new MeshStandardMaterial()));
  try {
    assert.throws(() => attachLohasIslandReplacement(model, new Group()));
    assert.equal(model.getObjectByName('lohas-island-exterior').visible, true);
    attachLohasIslandReplacement(model, glb);
    assert.equal(model.getObjectByName('lohas-island-exterior').visible, false);
    assert(model.getObjectByName('lohas-island-forecourt').visible);
    const bounds = new Box3().setFromObject(model.getObjectByName('lohas-island-glb')), size = bounds.getSize(new Vector3());
    assert(size.x <= 22 && size.y <= 12 && size.z <= 14); assert.equal(bounds.min.y, 0);
  } finally { release(model); }
});

test('entrance exploration persists once, preserves the five-center mission, and accepts old day-work completion records', () => {
  const player = { x: point.position[0], z: point.position[1], speed: 8, available: true };
  let raw = null, writes = 0, time = 1000;
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; writes++; }, removeItem: () => { raw = null; } };
  const mainline = useGame.getState(), store = createExplorationStore({ storage, getPresence: () => player, now: () => time++ });
  store.getState().observe(); assert.equal(store.getState().beginInteraction(point.id), false);
  player.speed = 0; assert(store.getState().beginInteraction(point.id)); assert(store.getState().completeInteraction(point.id));
  const completedAt = store.getState().entries[point.id].completedAt, savedWrites = writes;
  store.getState().dismissNotice(); player.x += 100; store.getState().observe(); player.x -= 100; store.getState().observe();
  store.getState().beginInteraction(point.id); store.getState().completeInteraction(point.id);
  assert.equal(writes, savedWrites); assert.equal(store.getState().entries[point.id].completedAt, completedAt); assert.deepEqual(store.getState().notices, []);
  const reloaded = createExplorationStore({ storage, getPresence: () => player });
  assert.equal(reloaded.getState().entries['day-work'].completedAt, completedAt);
  assert.equal(useGame.getState(), mainline, 'side exploration has no mission/reset actions');
});

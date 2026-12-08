import { buildings, obstacles } from '../../data/city.ts';
import { locations } from '../../data/locations.ts';
import { explorationLocations } from '../../data/explorationLocations.ts';
import { centerCampuses, campusPoint } from '../../data/centerCampuses.ts';
import { lohasIslandCampus } from '../../data/lohasIsland.ts';
import {entrancePortals} from '../../data/entrancePortals.ts';

// Read-only adapters to actual deployed definitions: no new meshes or assets.
export const reviewBuildings = buildings.map(b => ({ ...b, buildingId: b.id, assetId: b.service?.assetId ?? null }));
export const reviewCollisions = obstacles;
export const reviewTriggers = [
  ...locations.map(l => ({ id: `mission-${l.id}`, position: l.arrival, radius: l.radius, kind: 'mission-arrival' })),
  ...explorationLocations.flatMap(l => [
    { id: `discover-${l.id}`, position: l.position, radius: l.discoveryRadius, kind: 'discovery' },
    { id: `interact-${l.id}`, position: l.position, radius: l.interactionRadius, kind: 'interaction' },
  ]),
];
export const reviewCampuses = [...centerCampuses, lohasIslandCampus].map(site => ({
  id: site.id, parking: site.parkingXs.map(x => campusPoint(site, x, 58)),
}));
export const reviewEntrances=entrancePortals.map(p=>({id:p.facilityId,position:p.position}));

import { buildings, obstacles } from '../../data/city.ts';
import { locations } from '../../data/locations.ts';
import { explorationLocations } from '../../data/explorationLocations.ts';
import { centerCampuses, campusPoint } from '../../data/centerCampuses.ts';
import { lohasIslandCampus } from '../../data/lohasIsland.ts';
import { CENTER_INTERIORS } from '../../features/dahe/centers.ts';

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
export const reviewEntrances = CENTER_INTERIORS.map(center => {
  const location = locations.find(l => l.id === center.id)!;
  const [lx, , lz] = center.entrance, c = Math.cos(location.rotation), s = Math.sin(location.rotation);
  return { id: center.id, position: [location.position[0] + lx * c + lz * s, location.position[2] + lz * c - lx * s] };
});

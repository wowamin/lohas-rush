import type { SpawnPoint } from './cityGenerator.ts';
import { referenceWorldLayout } from '../world/data/referenceWorldLayout.ts';
import { campusPoint, campusArrivalNode, campusReservationFor, campusFixturesFor, CAMPUS_ARRIVAL_OFFSET, type CenterCampus } from '../world/systems/campusGeometry.ts';
export * from '../world/systems/campusGeometry.ts';

// Active sites derive from the user-confirmed reference, including orientation.
export const centerCampuses: readonly CenterCampus[] = referenceWorldLayout.facilityAnchors.filter(f=>f.missionOrder!==null).map(f=>f.site);
export const vacatedCampuses: readonly CenterCampus[] = [];
export const campusSpawnPoints: SpawnPoint[] = centerCampuses.map(site=>({
  id:`campus-${site.id}`,position:[site.x,0,site.z],rotation:site.rotation,
  arrival:campusPoint(site,0,CAMPUS_ARRIVAL_OFFSET),roadNode:campusArrivalNode(site),district:site.district,
}));
export const campusReservations=centerCampuses.map(campusReservationFor);
export const campusFixtures=centerCampuses.flatMap(campusFixturesFor);

import { reviewBuildings } from '../data/buildings.ts';
import type { WorldXZ } from '../geo/geoProjection.ts';
import { reviewEntrances, reviewCampuses, reviewTriggers, reviewCollisions } from '../data/buildings.ts';
import { locations } from '../../data/locations.ts';
import { roads, nodeById } from '../../data/roadNetwork.ts';
import { centerCampuses, campusReservationFor } from '../../data/centerCampuses.ts';
import { lohasIslandCampus } from '../../data/lohasIsland.ts';

export type CandidateFacility = {
  facilityId: string;
  name: string;
  buildingId: string;
  candidate: WorldXZ | null;
  scope: string;
  candidateDistricts: string[];
  expectedDistrict: string | null;
  missionOrder: number | null;
};

export type CandidateEnvelope = {
  facilityId: string;
  name: string;
  buildingId: string;
  center: WorldXZ;
  halfX: number;
  halfZ: number;
  height: number;
};

// Uses the configured gameplay footprint, not bounds measured from mesh vertices.
export function candidateEnvelope(row: CandidateFacility): CandidateEnvelope | null {
  if (!row.candidate || row.scope !== 'tainan') return null;
  const building = reviewBuildings.find(item => item.buildingId === row.buildingId);
  if (!building) return null;
  const rotation = building.rotation ?? 0;
  const cos = Math.abs(Math.cos(rotation)), sin = Math.abs(Math.sin(rotation));
  return {
    facilityId: row.facilityId,
    name: row.name,
    buildingId: row.buildingId,
    center: row.candidate,
    halfX: building.halfX * cos + building.halfZ * sin,
    halfZ: building.halfZ * cos + building.halfX * sin,
    height: building.height,
  };
}

export function candidateEnvelopes(rows: readonly CandidateFacility[]): CandidateEnvelope[] {
  const seen = new Set<string>();
  const envelopes: CandidateEnvelope[] = [];
  for (const row of rows) {
    const envelope = candidateEnvelope(row);
    if (!envelope || seen.has(envelope.buildingId)) continue;
    seen.add(envelope.buildingId);
    envelopes.push(envelope);
  }
  return envelopes;
}

export function envelopeOverlaps(a: CandidateEnvelope, b: CandidateEnvelope): boolean {
  if (a.buildingId === b.buildingId) return false;
  return Math.abs(a.center[0] - b.center[0]) < a.halfX + b.halfX &&
    Math.abs(a.center[1] - b.center[1]) < a.halfZ + b.halfZ;
}

export function candidateCenterDistance(a: CandidateFacility, b: CandidateFacility): number | null {
  if (!a.candidate || !b.candidate) return null;
  return Math.hypot(a.candidate[0] - b.candidate[0], a.candidate[1] - b.candidate[1]);
}

export function tainanPreviewRows<T extends CandidateFacility>(rows: readonly T[]): T[] {
  return rows.filter(row => row.candidate && row.scope === 'tainan');
}

export function previewOverlaps(rows: readonly CandidateFacility[]) {
  const envelopes = candidateEnvelopes(rows);
  const overlaps: { a: CandidateEnvelope; b: CandidateEnvelope }[] = [];
  for (let i = 0; i < envelopes.length; i++) {
    for (let j = i + 1; j < envelopes.length; j++) {
      if (envelopeOverlaps(envelopes[i], envelopes[j])) overlaps.push({ a: envelopes[i], b: envelopes[j] });
    }
  }
  return overlaps;
}

// Preview only: preserve existing local offsets at a sourced building anchor.
// No production data is mutated and no navigation link is declared traversable.
export function candidatePlacements(rows: readonly CandidateFacility[]) {
  return tainanPreviewRows(rows).filter(row => row.missionOrder || row.facilityId === 'lohas-island').map(row => {
    const building = reviewBuildings.find(item => item.buildingId === row.buildingId)!;
    const anchor = row.candidate!;
    const offset = (point: readonly number[]): WorldXZ => [anchor[0] + point[0] - building.x, anchor[1] + point[1] - building.z];
    const site = [...centerCampuses, lohasIslandCampus].find(site => site.id === row.facilityId)!;
    const reservation = campusReservationFor(site);
    const location = locations.find(location => location.id === row.facilityId);
    const triggerIds = row.facilityId === 'lohas-island' ? ['discover-day-work', 'interact-day-work'] : [`mission-${row.facilityId}`, `discover-${row.facilityId}`, `interact-${row.facilityId}`];
    const parking = reviewCampuses.find(campus => campus.id === row.facilityId)!.parking.map(offset);
    const triggers = reviewTriggers.filter(trigger => triggerIds.includes(trigger.id)).map(trigger => ({ ...trigger, position: offset(trigger.position) }));
    const entrance = reviewEntrances.find(entrance => entrance.id === row.facilityId);
    const collider = reviewCollisions.find(collider => collider.kind === 'building' && collider.x === building.x && collider.z === building.z)!;
    const arrival = location ? offset(location.arrival) : triggers.find(trigger => trigger.kind === 'interaction')!.position;
    const nearestRoad = roads.map(road => {
      const a = nodeById.get(road.from)!.point, b = nodeById.get(road.to)!.point;
      const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
      const t = length2 ? Math.max(0, Math.min(1, ((arrival[0] - a[0]) * dx + (arrival[1] - a[1]) * dz) / length2)) : 0;
      const point: WorldXZ = [a[0] + t * dx, a[1] + t * dz];
      return { from: road.from, to: road.to, point, distanceWorld: Math.hypot(point[0] - arrival[0], point[1] - arrival[1]), width: road.width };
    }).sort((a, b) => a.distanceWorld - b.distanceWorld)[0];
    return { facilityId: row.facilityId, buildingId: row.buildingId, name: row.name,
      worldPosition: [anchor[0], 0, anchor[1]] as [number, number, number],
      envelope: candidateEnvelope(row)!, collider: { ...collider, x: anchor[0], z: anchor[1] },
      entrance: entrance ? offset(entrance.position) : null, parking, triggers, arrival,
      campusReservation: { ...reservation, x: anchor[0] + reservation.x - building.x, z: anchor[1] + reservation.z - building.z },
      originalRoadNode: location?.roadNode ?? null, nearestRoad, roadStatus: 'unverified-not-open' as const,
      basis: 'existing-local-offsets-not-surveyed-entrances' as const,
    };
  });
}

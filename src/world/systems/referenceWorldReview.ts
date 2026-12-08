import { referenceWorldLayout as layout, referenceWorldToPixel } from '../data/referenceWorldLayout.ts';
import type { WorldXZ } from '../geo/geoProjection.ts';
import { ringContains } from '../../data/geography/tainanWorld.ts';

export const roadLength = (samples: readonly WorldXZ[]) => samples.slice(1)
  .reduce((length, point, i) => length + Math.hypot(point[0]-samples[i][0], point[1]-samples[i][1]), 0);

// Explicit preview graph: proposals are excluded unless the caller opts in.
// These are topology checks, not claims that the proposed roads are drivable.
export function findDraftRoute(start: string, end: string, includeProposals = false) {
  const adjacent = new Map(layout.roadNodes.map(n => [n.id, [] as { id: string; edgeId: string; distance: number }[]]));
  for (const edge of layout.roadEdges) {
    if (!includeProposals && edge.status === 'proposal') continue;
    adjacent.get(edge.from)!.push({ id: edge.to, edgeId: edge.id, distance: roadLength(edge.samples) });
    adjacent.get(edge.to)!.push({ id: edge.from, edgeId: edge.id, distance: roadLength(edge.samples) });
  }
  if (!adjacent.has(start) || !adjacent.has(end)) return null;
  const distance = new Map([[start,0]]), previous = new Map<string,{ id: string; edgeId: string }>(), visited = new Set<string>();
  while (true) {
    const next = [...distance].filter(([id]) => !visited.has(id)).sort((a,b) => a[1]-b[1])[0];
    if (!next) return null;
    const [current, cost] = next;
    if (current === end) {
      const edgeIds: string[] = [], nodeIds = [end];
      for (let id = end; id !== start;) {
        const step = previous.get(id)!; edgeIds.unshift(step.edgeId); nodeIds.unshift(step.id); id = step.id;
      }
      return { distance: cost, nodeIds, edgeIds, includesProposals: edgeIds.some(id => layout.roadEdges.find(e => e.id === id)!.status === 'proposal') };
    }
    visited.add(current);
    for (const next of adjacent.get(current)!) {
      const costToNext = cost + next.distance;
      if (costToNext < (distance.get(next.id) ?? Infinity)) {
        distance.set(next.id,costToNext); previous.set(next.id,{ id: current, edgeId: next.edgeId });
      }
    }
  }
}

export function reviewReferenceWorld() {
  const nodes = new Map(layout.roadNodes.map(n => [n.id,n.point]));
  const errors: string[] = [];
  if (nodes.size !== layout.roadNodes.length) errors.push('duplicate-road-node-id');
  if (new Set(layout.roadEdges.map(e => e.id)).size !== layout.roadEdges.length) errors.push('duplicate-road-edge-id');
  const equal = (a: WorldXZ, b: WorldXZ) => Math.hypot(a[0]-b[0],a[1]-b[1]) < 1e-6;
  const clearanceConflicts: { roadId: string; buildingId: string }[] = [];
  const offLand: string[] = [];
  for (const edge of layout.roadEdges) {
    if (!nodes.has(edge.from) || !nodes.has(edge.to)) { errors.push(`missing-node:${edge.id}`); continue; }
    if (!equal(edge.samples[0],nodes.get(edge.from)!) || !equal(edge.samples[edge.samples.length-1],nodes.get(edge.to)!)) errors.push(`endpoint-mismatch:${edge.id}`);
    const hitBuildings = new Set<string>();
    for (let i = 1; i < edge.samples.length; i++) {
      const a = edge.samples[i-1], b = edge.samples[i];
      const count = Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]) / 3);
      for (let j = 0; j <= count; j++) {
        const t = count ? j/count : 0, x = a[0]+(b[0]-a[0])*t, z = a[1]+(b[1]-a[1])*t;
        if (!ringContains(x,z,layout.coastline)) offLand.push(edge.id);
        for (const f of layout.facilityAnchors) {
          const dx = x-f.center[0], dz = z-f.center[1], c = Math.cos(f.rotation), s = Math.sin(f.rotation);
          const lx = dx*c-dz*s, lz = dx*s+dz*c;
          const corner = f.collision.polygon[0], ox = corner[0]-f.center[0], oz = corner[1]-f.center[1];
          const halfX = Math.abs(ox*c-oz*s), halfZ = Math.abs(ox*s+oz*c);
          // Conservative road corridor + vehicle radius vs configured footprint.
          if (Math.abs(lx) < halfX+edge.width/2+2.45 && Math.abs(lz) < halfZ+edge.width/2+2.45) hitBuildings.add(f.buildingId);
        }
      }
    }
    for (const buildingId of hitBuildings) clearanceConflicts.push({ roadId: edge.id, buildingId });
  }
  const facilities = layout.facilityAnchors.map(f => {
    const route = findDraftRoute(layout.playerSpawn.roadNode, f.arrivalNode, true);
    const withoutProposal = findDraftRoute(layout.playerSpawn.roadNode, f.arrivalNode, false);
    return { facilityId: f.facilityId, buildingId: f.buildingId, missionId: f.missionId, explorationId: f.explorationId,
      name: f.name, missionOrder: f.missionOrder, referencePixel: f.referencePixel,
      normalized: [f.referencePixel[0]/layout.referenceSource.width, f.referencePixel[1]/layout.referenceSource.height],
      worldXZ: f.center, originalXZ: f.originalCenter, rotationDegrees: f.rotation*180/Math.PI,
      entranceXZ: f.entrance, arrivalXZ: f.arrival, parkingSpaces: f.parking.length,
      roadConnectionPixel: referenceWorldToPixel(nodes.get(f.roadConnection)!),
      graphReachableWithProposals: !!route, graphReachableWithoutProposals: !!withoutProposal,
      proposedRouteWorldUnits: route?.distance ?? null, proposedRouteEdgeIds: route?.edgeIds ?? [],
      drivingTest: 'not-tested-phase-1', note: f.note };
  });
  return { phase: 1, activated: false, errors, roadNodes: nodes.size, tracedEdges: layout.roadEdges.filter(e => e.status === 'traced').length,
    proposedEdges: layout.roadEdges.filter(e => e.status === 'proposal').length,
    roadCenterlineOffLand: [...new Set(offLand)], configuredFootprintCorridorConflicts: clearanceConflicts,
    clearanceBasis: '3-world-unit samples, road half-width + 2.45 vehicle radius vs six configured footprints only; excludes meshes, fixtures, side slopes and non-reference buildings',
    facilities, unresolved: layout.unresolved,
  };
}

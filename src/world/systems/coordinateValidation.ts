import type { WorldXZ } from '../geo/geoProjection.ts';

export function ringContains([x, z]: WorldXZ, ring: readonly WorldXZ[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    // Include edges for district review; a boundary point may match two areas.
    const cross = (x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0]);
    if (Math.abs(cross) < 1e-7 && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && z >= Math.min(a[1], b[1]) && z <= Math.max(a[1], b[1])) return true;
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
export const polygonContains = (point: WorldXZ, polygons: WorldXZ[][][]) => polygons.some(p => ringContains(point, p[0]) && !p.slice(1).some(hole => ringContains(point, hole)));

export function requireUniqueIds(records: readonly { facilityId: string }[]): void {
  const ids = new Set<string>();
  for (const { facilityId } of records) {
    if (!facilityId || ids.has(facilityId)) throw new Error(`Duplicate/missing facilityId: ${facilityId}`);
    ids.add(facilityId);
  }
}

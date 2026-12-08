import type { WorldXZ } from './geoProjection.ts';

export type WorldBounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export type MapUV = { u: number; v: number };

// Authored virtual-world projection. Geographic CRS/TM2 data is independent.
// X points east, Z points south, matching geoProjection and existing driving.
function validate(bounds: WorldBounds, ...values: number[]) {
  if (![...Object.values(bounds), ...values].every(Number.isFinite) ||
      bounds.maxX <= bounds.minX || bounds.maxZ <= bounds.minZ) {
    throw new RangeError('Expected finite coordinates and positive world bounds');
  }
}

export function worldToMap(x: number, z: number, bounds: WorldBounds): MapUV {
  validate(bounds, x, z);
  return { u: (x - bounds.minX) / (bounds.maxX - bounds.minX), v: (z - bounds.minZ) / (bounds.maxZ - bounds.minZ) };
}

export function mapToWorld(u: number, v: number, bounds: WorldBounds): WorldXZ {
  validate(bounds, u, v);
  return [bounds.minX + u * (bounds.maxX - bounds.minX), bounds.minZ + v * (bounds.maxZ - bounds.minZ)];
}

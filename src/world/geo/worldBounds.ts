import { geographicToWorld, type GeographicCRS, type LonLat, type WorldXZ } from './geoProjection.ts';

export type PolygonGeometry = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };
export type BoundaryCollection = { type: 'FeatureCollection'; crs: { properties: { name: GeographicCRS } }; features: { id?: string; properties: Record<string, string>; geometry: PolygonGeometry }[] };
export const projectGeometry = (geometry: PolygonGeometry, crs: GeographicCRS): WorldXZ[][][] =>
  (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).map(polygon => polygon.map(ring => ring.map(p => geographicToWorld(p as unknown as LonLat, crs))));
export const polygonPath = (polygons: WorldXZ[][][]) => polygons.map(p => p.map(r => `M${r.map(v => v.join(',')).join('L')}Z`).join('')).join('');
export function boundsOf(points: readonly WorldXZ[]) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const [x, z] of points) { minX = Math.min(minX, x); minZ = Math.min(minZ, z); maxX = Math.max(maxX, x); maxZ = Math.max(maxZ, z); }
  if (!points.length) throw new RangeError('No boundary points');
  return { minX, minZ, maxX, maxZ };
}

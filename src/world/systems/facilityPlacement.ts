import { geographicToWorld, type WorldXZ } from '../geo/geoProjection.ts';
import { facilities, type FacilityReview } from '../data/facilities.ts';
import { reviewBuildings } from '../data/buildings.ts';
import { polygonContains } from './coordinateValidation.ts';

export type ReviewDistrict = { name: string; polygons: WorldXZ[][][]; path: string };
export function facilityComparison(facility: FacilityReview, districts: readonly ReviewDistrict[]) {
  const b = reviewBuildings.find(b => b.buildingId === facility.buildingId);
  const current: WorldXZ | null = b ? [b.x, b.z] : null;
  // A sourced candidate remains pending; camera hints are NEVER candidates.
  const candidate = facility.coordinate ? geographicToWorld([facility.coordinate.longitude, facility.coordinate.latitude], facility.coordinate.crs) : null;
  const matches = (point: WorldXZ | null) => point ? districts.filter(d => polygonContains(point, d.polygons)).map(d => d.name) : [];
  const currentDistricts = matches(current), candidateDistricts = matches(candidate);
  const scopeStatus = facility.scope === 'outside-tainan' ? 'outside-tainan-scope' : candidate ? 'tainan-review' : 'pending-coordinate';
  return { ...facility, current, candidate, currentDistricts, candidateDistricts,
    scopeStatus,
    districtMatch: candidate && facility.scope !== 'outside-tainan' ? candidateDistricts.length === 1 && candidateDistricts[0] === facility.expectedDistrict : null,
    displacementWorld: current && candidate ? Math.hypot(candidate[0] - current[0], candidate[1] - current[1]) : null,
    assetId: b?.assetId ?? null, status: 'pending' as const,
  };
}
export const compareFacilities = (districts: readonly ReviewDistrict[]) => facilities.map(f => facilityComparison(f, districts));

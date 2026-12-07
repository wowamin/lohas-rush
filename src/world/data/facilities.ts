import records from './facility-review.json' with { type: 'json' };
import { requireUniqueIds } from '../systems/coordinateValidation.ts';
import type { GeographicCRS } from '../geo/geoProjection.ts';

export type SourceCoordinate = { longitude: number; latitude: number; crs: GeographicCRS; sourceUrl: string; kind: string; license: string; precision: string };
export type FacilityReview = {
  facilityId: string; name: string; buildingId: string; legacyId: string | null; missionOrder: number | null;
  address: string | null; expectedDistrict: string | null; expectedCity: string | null; addressStatus: string;
  coordinate: SourceCoordinate | null; coordinateStatus: string; humanApproved: boolean;
  providedCoordinate: SourceCoordinate | null;
  addressDecision: null | { facilityId: string; address: string; source: string; evidence: string; providedCoordinateDisposition: string; note: string };
  mapViewHint: null | { longitude: number; latitude: number; sourceUrl: string; iframeUrl: string; kind: string; license: string };
  sourceUrl: string | null; checkedAt: string; note: string;
  providedAddress: string | null; providedQueryAddress?: string; providedMapsUrl?: string;
  addressComparison: string; scope: string; coordinateHistory: SourceCoordinate[]; coordinateReviewNote: string;
  sourceSheetRow: number | null;
  phone?: string; fax?: string;
  recordStatus?: string; supersededByFacilityId?: string;
};
export const facilities = records as FacilityReview[];
requireUniqueIds(facilities);
// Sharing is explicit, never inferred from adjacent door numbers.
export const sharedBuildings = [{ buildingId: 'xinying', facilityIds: ['xinying', 'xinying-residential'], evidence: 'user instruction + official 武昌街8號 floor addresses' }];

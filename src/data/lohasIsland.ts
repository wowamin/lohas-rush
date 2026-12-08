import type { Point } from './roadNetwork.ts';
import { campusFixturesFor, campusPoint, campusReservationFor, CAMPUS_ARRIVAL_OFFSET, type CenterCampus } from './centerCampuses.ts';
import { referenceWorldLayout } from '../world/data/referenceWorldLayout.ts';
import { orientedBounds } from '../world/systems/worldGeometry.ts';

// Public institutional information; game placement is deliberately independent
// of the postal address. No geocoding or surveyed dimensions are available.
export const lohasIslandFacility = {
  facilityId: 'lohas-island',
  buildingId: 'yuguang-community-center',
  assetId: 'building-lohas-island',
  missionId: 'explore-lohas-island',
  legacyExplorationId: 'day-work',
  name: '樂活島日間作業設施',
  category: 'disability-day-workshop',
  operatingStatus: 'active',
  address: '臺南市安平區漁光路89巷39之2號',
  phone: '06-3911908',
  fax: '06-3911928',
  sourceUrl: 'https://happy-life-group.com/facility-6/',
  checkedAt: '2026-12-03',
  confirmationStatus: 'official-contact-verified',
  operatingStatusSource: 'user-provided',
  coordinates: { latitude: null, longitude: null, status: 'pending' },
  description: '樂活島為身心障礙社區日間作業設施，提供生活自理、人際互動、休閒活動、健康促進、社區適應與家庭支持，支持身心障礙者參與社區生活。',
  referencePaths: [
    'e:/【000】LOHAS_WORK/03_WEB_網站專案/【001】長照人生遊戲開發/樂活狂飆/建築/樂活島/樂活島建築視覺圖1.svg',
    'e:/【000】LOHAS_WORK/03_WEB_網站專案/【001】長照人生遊戲開發/樂活狂飆/建築/樂活島/樂活島建築視覺圖2.svg',
  ],
  unverified: ['22 × 14 × 12 公尺為使用者初估，非實測', '背面與側牆細節為推估', '未提供室內資料，不建立室內', '經緯度尚未定位或人工確認'],
} as const;

export type LohasIslandDimensions = { width: number; depth: number; height: number };
export const lohasIslandDimensions: LohasIslandDimensions = { width: 22, depth: 14, height: 12 };
export const lohasIslandAsset = { assetId: lohasIslandFacility.assetId, glbUrl: null as string | null };

// Southwest coastal game placement; not a geocoded institutional location.
export const lohasIslandCampus: CenterCampus = referenceWorldLayout.facilityAnchors.find(f=>f.facilityId===lohasIslandFacility.facilityId)!.site;
export const lohasIslandPlacement = { x: lohasIslandCampus.x, z: lohasIslandCampus.z, rotation: lohasIslandCampus.rotation, arrival: campusPoint(lohasIslandCampus, 0, CAMPUS_ARRIVAL_OFFSET) };
export function lohasIslandPoint(x: number, z: number): Point {
  const { x: px, z: pz, rotation } = lohasIslandPlacement;
  return [px + x * Math.cos(rotation) + z * Math.sin(rotation), pz + z * Math.cos(rotation) - x * Math.sin(rotation)];
}

const widthScale = lohasIslandDimensions.width / 22, depthScale = lohasIslandDimensions.depth / 14;
const stairs = lohasIslandPoint(7 * widthScale, 8.6 * depthScale);
export const lohasIslandCampusFixtures = campusFixturesFor(lohasIslandCampus);
export const lohasIslandFixtures = [{ ...orientedBounds(stairs[0],stairs[1],2.8*widthScale,1.6*depthScale,lohasIslandCampus.rotation),rotation:lohasIslandCampus.rotation,localHalfX:2.8*widthScale,localHalfZ:1.6*depthScale,kind: 'building-steps' }, ...lohasIslandCampusFixtures];
export const lohasIslandReservation = campusReservationFor(lohasIslandCampus);
export const lohasIslandTrees = [[-15, -4], [15, -4], [-15, 6], [15, 6]].map(([x, z]) => {
  x *= widthScale; z *= depthScale;
  const point = lohasIslandPoint(x, z);
  return { kind: 'tree' as const, x: point[0], z: point[1], rotation: 0, roadIndex: -1, scale: 1.8 };
});

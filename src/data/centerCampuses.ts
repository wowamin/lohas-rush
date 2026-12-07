import type { SpawnPoint } from './cityGenerator.ts';
import type { Point } from './roadNetwork.ts';

export type CenterCampus = {
  id: string; name: string; district: string;
  x: number; z: number; rotation: number;
  courtHalfWidth: number; parkingXs: readonly number[];
  boulevardOffset?: number; signTitle?: string;
  accessHalfWidth?: number;
  entryPaving?: 'tile' | 'asset';
};

// Deliberate game layout, independent of shop-generation seed and real geography.
// User's virtual-campus revision: Yihe NW, Annan NE, Longshan SW, Daihe SE,
// Xinying north-centre. This does not change the geographic source records.
// Local +Z faces the forecourt; the district frontage road is 96 m in front.
export const centerCampuses: readonly CenterCampus[] = [
  { id: 'daihe', name: '大和', district: 'southeast', x: 308, z: 196, rotation: 0, courtHalfWidth: 46, parkingXs: [-21,-14,14,21] },
  { id: 'annan', name: '安南', district: 'northeast', x: 308, z: -228, rotation: 0, courtHalfWidth: 46, parkingXs: [-21,-14,14,21] },
  { id: 'longshan', name: '七股龍山', district: 'southwest', x: -308, z: 196, rotation: 0, courtHalfWidth: 46, parkingXs: [-22,-14,-6,6,14,22] },
  { id: 'yihe', name: '七股義合', district: 'northwest', x: -308, z: -228, rotation: 0, courtHalfWidth: 46, parkingXs: [-22,-14,-6,6,14,22] },
  { id: 'xinying', name: '新營', district: 'north', x: 0, z: -684, rotation: -Math.PI / 2, courtHalfWidth: 30, accessHalfWidth: 24, parkingXs: [-21,-14,14,21] },
];
// Keep the former Xinying parcel vacant and its existing access roads intact.
export const vacatedCampuses: readonly CenterCampus[] = [
  { id: 'vacant-south', name: '原新營空地', district: 'far-south', x: 0, z: 356, rotation: 0, courtHalfWidth: 46, parkingXs: [] },
];
export const CAMPUS_LANE_WIDTH = 12;
export const CAMPUS_ARRIVAL_OFFSET = 40;
export const CAMPUS_BOULEVARD_OFFSET = 96;
export const campusBoulevardOffset = (site: CenterCampus) => site.boulevardOffset ?? CAMPUS_BOULEVARD_OFFSET;
export const campusAccessHalfWidth = (site: CenterCampus) => site.accessHalfWidth ?? 32;
export function campusPoint(site: CenterCampus, x: number, z: number): Point {
  const c=Math.cos(site.rotation),s=Math.sin(site.rotation);
  const round=(value:number)=>Math.round(value*1e6)/1e6;
  return [round(site.x+x*c+z*s),round(site.z+z*c-x*s)];
}
export const campusArrivalNode = (site: CenterCampus) => `campus-${site.id}-arrival`;
export const campusSpawnPoints: SpawnPoint[] = centerCampuses.map(site=>({
  id:`campus-${site.id}`,position:[site.x,0,site.z],rotation:site.rotation,
  arrival:campusPoint(site,0,CAMPUS_ARRIVAL_OFFSET),roadNode:campusArrivalNode(site),district:site.district,
}));

function bounds(site:CenterCampus,x:number,z:number,halfX:number,halfZ:number,kind:string){
  const [wx,wz]=campusPoint(site,x,z),c=Math.abs(Math.cos(site.rotation)),s=Math.abs(Math.sin(site.rotation));
  return{x:wx,z:wz,halfX:halfX*c+halfZ*s,halfZ:halfZ*c+halfX*s,kind};
}
// Reserved landscape space is NOT a driving collider: keep street trees/shops out.
export const campusReservationFor = (site: CenterCampus) => bounds(site,0,27,site.courtHalfWidth+2,43,'campus-reservation');
export const campusReservations=[...centerCampuses,...vacatedCampuses].map(campusReservationFor);
export const campusFixturesFor = (site: CenterCampus) => [
  ...[-1,1].map(side=>({...bounds(site,side*(site.courtHalfWidth-3),14,1.4,2,'campus-planter'),height:2})),
  ...[-1,1].map(side=>({...bounds(site,side*20,18,1.4,.5,'campus-bench'),height:1})),
  {...bounds(site,-site.courtHalfWidth+1,54,1.5,.22,'campus-sign'),height:3.3},
];
export const campusFixtures=centerCampuses.flatMap(campusFixturesFor);

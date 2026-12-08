import type { Point } from '../../data/roadNetwork.ts';

export type CenterCampus = {
  id: string; name: string; district: string;
  x: number; z: number; rotation: number;
  courtHalfWidth: number; parkingXs: readonly number[];
  boulevardOffset?: number; signTitle?: string;
  accessHalfWidth?: number;
  entryPaving?: 'tile' | 'asset';
};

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

function bounds(site:CenterCampus,x:number,z:number,halfX:number,halfZ:number,kind:string){
  const [wx,wz]=campusPoint(site,x,z),c=Math.abs(Math.cos(site.rotation)),s=Math.abs(Math.sin(site.rotation));
  return{x:wx,z:wz,halfX:halfX*c+halfZ*s,halfZ:halfZ*c+halfX*s,kind};
}
// Reserved landscape space is NOT a driving collider: keep street trees/shops out.
export const campusReservationFor = (site: CenterCampus) => bounds(site,0,27,site.courtHalfWidth+2,43,'campus-reservation');
export const campusFixturesFor = (site: CenterCampus) => [
  ...[-1,1].map(side=>({...bounds(site,side*(site.courtHalfWidth-3),14,1.4,2,'campus-planter'),height:2})),
  ...[-1,1].map(side=>({...bounds(site,side*20,18,1.4,.5,'campus-bench'),height:1})),
  {...bounds(site,-site.courtHalfWidth+1,54,1.5,.22,'campus-sign'),height:3.3},
];

import {referenceWorldLayout,ENTRANCE_PORTAL_FORWARD_OFFSET} from '../world/data/referenceWorldLayout.ts';
import {CENTER_INTERIORS} from '../features/dahe/centers.ts';
import type {Point} from './roadNetwork.ts';

// A portal sits just in front of the original doorway, on the clear forecourt.
// The island keeps its existing journal interaction instead of inventing a room.
export const PORTAL_FORWARD_OFFSET=ENTRANCE_PORTAL_FORWARD_OFFSET;
export type EntrancePortalDefinition={facilityId:string;position:Point;rotation:number;kind:'interior'|'journal';centerId:string|null};
export const entrancePortals:EntrancePortalDefinition[]=referenceWorldLayout.facilityAnchors.map(f=>{
  const center=CENTER_INTERIORS.find(c=>c.id===f.facilityId);
  return {facilityId:f.facilityId,rotation:f.rotation,kind:center?'interior':'journal',centerId:center?.id??null,
    position:f.portalPosition};
});

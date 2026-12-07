import type { WorldXZ } from './geoProjection.ts';

export type MapView = { x: number; z: number; size: number };
export const centeredView = ([x,z]: readonly number[], size: number): MapView => ({x:x-size/2,z:z-size/2,size});
export const mapScreenPoint = ([x,z]: readonly number[], view: MapView): WorldXZ => [(x-view.x)/view.size,(z-view.z)/view.size];
export const mapWorldPoint = ([u,v]: readonly number[], view: MapView): WorldXZ => [view.x+u*view.size,view.z+v*view.size];
export function zoomMapView(view: MapView, factor: number, anchor: WorldXZ): MapView {
  const size=Math.max(60,Math.min(18000,view.size*factor));
  const [u,v]=mapScreenPoint(anchor,view);
  return {x:anchor[0]-u*size,z:anchor[1]-v*size,size};
}

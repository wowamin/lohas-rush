import { locations } from './locations.ts';
import { servicePoints, type ServicePoint } from './services.ts';
import { landscapeObstacles } from './landscape.ts';
import { generatedCity, shopPrefabs } from './buildingLots.ts';
import { secondaryBuildings, referenceWorldLayout, parkedProps } from '../world/data/referenceWorld.ts';
import { orientedBounds } from '../world/systems/worldGeometry.ts';
import { environmentTrees } from '../world/data/referenceEnvironment.ts';
import { createStreetFurniture, fixtureObstacles } from './streetFurniture.ts';
import { campusFixtures, campusReservations } from './centerCampuses.ts';
import { lohasIslandFixtures, lohasIslandReservation, lohasIslandTrees } from './lohasIsland.ts';
export { locations, type Location } from './locations.ts';
export { CITY_LIMIT } from './roadNetwork.ts';
export type Obstacle = { x: number; z: number; halfX: number; halfZ: number; kind?: string;rotation?:number;localHalfX?:number;localHalfZ?:number };
export type Building = Obstacle & { id: string; name: string; height: number; color: string; location?: typeof locations[number]; service?: ServicePoint; description: string; residential?: boolean; shop?: boolean; lotId?: string; rotation?: number };
export const HEADQUARTERS_FOOTPRINT_SCALE = Math.sqrt(1.3);
const HEADQUARTERS_REFERENCE_FOOTPRINT_RATIO = 16.3013 / 11.8;
const headquartersHalfWidth = 5 * HEADQUARTERS_FOOTPRINT_SCALE * Math.sqrt(HEADQUARTERS_REFERENCE_FOOTPRINT_RATIO);
const headquartersHalfDepth = 5 * HEADQUARTERS_FOOTPRINT_SCALE / Math.sqrt(HEADQUARTERS_REFERENCE_FOOTPRINT_RATIO);
const qiguDescriptions: Record<string, string> = {
  longshan: '依使用者提供的七股龍山照片製作：粉紫磁磚、雙層立面、圓窗及陽台門廊；遊戲比例非實測。',
  yihe: '依使用者提供的七股義合入口照片製作：粉紅磁磚、拱形門廊與柱列；未拍到的立面及屋頂為簡化遊戲示意。',
};
export const buildings: Building[] = ([
  ...locations.map(location => ({ id: location.id, name: location.name, x: location.position[0], z: location.position[2], halfX: location.id === 'daihe' || location.id === 'xinying' ? 7 : 6, halfZ: location.id === 'daihe' ? 6 : location.id === 'annan' || location.id === 'xinying' ? 7 : 6, height: location.id === 'daihe' ? 13 : location.id === 'annan' ? 9.2 : location.id === 'xinying' ? 27.6 : 7, color: location.color, location, lotId: location.lotId, rotation: location.rotation, description: location.id === 'daihe' ? '依使用者提供的永春大和日照中心外觀參考製作的遊戲示意建築，非實測重建。' : location.id === 'annan' ? '依使用者提供的樂活安南日照中心外觀參考製作的遊戲示意建築，非實測重建。' : location.id === 'xinying' ? '依使用者提供的樂活新營日照中心外觀參考製作的遊戲示意建築，非實測重建。' : qiguDescriptions[location.id] ?? '日照中心幾何佔位；待提供實景照片及授權。' })),
  ...generatedCity.shops.map(({ point, prefab }) => {
    const shop = shopPrefabs.find(item => item.id === prefab)!;
    return { id: `shop-${point.id}`, name: shop.name, x: point.position[0], z: point.position[2], halfX: 4.5, halfZ: 4.5,
      height: shop.height, color: shop.color, rotation: point.rotation, lotId: point.id, shop: true, description: '虛構街坊店家，程式生成幾何示意，非真實商家。' };
  }),
  { id: 'headquarters', name: '樂活總部', x: -10, z: -2, halfX: headquartersHalfWidth, halfZ: headquartersHalfDepth, height: 11, color: '#f5f4ef', description: '依使用者提供的樂活集團總部 3D 參考模型呈現，占地面積較原規劃增加 30%；1F 為樂活現煮食團膳工廠，2F 為樂活長照集團總部辦公室。遊戲示意建築。' },
  ...servicePoints.map(service => ({ ...service, id: service.buildingId ?? service.id, service })),
  ...secondaryBuildings.filter(b=>b.residential),
] as Building[]).map(building=>{
  if(building.location||building.service)return building;
  const placement=secondaryBuildings.find(b=>b.id===building.id)!;
  return {...building,x:placement.x,z:placement.z,rotation:placement.rotation};
});
const roundabout=referenceWorldLayout.roundabouts[0];
export const fountain = {x:roundabout.fountainCenter[0],z:roundabout.fountainCenter[1],radius:roundabout.fountainRadii[0],halfZ:roundabout.fountainRadii[1]};
const headquarters = buildings.find(building => building.id === 'headquarters')!;
const hYaw=headquarters.rotation??0,hFront=headquarters.halfZ+.55;
export const chairperson = { x: headquarters.x+.9*Math.cos(hYaw)+hFront*Math.sin(hYaw), y:.31,z:headquarters.z+hFront*Math.cos(hYaw)-.9*Math.sin(hYaw),rotation:hYaw,halfX:.6,halfZ:.6,kind:'npc' };
const baseObstacles: Obstacle[] = [
  ...campusFixtures,
  ...lohasIslandFixtures,
  ...fixtureObstacles(lohasIslandTrees),
  ...environmentTrees.filter(t=>!t.background).map(t=>({x:t.x,z:t.z,halfX:.35*t.scale,halfZ:.35*t.scale,kind:'reference-tree'})),
  chairperson,
  ...buildings.map(({x,z,halfX,halfZ,rotation})=>({...orientedBounds(x,z,halfX,halfZ,rotation),rotation:rotation??0,localHalfX:halfX,localHalfZ:halfZ,kind:'building'})),
  { x: fountain.x, z: fountain.z, halfX: fountain.radius, halfZ: fountain.halfZ, kind: 'fountain' },
  ...landscapeObstacles,
  ...parkedProps.map(p=>({x:p.x,z:p.z,halfX:p.halfX,halfZ:p.halfZ,kind:p.id})),
];
export const streetFurniture = createStreetFurniture([...baseObstacles,...campusReservations,lohasIslandReservation],[...locations.map(l=>l.arrival),...servicePoints.map(s=>s.arrival),[headquarters.x,headquarters.z+headquarters.halfZ+5]]);
export const obstacles: Obstacle[] = [...baseObstacles,...fixtureObstacles(streetFurniture)];

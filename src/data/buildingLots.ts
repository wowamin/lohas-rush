import { generateCity,type SpawnPoint } from './cityGenerator.ts';
import {campusSpawnPoints} from './centerCampuses.ts';
import {secondaryBuildings} from '../world/data/referenceWorld.ts';

export const CITY_SEED = 20261103;
export const centerIds = ['daihe', 'annan', 'longshan', 'yihe', 'xinying'];
export const CITY_GENERATION_RULES = { minShopGap: 8, minCenterDistance: 220, centerDistricts: campusSpawnPoints.map(site=>site.district!) };
export const shopPrefabs = [
  { id: 'grocer', name: '巷口雜貨店', color: '#c8d8b7', height: 5 },
  { id: 'breakfast', name: '街角早餐店', color: '#edc6a9', height: 4 },
  { id: 'florist', name: '社區花店', color: '#d8c2db', height: 5 },
  { id: 'bakery', name: '暖心麵包店', color: '#ead69e', height: 6 },
  { id: 'repair', name: '街坊修車舖', color: '#b4cbd1', height: 4 },
];
// Preserve original shop lot IDs and seeded prefab order, on approved roadside parcels.
const shopLots:SpawnPoint[]=secondaryBuildings.filter(b=>b.shop).map(b=>({id:b.lotId!,position:[b.x,0,b.z],rotation:b.rotation,arrival:b.arrival,roadNode:b.roadNode}));
export const spawnPoints:SpawnPoint[]=[];
let nextCampus=0;
shopLots.forEach((point,index)=>{spawnPoints.push(point);if((index+1)%CITY_GENERATION_RULES.minShopGap===0&&nextCampus<campusSpawnPoints.length)spawnPoints.push(campusSpawnPoints[nextCampus++]);});
if(nextCampus!==campusSpawnPoints.length)throw new Error('Not enough preserved shops to separate five centers');
export const generatedCity=generateCity({spawnPoints,normalShops:shopPrefabs.map(p=>p.id),sunCareCenters:centerIds,seed:CITY_SEED,...CITY_GENERATION_RULES});

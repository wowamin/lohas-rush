import { polar, type Point } from './roadNetwork.ts';
import { lohasIslandDimensions, lohasIslandFacility, lohasIslandPlacement } from './lohasIsland.ts';
import { secondaryBuildings } from '../world/data/referenceWorld.ts';
export type ServicePoint = {
  id: string; name: string; category: string; x: number; z: number; halfX: number; halfZ: number;
  height: number; color: string; arrival: Point; description: string; rotation?: number;
  facilityId?: string; buildingId?: string; assetId?: string; missionId?: string;
  reference: { status: 'missing' | 'provided'; photo: null; required: string[]; unverified: string[] };
};
const reference = () => ({ status: 'missing' as const, photo: null, required: ['可使用的實景照片及來源授權'], unverified: ['外觀、入口與實際服務內容', '服務範圍及資格未核實，不構成服務承諾'] });
const legacyServices: ServicePoint[] = [
  { id: lohasIslandFacility.legacyExplorationId, facilityId: lohasIslandFacility.facilityId, buildingId: lohasIslandFacility.buildingId, assetId: lohasIslandFacility.assetId, missionId: lohasIslandFacility.missionId,
    name: lohasIslandFacility.name, category: lohasIslandFacility.category, ...lohasIslandPlacement,
    halfX: lohasIslandDimensions.width * 11.35 / 22, halfZ: lohasIslandDimensions.depth * 7.35 / 14, height: lohasIslandDimensions.height, color: '#e5e1cc',
    description: lohasIslandFacility.description, reference: { status: 'provided', photo: null, required: ['實測尺寸及背面資料'], unverified: [...lohasIslandFacility.unverified] } },
  { id: 'clinic', name: '樂活全齡綜合診所', category: '診所', x: 14, z: 45, halfX: 2.5, halfZ: 5, height: 13, color: '#9fcbd7', rotation: Math.PI, arrival: polar(32, 2), description: '依使用者提供的三視圖製作：銀白立面、圓柱、藍玻璃、弧形頂窗與金色入口招牌；尺寸與背面為遊戲示意，診療項目、時段與資格未核實。', reference: { status: 'provided', photo: null, required: ['實際尺寸、樓層高度及背面資料'], unverified: ['遊戲比例非實測', '招牌僅作立面視覺參考，診療項目、電話及服務時段未另行核實'] } },
  { id: 'nursing', name: '長照住宿式機構', category: '住宿照護', x: 30, z: -37, halfX: 4, halfZ: 4, height: 9, color: '#c7bbda', arrival: polar(32, 16), description: '虛構住宿照護服務點；外觀、照護項目與入住資格待確認。', reference: reference() },
  { id: 'home-care', name: '居家長照服務', category: '居家服務', x: -16, z: -44, halfX: 4, halfZ: 4, height: 5, color: '#b7cfb6', arrival: polar(32, 22), description: '居家服務的遊戲探索據點；真實服務區域、資格與項目未核實。', reference: reference() },
  { id: 'transport', name: '永春居家護理所', category: '居護所', x: -35, z: -31, halfX: 4, halfZ: 4, height: 5, color: '#e6baab', arrival: polar(32, 25), description: '居家護理服務的遊戲示意據點；實際護理項目、服務區域與申請方式，請向單位確認。', reference: reference() },
  { id: 'hospital', name: '社區綜合醫院', category: '綜合醫院', x: 110, z: -30, halfX: 10, halfZ: 6, height: 16, color: '#dce8df', arrival: [110, -12], description: '虛構社區大型綜合醫院，非真實院所；醫療內容與服務承諾不在本原型中提供。', reference: reference() },
];
export const servicePoints: ServicePoint[] = legacyServices.map(service=>{
  if(service.facilityId===lohasIslandFacility.facilityId)return service;
  const placement=secondaryBuildings.find(b=>b.id===service.id)!;
  return {...service,x:placement.x,z:placement.z,rotation:placement.rotation,arrival:placement.arrival};
});

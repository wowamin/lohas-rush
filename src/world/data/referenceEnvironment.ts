import { referenceWorldLayout as layout, roads, roadNodes, secondaryBuildings } from './referenceWorld.ts';
import { polygonContains, distanceToSegment } from '../systems/worldGeometry.ts';
const nodes=new Map(roadNodes.map(n=>[n.id,n.point]));
const segments=roads.map(r=>({a:nodes.get(r.from)!,b:nodes.get(r.to)!,width:r.width}));
export function terrainHeight(x:number,z:number){
  if(!polygonContains(x,z,layout.terrainRegions[1].polygon))return -.14;
  const coastDistance=Math.min(...layout.coastline.map((p,i)=>distanceToSegment(x,z,p,layout.coastline[(i+1)%layout.coastline.length]).distance));
  const mountain=Math.max(...layout.mountainPeaks.map(p=>{
    const d=Math.hypot(x-p.position[0],(z-p.position[1])*1.2)/(p.width*1.1);
    return p.height*1.65*Math.max(0,1-d)**1.15;
  }));
  const edge=Math.min(...layout.terrainRegions[1].polygon.map((p,i,a)=>distanceToSegment(x,z,p,a[(i+1)%a.length]).distance));
  return -.14+mountain*Math.min(1,edge/35,coastDistance/22);
}
function treeClear(x:number,z:number){
  if(!polygonContains(x,z,layout.coastline))return false;
  if(segments.some(s=>distanceToSegment(x,z,s.a,s.b).distance<s.width/2+5))return false;
  if(layout.facilityAnchors.some(f=>Math.abs(x-f.campusReservation.x)<f.campusReservation.halfX+10&&Math.abs(z-f.campusReservation.z)<f.campusReservation.halfZ+10))return false;
  return !secondaryBuildings.some(b=>Math.hypot(x-b.x,z-b.z)<Math.hypot(b.halfX,b.halfZ)+12);
}
export const environmentTrees=[
  ...layout.vegetation.map(v=>({x:v.position[0],z:v.position[1],scale:3.3,height:0,background:false})).filter(t=>treeClear(t.x,t.z)),
  ...Array.from({length:160},(_,i)=>{
    const p=layout.mountainPeaks[i%layout.mountainPeaks.length],angle=i*2.399963;
    const x=p.position[0]+Math.cos(angle)*p.width*(.22+(i%9)*.075),z=p.position[1]+Math.sin(angle)*p.width*.6;
    return {x,z,scale:5+(i%5),height:terrainHeight(x,z),background:true};
  }).filter(t=>t.height>2&&polygonContains(t.x,t.z,layout.coastline)),
];
// A square viewport encloses the full 3:2 world without stretching either axis.
export const worldMap={minX:-1536,minZ:-1536,size:3072};
export const mapPercent=(x:number,z:number)=>({left:`${(x-worldMap.minX)/worldMap.size*100}%`,top:`${(z-worldMap.minZ)/worldMap.size*100}%`});
export const boundaryPath=`M${layout.coastline.map(p=>p.join(',')).join('L')}Z`;
export const coastGuide=layout.coastline;
export const seaPolygon:[number,number][]=[[-1536,-1536],[1536,-1536],[1536,1536],[-1536,1536]];

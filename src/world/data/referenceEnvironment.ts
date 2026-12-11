import { referenceWorldLayout as layout, roads, roadNodes, secondaryBuildings } from './referenceWorld.ts';
import { polygonContains, distanceToSegment } from '../systems/worldGeometry.ts';
const nodes=new Map(roadNodes.map(n=>[n.id,n.point]));
const segments=roads.map(r=>({a:nodes.get(r.from)!,b:nodes.get(r.to)!,width:r.width}));
// The mountain sketch omits some coastal corners. Insert those vertices from
// the approved coastline rather than letting a straight chord cross a cove.
const coastIndices=new Map(layout.coastline.map((p,i)=>[p.join(','),i]));
export const mountainFootprint=layout.terrainRegions[1].polygon.flatMap((p,i,polygon)=>{
  const a=coastIndices.get(p.join(',')),b=coastIndices.get(polygon[(i+1)%polygon.length].join(',')),points=[p];
  if(a!==undefined&&b!==undefined){
    const n=layout.coastline.length,forward=(b-a+n)%n,backward=(a-b+n)%n,direction=forward<backward?1:-1;
    for(let j=1;j<Math.min(forward,backward);j++)points.push(layout.coastline[(a+j*direction+n)%n]);
  }
  return points;
});
export function terrainHeight(x:number,z:number){
  if(!polygonContains(x,z,mountainFootprint)||!polygonContains(x,z,layout.coastline))return -.14;
  const coastDistance=Math.min(...layout.coastline.map((p,i)=>distanceToSegment(x,z,p,layout.coastline[(i+1)%layout.coastline.length]).distance));
  const mountain=Math.max(...layout.mountainPeaks.map(p=>{
    const d=Math.hypot(x-p.position[0],(z-p.position[1])*1.2)/(p.width*1.1);
    const ridge=1+.065*Math.sin((x-p.position[0])*.023+(z-p.position[1])*.014);
    return p.height*1.65*Math.max(0,1-d)**1.15*ridge;
  }));
  const edge=Math.min(...mountainFootprint.map((p,i,a)=>distanceToSegment(x,z,p,a[(i+1)%a.length]).distance));
  const fade=Math.min(1,edge/55,coastDistance/30),smooth=fade*fade*(3-2*fade);
  return -.14+(mountain+18+7*Math.sin(x*.008)*Math.cos(z*.011))*smooth;
}
function treeClear(x:number,z:number){
  if(!polygonContains(x,z,layout.coastline))return false;
  const campus=layout.centralHeadquarters;
  if(Math.hypot((x-campus.center[0])/(campus.plazaRadii[0]+8),(z-campus.center[1])/(campus.plazaRadii[1]+8))<1)return false;
  if(segments.some(s=>distanceToSegment(x,z,s.a,s.b).distance<s.width/2+5))return false;
  if(layout.ruralPlots.some(p=>polygonContains(x,z,p.polygon)||p.polygon.some((a,i)=>distanceToSegment(x,z,a,p.polygon[(i+1)%p.polygon.length]).distance<12)))return false;
  if(layout.coastline.some((p,i)=>distanceToSegment(x,z,p,layout.coastline[(i+1)%layout.coastline.length]).distance<28))return false;
  if(layout.facilityAnchors.some(f=>Math.abs(x-f.campusReservation.x)<f.campusReservation.halfX+10&&Math.abs(z-f.campusReservation.z)<f.campusReservation.halfZ+10))return false;
  return !secondaryBuildings.some(b=>Math.hypot(x-b.x,z-b.z)<Math.hypot(b.halfX,b.halfZ)+12);
}
export const environmentTrees=[
  ...layout.vegetation.flatMap((v,i)=>Array.from({length:6},(_,j)=>{
    const angle=j*2.399963+i*.73,radius=j===0?0:24+j*7;
    const x=v.position[0]+Math.cos(angle)*radius,z=v.position[1]+Math.sin(angle)*radius;
    return{x,z,scale:j===0?5.4:3.6+(i+j)%4*.65,height:terrainHeight(x,z),background:false,kind:v.kind};
  })).filter(t=>t.height<.1&&treeClear(t.x,t.z)),
  ...Array.from({length:420},(_,i)=>{
    const p=layout.mountainPeaks[i%layout.mountainPeaks.length],angle=i*2.399963;
    const radius=.18+(i%19)/19*.94,x=p.position[0]+Math.cos(angle)*p.width*radius,z=p.position[1]+Math.sin(angle)*p.width*radius*.75;
    return {x,z,scale:4+(i%5)*.7,height:terrainHeight(x,z),background:true,kind:'tree'};
  }).filter(t=>t.height>8&&treeClear(t.x,t.z)),
];
// A square viewport encloses the full 3:2 world without stretching either axis.
export const worldMap={minX:-1536,minZ:-1536,size:3072};
export const mapPercent=(x:number,z:number)=>({left:`${(x-worldMap.minX)/worldMap.size*100}%`,top:`${(z-worldMap.minZ)/worldMap.size*100}%`});
export const boundaryPath=`M${layout.coastline.map(p=>p.join(',')).join('L')}Z`;
export const coastGuide=layout.coastline;
export const seaPolygon:[number,number][]=[[-1536,-1536],[1536,-1536],[1536,1536],[-1536,1536]];

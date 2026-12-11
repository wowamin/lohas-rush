import { referenceWorldLayout as layout, roads, roadNodes, secondaryBuildings } from '../data/referenceWorld.ts';
import { polygonContains, distanceToSegment } from './worldGeometry.ts';
import { mountainFootprint } from '../data/referenceEnvironment.ts';
const nodeById=new Map(roadNodes.map(n=>[n.id,n.point]));
const segments=roads.map(r=>({a:nodeById.get(r.from)!,b:nodeById.get(r.to)!,width:r.width}));
export function insideLand(x:number,z:number,radius=0) {
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)return false;
  const b=layout.worldBounds;
  if(x-radius<b.minX||x+radius>b.maxX||z-radius<b.minZ||z+radius>b.maxZ)return false;
  if(!polygonContains(x,z,layout.coastline))return false;
  if(radius&&layout.coastline.some((p,i)=>distanceToSegment(x,z,p,layout.coastline[(i+1)%layout.coastline.length]).distance<radius))return false;
  return true;
}
export function insideOpenedArea(x:number,z:number,radius=0) {
  if(!insideLand(x,z,radius)||polygonContains(x,z,mountainFootprint))return false;
  if(layout.ruralPlots.filter(p=>p.kind==='fishpond').some(p=>polygonContains(x,z,p.polygon)||p.polygon.some((a,i)=>distanceToSegment(x,z,a,p.polygon[(i+1)%p.polygon.length]).distance<radius)))return false;
  if(segments.some(s=>distanceToSegment(x,z,s.a,s.b).distance+radius<=s.width/2+3.5))return true;
  const campus=layout.centralHeadquarters;
  if(Math.hypot((Math.abs(x-campus.center[0])+radius)/campus.plazaRadii[0],(Math.abs(z-campus.center[1])+radius)/campus.plazaRadii[1])<=1)return true;
  for(const f of layout.facilityAnchors){
    const dx=x-f.center[0],dz=z-f.center[1],c=Math.cos(f.rotation),s=Math.sin(f.rotation);
    const lx=dx*c-dz*s,lz=dx*s+dz*c;
    if(Math.abs(lx)+radius<=f.site.courtHalfWidth+1&&lz-radius>=-16&&lz+radius<=72)return true;
  }
  for(const b of secondaryBuildings){
    const dx=x-b.x,dz=z-b.z,c=Math.cos(b.rotation),s=Math.sin(b.rotation),lx=dx*c-dz*s,lz=dx*s+dz*c;
    if(Math.abs(lx)+radius<=b.halfX+8&&Math.abs(lz)+radius<=b.halfZ+12)return true;
  }
  return false;
}

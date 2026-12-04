import { boundaryMetres, boundarySource } from './tainanBoundary.ts';
export { boundarySource };
export type WorldPoint = [number, number];
// An authored game anchor in the southwest plain, NOT a facility coordinate.
// Both axes use the same scale after the EPSG:3826 metre projection.
export const geographyTransform = { easting:174000, northing:2549000, scale:.12 } as const;
export const toWorld = ([e,n]: readonly number[]):WorldPoint => [(e-geographyTransform.easting)*geographyTransform.scale,(geographyTransform.northing-n)*geographyTransform.scale];
export const boundaryPolygons=boundaryMetres.map(poly=>poly.map(ring=>ring.map(toWorld)));
const vertices=boundaryPolygons.flat(2);
export const geographyBounds={minX:Math.min(...vertices.map(p=>p[0])),maxX:Math.max(...vertices.map(p=>p[0])),minZ:Math.min(...vertices.map(p=>p[1])),maxZ:Math.max(...vertices.map(p=>p[1]))};
const span=Math.max(geographyBounds.maxX-geographyBounds.minX,geographyBounds.maxZ-geographyBounds.minZ)+600;
export const worldMap={size:span,minX:(geographyBounds.minX+geographyBounds.maxX-span)/2,minZ:(geographyBounds.minZ+geographyBounds.maxZ-span)/2};
export const mapPercent=(x:number,z:number)=>({left:`${(x-worldMap.minX)/worldMap.size*100}%`,top:`${(z-worldMap.minZ)/worldMap.size*100}%`});
export const boundaryPath=boundaryPolygons.map(poly=>poly.map(ring=>`M${ring.map(p=>p.join(',')).join('L')}Z`).join('')).join('');
export function ringContains(x:number,z:number,ring:readonly WorldPoint[]){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
export const insideTainan=(x:number,z:number)=>boundaryPolygons.some(poly=>ringContains(x,z,poly[0])&&!poly.slice(1).some(hole=>ringContains(x,z,hole)));
// Western administrative envelope. This is a stylized coast guide, NOT a
// surveyed coastline/land-water mask; harbor channels are not invented.
export function westernEdge(z:number){
  const xs:number[]=[];
  for(const poly of boundaryPolygons)for(const ring of poly)for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i];
    if((a[1]>z)!==(b[1]>z))xs.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));
  }
  return xs.length?Math.min(...xs):geographyBounds.minX;
}
export const coastGuide=Array.from({length:121},(_,i)=>{
  const z=geographyBounds.minZ+1+(geographyBounds.maxZ-geographyBounds.minZ-2)*i/120;
  return [westernEdge(z),z] as WorldPoint;
});
// Overlap the coast guide beneath the land mesh to avoid slivers between the
// simplified shore ribbon and the detailed administrative boundary. Keep the
// water in the west; northern/eastern neighboring land is not labeled ocean.
const seaEdge=coastGuide.map(([x,z])=>[Math.min(x+160,-600),z] as WorldPoint);
export const seaPolygon:WorldPoint[]=[[geographyBounds.minX-2200,geographyBounds.minZ-500],[seaEdge[0][0],geographyBounds.minZ-500],...seaEdge,[seaEdge[120][0],geographyBounds.maxZ+500],[geographyBounds.minX-2200,geographyBounds.maxZ+500]];
export const islandSite={x:-1080,z:900,rotation:0,boulevardOffset:80} as const;
export const coastalAccess:WorldPoint[]=[[-640,640],[islandSite.x+32,640],[islandSite.x+32,islandSite.z+40]];
export const coastalFrontage:WorldPoint[]=[[islandSite.x-32,islandSite.z+80],[islandSite.x+32,islandSite.z+80]];
const segmentDistance=(x:number,z:number,a:WorldPoint,b:WorldPoint)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
};
export function insideOpenedArea(x:number,z:number,radius=0){
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  if(Math.abs(x)+radius<=720&&Math.abs(z)+radius<=720)return true;
  if(Math.abs(x-islandSite.x)+radius<=42&&z-radius>=islandSite.z-18&&z+radius<=islandSite.z+86)return true;
  return coastalAccess.slice(1).some((b,i)=>segmentDistance(x,z,coastalAccess[i],b)+radius<=12);
}
// West stays flat; only the eastern background is raised. No DEM is available.
export function terrainHeight(x:number,z:number){
  const rise=Math.max(0,Math.min(1,(x-800)/2600));
  return -.12+rise*(110+240*(.5+.5*Math.sin(x*.003+z*.0016))+150*Math.abs(Math.sin(z*.0023-x*.0012)));
}
// Additional scenery reuses the existing vegetation geometry/material batches.
export const environmentTrees=Array.from({length:210},(_,i)=>{
  const coast=i<70;
  const z=coast?geographyBounds.minZ+140+(geographyBounds.maxZ-geographyBounds.minZ-280)*i/70:geographyBounds.minZ+((i*977)%6500);
  const x=coast?westernEdge(z)+35+(i%4)*9:900+(i*317)%3400;
  return {kind:'tree' as const,x,z,rotation:i*.71,roadIndex:-1,scale:coast?1.7:10,height:terrainHeight(x,z),background:!coast};
}).filter(t=>insideTainan(t.x,t.z)&&!insideOpenedArea(t.x,t.z,18));

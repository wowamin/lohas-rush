import { referenceWorldLayout as layout, referencePixelToWorld } from './referenceWorldLayout.ts';
import catalog from './referenceBuildingCatalog.json' with { type: 'json' };
import { polygonContains, distanceToSegment, orientedBounds } from '../systems/worldGeometry.ts';
import type { WorldXZ } from '../geo/geoProjection.ts';

// Active adapters derive every coordinate from the approved layout. Subdividing
// samples and attaching existing roadside lots does not change the traced roads.
export { referenceWorldLayout } from './referenceWorldLayout.ts';
export const worldBounds = layout.worldBounds;
const round = (n:number) => Math.round(n*1e6)/1e6;
const segments = layout.roadEdges.flatMap(edge=>edge.samples.slice(1).map((b,i)=>({a:edge.samples[i],b,width:edge.width,edge})));
const candidates = segments.filter(s=>s.edge.kind==='street').flatMap((s,index)=>{
  const length=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);
  const count=Math.floor(length/27);
  return Array.from({length:count},(_,i)=>[-1,1].map(side=>({
    point:[s.a[0]+(s.b[0]-s.a[0])*(i+.5)/count,s.a[1]+(s.b[1]-s.a[1])*(i+.5)/count] as WorldXZ,
    nx:(s.b[1]-s.a[1])/length*side,nz:-(s.b[0]-s.a[0])/length*side,width:s.width,order:index*37+i*2+(side+1)/2,
  }))).flat();
});
const preferredPixels: Record<string,number[]> = {headquarters:[720,390],clinic:[875,392],nursing:[895,665],'home-care':[645,400],transport:[640,645],hospital:[918,286]};
type ExistingBuilding = {id:string;name:string;x:number;z:number;halfX:number;halfZ:number;height:number;color:string;description:string;rotation?:number;lotId?:string;shop?:boolean;residential?:boolean;prefab:string|null};
export type SecondaryBuilding = Omit<ExistingBuilding,'rotation'> & { rotation:number;originalPosition: WorldXZ; arrival: WorldXZ; tie: WorldXZ; roadNode: string };
const placed: SecondaryBuilding[] = [];
const reserved=layout.facilityAnchors.map(f=>f.campusReservation);
function fits(source:ExistingBuilding,x:number,z:number,rotation:number) {
  const box=orientedBounds(x,z,source.halfX+5,source.halfZ+8,rotation);
  const corners:WorldXZ[]=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b])=>[x+a*box.halfX,z+b*box.halfZ]);
  if(corners.some(p=>!polygonContains(...p,layout.coastline)||polygonContains(...p,layout.terrainRegions[1].polygon)))return false;
  if(layout.ruralPlots.some(plot=>polygonContains(x,z,plot.polygon)||corners.some(p=>polygonContains(...p,plot.polygon))))return false;
  if(reserved.some(r=>Math.abs(x-r.x)<box.halfX+r.halfX+13&&Math.abs(z-r.z)<box.halfZ+r.halfZ+13))return false;
  if(placed.some(b=>{const o=orientedBounds(b.x,b.z,b.halfX+5,b.halfZ+8,b.rotation);return Math.abs(x-b.x)<box.halfX+o.halfX+5&&Math.abs(z-b.z)<box.halfZ+o.halfZ+5;}))return false;
  const pool=layout.roundabouts[0];
  if(Math.hypot((x-pool.center[0])/pool.radii[0],(z-pool.center[1])/pool.radii[1])<1.5)return false;
  return segments.every(s=>distanceToSegment(x,z,s.a,s.b).distance>s.width/2+Math.hypot(source.halfX,source.halfZ)+7);
}
// Services first so their entrances stay useful; retain every existing ID.
const ordered:ExistingBuilding[]=[...catalog].sort((a,b)=>Number(!!a.shop||!!a.residential)-Number(!!b.shop||!!b.residential));
for(const source of ordered){
  const preferred=preferredPixels[source.id] ? referencePixelToWorld(preferredPixels[source.id]) : null;
  const options=candidates.map((candidate,index)=>{
    const offset=candidate.width/2+source.halfZ+17;
    const x=round(candidate.point[0]+candidate.nx*offset),z=round(candidate.point[1]+candidate.nz*offset);
    const rotation=Math.atan2(-candidate.nx,-candidate.nz);
    const score=preferred?Math.hypot(x-preferred[0],z-preferred[1]):(index*113+placed.length*97)%candidates.length;
    return {candidate,x,z,rotation,score};
  }).sort((a,b)=>a.score-b.score);
  const selected=options.find(c=>fits(source,c.x,c.z,c.rotation));
  if(!selected)throw new Error(`No safe roadside parcel for existing building ${source.id}`);
  const {x,z,rotation,candidate}=selected,front=source.halfZ+9;
  placed.push({...source,x,z,rotation,originalPosition:[source.x,source.z],
    arrival:[round(x+Math.sin(rotation)*front),round(z+Math.cos(rotation)*front)],
    tie:candidate.point.map(round) as WorldXZ,roadNode:`building-${source.id}-arrival`});
}
// Relocate only the headquarters after parcel allocation, keeping every other
// existing building in its approved roadside position and leaving the old lot open.
export const secondaryBuildings=placed.map(b=>b.id==='headquarters'?{
  ...b,x:layout.centralHeadquarters.center[0],z:layout.centralHeadquarters.center[1],rotation:layout.centralHeadquarters.rotation,
  arrival:layout.centralHeadquarters.arrival,tie:layout.centralHeadquarters.roadTie,
}:b).sort((a,b)=>catalog.findIndex(c=>c.id===a.id)-catalog.findIndex(c=>c.id===b.id));
export type ActiveRoad = {id:string;from:string;to:string;width:number;kind:'ring'|'radial'|'bridge'|'access'|'street';sourceEdgeId:string};
export const roadNodes: {id:string;point:WorldXZ}[]=[];
export const roads:ActiveRoad[]=[];
const coordinates=new Map<string,string>();
function node(point:WorldXZ,id:string){
  const rounded=point.map(round) as WorldXZ,key=rounded.join(',');
  const existing=coordinates.get(key);if(existing)return existing;
  coordinates.set(key,id);roadNodes.push({id,point:rounded});return id;
}
for(const n of layout.roadNodes)node(n.point,n.id);
for(const edge of layout.roadEdges){
  for(let i=1;i<edge.samples.length;i++){
    const from=node(edge.samples[i-1],i===1?edge.from:`${edge.id}:sample-${i-1}`);
    const to=node(edge.samples[i],i===edge.samples.length-1?edge.to:`${edge.id}:sample-${i}`);
    if(from!==to)roads.push({id:`${edge.id}:${i}`,from,to,width:edge.width,kind:edge.kind==='roundabout'?'ring':edge.kind,sourceEdgeId:edge.id});
  }
}
for(const site of secondaryBuildings){
  const nearest=roads.map((road,index)=>{
    const a=roadNodes.find(n=>n.id===road.from)!.point,b=roadNodes.find(n=>n.id===road.to)!.point;
    return {road,index,...distanceToSegment(site.tie[0],site.tie[1],a,b)};
  }).sort((a,b)=>a.distance-b.distance)[0];
  const tie=node(nearest.point,`parcel-${site.id}-tie`),arrival=node(site.arrival,site.roadNode);
  if(tie!==nearest.road.from&&tie!==nearest.road.to){
    const {road}=nearest;
    roads.splice(nearest.index,1,{...road,id:`${road.id}:a-${site.id}`,to:tie},{...road,id:`${road.id}:b-${site.id}`,from:tie});
  }
  if(tie!==arrival)roads.push({id:`parcel-${site.id}-access`,from:tie,to:arrival,width:12,kind:'access',sourceEdgeId:`parcel-${site.id}`});
}
export const parkedProps = (()=>{
  const h=secondaryBuildings.find(b=>b.id==='headquarters')!;
  const point=(x:number,z:number)=>({x:round(h.x+x*Math.cos(h.rotation)+z*Math.sin(h.rotation)),z:round(h.z+z*Math.cos(h.rotation)-x*Math.sin(h.rotation)),rotation:h.rotation});
  return [
    {id:'meal-van',asset:'blueTruck' as const,...point(-17,0),halfX:2.6,halfZ:2.6},
    {id:'parked-scooter',asset:'scooter' as const,...point(-17,-8),halfX:1,halfZ:1},
    {id:'roadside-cone',asset:'trafficCone' as const,...point(-17,-12),halfX:.4,halfZ:.4},
  ];
})();

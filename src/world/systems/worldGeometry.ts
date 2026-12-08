import type { WorldXZ } from '../geo/geoProjection.ts';
export function polygonContains(x: number, z: number, ring: readonly WorldXZ[]) {
  let inside = false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if ((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
}
export function distanceToSegment(x:number,z:number,a:readonly number[],b:readonly number[]) {
  const dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz;
  const t=length2?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/length2)):0;
  return {distance:Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz),point:[a[0]+t*dx,a[1]+t*dz] as WorldXZ,t};
}
export function orientedBounds(x:number,z:number,halfX:number,halfZ:number,rotation=0) {
  const c=Math.abs(Math.cos(rotation)),s=Math.abs(Math.sin(rotation));
  return {x,z,halfX:halfX*c+halfZ*s,halfZ:halfX*s+halfZ*c};
}
export type CollisionBox={x:number;z:number;halfX:number;halfZ:number;rotation?:number;localHalfX?:number;localHalfZ?:number};
export function circleIntersectsBox(x:number,z:number,radius:number,box:CollisionBox){
  const dx=x-box.x,dz=z-box.z;
  if(Math.abs(dx)>=box.halfX+radius||Math.abs(dz)>=box.halfZ+radius)return false;
  const angle=box.rotation??0,c=Math.cos(angle),s=Math.sin(angle),lx=dx*c-dz*s,lz=dx*s+dz*c;
  return Math.hypot(Math.max(0,Math.abs(lx)-(box.localHalfX??box.halfX)),Math.max(0,Math.abs(lz)-(box.localHalfZ??box.halfZ)))<radius;
}

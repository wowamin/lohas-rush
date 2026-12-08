import * as THREE from 'three';
import { roads, roadNodes } from '../../world/data/referenceWorld.ts';
import { createSurface } from '../rendering/materials.ts';

export function createReferenceRoadModel(){
  const root=new THREE.Group();root.name='reference-road-surfaces';
  const nodes=new Map(roadNodes.map(n=>[n.id,n.point]));
  const build=(margin:number,y:number)=>{
    const positions:number[]=[];
    const tri=(a:number[],b:number[],c:number[])=>positions.push(a[0],y,a[1],b[0],y,b[1],c[0],y,c[1]);
    const radiusByNode=new Map<string,number>();
    for(const road of roads){
      const a=nodes.get(road.from)!,b=nodes.get(road.to)!,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const radius=road.width/2+margin,nx=(b[1]-a[1])/length*radius,nz=-(b[0]-a[0])/length*radius;
      const p=[a[0]+nx,a[1]+nz],q=[a[0]-nx,a[1]-nz],r=[b[0]+nx,b[1]+nz],s=[b[0]-nx,b[1]-nz];
      tri(p,q,r);tri(r,q,s);
      for(const id of [road.from,road.to])radiusByNode.set(id,Math.max(radius,radiusByNode.get(id)??0));
    }
    // Rounded joins fill the SAME road graph's bends and intersections.
    for(const [id,radius]of radiusByNode){
      const p=nodes.get(id)!;
      for(let i=0;i<20;i++){
        const a=i*Math.PI*2/20,b=(i+1)*Math.PI*2/20;
        tri(p,[p[0]+Math.cos(b)*radius,p[1]+Math.sin(b)*radius],[p[0]+Math.cos(a)*radius,p[1]+Math.sin(a)*radius]);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return g;
  };
  const paving=new THREE.Mesh(build(3.5,.025),createSurface('tile',{simple:true,color:'#f0e5c7'}));paving.name='reference-road-paving';paving.receiveShadow=true;
  const asphalt=new THREE.Mesh(build(0,.09),createSurface('asphalt',{simple:true,color:'#929b94'}));asphalt.name='reference-road-asphalt';asphalt.receiveShadow=true;
  root.add(paving,asphalt);
  const dashes:{x:number;z:number;rotation:number;length:number}[]=[];
  for(const road of roads){
    if(road.kind==='access')continue;
    const a=nodes.get(road.from)!,b=nodes.get(road.to)!,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const count=Math.max(1,Math.floor(length/20));
    for(let i=0;i<count;i++){const t=(i+.5)/count;dashes.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,rotation:Math.atan2(b[0]-a[0],b[1]-a[1]),length:Math.min(8,length/count*.43)});}
  }
  const markings=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),createSurface('marking',{simple:true,color:'#fffbe6'}),dashes.length),dummy=new THREE.Object3D();
  dashes.forEach((d,i)=>{dummy.position.set(d.x,.105,d.z);dummy.rotation.y=d.rotation;dummy.scale.set(.5,.015,d.length);dummy.updateMatrix();markings.setMatrixAt(i,dummy.matrix);});
  markings.name='reference-road-markings';markings.computeBoundingSphere();root.add(markings);
  root.userData.roadSegments=roads.map(r=>({id:r.id,from:r.from,to:r.to,width:r.width,sourceEdgeId:r.sourceEdgeId}));
  root.userData.nodes=Object.fromEntries(roadNodes.map(n=>[n.id,n.point]));
  return root;
}

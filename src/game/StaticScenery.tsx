import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildings, streetFurniture } from '../data/city';
import { isWorldOverview } from '../world/debug/overviewMode';
import { ReferenceRoads } from './geography/ReferenceRoads';
import { createSurface, type Surface } from './rendering/materials';
import { Vegetation } from './rendering/Vegetation';
import { spatialBatches, STATIC_CELL_SIZE } from './rendering/spatialBatches';
import { useVisual } from '../stores/visual';
import { QUALITY } from './rendering/quality';

type Instance = { position: [number, number, number]; size: [number, number, number]; color: string; rotation?: number; owner?: string; detail?: boolean };
const boxes: Instance[] = [];
function box(position: Instance['position'], size: Instance['size'], color: string, rotation = 0, owner?: string, detail = false) {
  boxes.push({ position, size, color, rotation, owner, detail });
}
buildings.forEach(b => {
  if (b.location) return;
  const rotation = b.rotation ?? 0, sin = Math.sin(rotation), cos = Math.cos(rotation);
  let owner: string | undefined;
  const add = (position: Instance['position'], size: Instance['size'], color: string, detail = false) =>
    box([b.x + position[0] * cos + position[2] * sin, position[1], b.z + position[2] * cos - position[0] * sin], size, color, rotation, owner, detail);
  add([0, 0.16, 0], [b.halfX * 2 + 2, 0.3, b.halfZ * 2 + 2], '#e4dfcf');
  owner = b.shop ? b.id : undefined;
  if (b.id !== 'headquarters' && b.id !== 'clinic' && b.id !== 'yuguang-community-center') {
    const facade=new THREE.Color(b.color).lerp(new THREE.Color('#ecebe6'),b.shop?.55:.75).getStyle();
    add([0, b.height / 2 + 0.3, 0], [b.halfX * 2, b.height, b.halfZ * 2], facade);
    add([0, b.height + 0.45, 0], [b.halfX * 2 + 0.5, 0.35, b.halfZ * 2 + 0.5], '#fcf4e2');
    for (const x of [-0.55, 0, 0.55]) {
      for (let y = 3; y < b.height; y += 3) add([x * b.halfX, y, b.halfZ + 0.03], [Math.min(1.6, b.halfX * 0.45), 1.5, 0.08], '#75989a', true);
    }
  }
  if (b.shop) {
    add([0, 1.4, b.halfZ + 0.05], [1.4, 2.2, 0.1], '#78999b');
    add([0, 2.9, b.halfZ + 0.6], [b.halfX * 2 + 0.4, 0.3, 1.6], '#fff4dd');
    for (const stripe of [-1, 1]) add([stripe * 2.5, 2.9, b.halfZ + 0.6], [1.3, 0.34, 1.65], b.color, true);
  }
  owner = undefined;
});
streetFurniture.forEach((fixture)=>{
  const {x,z,rotation}=fixture;
  if(fixture.kind==='tree'){
    // Raised crowns clear the van; planted pits stay inside the curb strip.
    box([x,.12,z],[1.35,.12,1.35],'#aebf92',rotation);
  }else{
    const cos=Math.cos(rotation),sin=Math.sin(rotation);
    box([x,.19,z],[.38,.24,.38],'#65746f',rotation);
    box([x,3.07,z],[.16,5.9,.16],'#576d72',rotation);
    box([x+.65*cos,6.03,z-.65*sin],[1.45,.14,.18],'#576d72',rotation);
    box([x+1.25*cos,5.94,z-1.25*sin],[.65,.16,.43],'#fff1bc',rotation);
  }
});
const emptyShops: ReadonlySet<string> = new Set();
function classify(color: string): Surface {
  if(color==='#7f9292')return 'asphalt';
  if(color==='#e4dfcf')return 'tile';
  if(['#75989a','#78999b'].includes(color))return 'glass';
  if(['#b6cda4','#c8d4b7','#d5d9bd','#aebf92'].includes(color))return 'grass';
  if(['#65746f','#576d72'].includes(color))return 'metal';
  if(color==='#8ebcc8')return 'water';
  if(color==='#eee9ce')return 'marking';
  return 'plaster';
}
const surfaceBatches = new Map<Surface,Instance[]>();
for(const item of boxes){const surface=classify(item.color),batch=surfaceBatches.get(surface)??[];batch.push(item);surfaceBatches.set(surface,batch);}
const regions=Array.from(surfaceBatches,([surface,items])=>Array.from(spatialBatches(items),([cell,instances])=>({surface,cell,items:instances}))).flat();
function Instances({ items, surface, cell, geometry, material, simple, hiddenShops = emptyShops }: { items: Instance[]; surface: Surface; cell:string; geometry:THREE.BoxGeometry; material:THREE.MeshStandardMaterial; simple:boolean; hiddenShops?: ReadonlySet<string> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  // InstancedMesh supplies instanceColor automatically. BoxGeometry has no
  // per-vertex color attribute, so enabling vertexColors would multiply by zero.
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const object = new THREE.Object3D();
    const color = new THREE.Color();
    let index = 0;
    items.forEach(item => {
      if (simple && item.detail) return;
      if (item.owner && hiddenShops.has(item.owner)) return;
      object.position.set(...item.position); object.scale.set(...item.size); object.rotation.set(0, item.rotation ?? 0, 0); object.updateMatrix();
      mesh.current!.setMatrixAt(index, object.matrix);
      mesh.current!.setColorAt(index, color.set(['asphalt','tile','grass'].includes(surface)?'#ffffff':item.color));
      index++;
    });
    mesh.current.count = index;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
    mesh.current.computeBoundingBox();
  }, [items, hiddenShops, surface, simple]);
  return <instancedMesh name={`city-surface-${surface}-${cell}`} userData={{staticCell:cell,staticSurface:surface}} ref={mesh} args={[geometry, material, items.length]} castShadow={!['glass','grass','asphalt','marking','water','tile'].includes(surface)} receiveShadow />;
}

// Batch by PBR surface; object count does not multiply draw calls.
export const StaticScenery = memo(function StaticScenery({ hiddenShops }: { hiddenShops: ReadonlySet<string> }) {
  const quality=useVisual(s=>s.quality),simple=quality==='low';
  const host=useRef<THREE.Group>(null),timer=useRef(0);
  useFrame(({camera},delta)=>{
    timer.current+=delta;if(timer.current<.25||!host.current)return;timer.current=0;
    let rendered=0;
    for(const child of host.current.children){
      const mesh=child as THREE.InstancedMesh,sphere=mesh.boundingSphere;
      mesh.visible=!!mesh.count&&(isWorldOverview||!sphere||camera.position.distanceTo(sphere.center)<=QUALITY[quality].sceneryRange+sphere.radius);
      if(mesh.visible)rendered+=mesh.count;
    }
    host.current.userData.renderedInstances=rendered;
  });
  const geometry=useMemo(()=>new THREE.BoxGeometry(),[]);
  const materials=useMemo(()=>new Map(Array.from(surfaceBatches.keys(),surface=>[surface,createSurface(surface,{simple})])),[simple]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>()=>{for(const material of materials.values()){material.map?.dispose();material.normalMap?.dispose();material.roughnessMap?.dispose();material.dispose();}},[materials]);
  return <><group ref={host} name="static-city-batches" userData={{cellSize:STATIC_CELL_SIZE,sourceInstances:boxes.length}}>{regions.map(region=><Instances key={`${region.surface}-${region.cell}`} {...region} geometry={geometry} material={materials.get(region.surface)!} hiddenShops={hiddenShops} simple={simple} />)}</group><Vegetation />
    <ReferenceRoads />
  </>;
});

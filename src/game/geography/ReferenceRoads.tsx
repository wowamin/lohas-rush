import { useEffect,useRef } from 'react';
import * as THREE from 'three';
import { createReferenceRoadModel } from './roadModel.ts';
import { disposeModels } from '../assets/GameAssets.ts';
export function ReferenceRoads(){
  const host=useRef<THREE.Group>(null);
  useEffect(()=>{const group=host.current!,model=createReferenceRoadModel();group.add(model);return()=>{group.remove(model);model.traverse(child=>{if(child instanceof THREE.InstancedMesh)child.dispose();});disposeModels([model]);};},[]);
  return <group ref={host}/>;
}

import { useEffect,useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createTainanEnvironment } from './terrainModel.ts';
import { disposeModels } from '../assets/GameAssets.ts';
export function TainanEnvironment(){
  const host=useRef<THREE.Group>(null);
  useEffect(()=>{
    const container=host.current!,model=createTainanEnvironment();container.add(model);
    return()=>{container.remove(model);model.traverse(child=>{if(child instanceof THREE.InstancedMesh)child.dispose();});disposeModels([model]);};
  },[]);
  useFrame((_,dt)=>{const model=host.current?.children[0];if(model)model.userData.waterTime.value=(model.userData.waterTime.value+Math.min(dt,.1))%1000;});
  return <group ref={host}/>;
}

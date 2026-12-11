import { useEffect,useRef } from 'react';
import * as THREE from 'three';
import { disposeModels } from '../assets/GameAssets.ts';
import {createReferenceFountain,createHeadquartersForecourt} from './referenceFountainModel.ts';
export {createReferenceFountain,createHeadquartersForecourt} from './referenceFountainModel.ts';

export function ReferenceFountain(){const host=useRef<THREE.Group>(null);useEffect(()=>{const h=host.current!,models=[createHeadquartersForecourt(),createReferenceFountain()];h.add(...models);return()=>{h.remove(...models);models.forEach(m=>m.traverse(n=>{if(n instanceof THREE.InstancedMesh)n.dispose();}));disposeModels(models);};},[]);return <group ref={host}/>;}

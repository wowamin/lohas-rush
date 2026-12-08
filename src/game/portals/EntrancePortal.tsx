import {useEffect,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {createEntrancePortal,releaseEntrancePortal,updateEntrancePortal} from './portalModel';

export function EntrancePortal({id,position,rotation=0,onActivate}:{id:string;position:readonly [number,number];rotation?:number;onActivate:()=>void}){
  const host=useRef<Group>(null),model=useRef<Group>();
  useEffect(()=>{const h=host.current!,m=createEntrancePortal(id);model.current=m;h.add(m);return()=>{h.remove(m);releaseEntrancePortal(m);model.current=undefined;};},[id]);
  useFrame(({clock})=>{if(model.current)updateEntrancePortal(model.current,clock.elapsedTime);});
  return <group ref={host} position={[position[0],0,position[1]]} rotation={[0,rotation,0]} onPointerDown={event=>event.stopPropagation()} onClick={event=>{if(event.button===0){event.stopPropagation();onActivate();}}}/>;
}

import {useEffect,useRef} from 'react';
import type {Group} from 'three';
import {createEntrancePortal,releaseEntrancePortal} from './portalModel';

export function EntrancePortal({id,position,rotation=0,onActivate}:{id:string;position:readonly [number,number];rotation?:number;onActivate:()=>void}){
  const host=useRef<Group>(null);
  useEffect(()=>{const h=host.current!,portal=createEntrancePortal(id);h.add(portal);return()=>{h.remove(portal);releaseEntrancePortal(portal);};},[id]);
  return <group ref={host} position={[position[0],0,position[1]]} rotation={[0,rotation,0]} onPointerDown={event=>event.stopPropagation()} onClick={event=>{if(event.button===0){event.stopPropagation();onActivate();}}}/>;
}

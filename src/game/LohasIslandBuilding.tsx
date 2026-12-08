import { useEffect, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useStore } from 'zustand';
import * as THREE from 'three';
import { lohasIslandAsset, lohasIslandFacility, lohasIslandPlacement } from '../data/lohasIsland';
import { explorationStore } from '../stores/exploration';
import { explorationLocations } from '../data/explorationLocations';
import { useGame } from '../stores/game';
import { createLohasIslandModel, attachLohasIslandReplacement } from './buildings/lohasIslandModel';
import { disposeModels } from './assets/GameAssets';
import { createGltfLoader } from './assets/gltfLoader';
import { EntrancePortal } from './portals/EntrancePortal';
import { isWorldOverview } from '../world/debug/overviewMode';
import { entrancePortals } from '../data/entrancePortals';

function createSignage() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Unable to draw Lohas Island signage.');
  ctx.fillStyle = '#efebda'; ctx.fillRect(0, 0, 1024, 256);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 110px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#b09349'; ctx.fillText('漁光里活動中心', 512, 128, 960);
  ctx.fillStyle = '#f1d96c'; ctx.fillRect(0, 256, 256, 768);
  ctx.fillStyle = '#62b2c7'; ctx.beginPath(); ctx.moveTo(0, 832); ctx.quadraticCurveTo(128, 704, 256, 832); ctx.lineTo(256, 1024); ctx.lineTo(0, 1024); ctx.fill();
  ctx.font = '700 155px "Microsoft JhengHei", "Noto Sans TC", sans-serif'; ctx.fillStyle = '#176da2';
  [...'樂活島'].forEach((letter, index) => ctx.fillText(letter, 128, 400 + index * 200));
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.labels = ['漁光里活動中心', '樂活島']; return texture;
}

export function LohasIslandEntrance({ onExplore }: { onExplore: () => void }) {
  const x = useGame(s => s.x), z = useGame(s => s.z), speed = useGame(s => s.speed), paused = useGame(s => s.controlsPaused);
  const entry = useStore(explorationStore, s => s.entries[lohasIslandFacility.legacyExplorationId]);
  const point = explorationLocations.find(p => p.id === lohasIslandFacility.legacyExplorationId)!;
  const distance=Math.hypot(x-point.position[0],z-point.position[1]);
  const ready = speed === 0 && explorationStore.getState().interactionProblem(point.id) === null;
  const activate=()=>{if(!paused&&ready&&explorationStore.getState().beginInteraction(point.id))onExplore();};
  if(distance>60&&!isWorldOverview)return null;
  return <>
    <EntrancePortal id={lohasIslandFacility.facilityId} position={entrancePortals.find(p=>p.facilityId===lohasIslandFacility.facilityId)!.position} rotation={lohasIslandPlacement.rotation} onActivate={activate}/>
    {!paused&&!isWorldOverview&&distance<=point.interactionRadius&&<Html position={[point.position[0],4.9,point.position[1]]} center zIndexRange={[16, 12]}>
    <button className="interior-entrance entrance-portal-prompt" data-lohas-island-prompt disabled={!ready} type="button" onClick={() => {
      if (explorationStore.getState().beginInteraction(point.id)) onExplore();
    }}><strong>{entry?.completedAt != null ? '重讀樂活島日記' : '了解樂活島'}</strong><small>{ready ? '身心障礙日間作業設施' : '請先完全停穩再互動'}</small></button>
  </Html>}
  </>;
}

export function LohasIslandBuilding({ modelUrl = lohasIslandAsset.glbUrl }: { modelUrl?: string | null }) {
  const host = useRef<THREE.Group>(null);
  useEffect(() => {
    const container = host.current!, model = createLohasIslandModel(createSignage()); container.add(model);
    let disposed = false;
    if (modelUrl) createGltfLoader(import.meta.env.BASE_URL).loadAsync(modelUrl).then(gltf => {
      if (disposed) { disposeModels([gltf.scene]); return; }
      try { attachLohasIslandReplacement(model, gltf.scene); }
      catch { disposeModels([gltf.scene]); model.userData.modelSource = 'procedural-fallback'; }
    }).catch(() => { if (!disposed) model.userData.modelSource = 'procedural-fallback'; });
    return () => {
      disposed = true; container.remove(model);
      model.traverse(child => { if (child instanceof THREE.InstancedMesh) child.dispose(); }); disposeModels([model]);
    };
  }, [modelUrl]);
  return <group ref={host} name="lohas-island-building" position={[lohasIslandPlacement.x, 0, lohasIslandPlacement.z]} rotation={[0, lohasIslandPlacement.rotation, 0]} />;
}

import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import { Vector3 } from 'three';
import { candidateEnvelope, candidateEnvelopes, type CandidateFacility } from '../systems/facilityPreview.ts';

function BuildingEnvelopes({ rows, selected }: { rows: CandidateFacility[]; selected: CandidateFacility }) {
  const { scene, gl } = useThree();
  const center = selected.candidate!;
  const nearby = useMemo(() => rows.filter(row => row.candidate &&
    Math.hypot(row.candidate[0] - center[0], row.candidate[1] - center[1]) <= 120), [rows, center]);
  const envelopes = candidateEnvelopes(nearby);
  const selectedEnvelope = candidateEnvelope(selected);
  useEffect(() => {
    scene.updateMatrixWorld(true);
    const anchors: Record<string, number[]> = {};
    scene.traverse(object => { if (object.userData.candidatePreviewBuildingId) {
      const p = object.getWorldPosition(new Vector3()); anchors[object.userData.candidatePreviewBuildingId] = [p.x, p.z];
    } });
    gl.domElement.dataset.previewAnchors = JSON.stringify(anchors);
  }, [scene, gl, rows, selected]);
  return <>
    <gridHelper args={[240, 24, '#8b9b8e', '#d2dbd1']} position={[center[0], 0, center[1]]} />
    <axesHelper args={[12]} position={[center[0], 0.1, center[1]]} />
    {nearby.map(row => {
      if (!row.candidate || row.facilityId === selected.facilityId) return null;
      return <mesh key={row.facilityId} position={[row.candidate[0], 1, row.candidate[1]]}>
        <sphereGeometry args={[2, 12, 8]} />
        <meshBasicMaterial color="#17789a" />
      </mesh>;
    })}
    {envelopes.map(envelope => <mesh
      key={envelope.buildingId}
      userData={{ candidatePreviewBuildingId: envelope.buildingId }}
      position={[envelope.center[0], envelope.height / 2, envelope.center[1]]}
      rotation={[0, 0, 0]}
    >
      <boxGeometry args={[envelope.halfX * 2, envelope.height, envelope.halfZ * 2]} />
      <meshStandardMaterial color={envelope.buildingId === selectedEnvelope?.buildingId ? '#d99536' : '#3787a0'} transparent opacity={0.55} />
    </mesh>)}
    {!selectedEnvelope && <mesh position={[center[0], 2, center[1]]}>
      <sphereGeometry args={[2.8, 16, 10]} />
      <meshBasicMaterial color="#d99536" />
    </mesh>}
  </>;
}

export function GeographicBuildingPreview({ rows, selected }: { rows: CandidateFacility[]; selected: CandidateFacility }) {
  const center = selected.candidate;
  if (!center) return <p className="geo-preview-empty">此據點沒有本期可採用的候選座標。</p>;
  const envelope = candidateEnvelope(selected);
  return <section className="geo-model-preview" data-geographic-3d-preview data-preview-facility={selected.facilityId}>
    <h3>3D 空間包絡預覽</h3>
    <p>{envelope
      ? `${selected.name} · ${selected.buildingId}`
      : `${selected.name} · 尚無可對應的現有模型包絡，僅顯示候選中心。`}</p>
    {envelope && <p>XZ ${envelope.halfX * 2} × ${envelope.halfZ * 2} 遊戲單位 · 高 ${envelope.height} · 不是實測建築尺寸</p>}
    <Canvas camera={{ position: [center[0], 90, center[1] + 90], fov: 48, near: 0.1, far: 3000 }}>
      <color attach="background" args={['#edf1e8']} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[30, 80, 40]} intensity={1.8} />
      <BuildingEnvelopes rows={rows} selected={selected} />
      <OrbitControls target={[center[0], (envelope?.height ?? 4) / 2, center[1]]} minDistance={12} maxDistance={600} />
    </Canvas>
    <small>橘色：所選既有建築設定包絡（若有）；藍色：120 遊戲單位內其他候選包絡／位置。依 city.ts 的半尺寸與高度建立 AABB 代理，未量測網格頂點，也不載入或複製模型資產。</small>
  </section>;
}

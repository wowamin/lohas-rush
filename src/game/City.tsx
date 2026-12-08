import { Html } from '@react-three/drei';
import { useState } from 'react';
import { StreamedAssets } from './assets/StreamedAssets';
import { locations } from '../data/city';
import { useGame } from '../stores/game';
import { StaticScenery } from './StaticScenery';
import { NavigationRoute } from './NavigationRoute';
import {ReferenceFountain} from './geography/ReferenceFountain';
import { ChairpersonNPC } from './characters/ChairpersonNPC';
import { HeadquartersBuilding } from './HeadquartersBuilding';
import { ClinicBuilding } from './ClinicBuilding';
import { DaiheCenterBuilding } from './DaiheCenterBuilding';
import { AnnanCenterBuilding } from './AnnanCenterBuilding';
import { XinyingCenterBuilding } from './XinyingCenterBuilding';
import { QiguCenterBuilding } from './QiguCenterBuilding';
import { Lighting } from './rendering/Lighting';
import { CenterCampuses } from './CenterCampuses';
import { NearbyWorldLabels } from './NearbyWorldLabels';
import { CenterInteriorEntrances } from './CenterInteriorEntrances';
import { LohasIslandBuilding, LohasIslandEntrance } from './LohasIslandBuilding';
import { TainanEnvironment } from './geography/TainanEnvironment';
import { isWorldOverview } from '../world/debug/overviewMode';
export function City({ onExplore }: { onExplore: () => void }) {
  const [hiddenShops, setHiddenShops] = useState<ReadonlySet<string>>(new Set());
  const mission = useGame(s => s.missionIndex);
  const completed = useGame(s => s.completed);
  return <>
    <Lighting />
    <TainanEnvironment />
    <StaticScenery hiddenShops={hiddenShops} />
    <CenterCampuses />
    <HeadquartersBuilding />
    <ClinicBuilding />
    <LohasIslandBuilding />
    <LohasIslandEntrance onExplore={onExplore} />
    <DaiheCenterBuilding />
    <AnnanCenterBuilding />
    <XinyingCenterBuilding />
    <QiguCenterBuilding id="longshan" />
    <QiguCenterBuilding id="yihe" />
    <CenterInteriorEntrances />
    <ChairpersonNPC />
    <StreamedAssets onShopsChanged={setHiddenShops} />
    <NavigationRoute />
    <ReferenceFountain />
    {!isWorldOverview&&<NearbyWorldLabels />}
    {locations.map((l, i) => <group key={l.id} position={[l.arrival[0], 0.14, l.arrival[1]]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[l.radius - 0.25, l.radius, 40]} /><meshBasicMaterial color={i < mission || completed ? '#c1d8b0' : i === mission ? '#ffdb83' : '#c8dcdb'} /></mesh>
      {i === mission && !completed && <>
        <mesh position={[0, 2.5, 0]}><cylinderGeometry args={[0.7, 0.7, 5, 16, 1, true]} /><meshBasicMaterial color="#ffe4a3" transparent opacity={0.24} depthWrite={false} /></mesh>
        <mesh position={[0, 6, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.8, 1.4, 4]} /><meshStandardMaterial color="#ffd278" emissive="#b27c26" emissiveIntensity={0.3} /></mesh>
        {!isWorldOverview&&<Html position={[0, 8, 0]} center distanceFactor={35} zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}><div className="target-label">{i + 1} · 抵達區 · {l.shortName}</div></Html>}
      </>}
    </group>)}
  </>;
}

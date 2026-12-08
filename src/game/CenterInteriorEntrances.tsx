import { Html } from '@react-three/drei';
import { locations } from '../data/locations';
import { CENTER_INTERIORS, interiorHref, type CenterInterior } from '../features/dahe/centers';
import { useGame } from '../stores/game';
import { useVisual } from '../stores/visual';
import { EntrancePortal } from './portals/EntrancePortal';
import { entrancePortals } from '../data/entrancePortals';
import { isWorldOverview } from '../world/debug/overviewMode';

function Entrance({ center }: { center: CenterInterior }) {
  const location = locations.find(item => item.id === center.id)!;
  const nearby = useGame(state => Math.hypot(state.x - location.position[0], state.z - location.position[2]) <= 60);
  const inCity = useVisual(state => state.viewMode === 'game');
  const portal=entrancePortals.find(p=>p.facilityId===center.id)!;
  const position=portal.position;
  const href=interiorHref(center,import.meta.env.BASE_URL);
  const enter=()=>{useGame.getState().flushProgress();window.location.assign(href);};
  if ((!nearby&&!isWorldOverview)||!inCity) return null;
  return <>
    <EntrancePortal id={center.id} position={position} rotation={location.rotation} onActivate={()=>{if(!isWorldOverview)enter();}}/>
    {!isWorldOverview&&<Html position={[position[0],4.9,position[1]]} center zIndexRange={[14, 0]} style={{ pointerEvents: 'auto' }}>
      <a className="interior-entrance entrance-portal-prompt" href={href} aria-label={`進入${center.name}室內`} onPointerDown={event => event.stopPropagation()} onClick={() => useGame.getState().flushProgress()}>
        <strong>進入室內 <span aria-hidden="true">→</span></strong>
        <small>{center.name}・奶奶的室內散策</small>
      </a>
    </Html>}
  </>;
}

export function CenterInteriorEntrances() {
  return <>{CENTER_INTERIORS.map(center => <Entrance key={center.id} center={center} />)}</>;
}

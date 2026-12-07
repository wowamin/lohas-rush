import { useMemo, useState } from 'react';
import { locations } from '../data/locations';
import { buildings, fountain, streetFurniture } from '../data/city';
import { findRoadRoute, nearestRoadNode, nodeById, roads, CITY_LIMIT, cityBlocks, streetDistricts } from '../data/roadNetwork';
import { centerDistrictIds } from '../data/streetGrid';
import { useGame } from '../stores/game';
import { river } from '../data/landscape';
import {useStore} from 'zustand';
import {explorationStore} from '../stores/exploration';
import {explorationLocations} from '../data/explorationLocations';
import {explorationStatus} from '../exploration/types';
import { centerCampuses, campusPoint } from '../data/centerCampuses';
import { lohasIslandCampus, lohasIslandFacility, lohasIslandPlacement } from '../data/lohasIsland';
import { boundaryPath, boundarySource, coastGuide, worldMap, mapPercent, seaPolygon } from '../data/geography/tainanWorld';
import './route-map.css';

const islandPoint = explorationLocations.find(location => location.facilityId === lohasIslandFacility.facilityId)!;
const coastlinePath = coastGuide.map(([x, z], index) => `${index ? 'L' : 'M'}${x} ${z}`).join(' ');
const seaPoints = seaPolygon.map(point => point.join(',')).join(' ');
const mountainFaces = [
  { points: [[.65,.32],[.72,.13],[.78,.27],[.84,.06],[.91,.24],[.97,.1],[1,.35],[.91,.43],[.84,.37],[.77,.5],[.69,.45]], fill: 'var(--map-mountain)' },
  { points: [[.72,.13],[.78,.27],[.84,.06],[.83,.24],[.77,.35]], fill: 'var(--map-mountain-light)' },
  { points: [[.84,.06],[.91,.24],[.97,.1],[.94,.3],[.88,.36],[.83,.24]], fill: 'var(--map-mountain-mid)' },
  { points: [[.77,.5],[.84,.37],[.91,.43],[1,.35],[1,.72],[.9,.76],[.84,.65],[.78,.77],[.7,.64]], fill: 'var(--map-mountain-mid)' },
].map(face => ({
  ...face,
  points: face.points.map(([x, z]) => `${worldMap.minX + worldMap.size * x},${worldMap.minZ + worldMap.size * z}`).join(' '),
}));
const localBuildings = buildings.filter(building => !building.location && (building.shop || building.residential || building.service));
const mapTrees = streetFurniture.filter((fixture, index) => fixture.kind === 'tree' && index % 4 === 0);

export function RouteMap() {
  const [collapsed, setCollapsed] = useState(true);
  const [scope,setScope]=useState<'world'|'city'>('world');
  const [selectedMapLabel,setSelectedMapLabel]=useState<string|null>(null);
  const global=!collapsed&&scope==='world';
  const journalEntries=useStore(explorationStore,state=>state.entries);
  const outside=useGame(s=>s.transferPhase==='outside'),busX=useGame(s=>s.parkedBusX),busZ=useGame(s=>s.parkedBusZ);
  const x = useGame(s => s.x), z = useGame(s => s.z);
  const mission = useGame(s => s.missionIndex), completed = useGame(s => s.completed);
  const node = nearestRoadNode(x, z);
  const route = useMemo(() => findRoadRoute(node, locations[mission].roadNode).map(p => p.join(',')).join(' '), [node, mission]);
  const extent = global?worldMap.size/2:CITY_LIMIT+2;
  const localExtent = 34;
  const viewExtent = collapsed ? localExtent : extent;
  const mapScale = collapsed ? localExtent / extent : 1;
  const markerScale = extent / 162;
  const waveTile = worldMap.size * .055;
  const nearX=Math.abs(x)<=CITY_LIMIT&&Math.abs(z)<=CITY_LIMIT?0:x,nearZ=Math.abs(x)<=CITY_LIMIT&&Math.abs(z)<=CITY_LIMIT?0:z;
  const percent=(px:number,pz:number)=>global?mapPercent(px,pz):{left:`${(px-nearX+extent)/(extent*2)*100}%`,top:`${(pz-nearZ+extent)/(extent*2)*100}%`};
  const visibleCityBuildings=useMemo(()=>!collapsed&&!global
    ?localBuildings.filter(building=>Math.abs(building.x-nearX)<=extent&&Math.abs(building.z-nearZ)<=extent):[],
  [collapsed,global,nearX,nearZ,extent]);
  const visibleCityTrees=useMemo(()=>!collapsed&&!global
    ?mapTrees.filter(tree=>Math.abs(tree.x-nearX)<=extent&&Math.abs(tree.z-nearZ)<=extent):[],
  [collapsed,global,nearX,nearZ,extent]);
  return <section className={`route-map${collapsed ? ' is-collapsed' : ''}${global?' is-geographic':''}`} aria-label="虛構城市路線圖"
    data-route-map-scale={collapsed ? 'local' : global ? 'world' : 'city'}>
    {!collapsed && <div className="route-map-heading">
      <small>{global ? 'WORLD MAP' : 'CITY EXPLORATION'}</small>
      <strong>{global ? '台南地景・遊戲道路' : '市區園區・遊戲道路'}</strong>
    </div>}
    {!collapsed&&<button type="button" className="route-map-scope" onClick={()=>{setScope(value=>value==='world'?'city':'world');setSelectedMapLabel(null);}}>{global?'市區放大':'台南全域'}</button>}
    <button type="button" className="route-map-toggle" onClick={() => {setCollapsed(value => !value);setSelectedMapLabel(null);}} aria-expanded={!collapsed} aria-controls="route-map-content" aria-label={collapsed ? '展開完整 GPS 地圖' : '縮小 GPS 地圖'} title={collapsed ? '點擊小地圖放大' : '縮小地圖'}><span>{collapsed ? '展開' : '縮小'}</span></button>
    <div className="route-map-canvas">
    <svg id="route-map-content" data-map-renderer viewBox={`${collapsed ? x-localExtent:global?worldMap.minX:nearX-extent} ${collapsed ? z-localExtent:global?worldMap.minZ:nearZ-extent} ${viewExtent*2} ${viewExtent*2}`} role="img" aria-label={collapsed?'目前位置周邊放大導航地圖':'台南地景與遊戲道路；北方朝上，據點名稱可點擊查看'}>
    <defs>
      <clipPath id="route-map-land-clip"><path d={boundaryPath} fillRule="evenodd"/></clipPath>
      <clipPath id="route-map-water-clip"><polygon points={seaPoints}/></clipPath>
      <linearGradient id="route-map-land-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#dcedb6"/><stop offset=".58" stopColor="#c9e39c"/><stop offset="1" stopColor="#a9d37f"/>
      </linearGradient>
      <linearGradient id="route-map-water-gradient" x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#45a9c5"/><stop offset=".7" stopColor="#6bc6d7"/><stop offset="1" stopColor="#b5e3dc"/>
      </linearGradient>
      <pattern id="route-map-water-waves" width={waveTile} height={waveTile} patternUnits="userSpaceOnUse">
        <path d={`M0 ${waveTile * .35} q${waveTile * .25} ${-waveTile * .12} ${waveTile * .5} 0 t${waveTile * .5} 0`}
          fill="none" stroke="#d7f4e8" strokeWidth={worldMap.size * .00045} opacity=".68"/>
      </pattern>
      <filter id="route-map-marker-shadow" x="-60%" y="-60%" width="220%" height="220%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#284c35" floodOpacity=".35"/>
      </filter>
    </defs>
    <rect data-map-terrain x={worldMap.minX} y={worldMap.minZ} width={worldMap.size} height={worldMap.size} fill="#e9e9d8"/>
    {global && <>
      <polygon data-map-ocean points={seaPoints} fill="url(#route-map-water-gradient)"/>
      <rect data-map-water-texture x={worldMap.minX} y={worldMap.minZ} width={worldMap.size} height={worldMap.size}
        fill="url(#route-map-water-waves)" clipPath="url(#route-map-water-clip)"/>
    </>}
    <path data-map-geography d={boundaryPath} fill={global?'url(#route-map-land-gradient)':'#cfe0bd'}
      stroke="#8ca47b" strokeWidth=".7pt" vectorEffect="non-scaling-stroke" fillRule="evenodd"/>
    {global && <>
      <g data-map-mountains clipPath="url(#route-map-land-clip)">
        {mountainFaces.map((face, index) => <polygon key={index} points={face.points} fill={face.fill}
          stroke="#55864c" strokeOpacity=".48" strokeWidth=".5pt" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>)}
      </g>
      <path data-map-coastline d={coastlinePath} fill="none" stroke="#eedda8" strokeWidth={worldMap.size*.0042} strokeLinecap="round"/>
      <path d={coastlinePath} fill="none" stroke="#fff9e8" strokeWidth={worldMap.size*.0012} strokeLinecap="round" opacity=".92"/>
      <rect data-open-playable-area x={-CITY_LIMIT} y={-CITY_LIMIT} width={CITY_LIMIT*2} height={CITY_LIMIT*2}
        fill="#fff9e8" fillOpacity=".08" stroke="#fff9e8" strokeWidth="1.5pt" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/>
    </>}
    {!collapsed && streetDistricts.filter(d => centerDistrictIds.includes(d.id)).map(d => <rect key={d.id} x={d.xs[0]} y={d.zs[0]} width={d.xs[d.xs.length - 1] - d.xs[0]} height={d.zs[d.zs.length - 1] - d.zs[0]} fill="#e6edce" stroke="#a8bf8b" strokeWidth="2pt" vectorEffect="non-scaling-stroke" />)}
    {!collapsed && <rect data-map-river x={river.x - river.halfWidth} y={-CITY_LIMIT} width={river.halfWidth * 2} height={CITY_LIMIT * 2} fill="#8bc9d5" />}
    {!collapsed && cityBlocks.map(block => <rect key={block.id} data-map-city-block={block.id}
      x={block.center[0] - block.lotWidth / 2} y={block.center[1] - block.lotDepth / 2}
      width={block.lotWidth} height={block.lotDepth} rx="2" fill="#d5e2bc" stroke="#b1c48f" strokeWidth=".65" />)}
    {!collapsed && !global && <g data-map-city-buildings>
      {visibleCityBuildings.map(building =>
        <g key={building.id} transform={`translate(${building.x} ${building.z}) rotate(${(building.rotation??0)*180/Math.PI})`}>
          <rect x={-building.halfX} y={-building.halfZ} width={building.halfX*2} height={building.halfZ*2}
            rx="1.5" fill={building.color} stroke="#8f8c72" strokeWidth=".6"/>
          <path d={`M${-building.halfX} ${-building.halfZ} l${building.halfX} ${-Math.max(1.5,building.height/3)} l${building.halfX} 0 l-${building.halfX} ${Math.max(1.5,building.height/3)} Z`}
            fill="#fff5d8" opacity=".72"/>
        </g>)}
    </g>}
    {!collapsed && !global && <g data-map-city-trees>
      {visibleCityTrees.map((tree,index)=>
        <g key={`${tree.x}:${tree.z}:${index}`} transform={`translate(${tree.x} ${tree.z})`}>
          <ellipse cy="2" rx="3.3" ry="1.4" fill="#577c4b" opacity=".22"/>
          <path d="M-.45 2 L-.25-.2 H.25 L.45 2Z" fill="#8b704b"/>
          <path d="M0-6 L-4-.4 H4Z" fill="#579b4a" stroke="#f1efcf" strokeWidth=".45"/>
        </g>)}
    </g>}
    {[...centerCampuses,lohasIslandCampus].map(site=>{
      const island=site.id===lohasIslandCampus.id;
      const corners=[[-site.courtHalfWidth,-16],[site.courtHalfWidth,-16],[site.courtHalfWidth,70],[-site.courtHalfWidth,70]].map(([x,z])=>campusPoint(site,x,z).join(',')).join(' ');
      const [px,pz]=campusPoint(site,0,58);
      return <g key={site.id} data-map-campus={island?undefined:site.id} data-map-facility-campus={island?lohasIslandFacility.facilityId:undefined}>
        <polygon points={corners} fill={island?'#d8e8e2':'#e8dfc7'} stroke={island?'#62b2c7':'#a7b89a'} strokeWidth=".6pt" vectorEffect="non-scaling-stroke"/>
        {!global&&<text x={px} y={pz} textAnchor="middle" fontSize={7*markerScale*mapScale} fill="#47725b">P</text>}
      </g>;
    })}
    {!collapsed&&!global&&fountain&&<g data-map-fountain transform={`translate(${fountain.x} ${fountain.z})`}>
      <circle r={fountain.radius+3} fill="#f3e5b7" stroke="#fff9e8" strokeWidth="1.5"/>
      <circle r={fountain.radius} fill="#80cbd2" stroke="#3b9eb1" strokeWidth="1.4"/>
      <path d={`M0 0 Q-${fountain.radius*.45} -${fountain.radius*1.1} 0 -${fountain.radius*1.7} Q${fountain.radius*.45} -${fountain.radius*1.1} 0 0`}
        fill="none" stroke="#effaf0" strokeWidth="1.5"/>
    </g>}
    <g data-map-roads strokeLinecap="round" strokeLinejoin="round">
      {roads.map(road => {
        const a=nodeById.get(road.from)!.point,b=nodeById.get(road.to)!.point;
        return <line key={`casing-${road.from}-${road.to}`} data-map-road-casing={road.kind}
          x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
          stroke={collapsed?'#fff9e8':global?'#fff9e8':'#f8f3df'} strokeWidth={global?'2.6pt':collapsed?'7pt':'5.2pt'}
          vectorEffect="non-scaling-stroke"/>;
      })}
      {roads.map(road => {
        const a=nodeById.get(road.from)!.point,b=nodeById.get(road.to)!.point;
        return <line key={`${road.from}-${road.to}`} data-map-road={road.kind}
          x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
          stroke={collapsed?'#879d91':global?'#999f96':'#929c91'}
          strokeWidth={collapsed?'5pt':global?'1.45pt':'3.5pt'} vectorEffect="non-scaling-stroke"/>;
      })}
      {roads.filter(road=>road.kind!=='ring').map(road=>{
        const a=nodeById.get(road.from)!.point,b=nodeById.get(road.to)!.point;
        return <line key={`marking-${road.from}-${road.to}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
          stroke="#fffdf3" strokeWidth={global?'.35pt':'.75pt'} strokeDasharray={global?'2 3':'4 5'}
          opacity=".9" vectorEffect="non-scaling-stroke"/>;
      })}
    </g>
    {!completed && <polyline data-map-mission-route points={route} fill="none" stroke="#d5aa42"
      strokeWidth={global?'2.2pt':'3pt'} strokeDasharray={global?'3 3':'none'} strokeLinecap="round"
      vectorEffect="non-scaling-stroke" />}
    {!completed && <g data-map-mission-target transform={`translate(${locations[mission].arrival[0]} ${locations[mission].arrival[1]})`}
      filter="url(#route-map-marker-shadow)">
      <circle r={8*markerScale*mapScale} fill="#fff9e8" fillOpacity=".42" stroke="#d5aa42"
        strokeWidth={global?'1.4pt':'2pt'} strokeDasharray={global?'3 2':'none'} vectorEffect="non-scaling-stroke"/>
    </g>}
    <g className="map-exploration-markers">{explorationLocations.map(location=>{
      const status=explorationStatus(journalEntries[location.id]),[px,pz]=location.position;
      const symbol=status==='undiscovered'?'?':status==='completed'?'✓':'◇';
      if(location.id===islandPoint.id)return <g key={location.id} data-exploration-marker={location.id} data-exploration-status={status} data-map-facility={lohasIslandFacility.facilityId} role={global?'button':undefined} tabIndex={global?0:undefined} aria-pressed={global?selectedMapLabel===lohasIslandFacility.facilityId:undefined} aria-label={`${location.name}・${status==='completed'?'探索完成':status==='discovered'?'已發現':'未探索'}${global?'・點擊顯示據點名稱':''}`} onClick={global?()=>setSelectedMapLabel(current=>current===lohasIslandFacility.facilityId?null:lohasIslandFacility.facilityId):undefined} onKeyDown={global?event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelectedMapLabel(current=>current===lohasIslandFacility.facilityId?null:lohasIslandFacility.facilityId);}}:undefined} transform={`translate(${lohasIslandPlacement.x} ${lohasIslandPlacement.z})`} filter={global?'url(#route-map-marker-shadow)':undefined}>
        <title>{location.name}・身心障礙日間作業設施</title>
        <circle r={8*markerScale*mapScale} fill="transparent" />
        <circle className="map-island-dot" r={9*markerScale*mapScale}
          fill={status==='completed'?'#769d7a':'#62b2c7'} stroke="#347f95" strokeWidth={global?'2pt':'1pt'}
          vectorEffect="non-scaling-stroke"/>
        <text y={3*markerScale*mapScale} textAnchor="middle" fontSize={10*markerScale*mapScale}
          fontWeight="800" fill="#fff9e8">{status==='completed'?'✓':'+'}</text>
      </g>;
      return <g key={location.id} data-exploration-marker={location.id} data-exploration-status={status} aria-label={status==='undiscovered'?'未發現據點':`${location.name}・${status==='completed'?'探索完成':'已發現'}`}><title>{status==='undiscovered'?'未發現據點':`${location.name}・${status==='completed'?'已完成探索':'已發現'}`}</title><circle cx={px} cy={pz} r={7*markerScale*mapScale} fill={status==='completed'?'#d6e5ce':'#fffdf1'} stroke={status==='discovered'?'#b38237':'#52725f'} strokeWidth="1pt" vectorEffect="non-scaling-stroke"/><text x={px} y={pz+3*markerScale*mapScale} fontSize={10*markerScale*mapScale} fontWeight="700" fill="#315946" textAnchor="middle">{symbol}</text></g>;
    })}</g>
    {locations.map((location, i) => {
      const visited=i<mission||completed,active=i===mission&&!completed;
      const color = visited ? '#769d7a' : active ? '#d8b05e' : '#d4dbcd';
      return <g key={location.id} data-map-center={location.id} role={global?'button':undefined} tabIndex={global?0:undefined} aria-pressed={global?selectedMapLabel===location.id:undefined} aria-label={global?`${location.shortName}・點擊顯示據點名稱`:undefined} onClick={global?()=>setSelectedMapLabel(current=>current===location.id?null:location.id):undefined} onKeyDown={global?event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelectedMapLabel(current=>current===location.id?null:location.id);}}:undefined} filter={global?'url(#route-map-marker-shadow)':undefined}>
        <title>{location.shortName}・{visited?'已完成':active?'目前任務':'尚未探索'}</title>
        <circle className="map-center-dot" cx={location.position[0]} cy={location.position[2]}
          r={9*markerScale*mapScale} fill={color} stroke={active?'#a17a28':'#386d58'}
          strokeWidth={global?'2pt':'1pt'} vectorEffect="non-scaling-stroke"/>
        <text x={location.position[0]} y={location.position[2]+3*markerScale*mapScale}
          textAnchor="middle" fontSize={9*markerScale*mapScale} fontWeight="800"
          fill={active?'#69522e':'#284c44'}>{i+1}</text>
      </g>;
    })}
    {outside && <g className="parked-bus" transform={`translate(${busX} ${busZ}) scale(${markerScale * mapScale})`}><title>停駐巴士</title><rect x="-4" y="-6" width="8" height="12" rx="2" fill="#a68b55" stroke="white" strokeWidth="1.5" /></g>}
    <g className="map-vehicle" transform={`translate(${x} ${z})`}><title>{outside ? '目前輪椅位置' : '目前車輛位置'}</title>{collapsed && <circle r="5pt" fill="#e14343" stroke="white" strokeWidth="1pt" vectorEffect="non-scaling-stroke" />}</g>
  </svg>
    {global&&<><span className="map-geography-region map-ocean-region">臺灣海峽</span><span className="map-geography-region map-plain-region">西部平原</span><span className="map-geography-region map-mountain-region">山區示意</span></>}
    {global&&<span className="map-north-indicator" aria-label="北方"><b>▲</b><small>N</small></span>}
    {!collapsed && locations.filter(location=>!global||selectedMapLabel===location.id).map(location => <span
      key={location.id}
      className="map-center-label"
      data-map-label={location.id}
      style={percent(location.position[0],location.position[2])}
    >{location.shortName}</span>)}
    {!collapsed&&global&&selectedMapLabel===lohasIslandFacility.facilityId&&<span className="map-island-label" data-map-label={lohasIslandFacility.facilityId} style={percent(lohasIslandPlacement.x,lohasIslandPlacement.z)}>樂活島</span>}
    {!collapsed && <span className="map-current-location" data-map-current-location aria-label={outside ? '目前輪椅位置' : '目前車輛位置'} style={percent(x,z)}>
      <span className="map-current-dot" />
    </span>}
    </div>
    {!collapsed&&<div className="map-geography-note">
      {global&&<div className="map-geography-legend" aria-label="地圖圖例">
        <span><i className="map-key-water"/>海域</span><span><i className="map-key-land"/>平原</span>
        <span><i className="map-key-mountain"/>山區</span><span><i className="map-key-road"/>遊戲道路</span>
      </div>}
      <small>道路與據點依遊戲世界資料；海岸與山區為視覺示意，非實測地形。其他區域尚未開放。</small>
      <div className="map-geography-source"><a href={boundarySource.datasetUrl} target="_blank" rel="noreferrer">行政輪廓：國土測繪中心</a> · <a href={boundarySource.licenseUrl} target="_blank" rel="noreferrer">開放授權</a></div>
    </div>}</section>;
}

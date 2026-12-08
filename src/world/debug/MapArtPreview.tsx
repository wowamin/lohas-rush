import { useState, type KeyboardEvent } from 'react';
import { buildings, fountain, streetFurniture } from '../../data/city.ts';
import { locations } from '../../data/locations.ts';
import { findRoadRoute, nearestRoadNode, nodeById, roads, CITY_LIMIT, SPAWN } from '../../data/roadNetwork.ts';
import { centerCampuses, campusPoint } from '../../data/centerCampuses.ts';
import { lohasIslandFacility, lohasIslandPlacement, lohasIslandTrees } from '../../data/lohasIsland.ts';
import './map-art-preview.css';

const viewBox = { x: -1600, z: -1020, width: 3300, height: 2120 };
const coast = 'M-1190 -1000 C-1155 -820 -1250 -700 -1190 -520 C-1140 -340 -1260 -160 -1200 30 C-1140 230 -1250 380 -1195 580 C-1145 760 -1240 920 -1180 1100';
const land = `${coast} L1600 1100 L1600 -1000 Z`;
const sea = `${coast} L-1500 1100 L-1500 -1000 Z`;
const facilityIds = new Set([...locations.map(location => location.id), lohasIslandFacility.buildingId]);
const backgroundBuildings = buildings.filter(building => !facilityIds.has(building.id));
const centralTrees = streetFurniture.filter((fixture, index) =>
  fixture.kind === 'tree' && index % 3 === 0 && Math.abs(fixture.x) <= CITY_LIMIT && Math.abs(fixture.z) <= CITY_LIMIT,
);
const farms = [
  { x: -1050, z: -590, width: 130, height: 78, color: '#d8d78e' },
  { x: -865, z: -515, width: 120, height: 72, color: '#aeca73' },
  { x: -1030, z: 345, width: 142, height: 76, color: '#b8cc79' },
  { x: -845, z: 455, width: 132, height: 70, color: '#d2ca7d' },
];
const mountainFacets = [
  { points: '720,-310 870,-575 960,-470 1080,-720 1194,-520 1290,-650 1510,-350 1600,-270 1600,100 1410,150 1260,10 1110,180 950,20 800,100', color: 'var(--map-forest)' },
  { points: '870,-575 960,-470 1080,-720 1070,-520 970,-355 900,-390', color: 'var(--map-mountain-highlight)' },
  { points: '1080,-720 1194,-520 1290,-650 1250,-435 1155,-360 1070,-520', color: 'var(--map-mountain-mid)' },
  { points: '1290,-650 1510,-350 1410,-270 1320,-390 1250,-435', color: 'var(--map-mountain-shadow)' },
  { points: '800,100 950,20 1110,180 1260,10 1410,150 1600,100 1600,480 1380,540 1170,380 1010,470 870,320', color: 'var(--map-mountain-mid)' },
  { points: '1010,470 1170,380 1380,540 1240,565 1100,520', color: 'var(--map-mountain-highlight)' },
];
const trees = [...centralTrees, ...lohasIslandTrees];
const palette: Record<string, { roof: string; front: string; side: string; trim: string }> = {
  daihe: { roof: '#e9a47e', front: '#fff0d3', side: '#e8c39b', trim: '#9a6246' },
  annan: { roof: '#76bfd0', front: '#f5f0d7', side: '#c9e2d9', trim: '#397e7d' },
  longshan: { roof: '#bd9bc9', front: '#f3e7d0', side: '#dfc7cf', trim: '#765b79' },
  yihe: { roof: '#df9b82', front: '#fff0d6', side: '#e9c5a6', trim: '#8a5944' },
  xinying: { roof: '#a6bf78', front: '#fff0d2', side: '#d6dcae', trim: '#547346' },
  [lohasIslandFacility.facilityId]: { roof: '#5eafc5', front: '#fff1d2', side: '#c6e2d8', trim: '#347d91' },
};

function IsoBuilding({ id, x, z, height, order, name, branch = false, showName = false, onActivate }: {
  id: string; x: number; z: number; height: number; order?: number; name: string; branch?: boolean;
  showName?: boolean; onActivate: () => void;
}) {
  const colors = palette[id] ?? palette.daihe;
  const halfWidth = 48;
  const wallHeight = Math.min(96, 38 + height * 1.7);
  const roofTop = -wallHeight - 24;
  const plaqueY = roofTop - 63;
  const plaqueWidth = Math.max(145, name.length * 28 + 56);
  const activateFromKeyboard = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate();
    }
  };
  return <g transform={`translate(${x} ${z}) scale(1.18)`} data-facility-marker={id} data-building-id={id}
    data-world-x={x} data-world-z={z} data-mission-order={order ?? ''} data-marker-kind={branch ? 'branch' : 'main'}
    data-marker-name-visible={showName} role="button" tabIndex={0} aria-pressed={showName}
    aria-label={`${branch ? '支線據點' : `主線第${order}站`}：${name}，點擊${showName ? '隱藏' : '顯示'}名稱`}
    onClick={onActivate} onKeyDown={activateFromKeyboard} style={{ cursor: 'pointer' }}>
    <circle className="map-art-marker-hit-target" r="68" fill="transparent" stroke="transparent" />
    <ellipse cx="0" cy="3" rx="57" ry="17" fill="#476b42" opacity=".16" />
    <path d={`M-${halfWidth},${roofTop + 22} L0,${roofTop} L${halfWidth},${roofTop + 22} L0,${roofTop + 45} Z`} fill={colors.roof} stroke={colors.trim} strokeWidth="3" strokeLinejoin="round" />
    <path d={`M-${halfWidth},${roofTop + 22} L0,${roofTop + 45} L0,0 L-${halfWidth},-22 Z`} fill={colors.side} stroke={colors.trim} strokeWidth="2" strokeLinejoin="round" />
    <path d={`M0,${roofTop + 45} L${halfWidth},${roofTop + 22} L${halfWidth},-22 L0,0 Z`} fill={colors.front} stroke={colors.trim} strokeWidth="2" strokeLinejoin="round" />
    <path d={`M-${halfWidth - 4},${roofTop + 19} L0,${roofTop - 3} L${halfWidth - 4},${roofTop + 19}`} fill="none" stroke="#fff4dd" strokeWidth="4" strokeLinecap="round" opacity=".85" />
    {[-27, -8, 12, 31].map(windowX => <path key={windowX}
      d={`M${windowX},${roofTop + 55} l13,7 v17 l-13,-7 Z`}
      fill="#83bfd0" stroke="#fff6dc" strokeWidth="3" />)}
    {[-29, -7, 15].map(windowY => <path key={windowY}
      d={`M${windowY},-18 l13,7 v13 l-13,-7 Z`}
      fill="#81bcd0" stroke="#fff6dc" strokeWidth="3" />)}
    <path d="M-4,-23 Q0,-32 4,-23 V-2 H-4 Z" fill={colors.trim} opacity=".82" />
    {id === 'daihe' && <path d={`M-${halfWidth + 3},${roofTop + 26} Q0,${roofTop - 8} ${halfWidth + 3},${roofTop + 26}`}
      fill="none" stroke="#fff0d3" strokeWidth="5" />}
    {id === 'longshan' && <path d="M-13,-20 Q0,-38 13,-20" fill="none" stroke={colors.trim} strokeWidth="5" />}
    {id === 'yihe' && <path d={`M-30,${roofTop + 13} L0,${roofTop - 2} M-20,${roofTop + 23} L0,${roofTop + 13} M10,${roofTop + 13} L31,${roofTop + 23}`}
      fill="none" stroke="#fff0d3" strokeWidth="4" />}
    {id === 'annan' && <g fill="#e8f4e7" stroke={colors.trim} strokeWidth="2">
      <rect x="-16" y={roofTop + 4} width="12" height="7" rx="2" /><rect x="7" y={roofTop + 10} width="14" height="6" rx="2" />
    </g>}
    {id === 'xinying' && <path d={`M-36,${roofTop + 22} H36`} stroke="#fff4dd" strokeWidth="4" />}
    {showName ? <g transform={`translate(0 ${plaqueY})`} className="map-art-nameplate">
      <rect x={-plaqueWidth / 2} y="-27" width={plaqueWidth} height="48" rx="22"
        fill="#fff9e8" stroke={branch ? '#4b9db2' : order === 1 ? '#c29a35' : '#66925e'} strokeWidth="4" />
      <circle cx={-plaqueWidth / 2 + 23} cy="-3" r="22"
        fill={branch ? '#d9f0f3' : order === 1 ? '#f5df8e' : '#fff9e8'}
        stroke={branch ? '#3d8ea5' : order === 1 ? '#bd9230' : '#4d8053'} strokeWidth="5" />
      {order ? <text x={-plaqueWidth / 2 + 23} y="6" textAnchor="middle" className="map-art-order">{String(order)}</text>
        : <path d={`M${-plaqueWidth / 2 + 15},-3 h16 m-8,-8 v16`} stroke="#347f95" strokeWidth="4" strokeLinecap="round" />}
      <text x="15" y="6" textAnchor="middle" className="map-art-site-name">{name}</text>
    </g> : <g transform={`translate(0 ${roofTop - 34})`} className="map-art-marker-badge">
      <circle r="25" fill={branch ? '#d9f0f3' : order === 1 ? '#f5df8e' : '#fff9e8'}
        stroke={branch ? '#3d8ea5' : order === 1 ? '#bd9230' : '#4d8053'} strokeWidth="5" />
      {order ? <text y="9" textAnchor="middle" className="map-art-order">{String(order)}</text>
        : <path d="M-9,0 h18 M0,-9 v18" stroke="#347f95" strokeWidth="4" strokeLinecap="round" />}
    </g>}
    {branch && showName && <text x="0" y={plaqueY - 38} textAnchor="middle" className="map-art-branch-tag">支線</text>}
  </g>;
}

export default function MapArtPreview() {
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const islandBuilding = buildings.find(building => building.id === lohasIslandFacility.buildingId);
  const facilityBuildings = new Map(buildings.filter(building => facilityIds.has(building.id)).map(building => [building.id, building]));
  const currentMission = locations[0];
  const missionTarget = findRoadRoute(nearestRoadNode(SPAWN.x, SPAWN.z), currentMission.roadNode);
  const missionPoints = missionTarget.map(([x, z]) => `${x},${z}`).join(' ');
  const campusGrounds = centerCampuses.map(site => {
    const corners = [[-site.courtHalfWidth, -16], [site.courtHalfWidth, -16], [site.courtHalfWidth, 70], [-site.courtHalfWidth, 70]]
      .map(([x, z]) => campusPoint(site, x, z).join(',')).join(' ');
    return { id: site.id, corners };
  });

  return <main className="map-art-preview" data-map-art-preview>
    <header className="map-art-header">
      <div>
        <p className="map-art-eyebrow">LOHAS LOOP · PHASE 2 VISUAL PREVIEW</p>
        <h1>台南地景・遊戲道路</h1>
      </div>
      <span className="map-art-status">開發預覽 · 不影響正式遊戲</span>
    </header>
    <section className="map-art-stage" aria-label="2.5D 風格遊戲地圖預覽">
      <svg className="map-art-svg" data-map-art-svg viewBox={`${viewBox.x} ${viewBox.z} ${viewBox.width} ${viewBox.height}`}
        role="img" aria-label="依虛擬遊戲座標呈現的台南地景與遊戲道路概念圖">
        <defs>
          <linearGradient id="map-art-water" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--map-ocean-deep)" /><stop offset=".72" stopColor="var(--map-ocean)" /><stop offset="1" stopColor="var(--map-ocean-light)" />
          </linearGradient>
          <linearGradient id="map-art-land" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="var(--map-grass-light)" /><stop offset=".55" stopColor="var(--map-grass)" /><stop offset="1" stopColor="var(--map-grass-shadow)" />
          </linearGradient>
          <linearGradient id="map-art-playable" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#f3e9b9" stopOpacity=".22" /><stop offset="1" stopColor="#f9f1d2" stopOpacity=".06" />
          </linearGradient>
          <clipPath id="map-art-water-clip"><path d={sea} /></clipPath>
          <clipPath id="map-art-land-clip"><path d={land} /></clipPath>
          <filter id="map-art-shadow" x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#31583a" floodOpacity=".18" />
          </filter>
        </defs>
        <rect x={viewBox.x} y={viewBox.z} width={viewBox.width} height={viewBox.height} fill="#e9e9d8" />
        <path d={sea} fill="url(#map-art-water)" />
        <g clipPath="url(#map-art-water-clip)" fill="none" stroke="#d7f6ec" strokeLinecap="round" opacity=".68">
          {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M-1450 ${-840 + i * 192} q35,-18 70,0 t70,0 t70,0`} strokeWidth={i % 3 === 0 ? 8 : 5} />)}
          <path d="M-1420,-680 q36,-50 72,0 q-36,50 -72,0 M-1370,-610 q30,-38 60,0 q-30,38 -60,0" strokeWidth="5" />
        </g>
        <path d={land} fill="url(#map-art-land)" />
        <path d={coast} fill="none" stroke="var(--map-sand)" strokeWidth="42" strokeLinecap="round" />
        <path d={coast} fill="none" stroke="#fff8d9" strokeWidth="12" strokeLinecap="round" opacity=".95" />
        <g clipPath="url(#map-art-land-clip)">
          <g data-map-art-farms>
            {farms.map((field, i) => <g key={i} transform={`translate(${field.x} ${field.z}) rotate(-8)`}>
              <rect x={-field.width / 2} y={-field.height / 2} width={field.width} height={field.height} rx="10" fill={field.color} opacity=".82" />
              {[-3, 10, 23].map(offset => <path key={offset} d={`M${-field.width / 2 + 10},${offset} H${field.width / 2 - 10}`}
                stroke="#8aa858" strokeWidth="4" strokeLinecap="round" opacity=".52" />)}
            </g>)}
          </g>
          <g data-map-art-mountains>
            {mountainFacets.map((facet, i) => <polygon key={i} points={facet.points} fill={facet.color} stroke="#568b4c" strokeWidth="5" strokeLinejoin="round" />)}
            <path d="M900,-430 L1080,-720 L1070,-520 L970,-355 Z M1120,-520 L1290,-650 L1250,-435 L1155,-360 Z"
              fill="#d2e879" opacity=".6" />
            <text x="1280" y="250" className="map-art-region-label">山區</text>
            <text x="1280" y="292" className="map-art-region-note">示意 · 未開放</text>
          </g>
          <g data-map-art-trees>
            {trees.map((tree, i) => <g key={`${tree.x}:${tree.z}:${i}`} transform={`translate(${tree.x} ${tree.z}) scale(${Math.min(2.2, tree.scale ?? 1)})`}>
              <ellipse cx="0" cy="4" rx="10" ry="5" fill="#55784b" opacity=".2" />
              <path d="M-2,2 L-1,-9 H2 L3,2 Z" fill="#8b704b" />
              <circle cx="-3" cy="-11" r="7" fill={i % 2 ? 'var(--map-forest)' : 'var(--map-grass)'} />
              <circle cx="4" cy="-14" r="7" fill={i % 3 ? 'var(--map-grass)' : 'var(--map-forest)'} />
            </g>)}
          </g>
          <g data-open-playable-area fill="url(#map-art-playable)" stroke="#fff9e8" strokeWidth="4" strokeDasharray="32 24" opacity=".28">
            <rect x={-CITY_LIMIT} y={-CITY_LIMIT} width={CITY_LIMIT * 2} height={CITY_LIMIT * 2} />
          </g>
          <g data-map-art-campus-grounds>
            {campusGrounds.map(ground => <polygon key={ground.id} data-campus-ground={ground.id} points={ground.corners}
              fill="#d9e7a5" stroke="#a9c67c" strokeWidth="3" opacity=".58" />)}
          </g>
          <g data-map-art-background-buildings>
            {backgroundBuildings.map(building => <g key={building.id} data-background-building={building.id}
              transform={`translate(${building.x} ${building.z}) rotate(${(building.rotation ?? 0) * 180 / Math.PI})`}>
              <rect x={-building.halfX} y={-building.halfZ} width={building.halfX * 2} height={building.halfZ * 2}
                rx="3" fill={building.color} stroke="#869575" strokeWidth="2" opacity=".84" />
              <path d={`M${-building.halfX},${-building.halfZ} l${building.halfX},${-Math.max(3, building.height / 3)} l${building.halfX},0 l-${building.halfX},${Math.max(3, building.height / 3)} Z`}
                fill="#fff5db" opacity=".66" />
            </g>)}
          </g>
        </g>
        <g data-map-art-roads strokeLinecap="round" strokeLinejoin="round">
          <g data-road-casings>
            {roads.map((road, i) => {
              const a = nodeById.get(road.from)!.point, b = nodeById.get(road.to)!.point;
              return <line key={`${road.from}:${road.to}`} data-road-segment={i} data-road-kind={road.kind}
                data-x1={a[0]} data-z1={a[1]} data-x2={b[0]} data-z2={b[1]}
                x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--map-cream)" strokeWidth={road.width + 5} />;
            })}
          </g>
          <g data-road-surfaces>
            {roads.map(road => {
              const a = nodeById.get(road.from)!.point, b = nodeById.get(road.to)!.point;
              return <line key={`${road.from}:${road.to}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
                stroke="var(--map-road)" strokeWidth={road.width} />;
            })}
          </g>
          <g data-road-markings>
            {roads.filter(road => road.kind !== 'ring').map(road => {
              const a = nodeById.get(road.from)!.point, b = nodeById.get(road.to)!.point;
              return <line key={`${road.from}:${road.to}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
                stroke="var(--map-road-marking)" strokeWidth="2" strokeDasharray="18 20" opacity=".88" />;
            })}
          </g>
          {missionPoints && <polyline data-initial-mission-route points={missionPoints} fill="none"
            stroke="var(--map-mission)" strokeWidth="7" strokeDasharray="13 16" opacity=".92" />}
        </g>
        <g data-map-art-fountain transform={`translate(${fountain.x} ${fountain.z})`} filter="url(#map-art-shadow)">
          <ellipse rx="39" ry="22" fill="#e9d9a1" />
          <ellipse rx="31" ry="17" fill="#83cbd2" stroke="#fff9e8" strokeWidth="5" />
          <ellipse cy="2" rx="17" ry="9" fill="#4caac0" />
          <path d="M0,-4 Q-14,-34 0,-50 Q14,-34 0,-4 M0,-4 Q-22,-24 -20,-39 M0,-4 Q22,-24 20,-39"
            fill="none" stroke="#eaf9ef" strokeWidth="5" strokeLinecap="round" />
        </g>
        {locations.map((location, index) => {
          const building = facilityBuildings.get(location.id)!;
          return <g key={location.id} data-main-facility={location.id} data-mission-order={index + 1}>
            {index === 0 && <g data-mission-target="mission-1" transform={`translate(${location.arrival[0]} ${location.arrival[1]})`}>
                <circle r="23" fill="var(--map-cream)" fillOpacity=".42" stroke="var(--map-mission)" strokeWidth="7" strokeDasharray="10 8" />
                <circle r="7" fill="var(--map-mission)" />
            </g>}
            <g filter="url(#map-art-shadow)">
              <IsoBuilding id={location.id} x={building.x} z={building.z} height={building.height}
                order={index + 1} name={location.shortName} showName={selectedFacilityId === location.id}
                onActivate={() => setSelectedFacilityId(current => current === location.id ? null : location.id)} />
            </g>
          </g>;
        })}
        <g data-branch-facility={lohasIslandFacility.facilityId} data-mission-id={lohasIslandFacility.missionId}>
          <IsoBuilding id={lohasIslandFacility.facilityId} x={lohasIslandPlacement.x} z={lohasIslandPlacement.z}
            height={islandBuilding?.height ?? 12} name="樂活島" branch showName={selectedFacilityId === lohasIslandFacility.facilityId}
            onActivate={() => setSelectedFacilityId(current => current === lohasIslandFacility.facilityId ? null : lohasIslandFacility.facilityId)} />
        </g>
        <g data-player-marker data-player-x={SPAWN.x} data-player-z={SPAWN.z} transform={`translate(${SPAWN.x} ${SPAWN.z})`}
          filter="url(#map-art-shadow)">
          <path d="M0,22 C-5,13 -28,-7 -28,-20 A28,28 0 1 1 28,-20 C28,-7 5,13 0,22 Z"
            fill="var(--map-player)" stroke="var(--map-cream)" strokeWidth="7" />
          <circle cy="-20" r="8" fill="var(--map-cream)" />
        </g>
        <g data-map-north-arrow transform={`translate(${viewBox.x + 120} ${viewBox.z + 125})`}>
          <circle r="43" fill="#fff9e8" stroke="#d8e2c7" strokeWidth="4" />
          <path d="M0,-29 L13,11 L0,3 L-13,11 Z" fill="#234e35" />
          <text y="-52" textAnchor="middle" className="map-art-compass-label">N</text>
        </g>
      </svg>
      <div className="map-art-tools" aria-label="地圖檢視工具預覽">
        <span className="map-art-level">全域視覺稿</span>
        <button type="button" disabled title="正式互動待美術確認後整合">縮放與定位 · 待整合</button>
      </div>
      <aside className="map-art-legend" aria-label="地圖圖例">
        <h2>圖例</h2>
        <div><i className="legend-player" />你的位置 <small>出生點示意</small></div>
        <div><i className="legend-facility" />主線據點</div>
        <div><i className="legend-branch" />樂活島支線</div>
        <div><i className="legend-road" />遊戲道路</div>
        <div><i className="legend-land" />平原／城市</div>
        <div><i className="legend-mountain" />山區示意・未開放</div>
        <div><i className="legend-water" />西側海域</div>
      </aside>
      <div className="map-art-ocean-label">臺灣海峽</div>
      <p className="map-art-caveat">虛擬遊戲座標示意；西側海岸為裝飾圖層，陸地向北、東、南延伸。</p>
    </section>
    <footer className="map-art-footer">
      <span>SVG 2.5D 視覺預覽 · 點擊據點顯示名稱 · 道路與位置引用現有世界資料</span>
      <span>建築縮圖為 SVG placeholder，尚未渲染既有 3D 模型</span>
    </footer>
  </main>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { geographicToWorld, worldMapPoint, type WorldXZ } from '../geo/geoProjection.ts';
import { boundsOf, polygonPath, projectGeometry, type BoundaryCollection } from '../geo/worldBounds.ts';
import { compareFacilities, type ReviewDistrict } from '../systems/facilityPlacement.ts';
import { candidateCenterDistance, candidateEnvelope, candidateEnvelopes, candidatePlacements, previewOverlaps, tainanPreviewRows } from '../systems/facilityPreview.ts';
import { reviewBuildings, reviewCampuses, reviewCollisions, reviewEntrances, reviewTriggers } from '../data/buildings.ts';
import { roads, roadNodes, nodeById, SPAWN } from '../../data/roadNetwork.ts';
import { coastalAccess, islandSite, boundarySource, seaPolygon } from '../../data/geography/tainanWorld.ts';
import { GEOGRAPHY_REVIEW_DATE, geographyTransform } from '../data/worldConfig.ts';
import { MAX_FORWARD_SPEED } from '../../game/vehicle/drivingPhysics.ts';
import { GeographicBuildingPreview } from './GeographicBuildingPreview.tsx';
import { MapRenderer } from './MapRenderer.tsx';
import { centeredView, type MapView } from '../geo/mapViewport.ts';
import { useGame } from '../../stores/game.ts';
import './debug-map.css';
import districtUrl from '../geo/tainan-districts.geojson?url';
import territoryReference from '../data/territory-reference.json';
import territoryImageUrl from '../references/lohas-territory-20261102.jpg?url';

type View = MapView;
const frame = (points: WorldXZ[], padding = 160): View => {
  const b = boundsOf(points), size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + padding * 2;
  return { x: (b.minX + b.maxX - size) / 2, z: (b.minZ + b.maxZ - size) / 2, size };
};
const originalView = frame([...roadNodes.map(node => node.point), ...reviewBuildings.map(b => [b.x, b.z] as WorldXZ), [SPAWN.x, SPAWN.z]], 100);
const fmt = (p: readonly number[] | null) => p ? p.map(n => n.toFixed(2)).join(', ') : 'pending';
const sourceCoordinate = (r: ReturnType<typeof compareFacilities>[number]) => r.providedCoordinate ?? r.coordinate;
const sourceValue = (r: ReturnType<typeof compareFacilities>[number]) => { const c = sourceCoordinate(r); return c ? `${c.longitude}, ${c.latitude}` : 'pending'; };
const candidateArea = (r: ReturnType<typeof compareFacilities>[number]) => r.scope === 'outside-tainan' ? `台南市外：${r.expectedCity}／${r.expectedDistrict}` : r.candidateDistricts.join('、') || 'pending';
const defaults = { districts: true, buildings: true, collisions: false, triggers: false, roads: true, walkable: false, entrances: false, candidates: true, cameraHints: false, labels: true };
const names: Record<keyof typeof defaults, string> = { districts: '37區行政界', buildings: '建築包絡', collisions: '碰撞範圍', triggers: '任務／探索觸發', roads: '道路', walkable: '開放通行區', entrances: '入口與停車', candidates: '待確認候選', cameraHints: '視窗參數（非定位）', labels: '據點標籤' };

export default function DebugMap() {
  const [districts, setDistricts] = useState<ReviewDistrict[]>([]), [boundary, setBoundary] = useState('');
  const [view, setView] = useState<View>(originalView), [full, setFull] = useState<View>({ x: -2400, z: -5800, size: 9000 });
  const [error, setError] = useState(''), [layers, setLayers] = useState(defaults), [selected, setSelected] = useState('lohas-island');
  const [viewMode, setViewMode] = useState<'original' | 'geographic-preview'>('original');
  const [cursor, setCursor] = useState<WorldXZ | null>(null);
  const playerX=useGame(state=>state.x),playerZ=useGame(state=>state.z);
  const modeRef = useRef(viewMode);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([`${import.meta.env.BASE_URL}data/tainan/boundary.geojson`, districtUrl].map(async file => {
      const r = await fetch(file, { signal: controller.signal });
      if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
      const geo = await r.json() as BoundaryCollection;
      if (geo.type !== 'FeatureCollection' || geo.crs?.properties.name !== 'EPSG:3824') throw new Error(`${file}: expected EPSG:3824`);
      return geo;
    })).then(([county, towns]) => {
      if (towns.features.length !== 37) throw new Error('Expected 37 official districts');
      const polygons = county.features.flatMap(f => projectGeometry(f.geometry, 'EPSG:3824')), world = frame(polygons.flat(2));
      setBoundary(polygonPath(polygons)); setFull(world);
      if (modeRef.current === 'geographic-preview') setView(world);
      setDistricts(towns.features.map(f => { const polygons = projectGeometry(f.geometry, 'EPSG:3824'); return { name: f.properties.TOWNNAME, polygons, path: polygonPath(polygons) }; }));
    }).catch(e => { if (!controller.signal.aborted) setError(String(e)); });
    return () => controller.abort();
  }, []);
  const rows = useMemo(() => compareFacilities(districts), [districts]), detail = rows.find(r => r.facilityId === selected)!;
  const territoryEntries = territoryReference.entries.map(entry => ({ ...entry, facility: rows.find(row => row.facilityId === entry.facilityId), resolution: territoryReference.resolutions.find(resolution => resolution.facilityId === entry.facilityId) }));
  const territoryDetail = territoryEntries.find(entry => entry.facilityId === selected);
  const candidates = rows.filter(r => r.candidate), mapCandidates = tainanPreviewRows(rows), sourceRows = rows.filter(r => r.sourceSheetRow !== null).length;
  const envelopes = candidateEnvelopes(mapCandidates), overlaps = previewOverlaps(mapCandidates);
  const placements = candidatePlacements(mapCandidates);
  const changeMode = (mode: 'original' | 'geographic-preview') => {
    modeRef.current = mode; setViewMode(mode);
    setView(mode === 'geographic-preview' ? full : originalView);
  };
  const choose = (id: string, focus = false) => {
    setSelected(id);
    const r = rows.find(r => r.facilityId === id)!, p = viewMode === 'geographic-preview' && r.scope === 'outside-tainan' ? r.current : r.candidate ?? r.current;
    if (focus && p) setView({ x: p[0] - 110, z: p[1] - 110, size: 220 });
  };
  const focusPoint:WorldXZ=(viewMode==='geographic-preview'?detail.candidate:detail.current)??[playerX,playerZ];
  const zoom = (factor: number) => setView(v => centeredView(focusPoint,Math.max(60,Math.min(18000,v.size*factor))));
  const download = () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({ checkedAt: GEOGRAPHY_REVIEW_DATE, phase: 'D-1-preview', humanApproved: false, territoryReference, geographicPreview: { facilityCount: mapCandidates.length, candidateEnvelopes: envelopes, candidatePlacements: placements, overlaps }, rows }, null, 2)], { type: 'application/json' }));
    a.href = url; a.download = 'facility-comparison.json'; a.click(); URL.revokeObjectURL(url);
  };
  const sw = view.size / 900, dot = view.size / 180;
  return <main className="geo-debug" data-debug-map data-view-mode={viewMode} data-district-count={districts.length} data-candidate-count={candidates.length} data-map-candidate-count={viewMode === 'geographic-preview' && layers.candidates ? mapCandidates.length : 0} data-source-row-count={sourceRows}>
    <header><h1>建築定位預覽 · Phase D-1</h1><p>僅供開發 · {GEOGRAPHY_REVIEW_DATE} · 候選及建築包絡仍為 pending。正式場景、建築、道路與碰撞均未搬移。</p><a href="./">返回遊戲</a></header>
    <p data-coordinate-summary>已匯入{sourceRows}筆表列座標；{candidates.length}筆候選（{candidates.filter(r => r.scope === 'tainan').length}筆台南、{candidates.filter(r => r.scope === 'outside-tainan').length}筆市外）。基金會溪南辦公室已確認在海佃路四段17號，永春街舊地址僅留來源；辦公室座標仍pending。永春居家長照的金華路座標繼續排除。</p>
    <div className="geo-toolbar" aria-label="預覽模式與地圖工具">
      <button type="button" aria-pressed={viewMode === 'original'} onClick={() => changeMode('original')}>Original · 原有城市配置</button>
      <button type="button" aria-pressed={viewMode === 'geographic-preview'} onClick={() => changeMode('geographic-preview')}>Geographic Preview · 候選地理配置</button>
      <button onClick={() => setView(full)}>台南全域</button><button onClick={() => setView(originalView)}>原遊戲路網</button>
      <button onClick={()=>setView(centeredView(focusPoint,1600))}>區域縮放</button><button onClick={()=>setView(centeredView(focusPoint,220))}>街區縮放</button><button onClick={()=>setView(centeredView([playerX,playerZ],view.size))}>回到玩家位置</button>
      <button aria-label="放大" onClick={() => zoom(.5)}>＋</button><button aria-label="縮小" onClick={() => zoom(2)}>－</button><button disabled={!districts.length} onClick={download}>匯出定位比對 JSON</button>
      <label>選擇據點 <select value={selected} onChange={e => choose(e.target.value, true)}>{rows.map(r => <option key={r.facilityId} value={r.facilityId}>{r.name}</option>)}</select></label>
    </div>
    <p className="geo-mode-note" role="status">{viewMode === 'geographic-preview'
      ? 'Geographic Preview：全域、區域、街區共用同一份候選配置，只改視窗。灰線取自現有3D道路，尚未接到候選據點；紅點為現有玩家座標。入口、停車、碰撞及任務圈依既有局部偏移預覽，全部仍待確認。海岸範圍資料待補。'
      : 'Original：顯示既有遊戲城市與虛構道路；候選座標不會套用到正式模型、場景或存檔。'}</p>
    <fieldset><legend>圖層</legend>{(Object.keys(defaults) as (keyof typeof defaults)[]).map(key => <label key={key}><input type="checkbox" checked={layers[key]} onChange={e => setLayers({ ...layers, [key]: e.target.checked })}/>{names[key]}</label>)}</fieldset>
    {error && <p role="alert">地理資料載入失敗：{error}</p>}
    <div className="geo-workspace"><section className="geo-map" aria-label="可拖曳縮放的俯視地圖"><div className="geo-north">↑ 北 N<br/><small>西 ←　→ 東<br/>↓ 南</small></div>
      <MapRenderer view={view} onViewChange={setView} onCursor={setCursor}>
        <defs><clipPath id="geographic-preview-boundary"><path d={boundary} fillRule="evenodd"/></clipPath><linearGradient id="preview-terrain" gradientUnits="userSpaceOnUse" x1="600" y1="0" x2="4000" y2="0"><stop stopColor="#dce7d3"/><stop offset=".5" stopColor="#b0c5a2"/><stop offset="1" stopColor="#718a73"/></linearGradient></defs>
        <rect x={-20000} y={-20000} width={40000} height={40000} fill="#e9e8e0"/>
        {boundary && viewMode === 'original' && <polygon points={seaPolygon.map(p => p.join(',')).join(' ')} fill="#a8cfda" data-review-ocean />}
        <path d={boundary} fill={viewMode === 'geographic-preview' ? 'url(#preview-terrain)' : '#dce7d3'} fillRule="evenodd" stroke="#354f45" strokeWidth={sw * 2} data-review-boundary/>
        {viewMode === 'geographic-preview' && <g data-review-geo-regions><text x={view.x + view.size * .03} y={view.z + view.size * .08} fontSize={view.size / 60} fill="#37718a">西側海域方向 · 海岸資料待補</text><text x={view.x + view.size * .64} y={view.z + view.size * .92} fontSize={view.size / 65} fill="#536b4c">平原 → 東側山區（漸變示意）</text></g>}
        {layers.districts && districts.map(d => <path key={d.name} d={d.path} fill="none" fillRule="evenodd" stroke="#7b9876" strokeWidth={sw} data-review-district={d.name}><title>{d.name}</title></path>)}
        {viewMode === 'original' && layers.walkable && <g fill="#66b89c" opacity={.22} data-review-walkable><rect x={-720} y={-720} width={1440} height={1440}/><rect x={islandSite.x - 42} y={islandSite.z - 18} width={84} height={104}/><polyline points={coastalAccess.map(p => p.join(',')).join(' ')} fill="none" stroke="#66b89c" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round"/></g>}
        {layers.roads && <g data-review-roads data-road-source="scene-roadNetwork">{roads.map((r, i) => { const a = nodeById.get(r.from)!.point, b = nodeById.get(r.to)!.point; return <line key={i} data-scene-road={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#afb7b2" strokeWidth={r.width}><title>現有3D路段：{r.from} → {r.to}；未完成候選接駁</title></line>; })}</g>}
        {viewMode === 'original' && layers.buildings && <g data-review-buildings>{reviewBuildings.map(b => <rect key={b.id} x={b.x - b.halfX} y={b.z - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2} fill="#a69b86" stroke="#655d4c" strokeWidth={sw * .4}><title>{b.name} · buildingId={b.id} · 現況包絡</title></rect>)}</g>}
        {viewMode === 'geographic-preview' && layers.buildings && <g data-review-candidate-envelopes>{envelopes.map(b => <rect key={b.buildingId} x={b.center[0] - b.halfX} y={b.center[1] - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2} fill="#d99536" fillOpacity=".38" stroke="#9e6124" strokeWidth={sw * .7}><title>{b.name} · buildingId={b.buildingId} · 既有模型AABB包絡，非實測尺寸</title></rect>)}</g>}
        {viewMode === 'geographic-preview' && <g data-preview-attachments>{placements.map(p => <g key={p.buildingId} data-preview-building={p.buildingId}>
          {layers.collisions && <rect data-preview-collider x={p.collider.x-p.collider.halfX} y={p.collider.z-p.collider.halfZ} width={p.collider.halfX*2} height={p.collider.halfZ*2} fill="none" stroke="#d23d43" strokeWidth={sw}/>}
          {layers.triggers && p.triggers.map(t => <circle key={t.id} data-preview-trigger={t.id} cx={t.position[0]} cy={t.position[1]} r={t.radius} fill="none" stroke="#a15cc0" strokeWidth={sw}/>)}
          {layers.entrances && <g data-preview-access><rect x={p.campusReservation.x-p.campusReservation.halfX} y={p.campusReservation.z-p.campusReservation.halfZ} width={p.campusReservation.halfX*2} height={p.campusReservation.halfZ*2} fill="none" stroke="#b58b45" strokeDasharray={`${sw*3} ${sw*2}`} strokeWidth={sw}/>{p.entrance && <circle cx={p.entrance[0]} cy={p.entrance[1]} r={sw*3} fill="#255f42"/>}{p.parking.map(([x,z],i)=><circle key={i} cx={x} cy={z} r={sw*2} fill="#d18d18"/>)}</g>}
        </g>)}</g>}
        {viewMode === 'original' && layers.collisions && <g data-review-collisions fill="none" stroke="#d23d43" strokeWidth={sw * .6}>{reviewCollisions.map((b, i) => <rect key={i} x={b.x - b.halfX} y={b.z - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2}><title>{b.kind}</title></rect>)}</g>}
        {viewMode === 'original' && layers.triggers && <g data-review-triggers fill="none" strokeWidth={sw * .7}>{reviewTriggers.map(t => <circle key={t.id} cx={t.position[0]} cy={t.position[1]} r={t.radius} stroke={t.kind === 'discovery' ? '#a15cc0' : '#dc8e2f'}><title>{t.id} · r={t.radius}</title></circle>)}</g>}
        {viewMode === 'original' && layers.entrances && <g fill="#125ca5" data-review-entrances>{reviewEntrances.map(e => <circle key={e.id} cx={e.position[0]} cy={e.position[1]} r={2}><title>{e.id} 室內入口</title></circle>)}{reviewCampuses.flatMap(c => c.parking.map(([x, z], i) => <rect key={`${c.id}-${i}`} x={x - 2.5} y={z - 5} width={5} height={10}><title>{c.id} 車格{i + 1}</title></rect>))}</g>}
        {viewMode === 'original' && <g data-review-current>{rows.filter(r => r.current && r.legacyId).map(r => { const [x, z] = worldMapPoint(r.current!); return <g key={r.facilityId} onClick={() => choose(r.facilityId, true)}><circle cx={x} cy={z} r={dot} fill="#b25930" stroke="#fff" strokeWidth={sw}/><title>{r.name} · {r.facilityId} · 現況{fmt(r.current)}</title>{layers.labels && <text x={x + dot * 1.5} y={z} fontSize={view.size / 95} fill="#6d361c">{r.facilityId}</text>}</g>; })}</g>}
        {viewMode === 'geographic-preview' && layers.candidates && <g data-review-candidates>{mapCandidates.map(r => { const [x, z] = r.candidate!, b = candidateEnvelope(r), color = '#14779b'; return <g key={r.facilityId} data-candidate-facility={r.facilityId} onClick={() => choose(r.facilityId, true)}>
          {b && <rect x={x - b.halfX} y={z - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2} fill="none" stroke={color} strokeWidth={sw}/>}<circle cx={x} cy={z} r={dot * 1.3} fill="none" pointerEvents="all" stroke={color} strokeWidth={sw * 2}/>{layers.labels && (r.missionOrder || r.facilityId === 'lohas-island' || selected === r.facilityId) && <text x={x + dot * 2} y={z} fontSize={view.size / 100} fill={color}>{r.name} · pending</text>}<title>{r.name} · {r.facilityId} · 表列候選{fmt(r.candidate)} · {candidateArea(r)}；尚未定位完成</title></g>; })}</g>}
        {layers.cameraHints && <g data-review-camera-hints stroke="#ac55ad" strokeWidth={sw * 2}>{rows.filter(r => r.mapViewHint).map(r => { const h = r.mapViewHint!, [x, z] = geographicToWorld([h.longitude, h.latitude]); return <g key={r.facilityId}><path d={`M${x - dot},${z - dot}l${dot * 2},${dot * 2}m${-dot * 2},0l${dot * 2},${-dot * 2}`}/><title>{r.name} 官網地圖視窗中心，非機構座標，不能用於定位</title></g>; })}</g>}
        <circle cx={SPAWN.x} cy={SPAWN.z} r={dot} fill="#365ec5"><title>出生／重置點</title></circle>
        <circle data-preview-player cx={playerX} cy={playerZ} r={dot} fill="#c34848"><title>現有玩家位置；正式場景尚未搬移</title></circle>
      </MapRenderer><p className="geo-coordinates">X東＋／Z南＋ · 游標XZ {fmt(cursor)} · {Math.round(view.size / geographyTransform.scale).toLocaleString()}公尺視窗</p>
    </section><aside className="geo-detail" aria-label="據點查核內容"><h2>{detail.name}</h2>
      {viewMode === 'geographic-preview' && <GeographicBuildingPreview rows={mapCandidates} selected={detail} />}
      <dl>{Object.entries({ facilityId: detail.facilityId, buildingId: detail.buildingId, 查核地址: detail.address ?? 'pending', 電話: detail.phone ?? '未提供', 傳真: detail.fax ?? '未提供', 表列地址: detail.providedAddress ?? '未提供', 地址行政區: detail.expectedDistrict ?? 'pending', '現況XZ／實際行政區': `${fmt(detail.current)}／${detail.currentDistricts.join('、') || 'pending'}`, '表列原始lon,lat': sourceValue(detail), '候選XZ／行政區': `${fmt(detail.candidate)}／${candidateArea(detail)}`, 座標狀態: detail.coordinateStatus, 紀錄用途: detail.recordStatus ?? 'review', 行政區比對: detail.districtMatch === true ? '符合（僅驗證行政區）' : detail.scope === 'outside-tainan' ? '台南市外，不套用台南區界' : 'pending', 來源列號: detail.sourceSheetRow ?? '未提供', 場景狀態: 'pending · 尚未核准搬移', 原assetId: detail.assetId ?? '既有程式模型或尚未建模；未新增assetId' }).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p>{detail.note}</p><p>{detail.coordinateReviewNote}</p><button onClick={() => choose(detail.facilityId, true)}>檢視此據點</button>{detail.sourceUrl && <p><a href={detail.sourceUrl} target="_blank" rel="noreferrer">{detail.addressStatus.startsWith('official') ? '官網地址來源' : '表列地址來源'}</a></p>}{sourceCoordinate(detail) && <p><a href={sourceCoordinate(detail)!.sourceUrl} target="_blank" rel="noreferrer">原始座標來源</a></p>}
      {territoryDetail && <p className="geo-territory-note" data-territory-detail>實際版圖：{territoryDetail.label} · 圖示{territoryDetail.district}。{territoryDetail.note}</p>}
      <p>棕色實點：現行位置。藍色空心：表列候選；紫色空心：台南市外候選。紫色叉號：官網嵌圖視窗參數，不能當作機構位置。候選不代表已核准搬移。</p><p>紅框為現有碰撞AABB；建築為遊戲包絡。綠色通行區須扣除碰撞，並保留車輛半徑2.45的淨空。道路為遊戲道路。</p>
    </aside></div>
    {viewMode === 'geographic-preview' && <section className="geo-analysis" data-preview-analysis>
      <h2>Phase D-1 空間與比例檢查</h2>
      <p>台南候選 {mapCandidates.length} 筆；有現有模型尺寸可供包絡預覽 {envelopes.length} 個唯一 buildingId；已知 AABB 衝突 {overlaps.length} 組。行政區套疊通過不等於海岸線／入口確認。</p>
      {overlaps.length > 0 && <ul>{overlaps.map(({ a, b }) => <li key={`${a.buildingId}-${b.buildingId}`}>AABB 重疊：{a.name}（{a.buildingId}）／{b.name}（{b.buildingId}）</li>)}</ul>}
      <p>新營日照與住宿式機構維持共用 buildingId=xinying。診所／慈祥、康健／康泰、美麗園／裕康美是近距候選；若模型包絡資料不完整，不據此判定重疊或共棟，須人工核對入口與建物資料。</p>
      <p>比例：{geographyTransform.scale} 世界單位／投影公尺（1世界單位約 {(1 / geographyTransform.scale).toFixed(2)} 公尺）；現行遊戲速度上限為 {(MAX_FORWARD_SPEED * 3.6).toFixed(0)} km/h。候選間是地理直線距離，並非道路里程或導航時間。</p>
      <ul>{['clinic:cixiang','kangjian:kangtai','meiliyuan:yukangmei'].map(pair => { const [a,b] = pair.split(':').map(id => rows.find(r => r.facilityId === id)!); const distance = candidateCenterDistance(a,b); return <li key={pair}>{a.name}／{b.name}：{distance === null ? 'pending' : `${(distance / geographyTransform.scale).toFixed(0)} 公尺地理直線距離；碰撞狀態待實際模型確認`}</li>; })}</ul>
      <p>正式道路、導航、碰撞、停車、入口與任務仍在原虛構城市座標。本預覽將六站既有入口、停車、碰撞框及任務圈的局部偏移套到候選建築中心，僅供檢視；道路接駁尚未完成。人工確認後才更新正式路網、碰撞、入口／停車／掉頭、導航、主線／探索及小地圖。</p>
    </section>}
    <details className="geo-territory" data-territory-reference>
      <summary>實際版圖對照 · 使用者提供 · 圖檔 {territoryReference.imageDateFromFileName}</summary>
      <p>已依「{territoryReference.evidence}」收錄這張實際分布圖。下表依連線終點目視判讀行政區；精確位置沿用經緯度來源，再與原圖核對。</p>
      <p data-territory-issues>永夏居家：已確認採新營區新北街204號1樓，原圖南區點位保留供對照。溪北辦公室：圖示柳營，地址與座標待補。圖上「樂活基金會」的辦公室身分待確認；已確認的溪南辦公室地址為安南區海佃路四段17號。</p>
      <div className="geo-territory-layout">
        <figure><a href={territoryImageUrl} target="_blank" rel="noreferrer"><img src={territoryImageUrl} width="4500" height="4500" loading="lazy" alt="使用者提供的樂活集團實際版圖，含新營、七股、佳里、安南、安平、南區、仁德與歸仁據點及溪北辦公室" /></a><figcaption>{territoryReference.originalFileName} · <a href={territoryImageUrl} target="_blank" rel="noreferrer">開啟原圖放大核對</a></figcaption></figure>
        <div className="geo-territory-table"><table><thead><tr><th>圖示據點／行政區</th><th>現有資料對照</th></tr></thead><tbody>{territoryEntries.map(entry => <tr key={entry.id} data-territory-entry={entry.id}><td>{entry.label}<small>圖示：{entry.district}</small>{entry.facilityId && <button type="button" onClick={() => choose(entry.facilityId!, true)}>檢視{entry.label}</button>}</td><td>{entry.resolution ? `已確認：${entry.resolution.address}` : entry.facility ? entry.facility.expectedDistrict === entry.district ? '行政區相符' : `位置差異：現有資料為${entry.facility.expectedDistrict}` : '待補對應資料'}<small>{entry.note}</small></td></tr>)}</tbody></table></div>
      </div>
      <p>原圖確認服務分布；圓點距離、建物大小、入口及停車仍需由座標和建築資料核對。圖檔日期來自檔名。</p>
    </details>
    <section className="geo-table"><h2>全部據點定位比對表（{rows.length}）</h2><p>保留官網與表列地址差異；地址不符的表列座標不產生候選。新營兩機構共用xinying，相鄰門牌維持獨立。點選列可查看來源。</p><table><thead><tr>{['機構／facilityId','查核地址／表列地址','buildingId','現況XZ／實際行政區','表列原始lon,lat','可檢視候選XZ／範圍','座標／場景狀態'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.facilityId} data-facility-row={r.facilityId} className={selected === r.facilityId ? 'selected' : ''} onClick={() => choose(r.facilityId, true)}><td>{r.name}<small>{r.facilityId}</small></td><td>{r.address ?? 'pending'}<small>表列：{r.providedAddress ?? '未提供'} · {r.addressComparison}</small></td><td>{r.buildingId}</td><td>{fmt(r.current)}<small>{r.currentDistricts.join('、') || 'pending'}</small></td><td>{sourceValue(r)}</td><td>{fmt(r.candidate)}<small>{candidateArea(r)}</small></td><td>{r.coordinateStatus}<small>場景：pending</small></td></tr>)}</tbody></table></section>
    <footer><p>外輪廓：{boundarySource.version}；區界：TOWN_MOI_1120317（37區、原始頂點）；版本不同須分層查核。查核日{GEOGRAPHY_REVIEW_DATE}。行政界不是海岸線，周邊陸海及港區水道仍待資料。</p><a href="https://data.gov.tw/dataset/7441">國土測繪中心區界</a> · <a href="https://data.gov.tw/dataset/7442">外輪廓</a> · <a href="https://data.gov.tw/license">政府資料開放授權條款第1版</a></footer>
  </main>;
}

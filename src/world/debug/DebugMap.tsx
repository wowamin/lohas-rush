import { useEffect, useMemo, useRef, useState } from 'react';
import { geographicToWorld, worldMapPoint, type WorldXZ } from '../geo/geoProjection.ts';
import { boundsOf, polygonPath, projectGeometry, type BoundaryCollection } from '../geo/worldBounds.ts';
import { compareFacilities, type ReviewDistrict } from '../systems/facilityPlacement.ts';
import { reviewBuildings, reviewCampuses, reviewCollisions, reviewEntrances, reviewTriggers } from '../data/buildings.ts';
import { roads, nodeById, SPAWN } from '../../data/roadNetwork.ts';
import { coastalAccess, islandSite, boundarySource } from '../../data/geography/tainanWorld.ts';
import { GEOGRAPHY_REVIEW_DATE, geographyTransform } from '../data/worldConfig.ts';
import './debug-map.css';
import districtUrl from '../geo/tainan-districts.geojson?url';

type View = { x: number; z: number; size: number };
const frame = (points: WorldXZ[], padding = 160): View => {
  const b = boundsOf(points), size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + padding * 2;
  return { x: (b.minX + b.maxX - size) / 2, z: (b.minZ + b.maxZ - size) / 2, size };
};
const fmt = (p: readonly number[] | null) => p ? p.map(n => n.toFixed(2)).join(', ') : 'pending';
const sourceCoordinate = (r: ReturnType<typeof compareFacilities>[number]) => r.providedCoordinate ?? r.coordinate;
const sourceValue = (r: ReturnType<typeof compareFacilities>[number]) => { const c = sourceCoordinate(r); return c ? `${c.longitude}, ${c.latitude}` : 'pending'; };
const candidateArea = (r: ReturnType<typeof compareFacilities>[number]) => r.scope === 'outside-tainan' ? `台南市外：${r.expectedCity}／${r.expectedDistrict}` : r.candidateDistricts.join('、') || 'pending';
const defaults = { districts: true, buildings: true, collisions: false, triggers: false, roads: true, walkable: false, entrances: false, candidates: true, cameraHints: false, labels: true };
const names: Record<keyof typeof defaults, string> = { districts: '37區行政界', buildings: '現有建築包絡', collisions: '碰撞範圍', triggers: '任務／探索觸發', roads: '現有道路', walkable: '開放通行區', entrances: '入口與停車', candidates: '待確認候選', cameraHints: '視窗參數（非定位）', labels: '現況 ID' };

export default function DebugMap() {
  const [districts, setDistricts] = useState<ReviewDistrict[]>([]), [boundary, setBoundary] = useState('');
  const [view, setView] = useState<View>({ x: -2400, z: -5800, size: 9000 }), [full, setFull] = useState(view);
  const [error, setError] = useState(''), [layers, setLayers] = useState(defaults), [selected, setSelected] = useState('lohas-island');
  const [cursor, setCursor] = useState<WorldXZ | null>(null);
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ x: number; y: number; view: View } | null>(null);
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
      setBoundary(polygonPath(polygons)); setFull(world); setView(world);
      setDistricts(towns.features.map(f => { const polygons = projectGeometry(f.geometry, 'EPSG:3824'); return { name: f.properties.TOWNNAME, polygons, path: polygonPath(polygons) }; }));
    }).catch(e => { if (!controller.signal.aborted) setError(String(e)); });
    return () => controller.abort();
  }, []);
  const rows = useMemo(() => compareFacilities(districts), [districts]), detail = rows.find(r => r.facilityId === selected)!;
  const candidates = rows.filter(r => r.candidate), sourceRows = rows.filter(r => r.sourceSheetRow !== null).length;
  const choose = (id: string, focus = false) => {
    setSelected(id);
    const r = rows.find(r => r.facilityId === id)!, p = r.candidate ?? r.current;
    if (focus && p) setView({ x: p[0] - 110, z: p[1] - 110, size: 220 });
  };
  const zoom = (factor: number) => setView(v => { const size = Math.max(60, Math.min(18000, v.size * factor)); return { x: v.x + (v.size - size) / 2, z: v.z + (v.size - size) / 2, size }; });
  const download = () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({ checkedAt: GEOGRAPHY_REVIEW_DATE, phase: 'C', humanApproved: false, rows }, null, 2)], { type: 'application/json' }));
    a.href = url; a.download = 'facility-comparison.json'; a.click(); URL.revokeObjectURL(url);
  };
  const sw = view.size / 900, dot = view.size / 180;
  return <main className="geo-debug" data-debug-map data-district-count={districts.length} data-candidate-count={candidates.length} data-source-row-count={sourceRows}>
    <header><h1>地理定位檢視 · Phase C</h1><p>僅供開發 · {GEOGRAPHY_REVIEW_DATE} · 全部據點 pending，等待人工確認。正式場景尚未搬移。</p><a href="./">返回遊戲</a></header>
    <p data-coordinate-summary>已匯入{sourceRows}筆表列座標；{candidates.length}筆候選（{candidates.filter(r => r.scope === 'tainan').length}筆台南、{candidates.filter(r => r.scope === 'outside-tainan').length}筆市外）。基金會溪南辦公室已確認在海佃路四段17號，永春街舊地址僅留來源；辦公室座標仍pending。永春居家長照的金華路座標繼續排除。</p>
    <div className="geo-toolbar" aria-label="地圖工具">
      <button onClick={() => setView(full)}>台南全域</button><button onClick={() => setView(frame([[-720, -720], [720, 720], [islandSite.x, islandSite.z]], 120))}>現行遊戲範圍</button>
      <button onClick={() => setView(frame(candidates.map(r => r.candidate!), 180))}>全部候選含市外</button>
      <button aria-label="放大" onClick={() => zoom(.5)}>＋</button><button aria-label="縮小" onClick={() => zoom(2)}>－</button><button disabled={!districts.length} onClick={download}>匯出定位比對 JSON</button>
      <label>選擇據點 <select value={selected} onChange={e => choose(e.target.value, true)}>{rows.map(r => <option key={r.facilityId} value={r.facilityId}>{r.name}</option>)}</select></label>
    </div>
    <fieldset><legend>圖層</legend>{(Object.keys(defaults) as (keyof typeof defaults)[]).map(key => <label key={key}><input type="checkbox" checked={layers[key]} onChange={e => setLayers({ ...layers, [key]: e.target.checked })}/>{names[key]}</label>)}</fieldset>
    {error && <p role="alert">地理資料載入失敗：{error}</p>}
    <div className="geo-workspace"><section className="geo-map" aria-label="可拖曳縮放的俯視地圖"><div className="geo-north">↑ 北 N<br/><small>西 ←　→ 東<br/>↓ 南</small></div>
      <svg ref={svg} viewBox={`${view.x} ${view.z} ${view.size} ${view.size}`} role="img" aria-label="台南行政區與現行遊戲座標比對圖" preserveAspectRatio="xMidYMid meet"
        onWheel={e => { if (!e.ctrlKey) zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2); }}
        onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, view }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        onPointerMove={e => { const matrix = svg.current?.getScreenCTM(); if (!matrix) return; const inv = matrix.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(inv); setCursor([p.x, p.y]); const d = drag.current; if (d) setView({ ...d.view, x: d.view.x - (e.clientX - d.x) * inv.a, z: d.view.z - (e.clientY - d.y) * inv.d }); }}>
        <rect x={-20000} y={-20000} width={40000} height={40000} fill="#e9e8e0"/>
        <path d={boundary} fill="#dce7d3" fillRule="evenodd" stroke="#354f45" strokeWidth={sw * 2} data-review-boundary/>
        {layers.districts && districts.map(d => <path key={d.name} d={d.path} fill="none" fillRule="evenodd" stroke="#7b9876" strokeWidth={sw} data-review-district={d.name}><title>{d.name}</title></path>)}
        {layers.walkable && <g fill="#66b89c" opacity={.22} data-review-walkable><rect x={-720} y={-720} width={1440} height={1440}/><rect x={islandSite.x - 42} y={islandSite.z - 18} width={84} height={104}/><polyline points={coastalAccess.map(p => p.join(',')).join(' ')} fill="none" stroke="#66b89c" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round"/></g>}
        {layers.roads && <g data-review-roads>{roads.map((r, i) => { const a = nodeById.get(r.from)!.point, b = nodeById.get(r.to)!.point; return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#afb7b2" strokeWidth={r.width}><title>{r.from} → {r.to}</title></line>; })}</g>}
        {layers.buildings && <g data-review-buildings>{reviewBuildings.map(b => <rect key={b.id} x={b.x - b.halfX} y={b.z - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2} fill="#a69b86" stroke="#655d4c" strokeWidth={sw * .4}><title>{b.name} · buildingId={b.id} · 現況包絡</title></rect>)}</g>}
        {layers.collisions && <g data-review-collisions fill="none" stroke="#d23d43" strokeWidth={sw * .6}>{reviewCollisions.map((b, i) => <rect key={i} x={b.x - b.halfX} y={b.z - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2}><title>{b.kind}</title></rect>)}</g>}
        {layers.triggers && <g data-review-triggers fill="none" strokeWidth={sw * .7}>{reviewTriggers.map(t => <circle key={t.id} cx={t.position[0]} cy={t.position[1]} r={t.radius} stroke={t.kind === 'discovery' ? '#a15cc0' : '#dc8e2f'}><title>{t.id} · r={t.radius}</title></circle>)}</g>}
        {layers.entrances && <g fill="#125ca5" data-review-entrances>{reviewEntrances.map(e => <circle key={e.id} cx={e.position[0]} cy={e.position[1]} r={2}><title>{e.id} 室內入口</title></circle>)}{reviewCampuses.flatMap(c => c.parking.map(([x, z], i) => <rect key={`${c.id}-${i}`} x={x - 2.5} y={z - 5} width={5} height={10}><title>{c.id} 車格{i + 1}</title></rect>))}</g>}
        <g data-review-current>{rows.filter(r => r.current && r.legacyId).map(r => { const [x, z] = worldMapPoint(r.current!); return <g key={r.facilityId} onClick={() => choose(r.facilityId)}><circle cx={x} cy={z} r={dot} fill="#b25930" stroke="#fff" strokeWidth={sw}/><title>{r.name} · {r.facilityId} · 現況{fmt(r.current)}</title>{layers.labels && <text x={x + dot * 1.5} y={z} fontSize={view.size / 95} fill="#6d361c">{r.facilityId}</text>}</g>; })}</g>
        {layers.candidates && <g data-review-candidates>{candidates.map(r => { const [x, z] = r.candidate!, b = reviewBuildings.find(b => b.id === r.buildingId), color = r.scope === 'outside-tainan' ? '#7d638a' : '#14779b'; return <g key={r.facilityId} data-candidate-facility={r.facilityId} onClick={() => choose(r.facilityId)}>
          {r.current && <line x1={r.current[0]} y1={r.current[1]} x2={x} y2={z} stroke="#3381a5" strokeWidth={sw} strokeDasharray={`${sw * 4} ${sw * 4}`}/>}
          {b && <rect x={x - b.halfX} y={z - b.halfZ} width={b.halfX * 2} height={b.halfZ * 2} fill="none" stroke={color} strokeWidth={sw}/>}<circle cx={x} cy={z} r={dot * 1.3} fill="none" stroke={color} strokeWidth={sw * 2}/>{layers.labels && (r.missionOrder || r.facilityId === 'lohas-island' || selected === r.facilityId) && <text x={x + dot * 2} y={z} fontSize={view.size / 100} fill={color}>{r.name} · pending</text>}<title>{r.name} · {r.facilityId} · 表列候選{fmt(r.candidate)} · {candidateArea(r)}；尚未定位完成</title></g>; })}</g>}
        {layers.cameraHints && <g data-review-camera-hints stroke="#ac55ad" strokeWidth={sw * 2}>{rows.filter(r => r.mapViewHint).map(r => { const h = r.mapViewHint!, [x, z] = geographicToWorld([h.longitude, h.latitude]); return <g key={r.facilityId}><path d={`M${x - dot},${z - dot}l${dot * 2},${dot * 2}m${-dot * 2},0l${dot * 2},${-dot * 2}`}/><title>{r.name} 官網地圖視窗中心，非機構座標，不能用於定位</title></g>; })}</g>}
        <circle cx={SPAWN.x} cy={SPAWN.z} r={dot} fill="#365ec5"><title>出生／重置點</title></circle>
      </svg><p className="geo-coordinates">X東＋／Z南＋ · 游標XZ {fmt(cursor)} · {Math.round(view.size / geographyTransform.scale).toLocaleString()}公尺視窗</p>
    </section><aside className="geo-detail" aria-label="據點查核內容"><h2>{detail.name}</h2>
      <dl>{Object.entries({ facilityId: detail.facilityId, buildingId: detail.buildingId, 查核地址: detail.address ?? 'pending', 電話: detail.phone ?? '未提供', 傳真: detail.fax ?? '未提供', 表列地址: detail.providedAddress ?? '未提供', 地址行政區: detail.expectedDistrict ?? 'pending', '現況XZ／實際行政區': `${fmt(detail.current)}／${detail.currentDistricts.join('、') || 'pending'}`, '表列原始lon,lat': sourceValue(detail), '候選XZ／行政區': `${fmt(detail.candidate)}／${candidateArea(detail)}`, 座標狀態: detail.coordinateStatus, 紀錄用途: detail.recordStatus ?? 'review', 行政區比對: detail.districtMatch === true ? '符合（僅驗證行政區）' : detail.scope === 'outside-tainan' ? '台南市外，不套用台南區界' : 'pending', 來源列號: detail.sourceSheetRow ?? '未提供', 場景狀態: 'pending · 尚未核准搬移', 原assetId: detail.assetId ?? '既有程式模型或尚未建模；未新增assetId' }).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p>{detail.note}</p><p>{detail.coordinateReviewNote}</p><button onClick={() => choose(detail.facilityId, true)}>檢視此據點</button>{detail.sourceUrl && <p><a href={detail.sourceUrl} target="_blank" rel="noreferrer">{detail.addressStatus.startsWith('official') ? '官網地址來源' : '表列地址來源'}</a></p>}{sourceCoordinate(detail) && <p><a href={sourceCoordinate(detail)!.sourceUrl} target="_blank" rel="noreferrer">原始座標來源</a></p>}
      <p>棕色實點：現行位置。藍色空心：表列候選；紫色空心：台南市外候選。紫色叉號：官網嵌圖視窗參數，不能當作機構位置。候選不代表已核准搬移。</p><p>紅框為現有碰撞AABB；建築為遊戲包絡。綠色通行區須扣除碰撞，並保留車輛半徑2.45的淨空。道路為遊戲道路。</p>
    </aside></div>
    <section className="geo-table"><h2>全部據點定位比對表（{rows.length}）</h2><p>保留官網與表列地址差異；地址不符的表列座標不產生候選。新營兩機構共用xinying，相鄰門牌維持獨立。點選列可查看來源。</p><table><thead><tr>{['機構／facilityId','查核地址／表列地址','buildingId','現況XZ／實際行政區','表列原始lon,lat','可檢視候選XZ／範圍','座標／場景狀態'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.facilityId} data-facility-row={r.facilityId} className={selected === r.facilityId ? 'selected' : ''} onClick={() => choose(r.facilityId)}><td>{r.name}<small>{r.facilityId}</small></td><td>{r.address ?? 'pending'}<small>表列：{r.providedAddress ?? '未提供'} · {r.addressComparison}</small></td><td>{r.buildingId}</td><td>{fmt(r.current)}<small>{r.currentDistricts.join('、') || 'pending'}</small></td><td>{sourceValue(r)}</td><td>{fmt(r.candidate)}<small>{candidateArea(r)}</small></td><td>{r.coordinateStatus}<small>場景：pending</small></td></tr>)}</tbody></table></section>
    <footer><p>外輪廓：{boundarySource.version}；區界：TOWN_MOI_1120317（37區、原始頂點）；版本不同須分層查核。查核日{GEOGRAPHY_REVIEW_DATE}。行政界不是海岸線，周邊陸海及港區水道仍待資料。</p><a href="https://data.gov.tw/dataset/7441">國土測繪中心區界</a> · <a href="https://data.gov.tw/dataset/7442">外輪廓</a> · <a href="https://data.gov.tw/license">政府資料開放授權條款第1版</a></footer>
  </main>;
}

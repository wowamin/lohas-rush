import { useRef, useState, type PointerEvent } from 'react';
import referenceUrl from '../../../docs/references/world-map-reference.png?url';
import { referenceWorldLayout as layout, referencePixelToWorld } from '../data/referenceWorldLayout.ts';
import { findDraftRoute } from '../systems/referenceWorldReview.ts';
import { ReferenceWorldMap, defaultBlueprintLayers, type BlueprintLayers } from './ReferenceWorldMap.tsx';
import './reference-world-preview.css';

type View = { x: number; y: number; width: number; height: number };
const fullView: View = { x: 0, y: 0, width: 1536, height: 1024 };
const layerLabels: Record<keyof BlueprintLayers,string> = {
  centerlines: '道路中心線', anchors: '建築定位與座標', collisions: '設定碰撞範圍', access: '入口、抵達點與車格', triggers: '任務與探索觸發圈',
};

export default function ReferenceWorldPreview() {
  const [layers,setLayers] = useState(defaultBlueprintLayers);
  const [mode,setMode] = useState<'draft'|'reference'|'overlay'>('draft');
  const [opacity,setOpacity] = useState(45);
  const [selected,setSelected] = useState('daihe');
  const [view,setView] = useState(fullView);
  const [routeVisible,setRouteVisible] = useState(false);
  const [cursor,setCursor] = useState<number[] | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ clientX: number; clientY: number; view: View; moved: boolean } | null>(null);
  const facility = layout.facilityAnchors.find(f => f.facilityId === selected)!;
  const route = findDraftRoute(layout.playerSpawn.roadNode,facility.arrivalNode,true);
  const zoom = (factor: number) => setView(v => {
    const width = Math.max(360,Math.min(1536,v.width*factor)), height = width*2/3;
    return { x: v.x+(v.width-width)/2, y: v.y+(v.height-height)/2, width, height };
  });
  const pointer = (event: PointerEvent<SVGSVGElement>) => {
    const element = svg.current, inverse = element?.getScreenCTM()?.inverse();
    if (!element || !inverse) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
    setCursor(referencePixelToWorld([point.x,point.y]));
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX-start.clientX, dy = event.clientY-start.clientY;
    if (Math.hypot(dx,dy) > 4) start.moved = true;
    const scale = Math.hypot(inverse.a,inverse.b);
    setView({ ...start.view, x: start.view.x-dx*scale, y: start.view.y-dy*scale });
  };
  const exportLayout = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(layout,null,2)],{type:'application/json'}));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'reference-world-confirmed.json'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  return <main className="reference-world-preview" data-reference-world-preview data-activated={String(layout.enabled)} data-mode={mode}>
    <header className="rw-header">
      <div><span className="rw-eyebrow">LOHAS RUSH / REFERENCE WORLD</span><h1>把參考圖，變成同一個世界。</h1>
        <p>Phase 1 配置已確認，Phase 2 成果待審核。此頁僅呈現藍圖；模型、碰撞與實際可達性尚待驗收。</p></div>
      <a href="?scene=world-overview">檢視實際 3D 世界</a>
    </header>
    <div className="rw-toolbar" aria-label="藍圖檢視工具">
      <div className="rw-modes">{([['draft','新配置'],['reference','原始參考'],['overlay','疊圖比對']] as const).map(([value,label]) =>
        <button key={value} aria-pressed={mode === value} onClick={() => setMode(value)}>{label}</button>)}</div>
      <button onClick={() => zoom(.72)}>市區放大</button><button onClick={() => zoom(1/.72)}>縮小</button>
      <button onClick={() => setView(fullView)}>完整畫布</button><button onClick={exportLayout}>匯出藍圖 JSON</button>
    </div>
    {mode === 'overlay' && <label className="rw-opacity">參考圖透明度 {opacity}%
      <input aria-label="參考圖透明度" type="range" min="0" max="100" value={opacity} onChange={event => setOpacity(Number(event.target.value))}/></label>}
    <div className="rw-workspace">
      <section className="rw-map-panel" aria-label="配置預覽">
        <div className="rw-map-frame">
          <ReferenceWorldMap svgRef={svg} layers={layers} referenceUrl={referenceUrl} referenceOpacity={mode === 'reference' ? 1 : mode === 'overlay' ? opacity/100 : 0}
            showDraft={mode !== 'reference'} selectedId={selected} onSelect={id => {if (!drag.current?.moved) setSelected(id);}}
            routeEdgeIds={routeVisible ? route?.edgeIds : []} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
            onPointerDown={event => {
              if (event.button !== 0) return;
              drag.current = { clientX:event.clientX, clientY:event.clientY, view, moved:false };
              // Keep marker click targets; capture background drags only.
              if (!(event.target as Element).closest('[data-blueprint-facility]')) event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={pointer} onPointerUp={() => { const current = drag.current; setTimeout(() => {if (drag.current === current) drag.current = null;},0); }}
            onPointerCancel={() => {drag.current = null;}}
            onLostPointerCapture={() => {drag.current = null;}}/>
        </div>
        <div className="rw-map-caption"><span>北 ↑ · 1536 × 1024 · 2 遊戲公尺／像素 · 可拖曳</span>
          <output aria-live="off">{cursor ? `X ${cursor[0].toFixed(1)} / Z ${cursor[1].toFixed(1)}` : '游標移至地圖查看世界座標'}</output></div>
        <p className="rw-map-note">灰線依原圖描繪；粉色虛線為已確認的 Phase 1 接駁規劃，實際路面、碰撞與駕駛可達性待 Phase 2 驗證。紅色空心圈為出生點基準；此頁不讀寫遊戲進度。</p>
      </section>
      <aside className="rw-inspector">
        <span className="rw-eyebrow">INSPECT THE BLUEPRINT</span><h2>定位與連接</h2>
        <label>選擇據點<select aria-label="選擇藍圖據點" value={selected} onChange={e => setSelected(e.target.value)}>
          {layout.facilityAnchors.map(f => <option key={f.facilityId} value={f.facilityId}>{f.missionOrder ? `0${f.missionOrder}` : '支線'} {f.name}</option>)}
        </select></label>
        <div className="rw-facility-detail" data-selected-facility={selected}><strong>{facility.name}</strong>
          <p>地面中心 XZ：{facility.center.join(', ')}</p><p>原圖像素：{facility.referencePixel.join(', ')}</p>
          <p>入口 XZ：{facility.entrance.map(n => n.toFixed(1)).join(', ')}</p><p>抵達點 XZ：{facility.arrival.map(n => n.toFixed(1)).join(', ')}</p>
          <p>停車 {facility.parking.length} 格 · 入口朝向待確認</p><p>{facility.note}</p></div>
        <fieldset><legend>檢查圖層</legend>{(Object.keys(layers) as (keyof BlueprintLayers)[]).map(key =>
          <label key={key}><input type="checkbox" checked={layers[key]} onChange={e => setLayers(current => ({...current,[key]:e.target.checked}))}/>{layerLabels[key]}</label>)}</fieldset>
        <label className="rw-route-toggle"><input type="checkbox" checked={routeVisible} onChange={e => setRouteVisible(e.target.checked)}/>顯示路網推算路徑</label>
        {routeVisible && <p className="rw-route-note">路徑包含已確認的 Phase 1 接駁規劃，圖論長度約 {Math.round(route?.distance ?? 0)} 遊戲公尺；實際可達性仍待 Phase 2 驗證。</p>}
        <p className="rw-next-phase">Phase 2 世界配置已建立，正等待審核；模型碰撞、完整實駕與正式 MAP 美術尚未完成驗收。</p>
      </aside>
    </div>
    <section className="rw-review"><h2>已確認的 Phase 1 空間配置</h2>
      <ol><li>六棟建築採地面中心定位；舊模型維持原尺寸，放大縮圖不代表真實碰撞占地。</li>
        <li>圓環與彎道依原圖描繪；六站接駁、入口朝向與接送迴車結構已確認，實際模型及路網仍待 Phase 2 驗證。</li>
        <li>樂活島為獨立支線；海岸與山區是虛構微縮城市示意，不改寫真實機構經緯度。</li></ol>
      <p>其他既有服務點、總部與店家保留原識別，基地配置仍待 Phase 2 審核；本頁不代表完成實際駕駛驗收。</p>
    </section>
  </main>;
}

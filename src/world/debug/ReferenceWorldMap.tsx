import type { Ref, SVGProps } from 'react';
import { referenceWorldLayout as layout, referenceWorldToPixel as pixel } from '../data/referenceWorldLayout.ts';
import type { WorldXZ } from '../geo/geoProjection.ts';

export type BlueprintLayers = { centerlines: boolean; anchors: boolean; collisions: boolean; access: boolean; triggers: boolean };
export const defaultBlueprintLayers: BlueprintLayers = { centerlines: true, anchors: true, collisions: false, access: false, triggers: false };
export const svgPoints = (points: readonly WorldXZ[]) => points.map(p => pixel(p).join(',')).join(' ');
const coastPath = `M${svgPoints(layout.coastline).split(' ').join('L')}Z`;
const pointTransform = (point: WorldXZ) => `translate(${pixel(point).join(' ')})`;

export function ReferenceWorldMap({ layers = defaultBlueprintLayers, referenceUrl, referenceOpacity = 0, showDraft = true,
  selectedId, onSelect, routeEdgeIds = [], svgRef, ...svgProps }: {
  layers?: BlueprintLayers; referenceUrl?: string; referenceOpacity?: number; showDraft?: boolean;
  selectedId?: string; onSelect?: (id: string) => void; routeEdgeIds?: string[]; svgRef?: Ref<SVGSVGElement>;
} & Omit<SVGProps<SVGSVGElement>, 'onSelect'>) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024" preserveAspectRatio="xMidYMid meet"
    aria-label="依原圖描繪的 Phase 1 世界配置，Phase 2 待審核" role="img" ref={svgRef} {...svgProps}>
    <title>台南地景・遊戲道路｜Phase 1 世界配置藍圖</title>
    <desc>道路與建築來自同一份已確認的 Phase 1 配置。粉色虛線為已確認的接駁規劃，實際路面、碰撞與駕駛可達性仍待 Phase 2 驗證；紅色空心圈為出生點基準。建築縮圖與地景皆為配置示意，並非正式美術或實際遊玩。</desc>
    <defs>
      <linearGradient id="rw-ocean" x2="1" y2=".5"><stop stopColor="#2bafd6"/><stop offset="1" stopColor="#a0dfd0"/></linearGradient>
      <radialGradient id="rw-land"><stop stopColor="#dded9a"/><stop offset="1" stopColor="#a9d956"/></radialGradient>
      <linearGradient id="rw-canopy" x2=".8" y2="1"><stop stopColor="#a2d538"/><stop offset="1" stopColor="#3d9651"/></linearGradient>
      <pattern id="rw-waves" width="126" height="82" patternUnits="userSpaceOnUse"><path d="M10 40q15-12 30 0t30 0" fill="none" stroke="#d0f4e9" strokeWidth="6" opacity=".32" strokeLinecap="round"/></pattern>
      <pattern id="rw-crops" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="15" height="15" fill="#d6d868"/><path d="M5 0v15" stroke="#86ba43" strokeWidth="7"/></pattern>
      <filter id="rw-shadow" x="-30%" y="-40%" width="170%" height="200%"><feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#285e48" floodOpacity=".18"/></filter>
      <clipPath id="rw-land-clip"><path d={coastPath}/></clipPath>
      <g id="rw-tree">
        <ellipse cy="1" rx="21" ry="7" fill="#527b39" opacity=".2"/>
        <path d="M-3 0l1-29h5l2 29z" fill="#966b39"/>
        <path d="M0-10l-11-13M1-18l11-12" stroke="#966b39" strokeWidth="3"/>
        <path d="M-23-24c-8-12 4-24 12-22 1-19 24-19 29-4 18 0 22 21 10 29-3 10-19 10-25 5-12 6-23 1-26-8z" fill="url(#rw-canopy)" stroke="#639c33" strokeWidth="2"/>
        <ellipse cx="-8" cy="-40" rx="8" ry="10" fill="#c6e558" opacity=".6"/>
      </g>
      <g id="rw-building">
        <path d="M-78-2L-2 32 82-3 5-38Z" fill="#b9ce7e" stroke="#7d9b57" strokeWidth="3"/>
        <path d="M-74-73L0-45V26L-74-4Z" fill="#fff1cf" stroke="#a39a6d" strokeWidth="2.5"/>
        <path d="M0-45L76-74V-5L0 26Z" fill="#dfd5ac" stroke="#a39a6d" strokeWidth="2.5"/>
        <path d="M-74-73L3-101 76-74 0-45Z" fill="#f9f2d6" stroke="#a39a6d" strokeWidth="3"/>
        <path d="M-57-73L3-92 58-74 0-54Z" fill="#dbd5b7"/>
        <path d="M-18-12L-3-6V24L-18 18Z" fill="#78b7c2" stroke="#ad986d" strokeWidth="2"/>
        {[-59,-34,-9].map(x => <path key={`a${x}`} d={`M${x}-54l12 5v14l-12-5z`} fill="#77becd" stroke="#bdac79" strokeWidth="2"/>)}
        {[-59,-34].map(x => <path key={`b${x}`} d={`M${x}-23l12 5v14l-12-5z`} fill="#77becd" stroke="#bdac79" strokeWidth="2"/>)}
        {[12,36,60].flatMap(x => [-37,-7].map(y => <path key={`${x}:${y}`} d={`M${x} ${y-x*.36}l11-4v13l-11 4z`} fill="#6babbd" stroke="#b4a775" strokeWidth="2"/>))}
        <path d="M-6-79l12-4 10 4-12 5z" fill="#b8dbe0"/>
      </g>
      <style>{`text{font-family:"Microsoft JhengHei","Noto Sans TC",sans-serif;fill:#214c36} .rw-label{font-size:27px;font-weight:800} .rw-small{font-size:19px;font-weight:600} .rw-facility{cursor:pointer;outline:none} .rw-facility:focus .rw-pill{stroke:#dc5976;stroke-width:6} .rw-coordinates{font-size:15px;font-weight:700;paint-order:stroke;stroke:#fffbea;stroke-width:4;stroke-linejoin:round}`}</style>
    </defs>
    <g data-blueprint-draft visibility={showDraft ? 'visible' : 'hidden'}>
      <rect width="1536" height="1024" fill="url(#rw-ocean)"/>
      <rect width="1536" height="1024" fill="url(#rw-waves)"/>
      <path d={coastPath} fill="#55aa91" transform="translate(0 16)" opacity=".6"/>
      <path d={coastPath} fill="url(#rw-land)" stroke="#fffbe3" strokeWidth="12" strokeLinejoin="round"/>
      <g clipPath="url(#rw-land-clip)">
        <polyline points={svgPoints(layout.coastline.slice(14,74))} fill="none" stroke="#ffebaa" strokeWidth="29" strokeLinejoin="round"/>
        <polygon points={svgPoints(layout.terrainRegions[1].polygon)} fill="#50a66c"/>
        {layout.mountainPeaks.map((mountain,i) => <g key={i} transform={pointTransform(mountain.position)}>
          <path d={`M${-mountain.width/2} 0Q${-mountain.width*.25} ${-mountain.height*.4} 0 ${-mountain.height}Q${mountain.width*.18} ${-mountain.height*.92} ${mountain.width/2} 0Z`} fill={i%2 ? '#50a65d' : '#6cb94e'}/>
          <path d={`M${-mountain.width/2} 0L0 ${-mountain.height}L${-mountain.width*.07} ${-mountain.height*.45}L${-mountain.width*.23} ${-mountain.height*.32}Z`} fill="#b0d94c"/>
          <path d={`M0 ${-mountain.height}L${mountain.width/2} 0L${mountain.width*.16} ${-mountain.height*.18}L${mountain.width*.06} ${-mountain.height*.43}Z`} fill="#268a5b" opacity=".7"/>
        </g>)}
        {layout.ruralPlots.map(plot => <polygon key={plot.id} data-rural-plot={plot.id} points={svgPoints(plot.polygon)} fill={plot.kind === 'farm' ? 'url(#rw-crops)' : '#8cd2dd'} stroke={plot.kind === 'farm' ? '#bacc6c' : '#fff3cf'} strokeWidth="4"/>)}
        {layout.facilityAnchors.map(f => <polygon key={f.facilityId} points={svgPoints(f.campusPolygon)} fill="#f1edc9" opacity=".52"/>)}
      </g>
      <text x="1395" y="293" textAnchor="middle" fill="#fffbea" fontSize="37" fontWeight="800" style={{fill:'#fffbea'}}>山區</text>
      <text x="114" y="341" textAnchor="middle" fontSize="32" fontWeight="700" style={{fill:'#f5fff7'}}>臺灣海峽</text>
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        {layout.roadEdges.filter(e => e.status === 'traced').map(e => <polyline key={e.id} points={svgPoints(e.samples)} stroke="#fff9de" strokeWidth={e.width/2+7}/>) }
        {layout.roadEdges.filter(e => e.status === 'traced').map(e => <polyline key={e.id} data-traced-road={e.id} points={svgPoints(e.samples)} stroke="#9ba49b" strokeWidth={e.width/2}/>) }
        {layout.roadEdges.filter(e => e.status === 'traced').map(e => <polyline key={e.id} points={svgPoints(e.samples)} stroke="#fffbea" strokeWidth="2.5" strokeDasharray="12 13"/>) }
        {layout.roadEdges.filter(e => e.status === 'proposal').map(e => <polyline key={e.id} data-proposed-road={e.id} points={svgPoints(e.samples)} stroke="#b64674" strokeWidth="4" strokeDasharray="6 5"/>) }
        {routeEdgeIds.map(id => { const e = layout.roadEdges.find(e => e.id === id)!; return <polyline key={id} points={svgPoints(e.samples)} stroke="#ffc735" strokeWidth="7" opacity=".85"/>; })}
      </g>
      <g data-blueprint-fountain transform={pointTransform(layout.roundabouts[0].center)}>
        <ellipse rx="49" ry="32" fill="#a9cf46" stroke="#719d43" strokeWidth="6"/>
        <ellipse rx="33" ry="22" fill="#78cdda" stroke="#fff8da" strokeWidth="6"/>
        <ellipse cy="3" rx="21" ry="11" fill="#46b8cf"/>
        <path d="M0 0Q-19-21-5-39M0 0Q18-23 5-41M0 0V-50" stroke="#b9f2ef" strokeWidth="6" strokeLinecap="round" fill="none"/>
      </g>
      {layout.vegetation.map(tree => <use key={tree.id} href="#rw-tree" transform={`${pointTransform(tree.position)} scale(.8)`}/>)}
      {layout.decorations.map(deco => <g key={deco.id} transform={pointTransform(deco.position)}>
        {deco.kind === 'house' ? <g transform="scale(.55)"><use href="#rw-building"/><path d="M-74-73L3-101 76-74 0-45Z" fill="#ed9876" stroke="#a9784e" strokeWidth="4"/></g> :
          deco.kind === 'sailboat' ? <g><path d="M-26-8L0-65V-8Z" fill="#fff8da"/><path d="M5-60L25-10H5Z" fill="#fffbea"/><path d="M-33 0H32L20 9H-20Z" fill="#e8b151"/><path d="M0-70V1" stroke="#b28b4b" strokeWidth="3"/></g> :
            <g><path d="M-10 0L-7-55H7L10 0Z" fill="#fff3cf" stroke="#cbb37b" strokeWidth="3"/><path d="M-12-55H12V-65H-12Z" fill="#f3b354"/><path d="M-15-65L0-78 15-65Z" fill="#e68a5c"/><path d="M-5-58H5V-64H-5Z" fill="#87c5d0"/></g>}
      </g>)}
      {layout.facilityAnchors.map(f => {
        const [x,y] = pixel(f.center), [lx,ly] = pixel(f.labelPosition), width = f.name.length*25+77;
        return <g key={f.facilityId} data-blueprint-facility={f.facilityId} data-world-x={f.center[0]} data-world-z={f.center[1]} data-mission-order={f.missionOrder ?? 'branch'}
          role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={f.name}
          className="rw-facility" onClick={() => onSelect?.(f.facilityId)} onKeyDown={e => {if (e.key==='Enter'||e.key===' ') { e.preventDefault(); onSelect?.(f.facilityId); }}}>
          <g transform={`translate(${x} ${y}) scale(${f.missionOrder ? 1 : .72})`} filter="url(#rw-shadow)">
            <use href="#rw-building"/>
            {f.facilityId === 'yihe' && <path d="M-74-58L0-30V-44L-74-73Z" fill="#ee9b91"/>}
          </g>
          <g transform={`translate(${lx} ${ly})`} filter="url(#rw-shadow)">
            <rect className="rw-pill" x={-width/2} y="-27" width={width} height="54" rx="27" fill="#fffbe2" stroke={selectedId === f.facilityId ? '#d6a833' : f.missionOrder ? '#6a973d' : '#2d8ea4'} strokeWidth="4"/>
            <circle cx={-width/2+28} cy="-29" r="24" fill="#fff6cd" stroke={f.missionOrder ? '#6a973d' : '#2d8ea4'} strokeWidth="5"/>
            <text x={-width/2+28} y="-20" textAnchor="middle" fontSize={f.missionOrder ? 30 : 18} fontWeight="900">{f.missionOrder ?? '支線'}</text>
            <text x="8" y="10" textAnchor="middle" className="rw-label">{f.name}</text>
          </g>
        </g>;
      })}
      {layers.centerlines && <g data-layer="centerlines" stroke="#155c75" strokeWidth="1.4" fill="none" opacity=".85">
        {layout.roadEdges.filter(e => e.status === 'traced').map(e => <polyline key={e.id} points={svgPoints(e.samples)}/>)}
        {layout.roadNodes.filter(n => !n.id.startsWith('campus-')).map(n => <circle key={n.id} cx={pixel(n.point)[0]} cy={pixel(n.point)[1]} r="3.5" fill="#fffbea"/>)}
      </g>}
      {layers.collisions && <g data-layer="collisions" fill="#d46c87" fillOpacity=".35" stroke="#8a315b" strokeWidth="2">
        {layout.facilityAnchors.map(f => <polygon key={f.facilityId} data-collision={f.buildingId} points={svgPoints(f.collision.polygon)}/>)}
        <ellipse cx={pixel(layout.roundabouts[0].center)[0]} cy={pixel(layout.roundabouts[0].center)[1]} rx="30" ry="20"/>
      </g>}
      {layers.triggers && <g data-layer="triggers" fill="none" stroke="#d99827" strokeWidth="2">
        {layout.missionTriggers.map(t => <circle key={t.id} data-trigger={t.id} cx={pixel(t.position)[0]} cy={pixel(t.position)[1]} r={t.radius/2} strokeDasharray={t.kind === 'discovery' ? '4 3' : undefined}/>)}
      </g>}
      {layers.access && <g data-layer="access" fill="#fff9dc" stroke="#136579" strokeWidth="1.5">
        {layout.facilityAnchors.map(f => <g key={f.facilityId}>
          <circle data-entrance={f.facilityId} cx={pixel(f.portalPosition)[0]} cy={pixel(f.portalPosition)[1]} r="4"/>
          <circle cx={pixel(f.arrival)[0]} cy={pixel(f.arrival)[1]} r="4" fill="#efc558"/>
          {f.parking.map((p,i) => <rect key={i} data-parking={f.facilityId} x={pixel(p)[0]-2.5} y={pixel(p)[1]-4} width="5" height="8" transform={`rotate(${-f.rotation*180/Math.PI} ${pixel(p).join(' ')})`}/>)}
        </g>)}
      </g>}
      {layers.anchors && <g data-layer="anchors">
        {layout.facilityAnchors.map(f => <g key={f.facilityId} transform={pointTransform(f.center)}>
          <path d="M-11 0H11M0-11V11" stroke="#185d4b" strokeWidth="2"/><circle r="5" fill="#fffbea" stroke="#185d4b" strokeWidth="2"/>
          <text y="46" textAnchor="middle" className="rw-coordinates">{f.center.join(', ')} XZ</text>
        </g>)}
      </g>}
      <g data-proposed-spawn transform={`translate(${pixel([layout.playerSpawn.x,layout.playerSpawn.z]).join(' ')})`}>
        <circle r="20" fill="#fffbe3" stroke="#ec4d4c" strokeWidth="5"/><circle r="12" fill="none" stroke="#ec4d4c" strokeWidth="3"/>
        <text y="42" textAnchor="middle" className="rw-coordinates">出生點提案</text>
      </g>
      <g transform="translate(66 879)" filter="url(#rw-shadow)"><circle r="38" fill="#fffbe3"/><path d="M0-13L-16 24 0 17 16 24Z" fill="#e56b58"/><text y="-19" textAnchor="middle" fontSize="22" fontWeight="800">北</text></g>
      <g transform="translate(35 978)" stroke="#fffbe3" strokeWidth="5" fill="none"><path d="M0-7V0H100V-7M50 0V-7"/><text y="-17" fontSize="20" stroke="none" style={{fill:'#fffbe3'}}>0　 100　200 m</text></g>
      <g transform="translate(1293 625)" filter="url(#rw-shadow)">
        <rect width="225" height="335" rx="30" fill="#fffbe8"/>
        <text x="30" y="47" fontSize="29" fontWeight="800">配置圖例</text>
        <path d="M29 86H70" stroke="#9ba49b" strokeWidth="17" strokeLinecap="round"/><path d="M29 86H70" stroke="#fffbe8" strokeWidth="2" strokeDasharray="8 7"/>
        <text x="89" y="92" className="rw-small">描繪道路</text>
        <path d="M29 132H70" stroke="#b64674" strokeWidth="4" strokeDasharray="6 5"/><text x="89" y="139" className="rw-small">接駁規劃・待驗證</text>
        <circle cx="49" cy="179" r="14" stroke="#ec4d4c" strokeWidth="4" fill="none"/><text x="89" y="186" className="rw-small">出生提案</text>
        <circle cx="49" cy="225" r="14" stroke="#3b8653" strokeWidth="4" fill="none"/><text x="89" y="232" className="rw-small">據點定位</text>
        <text x="29" y="282" className="rw-small">縮圖非實際占地</text><text x="29" y="309" fontSize="16">配置 placeholder・待確認</text>
      </g>
      <g><path d="M0 0H552V99H0Z" fill="#fffbea" opacity=".95"/><path d="M78 23c-24 0-25 30 0 50 25-20 24-50 0-50z" fill="#efb33d" stroke="#9e7927" strokeWidth="3"/><circle cx="78" cy="39" r="8" fill="#fffbea"/>
        <text x="123" y="66" fontSize="44" fontWeight="900">台南地景・遊戲道路</text></g>
      <g transform="translate(1190 21)"><rect width="324" height="57" rx="28" fill="#fffbea" opacity=".96"/><text x="162" y="37" textAnchor="middle" fontSize="24" fontWeight="800">Phase 2・待審核</text></g>
    </g>
    {referenceUrl && <image data-reference-overlay href={referenceUrl} x="0" y="0" width="1536" height="1024" preserveAspectRatio="xMidYMid meet" opacity={referenceOpacity} pointerEvents="none"/>}
  </svg>;
}

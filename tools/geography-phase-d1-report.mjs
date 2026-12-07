import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { projectGeometry, polygonPath, boundsOf } from '../src/world/geo/worldBounds.ts';
import { compareFacilities } from '../src/world/systems/facilityPlacement.ts';
import { candidateCenterDistance, candidateEnvelopes, candidatePlacements, previewOverlaps, tainanPreviewRows } from '../src/world/systems/facilityPreview.ts';
import { reviewEntrances, reviewCampuses, reviewCollisions } from '../src/world/data/buildings.ts';
import { roads } from '../src/data/roadNetwork.ts';
import { geographyTransform, GEOGRAPHY_REVIEW_DATE } from '../src/world/data/worldConfig.ts';
import { MAX_FORWARD_SPEED } from '../src/game/vehicle/drivingPhysics.ts';

const county = JSON.parse(await readFile('public/data/tainan/boundary.geojson', 'utf8'));
const towns = JSON.parse(await readFile('src/world/geo/tainan-districts.geojson', 'utf8'));
const districtPolygons = towns.features.map(feature => projectGeometry(feature.geometry, 'EPSG:3824'));
const districts = towns.features.map((feature, index) => ({
  name: feature.properties.TOWNNAME,
  polygons: districtPolygons[index],
  path: polygonPath(districtPolygons[index]),
}));
const rows = compareFacilities(districts);
const previewRows = tainanPreviewRows(rows);
const envelopes = candidateEnvelopes(previewRows);
const overlaps = previewOverlaps(previewRows);
const placements = candidatePlacements(rows);
const missionRows = rows.filter(row => row.missionOrder).sort((a, b) => a.missionOrder - b.missionOrder);
const round = value => Math.round(value * 100) / 100;
const directSeconds = (metres, speedKmh) => metres / (speedKmh * 1000 / 3600);
const distancePairs = [];
for (let i = 0; i < missionRows.length; i++) {
  for (let j = i + 1; j < missionRows.length; j++) {
    const a = missionRows[i], b = missionRows[j], worldUnits = candidateCenterDistance(a, b);
    if (worldUnits === null) continue;
    const metres = worldUnits / geographyTransform.scale;
    distancePairs.push({
      from: a.name, to: b.name, worldUnits: round(worldUnits), straightLineMetres: Math.round(metres),
      gameSecondsAtDisplayed120Kmh: Math.round(worldUnits / MAX_FORWARD_SPEED),
      groundSecondsAt30Kmh: Math.round(directSeconds(metres, 30)),
      groundSecondsAt60Kmh: Math.round(directSeconds(metres, 60)),
      groundSecondsAt120Kmh: Math.round(directSeconds(metres, 120)),
    });
  }
}
const specialPairs = [
  ['clinic', 'cixiang'], ['kangjian', 'kangtai'], ['meiliyuan', 'yukangmei'],
].map(([aId, bId]) => {
  const a = rows.find(row => row.facilityId === aId), b = rows.find(row => row.facilityId === bId);
  const worldUnits = candidateCenterDistance(a, b);
  return {
    facilities: [a.name, b.name], facilityIds: [aId, bId],
    worldUnits: worldUnits === null ? null : round(worldUnits),
    straightLineMetres: worldUnits === null ? null : Math.round(worldUnits / geographyTransform.scale),
    knownEnvelopeIds: envelopes.filter(envelope => [a.buildingId, b.buildingId].includes(envelope.buildingId)).map(envelope => envelope.buildingId),
    status: 'pending-model-and-entrance-review',
  };
});

const countyPolygons = county.features.flatMap(feature => projectGeometry(feature.geometry, 'EPSG:3824'));
const countyPoints = countyPolygons.flat(2);
const bounds = boundsOf(countyPoints);
const viewSize = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + 600;
const view = [
  (bounds.minX + bounds.maxX - viewSize) / 2,
  (bounds.minZ + bounds.maxZ - viewSize) / 2,
  viewSize,
];
const displayPath = polygons => polygonPath(polygons.map(polygon => polygon.map(ring =>
  ring.map(([x, z]) => [Number(x.toFixed(2)), Number(z.toFixed(2))]))));
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const [vx, vz, size] = view;
const stroke = size / 1600;
const font = size / 90;
const previewSvg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="${vx} ${vz} ${size} ${size}">`,
  '<title>Phase D-1 台南候選建築定位預覽（全部 pending）</title>',
  `<defs><clipPath id="county"><path d="${displayPath(countyPolygons)}" fill-rule="evenodd"/></clipPath><linearGradient id="terrain" gradientUnits="userSpaceOnUse" x1="600" y1="0" x2="4000" y2="0"><stop stop-color="#dce7d3"/><stop offset=".5" stop-color="#b0c5a2"/><stop offset="1" stop-color="#718a73"/></linearGradient></defs>`,
  `<rect x="${vx}" y="${vz}" width="${size}" height="${size}" fill="#e9e8e0"/>`,
  `<path d="${displayPath(countyPolygons)}" fill="url(#terrain)" fill-rule="evenodd"/>`,
  ...districts.map(district => `<path d="${displayPath(district.polygons)}" fill="none" stroke="#7b9876" stroke-width="${stroke}"><title>${escape(district.name)}</title></path>`),
  ...envelopes.map(envelope => `<rect x="${envelope.center[0] - envelope.halfX}" y="${envelope.center[1] - envelope.halfZ}" width="${envelope.halfX * 2}" height="${envelope.halfZ * 2}" fill="#d99536" fill-opacity=".4" stroke="#9e6124" stroke-width="${stroke * 1.4}"><title>${escape(envelope.name)} · ${escape(envelope.buildingId)} · configured gameplay AABB proxy, not measured mesh bounds</title></rect>`),
  ...placements.map(p => `<rect x="${p.campusReservation.x-p.campusReservation.halfX}" y="${p.campusReservation.z-p.campusReservation.halfZ}" width="${p.campusReservation.halfX*2}" height="${p.campusReservation.halfZ*2}" fill="none" stroke="#b58b45" stroke-width="${stroke}"/><circle cx="${p.arrival[0]}" cy="${p.arrival[1]}" r="${stroke*2}" fill="#a15cc0"/>`),
  ...previewRows.map(row => {
    const [x, z] = row.candidate;
    const prominent = row.missionOrder || row.facilityId === 'lohas-island';
    const labelX = x + font * (row.facilityId === 'yihe' ? 2 : 1), labelZ = z - font * (row.facilityId === 'longshan' ? 1.5 : 1);
    const label = prominent ? `<line x1="${x}" y1="${z}" x2="${labelX}" y2="${labelZ}" stroke="#155d78" stroke-width="${stroke}"/><text x="${labelX}" y="${labelZ}" font-size="${font * .8}" fill="#155d78">${escape(row.name)} · pending</text>` : '';
    return `<g><circle cx="${x}" cy="${z}" r="${stroke * 5}" fill="#14779b" stroke="#fff" stroke-width="${stroke * .7}"><title>${escape(row.name)} · ${escape(row.facilityId)} · ${escape(row.candidateDistricts.join('、'))} · pending</title></circle>${label}</g>`;
  }),
  `<g font-family="sans-serif" fill="#254837"><text x="${vx + size * .82}" y="${vz + size * .06}" font-size="${font}">↑ 北 N</text><text x="${vx + size * .02}" y="${vz + size * .92}" font-size="${font * .85}">西側海洋（示意）</text><text x="${vx + size * .42}" y="${vz + size * .95}" font-size="${font * .85}">西部平原</text><text x="${vx + size * .78}" y="${vz + size * .5}" font-size="${font * .85}">東側山區（示意）</text><text x="${vx + size * .02}" y="${vz + size * .98}" font-size="${font * .58}">藍點：候選（pending）；橘框：city.ts建築AABB代理，非量測網格或場景搬移</text></g>`,
  `<text x="${vx + size * .02}" y="${vz + size * 1.015}" font-family="sans-serif" font-size="${font * .5}" fill="#42584b">37區界：國土測繪中心 TOWN_MOI_1120317 · 政府資料開放授權條款第1版 · 海洋與山區僅為展示示意</text>`,
  '</svg>',
].join('\n');

const summary = {
  reviewFacilities: rows.length,
  sourceSheetRows: rows.filter(row => row.sourceSheetRow !== null).length,
  allCandidatesIncludingOutsideScope: rows.filter(row => row.candidate).length,
  tainanMapCandidates: previewRows.length,
  outsideTainanExcludedFromMap: rows.filter(row => row.candidate && row.scope === 'outside-tainan').map(row => row.facilityId),
  noUsableCandidate: rows.filter(row => !row.candidate).map(row => ({ facilityId: row.facilityId, name: row.name, status: row.coordinateStatus })),
  pendingTainanCandidates: previewRows.map(row => ({ facilityId: row.facilityId, name: row.name, buildingId: row.buildingId, xz: row.candidate, district: row.candidateDistricts[0], status: 'pending' })),
  existingBuildingEnvelopes: envelopes,
  knownEnvelopeOverlapCount: overlaps.length,
  knownEnvelopeOverlaps: overlaps.map(({ a, b }) => ({ buildingIds: [a.buildingId, b.buildingId], facilities: [a.name, b.name] })),
  modelEnvelopeCoverage: { uniqueTainanBuildingIds: new Set(previewRows.map(row => row.buildingId)).size, availableEnvelopeBuildingIds: envelopes.length },
  specialProximityPairs: specialPairs,
  fiveDayCenterStraightLineDistances: distancePairs,
  entrancesAvailableForExistingModels: reviewEntrances.length,
  campusParkingLayoutsAvailable: reviewCampuses.length,
  existingCollisionAabbs: reviewCollisions.length,
  existingRoadSegments: roads.length,
  transform: { worldUnitsPerProjectedMetre: geographyTransform.scale, projectedMetresPerWorldUnit: 1 / geographyTransform.scale, vehicleMaxDisplayedKmh: MAX_FORWARD_SPEED * 3.6 },
  envelopeBasis: 'Configured halfX, halfZ, height and rotation from city.ts; mesh vertex bounds are not measured.',
  approvals: { allCandidatePositionsPending: rows.every(row => row.status === 'pending' && !row.humanApproved), productionSceneChanged: false },
};

const report = `# Phase D-1 建築定位預覽與空間驗證

查核日期：${GEOGRAPHY_REVIEW_DATE}（Asia/Taipei）。此為開發預覽，不覆蓋正式遊戲場景；所有候選仍 pending。

## 產出與定位範圍

- [完整台南俯視候選圖](phase-d1-preview.svg)：北上南下、左西右東，包含官方37區界、西部平原至東側山區的連續色彩漸變與所有台南候選。藍點標示候選；橘框是city.ts現有半尺寸／高度設定產生的AABB代理，不是量測網格頂點。海岸線沒有獨立資料，周邊以中性色表示未知，不將行政界誤稱海岸線；新版P0交付與道路缺口見[p0-stage1.md](p0-stage1.md)。
- 開發互動頁：?scene=debug-map，有 Original／Geographic Preview 模式；Geographic Preview 排除高雄秀傳，列出27筆台南候選。地圖點、既有3D環境、3D包絡預覽與全域／小地圖均採同一 EPSG:3826→世界XZ轉換；遊戲正式建築／任務／路網保持原位。
- 候選清單：36筆查核資料中，27筆台南候選、1筆高雄市外候選（不在本期地圖）、8筆沒有可採用候選。台南27筆行政區套疊皆符合資料預期；這不證明座標精度、入口、同棟或海岸位置。
- 太陽花未列入資料，沒有生成模型、資源、建築、任務或道路。

## 建築包絡、衝突與接駁

現有建築資料可對應 ${envelopes.length} 個唯一 buildingId 的遊戲 footprint 設定；${new Set(previewRows.map(row => row.buildingId)).size - envelopes.length} 個唯一 buildingId 沒有可直接套用的現有包絡資料，未臆測AABB。3D視窗和地圖依city.ts的halfX／halfZ／height及rotation畫代理，沒有逐一載入模型或量測網格頂點；這是目前可驗證的遊戲碰撞／放置尺寸，不代表模型幾何的實際外包盒。已知設定包絡相互重疊：${overlaps.length} 組（只涵蓋有資料的模型，不能推論未知模型無衝突）。實際模型網格、入口、停車及建築外牆仍須人工檢視。

新營日照及住宿機構沿用同一 buildingId=xinying 與同一候選，按既有共享決定計為一個模型包絡，未按相鄰座標合併其他機構。

| 指定近距組合 | 中心直線距離（地面近似） | 判定 |
|---|---:|---|
${specialPairs.map(pair => `| ${pair.facilities.join('／')} | ${pair.straightLineMetres} m | 候選距離很近；部分缺少現有模型尺寸，重疊／入口／共棟仍 pending |`).join('\n')}

三組都不因座標接近而合併機構。診所與慈祥約10 m、康健與康泰約34 m、美麗園與裕康美約29 m；依每棟建築實際地籍邊界、入口與照片核對前，不作移位或合併。

目前道路、碰撞AABB、五站入口／停車與任務觸發仍對應原虛構城市。它們不是實際台南道路／機構門口，幾何上的近路距離也不能作連通或可達證據。D-2確認定位後需逐站處理：

1. 新建或調整道路拓樸、據點入口支路、接送迴車區與停車空間；維持路網節點連通，不以道路位置反推或移動機構座標。
2. 依實際建築包絡更新車輛、行人／輪椅、鏡頭避障及入口碰撞；車輛半徑及安全淨空須一併驗證，不能只移碰撞盒中心。
3. 同步更新五站導航節點、抵達圈、探索位置、存檔／重置安全區與地圖標記；新營共用建築維持同一 buildingId。
4. 取得可用海岸／陸海資料後再驗證沿海地點；現行政區外輪廓不提供海岸或港區水道證明。

## 五間日照中心距離與速度

下表是候選座標的兩兩直線距離，不是道路里程。理想時間忽略道路繞行、紅綠燈、停車與加減速：

| 起點 | 終點 | 直線距離 | 現行遊戲尺度、顯示120 km/h | 1世界單位=1m時、30 km/h | 60 km/h | 120 km/h |
|---|---|---:|---:|---:|---:|---:|
${distancePairs.map(pair => `| ${pair.from} | ${pair.to} | ${(pair.straightLineMetres / 1000).toFixed(2)} km | ${Math.round(pair.gameSecondsAtDisplayed120Kmh)} s | ${Math.round(pair.groundSecondsAt30Kmh)} s | ${Math.round(pair.groundSecondsAt60Kmh)} s | ${Math.round(pair.groundSecondsAt120Kmh)} s |`).join('\n')}

目前 scale=0.12 代表1個遊戲世界單位約8.33投影公尺；車輛物理把世界單位當作駕駛距離，最高顯示120 km/h，因此拿這個速度直接除以地理距離會把里程壓縮8.33倍（等效約1000 km/h地理速度）。這是比例不相容警示，不是建議提高車速。

## 聖誕展示版比例建議

**建議本期聖誕展示採唯讀地理預覽 + 原有城市駕駛**：保持來源候選X/Z、同一投影、既有3D地景方向與現有車輛參數；用全域圖檢視位置，選點後在局部視窗檢查既有模型包絡。不要在未確認前讓玩家沿不完整的真實地理路網駕駛，也不要縮小建築／停車場至車輛不可用的尺寸。Original 模式繼續提供既有可駕駛城市。

若後續要把五站變成可駕駛的地理旅程，優先在D-2評估1世界單位=1公尺的同一尺度：現有120 km/h物理上限可不改，但需將現有程式建築與碰撞視為遊戲尺寸、在新位置重新檢核道路寬度、停車／掉頭、任務範圍、出生／重置及攝影機；五站最遠直線約34.67 km，按120 km/h直線至少約17.3分鐘，真實道路只會更長。這個方案需要使用者先確認展示範圍與可接受旅程時長；本Phase D-1沒有更改全域尺度或車輛物理。

## 未確認清單

- **候選待人工確認（27筆）**：${previewRows.map(row => `${row.name}（${row.facilityId}）`).join('、')}。每筆仍為pending，不等同搬移核准。
- **沒有可採用候選（8筆）**：${rows.filter(row => !row.candidate).map(row => `${row.name}（${row.facilityId}）`).join('、')}。需補足座標或沿用既有地址衝突處理。
- **排除本期地圖（1筆）**：${rows.find(row => row.scope === 'outside-tainan' && row.candidate)?.name}（高雄市路竹區），保留來源查核，不在台南區界／預覽內。
- **須人工核對**：三組指定近距機構、所有入口／停車／建物共棟關係、候選地理位置、官方海岸／港區資料，以及D-2道路展示範圍。

## 邊界與驗證狀態

保留EPSG:3824官方37區資料及其授權，投影由既有 geographicToWorld 共用入口轉為東正、南正的X/Z；SVG、3D包絡與既有RouteMap未建立第二套經緯度換算。山區顏色為連續漸變示意，沒有DEM或海岸線資料；候選圖不填繪海域範圍。預覽不寫遊戲存檔，不改正式場景。

自動化驗證、Chrome開發頁、正式build及原遊戲短流程結果記錄在 DEVELOPMENT_LOG.md。未實測真機／Safari、正式部署、真實GLB重定位或道路全程駕駛。Phase D-1到此停止，等待使用者確認地圖、模型比例與空間配置後才進D-2。
`;

const folder = 'docs/geography';
await mkdir(folder, { recursive: true });
await writeFile(`${folder}/phase-d1-preview.svg`, previewSvg + '\n');
await writeFile(`${folder}/phase-d1-report.json`, JSON.stringify({
  checkedAt: GEOGRAPHY_REVIEW_DATE,
  phase: 'D-1',
  humanApproved: false,
  summary,
  candidatePlacements: placements,
  distancePairs,
  specialPairs,
  candidateEnvelopes: envelopes,
  knownEnvelopeOverlaps: summary.knownEnvelopeOverlaps,
}, null, 2) + '\n');
await writeFile(`${folder}/phase-d1-report.md`, report);
const primary = placements.map(p => ({ ...p, row: rows.find(r => r.facilityId === p.facilityId) }));
const campusOverlaps = [];
for (let i=0;i<placements.length;i++) for(let j=i+1;j<placements.length;j++) {
  const a=placements[i].campusReservation,b=placements[j].campusReservation;
  if(Math.abs(a.x-b.x)<a.halfX+b.halfX && Math.abs(a.z-b.z)<a.halfZ+b.halfZ) campusOverlaps.push([placements[i].buildingId,placements[j].buildingId]);
}
const deployment = await readFile('.test-artifacts/geography-review/deployment-audit.json','utf8').then(JSON.parse).catch(()=>null);
await writeFile(`${folder}/p0-stage1.md`, `# P0 地理同步修復：第一階段交付

查核日期：${GEOGRAPHY_REVIEW_DATE}，專案 D:/lohas-rush。此階段等待人工確認；正式場景未搬移、未部署。資料來源仍為原有 facility-review.json 與 Phase C 座標表，沒有新增第二份經緯度表。

## 實際錯誤與受影響檔案

| 查核結果 | 程式證據與後續同步範圍 |
|---|---|
| 正式五站仍採虛擬配置，新營指定 far-south、XZ=(0,356) | src/data/centerCampuses.ts → campusSpawnPoints → src/data/buildingLots.ts → generatedCity → src/data/locations.ts → src/data/city.ts；3D模型、鏡頭避障與名稱讀取此鏈 |
| Phase C 座標尚未接入正式建築 | src/world/data/facility-review.json → src/world/systems/facilityPlacement.ts 僅產生候選；src/main.tsx 只在 DEV 載入 DebugMap；src/world/data/buildings.ts 是正式資料的唯讀轉接，並非正式建築來源 |
| 全域標籤採固定百分比 | src/game/RouteMap.tsx 的 labelPosition(i) 把第五站文字排在 left=50%、top=88%；引導線起點和 marker 仍取 locations.position。固定標籤位置不能用來推定真實 marker 位置 |
| 樂活島存在建築與互動點兩種錨點 | src/data/geography/tainanWorld.ts 的 islandSite=(-1080,900)，經 src/data/lohasIsland.ts、services.ts、explorationLocations.ts 派生；RouteMap島標記取建築中心，探索任務取arrival，這是不同用途的相對偏移，不能當作第二套經緯度 |
| 經緯度順序、Z方向、投影原點沒有發現顛倒 | src/world/geo/geoProjection.ts 接收[longitude,latitude]，轉EPSG:3826後 X=(E-174000)*0.12、Z=(2549000-N)*0.12；src/data/geography/tainanWorld.ts重用tm2ToWorld；X/Z同縮尺，官方區界套疊與獨立投影基準通過 |
| 道路、碰撞及任務仍屬舊配置 | src/data/roadNetwork.ts、streetGrid.ts、cityExpansion.ts、city.ts obstacles、centerCampuses.ts fixtures、lohasIsland.ts、features/dahe/centers.ts入口、explorationLocations.ts與stores/game.ts出生/重置；D-2必須一併更新，不能只改RouteMap |
| 地景為示意且海岸依據不足 | src/game/RouteMap.tsx與舊DebugMap使用垂直矩形山區色塊；src/data/geography/tainanWorld.ts以行政西界推coastGuide與seaPolygon；src/game/geography/terrainModel.ts消費該形狀。行政界無法證明真實海岸與鄰縣陸地，D-2須補合法海岸／陸海遮罩。新候選圖採連續漸變，周界以中性色表示未知，不將行政區外全部塗海 |

部署網址查核：${deployment?.inspected ? `已以Chrome讀取部署頁，HTTP ${deployment.httpStatus}；五站DOM marker座標為 ${deployment.centers.map(p=>p.id+'=('+p.x+','+p.z+')').join('、')}；島標記 ${deployment.island}。部署入口資產 ${deployment.scripts.join('、')}。證據保存於 .test-artifacts/geography-review/deployment-audit.json。這可驗證部署輸出，不代表遠端原始碼逐檔相同。` : `網頁擷取未成功／尚未完成；原因 ${deployment?.failure ?? '尚未取得Chrome查核結果'}。本報告原因已由本機程式碼與實際資料確認，不宣稱已驗證線上版本。`}

## 雙地圖架構盤點與 A–D 統一預覽

正式RouteMap只有一份locations與roads，global/city分支改viewBox、CSS百分比與部分可見圖層；未找到第二份機構經緯度表。兩模式共用的建築來源仍是虛擬配置，並非已完成地理場景。這與「兩套獨立座標資料」不同，E階段應更正原有資料流。

已把DebugMap原有SVG縮放／拖曳抽入MapRenderer.tsx，沒有新增另一套地理投影。mapViewport.ts只負責世界座標與視窗正反投影。全域、區域、街區在同一SVG上切換view.size與center；marker、建築包絡、任務圈與道路端點不變。連續滾輪以游標世界位置為錨點，按鈕以所選據點為中心；可回到現有玩家、點選據點及恢復台南全域。玩家標記直接訂閱既有useGame座標。道路從正式roadNetwork.ts讀取，不生成裝飾路段，也不將候選接駁顯示為已開放。原有虛擬配置保留在Original開發對照，沒有移入候選據點。

人工確認用截圖：[全域](../../.test-artifacts/geography-review/unified-world.png)、[區域](../../.test-artifacts/geography-review/unified-region.png)、[街區](../../.test-artifacts/geography-review/unified-block.png)。三圖使用同一所選據點與資料，只改視窗尺度；[原有3D包絡候選視窗](../../.test-artifacts/geography-review/desktop-overview.png)供局部模型配置核對。互動位置：http://127.0.0.1:5231/?scene=debug-map ，選Geographic Preview。

新增tests/map-preview.browser.mjs驗證三種縮放反投影、道路與3D來源逐端點比對（跨JS引擎容差1e-9）、拖曳／連續縮放後marker世界座標不變、點選對焦、模擬玩家telemetry與回到玩家。模擬telemetry不當作實際駕駛測試。正式RouteMap與正式模型未切換到候選，需人工確認後於E階段一次同步；F階段才驗證搬移後實際駕車可達。

## 六個主要據點：原始經緯度與世界座標

統一原點EPSG:3826 E=174000、N=2549000；每投影公尺0.12遊戲單位；Y暫沿用地面0。WGS84至TWD97沿用既有水平近似，非測量級坐標。精確值及來源連結保存在既有facility-review.json；下表僅為輸出，不能反向當作新資料來源。

| 據點 / buildingId | 經度 | 緯度 | 正式現況 X,Z | 候選 X,Z | 候選行政區 | 查核狀態 |
|---|---:|---:|---|---|---|---|
${primary.map(p=>`| ${p.name} / ${p.buildingId} | ${p.row.coordinate.longitude} | ${p.row.coordinate.latitude} | ${p.row.current.map(round).join(', ')} | ${p.envelope.center.map(round).join(', ')} | ${p.row.candidateDistricts.join('、')} | ${p.row.coordinateStatus} / pending |`).join('\n')}

## 俯視圖、候選配置與道路問題

[修正後候選俯視圖](phase-d1-preview.svg)包含六站標籤引導線、27筆台南候選、建築與園區保留範圍；沒有繪製未完成的可通行路線。[機器可讀配置](phase-d1-report.json)的candidatePlacements包含六站worldPosition、原建築碰撞框、入口、停車、觸發器、園區占地與最近舊道路線段；全部由既有建築偏移及同一候選中心派生。開發頁?scene=debug-map切換Geographic Preview，再開啟碰撞、任務／探索觸發與入口停車圖層，可局部放大核對；3D視窗顯示既有遊戲AABB代理，未量測或重製模型網格。

| 據點 | 建築遊戲包絡 X×Z | 園區保留範圍 X×Z | 抵達點到最近舊道路中心線（遊戲單位） | 約投影公尺 | 導航狀態 |
|---|---|---|---:|---:|---|
${primary.map(p=>`| ${p.facilityId} | ${p.envelope.halfX*2}×${p.envelope.halfZ*2} | ${p.campusReservation.halfX*2}×${p.campusReservation.halfZ*2} | ${round(p.nearestRoad.distanceWorld)} | ${Math.round(p.nearestRoad.distanceWorld/geographyTransform.scale)} | 尚未接駁、未開放 |`).join('\n')}

距離是到現有線段的幾何缺口，未扣車道半寬，並非道路里程或可通行證據。六站抵達點都在既有車道外；D-2須建立必要接駁路網、檢查碰撞淨空與連通，再開放。不能直接把nearestRoad當作導航終點，更不能為了就近道路挪動機構。

已知8個模型設定包絡交疊 ${overlaps.length} 組；六站園區保留範圍交疊 ${campusOverlaps.length} 組。其他18個唯一buildingId缺模型尺寸，不能推論無衝突。診所／慈祥、康健／康泰、美麗園／裕康美仍需按實際建物與入口核對，不合併。現有建築尺寸是遊戲尺寸，0.12縮尺下與真實占地不等價；建議D-2先決定維持0.12或改1單位=1公尺，所有物件必須用同一尺度，再檢查停車場及道路，不單獨壓扁X/Z或縮小據點來消除衝突。

## 本階段驗證與人工確認範圍

新增地理順序／行政區、建築中心與候選碰撞、入口及任務偏移、地圖縮放／平移一致性測試。這些驗證的是候選配置；正式場景仍使用舊資料，不能宣稱正式3D與候選同步已完成。Chrome開發頁結果、建置結果與未測項目記於DEVELOPMENT_LOG.md。

請人工確認六站候選位置與園區保留範圍，以及本期是否維持0.12縮尺。批准後才進D-2：用buildingId連結正式建築中心，更新入口／碰撞／停車／導航／任務／名稱／全域及小地圖、處理必要道路與地景，再執行實際駕駛驗收。本階段不修改正式場景或開放新道路。
`);
console.log(JSON.stringify({
  candidates: previewRows.length,
  modelEnvelopes: envelopes.length,
  modelEnvelopeOverlaps: overlaps.length,
  noCandidate: summary.noUsableCandidate.length,
  distancePairs: distancePairs.length,
  files: [`${folder}/phase-d1-preview.svg`, `${folder}/phase-d1-report.md`, `${folder}/phase-d1-report.json`],
}, null, 2));

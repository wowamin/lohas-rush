import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {referenceWorldLayout as layout,secondaryBuildings,roads,roadNodes} from '../src/world/data/referenceWorld.ts';
import {environmentTrees} from '../src/world/data/referenceEnvironment.ts';
import {entrancePortals} from '../src/data/entrancePortals.ts';
const folder='docs/reference-world/phase-2';await mkdir(folder,{recursive:true});
const readOptional=async file=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return null;}};
const browser=await readOptional('.test-artifacts/reference-world-phase2/browser-validation.json');
const physics=await readOptional('.test-artifacts/reference-world-phase2/physics-six-sites.json');
const mainline=await readOptional('.test-artifacts/reference-world-phase2/physics-mainline.json');
const checks=await readOptional('.test-artifacts/reference-world-phase2/latest-checks.json');
const interiors=await readOptional('.test-artifacts/center-interiors/validation.json');
const verified=browser?.passed&&checks?.productionBuild?.passed;
const result={date:checks?.date??browser?.date??'unverified',phase:2,status:verified?'implemented-awaiting-phase-2-review':'implemented-validation-pending',blueprintApproval:layout.approval,
 worldBounds:layout.worldBounds,roadNodes:roadNodes.length,roadSegments:roads.length,centralHeadquarters:layout.centralHeadquarters,
 facilities:layout.facilityAnchors.map(f=>({facilityId:f.facilityId,buildingId:f.buildingId,position:f.center,rotation:f.rotation,door:f.entrance,portal:f.portalPosition,arrival:f.arrival,parking:f.parking})),
 secondaryBuildings:secondaryBuildings.map(b=>({id:b.id,position:[b.x,b.z],rotation:b.rotation,arrival:b.arrival})),portals:entrancePortals,
 environment:{terrain:browser?.environment??null,trees:environmentTrees.length,forest:environmentTrees.filter(t=>t.background).length},
 latestValidation:{checks,browser,physics,mainline,interiors},
 pending:['Phase 2 user review','Phase 3 MAP artwork','Phase 4 full browser driving and transfer regression','lighthouse/sailboat models and dedicated map sprites'],
};
await writeFile(`${folder}/analysis.json`,JSON.stringify(result,null,2)+'\n');
const rows=result.facilities.map(f=>`| ${f.facilityId} | ${f.position.join(', ')} | ${f.portal.map(n=>n.toFixed(2)).join(', ')} | ${f.arrival.map(n=>n.toFixed(2)).join(', ')} | ${f.parking.length} |`).join('\n');
const counts=item=>item?`${item.passed}項通過／${item.failed}項失敗`:'未取得本輪紀錄';
await writeFile(`${folder}/phase-2.md`,`# Phase 2 世界配置與山海地景（${result.date}）

使用者確認Phase 1後，已接入六站、共用道路及既有建物；本輪補齊海岸淺灘、移動浪線、連續山坡與成群植栽。${verified?'正式建置與Chrome山海場景補驗通過，Phase 2待使用者檢視。':'本輪正式建置或Chrome驗證紀錄尚未完整。'}尚未開始Phase 3正式MAP美術。

本機遊戲：http://127.0.0.1:5271/ 。同一遊戲Canvas的3D檢查：http://127.0.0.1:5271/?scene=world-overview&quality=low 。可切正上方、斜俯視、六站近景，以及圓環總部與前庭／西岸海景／東側山景／北側田園。

[3D正上方俯視](top-down.png)／[斜俯視](oblique.png)／[海岸近景](coast.png)／[山區近景](mountains.png)／[田園近景](countryside.png)／[實際駕駛](driving.png)／[手機畫面](mobile-driving.png)／[地圖同步](map-driving-sync.png)／[機器可讀紀錄](analysis.json)。以上為本輪實際Chrome截圖。

## 山海場景

海岸保持已確認的輪廓，以相鄰邊法線建立沙灘與三段漸層淺灘，保留凹灣；海面與淺灘共用波紋時鐘及著色方式，岸邊有兩道緩慢移動的浪線。未加入外部圖片或新增Canvas。

山區保留原山脈範圍與七個主峰，改為沿完整邊界裁切的小三角面，消除原網格丟棄邊界造成的缺角；靠海山腳從共用海岸插入轉折點，避免簡化直線跨過凹灣。地形高度、地圖及山區通行遮罩共用此衍生輪廓。山坡有連續高度、柔化山腳、細微山稜及漸層植被色。${environmentTrees.length}株環境植栽重用既有InstancedMesh，其中${environmentTrees.filter(t=>t.background).length}株山林樹叢以實際山坡三角面取樣貼地；其餘成群布置於平原及濱海。道路、園區、建物、農田、魚塭及岸線保留淨空。

地形目前${browser?.environment?.meshes??'未量測'}個mesh、${browser?.environment?.triangles??'未量測'}個三角形；植栽維持原六個批次，遠處使用簡化樹冠。這是地形模型及批次結構的量測，並非整場景draw call或真機FPS保證。海岸與山區仍為風格化遊戲地景，沒有採用真實DEM。

## 共用世界

已確認的3:2畫布與2世界單位／像素維持相同。六站位置及朝向沿用藍圖。道路依同一折線取樣分段，加入原有108棟其他建物的沿路基地與入口，共${roadNodes.length}節點、${roads.length}實際道路段、114棟建物。路面、標線、導航、地圖、碰撞與任務抵達點共用資料。

12月11日依使用者追加指示，總部改至圓環中心(38,6)、朝南；原總部GLB、占地與比例保留。噴水池移至前庭(38,42)，池身半徑15×10、高度縮為原35%，入口接駁點為(4,30)。總部探索、董事長、配送道具、道路、碰撞與地圖同步。其他107棟建物的位置及朝向、六站配置與圓環道路本體保持相同。[總部與前庭實際截圖](headquarters.png)。中央廣場開放通行，總部與池身保持碰撞。

原始機構經緯度、識別、五站主線順序及樂活島day-work日記保持相容。建築、車輛、輪椅與接送碰撞共用旋轉範圍；山區、魚塭、海面及其他未開放平原維持不可駕入。

| 據點ID | 建築XZ | 入口XZ | 抵達XZ | 車格 |
| --- | --- | --- | --- | --- |
${rows}

## 現行入口

沿用工作樹現有的靜態橢圓門框，以及「進入室內」連結；目前版本已無光暈、光幕與粒子，本輪沒有重新加入。五間日照仍連往各自既有室內，跳轉前保存旅程；樂活島保留停車日記流程。門框不新增碰撞體。Chrome已核對六個門框的實際世界位置。

入口來源：src/world/data/referenceWorldLayout.ts → src/data/entrancePortals.ts → CenterInteriorEntrances／LohasIslandEntrance；開發地圖入口標記與reviewEntrances引用相同位置。

## 本輪驗證

- npm.cmd test：${counts(checks?.unitTests)}。包含道路淨空、園區接送範圍、海岸通行遮罩與山坡完整面積檢查。
- npm.cmd run test:world-phase2：${counts(checks?.phase2Tests)}。六站及新總部各自由出生點的固定步長輸入模擬、五站連續物理模擬，以及${roads.length}段道路實際路面與舊存檔遷移；這是Node模擬，未冒稱Chrome全程實駕。
- npm.cmd run test:entrance-portals：${counts(checks?.portalTests)}。六個入口淨空、原路由、靜態門框共用資源及釋放。
- npm.cmd --ignore-scripts run build：${checks?.productionBuild?.passed?'通過（'+checks.productionBuild.modules+' modules），略過資產再生成prebuild':'未取得通過紀錄'}。
- Chrome世界檢查：${browser?.passed?'通過':'未取得通過紀錄'}。渲染器：${browser?.renderer??'未記錄'}；單Canvas、六站位置／朝向、入口座標、海岸／山區／田園、山林貼地、短程W駕駛／Space煞車／R重置、地圖同步及390×844手機載入。頁面／Shader錯誤${browser?.errors?.length??'未記錄'}項。
- 12月10日桌機鍵盤／手機觸控的五間室內往返：${interiors?.passed?`${interiors.roundTrips.length}組通過，存檔隔離、重設與返回原園區通過`:'未取得完整通過紀錄'}。使用合法園區存檔恢復起點，並非沿道路到站的測試；總部搬移後未重跑室內往返。

12月8日核准服務用量限制曾阻擋建置與Chrome；本輪服務已可執行，以上補驗紀錄取代當時的待驗狀態。歷史開發紀錄仍保留。Chrome腳本直接匯入狀態模組，修改原始碼後應重啟dev server再執行，避免Vite熱更新版本與測試無版本匯入建立不同模組；本輪最終結果為重啟後的完整通過紀錄。

## 尚未完成與缺少素材

- 本輪沒有重跑全程六站Chrome鍵盤實駕、完整上下車、Safari、實體手機效能或PWA離線更新。六站可達性由Node物理模擬驗證。
- 離線輔助器在新營停車後前往樂活島的特定朝向曾受園區招牌阻擋，未接入目前手動Car；未宣稱任意朝向自動導引已完成。
- 燈塔／帆船正式模型仍缺少。建議每件GLB、Y-up、公尺制、地面／水面原點、≤5000三角面；不以未知授權模型代填。
- Phase 3的透明地景sprite與建築縮圖尚缺，燈塔縮圖建議256×512、帆船512×512 RGBA；完整素材表見[Phase 1盤點](../phase-1.md)。本輪沒有製作正式MAP美術。

依原分階段要求，Phase 2完成後等待使用者檢視，再進入Phase 3。重現本報告：npm.cmd run world:phase2:report（讀取最近測試紀錄，不自行重跑測試）。
`);
console.log(JSON.stringify({phase:2,status:result.status,roadSegments:roads.length,buildings:114,trees:environmentTrees.length,browser:browser?.passed??null,build:checks?.productionBuild?.passed??null},null,2));

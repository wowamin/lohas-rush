import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {referenceWorldLayout as layout,secondaryBuildings,roads,roadNodes} from '../src/world/data/referenceWorld.ts';
import {entrancePortals} from '../src/data/entrancePortals.ts';
const folder='docs/reference-world/phase-2';await mkdir(folder,{recursive:true});
const readOptional=async file=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return null;}};
const browser=await readOptional('.test-artifacts/reference-world-phase2/browser-validation.json');
const physics=await readOptional('.test-artifacts/reference-world-phase2/physics-six-sites.json');
const mainline=await readOptional('.test-artifacts/reference-world-phase2/physics-mainline.json');
const result={date:'2026-12-08',phase:2,status:'implemented-final-browser-and-build-verification-pending',blueprintApproval:layout.approval,
 worldBounds:layout.worldBounds,roadNodes:roadNodes.length,roadSegments:roads.length,
 facilities:layout.facilityAnchors.map(f=>({facilityId:f.facilityId,buildingId:f.buildingId,position:f.center,rotation:f.rotation,door:f.entrance,portal:f.portalPosition,arrival:f.arrival,parking:f.parking})),
 secondaryBuildings:secondaryBuildings.map(b=>({id:b.id,position:[b.x,b.z],rotation:b.rotation,arrival:b.arrival})),portals:entrancePortals,
 browserBeforePortalChange:browser,physicsBeforePortalChange:physics,mainlineBeforePortalChange:mainline,
 latestValidation:{typeScript:'passed',existingUnitTests:{passed:134,failed:0},portalUnitTests:{passed:2,failed:0},productionBuild:'pending',browserAfterPortalChange:'not-run'},
 block:{source:'automatic approval review',reason:'review could not complete due usage limit; not a determination that the action is unsafe',actionsNotExecuted:['npm.cmd --ignore-scripts run build','node tests/reference-world-phase2.browser.mjs']},
 pending:['latest production build and Chrome portal inspection','Phase 2 user review','Phase 3 MAP artwork','Phase 4 full browser driving and interaction regression','lighthouse/sailboat models and dedicated map sprites'],
};
await writeFile(`${folder}/analysis.json`,JSON.stringify(result,null,2)+'\n');
const rows=result.facilities.map(f=>`| ${f.facilityId} | ${f.position.join(', ')} | ${f.portal.map(n=>n.toFixed(2)).join(', ')} | ${f.arrival.map(n=>n.toFixed(2)).join(', ')} | ${f.parking.length} |`).join('\n');
await writeFile(`${folder}/phase-2.md`,`# Phase 2 世界配置與光暈入口（2026-12-08）

使用者已確認Phase 1，並追加「各據點入口改成光暈傳送門」。世界配置與入口程式已完成；最新正式建置與Chrome補驗仍待自動核准服務恢復，不能宣稱最終驗收完成。尚未開始Phase 3正式MAP美術。

本機遊戲：http://127.0.0.1:5263/ 。同一遊戲Canvas的3D檢查：http://127.0.0.1:5263/?scene=world-overview&quality=low 。可切正上方、斜俯視與六站近景。

[3D正上方俯視](top-down.png)／[斜俯視](oblique.png)／[實際駕駛](driving.png)／[地圖同步](map-driving-sync.png)／[機器可讀紀錄](analysis.json)。這些Chrome截圖拍攝於新增光暈傳送門之前，不能當作傳送門的目視驗收。

## 共用世界與保留項目

使用已確認的3:2畫布與2世界單位／像素；六站位置及朝向沿用藍圖。道路依同一折線取樣分段，加入原有108棟建物的沿路基地與入口，共${roadNodes.length}節點、${roads.length}實際道路段、114棟建物。路面、標線、導航、地圖、碰撞與任務抵達點共用資料，未恢復舊方格路網或雙環城市。

海岸、平原、山區、農田與魚塭依同一配置建立3D幾何；噴水池採已確認的橢圓占地。原始機構經緯度、識別、五站主線順序及樂活島day-work日記保持相容。建築碰撞包含旋轉後的局部範圍，車輛、輪椅與接送判定共同使用；鏡頭維持保守外接範圍。

| 據點ID | 建築XZ | 光暈入口XZ | 抵達XZ | 車格 |
| --- | --- | --- | --- | --- |
${rows}

## 光暈傳送門

五間日照的入口置於原門口前方3.2公尺的既有前庭，以脈動地面光圈、直立橢圓光幕與微光粒子標示。可點擊光門，或用原綠色提示的觸控／鍵盤連結進入既有室內；跳轉前保存旅程，不增加主線或修改室內存檔。光門不新增碰撞體，也不會自動強制傳送。

樂活島保留既有停車互動點與日記流程，使用相同光門標示；未建立未提供的樂活島室內。六個光門共用四份geometry與三份material，逐幀以ref更新，最後一個卸載後釋放資源，不新增Canvas或外部圖片。

入口來源：src/world/data/referenceWorldLayout.ts → src/data/entrancePortals.ts → CenterInteriorEntrances／LohasIslandEntrance；開發地圖入口標記與reviewEntrances引用相同位置。

## 實際觀察與限制

- 最新TypeScript檢查通過；既有134項及光門新增2項Node檢查通過，包含入口碰撞淨空、原室內路由、六個識別、共用資源與釋放。
- 新增光門前，Phase 2的5項檢查通過：全部道路中心線淨空與真正向上路面三角形、舊存檔保留進度回到新起點、六站分別由出生點的固定步長輸入模擬、五站連續物理模擬。它們是Node物理模擬，不是Chrome六站鍵盤實駕。
- 新增光門前，Chrome／RTX4060核對六棟實際模型位置與朝向、單一Canvas、330段路面、短程W駕駛／Space煞車／R重置與地圖座標；沒有頁面或Shader錯誤。六站全程Chrome實駕、完整上下車／室內、Safari／真機及PWA仍未重跑。
- 離線輔助器曾在新營停車後轉往樂活島的特定朝向碰到園區招牌；該輔助器未接入目前Car的手動駕駛。由出生點至樂活島模擬及原五站連續模擬通過，未宣稱任意停車朝向的自動導引已完整驗收。
- 最後一輪正式建置與Chrome重測被自動核准服務的使用額度限制阻擋，審查未完成，指令未執行；不是安全判定。最新光門效果未經瀏覽器目視確認。需要核准服務恢復後補驗。
- 燈塔／帆船正式模型與獨立地景／建築縮圖素材仍缺少；未將示意縮圖當作3D模型，未宣稱正式MAP美術完成。

依原分階段要求，待Phase 2補驗及使用者檢視後再進入Phase 3。重現本報告：npm.cmd run world:phase2:report。
`);
console.log(JSON.stringify({phase:2,roadSegments:roads.length,buildings:114,portals:entrancePortals.length,finalVerification:'pending-approval-service'},null,2));

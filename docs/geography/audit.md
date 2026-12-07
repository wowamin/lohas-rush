# P0 地理定位盤點與 Phase C 人工檢視

本輪P0最新交付見[第一階段／A–D報告](p0-stage1.md)：已核對部署DOM marker仍用舊配置，新增六站關聯物件候選與共用MapRenderer視窗控制。全域／區域／街區截圖供人工確認；正式場景同步等待E階段。

查核：2026-12-07（Asia/Taipei）。工作目錄與 Git 根目錄均為 `D:/lohas-rush`；起始工作樹乾淨，基準提交 `84bb515`。盤點對象是本機版本；未提供目前部署 URL，本輪沒有宣稱已比對線上部署、提交、推送或部署。未操作 `lohas_islands`。

## Phase D-1 後續狀態

2026-12-07補充：使用者提供「樂活集團版圖_20261102-01.jpg」並確認這是實際版圖位置。原圖與23個連線標籤已納入開發頁及[版圖對照紀錄](territory-reference.md)，作為實際服務分布依據。永夏居家圖示南區與現有新營座標有差異，使用者已確認採「新營區新北街204號1樓」；溪北辦公室待補地址座標；圖示基金會身分未明，保留已確認溪南辦公室的安南地址。本次沒有從圖示推定精確座標、比例或入口。

Phase D-1已建立開發用Original／Geographic Preview切換，但正式建築、地形、道路、碰撞、入口、停車、導航與任務位置尚未搬移；所有候選仍pending。預覽只用既有city.ts遊戲包絡資料建立AABB代理，並未量測模型網格。完整候選圖、尺度分析、近距機構與未確認項見[Phase D-1報告](phase-d1-report.md)及[俯視圖](phase-d1-preview.svg)。**目前停在D-1完成，等待使用者確認地圖、模型比例與空間配置；尚未進D-2。**

以下為Phase C定位盤點與人工檢視資料的歷史紀錄，不代表地理定位修復已上線。使用者提供的圖是方位參考，未將其輪廓或圓點數位化為真實地理資料。

## 溪南辦公室資料確認（同日最新更正）

使用者確認：**財團法人樂活基金會溪南辦公室，臺南市安南區海佃路四段17號，電話06-2651319、傳真06-2651310**。資料已寫入foundation-south及地址決定紀錄。座標表第2列永春街9號保留原始地址與經緯度，但用途改為source-record-only，不再生成現行溪南辦公室候選；未推定永春街為另一個現行辦公室，也未套用到遊戲總部。辦公室經緯度、入口及與安南日照共棟關係仍pending，不單由相同門牌直接採用或合併模型。

現行36筆查核紀錄有28個候選（27筆台南區界相符、1筆高雄市外）、8筆無可採用候選，包含僅留來源的舊地址。前一輪29個候選的統計已由本次更正取代。原始30筆座標快照沒有被修改；永春居家長照先前確認永春街9號的決定也保持原樣。正式場景仍停在Phase C。

## 使用者座標表更新（辦公室更正前的查核紀錄）

已唯讀讀取[指定原生試算表](https://docs.google.com/spreadsheets/d/1w2Ko5cQUQEu6OsjUrADfOFLd-_gT80gkjQHGEMNhtDQ/edit)「樂活集團機構聯絡表」A1:I31；30筆，來源修改時間2026-12-07T02:55:10.271Z。F欄是緯度、G欄是經度，投影入口一律用[經度,緯度]，保留完整原始數值與各列的F:G來源連結。H欄為地址查詢公式，不是數值座標的獨立查核。來源未明示CRS或原始地理編碼授權，記錄為使用者提供／WGS84近似預覽，不聲稱政府測量成果。原表沒有被修改。

原始快照`src/world/data/facility-coordinate-source.json`、使用者地址決定`facility-coordinate-decisions.json`、可重現匯入器`tools/apply-facility-coordinates.mjs`已保存。查核名冊由27筆增至36筆；增加基金會表列地址與8個看護中心資料，沒有新增場景、建築、任務或素材。基金會表列永春街9號與官網溪南辦公室海佃路四段17號分列，關係待核對，不擅自連結遊戲總部。

30筆來源中29筆成為候選：28筆台南候選均通過行政區套疊，含五間日照與樂活島；高雄秀傳位於高雄路竹，標示outside-tainan-scope，不移入台南，也不把台南區界以外解釋為投影錯誤。使用者已確認永春居家長照以官網「永春街9號」為準，故第4列金華路一段84巷5號的座標僅保留在providedCoordinate，coordinate與候選XZ維持null；未借用基金會同門牌座標，也未合併建築。連同6筆未獲來源座標的原有紀錄，共7筆沒有可採用候選。所有場景定位仍為pending，數值／行政區核對不等同搬移核准。

新營日照與住宿兩筆來源數值完全相同，候選XZ亦相同，持續共用buildingId=xinying；相鄰門牌均獨立。樂活島候選改為表列`120.1598117,22.9768145`→約`(-1217.58,844.52)`；舊政府建築參考保存在coordinateHistory，沒有混用、平均或刪除證據。五站候選XZ及來源見[更新比對表](facility-comparison.md)。

下列初次盤點的原因與現況描述仍適用；涉及「當時26筆缺座標／僅一個候選」之資料準備記錄，以本節及現行比對表為準。正式場景目前沒有採用本輪候選。

## 查核結果與原因

| 項目 | 已觀察證據／原因 | 受影響檔案 | 修正方案與階段 |
|---|---|---|---|
| 台南外輪廓 | 已存在國土測繪中心 `COUNTY_MOI_1140318.gml` 衍生資料，原始9,824點；不是手繪。EPSG:3824原始資料、公尺投影與10m簡化來源均有紀錄 | `public/data/tainan/boundary.geojson`、`sources.json`、`src/data/geography/tainanBoundary.ts`、`tools/prepare-tainan-boundary.py` | B重用與查核既有資料，不重複生成。D才考慮更新外輪廓版本；不稱既有快照為最新版本 |
| 行政區 | 原程式沒有37區地理圖層；`northwest/northeast/far-south`是虛構遊戲街區，不能用於行政區驗證 | `centerCampuses.ts`、`streetGrid.ts`、`planning/districtConfig.ts` | B取得官方37區GeoJSON，C以點在多邊形內判定；保留來源CRS與所有環 |
| 五間日照 | `centerCampuses.ts`明寫與真實地理無關，五站為人工座標；`locations.ts`也寫遊戲座標不代表真實位置。位置沒有經緯度輸入，故真實外輪廓無法讓它們自動定位正確 | `centerCampuses.ts`、`cityGenerator.ts`、`buildingLots.ts`、`locations.ts`、`city.ts` | C逐站比對，精確經緯度不足保持pending。D以確認過的地理座標放置既有模型，不再為環路移動據點 |
| 樂活島 | `islandSite=(-1080,900)`是濱海遊戲配置，`lohasIsland.ts`經緯度為null/pending。官方區界套疊現況為南區；政府同門牌建築參考點為安平區 | `tainanWorld.ts`、`lohasIsland.ts`、`services.ts` | C保留現況與有來源候選並畫連線，仍待人工確認。D才採用已核對的建築／入口位置 |
| 機構與建築識別 | 多數機構只有舊`id`；樂活島已有facilityId/buildingId/assetId。中央住宿服務明寫虛構，不能逕自改認為新營住宿 | `services.ts`、`city.ts`、`explorationLocations.ts` | C建立36筆獨立facilityId查核名冊與唯讀buildingId介接。新營同門牌服務共用現有xinying；其他門牌不合併。正式資料遷移留D/E |
| 投影與原點 | 原程式已以EPSG:3826公尺轉XZ且兩軸同縮尺，未發現任意拉伸；但經緯度投影只有Python離線工具，沒有可供機構使用的TS入口 | `tainanWorld.ts`、`prepare-tainan-boundary.py` | B新增唯一TS投影與世界轉換，原`toWorld`改為同函式別名，數值與現有場景保持完全相同 |
| 全域／小地圖 | `RouteMap.tsx`全域、市區、小圖用同一XZ資料；原點／縮尺相同。顯示錯誤據點的原因是來源配置錯誤，未發現另一組反轉軸 | `RouteMap.tsx`、`NavigationRoute.tsx` | C檢查共用轉換與上北下南；E等核准位置更新後再同步正式地圖 |
| 海岸／陸海 | `westernEdge`取得西側行政包絡，`coastGuide`／`seaPolygon`沿此生成示意沙岸與海面，資料本身明寫不是海岸遮罩。不可據此保證港區、水道、漁光島細節 | `tainanWorld.ts`、`game/geography/terrainModel.ts`、`RouteMap.tsx` | C用中性背景呈現未知陸海，不用所有行政界畫海岸，不把市界外全塗海。D需獨立合法海岸／陸海資料才能修正正式海面 |
| 山區／農田 | 東側X>800開始風格化抬升，無DEM；田與魚塭為人工場景配置 | `terrainModel.ts`、`terrainHeight`、`environmentTrees` | 方向符合西平原／東山區的風格化安排，不能稱真實高程。D保留低面數，不擅自以行政區作山界 |
| 比例 | 地理縮尺0.12；1遊戲單位對應8.333投影公尺，但模型／道路／車輛仍是既有遊戲尺寸，並非按同地理比例縮小的實測尺寸 | `worldConfig.ts`、模型尺寸、道路寬度、`serviceVan.ts` | C揭露尺度差異；D須一起檢查模型包絡、停車場、碰撞與海岸淨空，不能只替換座標就宣稱不重疊或不入海 |
| 道路／可通行 | 路網為環路、方格與濱海聯外路；可通行是±720、濱海12單位走廊及島園區，整個真實台南未開放 | `roadNetwork.ts`、`streetGrid.ts`、`cityExpansion.ts`、`insideOpenedArea` | 保留可用道路，E只做必要據點連接，不讓真實位置遷就既有路網；Debug Map區域只是碰撞前範圍 |
| 碰撞／入口／停車／任務 | 建築AABB由`city.ts`座標建立；園區fixtures、車格使用campusPoint；日照任務抵達偏移40、半徑4，探索有發現及互動範圍；室內入口用local偏移 | `collisionSystem.ts`、`centerCampuses.ts`、`lohasIsland.ts`、`CenterInteriorEntrances.tsx`、`features/dahe/centers.ts`、`missionSystem.ts`、`explorationLocations.ts` | C顯示實際資料的包絡、AABB、入口、車格及觸發圈；E以buildingId綁定已核准定位同步搬移、檢查車輛2.45安全半徑 |
| 出生／重置／導航／存檔 | SPAWN=(0,32)；導航讀roadNode與nearestRoadNode；存檔位置由可通行與碰撞判斷。據點分散後舊路網可能無法到達 | `roadNetwork.ts`、`stores/game.ts`、`progress/persistence.ts`、`NavigationRoute.tsx`、`vehicle/passengerTransfer.ts` | 保留五站順序與樂活島支線及既有日記ID，E才檢查路網連通與安全重置／舊存檔遷移；本輪未改存檔版本 |

### 套疊實際行政區

| 據點 | 現況XZ | 現況套疊行政區 | 官網地址行政區 |
|---|---|---|---|
| 永春大和 | -308,-228 | 安南 | 北區 |
| 樂活安南 | 308,-228 | 新市 | 安南 |
| 七股龍山 | -308,196 | 永康 | 七股 |
| 七股義合 | 308,196 | 新化 | 七股 |
| 新營 | 0,356 | 永康 | 新營 |
| 樂活島 | -1080,900 | 南區 | 安平 |

表格是本機原有世界座標對官方區界的計算結果，並非以地名猜測；區界快照不同造成的局部邊線差異仍須在細節視圖檢視。

## Phase B 資料、授權及座標

外輪廓重用[官方資料集7442](https://data.gov.tw/dataset/7442)的既有快照，保留2026-12-04來源紀錄，本輪2026-12-07重新審閱。新增區界取自[國土測繪中心官方下載頁](https://maps.nlsc.gov.tw/pro/download.jsp)的[鄉鎮市區界線](https://data.gov.tw/dataset/7441)，實際壓縮檔內為`TOWN_MOI_1120317.shp`，不是把下載日期當資料版本。依[政府資料開放授權條款第1版](https://data.gov.tw/license)篩選台南37區，完整保留各Polygon/MultiPolygon與內外環，未簡化；顯名、查核日、PRJ及檔案雜湊見`src/world/geo/district-sources.json`。下載壓縮檔另含單一馬家三和村修正檔，轉換器明確選取全國TOWN_MOI主檔，並驗證37區。

GeoJSON座標為`[longitude,latitude]`，原始CRS為EPSG:3824（TWD97經緯度），未冒稱RFC7946 WGS84。WGS84機構點位可經`geographicToWorld`→GRS80 TM2（EPSG:3826）→XZ；WGS84與TWD97之間使用水平同值近似，未實作歷元／格網改正，不作測量用途。候選來源PDF沒有明示CRS，僅以WGS84近似預覽並保持pending。

```text
origin: EPSG:3826 E=174000, N=2549000
X=(E-174000)*0.12，東為正
Z=(2549000-N)*0.12，南為正
Y獨立代表高度；不拿緯度作高度，不改既有模型高度
```

原`toWorld`、3D輪廓及正式全域／小地圖的輪廓持續使用同一TM2→XZ函式；Debug Map、候選機構、區界與靜態比對圖亦使用同一入口。正式據點尚未採用候選轉換結果；這是D的核准後工作。三個政府地標的固定投影基準由獨立`proj4js@2.12.1`計算，誤差門檻0.02投影公尺；該門檻只衡量投影演算法，不代表來源點位或大地基準精度。

地址以[樂活官網](https://happy-life-group.com/)與機構頁／官方聯絡目錄為主；未匯入內部文件或其它專案素材。官網沒有宣告圖片／模型的開放授權，本輪只記錄地址事實、來源URL與SHA-256，沒有下載照片當遊戲資產。新營日照5樓與住宿2–4樓同為武昌街8號，與使用者指示一致。樂活太陽花依使用者明示停業排除，即使官網導覽還有連結也不新增現行據點。

官網地圖的`!2d/!3d`是視窗中心，未當作機構經緯度；康健／康泰及美麗園／裕康美的視窗中心甚至相同，不能由此合併門牌。缺少精確來源的26筆原始座標與候選XZ均為null/pending。樂活島唯一候選取自115.03.05[政府避難處所名冊](https://w3fs.tainan.gov.tw/Download.ashx?n=6YG%2F6Zuj5pS25a656JmV5omA5LiA6Ka96KGoLTExNS4wMy4wNS5wZGY%3D&u=LzAwMS9VcGxvYWQvMTc3L3JlbGZpbGUvMTk1MjIvODgwMTE2Ny80NzY3NzQyMy02MDRiLTQ1OTAtOWM5Ny1jOTQ1MDdjMGJmYTAucGRm#page=12)第12頁SD708-0006，門牌與官網相符，原資料`120.15996,22.97692`，候選XZ約`-1215.75,843.13`；歷年參考位置有差異，且尚未確認入口，仍是pending。PDF未另宣告開放授權，本輪只引用地點事實，不重製文件、圖像或地圖。

## Phase C 交付與人工確認範圍

- [完整定位比對表](facility-comparison.md)、[CSV](facility-comparison.csv)、[JSON](facility-comparison.json)：36筆，正式場景全部pending；含唯一facilityId、buildingId、官網／表列地址、現況／候選XZ、實際／預期行政區與來源。JSON保留30筆原始經緯度、列號、候選來源／精度／授權註記、排除決定、歷史參考及原assetId。
- [全域俯視圖](overview.svg)、[現況道路／碰撞／觸發圖](current-layout.svg)：標示北方、官方行政界、現有配置與候選；圖中的建築為遊戲包絡，不是實測建築輪廓。
- 開發頁：`http://127.0.0.1:5231/?scene=debug-map`，可切換區界、名稱與ID、建築、碰撞、任務／探索範圍、道路、通行區、入口／車格與候選；可拖曳、縮放、選取據點、查來源並匯出JSON。正式版以編譯條件移除整個頁面、CSS與3.3MB區界資料，不增加正式HUD或PWA下載。

人工確認仍需核對候選位置、同棟／辦公室關係、樂活島建築與入口、尺度及海岸資料；未確認項目不視為核准。D-1只完成地圖／包絡預覽與尺度分析；D-2須在使用者確認後才採用定位並調整地形，後續道路／碰撞／入口／導航／任務及完整回歸不屬於本階段。

## 可重現與實測

```powershell
npm.cmd run test:geography
npm.cmd test
npm.cmd run geography:report
npm.cmd run geography:coordinates
# 既有prebuild會重新生成模型與貼圖；本輪遵守不重複生成資源，略過生命週期鉤子。
$env:npm_config_ignore_scripts='true'
npm.cmd run build
Remove-Item Env:npm_config_ignore_scripts
npm.cmd run dev -- --host 127.0.0.1 --port 5231 --strictPort
npm.cmd run test:geography:browser
# 另開終端啟動正式預覽
npm.cmd run preview -- --host 127.0.0.1 --port 5232 --strictPort
node tests/geography-production.browser.mjs
```

座標表更新後曾通過7項地理測試、正式建置及Chrome檢查；最新溪南辦公室更正增加第8項測試，驗證確認的地址／電話／傳真、舊候選排除及原始值保留。最近的建置、桌機1440×1000與390×844手機模擬結果見`.test-artifacts/geography-review/validation.json`及同目錄截圖，當輪確認37區／36筆紀錄／30筆來源／28候選。正式版隔離檢查為前一輪的`production-validation.json`，本輪未重跑；正式產物chunk雜湊與前輪相同。

初次盤點曾通過5項地理測試及132項原有測試；本輪沒有重跑132項。測試採headless Chrome／SwiftShader，不代表硬體GPU或真機。

本輪未重跑完整五站長程、樂活島全程支線、上下車／輪椅／室內互動、鏡頭全流程、Safari、真機、長時間效能及PWA離線更新。沒有執行搬移後驗收，不能宣稱所有機構已落於正確區、建築不入海、不重疊或新道路可達；現有測試通過僅代表保留配置未見回歸。正式版隔離驗證結果另記於`production-validation.json`。首次沙箱內dev因esbuild子程序EPERM失敗，允許本機子程序後dev啟動成功；不是地圖程式錯誤。

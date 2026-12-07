# P0 地理同步修復：第一階段交付

查核日期：2026-12-07，專案 D:/lohas-rush。此階段等待人工確認；正式場景未搬移、未部署。資料來源仍為原有 facility-review.json 與 Phase C 座標表，沒有新增第二份經緯度表。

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

部署網址查核：已以Chrome讀取部署頁，HTTP 200；五站DOM marker座標為 daihe=(-308,-228)、annan=(308,-228)、longshan=(-308,196)、yihe=(308,196)、xinying=(0,356)；島標記 translate(-1080 900)。部署入口資產 https://wowamin.github.io/lohas-rush/assets/index-njjxCE4y.js。證據保存於 .test-artifacts/geography-review/deployment-audit.json。這可驗證部署輸出，不代表遠端原始碼逐檔相同。

## 雙地圖架構盤點與 A–D 統一預覽

正式RouteMap只有一份locations與roads，global/city分支改viewBox、CSS百分比與部分可見圖層；未找到第二份機構經緯度表。兩模式共用的建築來源仍是虛擬配置，並非已完成地理場景。這與「兩套獨立座標資料」不同，E階段應更正原有資料流。

已把DebugMap原有SVG縮放／拖曳抽入MapRenderer.tsx，沒有新增另一套地理投影。mapViewport.ts只負責世界座標與視窗正反投影。全域、區域、街區在同一SVG上切換view.size與center；marker、建築包絡、任務圈與道路端點不變。連續滾輪以游標世界位置為錨點，按鈕以所選據點為中心；可回到現有玩家、點選據點及恢復台南全域。玩家標記直接訂閱既有useGame座標。道路從正式roadNetwork.ts讀取，不生成裝飾路段，也不將候選接駁顯示為已開放。原有虛擬配置保留在Original開發對照，沒有移入候選據點。

人工確認用截圖：[全域](../../.test-artifacts/geography-review/unified-world.png)、[區域](../../.test-artifacts/geography-review/unified-region.png)、[街區](../../.test-artifacts/geography-review/unified-block.png)。三圖使用同一所選據點與資料，只改視窗尺度；[原有3D包絡候選視窗](../../.test-artifacts/geography-review/desktop-overview.png)供局部模型配置核對。互動位置：http://127.0.0.1:5231/?scene=debug-map ，選Geographic Preview。

新增tests/map-preview.browser.mjs驗證三種縮放反投影、道路與3D來源逐端點比對（跨JS引擎容差1e-9）、拖曳／連續縮放後marker世界座標不變、點選對焦、模擬玩家telemetry與回到玩家。模擬telemetry不當作實際駕駛測試。正式RouteMap與正式模型未切換到候選，需人工確認後於E階段一次同步；F階段才驗證搬移後實際駕車可達。

## 六個主要據點：原始經緯度與世界座標

統一原點EPSG:3826 E=174000、N=2549000；每投影公尺0.12遊戲單位；Y暫沿用地面0。WGS84至TWD97沿用既有水平近似，非測量級坐標。精確值及來源連結保存在既有facility-review.json；下表僅為輸出，不能反向當作新資料來源。

| 據點 / buildingId | 經度 | 緯度 | 正式現況 X,Z | 候選 X,Z | 候選行政區 | 查核狀態 |
|---|---:|---:|---|---|---|---|
| 永春大和日照中心 / daihe | 120.1895123 | 23.0156294 | -308, -228 | -849.28, 330.77 | 北區 | user-provided-pending-map-review / pending |
| 樂活安南日照中心 / annan | 120.1715616 | 23.0489813 | 308, -228 | -1067.58, -113.68 | 安南區 | user-provided-pending-map-review / pending |
| 樂活七股龍山日照中心 / longshan | 120.1294596 | 23.1354187 | -308, 196 | -1578.5, -1265.36 | 七股區 | user-provided-pending-map-review / pending |
| 樂活七股義合日照中心 / yihe | 120.149726 | 23.108009 | 308, 196 | -1331.55, -899.64 | 七股區 | user-provided-pending-map-review / pending |
| 樂活新營日照中心 / xinying | 120.3155092 | 23.3062492 | 0, 356 | 718.73, -3523.33 | 新營區 | user-provided-pending-map-review / pending |
| 樂活島日間作業設施 / yuguang-community-center | 120.1598117 | 22.9768145 | -1080, 900 | -1217.58, 844.52 | 安平區 | user-provided-pending-map-review / pending |

## 俯視圖、候選配置與道路問題

[修正後候選俯視圖](phase-d1-preview.svg)包含六站標籤引導線、27筆台南候選、建築與園區保留範圍；沒有繪製未完成的可通行路線。[機器可讀配置](phase-d1-report.json)的candidatePlacements包含六站worldPosition、原建築碰撞框、入口、停車、觸發器、園區占地與最近舊道路線段；全部由既有建築偏移及同一候選中心派生。開發頁?scene=debug-map切換Geographic Preview，再開啟碰撞、任務／探索觸發與入口停車圖層，可局部放大核對；3D視窗顯示既有遊戲AABB代理，未量測或重製模型網格。

| 據點 | 建築遊戲包絡 X×Z | 園區保留範圍 X×Z | 抵達點到最近舊道路中心線（遊戲單位） | 約投影公尺 | 導航狀態 |
|---|---|---|---:|---:|---|
| daihe | 14×12 | 96×86 | 209.28 | 1744 | 尚未接駁、未開放 |
| annan | 12×14 | 96×86 | 427.58 | 3563 | 尚未接駁、未開放 |
| longshan | 12×12 | 96×86 | 1106.09 | 9217 | 尚未接駁、未開放 |
| yihe | 12×12 | 96×86 | 725.59 | 6047 | 尚未接駁、未開放 |
| xinying | 14×14 | 96×86 | 2844.42 | 23704 | 尚未接駁、未開放 |
| lohas-island | 22.7×14.7 | 84×86 | 119.27 | 994 | 尚未接駁、未開放 |

距離是到現有線段的幾何缺口，未扣車道半寬，並非道路里程或可通行證據。六站抵達點都在既有車道外；D-2須建立必要接駁路網、檢查碰撞淨空與連通，再開放。不能直接把nearestRoad當作導航終點，更不能為了就近道路挪動機構。

已知8個模型設定包絡交疊 0 組；六站園區保留範圍交疊 0 組。其他18個唯一buildingId缺模型尺寸，不能推論無衝突。診所／慈祥、康健／康泰、美麗園／裕康美仍需按實際建物與入口核對，不合併。現有建築尺寸是遊戲尺寸，0.12縮尺下與真實占地不等價；建議D-2先決定維持0.12或改1單位=1公尺，所有物件必須用同一尺度，再檢查停車場及道路，不單獨壓扁X/Z或縮小據點來消除衝突。

## 本階段驗證與人工確認範圍

新增地理順序／行政區、建築中心與候選碰撞、入口及任務偏移、地圖縮放／平移一致性測試。這些驗證的是候選配置；正式場景仍使用舊資料，不能宣稱正式3D與候選同步已完成。Chrome開發頁結果、建置結果與未測項目記於DEVELOPMENT_LOG.md。

請人工確認六站候選位置與園區保留範圍，以及本期是否維持0.12縮尺。批准後才進D-2：用buildingId連結正式建築中心，更新入口／碰撞／停車／導航／任務／名稱／全域及小地圖、處理必要道路與地景，再執行實際駕駛驗收。本階段不修改正式場景或開放新道路。

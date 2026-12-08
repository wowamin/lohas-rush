# Reference Driven World — Phase 1（2026-12-08）

狀態：**待使用者確認，enabled=false**。本次只完成盤點、世界配置資料與2D預覽；正式遊戲未套用，尚未進入Phase 2。

- [完整原圖](../references/world-map-reference.png)（1536×1024，逐位元保留）
- [新版2D配置預覽](preview.svg)／[全部配置JSON](layout.json)／[計算結果](analysis.json)／[素材逐檔盤點](asset-inventory.json)
- 開發頁：`http://127.0.0.1:5261/?scene=reference-world`。執行 `npm.cmd run dev -- --host 127.0.0.1 --port 5261 --strictPort`。
- 重現報告：`npm.cmd run world:reference:report`；開發頁可切原圖／新配置／同畫布透明疊圖，縮放、拖曳、選站、查世界座標、切碰撞／入口／車格／觸發圈，匯出相同藍圖。
- 原圖SHA-256：`def0ce87c5b70ef5c9dafa7c35901c48b711f90026da6234457ce22b418d13e2`。

## 原圖拆解與世界物件對照

| 圖片元素 | 圖上位置與觀察 | 共用資料／後續使用 |
| --- | --- | --- |
| 海洋、海岸 | 西側深藍、東南淺藍；不規則四周海岸，西南狹窄沙灘 | coastline單一輪廓→海陸分層、3D地形、可通行邊界；不是台南行政界 |
| 平原 | 主要道路與六站均在草綠平原 | terrainRegions中央平原；未開放區域另建邊界 |
| 東側山區 | 右上起伏山脈向右下延伸，無通車路 | terrainRegions + mountainPeaks；既有低面數地景／InstancedMesh |
| 道路中心線 | 中央橢圓圓環、北側倒U、西南包圍龍山的迴路、右下彎道 | roadNodes／roadEdges.samples；Phase 2路面、標線、路口、導航共用 |
| 路口 | 圓環四個接點、北側橫路、左側T路口、南側T路口、右側T路口 | 共享node ID與端點，不用目測交會冒充圖論連接 |
| 噴水池 | 地面中心像素787,515；路環中心線半徑73×50像素 | roundabouts；池體60×40世界單位半徑，路寬48 |
| 六站 | 新營北、義合西北、安南東北、龍山西南、大和東南、樂活島更西南濱海 | facilityAnchors；既有buildingId／facilityId／missionId沿用 |
| 農田／魚塭 | 西北2塊、東北1塊、西南1塊農田；西側2×2魚塭 | ruralPlots；重用既有地景幾何與水材質 |
| 樹木與裝飾 | 草地散布圓樹冠、西南棕櫚、西岸燈塔、帆船、3間民宅 | vegetation／decorations；燈塔與帆船素材缺少，預覽標為placeholder |
| MAP介面 | 左上標題、右上按鈕、奶油白膠囊／任務號、左下北向、右下圖例 | SVG獨立分層；Phase 3正式美術與實際玩家標記 |

圖中「樂活島」錯誤重複編號3已改為「支線」，不改主線順序。原圖文字只是被分析的內容，不另增需求或任務。

## 統一座標與尺寸

現有geoProjection與drivingPhysics已採X東、Z南（車頭angle=0朝-Z）。本案採同方向。完整原圖畫布對應世界範圍X[-1536,1536]、Z[-1024,1024]，兩軸均**2世界單位／像素**，長寬比3:2。1世界單位作為1遊戲公尺，沿用現有車速／物理；原圖0–10km為插畫比例，不能當作真實距離。本案不呼叫經緯度投影、不修改TM2原點或原始經緯度。

所有描點只在referenceWorldLayout.ts記錄原圖完整畫布像素一次，再用referenceMapProjection正反轉換。依原圖地面底座中心估計，**手工定位不確定度約±6像素（±12遊戲公尺），不是已量測誤差**。沒有用標籤中心或屋頂中心定位。入口不能由插畫驗證，採既有模型局部入口及提議朝向；實際模型網格與入口仍需Phase 2檢查。

| 順序 | 據點 | 地面中心像素X,Y | U,V（表格四捨五入） | 新世界X,Z | 入口X,Z | 抵達X,Z | 車格 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 永春大和 | 1052, 714 | 0.68, 0.7 | 568, 404 | 560.59, 404.62 | 528.01, 403.31 | 4 |
| 2 | 樂活安南 | 1119, 464 | 0.73, 0.45 | 702, -96 | 697.34, -89.01 | 679.81, -62.72 | 4 |
| 3 | 樂活七股龍山 | 497, 712 | 0.32, 0.7 | -542, 400 | -542, 407.4 | -542, 440 | 6 |
| 4 | 樂活七股義合 | 467, 454 | 0.3, 0.44 | -602, -116 | -598.09, -109.72 | -580.85, -82.05 | 6 |
| 5 | 樂活新營 | 777, 271 | 0.51, 0.26 | 18, -482 | 16.55, -473.6 | 18, -442 | 4 |
| 支線 | 樂活島 | 351, 882 | 0.23, 0.86 | -834, 740 | -831.35, 729.23 | -802.08, 715.9 | 4 |

精確UV在analysis.json；頁面入口／抵達點顯示小數，資料保留完整精度。五站missionId沿用Location.id；分析中的mission-xxx只是既有reviewTriggers的除錯圈識別，沒有改寫主線。樂活島沿用lohas-island／yuguang-community-center／building-lohas-island／explore-lohas-island與舊探索存檔day-work。

### 入口與最小必要接駁：全部待確認

- **永春大和**：西側入口朝向彎道；原圖入口接駁被定位紅點與建物遮擋。接至daihe-tie，提議旋轉-90.99°；沿用既有接送U形迴路與4車格。
- **樂活安南**：南偏西入口接東側彎道；北側短彎道維持原圖可見終點。接至annan-tie，提議旋轉-33.69°；沿用既有接送U形迴路與4車格。
- **樂活七股龍山**：接南側彎曲道路；園區至外路之間未見清楚車道，需補接駁。接至longshan-tie，提議旋轉0°；沿用既有接送U形迴路與6車格。
- **樂活七股義合**：南偏東接西側路口；不延伸舊版方格街道。接至west-t，提議旋轉31.92°；沿用既有接送U形迴路與6車格。
- **樂活新營**：入口改朝南側橫路；重用模型局部入口，旋轉角待確認。接至xinying-tie，提議旋轉0°；沿用既有接送U形迴路與4車格。
- **樂活島**：東北向接南側聯外路；原圖被樂活島標籤遮住，支線最需確認。接至island-tie，提議旋轉127.05°；沿用既有接送U形迴路與4車格。

粉色虛線只是提案，未把遮蔽部分當成確定道路。每站保留接送U形迴車的五個節點，用兩端短連接接到同一可見主路節點；36段接駁均status=proposal。使用者確認之前不得當作已開通道路或驅動正式導航。

## 道路拓撲與驗算

共50節點、24段描圖道路及36段待確認接駁。曲線以原圖取樣折線儲存，圓環四弧各16段，共享四個環口；不增加穿越噴水池的捷徑，不回復舊方格道路或多重城市環路。路寬52世界單位（原圖26像素），圓環48，既有接送支路12。後續平滑必須產生同一份取樣供3D與MAP使用，不能各自重算不同曲線。

| 路段 | 共享端點 | 取樣點數 | 世界路寬 |
| --- | --- | --- | --- |
| roundabout-0 | ring-n → ring-e | 17 | 48 |
| roundabout-1 | ring-e → ring-s | 17 | 48 |
| roundabout-2 | ring-s → ring-w | 17 | 48 |
| roundabout-3 | ring-w → ring-n | 17 | 48 |
| north-spine | ring-n → north-t | 3 | 52 |
| north-bar-east | north-t → xinying-tie | 2 | 52 |
| north-bar-west | xinying-tie → north-west-t | 2 | 52 |
| north-bend | north-west-t → north-tip | 5 | 52 |
| north-west-spine | north-west-t → west-cross | 2 | 52 |
| west-arm | ring-w → west-cross | 2 | 52 |
| yihe-front | west-cross → west-t | 2 | 52 |
| west-leg | west-t → south-west-t | 2 | 52 |
| longshan-west-loop | south-west-t → island-tie | 10 | 52 |
| south-coast-west | island-tie → longshan-tie | 2 | 52 |
| south-coast-east | longshan-tie → longshan-east | 6 | 52 |
| longshan-east-loop | south-west-t → longshan-east | 6 | 52 |
| south-spine | ring-s → south-t | 2 | 52 |
| south-bar-west | longshan-east → south-t | 2 | 52 |
| south-bar-east | south-t → south-east | 4 | 52 |
| daihe-west-bend | south-east → daihe-tie | 3 | 52 |
| east-bend | daihe-tie → annan-tie | 5 | 52 |
| east-arm | ring-e → east-t | 2 | 52 |
| annan-front | east-t → annan-tie | 2 | 52 |
| annan-north-bend | east-t → annan-tip | 5 | 52 |

- 端點／ID檢查：0項錯誤。
- 加入接駁提案後，由出生點到六站抵達節點：6/6圖論連通。
- 排除提案後，六個園區抵達節點：0/6可達；這明確表示入口尚未獲確認，不能宣稱六站已可駕駛。
- 每3世界單位取樣：道路中心線離開草案海岸輪廓0段；道路半寬+2.45車輛半徑與六棟既有設定占地的保守檢查0處衝突。
- 以上只檢查六棟設定占地，不含實際網格、植栽、園區家具、坡面與其他建築；也不是掃掠碰撞或實際駕駛測試。

## 現有架構與預計修改檔案

現況為React18／TypeScript／Vite6／Three0.175／React Three Fiber8／Zustand5，node_modules已存在，無需重裝。正式資料流為centerCampuses→generatedCity／locations→city建物／碰撞、模型、RouteMap、導航、任務與探索。roadNetwork包含舊雙環、方格街與擴建道路；tainanWorld則是真實行政輪廓，和本次虛擬插畫不同，不能混用。既有MapArtPreview只是舊位置美術示意；本次新增獨立DEV藍圖，沿用src/world資料／系統分層，未另建正式世界。

| 階段 | 檔案 | 用途 |
| --- | --- | --- |
| 本次新增 | src/world/data/referenceWorldLayout.ts | 唯一候選配置；所有派生入口、停車、觸發、碰撞與路圖由此讀取 |
| 本次新增 | src/world/geo/referenceMapProjection.ts | 完整畫布正反投影，與地理投影分開 |
| 本次新增 | src/world/systems/referenceWorldReview.ts | 草案路網查核、明確區分提案可達性 |
| 本次新增 | src/world/debug/ReferenceWorldMap.tsx、ReferenceWorldPreview.tsx、reference-world-preview.css | 同元件產出靜態SVG與DEV互動疊圖 |
| 本次修改 | src/main.tsx、package.json | DEV lazy入口及報告／測試指令，不改正式App分支 |
| 本次新增 | tools/reference-world-report.mjs、tests/reference-world.test.mjs、tests/reference-world.browser.mjs | 可重現報告、投影／拓撲／隔離驗證 |
| 本次新增／更新 | docs/references、docs/reference-world、README.md、DEVELOPMENT_LOG.md | 原圖、盤點、預覽與驗證紀錄 |
| Phase 2待確認 | src/data/centerCampuses.ts、cityExpansion.ts、roadNetwork.ts、city.ts、buildingLots.ts、streetGrid.ts | 用已確認配置取代舊路網及重新安排其他建物；只一份正式資料 |
| Phase 2待確認 | src/data/geography/tainanWorld.ts、src/game/geography/terrainModel.ts、TainanEnvironment.tsx | 虛擬海岸／山區、開放區域與道路邊界 |
| Phase 2待確認 | src/data/lohasIsland.ts、explorationLocations.ts、src/world/data/buildings.ts、src/game/collision/collisionSystem.ts | 移動後入口、園區、碰撞、探索同步；保持原識別與紀錄 |
| Phase 2待確認 | src/game/City.tsx、StaticScenery.tsx、NavigationRoute.tsx、rendering/Vegetation.tsx | 依新路圖建立實際路面與景物；共用模型、材質與InstancedMesh |
| Phase 3待確認 | src/game/RouteMap.tsx、route-map.css；本次DEV疊圖 | 正式分層MAP、小地圖、玩家telemetry、縮放拖曳；不載入第二個即時3D世界 |
| Phase 4 | 相關回歸測試、README.md、DEVELOPMENT_LOG.md | 六站實駕、碰撞、任務、鏡頭、上下車／室內與存檔回歸 |

108棟非六站既有建物不在插畫具名配置中，包含總部／其他服務點、虛構店家與住宅；逐一列於analysis.json。Phase 2必須保留其ID並安排新基地與可達入口，不能直接帶入舊座標，否則會與中央圓環／新道路衝突。本次沒有移動或刪除它們。

## 素材盤點與缺口

public/assets共31個檔案（含說明、解碼器與報告），完整路徑／大小／SHA-256見asset-inventory.json。含17張WebP（15張地表PBR貼圖＋2張診所品牌圖）、3個GLB（原車輛／最佳化車輛／最佳化總部）、1個HDR；不是一套海岸／農田／山脈透明sprite圖集。public另有總部原始GLB與輪椅角色GLB，art有總部LOD／Blender來源及參考圖，均保留不重生。

| 素材 | 盤點實況與重用位置 | 缺口／若需提供的規格 |
| --- | --- | --- |
| 六站3D建築 | DaiheCenterBuilding、AnnanCenterBuilding、QiguCenterBuilding（2棟）、XinyingCenterBuilding、LohasIslandBuilding；程序模型已存在，樂活島GLB為null | 直接沿用，不以2D縮圖取代3D或碰撞 |
| 海洋／海岸／山區／農田／魚塭 | terrainModel.ts程序地景、既有water與grass材質、15張PBR地表貼圖 | 缺獨立手繪sprite；Phase 2可重用程序幾何，Phase 3正式美術需確認 |
| 樹木／草叢／棕櫚 | Vegetation.tsx既有共用geometry與InstancedMesh | 可重用，未找到獨立透明圖集 |
| 六站地圖縮圖 | 尚無快取正規縮圖，預覽是SVG placeholder | 建議由既有模型離線匯出512×512 RGBA PNG/WebP，6個；須保留地面錨點metadata |
| 海岸／平原／山區地圖美術 | 缺獨立透明地景圖層 | 建議1536×1024 RGBA PNG/WebP分層、與原圖同畫布；不得含道路／標籤／定位紅點 |
| 樹木／草叢／農田／魚塭地圖圖集 | 缺獨立PNG/WebP sprite | 建議樹256×256、草叢128×128、農田／魚塭512×256 RGBA，提供底部地面錨點 |
| 燈塔／帆船 | 未找到對應正式3D模型；SVG placeholder | 若提供：GLB、Y-up、公尺制、地面／水面原點，建議每件≤5000三角面；MAP縮圖256×512／512×512 RGBA |
| 一般民宅 | 既有住宅／fallback建築可重用 | 圖上三間民宅為虛構裝飾，不逕自改認任何機構 |

缺少素材維持placeholder並等待使用者提供或確認沿用程序美術。未呼叫圖像生成、未重生既有模型或貼圖，未宣稱正式美術完成。

## 驗證範圍與確認點

本報告由同一TS配置與同一SVG元件重現。實際執行的單元／Chrome／建置結果另見[驗證紀錄](validation.md)。本次不驗收3D世界、實際玩家位置同步、六站實駕、完整碰撞、主線全程或PWA離線；相應3D俯視／駕駛截圖尚未產生，不以2D預覽冒充。

請確認六站地面位置、入口朝向、粉色接駁（尤其樂活島／龍山）、2世界單位／像素尺度與原圖橢圓圓環。確認後才執行Phase 2，並完成其他既有建物配置及正式道路、碰撞、觸發器的共同資料接線。

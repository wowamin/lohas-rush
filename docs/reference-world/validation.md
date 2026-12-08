# Phase 1 驗證紀錄（2026-12-08）

目前狀態：Phase 1完成，等待使用者確認；正式遊戲未套用候選配置。

| 指令／檢查 | 實際結果 | 範圍 |
| --- | --- | --- |
| pwd、git status、git rev-parse | D:/lohas-rush，main，開始時工作樹乾淨 | 未修改lohas_islands；未提交／推送／部署 |
| npm.cmd run test:world-reference | 4/4通過 | 原圖雜湊、正反投影／比例／方向、六站原識別及新中心、入口／車格／17個觸發圈共同變換、圓環與路網提案可達性 |
| npm.cmd test | 133/133通過 | 既有駕駛／碰撞／相機／任務／園區／探索／角色／資產等邏輯與模型測試；不是本次新世界實駕 |
| npx.cmd tsc -b | 通過 | TypeScript型別檢查 |
| npm.cmd run world:reference:report | 通過 | 同一配置產出SVG、JSON、分析、31個素材逐檔盤點及108棟其他建物待安排清單 |
| npm.cmd --ignore-scripts run build | 通過，Vite 744 modules | 略過既有資產重生prebuild；依賴已存在，未重裝 |
| npm.cmd run dev -- --host 127.0.0.1 --port 5261 --strictPort | 成功啟動，HTTP預覽可讀 | 僅綁127.0.0.1 |
| npm.cmd run test:world-reference:browser | Chrome桌機1600×1100、手機模擬390×844通過 | 六站世界座標／主線編號／支線、24段描圖路與36段提案、碰撞圖層、6入口／28車格／17觸發圈、縮放／拖曳／復位、0–100%參考疊圖、鍵盤選站、JSON匯出 |
| 預覽狀態隔離 | 通過 | 0個Canvas、不載入遊戲／探索store、不寫任何localStorage、不變更既有存檔，0個頁面錯誤、無頁面橫向溢出 |
| 正式建置靜態隔離檢查 | 通過 | dist不含ReferenceWorld程式、CSS、參考圖或草案資料；本次未另外開正式版瀏覽器做完整遊戲回歸 |
| 179個既有檔案SHA-256比對 | 通過 | 僅src/main.tsx與package.json變更；31個public/assets檔案、package-lock.json、正式世界資料／模型／原始地理來源皆相同 |

最終機器可讀結果見[validation.json](validation.json)。原圖不做正式地圖背景：只有Debug Overlay的獨立SVG image圖層可載入，正常新配置完全由分層SVG與候選世界資料生成。

首次開發伺服器與Chrome啟動遭沙箱spawn EPERM，經執行權限核准後成功。Chrome與Node數學函式產生約1e-13的末位差，匯出比較對數字採1e-8世界單位容差，其他欄位與ID逐值一致；未為通過測試修改實際位置。

已實際檢視[新版1536×1024預覽](preview.png)、[45%參考疊圖](overlay.png)及手機截圖。原始／桌機／手機／圖層截圖與測試暫存紀錄保存在`.test-artifacts/reference-world/`；可分享的預覽與疊圖另保存於本資料夾。

## 尚未驗證與缺少素材

- 新世界3D場景、道路網格、山海碰撞邊界、實際模型占地與園區家具碰撞：尚未實作／測試。
- 六站實際駕駛、即時玩家地圖同步、主線全程、第三人稱鏡頭、上下車／輪椅／室內及存檔遷移：未測試。
- 新世界3D正上方俯視與實際駕駛截圖：尚未產生；不以2D配置預覽代替。
- 真實手機、Safari、長時間效能與正式PWA離線更新：未測試。
- 專用海岸／平原／山區／植栽／農田／魚塭透明sprite、六站快取縮圖、燈塔／帆船正式模型尚缺。現有程序地景與建築可重用，正式素材規格見[報告](phase-1.md)。

配置中的6/6可達只表示**加入待確認接駁後的圖論連通**，不能當作六站實際可駕駛的驗收。依使用者要求停在Phase 1，等待位置、尺度、入口與接駁確認後再進入Phase 2。

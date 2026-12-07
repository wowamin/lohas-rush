import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { projectGeometry, polygonPath, boundsOf } from '../src/world/geo/worldBounds.ts';
import { compareFacilities } from '../src/world/systems/facilityPlacement.ts';
import { reviewBuildings, reviewCollisions, reviewTriggers } from '../src/world/data/buildings.ts';
import { roads, nodeById } from '../src/data/roadNetwork.ts';
import { geographyTransform } from '../src/world/data/worldConfig.ts';

const county = JSON.parse(await readFile('public/data/tainan/boundary.geojson', 'utf8'));
const towns = JSON.parse(await readFile('src/world/geo/tainan-districts.geojson', 'utf8'));
const districts = towns.features.map(f => { const polygons = projectGeometry(f.geometry, 'EPSG:3824'); return { name: f.properties.TOWNNAME, polygons, path: polygonPath(polygons) }; });
const rows = compareFacilities(districts);
const folder = 'docs/geography';
await mkdir(folder, { recursive: true });
const summary = { reviewRows: rows.length, sourceRows: rows.filter(r => r.sourceSheetRow !== null).length, candidateRows: rows.filter(r => r.candidate).length,
  tainanCandidates: rows.filter(r => r.candidate && r.scope === 'tainan').length, outsideTainanCandidates: rows.filter(r => r.candidate && r.scope === 'outside-tainan').length,
  noCandidate: rows.filter(r => !r.candidate).length, districtMatches: rows.filter(r => r.districtMatch === true).length };
const result = { checkedAt: '2026-12-07', phase: 'C-awaiting-human-review', humanApproved: false, summary, geographyTransform, rows };
await writeFile(`${folder}/facility-comparison.json`, JSON.stringify(result, null, 2) + '\n');
const fmt = p => p ? p.map(n => n.toFixed(2)).join(', ') : 'pending';
const rawCoordinate = r => r.providedCoordinate ?? r.coordinate;
const rawCoordinateText = r => { const c = rawCoordinate(r); return c ? `${c.longitude}, ${c.latitude}` : 'pending'; };
const candidateArea = r => r.scope === 'outside-tainan' ? `台南市外：${r.expectedCity}/${r.expectedDistrict}` : r.candidateDistricts.join('、') || 'pending';
const fields = r => [r.name, r.facilityId, r.buildingId, r.address ?? 'pending', r.providedAddress ?? 'pending', r.expectedDistrict ?? 'pending', fmt(r.current), r.currentDistricts.join('、') || 'pending', rawCoordinateText(r), fmt(r.candidate), candidateArea(r), r.addressComparison, r.coordinateStatus, 'pending', r.sourceSheetRow ?? 'pending', r.phone ?? '未提供', r.fax ?? '未提供', r.recordStatus ?? 'review', r.sourceUrl ?? 'pending', rawCoordinate(r)?.sourceUrl ?? 'pending'];
const headers = ['機構','facilityId','buildingId','查核地址','表列原始地址','地址行政區','現況 XZ','現況行政區','表列/來源 lon,lat','可檢視候選 XZ','候選行政區/範圍','地址比對','座標狀態','場景確認狀態','來源列','電話','傳真','紀錄用途','地址來源','座標來源'];
await writeFile(`${folder}/facility-comparison.csv`, '\uFEFF' + [headers, ...rows.map(fields)].map(row => row.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\r\n') + '\r\n');
await writeFile(`${folder}/facility-comparison.md`, `# 全部據點定位比對表

查核：2026-12-07（Asia/Taipei），Phase C。使用者提供座標表後更新；正式場景仍pending，尚未搬移。

來源：使用者提供的[原生Google試算表](https://docs.google.com/spreadsheets/d/1w2Ko5cQUQEu6OsjUrADfOFLd-_gT80gkjQHGEMNhtDQ/edit)，「樂活集團機構聯絡表」A1:I31，原始F欄為緯度、G欄為經度。本專案明確轉為[經度,緯度]；完整保留原數值、地址及來源列，原表保持唯讀。H欄是地址搜尋超連結，並不是獨立數值座標證據；CRS及原始地理編碼授權未在表中註明，僅以WGS84近似預覽，不宣稱測量精度。

共${summary.reviewRows}筆查核資料：30筆表列來源，${summary.candidateRows}筆可檢視候選，其中${summary.tainanCandidates}筆位於台南且行政區套疊相符、${summary.outsideTainanCandidates}筆高雄路竹在本期範圍外；${summary.noCandidate}筆沒有可採用候選（含僅留原始來源的舊地址）。所有場景定位仍待本輪比對圖人工確認。沒有新增任何模型或任務。太陽花繼續排除。

| ` + headers.join(' | ') + ' |\n|' + headers.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + fields(r).map(v => String(v).replaceAll('|','／')).join(' | ') + ' |').join('\n') + `

永春居家長照：使用者已確認以官網「永春街9號」為準。表列第4列金華路一段84巷5號的原始座標保留於providedCoordinate，**不產生此據點候選XZ**；沒有從基金會同門牌紀錄借用座標或合併建築。狀態為pending-coordinate-address-mismatch。

基金會溪南辦公室已由使用者確認：臺南市安南區海佃路四段17號，電話06-2651319、傳真06-2651310。座標表第2列永春街9號保留為source-record-only，不當作現行溪南辦公室候選，也未推定為另一個現行辦公室。海佃路17號雖與安南日照同門牌，精確座標、共棟與入口關係仍pending，未自行借用該點或合併建築。高雄秀傳以台南市外標示，不移入台南，不當作區界轉換錯誤。

樂活島本輪候選改用使用者表列120.1598117,22.9768145；原政府同門牌參考120.15996,22.97692保存在coordinateHistory供差異查核，不混用或平均。新營日照與住宿兩筆數值完全相同，共用xinying建築識別。797／799、532／536、1225／1225-1仍為獨立建築；共享／相鄰關係不由點位距離推定。

精確來源不足或來源地址不符者仍pending。官網iframe視窗中心不當作機構座標。現況行政區是原有XZ對官方區界的計算結果，不以遊戲district欄位代替。
`);

const polys = county.features.flatMap(f => projectGeometry(f.geometry, 'EPSG:3824'));
const b = boundsOf(polys.flat(2)), span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 400;
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
// Display-only rounding keeps exported SVGs small; every source vertex and ring
// is retained. Calculations and stored GeoJSON use the full original precision.
const displayPath = polygons => polygonPath(polygons.map(p => p.map(r => r.map(v => v.map(n => Number(n.toFixed(2)))))));
function overview(view, detail = false) {
  const [x, z, size] = view, sw = size / 1000, fs = size / 70;
  const rect = (v, fill, stroke) => `<rect x="${v.x-v.halfX}" y="${v.z-v.halfZ}" width="${v.halfX*2}" height="${v.halfZ*2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw*.4}"/>`;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="1100" viewBox="${view.join(' ')}"><title>Phase C 俯視除錯地圖，全部點位pending</title><rect x="${x}" y="${z}" width="${size}" height="${size}" fill="#e9e8e0"/><path d="${displayPath(polys)}" fill="#dce7d3" fill-rule="evenodd" stroke="#315447" stroke-width="${sw*2}"/>`,
    ...districts.map(d => `<path d="${displayPath(d.polygons)}" fill="none" stroke="#819779" stroke-width="${sw*.6}"><title>${d.name}</title></path>`),
    ...roads.map(r => { const a = nodeById.get(r.from).point, b = nodeById.get(r.to).point; return `<path d="M${a}L${b}" stroke="#b3bbb3" stroke-width="${r.width}" fill="none"/>`; }),
    ...reviewBuildings.map(v => rect(v, '#aba08d', '#73654c'))];
  if (detail) parts.push(...reviewCollisions.map(v => rect(v,'none','#d3424b')), ...reviewTriggers.map(t => `<circle cx="${t.position[0]}" cy="${t.position[1]}" r="${t.radius}" fill="none" stroke="#ab5eaa" stroke-width="${sw*.5}"/>`));
  for (const r of rows.filter(r => r.current && r.legacyId)) parts.push(`<circle cx="${r.current[0]}" cy="${r.current[1]}" r="${sw*4}" fill="#b25930"><title>${esc(r.facilityId)} 現況 ${fmt(r.current)}</title></circle>`);
  for (const r of rows.filter(r => r.candidate)) {
    const color = r.scope === 'outside-tainan' ? '#7d638a' : '#167c9f';
    if (r.current) parts.push(`<path d="M${r.current}L${r.candidate}" stroke="${color}" stroke-width="${sw}" stroke-dasharray="${sw*4} ${sw*4}"/>`);
    parts.push(`<circle cx="${r.candidate[0]}" cy="${r.candidate[1]}" r="${sw*5}" fill="none" stroke="${color}" stroke-width="${sw*1.5}"><title>${esc(r.name)} · ${esc(r.facilityId)} · ${candidateArea(r)} · pending</title></circle>`);
    if (r.missionOrder || r.facilityId === 'lohas-island') parts.push(`<text x="${r.candidate[0]+sw*8}" y="${r.candidate[1]}" font-size="${fs*.8}" fill="${color}">${esc(r.name)} · pending</text>`);
  }
  parts.push(`<g font-family="sans-serif" fill="#254837" font-size="${fs}"><text x="${x+size*.82}" y="${z+size*.08}">↑ 北 N</text><text x="${x+size*.03}" y="${z+size*.96}">棕色：現況；藍色空心：候選，pending · 2026-12-07</text><text x="${x+size*.03}" y="${z+size*.985}" font-size="${fs*.6}">內政部國土測繪中心 · 政府資料開放授權條款第1版 · 行政界非海岸</text></g></svg>`);
  return parts.join('');
}
await writeFile(`${folder}/overview.svg`, overview([b.minX-200,b.minZ-200,span]));
await writeFile(`${folder}/current-layout.svg`, overview([-1250,-850,2300],true));
console.log(JSON.stringify({summary, pending:rows.filter(r=>r.status==='pending').length, mainRoute:rows.filter(r=>r.missionOrder).map(r=>({id:r.facilityId,candidate:r.candidate,district:r.candidateDistricts,match:r.districtMatch})), output:folder},null,2));

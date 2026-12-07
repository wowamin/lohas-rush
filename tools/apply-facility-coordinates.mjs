// Apply the user-supplied Sheet snapshot to REVIEW metadata only.
// No game placement, asset, road, mission, save, or source Sheet is modified.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { validateLonLat } from '../src/world/geo/geoProjection.ts';

const folder = 'src/world/data';
const sourceText = await readFile(`${folder}/facility-coordinate-source.json`, 'utf8');
const source = JSON.parse(sourceText);
const facilities = JSON.parse(await readFile(`${folder}/facility-review.json`, 'utf8'));
const metadata = JSON.parse(await readFile(`${folder}/facility-sources.json`, 'utf8'));
const decisions = JSON.parse(await readFile(`${folder}/facility-coordinate-decisions.json`, 'utf8')).decisions;
// Explicit source row identities; do not fuzzy-match names or merge doors.
const ids = [
  'foundation-sheet-office','lohas-island','yongchun-home-care','yongxia-home-care',
  'yongchun-home-nursing','clinic','annan','yihe','longshan','xinying','daihe',
  'yongchun-nursing','wannian','cixiang','lanting','lohas-house','dongyuan',
  'kangjian','kangtai','yukangmei','meiliyuan','xinying-residential',
  'municipal-hospital-care-center','tainan-hospital-care-center','annan-hospital-care-center',
  'tainan-sinlau-care-center','madou-sinlau-care-center','kaohsiung-show-chwan-care-center',
  'yongkang-chimei-care-center','liuying-chimei-care-center',
];
if (source.rows.length !== ids.length || source.coordinateColumns.latitude !== 'F' || source.coordinateColumns.longitude !== 'G') throw new Error('Unexpected Sheet layout: recheck headers and row identities');
const seen = new Set();
for (const record of facilities) {
  record.providedAddress ??= null;
  record.addressComparison ??= 'not-provided';
  record.expectedCity ??= record.address?.startsWith('臺南市') ? '臺南市' : null;
  record.coordinateHistory ??= [];
  record.coordinateReviewNote ??= '';
  record.scope ??= record.expectedCity === '臺南市' ? 'tainan' : 'unknown';
  record.sourceSheetRow ??= null;
  record.providedCoordinate ??= null;
  record.addressDecision ??= null;
}
for (const row of source.rows) {
  if (!Number.isInteger(row.number) || seen.has(row.number) || row.sheetRow !== row.number + 1) throw new Error('Unexpected or duplicate Sheet row');
  seen.add(row.number);
  validateLonLat([row.longitude, row.latitude]);
  const facilityId = ids[row.number - 1];
  const address = row.rawAddress;
  const match = address.match(/^(臺南市|高雄市)([^區]+區)/);
  // The island row wraps its full address in parentheses.
  const islandAddress = address.match(/臺南市(安平區)/);
  const city = match?.[1] ?? (islandAddress ? '臺南市' : null);
  const district = match?.[2] ?? islandAddress?.[1];
  if (!city || !district) throw new Error(`Missing city/district in source row ${row.sheetRow}`);
  let f = facilities.find(f => f.facilityId === facilityId);
  if (!f) {
    f = { facilityId, name: row.name, buildingId: `site-${facilityId}`, legacyId: null, missionOrder: null,
      address, expectedDistrict: district, expectedCity: city, addressStatus: 'user-provided-pending-official-check',
      coordinate: null, coordinateStatus: 'pending', humanApproved: false, mapViewHint: null,
      sourceUrl: `${source.spreadsheetUrl}#gid=0&range=D${row.sheetRow}:E${row.sheetRow}`, checkedAt: source.readAt,
      note: '使用者表列據點，僅納入定位查核；未新增建築、醫院模型、任務或與虛構醫院建立對應。', coordinateHistory: [], addressDecision: null };
    facilities.push(f);
  }
  const coordinate = { longitude: row.longitude, latitude: row.latitude, crs: 'EPSG:4326',
    sourceUrl: `${source.spreadsheetUrl}#gid=0&range=F${row.sheetRow}:G${row.sheetRow}`,
    kind: 'user-provided-spreadsheet', license: source.license,
    precision: '完整保留表格數值；來源未明示CRS，以WGS84近似預覽；未宣稱測量精度或入口位置。' };
  if (f.coordinate && f.coordinate.kind !== coordinate.kind && !f.coordinateHistory.some(c => c.sourceUrl === f.coordinate.sourceUrl)) f.coordinateHistory.push(f.coordinate);
  f.coordinate = coordinate;
  f.providedCoordinate = coordinate;
  f.coordinateStatus = 'user-provided-pending-map-review';
  f.providedAddress = address;
  f.providedQueryAddress = row.queryAddress;
  f.providedMapsUrl = row.mapsUrl;
  f.sourceSheetRow = row.sheetRow;
  f.expectedCity = city;
  f.scope = city === '臺南市' ? 'tainan' : 'outside-tainan';
  f.humanApproved = false;
  f.addressComparison = f.addressStatus === 'official-verified' ? 'consistent-building-address' : 'pending-official-check';
  f.coordinateReviewNote = `使用者座標表第${row.sheetRow}列；${row.note || '未附定位備註'}。地圖連結由地址查詢產生，不是獨立的數值座標查核。`;
  if (facilityId === 'yongchun-home-care') {
    f.addressComparison = 'conflict';
    const decision = decisions.find(d => d.facilityId === facilityId);
    if (!decision || decision.address !== f.address || decision.providedCoordinateDisposition !== 'rejected-address-mismatch') throw new Error('Recheck user address decision');
    f.addressDecision = decision;
    f.coordinate = null;
    f.coordinateStatus = 'pending-coordinate-address-mismatch';
    f.coordinateReviewNote += '使用者已指定官網永春街9號為準；表列金華路座標僅留衝突證據，不作候選。永春街9號的機構精確座標仍pending，不借用基金會點位。';
  }
  if (facilityId === 'foundation-sheet-office') {
    f.addressComparison = 'pending-office-identity';
    f.coordinateReviewNote += '表列南區永春街9號與官網溪南辦公室海佃路四段17號為不同門牌；兩筆分列，與遊戲總部關係待確認。';
  }
  if (facilityId === 'lohas-island') f.note = '以使用者表列座標作本輪候選；舊政府建築參考點保存在coordinateHistory供比對。尚未採用為正式模型或入口位置。';
}
const officeDecision = decisions.find(d => d.facilityId === 'foundation-south');
if (officeDecision) {
  const office = facilities.find(f => f.facilityId === officeDecision.facilityId);
  const old = facilities.find(f => f.facilityId === 'foundation-sheet-office');
  if (!office || !old || office.address !== officeDecision.address) throw new Error('Recheck foundation office identity and address');
  Object.assign(office, { name: officeDecision.name, phone: officeDecision.phone, fax: officeDecision.fax,
    addressStatus: 'official-and-user-verified', addressComparison: 'user-confirmed-current-office', addressDecision: officeDecision,
    coordinate: null, coordinateStatus: 'pending-office-coordinate',
    note: officeDecision.note,
    coordinateReviewNote: '使用者確認溪南辦公室在安南區海佃路四段17號；不沿用永春街座標，不把同門牌直接視為已確認共棟或入口。' });
  Object.assign(old, { name: '樂活基金會（表列永春街地址；僅留來源紀錄）',
    coordinate: null, coordinateStatus: 'excluded-for-current-south-office', addressComparison: 'not-current-south-office',
    recordStatus: 'source-record-only', supersededByFacilityId: 'foundation-south', addressDecision: officeDecision,
    note: '此筆保留座標表第2列原值；使用者已確認溪南辦公室在海佃路四段17號。未證實永春街是否為登記處或其他辦公室，不當作另一個現行遊戲據點。',
    coordinateReviewNote: '永春街9號原座標僅供來源追蹤，不生成現行溪南辦公室候選。' });
}
if (new Set(facilities.map(f => f.facilityId)).size !== facilities.length) throw new Error('Duplicate facilityId');
const sourceEntry = { url: source.spreadsheetUrl, title: source.title, sheetTitle: source.sheetTitle, range: source.readRange,
  modifiedTime: source.modifiedTime, checkedAt: source.readAt, sha256: createHash('sha256').update(sourceText).digest('hex'),
  kind: 'user-provided-coordinate-sheet', license: source.license, rawCRS: source.declaredCRS,
  readOnly: true, coordinateOrder: 'source F=latitude, G=longitude; runtime [longitude,latitude]',
  notes: ['保留30筆完整數值與列號；沒有寫入Google Sheet', 'H欄是地址查詢公式，不是獨立座標證據', '僅補Phase C候選，不視為正式場景搬移核准'] };
metadata.sources = metadata.sources.filter(s => s.kind !== sourceEntry.kind);
metadata.sources.push(sourceEntry);
await writeFile(`${folder}/facility-review.json`, JSON.stringify(facilities, null, 2) + '\n');
await writeFile(`${folder}/facility-sources.json`, JSON.stringify(metadata, null, 2) + '\n');
console.log(JSON.stringify({reviewRows:facilities.length,sourceRows:seen.size,candidates:facilities.filter(f=>f.coordinate).length,addressConflicts:facilities.filter(f=>f.addressComparison==='conflict').map(f=>f.facilityId),outsideTainan:facilities.filter(f=>f.scope==='outside-tainan').map(f=>f.facilityId)},null,2));

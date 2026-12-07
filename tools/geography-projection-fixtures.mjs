// One-time independent oracle. npm install --prefix .test-artifacts/gis-node proj4@2.12.1
import proj4 from '../.test-artifacts/gis-node/node_modules/proj4/dist/proj4.js';
import { writeFile } from 'node:fs/promises';
const tm2 = '+proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 +ellps=GRS80 +units=m +no_defs';
const source = 'https://data.tainan.gov.tw/Resource/7c0cc2fd-4c83-4c1b-ba9c-557267b87f0a';
const points = [
  { name: '官田渡頭里三塊厝（官方中心地點）', lonLat: [120.333333, 23.055556], sourceUrl: source },
  { name: '七股十分塭（官方極西地點）', lonLat: [120.026667, 23.1], sourceUrl: source },
  { name: '漁光里活動中心（政府建築參考，非機構確認）', lonLat: [120.15996, 22.97692], sourceUrl: 'https://w3fs.tainan.gov.tw/Download.ashx?n=6YG%2F6Zuj5pS25a656JmV5omA5LiA6Ka96KGoLTExNS4wMy4wNS5wZGY%3D&u=LzAwMS9VcGxvYWQvMTc3L3JlbGZpbGUvMTk1MjIvODgwMTE2Ny80NzY3NzQyMy02MDRiLTQ1OTAtOWM5Ny1jOTQ1MDdjMGJmYTAucGRm#page=12' },
];
const output = { oracle: 'proj4js@2.12.1 +proj=tmerc GRS80; horizontal identity WGS84/TWD97 approximation', checkedAt: '2026-12-07', toleranceMetres: .02,
  points: points.map(p => ({ ...p, tm2: proj4('WGS84', tm2, p.lonLat) })) };
await writeFile('tests/geography-projection-fixtures.json', JSON.stringify(output,null,2)+'\n');
console.log(output);

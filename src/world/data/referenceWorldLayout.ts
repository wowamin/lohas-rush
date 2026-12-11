import type { WorldXZ } from '../geo/geoProjection.ts';
import { mapToWorld, worldToMap } from '../geo/referenceMapProjection.ts';
import { campusPoint, campusReservationFor, campusFixturesFor, campusAccessHalfWidth, CAMPUS_ARRIVAL_OFFSET, CAMPUS_LANE_WIDTH, type CenterCampus } from '../systems/campusGeometry.ts';
import modelBasis from './referenceModelBasis.json' with { type: 'json' };

// User confirmed Phase 1 on 2026-12-08. Pure authored data; no game imports.
// All authored positions below are pixels on the FULL original canvas. World
// coordinates, entrances and geometry are derived, never positioned twice.
export const referenceSource = {
  path: 'docs/references/world-map-reference.png', width: 1536, height: 1024,
  sha256: 'def0ce87c5b70ef5c9dafa7c35901c48b711f90026da6234457ce22b418d13e2',
  provenance: 'user attachment: 台南地景遊戲道路地圖.png',
  reviewedAt: '2026-12-08', uncertaintyPixels: 6,
} as const;
export const worldBounds = { minX: -1536, maxX: 1536, minZ: -1024, maxZ: 1024 };
export const referencePixelToWorld = ([x, y]: readonly number[]): WorldXZ =>
  mapToWorld(x / referenceSource.width, y / referenceSource.height, worldBounds);
export const referenceWorldToPixel = ([x, z]: readonly number[]): WorldXZ => {
  const { u, v } = worldToMap(x, z, worldBounds);
  return [u * referenceSource.width, v * referenceSource.height];
};
const points = (pixels: number[][]): WorldXZ[] => pixels.map(referencePixelToWorld);
export const ENTRANCE_PORTAL_FORWARD_OFFSET=3.2;

export const coastline = points([
  [789,21],[740,35],[720,54],[683,42],[642,56],[619,50],[593,65],[573,88],[571,117],
  [546,134],[520,136],[488,162],[469,181],[452,191],[409,182],[391,173],[387,160],
  [378,148],[363,149],[341,155],[329,173],[334,194],[321,213],[318,233],[298,245],
  [284,268],[288,293],[273,313],[267,346],[247,368],[243,394],[257,408],[281,419],
  [282,445],[269,470],[241,493],[223,532],[193,560],[173,585],[154,615],[137,645],
  [127,668],[129,685],[150,693],[176,692],[194,711],[222,721],[241,744],[255,763],
  [244,788],[247,811],[232,833],[211,842],[196,866],[192,886],[209,902],[242,911],
  [266,936],[301,945],[337,957],[363,958],[390,976],[419,980],[448,971],[478,979],
  [504,974],[537,980],[566,970],[601,960],[625,943],[630,915],[633,893],[650,878],
  [675,871],[697,877],[714,902],[737,918],[739,944],[758,950],[781,936],[797,913],
  [811,904],[832,898],[851,877],[857,846],[873,825],[896,810],[922,813],[941,831],
  [948,858],[967,864],[989,858],[1009,875],[1038,889],[1061,881],[1071,863],[1084,857],
  [1092,829],[1116,814],[1117,790],[1134,770],[1141,747],[1169,732],[1193,711],
  [1212,698],[1225,676],[1220,651],[1227,630],[1250,614],[1255,588],[1279,566],
  [1305,549],[1331,532],[1358,511],[1381,495],[1416,475],[1440,448],[1461,429],
  [1492,416],[1512,393],[1520,364],[1515,335],[1501,314],[1501,292],[1506,269],
  [1517,251],[1510,229],[1490,218],[1470,216],[1450,193],[1420,181],[1409,160],
  [1385,148],[1365,126],[1341,110],[1316,108],[1292,118],[1269,141],[1247,148],
  [1228,153],[1213,143],[1192,145],[1172,160],[1155,163],[1136,145],[1119,145],
  [1102,159],[1086,145],[1075,135],[1058,139],[1037,158],[1020,156],[1013,136],
  [994,121],[973,119],[955,103],[939,100],[921,108],[905,102],[897,78],[875,61],
  [850,60],[835,45],[813,34],
]);

export const terrainRegions = [
  { id: 'central-plain', kind: 'plain', polygon: coastline, accessible: 'road-and-campus-only' },
  { id: 'eastern-mountains', kind: 'mountain', accessible: false, polygon: points([
    [1037,158],[1075,135],[1102,159],[1136,145],[1172,160],[1213,143],[1269,141],
    [1316,108],[1365,126],[1409,160],[1450,193],[1490,218],[1517,251],[1501,292],
    [1520,364],[1492,416],[1440,448],[1381,495],[1331,532],[1294,526],[1270,485],
    [1298,456],[1308,412],[1289,374],[1300,340],[1267,300],[1238,291],[1215,260],
    [1165,263],[1144,242],[1124,214],[1081,213],
  ]) },
];
export const mountainPeaks = [
  { pixel: [1073,204], width: 130, height: 68 }, { pixel: [1137,239], width: 153, height: 96 },
  { pixel: [1225,258], width: 184, height: 118 }, { pixel: [1323,313], width: 235, height: 201 },
  { pixel: [1418,355], width: 202, height: 160 }, { pixel: [1378,429], width: 190, height: 148 },
  { pixel: [1357,493], width: 134, height: 92 },
].map(({pixel, ...size}) => ({ position: referencePixelToWorld(pixel), ...size }));

export type DraftNode = { id: string; point: WorldXZ };
export type DraftRoad = { id: string; from: string; to: string; width: number; kind: 'street' | 'roundabout' | 'access'; status: 'traced' | 'proposal'; samples: WorldXZ[]; note: string };
export const roadWidth = 52; // 26 reference pixels; game metres, NOT real-world map km.
const roadNodes: DraftNode[] = [];
const roadEdges: DraftRoad[] = [];
function addNode(id: string, pixel: number[]) {
  roadNodes.push({ id, point: referencePixelToWorld(pixel) });
}
for (const [id, pixel] of Object.entries({
  'ring-n': [787,465], 'ring-e': [860,515], 'ring-s': [787,565], 'ring-w': [714,515],
  'north-t': [793,320], 'north-west-t': [614,320], 'north-tip': [653,221],
  'xinying-tie': [777,320], 'west-cross': [614,515], 'west-t': [505,515],
  'south-west-t': [505,594], 'longshan-east': [666,723], 'south-t': [787,723],
  'island-tie': [453,805], 'longshan-tie': [497,804], 'south-east': [945,751],
  'daihe-tie': [994,713], 'east-t': [956,515], 'annan-tie': [1085,515], 'annan-tip': [1016,400],
})) addNode(id, pixel);
function addRoad(id: string, from: string, to: string, middle: number[][] = [], kind: DraftRoad['kind'] = 'street', status: DraftRoad['status'] = 'traced', width = roadWidth, note = '依原圖可見中心線描繪；尚未建立實體路面') {
  roadEdges.push({ id, from, to, width, kind, status,
    samples: [roadNodes.find(n => n.id === from)!.point, ...points(middle), roadNodes.find(n => n.id === to)!.point], note });
}
const ringCenter = referencePixelToWorld([787,515]);
for (let quarter = 0; quarter < 4; quarter++) {
  const ids = ['ring-n', 'ring-e', 'ring-s', 'ring-w', 'ring-n'];
  const middle = Array.from({ length: 15 }, (_, i) => {
    const angle = -Math.PI / 2 + (quarter + (i + 1) / 16) * Math.PI / 2;
    return [787 + 73 * Math.cos(angle), 515 + 50 * Math.sin(angle)];
  });
  addRoad(`roundabout-${quarter}`, ids[quarter], ids[quarter+1], middle, 'roundabout', 'traced', 48);
}
addRoad('north-spine', 'ring-n', 'north-t', [[792,380]]);
addRoad('north-bar-east', 'north-t', 'xinying-tie');
addRoad('north-bar-west', 'xinying-tie', 'north-west-t');
addRoad('north-bend', 'north-west-t', 'north-tip', [[614,271],[620,247],[634,231]]);
addRoad('north-west-spine', 'north-west-t', 'west-cross');
addRoad('west-arm', 'ring-w', 'west-cross');
addRoad('yihe-front', 'west-cross', 'west-t');
addRoad('west-leg', 'west-t', 'south-west-t');
addRoad('longshan-west-loop', 'south-west-t', 'island-tie', [[430,604],[389,613],[363,632],[344,664],[344,713],[354,744],[374,775],[412,798]]);
addRoad('south-coast-west', 'island-tie', 'longshan-tie');
addRoad('south-coast-east', 'longshan-tie', 'longshan-east', [[525,801],[552,789],[595,757],[630,737]]);
addRoad('longshan-east-loop', 'south-west-t', 'longshan-east', [[581,594],[618,609],[649,641],[665,673]]);
addRoad('south-spine', 'ring-s', 'south-t');
addRoad('south-bar-west', 'longshan-east', 'south-t');
addRoad('south-bar-east', 'south-t', 'south-east', [[844,726],[899,746]]);
addRoad('daihe-west-bend', 'south-east', 'daihe-tie', [[970,737]]);
addRoad('east-bend', 'daihe-tie', 'annan-tie', [[1020,679],[1042,633],[1064,571]]);
addRoad('east-arm', 'ring-e', 'east-t');
addRoad('annan-front', 'east-t', 'annan-tie');
addRoad('annan-north-bend', 'east-t', 'annan-tip', [[956,458],[966,430],[985,411]]);

// Ground-centre estimates, NOT roof or label centres. ±6 px hand trace.
// Frontage headings are proposals: the illustration does not expose doorways.
const anchorPixels = [
  { id: 'daihe', center: [1052,714], label: [1054,615], tie: 'daihe-tie', note: '西側入口朝向彎道；原圖入口接駁被定位紅點與建物遮擋' },
  { id: 'annan', center: [1119,464], label: [1120,354], tie: 'annan-tie', note: '南偏西入口接東側彎道；北側短彎道維持原圖可見終點' },
  { id: 'longshan', center: [497,712], label: [484,610], tie: 'longshan-tie', note: '接南側彎曲道路；園區至外路之間未見清楚車道，需補接駁' },
  { id: 'yihe', center: [467,454], label: [465,356], tie: 'west-t', note: '南偏東接西側路口；不延伸舊版方格街道' },
  { id: 'xinying', center: [777,271], label: [780,147], tie: 'xinying-tie', note: '入口改朝南側橫路；重用模型局部入口，旋轉角待確認' },
  { id: 'lohas-island', center: [351,882], label: [366,811], tie: 'island-tie', note: '東北向接南側聯外路；原圖被樂活島標籤遮住，支線最需確認' },
];

const facilityAnchors = anchorPixels.map((anchor, index) => {
  const basis = modelBasis.find(model => model.facilityId === anchor.id)!;
  const sourceSite = basis.sourceSite as CenterCampus;
  const branch = anchor.id === 'lohas-island';
  const buildingId = basis.buildingId;
  const center = referencePixelToWorld(anchor.center);
  const tie = roadNodes.find(n => n.id === anchor.tie)!;
  const dx = tie.point[0] - center[0], dz = tie.point[1] - center[1];
  const site = { ...sourceSite, x: center[0], z: center[1], rotation: Math.atan2(dx, dz),
    boulevardOffset: Math.min(96, Math.hypot(dx, dz)) };
  const halfWidth = campusAccessHalfWidth(site);
  const local = (x: number, z: number) => campusPoint(site, x, z);
  const arrival = local(0, CAMPUS_ARRIVAL_OFFSET);
  const triggers = basis.triggerDefinitions.map(trigger => ({...trigger,facilityId:anchor.id,position:arrival}));
  const entryPoint = local(basis.entranceLocal[0],basis.entranceLocal[1]);
  const portalPosition=branch?arrival:local(basis.entranceLocal[0],basis.entranceLocal[1]+ENTRANCE_PORTAL_FORWARD_OFFSET);
  const arrivalNode = `campus-${anchor.id}-arrival`;
  const route = [
    ['front-left', -halfWidth, site.boulevardOffset], ['lane-left', -halfWidth, CAMPUS_ARRIVAL_OFFSET],
    ['arrival', 0, CAMPUS_ARRIVAL_OFFSET], ['lane-right', halfWidth, CAMPUS_ARRIVAL_OFFSET],
    ['front-right', halfWidth, site.boulevardOffset],
  ] as const;
  for (const [suffix, x, z] of route) roadNodes.push({ id: `campus-${anchor.id}-${suffix}`, point: local(x,z) });
  const loop = [anchor.tie, ...route.map(([suffix]) => `campus-${anchor.id}-${suffix}`), anchor.tie];
  for (let i = 1; i < loop.length; i++) addRoad(`access-${anchor.id}-${i}`, loop[i-1], loop[i], [], 'access', 'proposal', CAMPUS_LANE_WIDTH, anchor.note);
  const footprint = (halfX: number, halfZ: number) => [local(-halfX,-halfZ),local(halfX,-halfZ),local(halfX,halfZ),local(-halfX,halfZ)];
  return {
    facilityId: anchor.id, buildingId, assetId: branch ? 'building-lohas-island' : null,
    // Mainline missions use Location.id directly; do not invent mission-1 IDs.
    missionId: branch ? 'explore-lohas-island' : anchor.id,
    explorationId: branch ? 'day-work' : anchor.id,
    name: basis.name,
    missionOrder: branch ? null : index + 1,
    referencePixel: anchor.center, labelPosition: referencePixelToWorld(anchor.label),
    center, originalCenter: basis.originalCenter as WorldXZ,
    rotation: site.rotation, site, arrival, arrivalNode, entrance: entryPoint,portalPosition,
    entranceBasis: branch ? 'existing-exterior-stairs' : 'existing-local-entrance',
    roadConnection: anchor.tie, connectionStatus: 'user-confirmed-2026-12-08',
    parking: site.parkingXs.map(x => local(x,58)), triggers,
    collision: { id: buildingId, polygon: footprint(basis.halfX,basis.halfZ),
      basis: 'existing-configured-footprint-not-measured-mesh', height: basis.height },
    fixtures: campusFixturesFor(site), campusReservation: campusReservationFor(site),
    campusPolygon: [local(-site.courtHalfWidth,-16),local(site.courtHalfWidth,-16),local(site.courtHalfWidth,70),local(-site.courtHalfWidth,70)],
    note: anchor.note,
  };
});

const vegetationPixels = [
  [366,239],[433,190],[573,239],[624,150],[680,97],[788,116],[878,249],[995,166],
  [1115,259],[1283,369],[965,360],[868,355],[982,283],[673,254],[551,311],[348,302],
  [295,334],[292,379],[356,440],[568,448],[320,512],[677,452],[664,405],[858,448],
  [1005,482],[1028,420],[1152,545],[1213,594],[1269,531],[452,582],[557,583],[674,569],
  [620,604],[731,640],[887,609],[940,668],[1156,689],[1134,739],[984,842],[825,844],
  [780,860],[638,837],[564,905],[512,917],[423,945],[278,721],[389,690],[600,689],
  [205,630],[192,669],[277,864],[431,871],[226,849],[268,905],
];
export const vegetation = vegetationPixels.map((pixel, i) => ({ id: `reference-tree-${i}`, position: referencePixelToWorld(pixel), kind: i === 52 ? 'palm' : 'tree', status: 'reuse-existing-instanced-geometry' }));
export const decorations = [
  { id: 'lighthouse', kind: 'lighthouse', position: referencePixelToWorld([246,527]), status: 'placeholder-missing-asset' },
  { id: 'sailboat', kind: 'sailboat', position: referencePixelToWorld([116,455]), status: 'placeholder-missing-asset' },
  ...[[514,232],[920,375],[718,833]].map((pixel, i) => ({ id: `reference-house-${i}`, kind: 'house', position: referencePixelToWorld(pixel), status: 'reuse-existing-house-geometry' })),
];
export const ruralPlots = [
  { id: 'farm-nw', kind: 'farm', polygon: points([[502,182],[595,151],[646,176],[554,210]]) },
  { id: 'farm-west', kind: 'farm', polygon: points([[426,277],[491,241],[522,257],[463,292]]) },
  { id: 'farm-ne', kind: 'farm', polygon: points([[924,215],[973,196],[1021,215],[972,235]]) },
  { id: 'farm-sw', kind: 'farm', polygon: points([[205,650],[246,622],[315,639],[275,679]]) },
  ...[[[269,550],[313,555],[297,576],[253,571]],[[322,555],[366,560],[351,582],[307,577]],
    [[249,581],[293,586],[278,606],[234,601]],[[303,587],[347,592],[332,612],[289,607]]]
    .map((polygon, i) => ({ id: `fishpond-${i}`, kind: 'fishpond', polygon: points(polygon) })),
];
export const centralHeadquarters = {
  buildingId:'headquarters',center:[...ringCenter] as WorldXZ,rotation:0,
  arrival:[ringCenter[0]-34,ringCenter[1]+24] as WorldXZ,
  roadTie:[ringCenter[0],ringCenter[1]+100] as WorldXZ,
  plazaRadii:[112,66] as WorldXZ,
  fountain:{center:[ringCenter[0],ringCenter[1]+36] as WorldXZ,radii:[15,10] as WorldXZ,heightScale:.35},
  approval:{date:'2026-12-11',source:'user: 放在圓環中間，噴水池則放在樂活集團的前庭'},
};
export const roundabouts = [{ id: 'central-fountain', center: ringCenter, radii: [146,100], roadWidth: 48, fountainRadii: centralHeadquarters.fountain.radii,
  fountainCenter:centralHeadquarters.fountain.center,
  note: '依全畫布直接描出橢圓外形；不反推等距透視，兩軸同為2世界單位/像素' }];
const spawnPoint = roadNodes.find(n => n.id === 'south-east')!.point;
const nextPoint = roadNodes.find(n => n.id === 'daihe-tie')!.point;
export const playerSpawn = { x: spawnPoint[0], z: spawnPoint[1], angle: Math.atan2(-(nextPoint[0]-spawnPoint[0]), -(nextPoint[1]-spawnPoint[1])), speed: 0, roadNode: 'south-east', status: 'confirmed-spawn-not-live-player' };

export const referenceWorldLayout = {
  id: 'reference-driven-world', phase: 2, status: 'phase-2-awaiting-review', enabled: true,
  approval: { date: '2026-12-08', source: 'user: 已確認', scope: 'Phase 1 positions, orientations, connectors, scale and ellipse; proceed to Phase 2' },
  referenceSource, worldBounds, coastline, terrainRegions, roadNodes, roadEdges, roadWidth, roundabouts,centralHeadquarters,
  facilityAnchors,
  buildings: facilityAnchors.map(f => ({ buildingId: f.buildingId, position: f.center, rotation: f.rotation, reuseExistingModel: true })),
  buildingEntrances: facilityAnchors.map(f => ({ buildingId: f.buildingId, position: f.portalPosition,doorPosition:f.entrance,basis:'halo-portal-at-existing-forecourt' })),
  parkingAreas: facilityAnchors.map(f => ({ facilityId: f.facilityId, positions: f.parking })),
  vegetation, decorations, ruralPlots, mountainPeaks,
  collisionBoundaries: [
    ...facilityAnchors.map(f => f.collision),
    { id: 'central-fountain', center: centralHeadquarters.fountain.center, radii: centralHeadquarters.fountain.radii, basis: 'user-confirmed-headquarters-forecourt' },
  ],
  missionTriggers: facilityAnchors.flatMap(f => f.triggers), playerSpawn,
  unresolved: [
    '六站接駁與入口朝向已由使用者確認；Phase 2需驗證模型、碰撞與實際可達性。',
    '其他既有服務點、總部與店家在圖上無明確身分，保留ID；Phase 2必須重新安排，禁止直接套用舊城市座標。',
    '圖片建築為放大縮圖；既有模型/碰撞仍維持遊戲尺寸，不以縮圖外框當作占地。',
    '海岸、山區與未開放範圍尚未形成實際駕駛邊界；Phase 2需完成道路淨空與掃掠碰撞驗收。',
  ],
};

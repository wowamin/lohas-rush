// Historical exports retained for tools; no fixed river crosses the reference city.
export const river = { x: 90, halfWidth: 0, bridgeHalfWidth: 0, bridgeCenters: [] as number[] };
export const mountains: {x:number;z:number;radius:number;height:number;color:string}[] = [];
const waterSegments: { z: number; halfZ: number }[] = [];
let start = 0;
for (const bridge of river.bridgeCenters) {
  const end = bridge - river.bridgeHalfWidth;
  waterSegments.push({ z: (start + end) / 2, halfZ: (end - start) / 2 });
  start = bridge + river.bridgeHalfWidth;
}
export const landscapeObstacles = [
  ...waterSegments.flatMap(({ z, halfZ }) => {
    return [
      { x: river.x, z, halfX: river.halfWidth, halfZ, kind: 'river' },
      ...[-1, 1].map(bank => ({ x: river.x + bank * (river.halfWidth + 0.6), z, halfX: 0.6, halfZ, kind: 'riverbank' })),
    ];
  }),
  ...river.bridgeCenters.flatMap(z => [-1, 1].map(side => ({ x: river.x, z: z + side * 8.6, halfX: 8, halfZ: 0.3, kind: 'bridge-rail' }))),
  ...mountains.map(m => ({ x: m.x, z: m.z, halfX: m.radius, halfZ: m.radius, kind: 'mountain' })),
];

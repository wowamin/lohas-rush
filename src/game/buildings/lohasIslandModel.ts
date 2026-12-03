import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lohasIslandDimensions, lohasIslandFacility, type LohasIslandDimensions } from '../../data/lohasIsland.ts';
import { createSurface, type Surface } from '../rendering/materials.ts';

type Point = [number, number, number];
type Part = { position: Point; size: Point; color: string; rotation: Point };

// Local model coordinates only. One unit box and one material per surface are
// shared by all repeated columns, windows, rails, panels and paving instances.
export function createLohasIslandModel(signage?: THREE.Texture, dimensions: LohasIslandDimensions = lohasIslandDimensions) {
  if (Object.values(dimensions).some(value => !Number.isFinite(value) || value <= 0)) throw new Error('Invalid Lohas Island dimensions.');
  const root = new THREE.Group(); root.name = lohasIslandFacility.assetId;
  root.scale.set(dimensions.width / 22, dimensions.height / 12, dimensions.depth / 14);
  root.userData = { assetId: lohasIslandFacility.assetId, buildingId: lohasIslandFacility.buildingId, dimensions: { ...dimensions }, rearStatus: 'estimated', interior: false };
  const exterior = new THREE.Group(); exterior.name = 'lohas-island-exterior'; root.add(exterior);
  const grounds = new THREE.Group(); grounds.name = 'lohas-island-forecourt'; root.add(grounds);
  const geometry = new THREE.BoxGeometry(), materials = new Map<Surface, THREE.Material>();
  const batches = new Map<THREE.Group, Map<Surface, Part[]>>();
  const box = (target: THREE.Group, position: Point, size: Point, color: string, surface: Surface = 'plaster', rotation: Point = [0, 0, 0]) => {
    const surfaces = batches.get(target) ?? new Map<Surface, Part[]>();
    const parts = surfaces.get(surface) ?? []; parts.push({ position, size, color, rotation });
    surfaces.set(surface, parts); batches.set(target, surfaces);
  };
  const ivory = '#e5e1cc', column = '#f1eddb', blue = '#718c98', metal = '#8c9897';
  box(exterior, [0, 5.6, 0], [22, 10.8, 14], ivory);
  box(exterior, [0, .22, 0], [22.5, .28, 14.5], '#b8b7a7', 'concrete');
  box(exterior, [0, 11.02, 0], [22.5, .22, 14.5], '#e2e2d7');
  box(exterior, [0, 11.25, 7.02], [22.6, .9, .5], '#efebda');
  for (const side of [-1, 1]) {
    box(exterior, [side * 11.1, 11.23, 0], [.3, .58, 14], '#d9d9ce');
    // Sparse rear/side openings are explicitly estimated, not photographed rooms.
    for (const y of [2.3, 5.8, 9.1]) for (const z of [-4.2, .2, 4.6]) {
      box(exterior, [side * 11.025, y, z], [.06, 1.7, 2.6], blue, 'glass');
      box(exterior, [side * 11.07, y, z], [.05, 1.8, .06], column, 'metal');
    }
  }
  box(exterior, [0, 11.23, -7.02], [22.3, .58, .3], '#d9d9ce');
  for (const y of [5.8, 9.1]) for (const x of [-8.1, -2.7, 2.7, 8.1]) {
    box(exterior, [x, y, 7.03], [4.2, 1.9, .08], blue, 'glass');
    for (const offset of [-2.12, -1.05, 0, 1.05, 2.12]) box(exterior, [x + offset, y, 7.10], [.07, 2.0, .06], '#d7ded7', 'metal');
    for (const offset of [-1, 1]) box(exterior, [x, y + offset, 7.10], [4.3, .08, .07], column, 'metal');
  }
  for (const x of [-10.75, -5.35, 0, 5.35, 10.75]) box(exterior, [x, 5.6, 7.14], [.48, 10.8, .36], column);
  for (const y of [3.8, 7.3]) box(exterior, [0, y, 7.14], [22, .27, .32], column);
  // Ground-floor glazing stays opaque; no invented interior is behind it.
  box(exterior, [-4.5, 2.1, 7.09], [11.9, 2.0, .09], '#7c9399', 'glass');
  for (const x of [-10.5, -7.5, -4.5, -1.5, 1.5]) box(exterior, [x, 2.1, 7.17], [.1, 2.1, .06], column, 'metal');
  box(exterior, [7, 2.05, 7.18], [5, 3.7, .14], '#b8b7a5', 'metal');
  for (let y = .45; y < 3.9; y += .22) box(exterior, [7, y, 7.27], [4.85, .045, .04], '#949d97', 'metal');
  box(exterior, [7, 4.12, 7.27], [5.5, .52, .40], '#ebe5d0');
  for (let i = 0; i < 4; i++) {
    box(exterior, [7, .12 + (4 - i) * .105, 7.4 + i * .8], [5.0 + i * .12, .20 + (4 - i) * .21, .8], i % 2 ? '#b9bcb4' : '#a8aea8', 'concrete');
  }
  for (const x of [4.25, 9.75]) {
    for (const z of [7.55, 8.65, 9.8]) box(exterior, [x, 1.04, z], [.07, 1.55, .07], metal, 'metal');
    box(exterior, [x, 1.68, 8.65], [.08, .08, 3.1], '#9ba8a8', 'metal', [.22, 0, 0]);
    box(exterior, [x, .98, 8.65], [.06, .06, 3.1], metal, 'metal', [.22, 0, 0]);
  }
  for (const x of [-7.7, -3.9, -.1]) {
    box(exterior, [x, 11.6, -1.4], [3.5, .12, 3.1], '#4b6473', 'metal', [-.15, 0, 0]);
    for (const offset of [-1.7, 0, 1.7]) box(exterior, [x + offset, 11.68, -1.4], [.035, .02, 3.05], '#a1b2b4', 'metal', [-.15, 0, 0]);
    for (const z of [-2.5, -.3]) box(exterior, [x, 11.3, z], [.14, .45, .14], metal, 'metal');
  }

  // Red/grey interlocking paving and three clear parking bays. No new cars,
  // streets or plant geometry: surrounding trees use the city's vegetation pool.
  box(grounds, [0, .015, 13], [26, .06, 12], '#b4b1a4', 'concrete');
  for (let row = 0; row < 24; row++) for (let col = 0; col < 26; col++) {
    box(grounds, [-12.5 + col, .057, 7.25 + row * .5], [.965, .025, .465], (row + Math.floor(col / 3)) % 4 < 2 ? '#ac7770' : '#a9aaa1', 'tile');
  }
  for (const x of [-8, -3, 2]) {
    for (const side of [-1, 1]) box(grounds, [x + side * 2.3, .079, 13.6], [.10, .012, 5.8], '#f3eedb', 'marking');
    box(grounds, [x, .079, 10.7], [4.6, .012, .10], '#f3eedb', 'marking');
  }
  for (const [target, surfaces] of batches) for (const [surface, parts] of surfaces) {
    let material = materials.get(surface);
    if (!material) { material = createSurface(surface, { color: '#ffffff', simple: true }); materials.set(surface, material); }
    const mesh = new THREE.InstancedMesh(geometry, material, parts.length); mesh.name = `${target.name}-${surface}`;
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    parts.forEach((part, index) => {
      dummy.position.set(...part.position); dummy.scale.set(...part.size); dummy.rotation.set(...part.rotation); dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix); mesh.setColorAt(index, tint.set(part.color));
    });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = target === exterior && surface !== 'glass'; mesh.receiveShadow = true;
    mesh.computeBoundingBox(); mesh.computeBoundingSphere(); target.add(mesh);
  }
  const wave = new THREE.Shape(); wave.moveTo(-5, 1.1); wave.bezierCurveTo(-.5, 2.5, -4.5, 5.6, -1, 8.9);
  wave.lineTo(.1, 8.1); wave.bezierCurveTo(-3, 4.8, 1.2, 2.5, -4.1, .7); wave.closePath();
  const muralGeometry = new THREE.ShapeGeometry(wave, 8); muralGeometry.rotateY(Math.PI / 2); muralGeometry.translate(11.08, 0, 0);
  const mural = new THREE.Mesh(muralGeometry, createSurface('plaster', { color: '#7c9ea9', simple: true }));
  mural.name = 'lohas-island-ocean-mural'; exterior.add(mural);

  if (signage) {
    const panels: THREE.BufferGeometry[] = [];
    const sign = (width: number, height: number, x: number, y: number, z: number, vertical = false) => {
      const panel = new THREE.PlaneGeometry(width, height), uv = panel.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, vertical ? uv.getX(i) / 4 : uv.getX(i), vertical ? uv.getY(i) * .75 : .75 + uv.getY(i) * .25);
      }
      panel.translate(x, y, z); panels.push(panel);
    };
    sign(16, .72, 0, 11.28, 7.29); sign(4.7, .40, 7, 4.13, 7.49);
    for (const x of [-5.35, 9.6]) sign(1.45, 4.8, x, 7.5, 7.39, true);
    const signs = new THREE.Mesh(mergeGeometries(panels)!, new THREE.MeshStandardMaterial({ map: signage, roughness: .85 }));
    panels.forEach(panel => panel.dispose()); signs.name = 'lohas-island-signage'; exterior.add(signs);
  }
  return root;
}

// Ownership transfers to the host. A future GLB can replace just the facade;
// placement, forecourt, collision and facility/mission identities stay separate.
export function attachLohasIslandReplacement(root: THREE.Group, replacement: THREE.Object3D) {
  replacement.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(replacement), size = bounds.getSize(new THREE.Vector3());
  if (bounds.isEmpty() || size.toArray().some(value => !Number.isFinite(value) || value <= 0)) throw new Error('Invalid Lohas Island replacement model.');
  const scale = Math.min(22 / size.x, 12 / size.y, 14 / size.z), center = bounds.getCenter(new THREE.Vector3());
  const fitted = new THREE.Group(); fitted.name = 'lohas-island-glb'; fitted.scale.setScalar(scale);
  fitted.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale); fitted.add(replacement);
  replacement.traverse(child => { if (child instanceof THREE.Mesh) { child.castShadow = true; child.receiveShadow = true; } });
  root.getObjectByName('lohas-island-exterior')!.visible = false; root.add(fitted);
  root.userData.modelSource = 'glb';
}

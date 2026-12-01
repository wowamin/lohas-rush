import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSurface, type Surface } from '../rendering/materials.ts';

type Point = [number, number, number];

// Photo-inspired exterior within the existing 5 x 10 m footprint. Heights and
// the unseen rear are game approximations, not a surveyed reconstruction.
export function createClinicModel(signage: THREE.Texture) {
  const root = new THREE.Group(); root.name = 'clinic-photo-model';
  root.userData.reference = 'user-three-view';
  const batches = new Map<Surface, THREE.BufferGeometry[]>();
  const add = (source: THREE.BufferGeometry, position: Point, color: string, surface: Surface, rotation: Point = [0, 0, 0]) => {
    const geometry = source.index ? source.toNonIndexed() : source.clone(); source.dispose();
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)); matrix.setPosition(...position);
    geometry.applyMatrix4(matrix);
    const tint = new THREE.Color(color), colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const batch = batches.get(surface) ?? []; batch.push(geometry); batches.set(surface, batch);
  };
  const box = (p: Point, size: Point, color: string, surface: Surface = 'tile') => add(new THREE.BoxGeometry(...size), p, color, surface);
  const silver = '#d7dce0', seam = '#aeb7bb', blue = '#28718c', ivory = '#e9e7df';
  box([0, 6.8, -.14], [4.64, 12.94, 9.32], ivory);
  box([0, 13.33, -.08], [4.8, .12, 9.55], silver, 'metal');
  box([0, 13.46, -.08], [4.84, .07, 9.58], '#bbc3c8', 'metal');

  // Recessed entrance, beige ground-floor piers and gold clinic fascia.
  box([0, 1.39, 4.55], [4.45, 2.12, .08], '#314e54', 'glass');
  for (const x of [-2.1, 2.1]) box([x, 1.45, 4.64], [.43, 2.24, .40], '#e6d8bd');
  box([0, 2.47, 4.66], [4.64, .18, .42], '#e6d8bd');
  for (const x of [-1.42, 1.42]) {
    box([x, 1.28, 4.66], [.78, 1.86, .06], '#c3b28e', 'metal');
    box([x, 1.28, 4.70], [.66, 1.70, .025], '#476b6c', 'glass');
  }
  box([0, 1.27, 4.68], [1.90, 1.9, .08], '#c3b28e', 'metal');
  box([0, 1.27, 4.73], [1.70, 1.70, .025], '#3c656a', 'glass');
  for (const x of [-.87, 0, .87]) box([x, 1.27, 4.76], [.035, 1.79, .035], '#cfbd93', 'metal');
  for (const x of [-.10, .10]) box([x, 1.25, 4.79], [.023, .32, .025], '#eee9d9', 'metal');
  box([0, 2.15, 4.84], [2.45, .12, .20], '#3d494a', 'metal');
  box([0, 2.88, 4.72], [4.45, .84, .20], '#c38a30', 'metal');
  for (let x = -2.16; x <= 2.17; x += .12) box([x, 2.88, 4.83], [.009, .78, .008], '#ab762a', 'metal');

  // Continuous blue glazing, metal transoms and three red sign bands.
  box([0, 6.67, 4.62], [3.85, 6.71, .06], blue, 'glass');
  for (const x of [-1.92, -1.28, -.64, 0, .64, 1.28, 1.92]) box([x, 6.67, 4.69], [.033, 6.74, .045], silver, 'metal');
  for (const y of [3.31, 4.17, 5.61, 7.05, 8.49, 9.98]) box([0, y, 4.72], [3.96, .08, .16], '#9eaeb4', 'metal');
  for (const y of [4.38, 5.82, 7.26]) box([0, y, 4.79], [3.94, .83, .16], '#e94e4f', 'metal');
  for (const [y, height] of [[10.46, .84], [11.38, .49]]) {
    box([0, y, 4.66], [4.16, height, .26], silver, 'metal');
    for (const x of [-1.56, -1.04, -.52, 0, .52, 1.04, 1.56]) box([x, y, 4.80], [.012, height - .02, .009], seam, 'metal');
  }
  for (const x of [-2.13, 2.13]) {
    add(new THREE.CylinderGeometry(.19, .19, 9.33, 16), [x, 7.06, 4.68], silver, 'metal');
    for (const y of [3.2, 4.45, 5.7, 6.95, 8.2, 9.45, 10.7, 11.62]) add(new THREE.TorusGeometry(.191, .007, 4, 20), [x, y, 4.68], seam, 'metal', [Math.PI / 2, 0, 0]);
  }

  // The arched upper window is geometry, rather than a rectangle painted blue.
  box([0, 12.25, 4.59], [4.61, 1.78, .10], silver, 'metal');
  const arch = new THREE.Shape(); arch.moveTo(-1.85, 11.7); arch.lineTo(1.85, 11.7); arch.lineTo(1.85, 11.96);
  arch.quadraticCurveTo(0, 13.15, -1.85, 11.96); arch.closePath();
  add(new THREE.ShapeGeometry(arch, 24), [0, 0, 4.70], blue, 'glass');
  for (const offset of [0, .16]) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.96, 11.96 + offset, 4.80), new THREE.Vector3(0, 13.25 + offset, 4.80), new THREE.Vector3(1.96, 11.96 + offset, 4.80));
    add(new THREE.TubeGeometry(curve, 32, .045, 6, false), [0, 0, 0], '#ecece4', 'metal');
  }
  box([0, 11.69, 4.77], [3.9, .06, .08], '#e1e0d4', 'metal');
  for (const x of [-1.38, -.92, -.46, 0, .46, .92, 1.38]) {
    const top = 11.96 + .595 * (1 - (x / 1.85) ** 2);
    box([x, (11.7 + top) / 2, 4.75], [.026, top - 11.7, .03], silver, 'metal');
  }
  for (const y of [12.88, 13.20]) box([0, y, 4.66], [4.64, .014, .012], seam, 'metal');
  for (const x of [-1.75, -1.17, -.59, 0, .59, 1.17, 1.75]) box([x, 13.03, 4.66], [.012, .43, .012], seam, 'metal');

  // Side tile courses and sparse inset windows visible in both oblique views.
  for (const side of [-1, 1]) {
    for (let y = .48; y < 13.2; y += .26) box([side * 2.327, y, -.15], [.012, .008, 9.29], '#ced1cf');
    for (const z of [-3.7, -2.4, -1.1, .2, 1.5, 2.8, 4.1]) box([side * 2.328, 6.8, z], [.012, 12.9, .008], '#d7d9d5');
    for (const y of [3.7, 5.5, 7.3, 9.1, 10.9]) for (const z of [-1.9, 2.4]) {
      box([side * 2.35, y, z], [.06, .98, .75], '#c9c2ad', 'metal');
      box([side * 2.39, y, z], [.025, .81, .58], '#3b5d68', 'glass');
      box([side * 2.41, y, z], [.025, .82, .025], silver, 'metal');
    }
  }

  for (const [surface, geometries] of batches) {
    const geometry = mergeGeometries(geometries)!; geometries.forEach(item => item.dispose());
    const mesh = new THREE.Mesh(geometry, createSurface(surface, { vertexColors: true, simple: true }));
    mesh.name = `clinic-${surface}`; mesh.castShadow = surface !== 'glass'; mesh.receiveShadow = true; root.add(mesh);
  }
  // One atlas/material for all four signs. Main fascia follows the supplied
  // 4116 x 716 artwork ratio, preserving the logo and lettering proportions.
  const panels = [[4.35, 4.35 * 716 / 4116, 2.88, 4.835], [3.81, .72, 4.38, 4.88], [3.81, .72, 5.82, 4.88], [3.81, .72, 7.26, 4.88]];
  const signs = panels.map(([width, height, y, z], row) => {
    const geometry = new THREE.PlaneGeometry(width, height); geometry.translate(0, y, z);
    const uv = geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1) / 4 + uv.getY(i) / 4);
    return geometry;
  });
  const panel = new THREE.Mesh(mergeGeometries(signs)!, new THREE.MeshStandardMaterial({ map: signage, roughness: .82 }));
  signs.forEach(item => item.dispose()); panel.name = 'clinic-signage'; root.add(panel);
  return root;
}

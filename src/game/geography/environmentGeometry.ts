import * as THREE from 'three';

type Point = readonly number[];

/** Offset each shore vertex along the joined edge normals, preserving coves. */
export function offsetShore(polygon: readonly Point[], distance: number | ((p: Point) => number)) {
  const area = polygon.reduce((sum, p, i) => { const q = polygon[(i + 1) % polygon.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
  const sign = area > 0 ? 1 : -1;
  const normal = (a: Point, b: Point) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    return [-dz / length * sign, dx / length * sign];
  };
  return polygon.map((p, i) => {
    const a = normal(polygon[(i + polygon.length - 1) % polygon.length], p), b = normal(p, polygon[(i + 1) % polygon.length]);
    const divisor = Math.max(.5, 1 + a[0] * b[0] + a[1] * b[1]), width = typeof distance === 'number' ? distance : distance(p);
    return [p[0] + (a[0] + b[0]) / divisor * width, p[1] + (a[1] + b[1]) / divisor * width];
  });
}

export function shoreRibbon(a: readonly Point[], b: readonly Point[], height: number, outer: string, inner: string) {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], ca = new THREE.Color(outer), cb = new THREE.Color(inner);
  let arc = 0;
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length, end = arc + Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]);
    for (const [p, color, u, v] of [[a[i], ca, arc, 0], [a[j], ca, end, 0], [b[i], cb, arc, 1], [a[j], ca, end, 0], [b[j], cb, end, 1], [b[i], cb, arc, 1]] as const) {
      positions.push(p[0], height, p[1]); color.toArray(colors, colors.length); uvs.push(u, v);
    }
    arc = end;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));g.computeVertexNormals();
  return g;
}

// Clip triangulated polygon ears to small cells. Unlike dropping whole grid
// cells, this retains every boundary vertex and produces a continuous foothill.
export function mountainSurface(polygon: readonly Point[], heightAt: (x: number, z: number) => number, step = 30) {
  const points = polygon.map(p => new THREE.Vector2(p[0], p[1])), ears = THREE.ShapeUtils.triangulateShape(points, []);
  const vertices: number[] = [], indices: number[] = [], lookup = new Map<string, number>();
  const vertex = (p: Point) => {
    const key = `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
    let i = lookup.get(key);
    if (i === undefined) { i = vertices.length / 3;lookup.set(key, i);vertices.push(p[0], heightAt(p[0], p[1]), p[1]); }
    return i;
  };
  const clip = (input: Point[], axis: number, bound: number, direction: number): Point[] => {
    const output: Point[] = [];
    input.forEach((p, i) => {
      const q = input[(i + 1) % input.length], inside = direction * (p[axis] - bound) >= -1e-8, nextInside = direction * (q[axis] - bound) >= -1e-8;
      if (inside) output.push(p);
      if (inside !== nextInside) { const t = (bound - p[axis]) / (q[axis] - p[axis]);output.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    });
    return output;
  };
  for (const ear of ears) {
    const tri = ear.map(i => polygon[i]);
    for (let x = Math.floor(Math.min(...tri.map(p => p[0])) / step) * step; x < Math.max(...tri.map(p => p[0])); x += step)
      for (let z = Math.floor(Math.min(...tri.map(p => p[1])) / step) * step; z < Math.max(...tri.map(p => p[1])); z += step) {
        let cell = clip(tri, 0, x, 1);cell = clip(cell, 0, x + step, -1);cell = clip(cell, 1, z, 1);cell = clip(cell, 1, z + step, -1);
        for (let i = 1; i < cell.length - 1; i++) {
          const [a, b, c] = [cell[0], cell[i], cell[i + 1]], cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          if (Math.abs(cross) > 1e-7) indices.push(vertex(a), vertex(cross > 0 ? c : b), vertex(cross > 0 ? b : c));
        }
      }
  }
  const geometry = new THREE.BufferGeometry();geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const colors: number[] = [], low = new THREE.Color('#579a50'), high = new THREE.Color('#b4d64f'), tint = new THREE.Color();
  for (let i = 0; i < vertices.length; i += 3) {
    const y = vertices[i + 1], variation = Math.sin(vertices[i] * .013 + vertices[i + 2] * .021) * .035;
    tint.copy(low).lerp(high, THREE.MathUtils.clamp(y / 360 + variation, 0, 1)).toArray(colors, colors.length);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));return geometry;
}

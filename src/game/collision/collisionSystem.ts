import { obstacles, type Obstacle } from '../../data/city.ts';
import { insideOpenedArea } from '../../data/geography/tainanWorld.ts';
// Conservative enclosing circle, valid at every car heading.
export const CAR_RADIUS = 2.45;
export function collides(x: number, z: number, blockers: Obstacle[] = obstacles) {
  return !insideOpenedArea(x,z,CAR_RADIUS) ||
    blockers.some(o => Math.abs(x - o.x) < o.halfX + CAR_RADIUS && Math.abs(z - o.z) < o.halfZ + CAR_RADIUS);
}

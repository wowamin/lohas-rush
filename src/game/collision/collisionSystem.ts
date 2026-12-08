import { obstacles, type Obstacle } from '../../data/city.ts';
import { insideOpenedArea } from '../../world/systems/worldAccess.ts';
import { circleIntersectsBox } from '../../world/systems/worldGeometry.ts';
// Conservative enclosing circle, valid at every car heading.
export const CAR_RADIUS = 2.45;
export function collides(x: number, z: number, blockers: Obstacle[] = obstacles) {
  return !insideOpenedArea(x,z,CAR_RADIUS) ||
    blockers.some(o => circleIntersectsBox(x,z,CAR_RADIUS,o));
}

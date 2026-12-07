import { geographyTransform } from '../data/worldConfig.ts';

export type WorldXZ = [number, number];
export type LonLat = readonly [longitude: number, latitude: number];
export type GeographicCRS = 'EPSG:4326' | 'EPSG:3824';

export function validateLonLat([longitude, latitude]: LonLat): void {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) ||
      longitude < 119 || longitude > 123 || latitude < 21 || latitude > 26) {
    throw new RangeError('Expected [longitude, latitude] in Taiwan TM2 zone 121; swapped/out-of-range/nonfinite coordinates rejected.');
  }
}

// GRS80 transverse Mercator, Snyder A^6 series, Taiwan zone 121 only.
// WGS84 -> TWD97 uses a horizontal identity approximation; no epoch/grid
// correction is available. This is game placement, not cadastral surveying.
// EPSG:3824 source coordinates already use TWD97; never label them WGS84.
export function geographicToTM2(coordinate: LonLat, crs: GeographicCRS = 'EPSG:4326'): WorldXZ {
  if (crs !== 'EPSG:4326' && crs !== 'EPSG:3824') throw new RangeError('Unsupported geographic CRS');
  validateLonLat(coordinate);
  const [longitude, latitude] = coordinate;
  const a = 6378137, f = 1 / 298.257222101, k = .9999;
  const e2 = f * (2 - f), ep = e2 / (1 - e2);
  const p = latitude * Math.PI / 180, l = (longitude - 121) * Math.PI / 180;
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p);
  const n = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep * c * c, A = l * c;
  const m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p
    - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p)
    - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
  return [250000 + k * n * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120),
    k * (m + n * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))];
}

export function tm2ToWorld([easting, northing]: readonly number[]): WorldXZ {
  if (!Number.isFinite(easting) || !Number.isFinite(northing)) throw new RangeError('Expected finite EPSG:3826 metres');
  return [(easting - geographyTransform.easting) * geographyTransform.scale,
    (geographyTransform.northing - northing) * geographyTransform.scale];
}

// The only geographic -> game entry point. X east, Z south, Y separate height.
export const geographicToWorld = (coordinate: LonLat, crs: GeographicCRS = 'EPSG:4326'): WorldXZ => tm2ToWorld(geographicToTM2(coordinate, crs));
export const worldToTM2 = ([x, z]: WorldXZ): WorldXZ => [x / geographyTransform.scale + geographyTransform.easting, geographyTransform.northing - z / geographyTransform.scale];

// SVG uses world X as horizontal and world Z as vertical. Uniform viewBox
// scaling is handled by the browser; never stretch axes independently.
export const worldMapPoint = ([x, z]: readonly number[]): WorldXZ => [x, z];

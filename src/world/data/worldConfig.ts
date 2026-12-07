// Keep the deployed world's origin/scale during Phase A–C. Changing either
// would move scenery before human review. One unit = 8⅓ projected metres.
export const geographyTransform = { easting: 174000, northing: 2549000, scale: .12 } as const;
export const GEOGRAPHY_REVIEW_DATE = '2026-12-07';
export const GEOGRAPHY_PHASE = 'C-awaiting-human-review';

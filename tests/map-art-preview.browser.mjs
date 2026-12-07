import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { locations } from '../src/data/locations.ts';
import { buildings, fountain } from '../src/data/city.ts';
import { nodeById, roads, SPAWN } from '../src/data/roadNetwork.ts';
import { lohasIslandFacility, lohasIslandPlacement } from '../src/data/lohasIsland.ts';

const folder = '.test-artifacts/map-art-preview';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const result = { passed: false, errors: [], canvases: 0 };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(process.env.TEST_BASE_URL || 'http://127.0.0.1:5250/?scene=map-art-preview');
  await expect(page.locator('[data-map-art-preview]')).toBeVisible();
  await expect(page.getByRole('heading', { name: '台南地景・遊戲道路' })).toBeVisible();
  assert.equal(await page.locator('canvas').count(), 0, 'preview must not create a second Three.js canvas');
  assert.equal(await page.locator('[data-main-facility] [data-facility-marker]').count(), locations.length);
  assert.equal(await page.locator('[data-branch-facility]').count(), 1);
  assert.equal(await page.locator('[data-map-art-background-buildings] [data-background-building]').count(),
    buildings.filter(building => !locations.some(location => location.id === building.id) && building.id !== lohasIslandFacility.buildingId).length);

  const markerRows = await page.locator('[data-facility-marker]').evaluateAll(nodes =>
    nodes.map(node => [node.dataset.buildingId, Number(node.dataset.worldX), Number(node.dataset.worldZ), Number(node.dataset.missionOrder)]));
  locations.forEach((location, index) => {
    const row = markerRows.find(item => item[0] === location.id);
    assert(row, `missing facility ${location.id}`);
    assert.equal(row[1], location.position[0]);
    assert.equal(row[2], location.position[2]);
    assert.equal(row[3], index + 1);
  });
  const firstMarker = page.locator('[data-facility-marker="daihe"]');
  await expect(firstMarker).toHaveAttribute('data-marker-name-visible', 'false');
  await expect(firstMarker.locator('.map-art-site-name')).toHaveCount(0);
  await firstMarker.click();
  await expect(firstMarker).toHaveAttribute('data-marker-name-visible', 'true');
  await expect(firstMarker.locator('.map-art-site-name')).toHaveText('永春大和');
  await firstMarker.click();
  await firstMarker.focus();
  await page.keyboard.press('Space');
  await expect(firstMarker).toHaveAttribute('data-marker-name-visible', 'true');
  await page.keyboard.press('Enter');
  await expect(firstMarker).toHaveAttribute('data-marker-name-visible', 'false');
  await firstMarker.evaluate(node => node.blur());
  const branch = await page.locator('[data-branch-facility]').getAttribute('data-branch-facility');
  assert.equal(branch, lohasIslandFacility.facilityId);
  const island = await page.locator('[data-branch-facility] [data-facility-marker]').evaluate(node =>
    [Number(node.dataset.worldX), Number(node.dataset.worldZ)]);
  assert.deepEqual(island, [lohasIslandPlacement.x, lohasIslandPlacement.z]);
  const roadsOnMap = await page.locator('[data-road-segment]').evaluateAll(nodes =>
    nodes.map(node => ['x1', 'z1', 'x2', 'z2'].map(key => Number(node.dataset[key]))));
  assert.equal(roadsOnMap.length, roads.length);
  roads.forEach((road, index) => {
    [...nodeById.get(road.from).point, ...nodeById.get(road.to).point].forEach((coordinate, axis) =>
      assert(Math.abs(roadsOnMap[index][axis] - coordinate) < 1e-9, `road ${index} coordinate ${axis}`));
  });
  const player = await page.locator('[data-player-marker]').evaluate(node =>
    [Number(node.dataset.playerX), Number(node.dataset.playerZ)]);
  assert.deepEqual(player, [SPAWN.x, SPAWN.z]);
  const target = await page.locator('[data-mission-target="mission-1"]').evaluate(node =>
    [Number(node.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/)[1]), Number(node.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/)[2])]);
  assert.deepEqual(target, locations[0].arrival);
  const fountainMarker = await page.locator('[data-map-art-fountain]').getAttribute('transform');
  assert.equal(fountainMarker, `translate(${fountain.x} ${fountain.z})`);
  assert.equal(await page.locator('[data-map-art-mountains]').count(), 1);
  assert.equal(await page.locator('.map-art-footer').getByText(/SVG placeholder/).count(), 1);
  assert.deepEqual(result.errors, []);
  await page.screenshot({ path: `${folder}/desktop.png`, fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-map-art-preview]')).toBeVisible();
  await page.screenshot({ path: `${folder}/mobile.png`, fullPage: true });
  result.canvases = await page.locator('canvas').count();
  result.passed = true;
  result.verified = { roadsMatch: true, facilityPositionsMatch: true, missionOrder: true, spawnPosition: true,
    clickToRevealNames: true, keyboardAccessibleMarkers: true, noThreeCanvas: true };
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await writeFile(`${folder}/browser-validation.json`, JSON.stringify(result, null, 2));
}

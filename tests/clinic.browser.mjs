import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dismissDrivingGuide } from './browser-support.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5227/?quality=low';
const folder = '.test-artifacts/clinic'; await mkdir(folder, { recursive: true });
const report = { passed: false, errors: [], shaders: [], controls: false };
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && /THREE.WebGLProgram|Shader Error|GL_INVALID/.test(m.text())) report.shaders.push(m.text()); });
  await page.goto(base); await dismissDrivingGuide(page);
  await page.waitForFunction(async () => {
    const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
    const model = _roots.get(document.querySelector('canvas'))?.store.getState().scene.getObjectByName('clinic-photo-model');
    return model?.getObjectByName('clinic-signage')?.material.map.userData.branding === 'provided-sign';
  });
  const snapshot = () => page.evaluate(async () => {
    const { useGame } = await import('/src/stores/game.ts'); const s = useGame.getState();
    return { x: s.x, z: s.z, mission: s.missionIndex, reset: s.resetKey };
  });
  const before = await snapshot();
  await page.getByRole('button', { name: '建築展示', exact: true }).click();
  await page.getByLabel('展示建築', { exact: true }).selectOption('clinic'); await page.waitForTimeout(1000);
  assert.deepEqual(await snapshot(), before, 'building review must preserve city position and mission');
  await page.screenshot({ path: `${folder}/showcase.png` });
  report.model = await page.evaluate(async () => {
    const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const live = _roots.get(document.querySelector('canvas')).store.getState();
    const model = live.scene.getObjectByName('clinic-photo-model'), host = model.parent;
    const bounds = new THREE.Box3().setFromObject(host), surfaces = model.children.map(item => item.name);
    const review = new THREE.Scene(); review.background = new THREE.Color('#f0f2ed');
    for (const [i, angle] of [0, -.58, .58].entries()) {
      const clone = model.clone(true); clone.position.set((i - 1) * 11, 0, 0); clone.rotation.y = angle; review.add(clone);
    }
    review.add(new THREE.HemisphereLight('#fff8ed', '#8e9da1', 2.3));
    const sun = new THREE.DirectionalLight('#ffffff', 2.8); sun.position.set(-10, 25, 18); review.add(sun);
    const camera = new THREE.OrthographicCamera(-18, 18, 10.2, -10.2, .1, 100); camera.position.set(0, 9.2, 36); camera.lookAt(0, 6.7, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(1500, 850);
    renderer.domElement.id = 'clinic-review'; renderer.domElement.style.cssText = 'position:fixed;inset:0;z-index:99999;width:1500px;height:850px';
    document.body.appendChild(renderer.domElement); renderer.render(review, camera);
    return { surfaces, branding: model.getObjectByName('clinic-signage').material.map.userData.branding,
      bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() }, position: host.position.toArray(), rotation: host.rotation.y };
  });
  assert.deepEqual(report.model.position, [14, 0, 45]); assert.equal(report.model.rotation, Math.PI);
  assert.equal(report.model.surfaces.length, 4); assert(report.model.surfaces.includes('clinic-signage'));
  assert.equal(report.model.branding, 'provided-sign');
  await page.locator('#clinic-review').screenshot({ path: `${folder}/three-views.png` });
  await page.locator('#clinic-review').evaluate(canvas => canvas.remove());
  await page.getByRole('button', { name: '返回駕駛', exact: true }).click();
  await page.keyboard.down('w'); await expect.poll(() => page.locator('.speed-panel strong').innerText().then(Number)).toBeGreaterThan(3);
  await page.keyboard.up('w'); await page.keyboard.down('Space');
  await expect.poll(() => page.locator('.speed-panel strong').innerText().then(Number)).toBe(0); await page.keyboard.up('Space');
  await page.keyboard.press('r'); await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.locator('.speed-panel strong').innerText().then(Number)).toBeGreaterThan(3); await page.keyboard.up('ArrowUp');
  await page.keyboard.press('r'); await expect(page.locator('.route-stop.visited')).toHaveCount(0);
  report.controls = true; assert.deepEqual(report.errors, []); assert.deepEqual(report.shaders, []); report.passed = true;
  console.log('PASS: clinic exterior, existing building showcase, three-view render, stable mission/position and original W/arrows/Space/R.');
} finally { await writeFile(`${folder}/validation.json`, JSON.stringify(report, null, 2)); await browser.close(); }

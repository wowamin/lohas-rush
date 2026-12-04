import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dismissDrivingGuide } from './browser-support.mjs';
import { lohasIslandPlacement } from '../src/data/lohasIsland.ts';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5228/?quality=low';
const folder = '.test-artifacts/lohas-island'; await mkdir(folder, { recursive: true });
const report = { passed: false, errors: [], shaders: [], inputOnlyTravel: true, physicalMobileDevice: false };
const hardware = process.env.TEST_WEBGL_BACKEND === 'hardware';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: hardware ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let page;
const read = () => page.evaluate(async () => {
  const { useGame } = await import('/src/stores/game.ts'); const { explorationStore } = await import('/src/stores/exploration.ts');
  const s = useGame.getState(); return { x: s.x, z: s.z, angle: s.angle, speed: s.speed, mission: s.missionIndex, completed: s.completed, reset: s.resetKey, entry: explorationStore.getState().entries['day-work'] };
});
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /THREE.WebGLProgram|Shader Error|GL_INVALID/.test(message.text())) report.shaders.push(message.text());
    if (message.text().startsWith('ISLAND:')) console.log(message.text());
  });
  await page.goto(base); await dismissDrivingGuide(page); await page.bringToFront();
  await page.waitForFunction(async () => {
    const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
    return !!_roots.get(document.querySelector('canvas'))?.store.getState().scene.getObjectByName('building-lohas-island');
  });
  report.renderer = await page.evaluate(async () => {
    const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
    const gl = _roots.get(document.querySelector('canvas')).store.getState().gl.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  if (hardware) assert(!/SwiftShader|llvmpipe|software/i.test(report.renderer), 'hardware validation cannot silently use software WebGL');
  console.log(`ISLAND: renderer ${report.renderer}`);
  const initial = await read();
  await page.getByRole('button', { name: '建築展示', exact: true }).click();
  await page.getByLabel('展示建築', { exact: true }).selectOption('yuguang-community-center'); await page.waitForTimeout(800);
  assert.deepEqual(await read(), initial, 'building showcase must preserve the player and mainline');
  await page.screenshot({ path: `${folder}/showcase.png` });
  report.model = await page.evaluate(async () => {
    const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js'); const THREE = await import('/node_modules/.vite/deps/three.js');
    const live = _roots.get(document.querySelector('canvas')).store.getState(), model = live.scene.getObjectByName('building-lohas-island');
    const meshes = []; model.traverse(child => { if (child.isMesh) meshes.push(child); });
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#eaf0e8');
    for (const [index, angle] of [0, -.60, .60].entries()) {
      const clone = model.clone(true); clone.position.set((index - 1) * 33, 0, 0); clone.rotation.y = angle; scene.add(clone);
    }
    scene.add(new THREE.HemisphereLight('#fff8ed', '#8e9da1', 2.4));
    const sun = new THREE.DirectionalLight('#ffffff', 2.6); sun.position.set(-10, 25, 18); scene.add(sun);
    const camera = new THREE.OrthographicCamera(-51, 51, 20, -14, .1, 200); camera.position.set(0, 23, 58); camera.lookAt(0, 4, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(1530, 510);
    renderer.domElement.id = 'island-review'; renderer.domElement.style.cssText = 'position:fixed;inset:0;z-index:99999;width:1530px;height:510px';
    document.body.appendChild(renderer.domElement); renderer.render(scene, camera);
    window.__islandReview = { renderer, scene };
    return { position: model.parent.position.toArray(), rotation: model.parent.rotation.y, dimensions: model.userData.dimensions,
      instancedMeshes: meshes.filter(mesh => mesh.isInstancedMesh).length,
      uniqueInstanceGeometries: new Set(meshes.filter(mesh => mesh.isInstancedMesh).map(mesh => mesh.geometry)).size,
      meshes: meshes.length, labels: model.getObjectByName('lohas-island-signage').material.map.userData.labels,
      rearStatus: model.userData.rearStatus, interior: model.userData.interior };
  });
  assert.deepEqual(report.model.position, [lohasIslandPlacement.x, 0, lohasIslandPlacement.z]); assert.equal(report.model.rotation, lohasIslandPlacement.rotation);
  assert.deepEqual(report.model.labels, ['漁光里活動中心', '樂活島']); assert.equal(report.model.uniqueInstanceGeometries, 1);
  assert.equal(report.model.interior, false); assert.equal(report.model.rearStatus, 'estimated');
  await page.locator('#island-review').screenshot({ path: `${folder}/three-views.png` });
  await page.evaluate(() => { window.__islandReview.renderer.dispose(); window.__islandReview = null; document.querySelector('#island-review').remove(); });
  await page.getByRole('button', { name: '返回駕駛', exact: true }).click();
  report.drive = await page.evaluate(async () => {
    const { useGame } = await import('/src/stores/game.ts');
    const { findRoadRoute, nearestRoadNode } = await import('/src/data/roadNetwork.ts');
    const { lohasIslandPlacement } = await import('/src/data/lohasIsland.ts');
    const start = useGame.getState(), goal = lohasIslandPlacement.arrival;
    const points = findRoadRoute(nearestRoadNode(start.x, start.z), nearestRoadNode(...goal));
    const routeLength=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
    const travelBudget=Math.max(300000,routeLength/5*1000+90000);
    const held = new Set(), began = performance.now(); let index = 1, lastLog = 0, stalledSince = 0, recoveries = 0;
    const key = (code, down) => { if (held.has(code) === down) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
    try {
      while (performance.now() - began < travelBudget) {
        const s = useGame.getState(), distance = Math.hypot(s.x - goal[0], s.z - goal[1]);
        if (distance < 4.5) return { arrived: true, seconds: (performance.now() - began) / 1000, distance, pose: [s.x, s.z] };
        while (index < points.length - 1 && Math.hypot(s.x - points[index][0], s.z - points[index][1]) < 3) index++;
        const target = points[index], desired = Math.atan2(-(target[0] - s.x), -(target[1] - s.z));
        // Store telemetry is km/h, not the physics ref's m/s.
        const error = Math.atan2(Math.sin(desired - s.angle), Math.cos(desired - s.angle)), targetSpeed = Math.abs(error) > .6 ? 12 : 28;
        // Reuse the full-route driver's distance-based correction. A fixed
        // angular deadband permits several metres of drift on long straights.
        const threshold = Math.min(.07, 1 / Math.max(1, Math.hypot(target[0] - s.x, target[1] - s.z)));
        if (s.speed === 0 && held.has('KeyW')) {
          if (!stalledSince) stalledSince = performance.now();
          if (performance.now() - stalledSince > 1500) {
            if (++recoveries > 6) return { arrived: false, reason: 'too many collision recoveries', pose: [s.x, s.z], index };
            for (const code of ['KeyW','KeyA','KeyD','Space']) key(code, false);
            key('KeyS', true); const reverseStart = performance.now(); let backedUp = 0;
            while (performance.now() - reverseStart < 15000 && backedUp < 2) {
              await new Promise(resolve => setTimeout(resolve, 50)); const next = useGame.getState();
              backedUp = (next.x - s.x) * Math.sin(s.angle) + (next.z - s.z) * Math.cos(s.angle);
            }
            key('KeyS', false); stalledSince = 0;
            if (backedUp < 2) return { arrived: false, reason: 'reverse could not clear obstacle', index };
            continue;
          }
        } else stalledSince = 0;
        key('KeyA', error > threshold); key('KeyD', error < -threshold); key('KeyW', s.speed < targetSpeed); key('Space', s.speed > targetSpeed + 1.5);
        if (performance.now() - lastLog > 15000) { console.log(`ISLAND: driving ${s.x.toFixed(1)},${s.z.toFixed(1)}, waypoint ${index}/${points.length}, speed ${s.speed.toFixed(1)}`); lastLog = performance.now(); }
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      const s = useGame.getState(); return { arrived: false, pose: [s.x, s.z], index };
    } finally { for (const code of [...held]) key(code, false); }
  });
  assert.equal(report.drive.arrived, true, JSON.stringify(report.drive));
  await page.keyboard.down('Space');
  await expect.poll(() => page.evaluate(async () => { const { explorationStore } = await import('/src/stores/exploration.ts'); return explorationStore.getState().interactionProblem('day-work'); }), { timeout: 15000 }).toBeNull();
  await page.keyboard.up('Space'); await expect(page.locator('[data-lohas-island-prompt]')).toBeEnabled();
  await page.screenshot({ path: `${folder}/arrival.png` });
  await expect(page.locator('[data-lohas-island-prompt]')).toContainText('了解樂活島');
  await page.locator('[data-lohas-island-prompt]').click();
  await expect(page.locator('[data-card-id=day-work]')).toBeVisible();
  await expect(page.locator('.journal-location-card')).toContainText('身心障礙');
  await expect(page.locator('.journal-location-card')).toContainText('06-3911908');
  await expect(page.locator('.journal-location-card')).toContainText('臺南市安平區漁光路89巷39之2號');
  const beforeConfirmation = await read(); assert.equal(beforeConfirmation.entry.completedAt, null);
  await page.keyboard.down('w'); await page.keyboard.press('r'); await page.keyboard.up('w');
  assert.deepEqual(await read(), beforeConfirmation, 'reading pauses driving and reset');
  await page.getByRole('button', { name: '確認並記錄探索完成', exact: true }).click();
  await expect(page.locator('[data-card-mode=journal-entry]')).toBeVisible();
  const completed = await read(); assert(completed.entry.completedAt > 0); assert.equal(completed.mission, initial.mission);
  assert.equal(completed.reset, initial.reset); assert.equal(completed.completed, initial.completed);
  await page.screenshot({ path: `${folder}/journal.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-card-mode=journal-entry]')).toBeVisible();
  const card = await page.locator('.exploration-journal').boundingBox();
  assert(card.x >= 0 && card.y >= 0 && card.x + card.width <= 391 && card.y + card.height <= 845);
  await page.screenshot({ path: `${folder}/journal-mobile.png` }); report.mobileCardViewport = true;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: '關閉探索日記', exact: true }).click();
  await expect(page.locator('[data-lohas-island-prompt]')).toContainText('重讀樂活島日記');
  await page.locator('[data-lohas-island-prompt]').click();
  await expect(page.getByRole('button', { name: '確認並記錄探索完成', exact: true })).toHaveCount(0);
  assert.equal((await read()).entry.completedAt, completed.entry.completedAt);
  await page.getByRole('button', { name: '關閉探索日記', exact: true }).click();
  await page.reload(); await dismissDrivingGuide(page);
  assert.equal((await read()).entry.completedAt, completed.entry.completedAt); report.savedAndReadOnce = true;
  // Approach the facade with ordinary steering/throttle, then reverse away.
  report.collision = await page.evaluate(async () => {
    const { useGame } = await import('/src/stores/game.ts'); const { collides, CAR_RADIUS } = await import('/src/game/collision/collisionSystem.ts');
    const { obstacles } = await import('/src/data/city.ts');
    const { lohasIslandPoint } = await import('/src/data/lohasIsland.ts');
    const target = lohasIslandPoint(7, 0), steps = lohasIslandPoint(7, 8.6);
    const held = new Set(), began = performance.now(), start = useGame.getState(); let blocked = false;
    const key = (code, down) => { if (held.has(code) === down) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
    try {
      while (performance.now() - began < 45000) {
        const s = useGame.getState(), desired = Math.atan2(-(target[0] - s.x), -(target[1] - s.z));
        const error = Math.atan2(Math.sin(desired - s.angle), Math.cos(desired - s.angle));
        key('KeyA', error > .08); key('KeyD', error < -.08); key('KeyW', s.speed < 10); key('Space', s.speed > 12);
        if (collides(s.x, s.z)) throw new Error('Vehicle entered a building/fixture collider');
        if (Math.hypot(s.x - start.x, s.z - start.z) > 3 && s.speed === 0 && Math.hypot(s.x - steps[0], s.z - steps[1]) < 8) { blocked = true; break; }
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      const s = useGame.getState(), nextX = s.x - Math.sin(s.angle) * .3, nextZ = s.z - Math.cos(s.angle) * .3;
      const blockers = obstacles.filter(o => Math.abs(nextX - o.x) < o.halfX + CAR_RADIUS && Math.abs(nextZ - o.z) < o.halfZ + CAR_RADIUS).map(o => o.kind);
      return { blocked, pose: [s.x, s.z], clear: !collides(s.x, s.z), blockers };
    } finally { for (const code of [...held]) key(code, false); }
  });
  assert.equal(report.collision.blocked, true, JSON.stringify(report.collision)); assert.equal(report.collision.clear, true);
  assert(report.collision.blockers.some(kind => ['building', 'building-steps'].includes(kind)), 'the facade or steps, rather than a roadside tree, blocked the approach');
  const atWall = await read(); await page.keyboard.down('s');
  await expect.poll(async () => { const s = await read(); return Math.hypot(s.x - atWall.x, s.z - atWall.z); }, { timeout: 15000 }).toBeGreaterThan(3);
  await page.keyboard.up('s'); await page.keyboard.down('Space'); await expect.poll(async () => (await read()).speed).toBe(0); await page.keyboard.up('Space');
  report.canLeave = true; assert.equal((await read()).mission, initial.mission);
  await page.keyboard.press('c'); await page.keyboard.press('r'); await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await read()).speed).toBeGreaterThan(2); await page.keyboard.up('ArrowUp'); await page.keyboard.down('Space');
  await expect.poll(async () => (await read()).speed).toBe(0); await page.keyboard.up('Space');
  assert.equal((await read()).entry.completedAt, completed.entry.completedAt); report.originalControls = true;
  assert.deepEqual(report.errors, []); assert.deepEqual(report.shaders, []); report.passed = true;
  console.log('PASS: Lohas Island facade/signs, input-only street arrival, collision/reverse, entrance card, persisted one-time exploration and independent five-center mission.');
} catch (error) {
  if (page) { report.lastState = await read().catch(() => null); await page.screenshot({ path: `${folder}/failure.png` }).catch(() => {}); }
  throw error;
} finally { await writeFile(`${folder}/validation.json`, JSON.stringify(report, null, 2)); await browser.close(); }

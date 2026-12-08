import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { referenceWorldLayout as layout } from '../src/world/data/referenceWorldLayout.ts';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5261/';
const production = process.env.TEST_PRODUCTION === 'true';
const folder = '.test-artifacts/reference-world'; await mkdir(folder,{recursive:true});
const result = { passed:false, errors:[], sizes:[], writesToGameStorage:false, actualDriving:'not-tested' };
function sameLayout(actual, expected, at = 'layout') {
  if (typeof expected === 'number') {
    assert.equal(typeof actual,'number',at);
    assert(Number.isFinite(actual) && Math.abs(actual-expected)<1e-8,`${at}: ${actual} vs ${expected}`);
  } else if (expected && typeof expected === 'object') {
    assert.deepEqual(Object.keys(actual),Object.keys(expected),`${at} keys`);
    for (const key of Object.keys(expected)) sameLayout(actual[key],expected[key],`${at}.${key}`);
  } else assert.equal(actual,expected,at);
}
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const [name,width,height] of [['desktop',1600,1100],['mobile',390,844]]) {
    const context = await browser.newContext({viewport:{width,height},acceptDownloads:true});
    const page = await context.newPage(), modules = [];
    page.on('pageerror',error=>result.errors.push(error.message));
    page.on('request',request=>modules.push(request.url()));
    await page.addInitScript(()=>{
      localStorage.setItem('lohas-rush:journey:v1','phase-1-preserve-journey');
      localStorage.setItem('lohas-rush:exploration:v1','phase-1-preserve-exploration');
      window.__referenceWrites = [];
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key,value) { window.__referenceWrites.push(key); return original.call(this,key,value); };
    });
    const url = new URL(base); url.searchParams.set('scene','reference-world');
    await page.goto(url.href);
    const root = page.locator('[data-reference-world-preview]'), svg = page.locator('.rw-map-frame svg');
    await expect(root).toHaveAttribute('data-activated','true');
    await expect(page.getByRole('heading',{name:'把參考圖，變成同一個世界。'})).toBeVisible();
    await expect(root).toContainText('Phase 1 配置已確認，Phase 2 成果待審核');
    await expect(page.locator('[data-blueprint-facility]')).toHaveCount(6);
    await expect(page.locator('[data-traced-road]')).toHaveCount(24);
    await expect(page.locator('[data-proposed-road]')).toHaveCount(36);
    assert.equal(await page.locator('canvas').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal page overflow');
    const before = await page.evaluate(()=>JSON.stringify(localStorage));
    for (const f of layout.facilityAnchors) {
      const marker = page.locator(`[data-blueprint-facility="${f.facilityId}"]`);
      await expect(marker).toHaveAttribute('data-world-x',String(f.center[0]));
      await expect(marker).toHaveAttribute('data-world-z',String(f.center[1]));
      await expect(marker).toHaveAttribute('data-mission-order',String(f.missionOrder ?? 'branch'));
      await page.getByLabel('選擇藍圖據點').selectOption(f.facilityId);
      await expect(page.locator('[data-selected-facility]')).toHaveAttribute('data-selected-facility',f.facilityId);
    }
    await page.getByLabel('選擇藍圖據點').selectOption('daihe');
    await page.screenshot({path:`${folder}/${name}.png`,fullPage:true});
    for (const label of ['設定碰撞範圍','入口、抵達點與車格','任務與探索觸發圈']) await page.getByLabel(label,{exact:true}).check();
    await expect(page.locator('[data-collision]')).toHaveCount(6);
    await expect(page.locator('[data-trigger]')).toHaveCount(17);
    await expect(page.locator('[data-parking]')).toHaveCount(28);
    await expect(page.locator('[data-entrance]')).toHaveCount(6);
    await page.getByLabel('顯示路網推算路徑').check();
    await expect(page.locator('.rw-route-note')).toContainText('實際可達性仍待 Phase 2 驗證');
    await page.screenshot({path:`${folder}/${name}-layers.png`,fullPage:true});
    await page.getByLabel('顯示路網推算路徑').uncheck();
    for (const label of ['設定碰撞範圍','入口、抵達點與車格','任務與探索觸發圈']) await page.getByLabel(label,{exact:true}).uncheck();
    const originalView = await svg.getAttribute('viewBox');
    await page.getByRole('button',{name:'市區放大',exact:true}).click();
    const zoomView = await svg.getAttribute('viewBox'); assert.notEqual(zoomView,originalView);
    await svg.scrollIntoViewIfNeeded();
    const box = await svg.boundingBox();
    await page.mouse.move(box.x+box.width*.2,box.y+box.height*.6); await page.mouse.down();
    await page.mouse.move(box.x+box.width*.2+25,box.y+box.height*.6+20,{steps:5}); await page.mouse.up();
    assert.notEqual(await svg.getAttribute('viewBox'),zoomView);
    await page.getByRole('button',{name:'完整畫布',exact:true}).click();
    await expect(svg).toHaveAttribute('viewBox',originalView);
    await page.getByRole('button',{name:'原始參考',exact:true}).click();
    await expect(page.locator('[data-reference-overlay]')).toHaveAttribute('opacity','1');
    const imageURL = await page.locator('[data-reference-overlay]').getAttribute('href');
    const response = await page.request.get(new URL(imageURL,base).href); assert.equal(response.status(),200);
    await expect(page.locator('[data-blueprint-draft]')).toHaveAttribute('visibility','hidden');
    await page.getByRole('button',{name:'疊圖比對',exact:true}).click();
    await page.getByLabel('參考圖透明度',{exact:true}).focus(); await page.keyboard.press('End');
    await expect(page.locator('[data-reference-overlay]')).toHaveAttribute('opacity','1');
    await page.keyboard.press('Home'); await expect(page.locator('[data-reference-overlay]')).toHaveAttribute('opacity','0');
    for(let i=0;i<45;i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-reference-overlay]')).toHaveAttribute('opacity','0.45');
    await svg.scrollIntoViewIfNeeded();
    await svg.screenshot({path:`${folder}/${name}-overlay.png`});
    if (name==='desktop') await svg.screenshot({path:'docs/reference-world/overlay.png'});
    await page.getByRole('button',{name:'新配置',exact:true}).click();
    // Keyboard selection and export exercise the actual controls.
    await page.locator('[data-blueprint-facility="lohas-island"]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('[data-selected-facility]')).toHaveAttribute('data-selected-facility','lohas-island');
    const [download] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'匯出藍圖 JSON',exact:true}).click()]);
    const downloaded = JSON.parse(await readFile(await download.path(),'utf8'));
    sameLayout(downloaded,JSON.parse(JSON.stringify(layout)));
    assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before);
    const writes = await page.evaluate(()=>window.__referenceWrites);
    assert.deepEqual(writes,[],'preview must not write game storage');
    assert.equal(modules.some(url=>url.includes('/src/stores/game')||url.includes('/src/stores/exploration')||url.includes('/src/game/Car.tsx')),false);
    assert.deepEqual(result.errors,[]);
    result.sizes.push({name,width,height,modeSwitch:true,opacity0to100:true,zoomAndPan:true,sixAnchors:true,entrances:6,triggers:17,parkingSpaces:28,storageUnchanged:true,exportMatches:true});
    await context.close();
  }
  if (!production) {
    const staticPage = await browser.newPage({viewport:{width:1536,height:1024}});
    await staticPage.goto(new URL('docs/reference-world/preview.svg',base).href);
    await expect(staticPage.locator('svg')).toBeVisible();
    await staticPage.screenshot({path:'docs/reference-world/preview.png'});
    await staticPage.close();
  }
  result.passed = true;
} finally {
  await browser.close(); await writeFile(`${folder}/browser-validation.json`,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
}

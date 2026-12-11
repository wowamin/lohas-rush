import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {dismissDrivingGuide} from './browser-support.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5270/?quality=low';
const folder='.test-artifacts/landscape-hud-20261211';await mkdir(folder,{recursive:true});
const report={passed:false,errors:[],views:[]},browser=await chromium.launch({channel:'chrome',headless:true});
const box=async(page,selector)=>page.locator(selector).boundingBox();
const overlaps=(a,b)=>a&&b&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
const reachable=async locator=>{
  await expect(locator).toBeVisible();
  await expect.poll(()=>locator.evaluate(node=>{const r=node.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})).toBe(true);
};
try{
  for(const [width,height,touch]of[[844,390,true],[932,430,true],[932,430,false],[568,320,true]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});page.on('pageerror',e=>report.errors.push(e.message));
    await page.goto(base);await dismissDrivingGuide(page);await page.evaluate(()=>document.fonts.ready);
    await expect(page.locator('.mission-panel')).toHaveClass(/is-collapsed/);
    const expand=page.getByRole('button',{name:'展開資訊欄',exact:true});await reachable(expand);
    const brand=await box(page,'.brand'),speed=await box(page,'.speed-panel');
    assert(speed.height<115&&speed.x<=60,'landscape speed stays compact on the left');
    assert(speed.y+speed.height<=height-19,'speed stays within the visible viewport');
    assert(!overlaps(brand,await expand.boundingBox()),'collapsed mission handle clears the title');
    await expand.click();await expect(page.locator('.mission-panel')).not.toHaveClass(/is-collapsed/);
    await expect.poll(async()=>{const mission=await box(page,'.mission-panel');return mission.x>=24&&!overlaps(brand,mission)&&!overlaps(speed,mission);}).toBe(true);
    const mission=await box(page,'.mission-panel');assert(mission.y>=brand.y+brand.height+4,'expanded mission begins below the whole brand');
    const scroll=await page.locator('#mission-details').evaluate(node=>({height:node.clientHeight,content:node.scrollHeight,overflow:getComputedStyle(node).overflowY}));
    assert(scroll.height>=40&&scroll.content>scroll.height&&scroll.overflow==='auto','mission text has an independently scrollable viewport');
    await page.screenshot({path:`${folder}/after-${width}-${touch}-expanded.png`});
    const reset=page.locator('#mission-details').getByRole('button',{name:'重新開始旅程'});await reset.scrollIntoViewIfNeeded();await reachable(reset);await reset.click();
    await reachable(page.locator('.camera-switch'));await page.locator('.camera-switch').click();
    await page.getByRole('button',{name:'縮小資訊欄',exact:true}).click();await expect(page.locator('.mission-panel')).toHaveClass(/is-collapsed/);
    await reachable(page.getByRole('button',{name:'展開資訊欄',exact:true}));
    assert(!overlaps(await box(page,'.brand'),await box(page,'.destination-strip')),'collapsed destination clears the brand');
    assert(!overlaps(await box(page,'.brand'),await box(page,'.passenger-panel')),'passenger information clears the title');
    assert(!overlaps(await box(page,'.speed-panel'),await box(page,'.passenger-panel')),'passenger information clears the speed panel');
    assert(!overlaps(await box(page,'.touch-brake'),await box(page,'.passenger-panel')),'passenger information clears the pedals');
    await reachable(page.locator('.touch-gas'));await reachable(page.locator('.touch-brake'));
    const gas=await box(page,'.touch-gas');await page.mouse.move(gas.x+gas.width/2,gas.y+gas.height/2);await page.mouse.down();
    await expect(page.locator('.touch-gas')).toHaveAttribute('aria-pressed','true');await expect.poll(()=>page.locator('.speed-panel strong').innerText().then(Number)).toBeGreaterThan(0);await page.mouse.up();
    await page.locator('.touch-brake').focus();await page.keyboard.down('Space');await expect.poll(()=>page.locator('.speed-panel strong').innerText().then(Number)).toBe(0);await page.keyboard.up('Space');
    await page.screenshot({path:`${folder}/after-${width}-${touch}-collapsed.png`});
    report.views.push({width,height,touch,brand,mission,speed,scroll,buttons:true,driving:true});await page.close();
  }
  for(const [width,height]of[[390,844],[1440,900]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<850,isMobile:width<850});page.on('pageerror',e=>report.errors.push(e.message));
    await page.goto(base);await dismissDrivingGuide(page);await page.evaluate(()=>document.fonts.ready);
    await reachable(page.getByRole('button',{name:'操作說明',exact:true}));await page.screenshot({path:`${folder}/after-${width}-regression.png`});
    report.views.push({width,height,regression:true});await page.close();
  }
  assert.deepEqual(report.errors,[]);report.passed=true;
}finally{await browser.close();await writeFile(`${folder}/validation.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}

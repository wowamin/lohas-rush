import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dismissDrivingGuide } from './browser-support.mjs';
import {worldMap} from '../src/world/data/referenceEnvironment.ts';
import {CITY_LIMIT} from '../src/data/roadNetwork.ts';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5210/?quality=low';
await mkdir('.test-artifacts/minimap', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
const overlaps = (a,b) => Math.min(a.right,b.right)-Math.max(a.x,b.x)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1;
try {
  for (const [name,width,height,touch] of [['desktop',1440,900,false],['mobile',390,844,true],['small',320,568,true],['landscape',568,320,true]]) {
    const page = await browser.newPage({ viewport: { width,height }, isMobile:touch, hasTouch:touch });
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base);await dismissDrivingGuide(page);
    const map=page.locator('.route-map'),toggle=page.locator('.route-map-toggle');
    await expect(map).toHaveClass(/is-collapsed/);await expect(toggle).toHaveAttribute('aria-expanded','false');
    const compactViewBox=(await page.locator('.route-map svg').getAttribute('viewBox')).split(' ').map(Number);
    const mapRadius=(CITY_LIMIT+2)/5;
    assert(Math.abs(compactViewBox[2]-mapRadius*2)<.01,'compact map covers an approximate 1km radius');
    const compactVehicle=(await page.locator('.map-vehicle').getAttribute('transform')).match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
    assert(Math.abs(compactViewBox[0]+compactViewBox[2]/2-compactVehicle[0])<.01&&Math.abs(compactViewBox[1]+compactViewBox[3]/2-compactVehicle[1])<.01,'compact map is centered on the current location');
    const boxes=await page.locator('.route-map, header, footer, .destination-strip, .graphics-toolbar, .passenger-panel, .speed-panel, .touch-button, .touch-joystick').evaluateAll(nodes=>nodes.filter(node=>node.checkVisibility()).map(node=>{const r=node.getBoundingClientRect();return{name:node.className||node.tagName,x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
    const compact=boxes.find(box=>box.name.startsWith('route-map'));
    assert(compact.x>=0&&compact.y>=0&&compact.right<=width&&compact.bottom<=height);
    for(const other of boxes.filter(box=>box!==compact))assert(!overlaps(compact,other),JSON.stringify({name,compact,other}));
    await page.screenshot({path:`.test-artifacts/minimap/${name}-compact.png`});
    const before=await page.locator('.map-vehicle').getAttribute('transform');
    // Click the map itself, away from the small label, to exercise the full hit area.
    const x=compact.x+(compact.right-compact.x)/2,y=compact.y+(compact.bottom-compact.y)*.75;
    if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await expect(map).not.toHaveClass(/is-collapsed/);await expect(toggle).toHaveAttribute('aria-expanded','true');
    await expect(page.locator('.route-map svg')).toHaveAttribute('viewBox',`${worldMap.minX} ${worldMap.minZ} ${worldMap.size} ${worldMap.size}`);
    assert.equal(await page.locator('.map-vehicle').getAttribute('transform'),before,'opening the map does not reset or move the car');
    const expanded=await map.boundingBox();assert(expanded.width>compact.right-compact.x);
    assert(expanded.x>=0&&expanded.y>=0&&expanded.x+expanded.width<=width+1&&expanded.y+expanded.height<=height+1);
    if(name==='mobile'||name==='landscape'){
      if(name==='landscape')await page.evaluate(async()=>{const {useGame}=await import('/src/stores/game.ts');useGame.setState({x:420,z:-275});});
      await page.locator('.route-map-scope').click();
      await expect(map).not.toHaveClass(/is-geographic/);
      const city=await map.boundingBox();
      const cityViewBox=(await page.locator('#route-map-content').getAttribute('viewBox')).split(' ').map(Number);
      const cityVehicle=(await page.locator('.map-vehicle').getAttribute('transform')).match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
      assert(Math.abs(cityViewBox[2]-mapRadius*2)<.01);
      assert(Math.abs(cityViewBox[0]+cityViewBox[2]/2-cityVehicle[0])<.01&&Math.abs(cityViewBox[1]+cityViewBox[3]/2-cityVehicle[1])<.01,'city map shows an approximate 1km-radius area centered on the current location');
      if(name==='landscape'){
        assert(Math.abs(city.width-expanded.width*1.2)<1,JSON.stringify({globalWidth:expanded.width,cityWidth:city.width}));
        assert(city.x>=0&&city.y>=0&&city.x+city.width<=width+1&&city.y+city.height<=height+1,JSON.stringify(city));
      }
      const labelFontSize=await page.locator('.map-center-label').first().evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
      assert(Math.abs(labelFontSize-10*96/72)<.1,`city facility labels are 10pt on ${name} screens: ${labelFontSize}px`);
      await page.locator('.route-map-scope').click();
      await expect(map).toHaveClass(/is-geographic/);
    }
    const current=page.locator('[data-map-current-location]');
    await expect(current.locator('.map-current-dot')).toBeVisible();await expect(current.locator('.map-current-label')).toHaveCount(0);await expect(current).not.toContainText('目前位置');
    // Compare the rendered dot with the live SVG world-to-screen projection.
    // This catches a fixed marker, the wrong world axes, and a shrinking dot.
    const checkCurrentPosition=async()=>{
      const position=await page.evaluate(()=>{
        const dot=document.querySelector('.map-current-dot'),bounds=dot.getBoundingClientRect();
        const point=new DOMPoint(0,0).matrixTransform(document.querySelector('.map-vehicle').getScreenCTM());
        return{dx:bounds.x+bounds.width/2-point.x,dy:bounds.y+bounds.height/2-point.y,diameter:parseFloat(getComputedStyle(dot).width)};
      });
      assert(Math.abs(position.dx)<1&&Math.abs(position.dy)<1,JSON.stringify(position));
      assert(Math.abs(position.diameter-40/3)<.1,'current-location dot stays 10pt at every viewport');
    };
    await checkCurrentPosition();
    await page.screenshot({path:`.test-artifacts/minimap/${name}-expanded.png`});
    await toggle.evaluate(button=>button.blur());
    const start=before.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g).map(Number);
    await page.keyboard.down('w');
    await expect.poll(async()=>{
      const now=(await page.locator('.map-vehicle').getAttribute('transform')).match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g).map(Number);
      return Math.hypot(now[0]-start[0],now[1]-start[1]);
    },{timeout:20000}).toBeGreaterThan(10);
    await page.keyboard.up('w');await page.keyboard.down('Space');
    await expect.poll(()=>page.locator('.speed-panel strong').innerText().then(Number),{timeout:15000}).toBe(0);
    await page.keyboard.up('Space');await checkCurrentPosition();
    await page.screenshot({path:`.test-artifacts/minimap/${name}-moved.png`});
    await page.keyboard.press('r');
    await expect(page.locator('.map-vehicle')).toHaveAttribute('transform',before);await checkCurrentPosition();
    await toggle.click();await expect(map).toHaveClass(/is-collapsed/);
    await toggle.focus();await page.keyboard.press('Enter');await expect(map).not.toHaveClass(/is-collapsed/);
    await page.keyboard.press('Space');await expect(map).toHaveClass(/is-collapsed/);
    await page.reload();await dismissDrivingGuide(page);await expect(map).toHaveClass(/is-collapsed/);
    assert.deepEqual(errors,[]);results.push({name,width,height,defaultCompact:true,clickAnywhere:true,keyboard:true,reloadCompact:true,noControlOverlap:true,currentLocation10pt:true,currentLocationTracksDrivingAndReset:true});
    await page.close();console.log(`PASS: ${name} compact/expanded GPS, fixed 10pt current location, live driving/reset tracking, keyboard, reload and control clearance.`);
  }
  await writeFile('.test-artifacts/minimap/validation.json',JSON.stringify({passed:true,results},null,2));
} finally {await browser.close();}

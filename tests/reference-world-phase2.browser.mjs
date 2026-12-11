import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {referenceWorldLayout as layout,roads} from '../src/world/data/referenceWorld.ts';
import {SPAWN} from '../src/data/roadNetwork.ts';
import {dismissDrivingGuide} from './browser-support.mjs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5263/';
const folder='.test-artifacts/reference-world-phase2',docs='docs/reference-world/phase-2';
await mkdir(folder,{recursive:true});await mkdir(docs,{recursive:true});
// Restart Vite after source changes: the unversioned state imports below must
// resolve to the same module instance as the application, without HMR suffixes.
const result={date:new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Taipei'}),passed:false,errors:[],renderer:null,sites:[],scenery:[],driving:false,fullSixSiteDriving:'not-tested-phase-2'};
const browser=await chromium.launch({channel:'chrome',headless:true,args:process.env.TEST_WEBGL_BACKEND==='software'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
try{
 const page=await browser.newPage({viewport:{width:1536,height:1024}});
 page.on('pageerror',e=>result.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Shader Error|THREE.WebGLProgram|GL_INVALID/.test(m.text()))result.errors.push(m.text());});
 await page.goto(`${base}?scene=world-overview&quality=low`);
 await page.waitForFunction(()=>window.__LOHAS_WORLD_REVIEW__?.buildings?.every(b=>b.position),{},{timeout:60000});
 await expect(page.locator('canvas')).toHaveCount(1);
 await expect(page.locator('main')).toHaveAttribute('data-loading-state','ready',{timeout:60000});
 await page.waitForFunction(()=>window.__LOHAS_RENDERING__?.environment==='ready',{},{timeout:60000});
 await page.waitForFunction(()=>window.__LOHAS_WORLD_REVIEW__?.centralCampus?.modelLoaded,{},{timeout:60000});
 const data=await page.evaluate(()=>window.__LOHAS_WORLD_REVIEW__);
 for(const f of layout.facilityAnchors){const b=data.buildings.find(b=>b.facilityId===f.facilityId);assert.deepEqual(b.position,[f.center[0],0,f.center[1]]);assert(Math.abs(b.rotation-f.rotation)<1e-8);}
 assert.equal(data.roadSegments.length,roads.length);
 result.sites=data.buildings;
 assert.deepEqual(data.centralCampus.headquarters,[layout.centralHeadquarters.center[0],0,layout.centralHeadquarters.center[1]]);
 assert.deepEqual(data.centralCampus.fountain,[layout.centralHeadquarters.fountain.center[0],0,layout.centralHeadquarters.fountain.center[1]]);
 result.centralCampus=data.centralCampus;
 result.environment=data.environment;
 assert(data.environment.shoreBreak&&data.environment.mountains);assert(data.environment.triangles<20000);assert(data.environment.trees>400);
 assert.equal(data.environment.groundedForest,data.environment.forest,'all forest crowns sample the actual rendered slope');
 for(const f of layout.facilityAnchors)assert.deepEqual(data.portals.find(p=>p.facilityId===f.facilityId).position,[f.portalPosition[0],0,f.portalPosition[1]]);
 result.portals=data.portals;
 result.renderer=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
 await page.screenshot({path:`${docs}/top-down.png`});
 await page.getByRole('button',{name:'斜俯視',exact:true}).click();
 await expect(page.locator('canvas')).toHaveAttribute('data-inspection-mode','oblique');
 await page.screenshot({path:`${docs}/oblique.png`});
 for(const id of ['headquarters','coast','mountains','countryside']){
   await page.getByLabel('檢查3D地景').selectOption(id);
   await expect(page.locator('canvas')).toHaveAttribute('data-inspection-mode','scenery');
   await page.waitForFunction(id=>window.__LOHAS_WORLD_REVIEW__?.scenery===id,id);
   await page.screenshot({path:`${docs}/${id}.png`});result.scenery.push(id);
 }
 for(const f of layout.facilityAnchors){
   await page.getByLabel('檢查3D據點').selectOption(f.facilityId);
   await expect(page.locator('canvas')).toHaveAttribute('data-inspection-mode','site');
   await page.screenshot({path:`${docs}/${f.facilityId}.png`});
 }
 await page.goto(`${base}?quality=low`);await dismissDrivingGuide(page);await page.bringToFront();
 await page.locator('canvas').click({position:{x:768,y:650}});await expect.poll(()=>page.evaluate(()=>document.hasFocus())).toBe(true);
 const before=await page.evaluate(async()=>{const{useGame}=await import('/src/stores/game.ts');const s=useGame.getState();return{x:s.x,z:s.z,mission:s.missionIndex};});
 await page.keyboard.down('w');
 await expect.poll(async()=>page.evaluate(async()=>{const{useGame}=await import('/src/stores/game.ts');const s=useGame.getState();return Math.hypot(s.x-354,s.z-478);}),{timeout:15000}).toBeGreaterThan(8);
 await page.keyboard.up('w');await page.keyboard.down('Space');
 await expect.poll(()=>page.locator('.speed-panel strong').innerText().then(Number),{timeout:15000}).toBe(0);await page.keyboard.up('Space');
 await page.screenshot({path:`${docs}/driving.png`});
 await page.getByRole('button',{name:'展開完整 GPS 地圖'}).click();
 const map=await page.evaluate(async()=>{const{useGame}=await import('/src/stores/game.ts');const s=useGame.getState(),marker=document.querySelector('[data-map-current-location]');return{x:s.x,z:s.z,marker:marker?.getAttribute('style')};});
 assert(Math.hypot(map.x-before.x,map.z-before.z)>8);
 assert.equal(await page.locator('[data-map-headquarters]').getAttribute('transform'),`translate(${layout.centralHeadquarters.center.join(' ')})`);
 assert.equal(await page.locator('[data-map-fountain]').getAttribute('transform'),`translate(${layout.centralHeadquarters.fountain.center.join(' ')})`);
 for(const f of layout.facilityAnchors.filter(f=>f.missionOrder)){const circle=page.locator(`[data-map-center="${f.facilityId}"] .map-center-dot`);assert.equal(Number(await circle.getAttribute('cx')),f.center[0]);assert.equal(Number(await circle.getAttribute('cy')),f.center[1]);}
 await page.screenshot({path:`${docs}/map-driving-sync.png`});
 await page.keyboard.press('r');
 await expect.poll(async()=>page.evaluate(async()=>{const{useGame}=await import('/src/stores/game.ts');const s=useGame.getState();return[s.x,s.z,s.missionIndex];})).toEqual([SPAWN.x,SPAWN.z,0]);
 result.driving=true;result.mapGeometryMatches=true;result.reset=true;
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 mobile.on('pageerror',e=>result.errors.push(e.message));
 mobile.on('console',m=>{if(m.type()==='error'&&/Shader Error|THREE.WebGLProgram|GL_INVALID/.test(m.text()))result.errors.push(m.text());});
 await mobile.goto(`${base}?quality=low`);await dismissDrivingGuide(mobile);await expect(mobile.locator('canvas')).toHaveCount(1);
 await mobile.screenshot({path:`${docs}/mobile-driving.png`});
 result.mobile={width:390,height:844,loaded:true,canvasCount:1};await mobile.close();
 assert.deepEqual(result.errors,[]);result.passed=true;
}finally{await browser.close();await writeFile(`${folder}/browser-validation.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));}

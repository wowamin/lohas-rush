import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {candidatePlacements} from '../src/world/systems/facilityPreview.ts';
import {compareFacilities} from '../src/world/systems/facilityPlacement.ts';
import {roads,nodeById} from '../src/data/roadNetwork.ts';

const folder='.test-artifacts/geography-review';await mkdir(folder,{recursive:true});
const expected=candidatePlacements(compareFacilities([]));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const result={passed:false,scales:[],simulatedPlayerTelemetry:false};
try {
 const page=await browser.newPage({viewport:{width:1440,height:1100}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:5231/?scene=debug-map');
 await expect(page.locator('[data-debug-map]')).toHaveAttribute('data-district-count','37');
 await page.getByRole('button',{name:/Geographic Preview/}).click();
 await page.getByLabel('選擇據點').selectOption('daihe');
 for(const label of ['碰撞範圍','任務／探索觸發','入口與停車'])await page.getByLabel(label,{exact:true}).check();
 const svg=page.locator('[data-map-renderer]');
 const worldMarkers=()=>page.locator('[data-candidate-facility] circle').evaluateAll(nodes=>nodes.map(n=>[n.parentElement.getAttribute('data-candidate-facility'),Number(n.getAttribute('cx')),Number(n.getAttribute('cy'))]));
 const markers=await worldMarkers();
 const roadCoordinates=await page.locator('[data-scene-road]').evaluateAll(nodes=>nodes.map(n=>['x1','y1','x2','y2'].map(k=>Number(n.getAttribute(k)))));
 assert.equal(roadCoordinates.length,roads.length);
 roads.forEach((r,i)=>[...nodeById.get(r.from).point,...nodeById.get(r.to).point].forEach((v,j)=>assert(Math.abs(roadCoordinates[i][j]-v)<1e-9,`road ${i} endpoint ${j}`)));
 for(const [scale,button]of [['world','台南全域'],['region','區域縮放'],['block','街區縮放']]) {
   await page.getByRole('button',{name:button,exact:true}).click();
   await expect(svg).toHaveAttribute('data-map-scale',scale);
   assert.deepEqual(await worldMarkers(),markers);
   for(const p of expected) {
     const actual=await page.locator(`[data-candidate-facility="${p.facilityId}"] circle`).evaluate(node=>{
       const point=new DOMPoint(Number(node.getAttribute('cx')),Number(node.getAttribute('cy'))),matrix=node.getScreenCTM();
       const screen=point.matrixTransform(matrix),world=screen.matrixTransform(matrix.inverse());return[world.x,world.y];
     });
     assert(Math.hypot(actual[0]-p.worldPosition[0],actual[1]-p.worldPosition[2])<1e-8);
   }
   await svg.screenshot({path:`${folder}/unified-${scale}.png`});result.scales.push(scale);
 }
 await svg.scrollIntoViewIfNeeded();const box=await svg.boundingBox();
 const before=await svg.getAttribute('viewBox');await page.mouse.move(box.x+box.width*.55,box.y+box.height*.45);
 await page.mouse.down();await page.mouse.move(box.x+box.width*.55+65,box.y+box.height*.45+35,{steps:8});await page.mouse.up();
 assert.notEqual(await svg.getAttribute('viewBox'),before);assert.deepEqual(await worldMarkers(),markers);
 await page.mouse.wheel(0,-160);await expect.poll(async()=>Number((await svg.getAttribute('viewBox')).split(' ')[2])).toBeLessThan(220);
 const size=Number((await svg.getAttribute('viewBox')).split(' ')[2]);assert(size<220);assert.deepEqual(await worldMarkers(),markers);
 const selected=page.locator('[data-candidate-facility="daihe"] circle');
 await page.getByRole('button',{name:'街區縮放',exact:true}).click();await selected.click();
 const focused=(await svg.getAttribute('viewBox')).split(' ').map(Number),daihe=expected.find(p=>p.facilityId==='daihe');
 assert(Math.abs(focused[0]+focused[2]/2-daihe.worldPosition[0])<1e-8);
 await page.evaluate(async()=>{const {useGame}=await import('/src/stores/game.ts');useGame.getState().setTelemetry(0,0,125,-345,0);});
 await expect(page.locator('[data-preview-player]')).toHaveAttribute('cx','125');await expect(page.locator('[data-preview-player]')).toHaveAttribute('cy','-345');
 await page.getByRole('button',{name:'回到玩家位置',exact:true}).click();
 const playerView=(await svg.getAttribute('viewBox')).split(' ').map(Number);assert.equal(playerView[0]+playerView[2]/2,125);assert.equal(playerView[1]+playerView[2]/2,-345);
 result.simulatedPlayerTelemetry=true;
 await page.getByRole('button',{name:'台南全域',exact:true}).click();await expect(svg).toHaveAttribute('data-map-scale','world');
 assert.deepEqual(errors,[]);Object.assign(result,{passed:true,markersStable:true,roadsMatchScene:true,pan:true,continuousWheelZoom:true,clickFocus:true,resetWorldBounds:true,pageErrors:errors});
 console.log('PASS: one renderer, world/region/block inverse coordinates, scene roads, pan/wheel, click focus, simulated player telemetry and recenter.');
}finally{await browser.close();await writeFile(`${folder}/unified-map-validation.json`,JSON.stringify(result,null,2));}

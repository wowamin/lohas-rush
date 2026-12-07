import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {dismissDrivingGuide,dismissOrientationNotice} from './browser-support.mjs';
import {worldMap,boundarySource} from '../src/data/geography/tainanWorld.ts';
const folder='.test-artifacts/geography';await mkdir(folder,{recursive:true});
const hardware=process.env.TEST_WEBGL_BACKEND==='hardware';
const browser=await chromium.launch({channel:'chrome',headless:true,args:hardware?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={passed:false,errors:[],shaders:[],sourceVersion:boundarySource.version};
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Shader Error|THREE.WebGLProgram|GL_INVALID/.test(m.text()))report.shaders.push(m.text());});
  await page.goto(process.env.TEST_BASE_URL||'http://127.0.0.1:5228/?quality=low');await dismissDrivingGuide(page);
  await page.waitForFunction(()=>window.__LOHAS_RENDERING__?.environment==='ready');
  const read=()=>page.evaluate(async()=>{const{useGame}=await import('/src/stores/game.ts');const s=useGame.getState();return{x:s.x,z:s.z,mission:s.missionIndex,completed:s.completed};});
  const before=await read();
  report.scene=await page.evaluate(async()=>{
    const{_roots}=await import('/node_modules/.vite/deps/@react-three_fiber.js');const s=_roots.get(document.querySelector('canvas')).store.getState();
    const gl=s.gl.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const forest=s.scene.getObjectByName('vegetation-background-forest'),near=s.scene.getObjectByName('vegetation-crowns-far');
    const terrain=s.scene.getObjectByName('tainan-geography');
    return{renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),terrainMeshes:terrain.children.length,triangles:terrain.userData.triangles,forestInstances:forest.count,sharedForestGeometry:forest.geometry===near.geometry,forestShadows:forest.castShadow,far:s.camera.far,sourceCRS:terrain.userData.sourceCRS};
  });
  if(hardware)assert(!/SwiftShader|llvmpipe|software/i.test(report.scene.renderer));
  assert.equal(report.scene.sharedForestGeometry,true);assert.equal(report.scene.forestShadows,false);assert(report.scene.forestInstances>0);assert.equal(report.scene.far,12000);
  const outline=await page.locator('[data-map-geography]').getAttribute('d');assert(outline.length>1000);
  await page.getByRole('button',{name:'展開完整 GPS 地圖',exact:true}).click();
  await expect(page.locator('.route-map svg')).toHaveAttribute('viewBox',`${worldMap.minX} ${worldMap.minZ} ${worldMap.size} ${worldMap.size}`);
  await expect(page.locator('[data-map-terrain]')).toBeVisible();
  await expect(page.locator('[data-map-mountains]')).toBeVisible();
  await expect(page.locator('[data-map-coastline]')).toBeVisible();
  await expect(page.locator('[data-open-playable-area]')).toBeVisible();
  await expect(page.locator('[data-map-road]')).not.toHaveCount(0);
  await expect(page.locator('[data-map-isometric-building]')).toHaveCount(0);
  await expect(page.locator('[data-map-center] .map-center-dot')).toHaveCount(5);
  await expect(page.locator('[data-map-facility] .map-island-dot')).toBeVisible();
  await expect(page.locator('.map-current-dot')).toBeVisible();
  await expect(page.locator('[data-map-label]')).toHaveCount(0);
  const firstSite=page.locator('[data-map-center]').first(),firstSiteId=await firstSite.getAttribute('data-map-center');
  await firstSite.focus();await page.keyboard.press('Enter');
  await expect(page.locator(`[data-map-label="${firstSiteId}"]`)).toBeVisible();
  await page.locator('[data-map-facility="lohas-island"]').click();
  await expect(page.locator('[data-map-label]')).toHaveCount(1);
  await expect(page.locator('[data-map-label="lohas-island"]')).toBeVisible();
  const globalLabels=await page.locator('[data-map-label]').evaluateAll(labels=>labels.map(label=>{
    const markerId=label.dataset.mapLabel;
    const marker=document.querySelector(`[data-map-center="${markerId}"]`)??document.querySelector(`[data-map-facility="${markerId}"]`);
    const labelBounds=label.getBoundingClientRect(),markerBounds=marker.getBoundingClientRect();
    return{fontSize:parseFloat(getComputedStyle(label).fontSize),above:labelBounds.bottom<markerBounds.top,centered:Math.abs((labelBounds.left+labelBounds.right-markerBounds.left-markerBounds.right)/2)<1};
  }));
  assert.equal(globalLabels.length,1);assert(globalLabels.every(label=>Math.abs(label.fontSize-8*96/72)<.1&&label.above&&label.centered),JSON.stringify(globalLabels));
  await page.locator('[data-map-facility="lohas-island"]').click();
  await expect(page.locator('[data-map-label]')).toHaveCount(0);
  await expect(page.locator('.map-ocean-region')).toHaveText('臺灣海峽');
  await page.getByRole('button',{name:'畫面設定',exact:true}).click();
  assert(await page.evaluate(()=>Number(getComputedStyle(document.querySelector('.graphics-controls')).zIndex)>Number(getComputedStyle(document.querySelector('.route-map')).zIndex)),'quality controls remain above the expanded map');
  await page.getByRole('button',{name:'畫面設定',exact:true}).click();
  await page.locator('.route-map').screenshot({path:`${folder}/map-desktop.png`});
  await page.getByRole('button',{name:'市區放大',exact:true}).click();
  await expect(page.locator('.route-map svg')).toHaveAttribute('viewBox','-722 -722 1444 1444');
  await expect(page.locator('[data-map-city-block]')).not.toHaveCount(0);
  await expect(page.locator('[data-map-city-buildings]')).toBeVisible();
  await expect(page.locator('[data-map-fountain]')).toBeVisible();
  assert.equal(await page.locator('[data-map-geography]').getAttribute('d'),outline);
  await page.locator('.route-map').screenshot({path:`${folder}/map-city.png`});
  await page.getByRole('button',{name:'台南全域',exact:true}).click();
  // Independent inspection cameras of the actual live scene. No vehicle or
  // mission state is changed, and this does not substitute for road tests.
  for(const view of ['overview','coast','east']){
    if(view==='coast'){
      await page.getByRole('button',{name:'建築展示',exact:true}).click();
      await page.getByLabel('展示建築',{exact:true}).selectOption('yuguang-community-center');
      await page.waitForTimeout(1000);
    }
    await page.evaluate(async({view,map})=>{
      const{_roots}=await import('/node_modules/.vite/deps/@react-three_fiber.js');const T=await import('/node_modules/.vite/deps/three.js');
      const s=_roots.get(document.querySelector('canvas')).store.getState(),scene=s.scene.clone(true);scene.fog=null;scene.background=new T.Color('#d5e2e4');
      scene.traverse(o=>{if(o.isInstancedMesh&&o.userData.staticSurface)o.visible=o.count>0;});
      let camera;
      if(view==='overview'){
        camera=new T.OrthographicCamera(-map.size/2,map.size/2,map.size/2,-map.size/2,1,24000);
        camera.position.set(map.minX+map.size/2,14000,map.minZ+map.size/2);camera.up.set(0,0,-1);camera.lookAt(camera.position.x,0,camera.position.z);
      }else{
        camera=new T.PerspectiveCamera(52,1440/1000,5,16000);
        if(view==='coast'){camera.position.set(-1400,180,1190);camera.lookAt(-1080,0,900);}
        else{camera.position.set(150,70,300);camera.lookAt(2300,220,-100);}
      }
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1440,view==='overview'?1440:1000);
      renderer.outputColorSpace=s.gl.outputColorSpace;renderer.toneMapping=s.gl.toneMapping;renderer.toneMappingExposure=s.gl.toneMappingExposure;
      renderer.domElement.id='geography-review';renderer.domElement.style.cssText='position:fixed;inset:0;z-index:99999';document.body.appendChild(renderer.domElement);renderer.render(scene,camera);window.__geographyReview=renderer;
    },{view,map:worldMap});
    await page.locator('#geography-review').screenshot({path:`${folder}/${view}.png`});
    await page.evaluate(()=>{const r=window.__geographyReview;r.domElement.remove();r.dispose();r.forceContextLoss();delete window.__geographyReview;});
    if(view==='coast')await page.getByRole('button',{name:'返回駕駛',exact:true}).click();
  }
  assert.deepEqual(await read(),before);
  await page.setViewportSize({width:390,height:844});await dismissOrientationNotice(page);
  const mobileMarkerDisplay=await page.locator('[data-map-center] .map-center-dot').first().evaluate(node=>getComputedStyle(node).display);
  assert.notEqual(mobileMarkerDisplay,'none','facility dots stay visible in the mobile global map');
  await page.locator('.route-map').screenshot({path:`${folder}/map-mobile.png`});
  assert.equal(await page.locator('[data-map-geography]').getAttribute('d'),outline);
  for(const file of ['boundary.geojson','sources.json'])assert.equal((await page.request.get(new URL(`data/tainan/${file}`,page.url()).href)).status(),200);
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.shaders,[]);report.passed=true;report.statePreserved=true;
  console.log(JSON.stringify(report));
}finally{await writeFile(`${folder}/browser-validation.json`,JSON.stringify(report,null,2));await browser.close();}

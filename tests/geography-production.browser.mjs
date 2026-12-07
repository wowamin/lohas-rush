import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dismissDrivingGuide } from './browser-support.mjs';

const files=await readdir('dist/assets');
assert(!files.some(f=>/DebugMap|tainan-districts|debug-map|lohas-territory/.test(f)));
const sw=await readFile('dist/sw.js','utf8');assert(!sw.includes('tainan-districts'));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}}),requests=[],errors=[];
  page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5232/?scene=debug-map&quality=low');await dismissDrivingGuide(page);
  await expect(page.locator('[data-debug-map]')).toHaveCount(0);await expect(page.locator('.route-map')).toBeVisible();
  assert(!requests.some(u=>/DebugMap|tainan-districts|facility-review|lohas-territory|territory-reference/.test(u)));assert.deepEqual(errors,[]);
  await writeFile('.test-artifacts/geography-review/production-validation.json',JSON.stringify({passed:true,debugQueryShowsGame:true,debugChunkAbsent:true,districtDataAbsent:true,noDebugRequests:true,pageErrors:errors},null,2));
  console.log('PASS: production query shows game, no Debug Map chunk, district payload, requests or page errors.');
}finally{await browser.close();}

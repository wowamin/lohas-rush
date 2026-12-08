import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {entrancePortals} from '../src/data/entrancePortals.ts';
import {CENTER_INTERIORS,interiorHref} from '../src/features/dahe/centers.ts';
import {collides} from '../src/game/collision/collisionSystem.ts';
import {createEntrancePortal,updateEntrancePortal,releaseEntrancePortal} from '../src/game/portals/portalModel.ts';

test('six portals stay on clear existing forecourts and preserve five room routes plus the island journal',()=>{
 assert.equal(entrancePortals.length,6);
 assert.deepEqual(entrancePortals.filter(p=>p.kind==='interior').map(p=>p.centerId),CENTER_INTERIORS.map(c=>c.id));
 const island=entrancePortals.find(p=>p.facilityId==='lohas-island');assert.equal(island.kind,'journal');assert.equal(island.centerId,null);
 for(const p of entrancePortals)assert.equal(collides(...p.position),false,p.facilityId);
 assert.equal(interiorHref(CENTER_INTERIORS[0],'./'),'./?scene=dahe');
 for(const c of CENTER_INTERIORS.slice(1))assert.equal(interiorHref(c,'./'),`./?scene=interior&center=${c.id}`);
});
test('portal instances share resources, animate with finite bounds, and release only after the last portal',()=>{
 const a=createEntrancePortal('a'),b=createEntrancePortal('b'),rim=a.getObjectByName('portal-luminous-rim');
 assert.equal(rim.geometry,b.getObjectByName('portal-luminous-rim').geometry);assert.equal(rim.material,b.getObjectByName('portal-luminous-rim').material);
 let disposed=0;rim.geometry.addEventListener('dispose',()=>disposed++);
 for(const t of [0,1,1000]){updateEntrancePortal(b,t);const box=new Box3().setFromObject(b);assert([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));assert(box.max.y<5.1);}
 releaseEntrancePortal(a);assert.equal(disposed,0);updateEntrancePortal(b,1001);releaseEntrancePortal(b);assert.equal(disposed,1);
 releaseEntrancePortal(b);assert.equal(disposed,1);
});

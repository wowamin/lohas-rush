import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Color,NormalBlending} from 'three';
import {entrancePortals} from '../src/data/entrancePortals.ts';
import {CENTER_INTERIORS,interiorHref} from '../src/features/dahe/centers.ts';
import {collides} from '../src/game/collision/collisionSystem.ts';
import {createEntrancePortal,releaseEntrancePortal} from '../src/game/portals/portalModel.ts';

test('six portals stay on clear existing forecourts and preserve five room routes plus the island journal',()=>{
 assert.equal(entrancePortals.length,6);
 assert.deepEqual(entrancePortals.filter(p=>p.kind==='interior').map(p=>p.centerId),CENTER_INTERIORS.map(c=>c.id));
 const island=entrancePortals.find(p=>p.facilityId==='lohas-island');assert.equal(island.kind,'journal');assert.equal(island.centerId,null);
 for(const p of entrancePortals)assert.equal(collides(...p.position),false,p.facilityId);
 assert.equal(interiorHref(CENTER_INTERIORS[0],'./'),'./?scene=dahe');
 for(const c of CENTER_INTERIORS.slice(1))assert.equal(interiorHref(c,'./'),`./?scene=interior&center=${c.id}`);
});
test('portal frames have no glow effects, share resources, and release only after the last portal',()=>{
 const a=createEntrancePortal('a'),b=createEntrancePortal('b'),frame=a.getObjectByName('portal-static-frame');
 assert.equal(frame.geometry,b.getObjectByName('portal-static-frame').geometry);assert.equal(frame.material,b.getObjectByName('portal-static-frame').material);
 assert.equal(a.children.length,1);assert.equal(a.getObjectByName('portal-ground-halo'),undefined);assert.equal(a.getObjectByName('portal-light-veil'),undefined);assert.equal(a.getObjectByName('portal-orbiting-sparks'),undefined);
 assert.equal(frame.material.blending,NormalBlending);assert(frame.material.emissive.equals(new Color('#000000')));
 const box=new Box3().setFromObject(b);assert([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));assert(box.max.y<5.1);
 let disposed=0;frame.geometry.addEventListener('dispose',()=>disposed++);
 releaseEntrancePortal(a);assert.equal(disposed,0);releaseEntrancePortal(b);assert.equal(disposed,1);
 releaseEntrancePortal(b);assert.equal(disposed,1);
});

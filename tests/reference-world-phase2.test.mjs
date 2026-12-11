import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Raycaster,Vector3,InstancedMesh} from 'three';
import {referenceWorldLayout as layout,secondaryBuildings} from '../src/world/data/referenceWorld.ts';
import originalCatalog from '../src/world/data/referenceBuildingCatalog.json' with {type:'json'};
import {buildings,locations,obstacles,fountain,chairperson} from '../src/data/city.ts';
import {createReferenceFountain} from '../src/game/geography/referenceFountainModel.ts';
import {roads,nodeById,SPAWN,findRoadRoute} from '../src/data/roadNetwork.ts';
import {collides} from '../src/game/collision/collisionSystem.ts';
import {createReferenceRoadModel} from '../src/game/geography/roadModel.ts';
import {disposeModels} from '../src/game/assets/GameAssets.ts';
import {createVehicle,stepVehicle,STEP} from '../src/game/vehicle/drivingPhysics.ts';
import {DrivingAssist} from '../src/game/vehicle/drivingAssist.ts';
import {createGameStore} from '../src/stores/game.ts';
import {WORLD_REVISION,JOURNEY_STORAGE_KEY,loadJourney} from '../src/progress/persistence.ts';

test('active scene preserves the approved six anchors, all 114 original identities and shared arrival nodes',()=>{
 assert.equal(layout.enabled,true);assert.equal(layout.approval.source,'user: 已確認');
 assert.deepEqual(layout.facilityAnchors.map(f=>f.center),[[568,404],[702,-96],[-542,400],[-602,-116],[18,-482],[-834,740]]);
 assert.equal(buildings.length,114);assert.equal(new Set(buildings.map(b=>b.id)).size,114);
 assert.deepEqual(secondaryBuildings.map(b=>b.id).sort(),originalCatalog.map(b=>b.id).sort());
 for(const f of layout.facilityAnchors){const b=buildings.find(b=>b.id===f.buildingId);assert.deepEqual([b.x,b.z],f.center);assert.equal(b.rotation,f.rotation);assert.deepEqual(nodeById.get(f.arrivalNode).point,f.arrival);assert(findRoadRoute(layout.playerSpawn.roadNode,f.arrivalNode).length>1);for(const p of f.parking)assert(!collides(...p));}
 for(const l of locations)assert.deepEqual(l.arrival,layout.facilityAnchors.find(f=>f.facilityId===l.id).arrival);
});

test('every active road sample is open and has a real upward-facing asphalt triangle',()=>{
 const model=createReferenceRoadModel();model.updateMatrixWorld(true);
 try{
  const asphalt=model.getObjectByName('reference-road-asphalt'),normals=asphalt.geometry.getAttribute('normal');
  assert(Array.from(normals.array).every(Number.isFinite));for(let i=0;i<normals.count;i++)assert(normals.getY(i)>.99);
  const ray=new Raycaster();
  for(const r of roads){const a=nodeById.get(r.from).point,b=nodeById.get(r.to).point,n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));
    for(let i=0;i<=n;i++)assert(!collides(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n),r.id);
    ray.set(new Vector3((a[0]+b[0])/2,100,(a[1]+b[1])/2),new Vector3(0,-1,0));assert(ray.intersectObject(asphalt).length>0,r.id);
  }
 }finally{model.traverse(n=>{if(n instanceof InstancedMesh)n.dispose();});disposeModels([model]);}
});

test('old-world saves retain mission progress and journal while moving the parked bus to the confirmed spawn',()=>{
 const values=new Map([[JOURNEY_STORAGE_KEY,JSON.stringify({version:1,route:locations.map(l=>l.id),missionIndex:3,completed:false,vehicle:{x:0,z:32,angle:0},cameraMode:'overview',savedAt:1000})],['lohas-rush:exploration','existing day-work journal']]);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const store=createGameStore(storage,()=>2000);const s=store.getState();
 assert.equal(s.missionIndex,3);assert.equal(s.completed,false);assert.equal(s.cameraMode,'overview');assert.deepEqual([s.x,s.z],[SPAWN.x,SPAWN.z]);assert.match(s.saveNotice,/城市配置已更新/);
 s.flushProgress();assert.equal(JSON.parse(values.get(JOURNEY_STORAGE_KEY)).worldRevision,WORLD_REVISION);assert.equal(values.get('lohas-rush:exploration'),'existing day-work journal');
 assert.equal(loadJourney(values.get(JOURNEY_STORAGE_KEY)).journey.missionIndex,3);
});

function simulate(state,destination){
 const assist=new DrivingAssist();assert(assist.start('route',state,destination.arrivalNode));let stop='timeout',frames=0;
 for(;frames<120*500;frames++){const control=assist.update(state,0,STEP);if(control.stop){stop=control.stop;break;}stepVehicle(state,control.input);assert(!collides(state.x,state.z));}
 assert.equal(stop,'arrived',destination.facilityId);assert(Math.hypot(state.x-destination.arrival[0],state.z-destination.arrival[1])<3.01);
 for(let i=0;i<180;i++)stepVehicle(state,{throttle:0,steer:0,brake:true});assert.equal(state.speed,0);
 return {facilityId:destination.facilityId,seconds:frames/120,remaining:Math.hypot(state.x-destination.arrival[0],state.z-destination.arrival[1]),frames};
}
test('all six sites are reachable from spawn using the unchanged fixed-step physics, with no pose teleportation',()=>{
 const result=layout.facilityAnchors.map(f=>simulate(createVehicle(),f));
 mkdirSync('.test-artifacts/reference-world-phase2',{recursive:true});writeFileSync('.test-artifacts/reference-world-phase2/physics-six-sites.json',JSON.stringify({basis:'Node fixed-step input simulation, not Chrome key driving',fromSpawn:true,sites:result},null,2));
});
test('the original five-stop sequence remains physically reachable through all mission arrival radii',()=>{
 const state=createVehicle(),store=createGameStore(null),result=[];
 for(const f of layout.facilityAnchors.filter(f=>f.missionOrder)){result.push(simulate(state,f));store.getState().visitPosition(state.x,state.z);}
 assert.equal(store.getState().completed,true);assert.equal(store.getState().missionIndex,4);
 writeFileSync('.test-artifacts/reference-world-phase2/physics-mainline.json',JSON.stringify({basis:'Node fixed-step input simulation, not Chrome key driving',sites:result},null,2));
});

test('headquarters occupies the island center with an accessible forecourt fountain and a clear approach',()=>{
 const h=secondaryBuildings.find(b=>b.id==='headquarters'),c=layout.centralHeadquarters;
 assert.deepEqual([h.x,h.z],layout.roundabouts[0].center);assert.equal(h.rotation,0);
 assert.deepEqual(h.arrival,c.arrival);assert.deepEqual(nodeById.get(h.roadNode).point,c.arrival);
 assert.deepEqual([fountain.x,fountain.z],c.fountain.center);assert(fountain.z-fountain.halfZ>h.z+h.halfZ+10);
 assert(collides(h.x,h.z));assert(collides(fountain.x,fountain.z));assert(!collides(...h.arrival));
 assert(Math.abs(chairperson.x-h.x)<2&&chairperson.z>h.z+h.halfZ);
 const result=simulate(createVehicle(),{facilityId:'headquarters',arrival:h.arrival,arrivalNode:h.roadNode});
 mkdirSync('.test-artifacts/central-headquarters',{recursive:true});writeFileSync('.test-artifacts/central-headquarters/physics.json',JSON.stringify(result,null,2));
 const fountainModel=createReferenceFountain();try{
   assert.deepEqual(fountainModel.position.toArray(),[fountain.x,0,fountain.z]);
   assert.equal(fountainModel.getObjectByName('fountain-pool-wall').scale.x*fountainModel.scale.x,fountain.radius);
 }finally{fountainModel.traverse(n=>{if(n instanceof InstancedMesh)n.dispose();});disposeModels([fountainModel]);}
});

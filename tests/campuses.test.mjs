import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {centerCampuses,campusPoint,campusArrivalNode,campusReservations,campusAccessHalfWidth,CAMPUS_BOULEVARD_OFFSET} from '../src/data/centerCampuses.ts';
import {buildings,locations,obstacles,streetFurniture} from '../src/data/city.ts';
import {roads,nodeById,roadNodes,cityBlocks,findRoadRoute,CITY_LIMIT} from '../src/data/roadNetwork.ts';
import {collides} from '../src/game/collision/collisionSystem.ts';
import {transferAreaClear} from '../src/game/vehicle/passengerTransfer.ts';
import {wheelchairCollides} from '../src/game/vehicle/wheelchairController.ts';
import {createCampusModel} from '../src/game/buildings/campusModel.ts';
import {disposeModels} from '../src/game/assets/GameAssets.ts';

test('virtual campus revision preserves station order, leaves the former south parcel empty and keeps its roads',()=>{
  assert.deepEqual(locations.map(l=>l.id),['daihe','annan','longshan','yihe','xinying']);
  assert.deepEqual(locations.map(l=>l.position),[[308,0,196],[308,0,-228],[-308,0,196],[-308,0,-228],[0,0,-684]]);
  assert(!buildings.some(b=>Math.abs(b.x)<48+b.halfX&&Math.abs(b.z-383)<43+b.halfZ),'former Xinying parcel has no replacement building');
  assert(!streetFurniture.some(f=>Math.abs(f.x)<48&&Math.abs(f.z-383)<43),'vacant parcel stays free of generated fixtures');
  assert(roadNodes.some(n=>n.point[0]===0&&n.point[1]===396),'former drop-off road is retained');
  for(const site of centerCampuses){
    const building=buildings.find(b=>b.id===site.id);
    assert.deepEqual([building.x,building.z],[site.x,site.z]);
    assert(obstacles.some(o=>o.kind==='building'&&o.x===building.x&&o.z===building.z&&o.halfX===building.halfX&&o.halfZ===building.halfZ));
  }
});

test('five campuses have navigable two-ended loops, clear parking, and distinct reserved land',()=>{
  assert.deepEqual(centerCampuses.map(s=>s.id),locations.map(l=>l.id));
  assert(centerCampuses.every(s=>s.courtHalfWidth===(s.id==='xinying'?30:46)),'only the north parcel needs a narrower forecourt');
  assert.equal(new Set(roadNodes.map(n=>n.id)).size,roadNodes.length);
  assert.equal(new Set(roadNodes.map(n=>n.point.join(','))).size,roadNodes.length);
  for(const site of centerCampuses){
    const location=locations.find(l=>l.id===site.id);
    assert.deepEqual(nodeById.get(campusArrivalNode(site)).point,location.arrival);
    for(const point of site.id==='xinying'?[]:[[site.x-64,site.z],[site.x+64,site.z],[site.x,site.z-64],campusPoint(site,0,CAMPUS_BOULEVARD_OFFSET)]){
      assert(roadNodes.some(node=>node.point[0]===point[0]&&node.point[1]===point[1]),`${site.id} shares the same connected district perimeter`);
    }
    const frontageLots=cityBlocks.filter(block=>block.district===site.district&&nodeById.has(block.lot.roadNode));
    if(site.id!=='xinying'){
      assert(frontageLots.some(block=>block.lot.arrival[1]===site.z-64),`${site.id} has shops facing its rear street`);
      assert(frontageLots.some(block=>block.lot.arrival[1]===site.z+CAMPUS_BOULEVARD_OFFSET),`${site.id} has shops facing its frontage street`);
    }
    assert(findRoadRoute('0-0',location.roadNode).length>1);
    for(const side of [-1,1]){
      const point=campusPoint(site,side*campusAccessHalfWidth(site),CAMPUS_BOULEVARD_OFFSET);
      const entrance=roadNodes.find(n=>n.point[0]===point[0]&&n.point[1]===point[1]);
      assert(entrance);
      const degree=roads.filter(r=>r.from===entrance.id||r.to===entrance.id).length;
      assert(site.id==='xinying'?degree>=2:degree===3,'each entrance connects to the road graph');
    }
    for(const x of site.parkingXs)assert.equal(collides(...campusPoint(site,x,58)),false,'parking has no hidden collision');
    const reserve=campusReservations[centerCampuses.indexOf(site)];
    assert(Math.abs(reserve.x)+reserve.halfX<CITY_LIMIT&&Math.abs(reserve.z)+reserve.halfZ<CITY_LIMIT);
    assert(!streetFurniture.some(f=>Math.abs(f.x-reserve.x)<reserve.halfX&&Math.abs(f.z-reserve.z)<reserve.halfZ),'no automatic trees or poles in maneuvering space');
    if(['longshan','yihe'].includes(site.id)){assert.equal(site.parkingXs.length,6);assert(site.courtHalfWidth>=46);}
  }
});

test('arrival circle, assistance envelope and wheelchair approach are clear at each new center',()=>{
  for(const site of centerCampuses){
    const [x,z]=campusPoint(site,0,40),bus={x,z,angle:site.rotation-Math.PI/2,speed:0};
    for(let a=0;a<Math.PI*2;a+=Math.PI/8){
      const parked={...bus,x:x+Math.cos(a)*4,z:z+Math.sin(a)*4};
      assert.equal(collides(parked.x,parked.z),false,site.id);
      for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2])assert.equal(transferAreaClear({...parked,angle}),true,`${site.id} full arrival zone supports transfers`);
    }
    const path=[[-8,40],[-8,24],[0,24],[0,15]];
    for(let i=1;i<path.length;i++){
      const a=campusPoint(site,...path[i-1]),b=campusPoint(site,...path[i]);
      const angle=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]));
      for(let t=0;t<=1;t+=.025)assert.equal(wheelchairCollides(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,bus,obstacles,CITY_LIMIT,angle),false,`${site.id} chair and caregiver can approach the forecourt`);
    }
  }
});

test('all declared road centerlines remain collision-free, including bridges and campus loops',()=>{
  for(const road of roads){
    const a=nodeById.get(road.from).point,b=nodeById.get(road.to).point,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    assert(length>0);
    const samples=Math.ceil(length);
    for(let i=0;i<=samples;i++)assert.equal(collides(a[0]+(b[0]-a[0])*i/samples,a[1]+(b[1]-a[1])*i/samples),false,`${road.from} -> ${road.to}`);
  }
});

test('campus scenery is finite, batched and leaves the pickup lane physically flat',()=>{
  for(const site of centerCampuses){
    const model=createCampusModel(site);
    try{
      assert.equal(model.userData.parkingSpaces,site.parkingXs.length);
      assert(model.children.length<=5);
      for(const mesh of model.children){
        assert(Array.from(mesh.geometry.getAttribute('position').array).every(Number.isFinite));
        assert(Array.from(mesh.geometry.getAttribute('normal').array).every(Number.isFinite));
      }
      const bounds=new Box3().setFromObject(model);
      assert(bounds.min.x>=-site.courtHalfWidth-1e-5&&bounds.max.x<=site.courtHalfWidth+1e-5);
      assert(bounds.min.z>=-16-1e-5&&bounds.max.z<=72+1e-5);
    }finally{disposeModels([model]);}
  }
});

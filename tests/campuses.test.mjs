import {orientedBounds} from '../src/world/systems/worldGeometry.ts';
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

test('approved reference campuses share building, collision and stable mission identities',()=>{
 assert.deepEqual(locations.map(l=>l.id),['daihe','annan','longshan','yihe','xinying']);
 assert.deepEqual(locations.map(l=>l.position),[[568,0,404],[702,0,-96],[-542,0,400],[-602,0,-116],[18,0,-482]]);
 for(const site of centerCampuses){const b=buildings.find(b=>b.id===site.id),o=orientedBounds(b.x,b.z,b.halfX,b.halfZ,b.rotation);assert.deepEqual([b.x,b.z],[site.x,site.z]);assert(obstacles.some(c=>c.kind==='building'&&c.x===o.x&&c.z===o.z&&c.halfX===o.halfX&&c.halfZ===o.halfZ));}
});

test('five approved campuses retain two-ended loops, clear parking and reserved maneuvering space',()=>{
 assert.deepEqual(centerCampuses.map(s=>s.id),locations.map(l=>l.id));assert.equal(new Set(roadNodes.map(n=>n.point.join(','))).size,roadNodes.length);
 for(const site of centerCampuses){const l=locations.find(l=>l.id===site.id);assert.deepEqual(nodeById.get(campusArrivalNode(site)).point,l.arrival);assert(findRoadRoute('south-east',l.roadNode).length>1);
 for(const side of [-1,1]){const p=campusPoint(site,side*campusAccessHalfWidth(site),site.boulevardOffset);const n=roadNodes.find(n=>Math.hypot(n.point[0]-p[0],n.point[1]-p[1])<1e-6);assert(n);assert(roads.filter(r=>r.from===n.id||r.to===n.id).length>=2);}
 for(const x of site.parkingXs)assert(!collides(...campusPoint(site,x,58)));
 const r=campusReservations[centerCampuses.indexOf(site)];assert(!streetFurniture.some(f=>Math.abs(f.x-r.x)<r.halfX&&Math.abs(f.z-r.z)<r.halfZ));
 assert.equal(site.parkingXs.length,['longshan','yihe'].includes(site.id)?6:4);}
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
      const marking=model.getObjectByName(`campus-${site.id}-marking`).geometry.getAttribute('position');
      for(const x of site.parkingXs){
        const loopZ=[],stemZ=[];
        for(let i=0;i<marking.count;i++){
          const px=marking.getX(i),pz=marking.getZ(i);
          if(Math.abs(px-(x+.5))<.08&&pz>=57&&pz<=59)loopZ.push(pz);
          if(Math.abs(px-(x-.5))<.08&&pz>=57&&pz<=59)stemZ.push(pz);
        }
        assert(loopZ.length>0&&Math.min(...loopZ)<57.2&&Math.max(...loopZ)<58.1,'P loop faces the upper side of its parking bay');
        assert(stemZ.length>0&&Math.max(...stemZ)>58.9,'P stem continues below its loop');
      }
    }finally{disposeModels([model]);}
  }
});

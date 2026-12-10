import {referenceWorldLayout} from '../src/world/data/referenceWorld.ts';
import {terrainHeight as referenceHeight} from '../src/world/data/referenceEnvironment.ts';
import {insideLand,insideOpenedArea as referenceOpened} from '../src/world/systems/worldAccess.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,InstancedMesh} from 'three';
import {boundaryMetres} from '../src/data/geography/tainanBoundary.ts';
import {boundarySource,boundaryPolygons,toWorld,insideTainan,insideOpenedArea,terrainHeight,coastalAccess,islandSite,westernEdge,worldMap} from '../src/data/geography/tainanWorld.ts';
import {locations,obstacles} from '../src/data/city.ts';
import {SPAWN,roads,nodeById} from '../src/data/roadNetwork.ts';
import {lohasIslandPlacement} from '../src/data/lohasIsland.ts';
import {collides} from '../src/game/collision/collisionSystem.ts';
import {transferAreaClear} from '../src/game/vehicle/passengerTransfer.ts';
import {wheelchairCollides} from '../src/game/vehicle/wheelchairController.ts';
import {createTainanEnvironment} from '../src/game/geography/terrainModel.ts';
import {disposeModels} from '../src/game/assets/GameAssets.ts';
import {polygonContains,distanceToSegment} from '../src/world/systems/worldGeometry.ts';
import {environmentTrees,mountainFootprint} from '../src/world/data/referenceEnvironment.ts';

test('Tainan outline retains official provenance, ring topology and a uniform metre scale with north up',()=>{
  assert.equal(boundarySource.sourceCRS,'EPSG:3824');assert.equal(boundarySource.gameProjection,'EPSG:3826');
  assert.equal(boundarySource.licenseUrl,'https://data.gov.tw/license');assert.match(boundarySource.archiveSHA256,/^[0-9a-f]{64}$/);
  assert.equal(boundarySource.sourcePolygons,boundaryPolygons.length);
  assert.equal(boundarySource.sourceRings,boundaryPolygons.flat().length);
  assert.equal(boundarySource.gameVertices,boundaryMetres.flat(2).length);
  assert(boundarySource.gameVertices<boundarySource.sourceVertices);
  assert.equal(boundarySource.elevationStatus,'stylized-no-DEM');
  assert.deepEqual(toWorld([174010,2549010]),[1.2,-1.2]);
  for(const polygon of boundaryPolygons)for(const ring of polygon){
    assert(ring.length>=4);assert.deepEqual(ring[0],ring.at(-1));
    for(const [x,z]of ring){assert(Number.isFinite(x)&&Number.isFinite(z));assert(x>=worldMap.minX&&x<=worldMap.minX+worldMap.size&&z>=worldMap.minZ&&z<=worldMap.minZ+worldMap.size);}
  }
});

test('simplification introduces no crossing boundary segments',()=>{
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for(const poly of boundaryPolygons)for(const ring of poly)for(let i=1;i<ring.length;i++)for(let j=i+2;j<ring.length;j++){
    if(i===1&&j===ring.length-1)continue;
    const a=ring[i-1],b=ring[i],c=ring[j-1],d=ring[j];
    if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))continue;
    assert(!(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0),`crossed segments ${i}/${j}`);
  }
});

test('reference world keeps six approved sites flat and closes the eastern mountains',()=>{
 assert.deepEqual([SPAWN.x,SPAWN.z],[354,478]);
 for(const l of locations){assert.equal(referenceHeight(l.position[0],l.position[2]),-.14);assert(insideLand(l.position[0],l.position[2]));assert(!collides(...l.arrival));}
 assert(referenceHeight(1110,-398)>150);assert(!referenceOpened(1110,-398));assert(collides(1110,-398));assert(collides(-5000,900));
});

test('reference coastal campus shares the approved graph and retains clear transfer areas',()=>{
 assert.deepEqual([lohasIslandPlacement.x,lohasIslandPlacement.z],[-834,740]);
 for(const f of referenceWorldLayout.facilityAnchors){assert(insideLand(...f.center));for(const p of f.campusPolygon)assert(insideLand(...p));}
 for(const r of roads){const a=nodeById.get(r.from).point,b=nodeById.get(r.to).point;for(let t=0;t<=1;t+=.05)assert(!collides(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));}
 const [x,z]=lohasIslandPlacement.arrival;for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2])assert(transferAreaClear({x,z,angle}));
 assert(!wheelchairCollides(x-7,z,{x,z,angle:0,speed:0},obstacles));assert(!referenceOpened(-850,900));
});

test('reference terrain has a triangulated top, finite mountains, batched fields and no distant shadow casters',()=>{
 const model=createTainanEnvironment();try{
 assert(model.children.length<=24);assert.equal(model.userData.sourceCRS,'authored-reference-canvas');
 const top=model.getObjectByName('reference-island-top');assert(top.geometry.index.count>400,'island top must contain real triangles');
 const triangles=model.children.reduce((sum,m)=>sum+(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3,0);assert(triangles<20000);assert.equal(model.userData.triangles,triangles);
 const pondWater=model.children.filter(m=>m.material===model.getObjectByName('reference-turquoise-ocean').material);assert.equal(pondWater.length,5,'one shared water material for ocean and four ponds');
 const mountain=model.getObjectByName('reference-eastern-mountains').geometry,positions=mountain.getAttribute('position'),index=mountain.index;
 let coveredArea=0;
 for(let i=0;i<index.count;i+=3){const [a,b,c]=[index.getX(i),index.getX(i+1),index.getX(i+2)];const cross=(positions.getX(b)-positions.getX(a))*(positions.getZ(c)-positions.getZ(a))-(positions.getZ(b)-positions.getZ(a))*(positions.getX(c)-positions.getX(a));assert(cross<0,'mountain triangles face upward');coveredArea-=cross/2;}
 const polygon=mountainFootprint,area=Math.abs(polygon.reduce((sum,p,i)=>{const q=polygon[(i+1)%polygon.length];return sum+p[0]*q[1]-p[1]*q[0];},0))/2;
 assert(Math.abs(coveredArea-area)<1,'mountain mesh covers the complete authored polygon without dropped edge cells');
 for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),z=positions.getZ(i);
   assert(polygonContains(x,z,referenceWorldLayout.coastline)||referenceWorldLayout.coastline.some((a,j,coast)=>distanceToSegment(x,z,a,coast[(j+1)%coast.length]).distance<.001),'mountains stay on land and follow every coastal cove');
 }
 assert(model.getObjectByName('reference-coastal-shallows'));assert(model.getObjectByName('reference-shore-break'));
 assert.equal(model.getObjectByName('reference-shore-break').material.uniforms.coastTime,model.userData.waterTime);
 assert(environmentTrees.length>400);assert(environmentTrees.filter(t=>!t.background).length>100);
 for(const tree of environmentTrees){assert(insideLand(tree.x,tree.z));for(const plot of referenceWorldLayout.ruralPlots)assert(!polygonContains(tree.x,tree.z,plot.polygon));}
 for(const m of model.children){assert(!m.castShadow);assert(Array.from(m.geometry.getAttribute('position').array).every(Number.isFinite));}
 const bounds=new Box3().setFromObject(model);assert(bounds.max.y>300&&bounds.min.x<-4000&&bounds.max.x>4000);
 }finally{disposeModels([model]);}
});

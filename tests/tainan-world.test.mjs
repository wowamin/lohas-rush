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

test('the existing city remains on flat southwest land while eastern terrain is a closed background',()=>{
  for(let x=-720;x<=720;x+=120)for(let z=-720;z<=720;z+=120){assert(insideTainan(x,z),`${x},${z} city land`);assert.equal(terrainHeight(x,z),-.12);}
  assert.deepEqual([SPAWN.x,SPAWN.z],[0,32]);
  assert.deepEqual(locations.map(l=>l.position),[[308,0,196],[308,0,-228],[-308,0,196],[-308,0,-228],[0,0,-684]]);
  assert(terrainHeight(3000,0)>150);assert.equal(insideOpenedArea(3000,0),false);assert(collides(3000,0));
  assert.equal(insideOpenedArea(-5000,900),false);assert(collides(-5000,900));
});

test('the coastal campus is on the southwest land with connected clear roads and a usable transfer area',()=>{
  assert(islandSite.x<0&&islandSite.z>0);assert(insideTainan(islandSite.x,islandSite.z));
  const coastDistance=islandSite.x-westernEdge(islandSite.z);assert(coastDistance>40&&coastDistance<180);
  for(const x of [-40,40])for(const z of [-16,70])assert(insideTainan(islandSite.x+x,islandSite.z+z));
  for(const [x,z]of coastalAccess){assert(insideTainan(x,z));assert(insideOpenedArea(x,z,2.45));assert(!collides(x,z));}
  for(const r of roads){const a=nodeById.get(r.from).point,b=nodeById.get(r.to).point;if(a[0]>=-720&&b[0]>=-720)continue;
    for(let t=0;t<=1;t+=.01){const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;assert(insideTainan(x,z));assert(!collides(x,z));}}
  const [x,z]=lohasIslandPlacement.arrival;
  for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2])assert(transferAreaClear({x,z,angle}));
  assert(!wheelchairCollides(x-7,z,{x,z,angle:0,speed:0},obstacles));
  assert.equal(insideOpenedArea(-850,900),false,'no open shortcut over unbuilt land');
});

test('the environment has finite low-poly meshes, shared pond/field geometry and no distant shadow casters',()=>{
  const model=createTainanEnvironment();
  try{
    assert.equal(model.children.length,6);assert.equal(model.userData.terrainStatus,'stylized-no-DEM');
    const actualTriangles=model.children.reduce((sum,mesh)=>sum+(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3*(mesh.isInstancedMesh?mesh.count:1),0);
    assert(actualTriangles<20000);assert.equal(model.userData.triangles,actualTriangles);
    assert.equal(model.getObjectByName('western-farm-plots').geometry,model.getObjectByName('western-fishponds').geometry);
    for(const mesh of model.children){assert.equal(mesh.castShadow,false);assert(Array.from(mesh.geometry.getAttribute('position').array).every(Number.isFinite));}
    const bounds=new Box3().setFromObject(model);assert(bounds.max.x>4000&&bounds.min.x<-4000&&bounds.max.y>300);
  }finally{model.traverse(child=>{if(child instanceof InstancedMesh)child.dispose();});disposeModels([model]);}
});

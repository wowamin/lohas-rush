import * as THREE from 'three';
import { referenceWorldLayout as layout } from '../../world/data/referenceWorld.ts';
import { terrainHeight } from '../../world/data/referenceEnvironment.ts';
import { polygonContains } from '../../world/systems/worldGeometry.ts';
import { createSurface } from '../rendering/materials.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const shape=(polygon:readonly (readonly number[])[])=>new THREE.Shape(polygon.map(([x,z])=>new THREE.Vector2(x,-z)));
export function createTainanEnvironment(){
  const root=new THREE.Group();root.name='reference-virtual-geography';root.userData.sourceCRS='authored-reference-canvas';root.userData.terrainStatus='stylized-no-DEM';
  const grass=createSurface('grass',{simple:true,color:'#b4d878'}),sand=createSurface('tile',{simple:true,color:'#f6e4aa'}),earth=createSurface('grass',{simple:true,color:'#70ad88'});
  for(const material of [grass,sand,earth])material.fog=false;
  const landShape=shape(layout.coastline);
  const body=new THREE.Mesh(new THREE.ExtrudeGeometry(landShape,{depth:13,bevelEnabled:false,steps:1}),[grass,earth]);body.rotation.x=-Math.PI/2;body.position.y=-13.15;body.name='reference-island-land';body.receiveShadow=true;root.add(body);
  // Explicit triangulated top also covers installed ExtrudeGeometry variants
  // whose non-bevel path emits side walls without end caps.
  const top=new THREE.Mesh(new THREE.ShapeGeometry(landShape),grass);top.rotation.x=-Math.PI/2;top.position.y=-.14;top.name='reference-island-top';top.receiveShadow=true;root.add(top);
  const center=layout.coastline.reduce((s,p)=>[s[0]+p[0]/layout.coastline.length,s[1]+p[1]/layout.coastline.length],[0,0]);
  const shore:number[]=[];
  for(let i=0;i<layout.coastline.length;i++){
    const a=layout.coastline[i],b=layout.coastline[(i+1)%layout.coastline.length];
    const inward=(p:number[])=>{const length=Math.hypot(center[0]-p[0],center[1]-p[1]),width=p[0]<-850?23:10;return[p[0]+(center[0]-p[0])/length*width,p[1]+(center[1]-p[1])/length*width];};
    const c=inward(a),d=inward(b);
    for(const p of [a,b,c,b,d,c])shore.push(p[0],-.12,p[1]);
  }
  const shoreGeometry=new THREE.BufferGeometry();shoreGeometry.setAttribute('position',new THREE.Float32BufferAttribute(shore,3));shoreGeometry.computeVertexNormals();sand.side=THREE.DoubleSide;
  const beach=new THREE.Mesh(shoreGeometry,sand);beach.name='reference-coastal-beach';root.add(beach);
  const water=createSurface('water',{simple:true,color:'#41bfd0'});water.fog=false;water.roughness=.5;water.envMapIntensity=.28;
  const waterTime={value:0};root.userData.waterTime=waterTime;
  water.onBeforeCompile=shader=>{shader.uniforms.coastTime=waterTime;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 coastUV;').replace('#include <begin_vertex>','#include <begin_vertex>\ncoastUV=position.xy;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 coastUV;uniform float coastTime;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb *= .96+.04*sin(coastUV.x*.025+coastUV.y*.042+coastTime*.6);');};
  water.customProgramCacheKey=()=> 'reference-water-v1';
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(18000,18000),water);sea.rotation.x=-Math.PI/2;sea.position.y=-3.8;sea.name='reference-turquoise-ocean';root.add(sea);
  const hills:number[]=[],colors:number[]=[],mountain=layout.terrainRegions[1].polygon;
  const minX=Math.min(...mountain.map(p=>p[0])),maxX=Math.max(...mountain.map(p=>p[0])),minZ=Math.min(...mountain.map(p=>p[1])),maxZ=Math.max(...mountain.map(p=>p[1]));
  const append=(p:number[])=>{const y=terrainHeight(p[0],p[1]);hills.push(p[0],y,p[1]);new THREE.Color(y>200?'#a4cb51':y>90?'#73b657':'#48975d').toArray(colors,colors.length);};
  for(let x=Math.floor(minX/35)*35;x<maxX;x+=35)for(let z=Math.floor(minZ/35)*35;z<maxZ;z+=35){
    const a=[x,z],b=[x+35,z],c=[x,z+35],d=[x+35,z+35];
    for(const tri of [[a,c,b],[b,c,d]])if(tri.every(p=>polygonContains(p[0],p[1],mountain)&&polygonContains(p[0],p[1],layout.coastline)))tri.forEach(append);
  }
  const hillsGeometry=new THREE.BufferGeometry();hillsGeometry.setAttribute('position',new THREE.Float32BufferAttribute(hills,3));hillsGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));hillsGeometry.computeVertexNormals();
  const hillMaterial=createSurface('grass',{simple:true,vertexColors:true,color:'#ffffff'});hillMaterial.flatShading=true;hillMaterial.fog=false;
  const hillMesh=new THREE.Mesh(hillsGeometry,hillMaterial);hillMesh.name='reference-eastern-mountains';root.add(hillMesh);
  const stripeBatches:[THREE.BufferGeometry[],THREE.BufferGeometry[]]=[[],[]];
  for(const plot of layout.ruralPlots){
    const bank=new THREE.Mesh(new THREE.ShapeGeometry(shape(plot.polygon)),plot.kind==='fishpond'?sand:createSurface('grass',{simple:true,color:'#c4ce67'}));bank.rotation.x=-Math.PI/2;bank.position.y=-.04;bank.name=plot.id;root.add(bank);
    if(plot.kind==='fishpond'){
      const cx=plot.polygon.reduce((sum,p)=>sum+p[0]/4,0),cz=plot.polygon.reduce((sum,p)=>sum+p[1]/4,0);
      const pond=new THREE.Mesh(new THREE.ShapeGeometry(shape(plot.polygon.map(p=>[cx+(p[0]-cx)*.85,cz+(p[1]-cz)*.85]))),water);pond.rotation.x=-Math.PI/2;pond.position.y=-.02;root.add(pond);
    }else{
      const [a,b,c,d]=plot.polygon;
      for(let i=0;i<9;i++){
        const u=(i+.15)/9,v=(i+.58)/9,lerp=(p:number[],q:number[],t:number)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
        const geometry=new THREE.ShapeGeometry(shape([lerp(a,b,u),lerp(a,b,v),lerp(d,c,v),lerp(d,c,u)]));geometry.rotateX(-Math.PI/2);geometry.translate(0,-.01,0);stripeBatches[i%2].push(geometry);
      }
    }
  }
  stripeBatches.forEach((geometries,i)=>{const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,createSurface('grass',{simple:true,color:i?'#8bbd4d':'#b5cf58'}));mesh.name=`reference-farm-rows-${i}`;root.add(mesh);});
  root.userData.triangles=0;root.traverse(child=>{if(child instanceof THREE.Mesh){child.castShadow=false;root.userData.triangles+=(child.geometry.index?.count??child.geometry.getAttribute('position').count)/3;}});
  return root;
}

import * as THREE from 'three';
import { boundaryPolygons, coastGuide, seaPolygon, geographyBounds, insideTainan, terrainHeight, insideOpenedArea } from '../../data/geography/tainanWorld.ts';
import { createSurface } from '../rendering/materials.ts';

export function createTainanEnvironment(){
  const root=new THREE.Group();root.name='tainan-geography';
  root.userData.sourceCRS='EPSG:3824';root.userData.terrainStatus='stylized-no-DEM';
  const land=createSurface('grass',{simple:true,color:'#b6cda4'});land.fog=false;
  const shapes=boundaryPolygons.map(poly=>{
    const shape=new THREE.Shape(poly[0].map(([x,z])=>new THREE.Vector2(x,-z)));
    shape.holes=poly.slice(1).map(ring=>new THREE.Path(ring.map(([x,z])=>new THREE.Vector2(x,-z))));return shape;
  });
  const base=new THREE.Mesh(new THREE.ShapeGeometry(shapes),land);base.name='tainan-official-outline';base.rotation.x=-Math.PI/2;base.position.y=-.14;root.add(base);
  const water=createSurface('water',{simple:true,color:'#94bfca'});water.fog=false;water.roughness=.85;water.envMapIntensity=.1;
  const waterTime={value:0};
  water.onBeforeCompile=shader=>{
    shader.uniforms.coastTime=waterTime;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 coastUV;').replace('#include <begin_vertex>','#include <begin_vertex>\ncoastUV=position.xy;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 coastUV;uniform float coastTime;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb *= .97+.03*sin(coastUV.x*.08+coastUV.y*.12+coastTime*.7);');
  };
  water.customProgramCacheKey=()=> 'tainan-low-cost-water-v1';
  root.userData.waterTime=waterTime;
  const sea=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(seaPolygon.map(([x,z])=>new THREE.Vector2(x,-z)))),water);
  sea.name='taiwan-strait';sea.rotation.x=-Math.PI/2;sea.position.y=-.32;root.add(sea);
  const sandPositions:number[]=[];
  for(let i=1;i<coastGuide.length;i++){
    const [ax,az]=coastGuide[i-1],[bx,bz]=coastGuide[i];
    if(ax>-600||bx>-600)continue;
    sandPositions.push(ax-9,-.13,az,ax+15,-.13,az,bx-9,-.13,bz,ax+15,-.13,az,bx+15,-.13,bz,bx-9,-.13,bz);
  }
  const sandGeometry=new THREE.BufferGeometry();sandGeometry.setAttribute('position',new THREE.Float32BufferAttribute(sandPositions,3));sandGeometry.computeVertexNormals();
  const sandMaterial=createSurface('tile',{simple:true,color:'#dfd5ad'});sandMaterial.fog=false;sandMaterial.side=THREE.DoubleSide;
  const sand=new THREE.Mesh(sandGeometry,sandMaterial);sand.name='stylized-coastal-sand';root.add(sand);
  const positions:number[]=[],colors:number[]=[];
  const append=(point:number[])=>{
    const [x,z]=point,y=terrainHeight(x,z),color=new THREE.Color(y>300?'#658469':y>150?'#527957':'#769867');
    positions.push(x,y,z);color.toArray(colors,colors.length);
  };
  const step=100;
  for(let x=650;x<geographyBounds.maxX;x+=step)for(let z=Math.floor(geographyBounds.minZ/step)*step;z<geographyBounds.maxZ;z+=step){
    const a=[x,z],b=[x+step,z],c=[x,z+step],d=[x+step,z+step];
    for(const tri of [[a,c,b],[b,c,d]])if(tri.every(p=>insideTainan(p[0],p[1]))&&insideTainan((tri[0][0]+tri[1][0]+tri[2][0])/3,(tri[0][1]+tri[1][1]+tri[2][1])/3))tri.forEach(append);
  }
  const hillsGeometry=new THREE.BufferGeometry();hillsGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));hillsGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));hillsGeometry.computeVertexNormals();
  const hillsMaterial=createSurface('grass',{simple:true,vertexColors:true,color:'#ffffff'});hillsMaterial.flatShading=true;hillsMaterial.fog=false;
  const hills=new THREE.Mesh(hillsGeometry,hillsMaterial);hills.name='stylized-eastern-hills';root.add(hills);
  // Authored rural scenery, outside all open roads and campuses. One shared box.
  const box=new THREE.BoxGeometry(1,1,1),fields=new THREE.InstancedMesh(box,createSurface('grass',{simple:true,color:'#ffffff'}),18);
  const ponds=new THREE.InstancedMesh(box,water,18),dummy=new THREE.Object3D();
  fields.name='western-farm-plots';ponds.name='western-fishponds';let fieldCount=0,pondCount=0;
  for(let i=0;i<36;i++){
    const x=-900-(i%6)*105,z=-500+Math.floor(i/6)*155;
    if(!insideTainan(x-40,z-55)||!insideTainan(x+40,z+55)||insideOpenedArea(x,z,70))continue;
    dummy.position.set(x,-.08,z);dummy.scale.set(78,.04,110);dummy.updateMatrix();
    const mesh=i%2?fields:ponds,index=i%2?fieldCount++:pondCount++;mesh.setMatrixAt(index,dummy.matrix);
    if(i%2)fields.setColorAt(index,new THREE.Color(i%3?'#9cab76':'#c1bb80'));
  }
  fields.count=fieldCount;ponds.count=pondCount;fields.computeBoundingSphere();ponds.computeBoundingSphere();root.add(fields,ponds);
  root.userData.triangles=[base,sea,sand,hills,fields,ponds].reduce((sum,mesh)=>sum+(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3*(mesh instanceof THREE.InstancedMesh?mesh.count:1),0);
  return root;
}

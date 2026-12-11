import * as THREE from 'three';
import { referenceWorldLayout } from '../../world/data/referenceWorld.ts';

export function createReferenceFountain(){
  const root=new THREE.Group(),f=referenceWorldLayout.centralHeadquarters.fountain;root.name='central-reference-fountain';root.position.set(f.center[0],0,f.center[1]);
  root.scale.set(f.radii[0]/60,f.heightScale,f.radii[1]/40);
  const stone=new THREE.MeshStandardMaterial({color:'#fff1cc',roughness:.8}),water=new THREE.MeshStandardMaterial({color:'#65c9da',roughness:.22}),green=new THREE.MeshStandardMaterial({color:'#86b94c',roughness:.9});
  const disc=(rx:number,rz:number,height:number,y:number,material:THREE.Material,name:string)=>{
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(1,1,height,64),material);mesh.scale.set(rx,1,rz);mesh.position.y=y;mesh.name=name;mesh.receiveShadow=true;root.add(mesh);return mesh;
  };
  disc(91,61,.2,.02,stone,'roundabout-garden-path');
  disc(82,55,.25,.17,green,'roundabout-garden');
  disc(60,40,1.5,.75,stone,'fountain-pool-wall');
  disc(57,37,.2,1.55,water,'fountain-pool-water');
  disc(15,10,.6,1.9,stone,'fountain-central-plinth');
  disc(3,3,9,6.7,stone,'fountain-column');
  disc(12,9,.7,9,stone,'fountain-upper-bowl');
  disc(10,7,.2,9.5,water,'fountain-upper-water');
  const jet=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:'#c1f0eb',transparent:true,opacity:.82,roughness:.25}));
  jet.scale.set(2.2,8,2.2);jet.position.y=16;root.add(jet);
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,10,0),new THREE.Vector3(Math.cos(angle)*15,23,Math.sin(angle)*10),new THREE.Vector3(Math.cos(angle)*25,2,Math.sin(angle)*18));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve,10,.65,5,false),jet.material));
  }
  const hedges=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),green,32),dummy=new THREE.Object3D();
  for(let i=0;i<32;i++){const a=i*Math.PI*2/32;dummy.position.set(Math.cos(a)*73,1.2,Math.sin(a)*49);dummy.scale.set(4,1.3,3);dummy.updateMatrix();hedges.setMatrixAt(i,dummy.matrix);}
  hedges.name='roundabout-hedges';hedges.computeBoundingSphere();root.add(hedges);return root;
}
export function createHeadquartersForecourt(){
  const c=referenceWorldLayout.centralHeadquarters,root=new THREE.Group();root.name='central-headquarters-forecourt';root.position.set(c.center[0],0,c.center[1]);
  const plaza=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.06,64),new THREE.MeshStandardMaterial({color:'#e9e1c9',roughness:.9}));
  plaza.scale.set(c.plazaRadii[0],1,c.plazaRadii[1]);plaza.position.y=-.055;plaza.receiveShadow=true;root.add(plaza);
  const walk=new THREE.Mesh(new THREE.PlaneGeometry(5,19),new THREE.MeshStandardMaterial({color:'#fff1d2',roughness:.9}));walk.rotation.x=-Math.PI/2;walk.position.set(0,.035,15.5);root.add(walk);
  return root;
}

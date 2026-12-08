import * as THREE from 'three';

type PortalResources={refs:number;frameGeometry:THREE.TorusGeometry;frameMaterial:THREE.MeshStandardMaterial};
let resources:PortalResources|undefined;
const rigs=new WeakMap<THREE.Group,PortalResources>();
function acquire(){
  if(!resources)resources={refs:0,frameGeometry:new THREE.TorusGeometry(1.45,.045,6,64),frameMaterial:new THREE.MeshStandardMaterial({color:'#728678',roughness:.85,metalness:0})};
  resources.refs++;return resources;
}
export function createEntrancePortal(id:string){
  const r=acquire(),root=new THREE.Group();root.name=`entrance-portal-${id}`;root.userData.portalId=id;root.userData.collision=false;
  const frame=new THREE.Mesh(r.frameGeometry,r.frameMaterial);frame.position.y=2.15;frame.scale.y=1.35;frame.name='portal-static-frame';root.add(frame);
  rigs.set(root,r);return root;
}
export function releaseEntrancePortal(root:THREE.Group){
  const r=rigs.get(root);if(!r)return;
  rigs.delete(root);root.clear();
  if(--r.refs===0){r.frameGeometry.dispose();r.frameMaterial.dispose();resources=undefined;}
}

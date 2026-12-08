import * as THREE from 'three';

type PortalResources={refs:number;ring:THREE.TorusGeometry;floor:THREE.RingGeometry;plane:THREE.PlaneGeometry;spark:THREE.IcosahedronGeometry;rim:THREE.MeshBasicMaterial;ground:THREE.MeshBasicMaterial;veil:THREE.ShaderMaterial};
let resources:PortalResources|undefined;
const rigs=new WeakMap<THREE.Group,{resources:PortalResources;floor:THREE.Mesh;sparks:THREE.InstancedMesh;dummy:THREE.Object3D}>();
function acquire(){
  if(!resources)resources={refs:0,ring:new THREE.TorusGeometry(1.45,.045,6,64),floor:new THREE.RingGeometry(1.35,2.05,64),plane:new THREE.PlaneGeometry(4.6,5.4),spark:new THREE.IcosahedronGeometry(.045,0),
    rim:new THREE.MeshBasicMaterial({color:'#b7ffe5',transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),
    ground:new THREE.MeshBasicMaterial({color:'#8df3c8',transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),
    veil:new THREE.ShaderMaterial({uniforms:{portalTime:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false,
      vertexShader:'varying vec2 portalUV; void main(){portalUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 portalUV; uniform float portalTime; void main(){vec2 p=(portalUV-.5)*2.;float r=length(p);float rim=exp(-pow((r-.67)*16.,2.));float core=pow(max(0.,1.-r),2.5)*.28;float pulse=.8+.2*sin(portalTime*1.8+r*9.);float alpha=(rim*.72+core)*pulse;gl_FragColor=vec4(mix(vec3(.31,.84,.65),vec3(.77,1.,.91),rim),alpha);}',
    })};
  resources.refs++;return resources;
}
export function createEntrancePortal(id:string){
  const r=acquire(),root=new THREE.Group();root.name=`entrance-portal-${id}`;root.userData.portalId=id;root.userData.collision=false;
  const floor=new THREE.Mesh(r.floor,r.ground);floor.rotation.x=-Math.PI/2;floor.position.y=.16;floor.name='portal-ground-halo';root.add(floor);
  const rim=new THREE.Mesh(r.ring,r.rim);rim.position.y=2.15;rim.scale.y=1.35;rim.name='portal-luminous-rim';root.add(rim);
  const veil=new THREE.Mesh(r.plane,r.veil);veil.position.set(0,2.15,-.035);veil.name='portal-light-veil';root.add(veil);
  const sparks=new THREE.InstancedMesh(r.spark,r.rim,12);sparks.name='portal-orbiting-sparks';root.add(sparks);
  rigs.set(root,{resources:r,floor,sparks,dummy:new THREE.Object3D()});updateEntrancePortal(root,0);return root;
}
export function updateEntrancePortal(root:THREE.Group,time:number){
  const rig=rigs.get(root);if(!rig)return;
  rig.resources.veil.uniforms.portalTime.value=time;
  rig.floor.scale.setScalar(1+Math.sin(time*1.8)*.035);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+time*.2,d=rig.dummy;d.position.set(Math.cos(a)*1.58,2.15+Math.sin(a)*2.08,.055);d.scale.setScalar(.65+.35*Math.sin(time*1.5+i)**2);d.updateMatrix();rig.sparks.setMatrixAt(i,d.matrix);
  }
  rig.sparks.instanceMatrix.needsUpdate=true;rig.sparks.computeBoundingSphere();
}
export function releaseEntrancePortal(root:THREE.Group){
  const rig=rigs.get(root);if(!rig)return;
  rigs.delete(root);rig.sparks.dispose();root.clear();
  if(--rig.resources.refs===0){const r=rig.resources;for(const item of [r.ring,r.floor,r.plane,r.spark,r.rim,r.ground,r.veil])item.dispose();resources=undefined;}
}

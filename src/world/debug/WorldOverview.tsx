import { useFrame,useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useLayoutEffect,useRef,useState } from 'react';
import { OrthographicCamera,Vector3 } from 'three';
import { referenceWorldLayout as layout } from '../data/referenceWorld.ts';
import { campusPoint } from '../systems/campusGeometry.ts';

declare global {interface Window {__LOHAS_WORLD_REVIEW__?:unknown}}
export default function WorldOverview(){
  const {camera:original,set,size,gl,scene}=useThree(),camera=useRef(new OrthographicCamera());
  const previousCamera=useRef(original);
  const [mode,setMode]=useState<'top'|'oblique'|'site'>('top'),[selected,setSelected]=useState('daihe');
  useLayoutEffect(()=>{set({camera:camera.current});return()=>set({camera:previousCamera.current});},[set]);
  useLayoutEffect(()=>{
    const c=camera.current,aspect=size.width/size.height;
    let halfH=Math.max(1080,1620/aspect),target=[0,0,0];
    if(mode==='top'){c.position.set(0,3000,0);c.up.set(0,0,-1);}
    else if(mode==='oblique'){halfH=Math.max(1400,1900/aspect);c.position.set(1200,1900,2300);c.up.set(0,1,0);}
    else{
      const f=layout.facilityAnchors.find(f=>f.facilityId===selected)!,p=campusPoint(f.site,100,145),t=campusPoint(f.site,0,27);
      c.position.set(p[0],110,p[1]);c.up.set(0,1,0);target=[t[0],0,t[1]];halfH=Math.max(85,105/aspect);
    }
    c.left=-halfH*aspect;c.right=halfH*aspect;c.top=halfH;c.bottom=-halfH;c.near=.1;c.far=18000;
    c.lookAt(target[0],target[1],target[2]);c.updateProjectionMatrix();gl.domElement.dataset.inspectionMode=mode;
  },[mode,selected,size.width,size.height,gl]);
  const timer=useRef(0);
  useFrame((_,dt)=>{
    timer.current+=dt;if(timer.current<.4)return;timer.current=0;
    const roads=scene.getObjectByName('reference-road-surfaces');
    const buildings=layout.facilityAnchors.map(f=>{
      const name=f.facilityId==='lohas-island'?'lohas-island-building':`${f.facilityId}-center-building`,group=scene.getObjectByName(name),position=group?.getWorldPosition(new Vector3());
      return {facilityId:f.facilityId,buildingId:f.buildingId,position:position?.toArray()??null,rotation:group?.rotation.y??null};
    });
    window.__LOHAS_WORLD_REVIEW__={mode,buildings,roadSegments:roads?.userData.roadSegments??[],nodes:roads?.userData.nodes??{},canvasCount:document.querySelectorAll('canvas').length};
  });
  return <>
    {mode!=='site'&&layout.facilityAnchors.map(f=><Html key={f.facilityId} position={[f.center[0],40,f.center[1]]} center zIndexRange={[8,0]} style={{pointerEvents:'none'}}>
      <span style={{display:'block',whiteSpace:'nowrap',background:'#fffbe4ed',border:'1px solid #64875d',borderRadius:18,padding:'5px 11px',fontSize:13,color:'#284e35'}}>{f.missionOrder??'支線'} {f.name}</span>
    </Html>)}
    <Html position={mode==='site'?[layout.facilityAnchors.find(f=>f.facilityId===selected)!.center[0],0,layout.facilityAnchors.find(f=>f.facilityId===selected)!.center[1]]:[0,0,0]} fullscreen calculatePosition={()=>[size.width/2,size.height/2]} zIndexRange={[30,20]} style={{pointerEvents:'none'}}><div data-world-overview style={{position:'absolute',inset:0,pointerEvents:'none'}}>
      <div style={{position:'absolute',top:18,left:18,right:18,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',pointerEvents:'auto'}}>
        <strong style={{background:'#fffbe6ec',borderRadius:15,padding:'10px 16px',fontSize:16}}>Phase 2・實際 3D 世界</strong>
        <button onClick={()=>setMode('top')}>正上方俯視</button><button onClick={()=>setMode('oblique')}>斜俯視</button>
        <select aria-label="檢查3D據點" value={mode==='site'?selected:''} onChange={e=>{setSelected(e.target.value);setMode('site');}}>
          <option value="" disabled>選擇據點近景</option>{layout.facilityAnchors.map(f=><option key={f.facilityId} value={f.facilityId}>{f.name}</option>)}
        </select><a href="./" style={{background:'#fffbe6ec',padding:'9px 15px',borderRadius:15,color:'#28513e'}}>返回駕駛</a>
      </div>
      <p style={{position:'absolute',bottom:15,left:18,margin:0,padding:'8px 14px',borderRadius:12,background:'#fffbe6eb',fontSize:12,color:'#31553d'}}>同一遊戲場景・北方朝上・六站位置與路面共用資料。燈塔／帆船模型仍待提供。</p>
    </div></Html>
  </>;
}

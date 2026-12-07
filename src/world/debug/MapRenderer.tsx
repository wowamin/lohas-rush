import { useEffect, useRef, type ReactNode } from 'react';
import { zoomMapView, type MapView } from '../geo/mapViewport.ts';
import type { WorldXZ } from '../geo/geoProjection.ts';

// One camera/viewport for the preview's world, regional and block views.
// Drawing children remain in world coordinates at every zoom level.
export function MapRenderer({view,onViewChange,onCursor,children}: {
  view:MapView;onViewChange:(view:MapView)=>void;onCursor:(point:WorldXZ)=>void;children:ReactNode;
}) {
  const svg=useRef<SVGSVGElement>(null);
  const drag=useRef<{x:number;y:number;view:MapView;scaleX:number;scaleZ:number}|null>(null);
  const moved=useRef(false);
  useEffect(()=>{
    const element=svg.current!;
    const wheel=(event:WheelEvent)=>{
      if(event.ctrlKey)return;
      event.preventDefault();
      const matrix=element.getScreenCTM();if(!matrix)return;
      const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?element.clientHeight:1);
      onViewChange(zoomMapView(view,Math.exp(Math.max(-500,Math.min(500,delta))*.0015),[point.x,point.y]));
    };
    element.addEventListener('wheel',wheel,{passive:false});
    return()=>element.removeEventListener('wheel',wheel);
  },[view,onViewChange]);
  return <svg ref={svg} data-map-renderer data-map-scale={view.size>4000?'world':view.size>500?'region':'block'} viewBox={`${view.x} ${view.z} ${view.size} ${view.size}`} role="img" aria-label="統一世界座標地圖預覽" preserveAspectRatio="xMidYMid meet"
    onPointerDown={event=>{
      if(event.button!==0)return;
      const inverse=svg.current?.getScreenCTM()?.inverse();if(!inverse)return;
      moved.current=false;drag.current={x:event.clientX,y:event.clientY,view,scaleX:inverse.a,scaleZ:inverse.d};
    }}
    onPointerMove={event=>{
      const inverse=svg.current?.getScreenCTM()?.inverse();if(!inverse)return;
      const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);onCursor([point.x,point.y]);
      const start=drag.current;if(!start)return;
      const dx=event.clientX-start.x,dy=event.clientY-start.y;
      if(Math.hypot(dx,dy)>4)moved.current=true;
      if(moved.current){event.currentTarget.setPointerCapture(event.pointerId);onViewChange({...start.view,x:start.view.x-dx*start.scaleX,z:start.view.z-dy*start.scaleZ});}
    }}
    onPointerUp={event=>{drag.current=null;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}
    onPointerCancel={()=>{drag.current=null;}}
    onClickCapture={event=>{if(moved.current){event.preventDefault();event.stopPropagation();}}}
  >{children}</svg>;
}

import type { TransferPhase } from './passengerTransfer.ts';
import { cabinWheelchairPosition, groundWheelchairPosition, DRIVER_CHAIR_OFFSET } from './transferPath.ts';

export const DRIVER_OPERATOR = { x:-1.30, z:2.60, radius:.45 };
export type DriverFoot = { x:number; y:number; z:number; yaw:number };
export type DriverPose = { x:number; y:number; z:number; yaw:number; seated:number; walking:number; operate:number; door:number; grip:number; crouch:number; feet?: [DriverFoot, DriverFoot] };
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const turn=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
type RearLanding = { x:number; y:number; z:number; yaw:number };
const operatorLanding:RearLanding={x:DRIVER_OPERATOR.x,y:.14,z:DRIVER_OPERATOR.z,yaw:Math.PI/2};
function rearLandings(inside:boolean) {
  const points:RearLanding[]=[];
  let previous=operatorLanding;
  const walk=(x:number,y:number,z:number,yaw:number,settle=false)=>{
    const count=y===previous.y?Math.max(1,Math.ceil(Math.hypot(x-previous.x,z-previous.z)/.32)):1,from=previous;
    for(let i=1;i<=count;i++)points.push({x:mix(from.x,x,i/count),y:mix(from.y,y,i/count),z:mix(from.z,z,i/count),yaw:turn(from.yaw,yaw,i/count)});
    previous={x,y,z,yaw};if(settle)points.push(previous);
  };
  walk(-1.50,.14,3.31,0);
  // Both feet land on each existing tread before advancing to the next one.
  walk(-1.18,.34,3.31,Math.PI/2,true);
  walk(-.94,.54,3.31,Math.PI/2,true);
  walk(-.50,.75,3.31,Math.PI/2,true);
  walk(0,.75,3.31,Math.PI,true);
  if(inside){walk(0,.75,2.45,Math.PI);walk(-.43,.75,.42+DRIVER_CHAIR_OFFSET,Math.PI,true);}
  return points;
}
const rearRoutes={inside:rearLandings(true),platform:rearLandings(false)};
function landingFoot(p:RearLanding,index:number):DriverFoot {
  const side=index===0?-1:1;
  return {x:p.x+side*.10*Math.cos(p.yaw),y:p.y+.07,z:p.z-side*.10*Math.sin(p.yaw),yaw:p.yaw};
}
function rearWalkingPose(pose:DriverPose,progress:number,inside:boolean) {
  const route=inside?rearRoutes.inside:rearRoutes.platform,u=Math.max(0,Math.min(1,progress))*route.length;
  const step=Math.min(route.length-1,Math.floor(u)),t=smooth(u-step),swing=step%2;
  const feet:[DriverFoot,DriverFoot]=[landingFoot(operatorLanding,0),landingFoot(operatorLanding,1)];
  for(let i=0;i<step;i++)feet[i%2]=landingFoot(route[i],i%2);
  const from=feet[swing],to=landingFoot(route[step],swing);
  feet[swing]={x:mix(from.x,to.x,t),y:mix(from.y,to.y,t),z:mix(from.z,to.z,t),yaw:turn(from.yaw,to.yaw,t)};
  pose.x=(feet[0].x+feet[1].x)/2;pose.y=(feet[0].y+feet[1].y)/2-.07;pose.z=(feet[0].z+feet[1].z)/2;
  pose.yaw=turn(step?route[step-1].yaw:operatorLanding.yaw,route[step].yaw,t);
  pose.walking=Math.sin(Math.PI*(u-step));
  feet[swing].y+=Math.sin(Math.PI*t)*(.10+Math.abs(to.y-from.y)*.45);
  const cos=Math.cos(pose.yaw),sin=Math.sin(pose.yaw);
  pose.feet=feet.map(foot=>{
    const x=foot.x-pose.x,z=foot.z-pose.z;
    return {x:x*cos-z*sin,y:foot.y-pose.y,z:x*sin+z*cos,yaw:foot.yaw-pose.yaw};
  }) as [DriverFoot,DriverFoot];
  // Bend only as much as the planted legs and doorway require; reserve the
  // deeper crouch for taking the chair handles at the end of the walk.
  const kneeClearance=Math.max(...pose.feet.map((foot,index)=>{
    const dx=foot.x-(index===0?-.10:.10),horizontal=dx*dx+foot.z*foot.z;
    return .60-foot.y-Math.sqrt(Math.max(0,.53*.53-horizontal));
  }));
  pose.crouch=Math.max(0,kneeClearance,.12*smooth((pose.y-.54)/.21),.25*smooth((u-route.length+2)/2));
  return pose;
}
export function driverPose(phase:TransferPhase,progress=0):DriverPose {
  const pose:DriverPose={x:DRIVER_OPERATOR.x,y:.14,z:DRIVER_OPERATOR.z,yaw:Math.PI/2,seated:0,walking:0,operate:0,door:0,grip:0,crouch:0};
  if(phase==='stowed') return {...pose,x:-.55,y:.75,z:-1.10,yaw:Math.PI,seated:1};
  if(phase==='driverExit' || phase==='driverEnter') {
    const u=phase==='driverExit'?progress:1-progress;
    // Leave the seat sideways before moving behind its fixed backrest.
    const move=smooth((u-.30)/.70), reposition=smooth((u-.70)/.30);
    pose.x=mix(-.55,-1.85,move);pose.y=mix(.75,.14,move);pose.z=mix(-1.10,-.75,reposition);
    pose.yaw=phase==='driverExit'?mix(Math.PI,Math.PI*1.5,smooth((u-.35)/.35)):mix(Math.PI/2,Math.PI,smooth(progress/.75));pose.seated=1-move;
    pose.walking=Math.sin(Math.PI*move);pose.door=smooth(u/.20);
    return pose;
  }
  if(phase==='driverWalk' || phase==='driverReturn') {
    const u=phase==='driverWalk'?progress:1-progress;
    const reach=smooth((u-.80)/.20);
    pose.x=mix(-1.85,DRIVER_OPERATOR.x,reach);pose.z=mix(-.75,DRIVER_OPERATOR.z,smooth(u/.80));
    if(phase==='driverWalk') pose.yaw=mix(Math.PI*1.5,Math.PI*2,smooth(progress/.2))+(Math.PI/2)*reach;
    else pose.yaw=mix(Math.PI*2.5,Math.PI*3,smooth(progress/.20))-(Math.PI/2)*smooth((progress-.8)/.2);
    pose.walking=Math.sin(Math.PI*progress);pose.door=1-smooth(u/.22);
    return pose;
  }
  if(phase==='driverDeckApproach') {
    const u=smooth(progress),reach=smooth((progress-.3)/.7);
    pose.x=mix(DRIVER_OPERATOR.x,0,reach);pose.z=mix(DRIVER_OPERATOR.z,2.75+DRIVER_CHAIR_OFFSET,smooth(progress/.3));
    pose.yaw=mix(Math.PI/2,Math.PI,u);pose.crouch=.25*u;pose.walking=Math.sin(Math.PI*progress);
    return pose;
  }
  if(phase==='driverDeckGrip'||phase==='exiting'||phase==='driverGroundStop') {
    const chair=groundWheelchairPosition(phase==='driverDeckGrip'?0:phase==='exiting'?progress:1);
    pose.x=chair.x;pose.z=chair.z+DRIVER_CHAIR_OFFSET;pose.yaw=Math.PI;pose.crouch=.25;
    pose.grip=phase==='driverDeckGrip'?smooth(progress):1;pose.walking=phase==='exiting'?Math.sin(Math.PI*progress):0;
    return pose;
  }
  if(phase==='driverHandoff') {
    const leave=smooth(progress/.45);
    pose.x=-1.2*leave;pose.z=4.5+DRIVER_CHAIR_OFFSET;pose.yaw=mix(Math.PI,Math.PI/2,leave);
    pose.grip=1-smooth(progress/.2);pose.crouch=.25*(1-leave);pose.walking=progress<.45?Math.sin(Math.PI*progress/.45):0;
    return pose;
  }
  if(phase==='driverBackToControls') {
    const route=[[-1.2,4.5+DRIVER_CHAIR_OFFSET],[-1.5,4.5+DRIVER_CHAIR_OFFSET],[-1.5,DRIVER_OPERATOR.z],[DRIVER_OPERATOR.x,DRIVER_OPERATOR.z]];
    const u=Math.max(0,Math.min(1,progress))*3,index=Math.min(2,Math.floor(u)),t=smooth(u-index);
    pose.x=mix(route[index][0],route[index+1][0],t);pose.z=mix(route[index][1],route[index+1][1],t);
    pose.yaw=Math.PI/2+Math.PI/2*Math.sin(Math.PI*progress);pose.walking=Math.sin(Math.PI*progress);
    return pose;
  }
  if(['driverClimb','driverBoard','driverStepDown','driverLeave'].includes(phase)) {
    const exiting=phase==='driverStepDown'||phase==='driverLeave';
    return rearWalkingPose(pose,exiting?1-progress:progress,phase==='driverClimb'||phase==='driverLeave');
  }
  if(['driverGrip','rollingOut','driverSecure','driverGripIn','rollingIn','driverRelease'].includes(phase)) {
    const moving=phase==='rollingOut'||phase==='rollingIn';
    const position=phase==='driverGrip'||phase==='driverRelease'?cabinWheelchairPosition(0)
      :moving?cabinWheelchairPosition(phase==='rollingOut'?progress:1-progress):cabinWheelchairPosition(1);
    pose.x=position.x;pose.z=position.z+DRIVER_CHAIR_OFFSET;pose.y=.75;pose.yaw=Math.PI;pose.crouch=.25;
    pose.grip=phase==='driverGrip'||phase==='driverGripIn'?smooth(progress):phase==='driverSecure'||phase==='driverRelease'?1-smooth(progress):1;
    pose.walking=moving?Math.sin(Math.PI*Math.max(0,Math.min(1,progress))):0;
    return pose;
  }
  pose.operate=['opening','deploying','lowering','raising','folding','closing'].includes(phase)?1:0;
  return pose;
}

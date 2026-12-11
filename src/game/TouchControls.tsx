import { useEffect, useRef, useState } from 'react';
import { useGame } from '../stores/game';
import { touchController, type TouchAction } from './vehicle/touchController';
import { FirstTimeHint } from '../components/FirstTimeHint';
import { useVisual } from '../stores/visual';

function touchFeedback(pointerType:string) {
  if(pointerType!=='touch')return;
  try{navigator.vibrate?.(15);}catch{/* Unsupported or disallowed vibration never blocks input. */}
}

const drivingControls: { action: TouchAction; label: string; symbol: string }[] = [
  { action: 'left', label: '左轉', symbol: '◀' },
  { action: 'right', label: '右轉', symbol: '▶' },
  { action: 'brake', label: '煞車／倒車', symbol: '煞車／倒車' },
  { action: 'gas', label: '油門', symbol: '油門' },
];

const wheelchairControls: { action: TouchAction; label: string; symbol: string }[] = [
  { action: 'left', label: '左轉', symbol: '◀' },
  { action: 'right', label: '右轉', symbol: '▶' },
  { action: 'reverse', label: '後退', symbol: '後退' },
  { action: 'brake', label: '停下', symbol: '停下' },
  { action: 'gas', label: '前進', symbol: '前進' },
];

export function TouchControls({ready}:{ready:boolean}) {
  const outside=useGame(s=>s.transferPhase==='outside');
  const paused=useGame(s=>s.controlsPaused),view=useVisual(s=>s.viewMode);
  const [showHint,setShowHint]=useState(()=>matchMedia('(max-width: 699px) and (orientation: portrait)').matches);
  const [pressed, setPressed] = useState<Record<number, TouchAction>>({});
  const [joystick, setJoystick] = useState<{ pointerId: number; originX: number; originY: number; left: number; top: number; offset: number } | null>(null);
  const [hasTouchedJoystick,setHasTouchedJoystick]=useState(false);
  const joystickRef = useRef<HTMLButtonElement>(null);
  const activeJoystick = useRef<typeof joystick>(null);
  useEffect(() => {
    const clear = () => { touchController.clear(); setPressed({}); activeJoystick.current=null; setJoystick(null); };
    const visibility = () => { if (document.hidden) clear(); };
    const query = window.matchMedia('(any-pointer: coarse), (max-width: 850px), (max-height: 500px) and (orientation: landscape)');
    const orientation = window.matchMedia('(orientation: portrait)');
    const hintQuery=matchMedia('(max-width: 699px) and (orientation: portrait)');
    const hintChanged=()=>setShowHint(hintQuery.matches);
    const modeChanged = () => { if (!query.matches) clear(); };
    const unsubscribe = useGame.subscribe((state, previous) => {
      if (state.resetKey !== previous.resetKey || (state.controlsPaused && !previous.controlsPaused) || (state.transferPhase === 'outside') !== (previous.transferPhase === 'outside')) clear();
    });
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', visibility);
    query.addEventListener('change', modeChanged);
    orientation.addEventListener('change', clear);
    hintQuery.addEventListener('change',hintChanged);
    clear();
    return () => {
      unsubscribe(); touchController.clear();
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', visibility);
      query.removeEventListener('change', modeChanged);
      orientation.removeEventListener('change', clear);
      hintQuery.removeEventListener('change',hintChanged);
    };
  }, []);

  const release = (pointerId: number) => {
    touchController.release(pointerId);
    setPressed(previous => {
      const next = { ...previous }; delete next[pointerId]; return next;
    });
    if(activeJoystick.current?.pointerId===pointerId){activeJoystick.current=null;setJoystick(null);}
  };
  const steerJoystick = (pointerId: number, clientX: number) => {
    const current=activeJoystick.current;
    if(!current||current.pointerId!==pointerId)return;
    const radius=48;
    const offset=Math.max(-radius,Math.min(radius,clientX-current.originX));
    const value = offset / radius;
    touchController.setSteering(pointerId, Math.abs(value) < 0.12 ? 0 : value);
    const next={...current,offset};
    activeJoystick.current=next;
    setJoystick(next);
  };
  const controls=outside?wheelchairControls:drivingControls;
  return <section className={`touch-controls${outside?' is-wheelchair':''}`} aria-label={outside ? '輪椅操作' : '觸控駕駛'}>
    <FirstTimeHint key={outside?'wheelchair':'driving'} id={outside?'wheelchair':'touch-driving'} className="touch-hint" enabled={ready&&showHint&&!paused&&view==='game'}><p>{outside ? '奶奶輪椅：前進／後退・左右轉向・停下' : '按住油門前進・煞車／倒車鍵控制減速與倒車'}</p></FirstTimeHint>
    <div className="touch-buttons">
      <button ref={joystickRef} type="button" className="touch-joystick" aria-label="浮動搖桿：在左半螢幕下方按下並拖曳控制方向" aria-pressed={joystick !== null}
        onContextMenu={event => event.preventDefault()}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.preventDefault();
          setHasTouchedJoystick(true);
          touchFeedback(event.pointerType);
          event.currentTarget.setPointerCapture(event.pointerId);
          const bounds=event.currentTarget.getBoundingClientRect();
          const next={pointerId:event.pointerId,originX:event.clientX,originY:event.clientY,left:event.clientX-bounds.left,top:event.clientY-bounds.top,offset:0};
          activeJoystick.current=next;
          setJoystick(next);
          touchController.setSteering(event.pointerId,0);
          steerJoystick(event.pointerId, event.clientX);
        }}
        onPointerMove={event => steerJoystick(event.pointerId, event.clientX)}
        onPointerUp={event => release(event.pointerId)}
        onPointerCancel={event => release(event.pointerId)}
        onLostPointerCapture={event => release(event.pointerId)}
        onKeyDown={event => {
          if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
          event.preventDefault();
          touchController.setSteering(-100, event.code === 'ArrowLeft' ? -1 : 1);
        }}
        onKeyUp={event => {
          if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') { event.preventDefault(); touchController.release(-100); }
        }}
        onBlur={() => touchController.release(-100)}
      >{!hasTouchedJoystick&&ready&&!paused&&view==='game'&&<span className="joystick-hint" aria-hidden="true"><span className="joystick-hint-pad"><span className="joystick-hint-thumb">↔</span></span><span>拇指左右拖曳轉向</span></span>}{joystick&&<span className="joystick-base" style={{left:joystick.left,top:joystick.top}}><span className="joystick-thumb" style={{transform:`translateX(${joystick.offset}px)`}} /></span>}<span className="sr-only">方向搖桿</span></button>
      {controls.map(({ action, label, symbol }, index) =>
      <button key={action} type="button" className={`touch-button touch-${action}`}
        aria-label={outside ? action==='gas' ? '前進' : action==='reverse' ? '後退' : action==='brake' ? '停下' : label : label} aria-pressed={Object.values(pressed).includes(action)}
        onContextMenu={event => event.preventDefault()}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.preventDefault();
          touchFeedback(event.pointerType);
          event.currentTarget.setPointerCapture(event.pointerId);
          touchController.press(event.pointerId, action);
          setPressed(previous => ({ ...previous, [event.pointerId]: action }));
        }}
        onPointerUp={event => release(event.pointerId)}
        onPointerCancel={event => release(event.pointerId)}
        onLostPointerCapture={event => release(event.pointerId)}
        onKeyDown={event => {
          if (event.code !== 'Space' && event.code !== 'Enter') return;
          event.preventDefault();
          const id = -index - 1;
          touchController.press(id, action);
          setPressed(previous => ({ ...previous, [id]: action }));
        }}
        onKeyUp={event => {
          if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); release(-index - 1); }
        }}
        onBlur={() => release(-index - 1)}
      ><span aria-hidden="true">{outside ? action==='gas' ? '前進' : action==='reverse' ? '後退' : action==='brake' ? '停下' : symbol : symbol}</span>{index < 2 && <small>{label}</small>}</button>
    )}
    </div>
  </section>;
}

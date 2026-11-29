// Direct manipulation stays available when ambient motion is paused.
export function bindRotation(surface, {rotate, allowCoast, onDrag, sensitivity = .007}) {
  let pointer = null, x=0, y=0, previous=0;
  let vx=0, vy=0, frame=0;
  const events = new AbortController();
  const on = (name, fn) => surface.addEventListener(name, fn, {signal:events.signal});
  function stop() {
    if (pointer!==null) onDrag?.(false);
    cancelAnimationFrame(frame);
    frame=0; vx=vy=0; pointer=null;
  }
  function coast(now) {
    frame=0;
    if (!allowCoast() || document.hidden || Math.hypot(vx,vy)<.025) return;
    const dt=Math.min(.05,(now-previous)/1000);
    previous=now;
    const decay=Math.exp(-6*dt);
    rotate(vx*(1-decay)/6,vy*(1-decay)/6);
    vx*=decay; vy*=decay;
    frame=requestAnimationFrame(coast);
  }
  on('pointerdown', e=>{
    if (!e.isPrimary || e.button!==0) return;
    stop(); pointer=e.pointerId; x=e.clientX; y=e.clientY; previous=e.timeStamp;
    surface.setPointerCapture(pointer); onDrag?.(true);
  });
  on('pointermove', e=>{
    if (e.pointerId!==pointer) return;
    const dx=(e.clientX-x)*sensitivity, dy=(e.clientY-y)*sensitivity;
    const dt=Math.max(.008,(e.timeStamp-previous)/1000);
    vx=Math.max(-5,Math.min(5,dx/dt)); vy=Math.max(-4,Math.min(4,dy/dt));
    rotate(dx,dy); x=e.clientX; y=e.clientY; previous=e.timeStamp;
  });
  on('pointerup', e=>{
    if (e.pointerId!==pointer) return;
    pointer=null; onDrag?.(false);
    if (allowCoast() && e.timeStamp-previous<100) {
      previous=performance.now();frame=requestAnimationFrame(coast);
    }
  });
  on('pointercancel',stop);
  on('lostpointercapture',e=>{if(e.pointerId===pointer)stop();});
  on('keydown',e=>{
    const step={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.14],ArrowDown:[0,.14]}[e.key];
    if (step) {e.preventDefault();stop();rotate(...step);}
  });
  return {stop,dispose(){stop();events.abort();}};
}

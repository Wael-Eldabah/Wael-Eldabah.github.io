// Renderer state/timing checks with simulated browser APIs; this is not browser visual QA.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
const result = await build({entryPoints:['src/cinematic.js'],bundle:true,format:'iife',globalName:'Cinematic',write:false,define:{'import.meta.url':'"https://portfolio.test/dist/cinematic.js"'}});
const noop=()=>{};
function setup(reduced=false, width=390, connection={}) {
  const frames=new Map(), observers=[], videos=[], events=new Map();let next=0, now=1000;
  let clips=0;
  const ctx=new Proxy({}, {get:(_,key)=>key==='clip'?()=>{clips++;}:key.startsWith('create')?()=>({addColorStop:noop}):noop,set:()=>true});
  const makeCanvas=()=>({width:0,height:0,dataset:{},getContext:()=>ctx,addEventListener:noop,setAttribute:noop,getBoundingClientRect:()=>({width:390,height:400}),parentElement:{querySelector:()=>({style:{}}),classList:{add:noop},addEventListener:noop}});
  const canvases=Object.fromEntries(['heroCanvas','orbCanvas','aboutCanvas','researchCanvas','experienceCanvas'].map(id=>[id,makeCanvas()]));
  const document={hidden:false,getElementById:id=>canvases[id],querySelector:()=>({}),addEventListener:(name,fn)=>events.set(name,fn),createElement(type){
    if(type==='canvas')return makeCanvas();
    const v={setAttribute:noop,addEventListener:noop,paused:true,pause(){this.paused=true;},canPlayType:()=>'probably',play(){this.paused=false;return Promise.resolve();}};videos.push(v);return v;
  }};
  const context=vm.createContext({document,URL,console,AbortController,navigator:{connection},devicePixelRatio:2,innerWidth:width,
    Image:class{complete=true;naturalWidth=1254;naturalHeight=1254;},
    matchMedia:q=>({matches:q.includes('reduced-motion') ? reduced : q.includes('max-width') && width<=800,addEventListener:noop}),
    ResizeObserver:class{observe(){}},IntersectionObserver:class{constructor(fn){this.fn=fn;}observe(target){observers.push({target,fn:this.fn});}},
    requestAnimationFrame:fn=>{frames.set(++next,fn);return next;},cancelAnimationFrame:id=>frames.delete(id)
  });
  vm.runInContext(result.outputFiles[0].text,context);const api=context.Cinematic;api.initScenes();observers.forEach(({fn})=>fn([{isIntersecting:true}]));
  const tick=(ms=50)=>{now+=ms;const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn(now));};
  const advance=()=>{for(let i=0;i<10;i++)tick();};
  return{api,canvases,videos,document,events,frames,tick,advance,makeCanvas,clipCount:()=>clips};
}
// Frames follow repaint cadence without changing simulation speed.
for (const hz of [60,120]) {
  const fast=setup();fast.tick();
  for (let frame=0;frame<hz;frame++) fast.tick(1000/hz);
  assert(Math.abs(Number(fast.canvases.heroCanvas.dataset.frame)-34.5)<=.51,'1.15× clock across refresh rates');
}
const s=setup();s.tick();
const start=Number(s.canvases.heroCanvas.dataset.frame), globeStart=Number(s.canvases.orbCanvas.dataset.frame);s.advance();
assert.equal(Number(s.canvases.heroCanvas.dataset.frame)-start,17,'1.15× clock in 500 ms');
assert.equal(Number(s.canvases.orbCanvas.dataset.frame)-globeStart,17,'Globe shares the accelerated scene clock');
assert(s.videos.every(v=>v.playbackRate===1.15));
s.api.setMotion(false);s.tick();const paused=s.canvases.orbCanvas.dataset.frame;s.advance();assert.equal(s.canvases.orbCanvas.dataset.frame,paused);assert.equal(s.frames.size,0);
// A workflow selection repaints the paused globe without restarting movement.
s.events.get('portfolio:stage')({detail:{index:2}});s.tick();assert.equal(s.canvases.orbCanvas.dataset.frame,paused);assert.equal(s.frames.size,0);
const focus=s.makeCanvas();s.api.openSculpture(focus);s.api.controlSculpture({speed:1});s.tick();const one=Number(focus.dataset.frame);s.advance();assert.equal(Number(focus.dataset.frame)-one,15);
s.api.resetSculpture();const reset=Number(focus.dataset.frame);s.advance();assert.equal(Number(focus.dataset.frame)-reset,17);assert(s.videos.every(v=>v.playbackRate===1.15));
s.api.controlSculpture({playing:false});s.tick();const focusPaused=focus.dataset.frame;s.advance();assert.equal(focus.dataset.frame,focusPaused);s.api.closeSculpture();
s.api.setMotion(true);s.tick();s.document.hidden=true;s.events.get('visibilitychange')();assert.equal(s.frames.size,0);
const r=setup(true);r.tick();r.advance();assert.equal(r.canvases.orbCanvas.dataset.frame,'0');assert.equal(r.frames.size,0);assert.equal(r.api.openSculpture(r.makeCanvas()).playing,false);
console.log('Passed: 1.15× scene clock and video rate, 1× override, 1.15× reset, global/focus pause, paused stage updates, hidden-page pause, reduced motion.');

assert(s.videos[0].src.endsWith('/motion/obsidian-mobile.webm'));
assert(s.videos[1].src.endsWith('/motion/prism-mobile.webm'));
assert(s.videos.every(video => video.paused), 'Hidden pages pause native video');
assert(r.videos.every(video => !video.src), 'Reduced motion skips video sources');
for (const connection of [{saveData:true}, {effectiveType:'2g'}]) {
  assert(setup(false,390,connection).videos.every(video => !video.src));
}
const desktop=setup(false,1280);
assert(desktop.videos[0].src.endsWith('/motion/obsidian-desktop.webm'));
assert(desktop.videos[1].src.endsWith('/motion/prism-desktop.webm'));
console.log('Passed: native video selection, mobile and desktop sources, reduced motion and data-saving fallback.');

const still=setup(true);
still.tick();
const closedClips=still.clipCount();
still.api.setSpread(true);
still.tick();
assert.equal(still.clipCount()-closedClips,3,'Splitting paints three faces in a single paused frame');
assert.equal(still.frames.size,0);
still.api.setSpread(false);
still.tick();
assert.equal(still.clipCount()-closedClips,3,'Reassembly paints the intact image');
assert.equal(still.frames.size,0);
console.log('Passed: split and reassemble with reduced motion and no continuing animation.');
